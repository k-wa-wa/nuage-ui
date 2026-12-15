#!/usr/bin/env node
import path from "node:path";
import { parseCliArgs } from "./cliArgs.js";
import { loadI18nConfig } from "./config.js";
import { runGenerateTypes } from "./generate-types.js";

const HELP_TEXT = `Usage: nuage-i18n-types [--config <path>]

Generate TypeScript MessageArgs types from the configured sourceLocale ICU catalog.

Options:
  -c, --config <path>  Path to i18n config file (default: nuage-i18n.config.mjs)
  -h, --help           Show this help message
`;

async function main(): Promise<void> {
  const args = parseCliArgs(process.argv.slice(2));
  if (args.help) {
    console.log(HELP_TEXT.trimEnd());
    return;
  }

  const { config } = await loadI18nConfig({ configPath: args.configPath });
  const result = runGenerateTypes(config);
  const relOut = path.relative(process.cwd(), result.outFile) || result.outFile;
  console.log(`Generated ${relOut} with ${result.count} message signatures.`);
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`nuage-i18n-types failed: ${message}`);
  process.exitCode = 1;
});
