import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Bell, Send, Settings, Trash2 } from "lucide-react";
import { Alert } from "./Alert.js";
import { Badge, Chip } from "./Badge.js";
import { Button, IconButton } from "./Button.js";
import { Card } from "./Card.js";
import { FileField, SearchField, SelectField, TextArea, TextField } from "./Fields.js";
import { ListItem, ListRadioGroup, ListRadioItem, ListSection } from "./List.js";
import { Pagination } from "./Pagination.js";
import { ProgressBar } from "./ProgressBar.js";
import { Segmented } from "./Segmented.js";
import { Skeleton } from "./Skeleton.js";
import { EmptyState, LoadingState, Spinner } from "./Spinner.js";
import { Toggle } from "./Toggle.js";

const meta: Meta = { title: "Components/Controls" };
export default meta;

export const Buttons: StoryObj = {
  render: () => (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
      <Button variant="primary">主アクション</Button>
      <Button>標準</Button>
      <Button variant="ghost">控えめ</Button>
      <Button variant="danger">ログアウト</Button>
      <Button size="sm">小</Button>
      <Button loading>送信中</Button>
      <Button disabled>押せない</Button>
      <IconButton label="設定" icon={<Settings size={18} />} />
      <IconButton label="送信" variant="filled" icon={<Send size={16} />} />
      <IconButton label="削除" size="sm" variant="danger" icon={<Trash2 size={14} />} />
      <IconButton label="送信中" variant="filled" loading icon={<Send size={16} />} />
    </div>
  ),
};

export const BadgesAndChips: StoryObj = {
  render: () => (
    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
      <Badge count={3} />
      <Badge count={120} />
      <Chip>neutral</Chip>
      <Chip tone="accent">APP</Chip>
      <Chip tone="warn">発生中</Chip>
      <Chip tone="success">解決済み</Chip>
      <Chip tone="blocked">保留</Chip>
    </div>
  ),
};

export const Cards: StoryObj = {
  render: () => (
    <div style={{ display: "grid", gap: 12, maxWidth: 420 }}>
      <Card>
        <strong>KubeJobFailed</strong>
        <p style={{ color: "var(--muted)" }}>Job failed to complete.</p>
      </Card>
      <Card onClick={() => undefined}>
        <strong>押せるカード</strong>
        <p style={{ color: "var(--muted)" }}>ホバーや押下フィードバックを持つ。</p>
      </Card>
    </div>
  ),
};

export const Fields: StoryObj = {
  render: function Render() {
    const [q, setQ] = useState("");
    const [text, setText] = useState("");
    const [sort, setSort] = useState("recent");
    return (
      <div style={{ display: "grid", gap: 12, maxWidth: 420 }}>
        <SearchField value={q} onChange={setQ} />
        <TextField label="合言葉" type="password" placeholder="合言葉を入力" />
        <TextField label="エラーあり" error="合言葉が正しくない。" defaultValue="wrong" />
        <SelectField
          label="並び順"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          options={[
            { value: "recent", label: "新着順" },
            { value: "popular", label: "人気順" },
          ]}
        />
        <TextArea
          label="説明"
          rows={2}
          placeholder="# general へのメッセージ"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <FileField label="メディア" hint="MP4 / WebM に対応" />
      </div>
    );
  },
};

export const SegmentedAndToggle: StoryObj = {
  render: function Render() {
    const [v, setV] = useState<"all" | "firing" | "resolved">("all");
    const [on, setOn] = useState(true);
    return (
      <div style={{ display: "grid", gap: 12, maxWidth: 420 }}>
        <Segmented
          label="絞り込み"
          value={v}
          onChange={setV}
          options={[
            { value: "all", label: "すべて" },
            { value: "firing", label: "発生中 2" },
            { value: "resolved", label: "解決済み" },
          ]}
        />
        <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Toggle label="プッシュ通知" checked={on} onChange={setOn} /> プッシュ通知
        </label>
        <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Toggle label="確認中" checked={false} loading onChange={setOn} /> 確認中
        </label>
      </div>
    );
  },
};

export const FeedbackAndPagination: StoryObj = {
  render: function Render() {
    const [page, setPage] = useState(2);
    return (
      <div style={{ display: "grid", gap: 16, maxWidth: 460 }}>
        <Alert tone="accent" title="案内">
          設定は保存後にすぐ反映される。
        </Alert>
        <Alert tone="warn" title="エラー">
          サーバーへの接続に失敗した。
        </Alert>
        <ProgressBar value={65} label="アップロード中 65%" />
        <Pagination
          page={page}
          totalPages={5}
          hasPrev={page > 1}
          hasNext={page < 5}
          onPrev={() => setPage((p) => Math.max(1, p - 1))}
          onNext={() => setPage((p) => Math.min(5, p + 1))}
        />
      </div>
    );
  },
};

export const LoadingAndEmpty: StoryObj = {
  render: () => (
    <div style={{ display: "grid", gap: 16, maxWidth: 420 }}>
      <Spinner />
      <LoadingState message="データを読み込んでいる…" />
      <ListSection title="検索結果" loading>
        <ListItem title="プッシュ通知" loading />
        <ListItem loading />
      </ListSection>
      <div style={{ display: "grid", gap: 8 }}>
        <Skeleton width="70%" />
        <Skeleton variant="rect" height={48} />
      </div>
      <EmptyState>
        <Bell size={20} /> まだ通知はない。
      </EmptyState>
    </div>
  ),
};

export const ListRadio: StoryObj = {
  render: function Render() {
    const [lang, setLang] = useState("ja");
    return (
      <div style={{ display: "grid", gap: 16, maxWidth: 420 }}>
        <ListRadioGroup title="表示言語" footer="選択状態は即座に反映される。">
          <ListRadioItem
            title="日本語"
            subtitle="Japanese"
            value="ja"
            checked={lang === "ja"}
            onChange={() => setLang("ja")}
          />
          <ListRadioItem
            title="English"
            subtitle="英語"
            value="en"
            checked={lang === "en"}
            onChange={() => setLang("en")}
          />
          <ListRadioItem
            title="切り替え不可"
            value="disabled"
            checked={false}
            disabled
            onChange={() => {}}
          />
        </ListRadioGroup>
      </div>
    );
  },
};
