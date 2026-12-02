import { afterEach, describe, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import {
  Alert,
  type AutoHideScrollState,
  BackButton,
  Badge,
  Button,
  Card,
  Chip,
  Container,
  evaluateAutoHideScroll,
  FileField,
  Grid,
  IconButton,
  INITIAL_AUTO_HIDE_SCROLL_STATE,
  ListItem,
  ListSection,
  LoadingState,
  Modal,
  NuageProvider,
  type NuageLinkProps,
  Page,
  Pagination,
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
  ToastProvider,
  Toggle,
  useOptionalToast,
  useToast,
} from "../index.js";
import { NuageRouterProvider } from "../router.js";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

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
});
