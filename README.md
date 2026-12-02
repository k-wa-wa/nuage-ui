# @nuage/ui

Nuage UI 設計標準（[nuage-workspace/docs/ui-design.md](https://github.com/k-wa-wa/nuage-workspace/blob/master/docs/ui-design.md)）に準拠した、PC・タブレットのブラウザと iPhone の PWA 向けの React UI コンポーネントライブラリである。

- ダークテーマ専用（ライトモード非対応）
- ルーター非依存のコア（`@nuage/ui`）と、`react-router-dom` 専用アドオン（`@nuage/ui/router`）を分離
- Next.js App Router 対応（出力 JS 先頭に `"use client"` ディレクティブを保持）
- `react-router-dom` は optional `peerDependency` のため、Next.js アプリでは導入不要

## インストール

GitHub Release で配布する `.tgz`、またはパッケージレジストリから導入する。

```sh
npm install https://github.com/k-wa-wa/nuage-ui/releases/download/v0.1.0/nuage-ui-0.1.0.tgz
```

アプリ側でピア依存を導入する。

- 必須: `react` (`^19.0.0`), `react-dom` (`^19.0.0`), `lucide-react` (`^1.81.0`)
- `react-router-dom` を使う場合のみ追加: `react-router-dom` (`^6.30.1`)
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

## エクスポート一覧

| エントリ | 主な公開 API |
| --- | --- |
| `@nuage/ui` | `NuageProvider`, `AppShell`, `useMediaQuery`, `useIsWide`, `usePrefersReducedMotion`, `useIsStandalone`, `WIDE_QUERY`, `Page`, `Toolbar`, `SplitView`, `TabBar`, `BackButton`, `ScrollChromeProvider`, `useScrollChrome`, `evaluateAutoHideScroll`, `Button`, `IconButton`, `Badge`, `Chip`, `Card`, `ListSection`, `ListItem`, `TextField`, `TextArea`, `SearchField`, `SelectField`, `FileField`, `Segmented`, `Toggle`, `Spinner`, `LoadingState`, `EmptyState`, `Skeleton`, `Modal`, `ToastProvider`, `useToast`, `useOptionalToast`, `Alert`, `ProgressBar`, `Pagination`, `Table`, `TableHead`, `TableBody`, `TableRow`, `TableHeaderCell`, `TableCell`, `Container`, `Grid`, `Stack` |
| `@nuage/ui/router` | `NuageRouterProvider`, `StackView`, `TabbedStacks`, `useStack`, `useIsTopPage`, `usePageLocation`, `nextStack`, `NuageNav` |

## 開発・検証コマンド

```sh
npm ci
npm run typecheck
npm run test
npm run build
npm run build-storybook
npm pack --dry-run
```
