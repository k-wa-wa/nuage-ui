// @vitest-environment node
import { afterEach, describe, expect, test } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseCliArgs } from "./cliArgs.js";
import { loadI18nConfig, resolveI18nConfig, type ResolvedI18nConfig } from "./config.js";
import { generateMessageArgsFile, generateMessageArgsSource, runGenerateTypes } from "./generate-types.js";
import { verifyTranslations } from "./verify.js";

const tempDirs: string[] = [];

function createTempDir(prefix = "nuage-ui-intl-test-"): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function sortRecord(obj: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(obj).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
  );
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("CLI 引数解析 (parseCliArgs)", () => {
  test("--config / -c / --help を正しく解析し、不正引数を拒否する", () => {
    expect(parseCliArgs([])).toEqual({ configPath: undefined, help: false });
    expect(parseCliArgs(["--help"])).toEqual({ configPath: undefined, help: true });
    expect(parseCliArgs(["-h"])).toEqual({ configPath: undefined, help: true });
    expect(parseCliArgs(["--config", "custom.mjs"])).toEqual({
      configPath: "custom.mjs",
      help: false,
    });
    expect(parseCliArgs(["-c", "a/b.mjs"])).toEqual({ configPath: "a/b.mjs", help: false });
    expect(parseCliArgs(["--config=foo.mjs"])).toEqual({ configPath: "foo.mjs", help: false });

    expect(() => parseCliArgs(["--config"])).toThrow(/Missing value for option "--config"/);
    expect(() => parseCliArgs(["--config="])).toThrow(/Missing value for option "--config="/);
    expect(() => parseCliArgs(["--unknown"])).toThrow(/Unknown CLI argument: "--unknown"/);
  });
});

describe("設定読み込みと検証 (resolveI18nConfig / loadI18nConfig)", () => {
  const validRawConfig = {
    localesDir: "src/i18n/locales",
    supportedLocales: ["ja", "en"],
    sourceLocale: "ja",
    generatedTypesFile: "src/i18n/generated/messageArgs.ts",
    srcDir: "src",
    i18nDir: "src/i18n",
  };

  test("必須項目が欠落・不正な場合は黙って既定値で続けずエラーにする", () => {
    const base = "/tmp/app";
    expect(() => resolveI18nConfig(null, base)).toThrow(/plain object/);
    expect(() => resolveI18nConfig({ ...validRawConfig, localesDir: "" }, base)).toThrow(
      /"localesDir"/,
    );
    expect(() => resolveI18nConfig({ ...validRawConfig, supportedLocales: [] }, base)).toThrow(
      /"supportedLocales"/,
    );
    expect(() =>
      resolveI18nConfig({ ...validRawConfig, supportedLocales: ["ja", "ja"] }, base),
    ).toThrow(/duplicate entry "ja"/);
    expect(() => resolveI18nConfig({ ...validRawConfig, sourceLocale: "fr" }, base)).toThrow(
      /"sourceLocale".*must be included in "supportedLocales"/,
    );
    expect(() => resolveI18nConfig({ ...validRawConfig, generatedTypesFile: undefined }, base)).toThrow(
      /"generatedTypesFile"/,
    );
    expect(() => resolveI18nConfig({ ...validRawConfig, srcDir: undefined }, base)).toThrow(
      /"srcDir"/,
    );
    expect(() => resolveI18nConfig({ ...validRawConfig, i18nDir: undefined }, base)).toThrow(
      /"i18nDir"/,
    );
  });

  test("配列 srcDir・checkForbiddenApis: false・keyNamingRules: null をサポートする", () => {
    const base = "/tmp/next-app";
    const resolved = resolveI18nConfig(
      {
        localesDir: "lib/i18n/locales",
        supportedLocales: ["ja"],
        sourceLocale: "ja",
        generatedTypesFile: "lib/i18n/generated/messageArgs.ts",
        srcDir: ["app", "components", "lib"],
        checkForbiddenApis: false,
        keyNamingRules: null,
      },
      base,
    );

    expect(resolved.srcDirs).toEqual([
      path.resolve(base, "app"),
      path.resolve(base, "components"),
      path.resolve(base, "lib"),
    ]);
    expect(resolved.i18nDirs).toEqual([]);
    expect(resolved.checkForbiddenApis).toBe(false);
    expect(resolved.keyNamingRules).toBeNull();
  });

  test("nuage-i18n.config.mjs の既定検出と --config 指定による読み込みが動作する", async () => {
    const dir = createTempDir();
    await expect(loadI18nConfig({ cwd: dir })).rejects.toThrow(/Missing i18n config file/);
    await expect(
      loadI18nConfig({ cwd: dir, configPath: "nonexistent.mjs" }),
    ).rejects.toThrow(/Config file not found/);

    const configFile = path.join(dir, "nuage-i18n.config.mjs");
    fs.writeFileSync(
      configFile,
      `export default ${JSON.stringify(validRawConfig, null, 2)};\n`,
      "utf8",
    );

    const loaded = await loadI18nConfig({ cwd: dir });
    expect(loaded.configPath).toBe(configFile);
    expect(loaded.config.localesDir).toBe(path.join(dir, "src/i18n/locales"));
    expect(loaded.config.sourceCatalogFile).toBe(path.join(dir, "src/i18n/locales/ja.json"));

    const altDir = path.join(dir, "nested");
    fs.mkdirSync(altDir, { recursive: true });
    const altConfig = path.join(altDir, "custom.config.mjs");
    fs.writeFileSync(
      altConfig,
      `export default ${JSON.stringify({ ...validRawConfig, supportedLocales: ["ja"] }, null, 2)};\n`,
      "utf8",
    );
    const loadedAlt = await loadI18nConfig({ cwd: dir, configPath: "nested/custom.config.mjs" });
    expect(loadedAlt.config.baseDir).toBe(altDir);
    expect(loadedAlt.config.supportedLocales).toEqual(["ja"]);
  });
});

describe("ICU 引数型生成 (generate-types)", () => {
  test("ICU 構文から期待どおりの引数型を生成し、重複引数を統合し、タグや矛盾型を拒否する", () => {
    const source = generateMessageArgsSource({
      catalog: {
        "common.plain": "{name} さん",
        "common.none": "固定文言",
        "common.count": "{count, plural, other{{count, number} 件}}",
        "common.pluralPlain": "{n, plural, other{{n} 件}}",
        "common.ordinal": "{rank, selectordinal, one{#位} other{#位}}",
        "common.when": "{d, date} {t, time}",
        "common.stringWithNumber": "{x} {x, number}",
        "common.stringWithDate": "{x} {x, date}",
        "common.selectWithOther": "{kind, select, alert{警告} dm{DM} other{その他}}",
      },
    });

    expect(source).toContain("export type MessageArgs = {");
    expect(source).toContain("'common.none': {}");
    expect(source).toContain("'common.plain': { name: string }");
    expect(source).toContain("'common.count': { count: number }");
    expect(source).toContain("'common.pluralPlain': { n: number }");
    expect(source).toContain("'common.ordinal': { rank: number }");
    expect(source).toContain("'common.when': { d: Date | number; t: Date | number }");
    expect(source).toContain("'common.stringWithNumber': { x: number }");
    expect(source).toContain("'common.stringWithDate': { x: Date | number }");
    expect(source).toContain("'common.selectWithOther': { kind: 'alert' | 'dm' | string }");

    // 辞書順で出力される
    expect(source.indexOf("'common.count'")).toBeLessThan(source.indexOf("'common.none'"));

    expect(() =>
      generateMessageArgsSource({
        catalog: { "common.tag": "<bold>強調</bold>" },
      }),
    ).toThrow(/Rich text tag "<bold>" is not supported/);

    expect(() =>
      generateMessageArgsSource({
        catalog: { "common.conflict": "{x, number} {x, select, a{1} other{2}}" },
      }),
    ).toThrow(/Incompatible ICU argument types for "x"/);
  });

  test("generateMessageArgsFile と runGenerateTypes がディレクトリを作成して型ファイルを書き出す", () => {
    const dir = createTempDir();
    const localesDir = path.join(dir, "locales");
    fs.mkdirSync(localesDir, { recursive: true });
    const jaFile = path.join(localesDir, "ja.json");
    const outFile = path.join(dir, "generated/messageArgs.ts");

    fs.writeFileSync(jaFile, JSON.stringify({ "alerts.title": "アラート" }), "utf8");
    const res = generateMessageArgsFile({ catalogFile: jaFile, outFile });
    expect(res.count).toBe(1);
    expect(fs.readFileSync(outFile, "utf8")).toContain("'alerts.title': {}");

    const config = resolveI18nConfig(
      {
        localesDir: "locales",
        supportedLocales: ["ja"],
        sourceLocale: "ja",
        generatedTypesFile: "generated/messageArgs.ts",
        srcDir: "src",
        i18nDir: "src/i18n",
      },
      dir,
    );
    const runRes = runGenerateTypes(config);
    expect(runRes.count).toBe(1);
  });
});

describe("翻訳カタログ検証 (verifyTranslations)", () => {
  function setupProject(options: {
    ja: Record<string, string>;
    en?: Record<string, string>;
    codeFiles: Record<string, string>;
    supportedLocales?: string[];
    keyNamingRules?: ResolvedI18nConfig["keyNamingRules"];
    checkForbiddenApis?: boolean;
    generateTypes?: boolean;
  }): ResolvedI18nConfig {
    const dir = createTempDir();
    const localesDir = path.join(dir, "src/i18n/locales");

    fs.mkdirSync(localesDir, { recursive: true });
    fs.writeFileSync(path.join(localesDir, "ja.json"), JSON.stringify(options.ja, null, 2), "utf8");
    if (options.en !== undefined) {
      fs.writeFileSync(
        path.join(localesDir, "en.json"),
        JSON.stringify(options.en, null, 2),
        "utf8",
      );
    }

    for (const [relPath, content] of Object.entries(options.codeFiles)) {
      const absPath = path.join(dir, relPath);
      fs.mkdirSync(path.dirname(absPath), { recursive: true });
      fs.writeFileSync(absPath, content, "utf8");
    }

    const config = resolveI18nConfig(
      {
        localesDir: "src/i18n/locales",
        supportedLocales: options.supportedLocales ?? (options.en ? ["ja", "en"] : ["ja"]),
        sourceLocale: "ja",
        generatedTypesFile: "src/i18n/generated/messageArgs.ts",
        srcDir: "src",
        i18nDir: "src/i18n",
        keyNamingRules: options.keyNamingRules,
        checkForbiddenApis: options.checkForbiddenApis ?? true,
      },
      dir,
    );

    if (options.generateTypes !== false) {
      runGenerateTypes(config);
    }

    return config;
  }

  const baseJa = sortRecord({
    "alerts.title": "アラート",
    "channel.timeline.dm.introText": "{botName} との DM",
    "common.repliesCount": "{count, plural, other{{count, number} 件の返信}}",
  });
  const baseEn = sortRecord({
    "alerts.title": "Alerts",
    "channel.timeline.dm.introText": "DM with {botName}",
    "common.repliesCount": "{count, plural, one{{count, number} reply} other{{count, number} replies}}",
  });
  const baseCode = {
    "src/i18n/t.ts": "import { createT } from '@nuage/ui/intl';\nexport { createT };\n",
    "src/pages/AlertsPage.tsx":
      "export const keys = ['alerts.title', 'channel.timeline.dm.introText', 'common.repliesCount'];\n",
  };

  test("正常なマルチロケール構成および単一ロケール構成を通過させる", () => {
    const multiConfig = setupProject({
      ja: baseJa,
      en: baseEn,
      codeFiles: baseCode,
    });
    expect(verifyTranslations(multiConfig)).toEqual({ count: 3, catalogs: 2 });

    const singleConfig = setupProject({
      ja: { single_key: "単一" },
      codeFiles: { "src/App.tsx": "export const k = 'single_key';\n" },
      supportedLocales: ["ja"],
      keyNamingRules: null,
    });
    expect(verifyTranslations(singleConfig)).toEqual({ count: 1, catalogs: 1 });
  });

  test("en.json のキー欠落・余剰・ICU 構造不一致を検出する", () => {
    const missingEn = { ...baseEn };
    delete missingEn["alerts.title"];
    const cfgMissing = setupProject({ ja: baseJa, en: missingEn, codeFiles: baseCode });
    expect(() => verifyTranslations(cfgMissing)).toThrow(
      /Missing translation keys for locale en: alerts\.title/,
    );

    const extraEn = sortRecord({ ...baseEn, "unknown.extra.title": "Extra" });
    const cfgExtra = setupProject({ ja: baseJa, en: extraEn, codeFiles: baseCode });
    expect(() => verifyTranslations(cfgExtra)).toThrow(
      /Extra translation keys for locale en: unknown\.extra\.title/,
    );

    const diffVarEn = { ...baseEn, "channel.timeline.dm.introText": "DM history." };
    const cfgDiff = setupProject({ ja: baseJa, en: diffVarEn, codeFiles: baseCode });
    expect(() => verifyTranslations(cfgDiff)).toThrow(
      /structurally different from ja: channel\.timeline\.dm\.introText/,
    );
  });

  test("ICU 構文不備・空文字・カタログ欠落を検出する", () => {
    const brokenIcu = { ...baseEn, "common.repliesCount": "{count, plural, broken" };
    expect(() =>
      verifyTranslations(setupProject({ ja: baseJa, en: brokenIcu, codeFiles: baseCode })),
    ).toThrow(/\[en\.json\] Invalid ICU syntax for key "common\.repliesCount"/);

    const emptyMsg = { ...baseEn, "alerts.title": "   " };
    expect(() =>
      verifyTranslations(setupProject({ ja: baseJa, en: emptyMsg, codeFiles: baseCode })),
    ).toThrow(/\[en\.json\] Empty or non-string message for key "alerts\.title"/);

    const missingCatalog = setupProject({
      ja: baseJa,
      codeFiles: baseCode,
      supportedLocales: ["ja", "en"],
    });
    expect(() => verifyTranslations(missingCatalog)).toThrow(
      /Missing translation catalog for supported locale "en"/,
    );
  });

  test("未使用キー（コメント内のみ出現を含む）と辞書順違反を検出する", () => {
    const cfgUnused = setupProject({
      ja: sortRecord({ ...baseJa, "common.unused": "未使用" }),
      en: sortRecord({ ...baseEn, "common.unused": "Unused" }),
      codeFiles: {
        ...baseCode,
        "src/pages/Unused.tsx": "// 'common.unused'\nexport const ok = true;\n",
      },
    });
    expect(() => verifyTranslations(cfgUnused)).toThrow(
      /Unused keys in ja\.json \(not found in code\): common\.unused/,
    );

    const unsortedJa = {
      "common.repliesCount": baseJa["common.repliesCount"],
      "alerts.title": baseJa["alerts.title"],
      "channel.timeline.dm.introText": baseJa["channel.timeline.dm.introText"],
    };
    const cfgOrder = setupProject({ ja: unsortedJa, en: baseEn, codeFiles: baseCode });
    expect(() => verifyTranslations(cfgOrder)).toThrow(
      /\[ja\.json\] Keys must be sorted in lexicographical order/,
    );
  });

  test("キー命名規則違反と免除スコープを正しく判定する", () => {
    const invalidKeys: Record<string, string> = {
      common: "1階層",
      "common.a.b.c.d": "5階層",
      "common.snake_case": "スネーク",
      "settings.Upper.title": "アッパー",
      "settings.a.b.c.title": "5階層",
      "settings.account.name": "語彙無し",
      "settings.context": "役割大文字無し",
      title: "1階層",
    };

    const jaInvalid = sortRecord({
      ...invalidKeys,
      "common.customThing": "共通",
      "error.custom.code": "エラー",
      "locale.name.fr": "フランス語",
      "ui.customAction": "操作",
    });
    const used = new Set(Object.keys(jaInvalid));
    const cfg = setupProject({
      ja: jaInvalid,
      en: jaInvalid,
      codeFiles: { "src/App.tsx": "export const x = 1;\n" },
    });

    let thrown = "";
    try {
      verifyTranslations(cfg, { usedStringLiterals: used });
    } catch (err) {
      thrown = err instanceof Error ? err.message : String(err);
    }
    expect(thrown).toMatch(/\[ja\.json\] Invalid i18n key name\(s\):/);
    const reported = thrown.replace(/^.*Invalid i18n key name\(s\):\s*/, "").split(", ");
    expect(reported.sort()).toEqual(Object.keys(invalidKeys).sort());
  });

  test("生成型ファイルの欠落・陳腐化と、i18nDir 外での禁止 API 利用を検出する", () => {
    const cfgMissingTypes = setupProject({
      ja: baseJa,
      en: baseEn,
      codeFiles: baseCode,
      generateTypes: false,
    });
    expect(() => verifyTranslations(cfgMissingTypes)).toThrow(/Generated i18n types file is missing/);

    const cfgStaleTypes = setupProject({
      ja: baseJa,
      en: baseEn,
      codeFiles: baseCode,
    });
    fs.writeFileSync(cfgStaleTypes.generatedTypesFile, "export type MessageArgs = {}\n", "utf8");
    expect(() => verifyTranslations(cfgStaleTypes)).toThrow(/Generated i18n types are out of date/);

    // i18nDir 内での formatMessage は許容される
    const cfgInsideI18n = setupProject({
      ja: baseJa,
      en: baseEn,
      codeFiles: {
        ...baseCode,
        "src/i18n/helper.ts": "export const fn = (intl: any) => intl.formatMessage({ id: 'alerts.title' });\n",
      },
    });
    expect(verifyTranslations(cfgInsideI18n).count).toBe(3);

    // i18nDir 外での禁止 API は検出される
    const cfgForbidden = setupProject({
      ja: baseJa,
      en: baseEn,
      codeFiles: {
        ...baseCode,
        "src/pages/BadPage.tsx":
          "import { defineMessages } from 'react-intl';\nexport const m = defineMessages({});\n",
      },
    });
    expect(() => verifyTranslations(cfgForbidden)).toThrow(
      /Forbidden direct react-intl message API usage outside i18nDir[\s\S]*BadPage\.tsx.*defineMessages/,
    );
  });
});
