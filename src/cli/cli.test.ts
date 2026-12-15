// @vitest-environment node
import { afterEach, describe, expect, test } from "vitest";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseCliArgs } from "./cliArgs.js";
import { loadI18nConfig, resolveI18nConfig, type ResolvedI18nConfig } from "./config.js";
import { generateMessageArgsFile, generateMessageArgsSource, runGenerateTypes } from "./generate-types.js";
import type { NuageI18nConfig } from "../intl/configTypes.js";
import { DEFAULT_KEY_NAMING_RULES } from "../intl/naming.js";
import { verifyTranslations } from "./verify.js";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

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

    // 未知キー（打ち間違い）は黙って無視せずエラーにする
    expect(() =>
      resolveI18nConfig({ ...validRawConfig, keyNamingRule: null }, base),
    ).toThrow(/unknown config key\(s\): keyNamingRule/);
    expect(() =>
      resolveI18nConfig({ ...validRawConfig, checkForbiddenAPIs: false, excludeDir: ["tmp"] }, base),
    ).toThrow(/unknown config key\(s\): checkForbiddenAPIs, excludeDir/);
  });

  test("独自の keyNamingRules の全バリデーション分岐と正常な配列指定を検証する", () => {
    const base = "/tmp/app";
    const baseRules = {
      segmentPattern: /^[a-z][a-zA-Z0-9]*$/,
      minDepth: 2,
      maxDepth: 4,
      exemptScopes: ["common", "error"],
      itemRoles: ["title", "label"],
    };

    const validResolved = resolveI18nConfig(
      { ...validRawConfig, keyNamingRules: baseRules },
      base,
    );
    expect(validResolved.keyNamingRules?.exemptScopes).toEqual(new Set(["common", "error"]));

    expect(() =>
      resolveI18nConfig({ ...validRawConfig, keyNamingRules: "invalid" }, base),
    ).toThrow(/"keyNamingRules" must be an object, null, or undefined/);
    expect(() =>
      resolveI18nConfig({ ...validRawConfig, keyNamingRules: { ...baseRules, extra: true } }, base),
    ).toThrow(/unknown keyNamingRules key\(s\): extra/);
    expect(() =>
      resolveI18nConfig(
        { ...validRawConfig, keyNamingRules: { ...baseRules, segmentPattern: "^[a-z]+$" } },
        base,
      ),
    ).toThrow(/"keyNamingRules\.segmentPattern" must be a RegExp/);
    expect(() =>
      resolveI18nConfig(
        { ...validRawConfig, keyNamingRules: { ...baseRules, minDepth: 0 } },
        base,
      ),
    ).toThrow(/"keyNamingRules\.minDepth" must be a positive integer/);
    expect(() =>
      resolveI18nConfig(
        { ...validRawConfig, keyNamingRules: { ...baseRules, minDepth: 1.5 } },
        base,
      ),
    ).toThrow(/"keyNamingRules\.minDepth" must be a positive integer/);
    expect(() =>
      resolveI18nConfig(
        { ...validRawConfig, keyNamingRules: { ...baseRules, minDepth: 3, maxDepth: 2 } },
        base,
      ),
    ).toThrow(/"keyNamingRules\.maxDepth" must be an integer >= minDepth/);
    expect(() =>
      resolveI18nConfig(
        { ...validRawConfig, keyNamingRules: { ...baseRules, exemptScopes: "common" } },
        base,
      ),
    ).toThrow(/"keyNamingRules\.exemptScopes" must be a Set<string> or string\[\]/);
    expect(() =>
      resolveI18nConfig(
        { ...validRawConfig, keyNamingRules: { ...baseRules, exemptScopes: new Set([""]) } },
        base,
      ),
    ).toThrow(/"keyNamingRules\.exemptScopes" entries must be non-empty strings/);
    expect(() =>
      resolveI18nConfig(
        { ...validRawConfig, keyNamingRules: { ...baseRules, exemptScopes: [123] } },
        base,
      ),
    ).toThrow(/"keyNamingRules\.exemptScopes" entries must be non-empty strings/);
    const validWithDescriptions = resolveI18nConfig(
      {
        ...validRawConfig,
        keyNamingRules: {
          ...baseRules,
          itemRoleDescriptions: { title: "Screen heading" },
        },
      },
      base,
    );
    expect(validWithDescriptions.keyNamingRules?.itemRoleDescriptions).toEqual({
      title: "Screen heading",
    });

    expect(() =>
      resolveI18nConfig(
        { ...validRawConfig, keyNamingRules: { ...baseRules, itemRoleDescriptions: "bad" } },
        base,
      ),
    ).toThrow(/"keyNamingRules\.itemRoleDescriptions" must be a plain object/);
    expect(() =>
      resolveI18nConfig(
        { ...validRawConfig, keyNamingRules: { ...baseRules, itemRoleDescriptions: { title: " " } } },
        base,
      ),
    ).toThrow(/"keyNamingRules\.itemRoleDescriptions\.title" must be a non-empty string/);
    expect(() =>
      resolveI18nConfig(
        {
          ...validRawConfig,
          keyNamingRules: {
            ...baseRules,
            itemRoles: ["heading"],
            itemRoleDescriptions: { heding: "Section heading" },
          },
        },
        base,
      ),
    ).toThrow(
      /Invalid i18n config: "keyNamingRules\.itemRoleDescriptions" has unknown role\(s\): heding/,
    );
    expect(() =>
      resolveI18nConfig(
        { ...validRawConfig, keyNamingRules: { ...baseRules, itemRoles: [] } },
        base,
      ),
    ).toThrow(/"keyNamingRules\.itemRoles" must be a non-empty string\[\]/);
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

  test("nuage-i18n.config.mjs の既定検出・--config 指定・存在しないディレクトリ拒否が動作する", async () => {
    const dir = createTempDir();
    await expect(loadI18nConfig({ cwd: dir })).rejects.toThrow(/Missing i18n config file/);
    await expect(
      loadI18nConfig({ cwd: dir, configPath: "nonexistent.mjs" }),
    ).rejects.toThrow(/Config file not found/);

    fs.mkdirSync(path.join(dir, "src/i18n/locales"), { recursive: true });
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
    fs.mkdirSync(path.join(altDir, "src/i18n/locales"), { recursive: true });
    const altConfig = path.join(altDir, "custom.config.mjs");
    fs.writeFileSync(
      altConfig,
      `export default ${JSON.stringify({ ...validRawConfig, supportedLocales: ["ja"] }, null, 2)};\n`,
      "utf8",
    );
    const loadedAlt = await loadI18nConfig({ cwd: dir, configPath: "nested/custom.config.mjs" });
    expect(loadedAlt.config.baseDir).toBe(altDir);
    expect(loadedAlt.config.supportedLocales).toEqual(["ja"]);

    // 存在しない srcDir / ファイル指定の i18nDir は設定解決時にエラーになる
    const badSrcConfig = path.join(dir, "bad-src.config.mjs");
    fs.writeFileSync(
      badSrcConfig,
      `export default ${JSON.stringify({ ...validRawConfig, srcDir: ["src", "scr"] }, null, 2)};\n`,
      "utf8",
    );
    await expect(
      loadI18nConfig({ cwd: dir, configPath: "bad-src.config.mjs" }),
    ).rejects.toThrow(/"srcDir" directory does not exist/);

    const fileAsDir = path.join(dir, "not-a-dir.txt");
    fs.writeFileSync(fileAsDir, "x", "utf8");
    const badFileConfig = path.join(dir, "bad-file.config.mjs");
    fs.writeFileSync(
      badFileConfig,
      `export default ${JSON.stringify({ ...validRawConfig, i18nDir: "not-a-dir.txt" }, null, 2)};\n`,
      "utf8",
    );
    await expect(
      loadI18nConfig({ cwd: dir, configPath: "bad-file.config.mjs" }),
    ).rejects.toThrow(/"i18nDir" path is not a directory/);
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
        "common.selectMergedUnion":
          "{kind, select, alert{警告} dm{DM} other{他}} {kind, select, dm{DM} system{システム} other{他}}",
        "common.selectWithPlain": "{kind} {kind, select, alert{警告} other{他}}",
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
    expect(source).toContain(
      "'common.selectMergedUnion': { kind: 'alert' | 'dm' | 'system' | string }",
    );
    expect(source).toContain("'common.selectWithPlain': { kind: 'alert' | string }");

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
    keyNamingRules?: NuageI18nConfig["keyNamingRules"];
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
      /structurally different from ja: channel\.timeline\.dm\.introText[\s\S]*Hint:/,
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
      /Unused keys in ja\.json \(not found in code\): common\.unused[\s\S]*satisfies Record<\.\.\., MessageId>/,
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

  test("キー命名規則違反ごとに理由・複数違反・語彙説明・免除スコープを出し、独自ルールでも動作する", () => {
    const invalidKeys: Record<string, string> = {
      "Bad_Scope.a.b.c.name": "複数違反",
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
      "settings.sendTestLabel": "接尾辞形式は有効",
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

    expect(thrown).toMatch(/^\[ja\.json\] Invalid i18n key name\(s\):/);

    const keyLines = thrown
      .split("\n")
      .filter((line) => line.startsWith('  - "'));
    const reportedKeys = keyLines.map((line) => line.match(/^  - "([^"]+)":/)?.[1]);
    expect(reportedKeys.sort()).toEqual(Object.keys(invalidKeys).sort());

    const lineFor = (key: string): string => {
      const found = keyLines.find((line) => line.startsWith(`  - "${key}": `));
      expect(found).toBeDefined();
      return found!;
    };

    // 階層数違反
    expect(lineFor("common")).toContain("depth is 1 (expected 2-4 segments)");
    expect(lineFor("settings.a.b.c.title")).toContain("depth is 5 (expected 2-4 segments)");

    // 階層の形（segmentPattern）違反
    expect(lineFor("common.snake_case")).toContain(
      'segment "snake_case" does not match /^[a-z][a-zA-Z0-9]*$/',
    );
    expect(lineFor("settings.Upper.title")).toContain(
      'segment "Upper" does not match /^[a-z][a-zA-Z0-9]*$/',
    );

    // 末尾の項目語彙違反（接尾辞例を含む）
    expect(lineFor("settings.account.name")).toContain('last segment "name"');
    expect(lineFor("settings.account.name")).toContain("sendTestLabel");
    expect(lineFor("settings.context")).toContain('last segment "context"');

    // 1 つのキーに対する複数違反がすべて出る
    const multiLine = lineFor("Bad_Scope.a.b.c.name");
    expect(multiLine).toContain("depth is 5 (expected 2-4 segments)");
    expect(multiLine).toContain('segment "Bad_Scope" does not match /^[a-z][a-zA-Z0-9]*$/');
    expect(multiLine).toContain('last segment "name"');

    // 一度だけ語彙の説明と免除スコープが出る
    expect(thrown.match(/Allowed item roles:/g)).toHaveLength(1);
    for (const role of DEFAULT_KEY_NAMING_RULES.itemRoles) {
      const desc = DEFAULT_KEY_NAMING_RULES.itemRoleDescriptions?.[role];
      expect(desc).toBeTruthy();
      expect(thrown).toContain(`  - ${role}: ${desc}`);
    }
    expect(thrown).toContain(
      "Exempt scopes (last segment role check skipped): common, error, locale, ui",
    );

    // 独自 keyNamingRules（v0.2.0 互換・説明あり/なし混在）でも動作する
    const customJa = sortRecord({
      "a.b.c": "3階層",
      "alerts.badRole": "エラー",
    });
    const customCfg = setupProject({
      ja: customJa,
      en: customJa,
      codeFiles: { "src/App.tsx": "export const keys = ['a.b.c', 'alerts.badRole'];\n" },
      keyNamingRules: {
        segmentPattern: /^[a-z][a-zA-Z0-9]*$/,
        minDepth: 2,
        maxDepth: 2,
        exemptScopes: [],
        itemRoles: ["heading", "customBadge"],
        itemRoleDescriptions: { heading: "Section heading" },
      },
    });
    let customThrown = "";
    try {
      verifyTranslations(customCfg);
    } catch (err) {
      customThrown = err instanceof Error ? err.message : String(err);
    }
    expect(customThrown).toContain("depth is 3 (expected 2 segments)");
    expect(customThrown).toContain('last segment "badRole"');
    expect(customThrown).toContain("sendTestHeading");
    expect(customThrown).toContain("  - heading: Section heading");
    expect(customThrown).toContain("\n  - customBadge\n");
    expect(customThrown).not.toContain("customBadge:");
    expect(customThrown).toContain("Exempt scopes (last segment role check skipped): (none)");

    // v0.2.0 形式（itemRoleDescriptions 省略）でもそのまま動く
    const legacyJa = { "alerts.badRole": "エラー" };
    const legacyCfg = setupProject({
      ja: legacyJa,
      en: legacyJa,
      codeFiles: { "src/App.tsx": "export const k = 'alerts.badRole';\n" },
      keyNamingRules: {
        segmentPattern: /^[a-z][a-zA-Z0-9]*$/,
        minDepth: 2,
        maxDepth: 3,
        exemptScopes: ["common"],
        itemRoles: ["title"],
      },
    });
    let legacyThrown = "";
    try {
      verifyTranslations(legacyCfg);
    } catch (err) {
      legacyThrown = err instanceof Error ? err.message : String(err);
    }
    expect(legacyThrown).toContain("  - title\n");
    expect(legacyThrown).toContain("Exempt scopes (last segment role check skipped): common");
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

  test("excludeDirs・配列 i18nDir・存在しない srcDir/i18nDir の検証が動作する", () => {
    const dir = createTempDir();
    const localesDir = path.join(dir, "src/i18n/locales");
    fs.mkdirSync(localesDir, { recursive: true });
    fs.mkdirSync(path.join(dir, "src/i18n"), { recursive: true });
    fs.mkdirSync(path.join(dir, "src/shared/i18n"), { recursive: true });
    fs.mkdirSync(path.join(dir, "src/stories"), { recursive: true });
    fs.mkdirSync(path.join(dir, "src/pages"), { recursive: true });

    const ja = sortRecord({ "alerts.title": "アラート", "common.storyOnly": "ストーリー" });
    const en = sortRecord({ "alerts.title": "Alerts", "common.storyOnly": "Story" });
    fs.writeFileSync(path.join(localesDir, "ja.json"), JSON.stringify(ja), "utf8");
    fs.writeFileSync(path.join(localesDir, "en.json"), JSON.stringify(en), "utf8");

    // i18nDir を配列指定し、両方のディレクトリで直接 API 呼び出しを許可する
    fs.writeFileSync(
      path.join(dir, "src/i18n/t.ts"),
      "export const a = (intl: any) => intl.formatMessage({ id: 'alerts.title' });\n",
      "utf8",
    );
    fs.writeFileSync(
      path.join(dir, "src/shared/i18n/helper.ts"),
      "export const b = (intl: any) => intl.formatMessage({ id: 'alerts.title' });\n",
      "utf8",
    );
    fs.writeFileSync(
      path.join(dir, "src/pages/Home.tsx"),
      "export const keys = ['alerts.title'];\n",
      "utf8",
    );
    // excludeDirs 配下のファイルにだけ存在するキーは未使用扱いとなり、禁止 API も走査から外れる
    fs.writeFileSync(
      path.join(dir, "src/stories/Alert.stories.tsx"),
      "import { defineMessages } from 'react-intl';\nexport const s = ['common.storyOnly', defineMessages({})];\n",
      "utf8",
    );

    const cfgWithExclude = resolveI18nConfig(
      {
        localesDir: "src/i18n/locales",
        supportedLocales: ["ja", "en"],
        sourceLocale: "ja",
        generatedTypesFile: "src/i18n/generated/messageArgs.ts",
        srcDir: "src",
        i18nDir: ["src/i18n", "src/shared/i18n"],
        excludeDirs: ["src/stories"],
      },
      dir,
    );
    runGenerateTypes(cfgWithExclude);

    expect(() => verifyTranslations(cfgWithExclude)).toThrow(
      /Unused keys in ja\.json \(not found in code\): common\.storyOnly/,
    );

    // common.storyOnly をアプリコード側でも参照すれば、配列 i18nDir + excludeDirs で通る
    fs.writeFileSync(
      path.join(dir, "src/pages/Home.tsx"),
      "export const keys = ['alerts.title', 'common.storyOnly'];\n",
      "utf8",
    );
    expect(verifyTranslations(cfgWithExclude)).toEqual({ count: 2, catalogs: 2 });

    // 存在しない srcDir を含む配列は黙って飛ばさずエラーにする
    const cfgMissingSrc = resolveI18nConfig(
      {
        localesDir: "src/i18n/locales",
        supportedLocales: ["ja", "en"],
        sourceLocale: "ja",
        generatedTypesFile: "src/i18n/generated/messageArgs.ts",
        srcDir: ["src", "scr"],
        i18nDir: ["src/i18n"],
      },
      dir,
    );
    expect(() => verifyTranslations(cfgMissingSrc)).toThrow(
      /"srcDir" directory does not exist/,
    );
  });
});

describe("ビルド済み CLI bin の通し実行 (shebang / naming.js 解決 / exitCode)", () => {
  test("nuage-i18n-types と nuage-i18n-verify を実行可能ファイルとして起動できる", () => {
    const workDir = createTempDir("nuage-cli-e2e-");
    const outDir = path.join(workDir, "dist");
    const tscBin = path.join(
      REPO_ROOT,
      "node_modules",
      ".bin",
      process.platform === "win32" ? "tsc.cmd" : "tsc",
    );

    execFileSync(
      tscBin,
      ["-p", path.join(REPO_ROOT, "tsconfig.cli.build.json"), "--outDir", outDir],
      { cwd: REPO_ROOT, stdio: "pipe" },
    );

    fs.writeFileSync(path.join(workDir, "package.json"), '{"type":"module"}\n', "utf8");
    fs.symlinkSync(path.join(REPO_ROOT, "node_modules"), path.join(workDir, "node_modules"), "dir");

    const typesBin = path.join(outDir, "cli/nuage-i18n-types.js");
    const verifyBin = path.join(outDir, "cli/nuage-i18n-verify.js");
    fs.chmodSync(typesBin, 0o755);
    fs.chmodSync(verifyBin, 0o755);

    const appDir = path.join(workDir, "app");
    fs.mkdirSync(path.join(appDir, "src/i18n/locales"), { recursive: true });
    fs.mkdirSync(path.join(appDir, "src/pages"), { recursive: true });
    fs.writeFileSync(
      path.join(appDir, "src/i18n/locales/ja.json"),
      JSON.stringify({ "alerts.title": "アラート" }),
      "utf8",
    );
    fs.writeFileSync(
      path.join(appDir, "src/i18n/locales/en.json"),
      JSON.stringify({ "alerts.title": "Alerts" }),
      "utf8",
    );
    fs.writeFileSync(
      path.join(appDir, "src/pages/App.tsx"),
      "export const id = 'alerts.title';\n",
      "utf8",
    );
    fs.writeFileSync(
      path.join(appDir, "nuage-i18n.config.mjs"),
      `export default {
  localesDir: 'src/i18n/locales',
  supportedLocales: ['ja', 'en'],
  sourceLocale: 'ja',
  generatedTypesFile: 'src/i18n/generated/messageArgs.ts',
  srcDir: 'src',
  i18nDir: 'src/i18n',
};\n`,
      "utf8",
    );

    // --help は終了コード 0
    const helpRes = spawnSync(typesBin, ["--help"], { cwd: appDir, encoding: "utf8" });
    expect(helpRes.status).toBe(0);
    expect(helpRes.stdout).toContain("Usage: nuage-i18n-types");

    // 正常実行で型生成し、続けて verify が成功（dist/intl/naming.js も解決される）
    const typesRes = spawnSync(typesBin, [], { cwd: appDir, encoding: "utf8" });
    expect(typesRes.status).toBe(0);
    expect(typesRes.stdout).toContain("Generated src/i18n/generated/messageArgs.ts");

    const verifyRes = spawnSync(verifyBin, ["--config", "nuage-i18n.config.mjs"], {
      cwd: appDir,
      encoding: "utf8",
    });
    expect(verifyRes.status).toBe(0);
    expect(verifyRes.stdout).toContain("i18n verified: 1 messages across 2 translation catalog(s).");

    // 打ち間違いキーを含む不正設定では終了コード 1
    fs.writeFileSync(
      path.join(appDir, "bad.config.mjs"),
      `export default {
  localesDir: 'src/i18n/locales',
  supportedLocales: ['ja', 'en'],
  sourceLocale: 'ja',
  generatedTypesFile: 'src/i18n/generated/messageArgs.ts',
  srcDir: 'src',
  i18nDir: 'src/i18n',
  keyNamingRule: null,
};\n`,
      "utf8",
    );
    const badRes = spawnSync(verifyBin, ["--config=bad.config.mjs"], {
      cwd: appDir,
      encoding: "utf8",
    });
    expect(badRes.status).toBe(1);
    expect(badRes.stderr).toContain("unknown config key(s): keyNamingRule");
  });
});
