import { describe, it, expect } from "vitest";
import { build, getSite } from "@lumeland/testing/site.ts";
import typst from "../src/mod.ts";

describe("typst plugin", async () => {
  it("should match site snapshot", async () => {
    const site = getSite({
      cwd: import.meta.resolve("./assets"),
    });

    site.use(typst());

    expect(await build(site, { avoidBinaryFilesLength: true })).toMatchSnapshot();
  });
});
