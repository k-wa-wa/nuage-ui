export interface ParsedCliArgs {
  configPath?: string;
  help: boolean;
}

/**
 * CLI 引数（`--config` / `-c` / `--help` / `-h`）を解析する。
 * 未知の引数や値欠落は例外を送出する。
 */
export function parseCliArgs(argv: readonly string[]): ParsedCliArgs {
  let configPath: string | undefined;
  let help = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      help = true;
      continue;
    }
    if (arg === "--config" || arg === "-c") {
      const next = argv[i + 1];
      if (!next || next.startsWith("-")) {
        throw new Error(`Missing value for option "${arg}"`);
      }
      configPath = next;
      i += 1;
      continue;
    }
    if (arg.startsWith("--config=")) {
      const value = arg.slice("--config=".length);
      if (!value) {
        throw new Error('Missing value for option "--config="');
      }
      configPath = value;
      continue;
    }
    throw new Error(`Unknown CLI argument: "${arg}"`);
  }

  return { configPath, help };
}
