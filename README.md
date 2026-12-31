# @nuage/ui

Nuage UI 設計標準（[nuage-workspace/docs/ui/nuage-design.md](https://github.com/k-wa-wa/nuage-workspace/blob/master/docs/ui/nuage-design.md)）および [pwa-design.md](https://github.com/k-wa-wa/nuage-workspace/blob/master/docs/ui/pwa-design.md) に準拠した、PC・タブレットのブラウザと iPhone の PWA 向けの React UI コンポーネントライブラリである。

- 既定はダークテーマ。開発者以外も使うアプリは、明暗両対応の配色 `green` を選べる
- ルーター非依存のコア（`@nuage/ui`）、`react-router-dom` 専用アドオン（`@nuage/ui/router`）、型付き i18n（`@nuage/ui/intl`）をエントリ分離
- Next.js App Router 対応（出力 JS 先頭に `"use client"` ディレクティブを保持）
- `react-router-dom` と `react-intl` は optional `peerDependency` のため、使わないアプリでは導入不要

## インストール

GitHub Release で配布する `.tgz`、またはパッケージレジストリから導入する。

```sh
npm install https://github.com/k-wa-wa/nuage-ui/releases/download/v0.2.1/nuage-ui-0.2.1.tgz
```

アプリ側でピア依存を導入する。

- 必須: `react` (`^19.0.0`), `react-dom` (`^19.0.0`), `lucide-react` (`^1.81.0`)
- `@nuage/ui/router` を使う場合のみ追加: `react-router-dom` (`^6.30.1`)
- `@nuage/ui/intl` を使う場合のみ追加: `react-intl` (`^12.0.0`)
- 書体（IBM Plex Sans / IBM Plex Sans JP / IBM Plex Mono）はアプリ側で `@fontsource/*` 等を読み込む

## CSS の読み込み

アプリのエントリで一度だけ読み込む。

```ts
import '@nuage/ui/styles.css'
```

分割して読み込む場合は個別エントリも利用できる。

- `@nuage/ui/tokens.css`: `:root` デザイントークン単体
- `@nuage/ui/base.css`: ガードレール用ベーススタイル
- `@nuage/ui/components.css`: コンポーネント CSS 単体

### 配色を選ぶ

`<html data-nuage-theme="green">` を付けると、緑を基調とした配色になる。端末の明暗の設定に合わせ、書体は端末のもの（ヒラギノ・Noto Sans）を使い、文字と押す部品を大きくする。付けなければ既定のダークテーマのままである。

```html
<html lang="ja" data-nuage-theme="green">
```

Vite で組むときは `build.cssMinify` を `false` にする。既定の圧縮は接頭辞の無い `backdrop-filter` を消すことがある。

## 使い方

### Next.js App Router での利用例

アプリ入口のクライアントラッパーで `NuageProvider` に `next/link` と戻る操作を注入する。

```tsx
'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import type { ReactNode } from 'react'
import { AppShell, NuageProvider, ScrollChromeProvider, ToastProvider } from '@nuage/ui'

export function UiProviders({ children, canGoBack }: { children: ReactNode; canGoBack: boolean }) {
  const pathname = usePathname()
  const router = useRouter()

  return (
    <NuageProvider
      Link={Link}
      pathname={pathname}
      canGoBack={canGoBack}
      onBack={() => router.back()}
      onNavigate={(href) => router.push(href)}
    >
      <AppShell>
        <ScrollChromeProvider>
          <ToastProvider>{children}</ToastProvider>
        </ScrollChromeProvider>
      </AppShell>
    </NuageProvider>
  )
}
```

- `canGoBack` の既定値は `false` である（`NuageRouterProvider` と共通）。`BackButton` を有効にしたい場合のみ `canGoBack` を明示的に渡す。

### React Router での利用例（`@nuage/ui/router`）

`BrowserRouter` の内側に `NuageRouterProvider` を置くと、`react-router-dom` の `Link`・現在パス・`navigate(-1)` が `NuageProvider` に接続される。

```tsx
import '@nuage/ui/styles.css'
import { BrowserRouter } from 'react-router-dom'
import { AppShell, ToastProvider } from '@nuage/ui'
import { NuageRouterProvider, TabbedStacks } from '@nuage/ui/router'

export function App() {
  return (
    <BrowserRouter>
      <NuageRouterProvider>
        <AppShell>
          <ToastProvider>
            <TabbedStacks tabs={[/* TabDefinition[] */]} />
          </ToastProvider>
        </AppShell>
      </NuageRouterProvider>
    </BrowserRouter>
  )
}
```

### Provider なしでの利用

`NuageProvider` を指定しない場合、`Card` や `ListItem` のリンクは素の `<a href>` にフォールバックし、`NuageProvider` の `onBack` 未指定時は `window.history.back()` にフォールバックするため、Storybook や単体テストでもそのまま動作する。

### 条件付きで表示するモーダルとパネル

`<Modal open={open}>` は `open` を `false` にすると閉じる動きが付く。モーダルを含む部品ごと取り外す場合は、条件式の外に `Presence` を置く。`Presence` の子は 1 つとし、独立して開閉する部品はそれぞれ包む。`EditModal` 内の `Modal` はそのまま使える。

```tsx
import { Presence } from '@nuage/ui'

<Presence>{item && <EditModal key={item.id} item={item} onClose={close} />}</Presence>
```

編集対象ごとに異なる `key` を子に付ける。閉じる途中で別の対象を開いたとき、前の対象の入力値を引き継がずに済む。

自前のパネルは `<Presence>{open && <aside className="panel" />}</Presence>` のように包む。`Presence` のラッパー要素（`display: contents`）に付く `data-state` で、直下の要素の動きを切り替える。

```css
[data-state='open'] > .panel {
  animation: nui-fade-in var(--duration-release) var(--ease-snappy);
}
[data-state='exiting'] > .panel {
  animation: nui-fade-out var(--duration-exit) var(--ease-exit) forwards;
}
```

自前のダイアログでは、`Presence` の内側で `useIsExiting()` を呼ぶ。閉じ始めにダイアログの属性を外し、背後のショートカットを再び使えるようにする。

```tsx
import { useIsExiting } from '@nuage/ui'

function Settings() {
  const exiting = useIsExiting()
  return (
    <div className="panel" role={exiting ? undefined : 'dialog'} aria-modal={exiting ? undefined : true}>
      設定
    </div>
  )
}
```

### 会話の画面

`Chat` の中に `ChatRow` を並べる。自分は `side="end"`（右）、他の人は `side="start"`（左）に `Avatar` と名前を付けて置く。`Avatar` は名前の頭文字と、名前から決まる色を出す。`others` に参加者の一覧を渡すと、6 人までは色が重ならない。`bot` を付けるとロボットの絵になる。

```tsx
<Chat>
  <ChatDay>4/11(日)</ChatDay>
  <ChatRow side="start" name="花子" avatar={<Avatar name="花子" others={members} />} time="13:05">集合は 8 時</ChatRow>
  <ChatRow side="end" time="13:06">了解</ChatRow>
  <ChatRow side="start" name="AI" avatar={<Avatar name="AI" bot />} tone="warn">返答できませんでした</ChatRow>
</Chat>
```

入力欄を `Page` の `footer` に置く画面では、`TabBar` を `variant="docked"` にすると重ならない。タブの `dot` は、数を示さず新着だけを知らせる。

### 共通 UI ラベルの上書き（i18n）

既定では各コンポーネントの読み上げラベル等は日本語（`DEFAULT_NUAGE_UI_LABELS`）である。`NuageUIProvider`、`AppShell` の `labels` prop、または `NuageProvider` の `labels` prop に `Partial<NuageUILabels>` を渡すと、子孫コンポーネントの共通ラベル（戻る・閉じる・読み込み中・検索・消す・タブ・ペイン幅調整・件数バッジ・ページ送り）を上書きできる。

```tsx
import { AppShell, NuageUIProvider, type NuageUILabels } from '@nuage/ui'

const labels: Partial<NuageUILabels> = {
  back: 'Back',
  close: 'Close',
  loading: 'Loading',
  search: 'Search',
  clear: 'Clear',
  tabs: 'Tabs',
  resizeAside: 'Resize pane',
  badgeCount: (count) => `${count} unread`,
}

// AppShell 経由、または NuageUIProvider 単体で渡す
<AppShell labels={labels}>{children}</AppShell>
<NuageUIProvider labels={labels}>{children}</NuageUIProvider>
```

## 型付き i18n（`@nuage/ui/intl`）

ICU メッセージカタログから引数型を生成し、型付き `t()`（`createT` / `useT`）とカタログ整合性検査 CLI（`nuage-i18n-types` / `nuage-i18n-verify`）を提供する。

### 導入

`react-intl` をアプリ側へ追加する。

```sh
npm install react-intl
```

### 設定ファイル（`nuage-i18n.config.mjs`）

プロジェクト直下に `nuage-i18n.config.mjs` を配置する。別の場所へ置く場合は CLI 実行時に `--config <path>`（または `-c <path>`）を指定する。相対パスは設定ファイル自身のディレクトリ基準で解決される。

```js
/** @type {import('@nuage/ui/intl').NuageI18nConfig} */
export default {
  localesDir: 'src/i18n/locales',
  supportedLocales: ['ja', 'en'],
  sourceLocale: 'ja',
  generatedTypesFile: 'src/i18n/generated/messageArgs.ts',
  srcDir: 'src', // Next.js 等で複数ルートに分かれる場合は ['app', 'components', 'lib']
  i18nDir: 'src/i18n',
}
```

必須項目（`localesDir`、`supportedLocales`、`sourceLocale`、`generatedTypesFile`、`srcDir`、および `checkForbiddenApis !== false` 時の `i18nDir`）が欠落または不正な場合、既定値へフォールバックせずエラーで停止する。

| 項目 | 必須 | 説明 |
| --- | --- | --- |
| `localesDir` | 必須 | `<locale>.json` カタログを格納するディレクトリ |
| `supportedLocales` | 必須 | 対応ロケールコード配列（空配列・重複不可） |
| `sourceLocale` | 必須 | 型生成・構造比較の基準ロケール（`supportedLocales` に含める） |
| `generatedTypesFile` | 必須 | 生成する TypeScript 型定義の出力先パス |
| `srcDir` | 必須 | 未使用キー・禁止 API 検査の対象ディレクトリ（`string \| string[]`） |
| `i18nDir` | 条件付必須 | 禁止 API 検査から除外する基盤ディレクトリ（`checkForbiddenApis: false` 時は省略可） |
| `keyNamingRules` | 任意 | キー命名規則。省略時は `DEFAULT_KEY_NAMING_RULES`、`null` で無効化 |
| `typeName` | 任意 | 生成する型名（既定値: `'MessageArgs'`） |
| `headerComment` | 任意 | 生成ファイル先頭コメント（既定値: `'// このファイルは nuage-i18n-types で自動生成される。手編集しないこと。'`） |
| `checkForbiddenApis` | 任意 | `i18nDir` 外での直接 `react-intl` API 利用を禁止するか（既定値: `true`） |
| `forbiddenIdentifiers` | 任意 | 禁止識別子一覧（既定値: `['formatMessage', 'defineMessages', 'defineMessage', 'FormattedMessage']`） |
| `excludeDirs` | 任意 | ソース走査から追加で除外するディレクトリ配列 |

### CLI（`nuage-i18n-types` / `nuage-i18n-verify`）

アプリの `package.json` にスクリプトを定義して使う。

```json
{
  "scripts": {
    "i18n:types": "nuage-i18n-types",
    "i18n:verify": "nuage-i18n-verify"
  }
}
```

- `nuage-i18n-types`: `sourceLocale` の JSON カタログを `@formatjs/icu-messageformat-parser` で解析し、ID ごとの引数型（`plural`/`selectordinal`/`number` は `number`、`date`/`time` は `Date | number`、`select` はリテラルユニオン（`other` あり時は `| string`）、その他 `{x}` は `string`、引数なしは `{}`、リッチテキストタグはエラー）を生成する。
- `nuage-i18n-verify`: 以下を一括検証する。
  - `supportedLocales` 全件のカタログ存在・空文字禁止・ICU 構文
  - ロケール間のキー一致（欠落・余剰）と ICU 引数構造一致
  - ソースコードの AST 文字列リテラル走査による未使用キーの不在（コメントのみの出現は使用とみなさない）
  - キーの辞書順および命名規則（`keyNamingRules`）
  - `generatedTypesFile` が最新であること
  - `i18nDir` 外での `formatMessage` / `defineMessages` / `defineMessage` / `FormattedMessage` 未使用

### アプリ側 `t.ts` での束縛例

アプリ側の `src/i18n/t.ts` で、生成された `MessageArgs` に `createT` と `useT` を束縛して公開する。

```ts
import {
  createT as createCoreT,
  useT as useCoreT,
  type IntlFormatter,
  type MessageIdOf,
  type TranslateFn,
} from '@nuage/ui/intl'
import type { MessageArgs } from './generated/messageArgs'

export type MessageId = MessageIdOf<MessageArgs>
export type TFunction = TranslateFn<MessageArgs>

export function createT(intl: IntlFormatter): TFunction {
  return createCoreT<MessageArgs>(intl)
}

export function useT(): TFunction {
  return useCoreT<MessageArgs>()
}
```

コンポーネント内では `useT()`、Client 境界内の汎用ヘルパーやテスト・Node スクリプト等の React 外では `@formatjs/intl` や `react-intl` の `IntlShape` を渡して `createT(intl)` を呼ぶ。`@nuage/ui/intl` は先頭に `"use client";` を持つため、Next.js App Router の Server Component から `createT`（および `useT`）を直接呼び出すと Client Reference エラーになる（Client Component・テスト・Node 用）。値に応じてキーを切り替える場合は、`satisfies Record<..., MessageId>` の対応表を置いてから `t()` に渡す（動的文字列組み立て ``t(`alerts.${part}`)`` は型エラーまたは未使用キー検査エラーになる）。

```ts
const EMPTY_MESSAGE_IDS = {
  all: 'alerts.filter.all.empty',
  firing: 'alerts.filter.firing.empty',
} as const satisfies Record<AlertFilter, MessageId>

t(EMPTY_MESSAGE_IDS[filter])
```

### キー命名規則（`DEFAULT_KEY_NAMING_RULES`）

`keyNamingRules` 省略時に適用される既定規則は `nuage-i18n-verify` が検査し、違反時に理由と利用可能な語彙・免除スコープを出力する（独自キー形式を使う場合は設定で `keyNamingRules: null` を指定する）。

## エクスポート一覧

| エントリ | 主な公開 API |
| --- | --- |
| `@nuage/ui` | `NuageProvider`, `AppShell`, `NuageUIProvider`, `DEFAULT_NUAGE_UI_LABELS`, `useNuageUILabels`, `NuageUILabels`, `useMediaQuery`, `useIsWide`, `usePrefersReducedMotion`, `useIsStandalone`, `WIDE_QUERY`, `Page`, `Avatar`, `Chat`, `ChatRow`, `ChatDay`, `Toolbar`, `SplitView`, `TabBar`, `BackButton`, `ScrollChromeProvider`, `useScrollChrome`, `evaluateAutoHideScroll`, `Button`, `IconButton`, `Badge`, `Chip`, `Card`, `ListSection`, `ListItem`, `ListRadioGroup`, `ListRadioItem`, `TextField`, `TextArea`, `SearchField`, `SelectField`, `FileField`, `Segmented`, `Toggle`, `Spinner`, `LoadingState`, `EmptyState`, `Skeleton`, `Modal`, `Presence`, `useIsExiting`, `ToastProvider`, `useToast`, `useOptionalToast`, `Alert`, `ProgressBar`, `Pagination`, `Table`, `TableHead`, `TableBody`, `TableRow`, `TableHeaderCell`, `TableCell`, `Container`, `Grid`, `Stack` |
| `@nuage/ui/intl` | `createT`, `useT`, `DEFAULT_KEY_NAMING_RULES`, `IntlFormatter`, `MessageArgsMap`, `MessageIdOf`, `TranslateArgs`, `TranslateFn`, `KeyNamingRules`, `NuageI18nConfig` |
| `@nuage/ui/router` | `NuageRouterProvider`, `StackView`, `TabbedStacks`, `useStack`, `useIsTopPage`, `usePageLocation`, `nextStack`, `NuageNav` |
| CLI（`bin`） | `nuage-i18n-types`, `nuage-i18n-verify` |

## 開発・検証コマンド

```sh
npm ci
npm run typecheck
npm run test
npm run build
npm run build-storybook
npm pack --dry-run
```
