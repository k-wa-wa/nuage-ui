import { afterEach, describe, expect, test } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { createIntl as createCoreIntl, createIntlCache } from "@formatjs/intl";
import { createIntl as createReactIntl, IntlProvider } from "react-intl";
import * as rootExports from "../index.js";
import {
  createT,
  DEFAULT_KEY_NAMING_RULES,
  useT,
  type MessageIdOf,
  type TranslateFn,
} from "../intl.js";

afterEach(() => {
  cleanup();
});

type TestMessages = {
  "alerts.title": {};
  "alerts.filter.firing.countLabel": { count: number };
  "common.greeting": { name: string };
  "common.repliesCount": { count: number };
  "message.kindLabel": { kind: "alert" | "dm" };
  "message.updatedAtText": { at: Date | number };
};

const JA_MESSAGES: Record<MessageIdOf<TestMessages>, string> = {
  "alerts.title": "アラート",
  "alerts.filter.firing.countLabel": "発火中 ({count, number})",
  "common.greeting": "こんにちは、{name} さん",
  "common.repliesCount": "{count, plural, other{{count, number} 件の返信}}",
  "message.kindLabel": "{kind, select, alert{アラート} dm{DM} other{その他}}",
  "message.updatedAtText": "更新: {at, date, short}",
};

const EN_MESSAGES: Record<MessageIdOf<TestMessages>, string> = {
  "alerts.title": "Alerts",
  "alerts.filter.firing.countLabel": "Firing ({count, number})",
  "common.greeting": "Hello, {name}",
  "common.repliesCount": "{count, plural, one{{count, number} reply} other{{count, number} replies}}",
  "message.kindLabel": "{kind, select, alert{Alert} dm{DM} other{Other}}",
  "message.updatedAtText": "Updated: {at, date, short}",
};

describe("@nuage/ui/intl (createT / useT)", () => {
  test("既存の @nuage/ui ルートエントリからは intl API を re-export しない", () => {
    expect("createT" in rootExports).toBe(false);
    expect("useT" in rootExports).toBe(false);
    expect("DEFAULT_KEY_NAMING_RULES" in rootExports).toBe(false);
  });

  test("@formatjs/intl の IntlShape で createT が動作する", () => {
    const coreIntl = createCoreIntl(
      { locale: "ja", messages: JA_MESSAGES },
      createIntlCache(),
    );
    const t = createT<TestMessages>(coreIntl);

    expect(t("alerts.title")).toBe("アラート");
    expect(t("alerts.filter.firing.countLabel", { count: 3 })).toBe("発火中 (3)");
    expect(t("common.greeting", { name: "太郎" })).toBe("こんにちは、太郎 さん");
    expect(t("common.repliesCount", { count: 2 })).toBe("2 件の返信");
    expect(t("message.kindLabel", { kind: "dm" })).toBe("DM");
    expect(t("message.updatedAtText", { at: new Date(2026, 11, 15) })).toContain("12/15");
  });

  test("react-intl の IntlShape で createT が動作する", () => {
    const reactIntl = createReactIntl({ locale: "en", messages: EN_MESSAGES });
    const t = createT<TestMessages>(reactIntl);

    expect(t("alerts.title")).toBe("Alerts");
    expect(t("common.repliesCount", { count: 1 })).toBe("1 reply");
    expect(t("common.repliesCount", { count: 5 })).toBe("5 replies");
    expect(t("message.kindLabel", { kind: "alert" })).toBe("Alert");
  });

  test("useT が IntlProvider 配下で翻訳し、ロケール切替とメモ化が正しく動く", () => {
    const seenT: TranslateFn<TestMessages>[] = [];

    function Probe({ tick }: { tick: number }) {
      const t = useT<TestMessages>();
      seenT.push(t);
      return (
        <div>
          <span data-testid="title">{t("alerts.title")}</span>
          <span data-testid="replies">{t("common.repliesCount", { count: 1 })}</span>
          <span data-testid="tick">{tick}</span>
        </div>
      );
    }

    const { rerender } = render(
      <IntlProvider locale="ja" messages={JA_MESSAGES}>
        <Probe tick={1} />
      </IntlProvider>,
    );

    expect(screen.getByTestId("title").textContent).toBe("アラート");
    expect(screen.getByTestId("replies").textContent).toBe("1 件の返信");

    // 同じ locale / messages での再描画では t 関数の参照が維持される
    rerender(
      <IntlProvider locale="ja" messages={JA_MESSAGES}>
        <Probe tick={2} />
      </IntlProvider>,
    );
    expect(seenT[0]).toBe(seenT[1]);

    // ロケール切替時は翻訳結果が切り替わる
    rerender(
      <IntlProvider locale="en" messages={EN_MESSAGES}>
        <Probe tick={3} />
      </IntlProvider>,
    );
    expect(screen.getByTestId("title").textContent).toBe("Alerts");
    expect(screen.getByTestId("replies").textContent).toBe("1 reply");
  });

  test("DEFAULT_KEY_NAMING_RULES が期待される既定値を持つ", () => {
    expect(DEFAULT_KEY_NAMING_RULES.minDepth).toBe(2);
    expect(DEFAULT_KEY_NAMING_RULES.maxDepth).toBe(4);
    expect(DEFAULT_KEY_NAMING_RULES.segmentPattern.test("lowerCamel1")).toBe(true);
    expect(DEFAULT_KEY_NAMING_RULES.segmentPattern.test("UpperCamel")).toBe(false);
    expect(new Set(DEFAULT_KEY_NAMING_RULES.exemptScopes)).toEqual(
      new Set(["common", "error", "ui", "locale"]),
    );
    expect(DEFAULT_KEY_NAMING_RULES.itemRoles).toContain("title");
    expect(DEFAULT_KEY_NAMING_RULES.itemRoles).toContain("ariaLabel");
  });
});
