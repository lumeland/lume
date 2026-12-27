import { describe, it, expect } from "vitest";
import { build, getSite } from "@lumeland/testing/site.ts";
import typst, { TypstEngine } from "../src/mod.ts";

describe("typst plugin", async () => {
  it("resolves an include relative to a nested in-memory page", () => {
    const site = getSite({ src: "content" });
    const engine = new TypstEngine(site, {});
    engine.initCompiler([], [["/guide/parts/message.typ", "Included text"]]);

    const html = engine.render('#include "parts/message.typ"', {}, "/guide/index.typ");

    expect(html).toContain("Included text");
  });

  it("should match site snapshot", async () => {
    const site = getSite({
      cwd: import.meta.resolve("./assets"),
    });

    site.use(typst());

    site.process([".svg"], (pages) => {
      for (const page of pages) {
        // Convert to bytes because the string is different per platform.
        page.content = page.bytes;
      }
    });

    expect(await build(site, { avoidBinaryFilesLength: true })).toMatchSnapshot();
  });
});
