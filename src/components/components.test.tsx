/// <reference types="vite/client" />
import { afterEach, describe, expect, test, vi } from "vitest";
import { StrictMode, useState } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import "../styles/index.css";
import {
  Alert,
  AppShell,
  Avatar,
  type AutoHideScrollState,
  BackButton,
  Badge,
  Button,
  Card,
  Chat,
  ChatDay,
  ChatRow,
  Chip,
  Container,
  DEFAULT_NUAGE_UI_LABELS,
  evaluateAutoHideScroll,
  FileField,
  Grid,
  IconButton,
  INITIAL_AUTO_HIDE_SCROLL_STATE,
  ListItem,
  ListRadioGroup,
  ListRadioItem,
  ListSection,
  LoadingState,
  Modal,
  NuageProvider,
  NuageUIProvider,
  type NuageLinkProps,
  Page,
  Pagination,
  Presence,
  ProgressBar,
  ScrollChromeProvider,
  SearchField,
  Segmented,
  SelectField,
  Skeleton,
  Stack,
  TabBar,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  TextArea,
  TextField,
  ToastProvider,
  Toggle,
  useIsExiting,
  useNuageUILabels,
  useOptionalToast,
  useToast,
} from "../index.js";
import { NuageRouterProvider } from "../router.js";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// jsdom では動かないため、対象の要素にだけ完了を制御できるアニメーションを持たせる。
function mockAnimation(element: Element, outcome: "finish" | "cancel" = "finish") {
  let finish!: () => void;
  const finished = new Promise<void>((resolve, reject) => {
    finish =
      outcome === "finish" ? resolve : () => reject(new DOMException("取り消し", "AbortError"));
  });
  Object.defineProperty(element, "getAnimations", {
    value: () => [{ finished, effect: { getComputedTiming: () => ({ endTime: 160 }) } }],
  });
  return async () => {
    finish();
  };
}

function ToastHarness() {
  const show = useToast();
  return (
    <Button variant="primary" onClick={() => show("Saved!", "success")}>
      Trigger
    </Button>
  );
}

function OptionalToastProbe() {
  const show = useOptionalToast();
  return <span>{show ? "has-toast" : "no-toast"}</span>;
}

function SwapHarness({ showMain, showAux }: { showMain: boolean; showAux: boolean }) {
  return (
    <ScrollChromeProvider>
      {showAux ? (
        <Page title="Aux">
          <div>Aux</div>
        </Page>
      ) : null}
      {showMain ? (
        <Page title="Swappable" autoHideBars>
          <div>Body</div>
        </Page>
      ) : null}
      <TabBar
        autoHide
        items={[
          { key: "home", label: "Home", icon: <span>H</span>, active: true, onSelect: vi.fn() },
        ]}
      />
    </ScrollChromeProvider>
  );
}

describe("@nuage/ui 部品", () => {
  test("Badge は 0 以下なら出さず、99 を超えたら 99+ にする", () => {
    const { container, rerender } = render(<Badge count={0} />);
    expect(container.textContent).toBe("");
    rerender(<Badge count={120} />);
    expect(screen.getByText("99+")).toBeTruthy();
  });

  test("Button は読み込み中なら押せない", () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        送る
      </Button>,
    );
    fireEvent.click(screen.getByRole("button"));
    expect(onClick).not.toHaveBeenCalled();
    expect(screen.getByRole("button").getAttribute("aria-busy")).toBe("true");
  });

  test("IconButton は読み込み中なら無効化されスピナーを出し、size/variant を反映する", () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <IconButton label="送信" loading icon={<span>icon</span>} onClick={onClick} />,
    );
    const btn = screen.getByRole("button", { name: "送信" });
    fireEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
    expect(btn.getAttribute("aria-busy")).toBe("true");
    expect(screen.queryByText("icon")).toBeNull();
    expect(screen.getByRole("status")).toBeTruthy();

    rerender(<IconButton label="削除" size="sm" variant="danger" icon={<span>del</span>} />);
    const dangerBtn = screen.getByRole("button", { name: "削除" });
    expect(dangerBtn.getAttribute("data-size")).toBe("sm");
    expect(dangerBtn.getAttribute("data-variant")).toBe("danger");
  });

  test("NuageProvider 未指定時は素の <a href> と window.history.back() にフォールバックする", () => {
    const historyBack = vi.spyOn(window.history, "back").mockImplementation(() => {});
    const { rerender } = render(
      <>
        <ListSection title="ナビ">
          <ListItem title="作品一覧" href="/works" />
          <ListItem title="チャンネル" to="/channels/C1" />
        </ListSection>
        <Card href="/cards/1">カードリンク</Card>
        <NuageProvider canGoBack>
          <BackButton label="戻る" />
        </NuageProvider>
      </>,
    );

    expect(screen.getByRole("link", { name: "作品一覧" }).getAttribute("href")).toBe("/works");
    expect(screen.getByRole("link", { name: "チャンネル" }).getAttribute("href")).toBe(
      "/channels/C1",
    );
    expect(screen.getByRole("link", { name: "カードリンク" }).getAttribute("href")).toBe(
      "/cards/1",
    );

    fireEvent.click(screen.getByRole("button", { name: "戻る" }));
    expect(historyBack).toHaveBeenCalledTimes(1);

    rerender(<BackButton label="戻る" />);
    expect(screen.queryByRole("button", { name: "戻る" })).toBeNull();
  });

  test("NuageProvider は Link / renderLink / onBack / onNavigate を注入できる", () => {
    const onBack = vi.fn();
    const onNavigate = vi.fn();
    function CustomLink({ href, children, ...rest }: NuageLinkProps) {
      return (
        <a data-custom-link="true" href={href} {...rest}>
          {children}
        </a>
      );
    }

    const { rerender } = render(
      <NuageProvider Link={CustomLink} canGoBack onBack={onBack} onNavigate={onNavigate}>
        <ListSection title="設定">
          <ListItem title="詳細" href="/details" />
        </ListSection>
        <Card href="/card-dest">カード</Card>
        <BackButton label="戻る" fallbackHref="/home" />
      </NuageProvider>,
    );

    expect(screen.getByRole("link", { name: "詳細" }).getAttribute("data-custom-link")).toBe("true");
    expect(screen.getByRole("link", { name: "カード" }).getAttribute("data-custom-link")).toBe(
      "true",
    );

    fireEvent.click(screen.getByRole("button", { name: "戻る" }));
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(onNavigate).not.toHaveBeenCalled();

    rerender(
      <NuageProvider
        renderLink={({ href, children, ...rest }) => (
          <a data-rendered-link="true" href={href} {...rest}>
            {children}
          </a>
        )}
        canGoBack={false}
        onBack={onBack}
        onNavigate={onNavigate}
      >
        <Card href="/rendered">Rendered</Card>
        <BackButton label="戻る" fallbackHref="/home" />
      </NuageProvider>,
    );

    expect(screen.getByRole("link", { name: "Rendered" }).getAttribute("data-rendered-link")).toBe(
      "true",
    );
    fireEvent.click(screen.getByRole("button", { name: "戻る" }));
    expect(onNavigate).toHaveBeenCalledWith("/home");

    // canGoBack 未指定時は onBack を渡しても false が既定となり BackButton は描画しない
    rerender(
      <NuageProvider onBack={onBack}>
        <BackButton label="戻る" />
      </NuageProvider>,
    );
    expect(screen.queryByRole("button", { name: "戻る" })).toBeNull();
  });

  test("label なしの TextArea で error が切り替わっても要素が再マウントされずフォーカスと入力値が保たれる", () => {
    const { rerender } = render(<TextArea aria-label="コメント" defaultValue="入力中" error={null} />);
    const textarea = screen.getByLabelText("コメント") as HTMLTextAreaElement;
    textarea.focus();
    fireEvent.input(textarea, { target: { value: "編集後の値" } });
    expect(document.activeElement).toBe(textarea);

    rerender(<TextArea aria-label="コメント" defaultValue="入力中" error="エラー発生" />);
    const afterTextarea = screen.getByLabelText("コメント") as HTMLTextAreaElement;
    expect(afterTextarea).toBe(textarea);
    expect(document.activeElement).toBe(afterTextarea);
    expect(afterTextarea.value).toBe("編集後の値");
    expect(screen.getByRole("alert").textContent).toBe("エラー発生");
  });

  test("onClick 付き Card は内部の操作要素からの click や Enter/Space で二重発火しない", () => {
    const onCardClick = vi.fn();
    const onInnerClick = vi.fn();
    render(
      <Card onClick={onCardClick}>
        <span>カード本文</span>
        <button type="button" onClick={onInnerClick}>
          詳細
        </button>
      </Card>,
    );

    const card = screen.getByRole("button", { name: /カード本文/ });
    const innerBtn = screen.getByRole("button", { name: "詳細" });

    fireEvent.click(innerBtn);
    expect(onInnerClick).toHaveBeenCalledTimes(1);
    expect(onCardClick).not.toHaveBeenCalled();

    fireEvent.keyDown(innerBtn, { key: "Enter" });
    fireEvent.keyDown(innerBtn, { key: " " });
    expect(onCardClick).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText("カード本文"));
    fireEvent.keyDown(card, { key: "Enter" });
    expect(onCardClick).toHaveBeenCalledTimes(2);
  });

  test("ListItem は NuageRouterProvider 配下で to / href の両方を使い role='listitem' を維持する", () => {
    const onClick = vi.fn();
    render(
      <MemoryRouter>
        <NuageRouterProvider>
          <ListSection title="チャンネル">
            <ListItem title="general" to="/channels/C1" chevron selected />
            <ListItem title="設定" onClick={onClick} selected />
          </ListSection>
        </NuageRouterProvider>
      </MemoryRouter>,
    );

    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    const link = screen.getByRole("link", { name: "general" });
    expect(link.getAttribute("href")).toBe("/channels/C1");
    expect(link.getAttribute("aria-current")).toBe("page");

    const btn = screen.getByRole("button", { name: "設定" });
    expect(btn.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledOnce();
  });

  test("SelectField, label/error 付き TextArea, 非制御 TextArea, FileField が動作する", () => {
    const onChange = vi.fn();
    render(
      <>
        <SelectField
          label="並び順"
          inline
          value="a"
          onChange={onChange}
          options={[
            { value: "a", label: "新着" },
            { value: "b", label: "人気" },
          ]}
        />
        <TextArea label="説明" error="必須項目" value="" onChange={onChange} />
        <TextArea aria-label="メモ" defaultValue="1行目" rows={1} maxRows={4} />
        <FileField label="動画" hint="MP4 のみ" />
      </>,
    );

    const select = screen.getByLabelText("並び順") as HTMLSelectElement;
    expect(select.value).toBe("a");
    fireEvent.change(select, { target: { value: "b" } });
    expect(onChange).toHaveBeenCalled();

    const desc = screen.getByLabelText("説明");
    expect(desc.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByRole("alert").textContent).toBe("必須項目");

    const memo = screen.getByLabelText("メモ") as HTMLTextAreaElement;
    Object.defineProperty(memo, "scrollHeight", {
      configurable: true,
      get: () => 48,
    });
    fireEvent.input(memo, { target: { value: "1行目\n2行目" } });
    expect(memo.style.height).toBe("48px");
    expect(memo.style.overflowY).toBe("hidden");

    expect(screen.getByLabelText("動画")).toBeTruthy();
    expect(screen.getByText("MP4 のみ")).toBeTruthy();
  });

  test("Segmented, Toggle, ProgressBar, Alert, Chip, Card, Table, Pagination, Container, Grid, Stack が動作する", () => {
    const onSeg = vi.fn();
    const onToggle = vi.fn();
    const onCardClick = vi.fn();
    const onPrev = vi.fn();
    const onNext = vi.fn();

    const { container } = render(
      <Container maxWidth="md">
        <Stack direction="row" gap="sm" align="center" justify="between" wrap>
          <Segmented
            label="絞り込み"
            value="all"
            onChange={onSeg}
            options={[
              { value: "all", label: "すべて" },
              { value: "firing", label: "発生中" },
            ]}
          />
          <Toggle label="通知" checked={false} onChange={onToggle} />
          <Chip tone="success">Ready</Chip>
        </Stack>
        <Grid minColWidth={220} gap="sm">
          <Card onClick={onCardClick}>Interactive Card</Card>
          <ProgressBar value={45} label="45%" />
        </Grid>
        <Alert tone="warn" title="Error">
          Failed
        </Alert>
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell>Col</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            <TableRow>
              <TableCell>Val</TableCell>
            </TableRow>
          </TableBody>
        </Table>
        <Pagination
          page={2}
          totalPages={5}
          hasPrev
          hasNext
          onPrev={onPrev}
          onNext={onNext}
        />
      </Container>,
    );

    expect(container.querySelector(".nui-container")?.getAttribute("data-max")).toBe("md");
    expect(container.querySelector(".nui-grid")?.getAttribute("data-gap")).toBe("sm");

    fireEvent.click(screen.getByRole("tab", { name: "発生中" }));
    expect(onSeg).toHaveBeenCalledWith("firing");

    fireEvent.click(screen.getByRole("switch", { name: "通知" }));
    expect(onToggle).toHaveBeenCalledWith(true);

    const card = screen.getByRole("button", { name: "Interactive Card" });
    fireEvent.click(card);
    fireEvent.keyDown(card, { key: "Enter" });
    expect(onCardClick).toHaveBeenCalledTimes(2);

    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("45");
    expect(screen.getByRole("alert").textContent).toContain("Failed");

    fireEvent.click(screen.getByRole("button", { name: "前へ" }));
    fireEvent.click(screen.getByRole("button", { name: "次へ" }));
    expect(onPrev).toHaveBeenCalledTimes(1);
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  test("Toggle は loading 中は操作できず確認中の状態を示す", () => {
    const onChange = vi.fn();
    render(<Toggle label="通知" checked={false} loading onChange={onChange} />);
    const sw = screen.getByRole("switch", { name: "通知" });
    fireEvent.click(sw);
    expect(onChange).not.toHaveBeenCalled();
    expect(sw.getAttribute("aria-busy")).toBe("true");
    expect(sw.getAttribute("data-loading")).toBe("true");
    expect(sw.hasAttribute("disabled")).toBe(true);
  });

  test("ListSection と ListItem の loading でスピナーとプレースホルダーが出る", () => {
    const onClick = vi.fn();
    const { container } = render(
      <ListSection title="検索結果" loading>
        <ListItem title="状態" end="有効" loading />
        <ListItem loading />
        <ListItem title="テスト送信" loading onClick={onClick} />
      </ListSection>,
    );
    expect(container.querySelectorAll(".nui-spinner").length).toBe(2);
    expect(screen.queryByText("有効")).toBeNull();
    expect(container.querySelectorAll(".nui-skeleton").length).toBe(2);
    fireEvent.click(screen.getByText("テスト送信"));
    expect(onClick).not.toHaveBeenCalled();
  });

  test("LoadingState, Skeleton, Page の loading 表示と titleAs が正しく動く", () => {
    const { container, rerender } = render(<LoadingState message="取得中…" />);
    expect(screen.getByText("取得中…")).toBeTruthy();
    expect(container.querySelectorAll(".nui-spinner").length).toBe(1);

    rerender(
      <Page title="通知" titleAs="h1" loading loadingMessage="読み込み中…">
        <p>本文</p>
      </Page>,
    );
    expect(screen.getByRole("heading", { level: 1, name: "通知" })).toBeTruthy();
    expect(screen.queryByText("本文")).toBeNull();
    expect(screen.getByText("読み込み中…")).toBeTruthy();

    rerender(<Skeleton width={80} height={16} variant="circle" />);
    expect(container.querySelector(".nui-skeleton")?.getAttribute("data-variant")).toBe("circle");
  });

  test("SearchField は中身があれば消すボタンを出す", () => {
    const onChange = vi.fn();
    const { rerender } = render(<SearchField value="" onChange={onChange} />);
    expect(screen.queryByRole("button", { name: "消す" })).toBeNull();
    rerender(<SearchField value="abc" onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "消す" }));
    expect(onChange).toHaveBeenCalledWith("");
  });

  test("Modal は背景・× ・Esc で閉じ、closeDisabled / dismissible=false で抑止する", () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <Modal open title="詳細" onClose={onClose} size="lg">
        <p>中身</p>
      </Modal>,
    );
    expect(document.querySelector(".nui-modal")?.getAttribute("data-size")).toBe("lg");
    fireEvent.click(screen.getByText("中身"));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "閉じる" }));
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.click(document.querySelector(".nui-modal-backdrop")!);
    expect(onClose).toHaveBeenCalledTimes(3);

    onClose.mockClear();
    rerender(
      <Modal open title="送信中" onClose={onClose} dismissible={false} closeLabel="Close">
        <p>待機</p>
      </Modal>,
    );
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.click(document.querySelector(".nui-modal-backdrop")!);
    expect((screen.getByRole("button", { name: "Close" }) as HTMLButtonElement).disabled).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
  });

  test("Modal は閉じる直前の内容を残し、フォーカスと操作をすぐに背後へ返す", async () => {
    const onClose = vi.fn();
    const view = (target: string | null) => (
      <StrictMode>
        <button>一覧</button>
        <Modal
          open={target !== null}
          onClose={onClose}
          title={target ? "アーカイブ" : "解除"}
          footer={target && "確認"}
        >
          {target}
        </Modal>
      </StrictMode>
    );
    const { rerender } = render(view(null));
    const trigger = screen.getByText("一覧");
    trigger.focus();
    rerender(view("旧本文"));
    rerender(view("プレビュー"));
    const dialog = screen.getByRole("dialog");
    const backdrop = dialog.parentElement!;
    const close = screen.getByRole("button", { name: "閉じる" });
    expect(document.activeElement).toBe(dialog);
    const finish = mockAnimation(backdrop);

    rerender(view(null));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.querySelector('[role="dialog"][aria-modal="true"]')).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(backdrop.dataset.state).toBe("exiting");
    expect(backdrop.hasAttribute("inert")).toBe(true);
    expect(backdrop.getAttribute("aria-hidden")).toBe("true");
    expect(getComputedStyle(backdrop).pointerEvents).toBe("none");
    expect(dialog.textContent).toBe("アーカイブプレビュー確認");
    fireEvent.click(backdrop);
    fireEvent.click(close);
    expect(fireEvent.keyDown(window, { key: "Escape" })).toBe(true);
    expect(fireEvent.keyDown(window, { key: "Tab" })).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
    await act(finish);
    expect(backdrop.isConnected).toBe(false);
  });

  test("閉じ始めた手前の Modal は背後の Modal の Esc を妨げない", () => {
    const front = vi.fn();
    const back = vi.fn();
    const view = (open: boolean) => (
      <>
        <Modal open title="背後" onClose={back}>
          一覧
        </Modal>
        <Modal open={open} elevated title="手前" onClose={front}>
          詳細
        </Modal>
      </>
    );
    const { rerender } = render(view(true));
    mockAnimation(screen.getByRole("dialog", { name: "手前" }).parentElement!);
    rerender(view(false));
    expect(screen.getByText("詳細")).toBeTruthy();
    expect(screen.getByRole("dialog").textContent).toContain("背後");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(front).not.toHaveBeenCalled();
    expect(back).toHaveBeenCalledTimes(1);
  });

  test("外側の Modal を閉じると入れ子の Modal も操作を終え、両方の終了を待つ", async () => {
    const onClose = vi.fn();
    const view = (open: boolean) => (
      <StrictMode>
        <button>一覧</button>
        <Modal open={open} title="外側" onClose={onClose}>
          <Modal open={open} elevated title="内側" onClose={onClose}>
            詳細
          </Modal>
        </Modal>
      </StrictMode>
    );
    const { rerender } = render(view(false));
    const trigger = screen.getByText("一覧");
    trigger.focus();
    rerender(view(true));
    const outer = screen.getByRole("dialog", { name: "外側" }).parentElement!;
    const inner = screen.getByRole("dialog", { name: "内側" }).parentElement!;
    const finishOuter = mockAnimation(outer);
    const finishInner = mockAnimation(inner);
    rerender(view(false));
    expect(document.querySelector('[role="dialog"], [aria-modal="true"]')).toBeNull();
    expect(document.activeElement).toBe(trigger);
    for (const backdrop of [outer, inner]) {
      expect(backdrop.dataset.state).toBe("exiting");
      expect(backdrop.hasAttribute("inert")).toBe(true);
      expect(getComputedStyle(backdrop).pointerEvents).toBe("none");
      fireEvent.click(backdrop);
    }
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
    await act(finishOuter);
    expect(inner.isConnected).toBe(true);
    await act(finishInner);
    expect(document.querySelector(".nui-modal-backdrop")).toBeNull();
  });

  test.each(["disabled", "inert", "条件付きで取り外す"] as const)(
    "Modal は呼び出し元の DOM 更新後にフォーカスを戻す（%s）",
    (mode) => {
      const view = (open: boolean) => (
        <StrictMode>
          <main inert={mode === "inert" && open}>
            {mode === "inert" && <button>開く</button>}
            {(mode !== "条件付きで取り外す" || open) && (
              <Modal open={open} title="編集" onClose={() => {}}>
                入力
              </Modal>
            )}
            {mode !== "inert" && <button disabled={open}>開く</button>}
          </main>
        </StrictMode>
      );
      const { rerender } = render(view(false));
      const trigger = screen.getByText("開く");
      trigger.focus();
      rerender(view(true));
      const dialog = screen.getByRole("dialog");
      expect(document.activeElement).toBe(dialog);
      mockAnimation(dialog);
      // jsdom は inert を無視するため、focus 呼び出し時点の属性も検証する。
      const states: boolean[] = [];
      trigger.addEventListener("focus", () =>
        states.push(!!trigger.closest("[inert], [disabled]")),
      );
      rerender(view(false));
      expect(states).toEqual([false]);
      expect(document.activeElement).toBe(trigger);
      if (mode !== "条件付きで取り外す") expect(dialog.isConnected).toBe(true);
    },
  );

  test("自前のダイアログは useIsExiting で属性を外し、背後の Modal に Esc を渡せる", async () => {
    function Settings() {
      const exiting = useIsExiting();
      return (
        <div
          role={exiting ? undefined : "dialog"}
          aria-modal={exiting ? undefined : true}
          style={{ zIndex: 300 }}
        >
          設定
        </div>
      );
    }
    const back = vi.fn();
    const view = (open: boolean) => (
      <>
        <Modal open title="背後" onClose={back}>
          一覧
        </Modal>
        <Presence>{open && <Settings />}</Presence>
      </>
    );
    const { rerender } = render(view(true));
    const settings = screen.getByText("設定");
    const finish = mockAnimation(settings);
    expect(document.querySelectorAll('[role="dialog"][aria-modal="true"]')).toHaveLength(2);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(back).not.toHaveBeenCalled();

    rerender(view(false));
    expect(settings.hasAttribute("role")).toBe(false);
    expect(settings.hasAttribute("aria-modal")).toBe(false);
    expect(document.querySelectorAll('[role="dialog"][aria-modal="true"]')).toHaveLength(1);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(back).toHaveBeenCalledTimes(1);
    rerender(view(true));
    await act(finish);
    expect(settings.matches('[role="dialog"][aria-modal="true"]')).toBe(true);
    expect(settings.isConnected).toBe(true);
  });

  test("最前面の判定は inert 配下のダイアログを除く", () => {
    const onClose = vi.fn();
    render(
      <>
        <Modal open title="背後" onClose={onClose}>
          一覧
        </Modal>
        <div inert>
          <div role="dialog" aria-modal="true" style={{ zIndex: 300 }}>
            設定
          </div>
        </div>
      </>,
    );
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test("Presence は空文字で閉じ、途中で別の key を開くと内部状態を引き継がない", async () => {
    function Edit({ name }: { name: string }) {
      const [value, setValue] = useState(name);
      return <input value={value} onChange={(e) => setValue(e.target.value)} />;
    }
    const view = (name: string) => <Presence>{name && <Edit key={name} name={name} />}</Presence>;
    const { rerender, container } = render(view("A"));
    const input = screen.getByRole("textbox");
    fireEvent.change(input, { target: { value: "編集中" } });
    const finish = mockAnimation(input);
    rerender(view(""));
    expect(input.parentElement?.dataset.state).toBe("exiting");
    expect(screen.getByDisplayValue("編集中")).toBe(input);
    rerender(view("B"));
    await act(finish);
    expect(screen.getByRole("textbox")).toBe(screen.getByDisplayValue("B"));
    expect(input.isConnected).toBe(false);
    rerender(view(""));
    expect(container.childElementCount).toBe(0);
  });

  test("終了アニメーションが取り消されても Presence は子を取り外す", async () => {
    const { rerender, container } = render(
      <Presence>
        <aside>設定</aside>
      </Presence>,
    );
    const cancel = mockAnimation(screen.getByText("設定"), "cancel");
    rerender(<Presence>{null}</Presence>);
    expect(screen.getByText("設定")).toBeTruthy();
    await act(cancel);
    expect(container.childElementCount).toBe(0);
  });

  test("Modal と Toast は終了通知が届かなくても時間切れで取り外す", () => {
    vi.useFakeTimers();
    const view = (open: boolean) => (
      <ToastProvider duration={100}>
        <ToastHarness />
        <Modal open={open} title="詳細" onClose={() => {}}>
          本文
        </Modal>
      </ToastProvider>
    );
    const { rerender } = render(view(false));
    fireEvent.click(screen.getByText("Trigger"));
    const toast = screen.getByText("Saved!");
    mockAnimation(toast);
    rerender(view(true));
    const backdrop = screen.getByRole("dialog").parentElement!;
    mockAnimation(backdrop);
    rerender(view(false));
    act(() => vi.advanceTimersByTime(100));
    for (const element of [backdrop, toast]) {
      expect(element.isConnected).toBe(true);
      expect(element.dataset.state).toBe("exiting");
    }
    act(() => vi.runAllTimers());
    expect(backdrop.isConnected).toBe(false);
    expect(toast.isConnected).toBe(false);
  });

  test("Modal は終了前に最新の内容で開き直せ、前回の完了通知を無視する", async () => {
    const view = (open: boolean, text: string) => (
      <StrictMode>
        <Modal open={open} title={text} onClose={() => {}}>
          {text}
        </Modal>
      </StrictMode>
    );
    const { rerender } = render(view(true, "初回"));
    const backdrop = screen.getByRole("dialog").parentElement!;
    const finish = mockAnimation(backdrop);
    rerender(view(false, ""));
    expect(backdrop.dataset.state).toBe("exiting");
    rerender(view(true, "最新"));
    await act(finish);
    expect(screen.getByRole("dialog", { name: "最新" }).textContent).toBe("最新最新");
    expect(document.querySelectorAll(".nui-modal")).toHaveLength(1);
    expect(backdrop.hasAttribute("inert")).toBe(false);
    expect(backdrop.dataset.state).toBe("open");
  });

  test("Presence は条件付きの部品内の Modal の Portal が閉じるまで待つ", async () => {
    function EditModal() {
      return (
        <Modal open title="編集" onClose={() => {}}>
          入力中
        </Modal>
      );
    }
    const view = (editing: boolean) => (
      <StrictMode>
        <Presence>{editing && <EditModal />}</Presence>
      </StrictMode>
    );
    const { rerender, container } = render(view(true));
    const sheet = screen.getByRole("dialog");
    const backdrop = sheet.parentElement!;
    const finish = mockAnimation(backdrop);
    const finishSheet = mockAnimation(sheet);
    rerender(view(false));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(backdrop.dataset.state).toBe("exiting");
    expect(screen.getByText("入力中")).toBeTruthy();
    await act(finish);
    expect(sheet.isConnected).toBe(true);
    await act(finishSheet);
    expect(document.querySelector(".nui-modal")).toBeNull();
    expect(container.childElementCount).toBe(0);
  });

  test("Presence は独自要素に開閉状態を渡し、完了通知がなくても取り外す", () => {
    vi.useFakeTimers();
    const view = (open: boolean) => <Presence>{open && <aside>設定</aside>}</Presence>;
    const { rerender } = render(view(true));
    const panel = screen.getByText("設定");
    mockAnimation(panel);
    expect(panel.parentElement?.dataset.state).toBe("open");
    rerender(view(false));
    expect(panel.parentElement?.dataset.state).toBe("exiting");
    expect(panel.parentElement?.hasAttribute("inert")).toBe(true);
    act(() => vi.runAllTimers());
    expect(panel.isConnected).toBe(false);
  });

  test("Modal の Tab 移動は Presence で閉じている操作を飛ばす", () => {
    const view = (open: boolean) => (
      <Modal open title="設定" onClose={() => {}}>
        <button>保存</button>
        <Presence>{open && <button>編集</button>}</Presence>
      </Modal>
    );
    const { rerender } = render(view(true));
    mockAnimation(screen.getByText("編集"));
    rerender(view(false));
    fireEvent.keyDown(window, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(screen.getByText("保存"));
  });

  test("動きがない場合と軽減設定時は Modal と Presence を即座に外す", () => {
    const view = (open: boolean) => (
      <>
        <Modal open={open} title="詳細" onClose={() => {}}>
          本文
        </Modal>
        <Presence>{open && <aside>設定</aside>}</Presence>
      </>
    );
    const { rerender } = render(view(true));
    rerender(view(false));
    expect(document.querySelector(".nui-modal, aside")).toBeNull();

    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)",
    }));
    rerender(view(true));
    mockAnimation(screen.getByRole("dialog").parentElement!);
    mockAnimation(screen.getByText("設定"));
    rerender(view(false));
    expect(document.querySelector(".nui-modal, aside")).toBeNull();
  });

  test("背景と Toast はフェードし、768px 以下ではシートも下へ移動する", () => {
    const rules = Array.from(document.styleSheets).flatMap((sheet) => Array.from(sheet.cssRules));
    const fade = rules.find(
      (r) => r instanceof CSSStyleRule && r.style.animation.includes("nui-fade-out"),
    ) as CSSStyleRule;
    expect(fade.selectorText).toContain(".nui-modal-backdrop");
    expect(fade.selectorText).toContain(".nui-toast");
    expect(fade.style.animation).toContain("var(--duration-exit)");
    expect(
      rules.some(
        (r) =>
          r instanceof CSSMediaRule &&
          r.conditionText.includes("max-width: 768px") &&
          r.cssText.includes("nui-sheet-out"),
      ),
    ).toBe(true);
    expect(
      rules.some(
        (r) =>
          r.cssText.startsWith("@keyframes nui-sheet-out") &&
          r.cssText.includes("translateY(100%)"),
      ),
    ).toBe(true);
  });

  test("Toast は表示時間の後に個別に消え、動きがない場合は即座に外れる", async () => {
    vi.useFakeTimers();
    render(
      <StrictMode>
        <ToastProvider duration={500}>
          <ToastHarness />
        </ToastProvider>
      </StrictMode>,
    );
    const trigger = screen.getByText("Trigger");
    fireEvent.click(trigger);
    const toast = screen.getByText("Saved!");
    const finish = mockAnimation(toast);
    act(() => vi.advanceTimersByTime(499));
    expect(toast.dataset.state).toBe("open");
    fireEvent.click(trigger);
    act(() => vi.advanceTimersByTime(1));
    expect(toast.dataset.state).toBe("exiting");
    expect(screen.getAllByText("Saved!")).toHaveLength(2);
    await act(finish);
    expect(toast.isConnected).toBe(false);
    expect(screen.getByText("Saved!").dataset.state).toBe("open");
    act(() => vi.advanceTimersByTime(499));
    expect(screen.queryByText("Saved!")).toBeNull();
  });

  test("ToastProvider と useToast / useOptionalToast が動作する", () => {
    const { rerender } = render(<OptionalToastProbe />);
    expect(screen.getByText("no-toast")).toBeTruthy();

    rerender(
      <ToastProvider>
        <OptionalToastProbe />
        <ToastHarness />
      </ToastProvider>,
    );
    expect(screen.getByText("has-toast")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Trigger" }));
    expect(screen.getByText("Saved!")).toBeTruthy();
  });

  test("TableRow はクリックと Enter/Space で発火し、内部インタラクティブ要素押下時は二重発火しない", () => {
    const onRowClick = vi.fn();
    const onInnerClick = vi.fn();

    render(
      <Table>
        <TableBody>
          <TableRow onClick={onRowClick}>
            <TableCell>Row Title</TableCell>
            <TableCell>
              <button type="button" onClick={onInnerClick}>
                Inner Action
              </button>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    );

    const row = screen.getByRole("row");
    expect(row.getAttribute("data-clickable")).toBe("true");
    expect(row.getAttribute("tabindex")).toBe("0");

    fireEvent.click(screen.getByText("Row Title"));
    expect(onRowClick).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(row, { key: "Enter" });
    expect(onRowClick).toHaveBeenCalledTimes(2);

    fireEvent.keyDown(row, { key: " " });
    expect(onRowClick).toHaveBeenCalledTimes(3);

    const innerBtn = screen.getByRole("button", { name: "Inner Action" });
    fireEvent.click(innerBtn);
    expect(onInnerClick).toHaveBeenCalledTimes(1);
    expect(onRowClick).toHaveBeenCalledTimes(3);

    fireEvent.keyDown(innerBtn, { key: "Enter" });
    fireEvent.keyDown(innerBtn, { key: " " });
    expect(onRowClick).toHaveBeenCalledTimes(3);
  });

  test("evaluateAutoHideScroll はヒステリシスとバウンスガード付きで判定する", () => {
    let state: AutoHideScrollState = INITIAL_AUTO_HIDE_SCROLL_STATE;
    const base = { scrollHeight: 1200, clientHeight: 400, minHideScrollTop: 48 };

    state = evaluateAutoHideScroll(state, { ...base, scrollTop: 45 });
    expect(state.hidden).toBe(false);

    state = evaluateAutoHideScroll(state, { ...base, scrollTop: 55 });
    expect(state.hidden).toBe(false);

    state = evaluateAutoHideScroll(state, { ...base, scrollTop: 80 });
    expect(state.hidden).toBe(true);

    state = evaluateAutoHideScroll(state, { ...base, scrollTop: 70 });
    expect(state.hidden).toBe(true);

    state = evaluateAutoHideScroll(state, { ...base, scrollTop: 50 });
    expect(state.hidden).toBe(false);

    state = evaluateAutoHideScroll(state, { ...base, scrollTop: 200 });
    expect(state.hidden).toBe(true);
    state = evaluateAutoHideScroll(state, { ...base, scrollTop: 800 });
    expect(state.hidden).toBe(true);
    state = evaluateAutoHideScroll(state, { ...base, scrollTop: 840 });
    expect(state.hidden).toBe(true);
    state = evaluateAutoHideScroll(state, { ...base, scrollTop: 792 });
    expect(state.hidden).toBe(true);

    state = evaluateAutoHideScroll(state, { ...base, scrollTop: -12 });
    expect(state.hidden).toBe(false);
    state = evaluateAutoHideScroll(state, { ...base, scrollTop: 10 });
    expect(state.hidden).toBe(false);
  });

  test("ScrollChromeProvider と Page autoHideBars がスクロール・フォーカス・ルート遷移・アンマウントに連動する", () => {
    const renderTree = (pathname: string) => (
      <NuageProvider pathname={pathname}>
        <ScrollChromeProvider>
          <div data-testid="sidebar">
            <Page title="Sidebar Fixed">
              <div>Sidebar Content</div>
            </Page>
          </div>
          <div data-testid="main">
            <Page
              title="Main Scrollable"
              autoHideBars
              start={<button type="button">Menu</button>}
              footer={<div>Input Footer</div>}
            >
              <div>Long Main Content</div>
            </Page>
          </div>
          <TabBar
            autoHide
            items={[
              {
                key: "home",
                label: "Home",
                icon: <span>H</span>,
                active: true,
                onSelect: vi.fn(),
              },
            ]}
          />
        </ScrollChromeProvider>
      </NuageProvider>
    );

    const { container, rerender } = render(renderTree("/"));

    const sidebarToolbar = container.querySelector('[data-testid="sidebar"] .nui-toolbar');
    const mainBody = container.querySelector('[data-testid="main"] .nui-page-body') as HTMLElement;
    const mainToolbar = container.querySelector('[data-testid="main"] .nui-toolbar');
    const tabbar = container.querySelector(".nui-tabbar");

    Object.defineProperty(mainBody, "scrollHeight", { configurable: true, value: 1200 });
    Object.defineProperty(mainBody, "clientHeight", { configurable: true, value: 400 });
    Object.defineProperty(mainBody, "scrollTop", {
      configurable: true,
      writable: true,
      value: 120,
    });

    fireEvent.scroll(mainBody);
    expect(mainToolbar?.getAttribute("data-hidden")).toBe("true");
    expect(tabbar?.getAttribute("data-hidden")).toBe("true");
    expect(sidebarToolbar?.getAttribute("data-hidden")).toBe("false");

    // フォーカス復帰
    fireEvent.focus(screen.getByRole("button", { name: "Menu" }));
    expect(mainToolbar?.getAttribute("data-hidden")).toBe("false");
    expect(tabbar?.getAttribute("data-hidden")).toBe("false");

    // 再度隠したあと pathname 変化で戻る
    mainBody.scrollTop = 200;
    fireEvent.scroll(mainBody);
    expect(mainToolbar?.getAttribute("data-hidden")).toBe("true");
    expect(tabbar?.getAttribute("data-hidden")).toBe("true");

    rerender(renderTree("/admin"));
    expect(mainToolbar?.getAttribute("data-hidden")).toBe("false");
    expect(tabbar?.getAttribute("data-hidden")).toBe("false");
  });

  test("バーを隠した Page 自身がアンマウントされると ScrollChrome の状態が復帰する", () => {
    const { container, rerender } = render(<SwapHarness showMain showAux />);
    const mainBody = container.querySelectorAll(".nui-page-body")[1] as HTMLElement;
    const tabbar = container.querySelector(".nui-tabbar");

    Object.defineProperty(mainBody, "scrollHeight", { configurable: true, value: 1000 });
    Object.defineProperty(mainBody, "clientHeight", { configurable: true, value: 400 });
    Object.defineProperty(mainBody, "scrollTop", {
      configurable: true,
      writable: true,
      value: 140,
    });
    fireEvent.scroll(mainBody);
    expect(tabbar?.getAttribute("data-hidden")).toBe("true");

    rerender(<SwapHarness showMain showAux={false} />);
    expect(tabbar?.getAttribute("data-hidden")).toBe("true");

    rerender(<SwapHarness showMain={false} showAux={false} />);
    expect(tabbar?.getAttribute("data-hidden")).toBe("false");
  });

  test("NuageUIProvider で共通 UI ラベルを上書きでき、未指定項目は既定値を維持する", () => {
    const onClose = vi.fn();
    function LabelsProbe() {
      const labels = useNuageUILabels();
      return <span data-testid="probe-tabs">{labels.tabs}</span>;
    }

    render(
      <NuageProvider canGoBack>
        <NuageUIProvider
          labels={{
            back: "Back",
            close: "Close",
            search: "Search",
            clear: "Clear",
            loading: "Loading",
            badgeCount: (count) => `${count} unread`,
            prevPage: "Prev",
            nextPage: "Next",
            page: "Page",
          }}
        >
          <LabelsProbe />
          <BackButton />
          <Badge count={3} />
          <SearchField value="x" onChange={() => {}} />
          <LoadingState />
          <Pagination
            page={2}
            totalPages={5}
            hasPrev
            hasNext
            onPrev={() => {}}
            onNext={() => {}}
          />
          <TabBar
            items={[
              { key: "home", label: "Home", icon: <span>H</span>, active: true, onSelect: () => {} },
            ]}
          />
          <Modal open title="Details" onClose={onClose}>
            <p>Body</p>
          </Modal>
        </NuageUIProvider>
      </NuageProvider>,
    );

    expect(screen.getByTestId("probe-tabs").textContent).toBe(DEFAULT_NUAGE_UI_LABELS.tabs);
    expect(screen.getByRole("button", { name: "Back" })).toBeTruthy();
    expect(screen.getByLabelText("3 unread")).toBeTruthy();
    expect(screen.getByPlaceholderText("Search")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Clear" })).toBeTruthy();
    expect(screen.getAllByRole("status", { name: "Loading" }).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Close" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Prev" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Next" })).toBeTruthy();
    expect(screen.getByText("Page 2 / 5")).toBeTruthy();
    expect(screen.getByRole("navigation", { name: DEFAULT_NUAGE_UI_LABELS.tabs })).toBeTruthy();
  });

  test("AppShell と NuageProvider の labels prop で上書きでき、ネストされた AppShell でも親の設定を保つ", () => {
    const { rerender } = render(
      <NuageProvider canGoBack labels={{ back: "Go back", close: "Dismiss" }}>
        <AppShell>
          <BackButton />
          <SearchField value="" onChange={() => {}} />
          <Modal open title="Info" onClose={() => {}}>
            <p>Content</p>
          </Modal>
        </AppShell>
      </NuageProvider>,
    );

    expect(screen.getByRole("button", { name: "Go back" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Dismiss" })).toBeTruthy();
    expect(screen.getByPlaceholderText(DEFAULT_NUAGE_UI_LABELS.search)).toBeTruthy();

    // 親と子の部分上書きが合成され、undefined のキーは親の値を維持する
    rerender(
      <NuageProvider canGoBack labels={{ back: "Go back", close: "Dismiss" }}>
        <AppShell labels={{ back: undefined, close: "Close modal", search: "Find" }}>
          <BackButton />
          <SearchField value="" onChange={() => {}} />
          <Modal open title="Info" onClose={() => {}}>
            <p>Content</p>
          </Modal>
        </AppShell>
      </NuageProvider>,
    );

    expect(screen.getByRole("button", { name: "Go back" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Close modal" })).toBeTruthy();
    expect(screen.getByPlaceholderText("Find")).toBeTruthy();

    rerender(
      <AppShell labels={{ search: "Find", tabs: "Navigation" }}>
        <SearchField value="" onChange={() => {}} />
        <TabBar
          items={[
            { key: "home", label: "Home", icon: <span>H</span>, active: true, onSelect: () => {} },
          ]}
        />
      </AppShell>,
    );

    expect(screen.getByPlaceholderText("Find")).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Navigation" })).toBeTruthy();
  });

  test("NuageProvider の labels が後から渡されても子孫を再マウントしない", () => {
    const { rerender } = render(
      <NuageProvider canGoBack>
        <BackButton />
      </NuageProvider>,
    );

    const initialButton = screen.getByRole("button", { name: DEFAULT_NUAGE_UI_LABELS.back });
    rerender(
      <NuageProvider canGoBack labels={{ back: "Go back" }}>
        <BackButton />
      </NuageProvider>,
    );

    const updatedButton = screen.getByRole("button", { name: "Go back" });
    expect(updatedButton).toBe(initialButton);
  });

  test("ListRadioGroup と ListRadioItem はネイティブの radio と見出し関連付けを持ち、同一グループ名を共有する", () => {
    const onSelect = vi.fn();
    render(
      <ListRadioGroup title="表示言語">
        <ListRadioItem title="日本語" value="ja" checked onChange={() => onSelect("ja")} />
        <ListRadioItem
          title="English"
          value="en"
          checked={false}
          onChange={() => onSelect("en")}
        />
        <ListRadioItem
          title="Loading"
          value="loading"
          checked={false}
          loading
          onChange={() => onSelect("loading")}
        />
      </ListRadioGroup>,
    );

    const group = screen.getByRole("radiogroup", { name: "表示言語" });
    expect(group).toBeTruthy();
    const ja = screen.getByRole("radio", { name: "日本語" }) as HTMLInputElement;
    const en = screen.getByRole("radio", { name: "English" }) as HTMLInputElement;
    const loadingRadio = screen.getByRole("radio", { name: /Loading/ }) as HTMLInputElement;
    expect(ja.tagName).toBe("INPUT");
    expect(ja.type).toBe("radio");
    expect(ja.name).toBe(en.name);
    expect(ja.name.length).toBeGreaterThan(0);
    expect(ja.checked).toBe(true);
    expect(en.checked).toBe(false);
    expect(loadingRadio.disabled).toBe(true);

    fireEvent.click(en);
    expect(onSelect).toHaveBeenCalledWith("en");
    fireEvent.click(loadingRadio);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  test("入力部品は .nui-input を持ち、base.css のスマホ幅 16px ルールは .nui-input に優先する", () => {
    render(
      <>
        <TextField label="名前" />
        <TextArea label="メモ" />
        <SearchField value="" onChange={() => {}} />
        <SelectField label="選択" options={[{ value: "a", label: "A" }]} />
      </>,
    );

    expect(screen.getByLabelText("名前").classList.contains("nui-input")).toBe(true);
    expect(screen.getByLabelText("メモ").classList.contains("nui-input")).toBe(true);
    expect(screen.getByRole("searchbox").classList.contains("nui-input")).toBe(true);
    expect(screen.getByLabelText("選択").classList.contains("nui-input")).toBe(true);

    const rules: CSSStyleRule[] = [];
    for (const sheet of Array.from(document.styleSheets)) {
      for (const rule of Array.from(sheet.cssRules)) {
        if (
          rule instanceof CSSMediaRule &&
          rule.conditionText.includes("max-width: 768px") &&
          rule.conditionText.includes("pointer: coarse")
        ) {
          for (const inner of Array.from(rule.cssRules)) {
            if (inner instanceof CSSStyleRule && inner.selectorText.includes("input")) {
              rules.push(inner);
            }
          }
        }
      }
    }
    expect(rules.length).toBeGreaterThan(0);
    expect(
      rules.some(
        (r) =>
          r.style.getPropertyValue("font-size") === "16px" &&
          r.style.getPropertyPriority("font-size") === "important",
      ),
    ).toBe(true);
  });

  test("Page は Toolbar を .nui-page-body の外に固定し、高さを --nui-toolbar-height へ追従させる", () => {
    const observerState: { target: Element | null; cb: ResizeObserverCallback | null } = {
      target: null,
      cb: null,
    };
    const disconnect = vi.fn();
    class ResizeObserverMock {
      constructor(cb: ResizeObserverCallback) {
        observerState.cb = cb;
      }
      observe(target: Element) {
        observerState.target = target;
      }
      unobserve() {}
      disconnect() {
        disconnect();
      }
    }
    vi.stubGlobal("ResizeObserver", ResizeObserverMock);

    let toolbarHeight = 49;
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
      this: HTMLElement,
    ) {
      const isToolbar = this.classList?.contains("nui-toolbar");
      return {
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        right: 390,
        bottom: isToolbar ? toolbarHeight : 0,
        width: 390,
        height: isToolbar ? toolbarHeight : 0,
        toJSON: () => ({}),
      };
    });

    const { container, unmount } = render(
      <Page title="管理画面" headerExtra={<div>Filter</div>}>
        <div>Content</div>
      </Page>,
    );

    const pageEl = container.querySelector(".nui-page") as HTMLElement;
    const toolbarEl = container.querySelector(".nui-toolbar") as HTMLElement;
    const bodyEl = container.querySelector(".nui-page-body") as HTMLElement;

    expect(toolbarEl.parentElement).toBe(pageEl);
    expect(bodyEl.contains(toolbarEl)).toBe(false);
    expect(observerState.target).toBe(toolbarEl);
    expect(pageEl.style.getPropertyValue("--nui-toolbar-height")).toBe("49px");

    toolbarHeight = 96.4;
    observerState.cb?.([], {} as ResizeObserver);
    expect(pageEl.style.getPropertyValue("--nui-toolbar-height")).toBe("97px");

    const styleRules: CSSStyleRule[] = [];
    for (const sheet of Array.from(document.styleSheets)) {
      for (const rule of Array.from(sheet.cssRules)) {
        if (rule instanceof CSSStyleRule) {
          styleRules.push(rule);
        }
      }
    }
    const pageRule = styleRules.find((r) => r.selectorText === ".nui-page");
    const toolbarRule = styleRules.find((r) => r.selectorText === ".nui-toolbar");
    const contentRule = styleRules.find((r) => r.selectorText === ".nui-page-content");
    expect(pageRule?.style.overflow).toBe("hidden");
    expect(toolbarRule?.style.position).toBe("absolute");
    expect(toolbarRule?.style.top).toBe("0px");
    expect(contentRule?.style.paddingTop).toContain("--nui-toolbar-height");

    unmount();
    expect(disconnect).toHaveBeenCalledTimes(1);
  });
});

describe("会話", () => {
  test("自分は右、他の人は名前とアイコン付きで左に出る", () => {
    const { container } = render(
      <Chat>
        <ChatDay>4/11(日)</ChatDay>
        <ChatRow side="start" name="花子" avatar={<Avatar name="花子" />} time="13:05">
          集合は 8 時
        </ChatRow>
        <ChatRow side="end">了解</ChatRow>
      </Chat>,
    );
    const rows = [...container.querySelectorAll<HTMLElement>(".nui-chat-row")];
    expect(rows.map((r) => r.dataset.side)).toEqual(["start", "end"]);
    expect(screen.getByText("花子").className).toBe("nui-chat-name");
    expect(rows[0].querySelector(".nui-avatar")?.textContent).toBe("花");
    expect(screen.getByText("13:05")).toBeTruthy();
    expect(rows[1].querySelector(".nui-avatar, .nui-chat-name, .nui-chat-time")).toBeNull();
  });

  test("頭文字は見た目の 1 文字を取り、色は名前ごとに決まる", () => {
    const others = ["花子", "太郎", "👨‍👩‍👧一家"];
    const { container } = render(
      <>
        {others.map((n) => <Avatar key={n} name={n} others={others} />)}
        <Avatar name="ken" />
        <Avatar name="ken" />
        <Avatar name="AI" bot />
      </>,
    );
    const icons = [...container.querySelectorAll<HTMLElement>(".nui-avatar")];
    expect(icons.map((i) => i.textContent)).toEqual(["花", "太", "👨‍👩‍👧", "K", "K", ""]);
    expect(icons.slice(0, 3).map((i) => i.dataset.tone)).toEqual(["1", "2", "3"]);
    expect(icons[3].dataset.tone).toBe(icons[4].dataset.tone);
    expect(icons[5].querySelector("svg")).toBeTruthy();
  });

  test("タブの点は新着があると読み上げ、件数があれば件数を優先する", () => {
    const item = { icon: null, active: false, onSelect: () => {} };
    const { container } = render(
      <TabBar
        variant="docked"
        items={[
          { ...item, key: "a", label: "しおり", dot: true },
          { ...item, key: "b", label: "通知", dot: true, badge: 3 },
        ]}
      />,
    );
    expect(screen.getByRole("button", { name: "しおり 新着あり" })).toBeTruthy();
    expect(container.querySelectorAll(".nui-tabbar-dot")).toHaveLength(1);
    expect(container.querySelector("nav")?.dataset.variant).toBe("docked");
  });
});
