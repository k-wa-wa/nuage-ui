# AGENTS.md

`k-wa-wa/nuage-ui`（`@nuage/ui`）の開発ガイドラインである。

## 基本ルール

- ドキュメント・コメントは「である・する調」の言い切りで書く（です・ます調を使わない）。
- UI 実装は [nuage-workspace/docs/ui/nuage-design.md](https://github.com/k-wa-wa/nuage-workspace/blob/master/docs/ui/nuage-design.md)（および土台となる [pwa-design.md](https://github.com/k-wa-wa/nuage-workspace/blob/master/docs/ui/pwa-design.md)）に従う。
  - `src/styles/tokens.css` 以外の CSS および TSX に生カラー（`#...`, `rgb(...)`, `rgba(...)`, `hsl(...)`, 名前付き色）を書かない。
  - `:hover` は必ず `@media (hover: hover) { ... }` の内側に書く。
  - 変更時は `Validate UI`（`ui-validate.yml`）が通る状態を維持する。
- UI を変える前は仕様・案を、実装後は実際に動く画面を、`~/ghq/github.com/k-wa-wa/nuage-workspace/.agents/skills/design-review/SKILL.md` に従ってレビューする。

## モジュール境界

- `@nuage/ui`（`src/index.ts` およびそこから参照されるファイル）はルーター非依存に保つ。`react-router-dom` や `next/*` を import しない。
- `react-router-dom` を使うコードは `@nuage/ui/router`（`src/router.ts` および `StackView.tsx`, `TabbedStacks.tsx`, `NuageRouterProvider.tsx`）に閉じる。
- Next.js App Router の Client Component として利用できるよう、公開モジュールおよびコンポーネントファイルの先頭に `"use client";` を維持する。
- `src/` 内の相対 import は Node ESM 互換のため `.js` 拡張子を明示する。

## 検証コマンド

変更後は以下を実行してすべて通す。

```sh
npm run typecheck
npm run test
npm run build
npm run build-storybook
npm pack --dry-run
```

## Git / GitHub 運用

- 既定ブランチ（`master`）への直 push・PR のマージ・Issue / PR のクローズは行わない。
- `.autopilot/` をコミットしない。
- `dist/`、`storybook-static/`、`*.tgz` はコミットしない（ビルド成果物は GitHub Release で配布する）。
