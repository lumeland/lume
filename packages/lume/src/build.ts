import { log } from "@lumeland/core/utils/log.ts";
import { EmptyWriter } from "@lumeland/core/writer.ts";
import { hmr, addReloadFile } from "@lumeland/core/services/hmr.ts";
import { exit, setEnv, inspect } from "@lumeland/core/services/process.ts";
import { buildSite, createSite, resolveConfigFile } from "./utils/site.ts";
import { envBoolean } from "@lumeland/core/utils/env.ts";
import { dev } from "@lumeland/plugin-dev";
import { openInspector } from "../deps/inspector.ts";

import type Server from "@lumeland/core/server.ts";

export interface BuildOptions {
  config: string | undefined;
  serve?: boolean;
  watch?: boolean;
  dryRun?: boolean;
  inspect?: boolean;
}

/** Build the website and optionally watch changes and serve the site */
export async function build({ config, serve, watch, dryRun, inspect: inspector }: BuildOptions) {
  if (inspector) {
    openInspector();
  }

  if (serve || watch) {
    hmr();
    if (serve) {
      setEnv("LUME_LIVE_RELOAD", "true");
    }
  }

  const _config = resolveConfigFile(["_config.ts", "_config.js"], config);

  // Reload the process if the _config file changes
  if (_config) {
    addReloadFile(_config.href);
  }

  // Show draft pages in development mode (if not set already)
  const showDrafts = envBoolean("LUME_DRAFTS");
  if (showDrafts === undefined && serve) {
    setEnv("LUME_DRAFTS", "true");
  }

  let server: Server | undefined;
  const site = await createSite(_config);

  // Start the server and show the wait page while building the first time
  if (serve) {
    server = site.getServer();
    server.wait();
    log.info(`Web server started at http://${server.hostname}:${server.port}/`);
  }

  if (dryRun) {
    log.info("Dry-run enabled. This mode is for testing purposes, no files will be saved");
    site.writer = new EmptyWriter();
  }

  log.info("Preparing to build the site");

  try {
    await buildSite(site);
  } catch (error) {
    console.error(inspect(error));
  }

  if (dryRun && log.hasErrors) {
    log.output();
    exit(1);
  }

  if (server || watch) {
    site.use(dev({ serve }));
  } else if (log.hasErrors) {
    log.output();
    exit(1);
  }

  log.output();
}
