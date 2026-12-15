#!/usr/bin/env node
import { parseCliArgs } from "./cliArgs.js";
import { loadI18nConfig } from "./config.js";
import { verifyTranslations } from "./verify.js";

const HELP_TEXT = `Usage: nuage-i18n-verify [--config <path>]

Verify i18n catalogs, ICU syntax/structure, key naming/order, unused keys, generated types freshness, forbidden API usages, and hardcoded UI text.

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
  const result = verifyTranslations(config);
  console.log(
    `i18n verified: ${result.count} messages across ${result.catalogs} translation catalog(s).`,
  );
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`nuage-i18n-verify failed: ${message}`);
  process.exitCode = 1;
});
