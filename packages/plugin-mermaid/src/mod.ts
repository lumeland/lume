import { merge } from "@lumeland/core/utils/object.ts";
import { concurrent } from "@lumeland/core/utils/concurrent.ts";
import { log } from "@lumeland/core/utils/log.ts";
import { render } from "../deps/mermaid.ts";

import type Site from "@lumeland/core/site.ts";
import type { Page } from "@lumeland/core/file.ts";
import type { SvgRenderOptions, TextRenderOptions } from "../deps/mermaid.ts";

export interface Options {
  selector?: string;
  options?: SvgRenderOptions | TextRenderOptions;
}

export const defaults = {
  selector: ".mermaid",
  options: {
    format: "svg",
  },
} satisfies Options;

export function mermaid(userOptions?: Options) {
  const options = merge(defaults, userOptions);

  return (site: Site) => {
    site.process([".html"], async function processMermaid(pages) {
      await concurrent(pages, processPage);
    });
  };

  async function processPage(page: Page) {
    for (const element of page.document.querySelectorAll(options.selector)) {
      try {
        if (options.options.format === "svg") {
          const { svg, warnings } = await render("id", element.textContent, options.options);
          if (warnings.length) {
            log.warn(
              `[mermaid plugin] Warnings in ${page.sourcePath}`,
              warnings.map((warning) => ({
                title: warning.message,
              })),
            );
          }
          if (element.matches("pre > code")) {
            element.parentElement!.outerHTML = svg;
          } else {
            element.innerHTML = svg;
          }
          continue;
        }

        if (options.options.format === "ascii") {
          const { text, warnings } = await render("id", element.textContent, options.options);
          if (warnings.length) {
            log.warn(
              `[mermaid plugin] Warnings in ${page.sourcePath}`,
              warnings.map((warning) => ({
                title: warning.message,
              })),
            );
          }
          if (element.matches("pre > code")) {
            element.parentElement!.innerText = text;
          } else {
            element.innerHTML = text;
          }
        }
      } catch (err) {
        log.error(`[mermaid plugin] Error in ${page.sourcePath}: ${(err as Error).message}`);
      }
    }
  }
}

export default mermaid;
