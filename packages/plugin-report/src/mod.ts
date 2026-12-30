import { merge } from "@lumeland/core/utils/object.ts";
import { getDataValue } from "@lumeland/core/utils/data-values.ts";
import { writeTextFileSync } from "@lumeland/core/services/fs.ts";

import type Site from "@lumeland/core/site.ts";

export interface Options {
  output?: string;
}

export const defaults = {
  output: "_report.json",
} satisfies Options;

export function report(userOptions?: Options) {
  const options = merge(defaults, userOptions);

  return (site: Site) => {
    const outputPath = site.root(options.output);

    site.addEventListener("afterBuild", () => {
      const report = generateReport(site);
      writeTextFileSync(outputPath, JSON.stringify(report, null, 2));
    });
  };
}

export default report;

function generateReport(site: Site): Report {
  const report: Report = {
    timestamp: new Date().toISOString(),
    pages: [],
  };

  for (const page of site.pages) {
    const data = page.data.report ?? {};
    if (data === false) continue;

    report.pages.push({
      url: site.url(page.data.url),
      data: Object.fromEntries(
        Object.entries(data).map(([key, value]) => [key, getDataValue(page.data, value)]),
      ),
    });
  }

  return report;
}

export interface Report {
  timestamp: string;
  pages: {
    url: string;
    data: Record<string, unknown>;
  }[];
}
