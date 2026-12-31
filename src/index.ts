"use client";

// @nuage/ui: Nuage の UI 規約 (nuage-workspace/docs/ui/nuage-design.md) に沿ったルーター非依存 UI ライブラリ。
// CSS は '@nuage/ui/styles.css' を一度だけ読み込む。react-router-dom 専用部品は '@nuage/ui/router' を参照する。

export {
  NuageProvider,
  useNuage,
  useOptionalNuage,
  type NuageContextValue,
  type NuageLinkComponent,
  type NuageLinkProps,
  type NuageLinkRenderer,
  type NuageProviderProps,
} from "./provider/NuageProvider.js";

export { AppShell, type AppShellProps } from "./shell/AppShell.js";
export {
  NuageUIProvider,
  DEFAULT_NUAGE_UI_LABELS,
  useNuageUILabels,
  type NuageUILabels,
  type NuageUIProviderProps,
} from "./shell/labels.js";
export {
  useMediaQuery,
  useIsWide,
  usePrefersReducedMotion,
  useIsStandalone,
  WIDE_QUERY,
} from "./shell/media.js";

export { BackButton, type BackButtonProps } from "./navigation/BackButton.js";
export {
  ScrollChromeProvider,
  useScrollChrome,
  useOptionalScrollChrome,
  evaluateAutoHideScroll,
  INITIAL_AUTO_HIDE_SCROLL_STATE,
  HIDE_SCROLL_DELTA,
  SHOW_SCROLL_DELTA,
  MIN_HIDE_SCROLL_TOP,
  TOP_SHOW_THRESHOLD,
  type AutoHideScrollMetrics,
  type AutoHideScrollState,
  type ScrollChromeContextValue,
} from "./navigation/ScrollChrome.js";
export {
  SplitView,
  DEFAULT_ASIDE_WIDTH,
  MIN_ASIDE_WIDTH,
  MAX_ASIDE_WIDTH,
  type SplitViewProps,
} from "./navigation/SplitView.js";
export { TabBar, type TabBarItem, type TabBarProps } from "./navigation/TabBar.js";

export { Alert } from "./components/Alert.js";
export { Avatar } from "./components/Avatar.js";
export { Badge, Chip, type Tone } from "./components/Badge.js";
export { Button, IconButton } from "./components/Button.js";
export { Card } from "./components/Card.js";
export {
  FileField,
  SearchField,
  SelectField,
  TextArea,
  TextField,
  type SelectOption,
} from "./components/Fields.js";
export { Chat, ChatDay, ChatRow } from "./components/Chat.js";
export { Container, Grid, Stack } from "./components/Grid.js";
export { ListItem, ListRadioGroup, ListRadioItem, ListSection } from "./components/List.js";
export { Modal } from "./components/Modal.js";
export { Page } from "./components/Page.js";
export { Pagination } from "./components/Pagination.js";
export { Presence, useIsExiting } from "./components/Presence.js";
export { ProgressBar } from "./components/ProgressBar.js";
export { Segmented, type SegmentOption } from "./components/Segmented.js";
export { Skeleton } from "./components/Skeleton.js";
export { EmptyState, LoadingState, Spinner } from "./components/Spinner.js";
export {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "./components/Table.js";
export { ToastProvider, useOptionalToast, useToast } from "./components/Toast.js";
export { Toggle } from "./components/Toggle.js";
export { Toolbar } from "./components/Toolbar.js";
