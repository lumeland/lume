import { resolve } from "node:path";
import textLoader from "@lumeland/core/loaders/text.ts";
import binaryLoader from "@lumeland/core/loaders/binary.ts";
import { merge } from "@lumeland/core/utils/object.ts";
import { log } from "@lumeland/core/utils/log.ts";
import { NodeCompiler } from "../deps/typst.ts";

import type { Entry } from "@lumeland/core/fs.ts";
import type Site from "@lumeland/core/site.ts";
import type { Engine, Helper } from "@lumeland/core/renderer.ts";
import type { CompileDocArgs } from "../deps/typst.ts";

// The compiler looks up virtual sources by native absolute path, including the drive on Windows.
const workspace = resolve("/");

export interface Options {
  /** Options used when exporting to PDF. */
  pdf?: {
    /** The PDF standard to target, e.g. `"1.7"` or `"a-2b"`. */
    standard?: string;
    /** Whether to write a tagged (accessible) PDF. @default true */
    tags?: boolean;
    /** A fixed creation timestamp, in seconds since the epoch. */
    creationTimestamp?: number;
  };

  /** Options used when exporting to SVG. */
  svg?: {
    /**
     * Options used when exporting to SVG:
     *
     * "plain" flattens text/images into a fully self-contained SVG — required
     * for static rasterizers (resvg, Sharp/librsvg, ImageMagick). "rich" emits
     * Typst's deduplicated/optimized SVG — smaller for text-heavy docs, but
     * only safe when the consumer is a real browser engine.
     */
    mode?: "plain" | "rich" | ((path: string) => "plain" | "rich");
  };
}

// 2. Explicitly type defaults as `Options` instead of using `satisfies Options`
export const defaults = {
  svg: {
    mode: (path: string) => (path.endsWith(".rich.svg") ? "rich" : "plain"),
  },
} satisfies Options;

export class TypstEngine implements Engine {
  readonly #options: Options;
  #compiler?: NodeCompiler;

  constructor(options: Options) {
    this.#options = options;
  }

  initCompiler(fontBlobs: Buffer[], sources: [string, string][]) {
    if (!this.#compiler) {
      this.#compiler = NodeCompiler.create({
        workspace,
        fontArgs: [{ fontBlobs }],
      });
    }
    for (const [path, content] of sources) {
      this.#compiler.addSource(resolve(workspace, path), content);
    }
  }

  /** async access to the underlying compiler */
  #getCompiler(): NodeCompiler {
    if (!this.#compiler) {
      throw new Error("Uninitialized compiler");
    }
    return this.#compiler;
  }

  deleteCache(): void {
    this.#compiler = undefined;
  }

  #format(url: unknown) {
    if (typeof url !== "string") {
      return "html";
    }
    if (url.endsWith(".pdf")) return "pdf";
    if (url.endsWith(".svg")) return "svg";
    return "html";
  }

  render(content: string, data: Record<string, unknown>, filename?: string): string | Uint8Array {
    const compiler = this.#getCompiler();
    const format = this.#format(data.url);
    const inputData = Object.fromEntries(Object.entries(data).filter(([key]) => key !== "page"));

    const inputs: Record<string, string> = {
      "x-target": format,
      "x-data": JSON.stringify(inputData),
    };

    const args: CompileDocArgs = { inputs };

    if (filename) {
      args.mainFilePath = resolve(workspace, filename);
      compiler.addSource(args.mainFilePath, content);
    } else {
      args.mainFileContent = content;
    }

    try {
      switch (format) {
        case "svg":
          return this.#renderSvg(args, data.url as string);
        case "pdf":
          return this.#renderPdf(args);
        default:
          return this.#renderHtml(args);
      }
    } catch (error) {
      log.error(
        `[typst plugin] Failed to compile ${
          filename ?? "unknown"
        } (${format}): ${error as Error} ${(error as { code: string }).code}`,
      );
      throw error;
    }
  }

  #renderSvg(args: CompileDocArgs, url: string) {
    const compiler = this.#getCompiler();
    const mode =
      typeof this.#options.svg?.mode === "function"
        ? this.#options.svg.mode(url)
        : (this.#options.svg?.mode ?? "plain");

    return mode === "rich" ? compiler.svg(args) : compiler.plainSvg(args);
  }

  #renderPdf(args: CompileDocArgs) {
    const compiler = this.#getCompiler();
    const { standard: pdfStandard, tags: pdfTags, creationTimestamp } = this.#options.pdf ?? {};
    return compiler.pdf(args, {
      pdfStandard,
      pdfTags,
      creationTimestamp,
    });
  }

  #renderHtml(args: CompileDocArgs) {
    const compiler = this.#getCompiler();
    const result = compiler.tryHtml(args);

    if (result.hasError()) {
      result.printErrors();
      throw new Error(
        `[typst plugin] HTML compilation failed for ${args.mainFilePath ?? "unknown"}`,
      );
    }
    return result.result?.body() ?? "";
  }

  addHelper() {}
}

export function typst(userOptions?: Options) {
  const options = merge(defaults, userOptions);

  return (site: Site) => {
    const engine = new TypstEngine(options);
    let blobs: Buffer[] | undefined;

    site.loadPages([".typ"], {
      loader: textLoader,
      engine,
    });

    site.addEventListener("beforeRender", async (event) => {
      // Load all fonts added to Lume
      if (!blobs) {
        const fontsExtensions = new Set([".woff2", ".woff", ".ttf", ".otf"]);
        const fonts: Entry[] = [
          ...event.pages
            .filter((page) => fontsExtensions.has(page.src.ext))
            .map((page) => page.src.entry)
            .filter((entry) => entry !== undefined),
          ...site.files
            .filter((file) => fontsExtensions.has(file.src.ext))
            .map((file) => file.src.entry)
            .filter((entry) => entry !== undefined),
        ];

        blobs = await Promise.all(
          fonts.map(async (entry) => {
            const { content } = await entry.getContent(binaryLoader);
            return Buffer.from(content as Uint8Array);
          }),
        );
      }

      const src: Entry[] = Array.from(site.fs.entries.values()).filter((entry) =>
        entry.path.endsWith(".typ"),
      );
      const sources: [string, string][] = await Promise.all(
        src.map(async (entry) => {
          const { content } = await entry.getContent(textLoader);
          return [entry.path, content as string];
        }),
      );

      engine.initCompiler(blobs, sources);
    });

    site.filter(
      "typst",
      ((content: string, data: Record<string, string> = {}) =>
        engine.render(content, data)) as Helper,
      true,
    );

    site.hooks.typst = (cb: (engine: TypstEngine) => void) => cb(engine);
  };
}

export default typst;

declare global {
  namespace Lume {
    export interface Hooks {
      typst?: (callback: (engine: TypstEngine) => void) => void;
    }
    export interface Helpers {
      typst: (content: string, data?: Record<string, unknown>) => Promise<string | Uint8Array>;
    }
  }
}
