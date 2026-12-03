"use client";

import { ChevronRight } from "lucide-react";
import { createContext, useContext, useId, type ReactNode } from "react";
import { NuageLink } from "../provider/NuageProvider.js";
import { Skeleton } from "./Skeleton.js";
import { Spinner } from "./Spinner.js";

const ListRadioGroupContext = createContext<string | undefined>(undefined);

interface ListChromeProps {
  title?: ReactNode;
  footer?: ReactNode;
  loading?: boolean;
  listRole: "list" | "radiogroup";
  className?: string;
  children: ReactNode;
}

function ListChrome({
  title,
  footer,
  loading = false,
  listRole,
  className,
  children,
}: ListChromeProps) {
  const titleId = useId();
  return (
    <section
      className={`nui-list-section ${className ?? ""}`.trim()}
      aria-busy={loading || undefined}
    >
      {title || loading ? (
        <div className="nui-list-header">
          {title ? (
            <h2 id={titleId} className="nui-list-title">
              {title}
            </h2>
          ) : null}
          {loading ? <Spinner size={12} /> : null}
        </div>
      ) : null}
      <div
        className="nui-list"
        role={listRole}
        aria-labelledby={listRole === "radiogroup" && title ? titleId : undefined}
      >
        {children}
      </div>
      {footer ? <p className="nui-list-footer">{footer}</p> : null}
    </section>
  );
}

interface ListItemInnerProps {
  title?: ReactNode;
  subtitle?: ReactNode;
  start?: ReactNode;
  end?: ReactNode;
  chevron?: boolean;
  loading?: boolean;
  showSpinnerWhenLoading?: boolean;
}

function ListItemInner({
  title,
  subtitle,
  start,
  end,
  chevron,
  loading = false,
  showSpinnerWhenLoading = false,
}: ListItemInnerProps) {
  const endContent = loading ? (
    end !== undefined ? (
      <Skeleton width={48} height={14} />
    ) : showSpinnerWhenLoading ? (
      <Spinner size={14} />
    ) : null
  ) : (
    end
  );
  const titleContent =
    title !== undefined && title !== null && title !== "" ? (
      title
    ) : loading ? (
      <Skeleton width="60%" height={14} />
    ) : null;

  return (
    <>
      {start ? <span className="nui-list-item-start">{start}</span> : null}
      <span className="nui-list-item-body">
        <span className="nui-list-item-title">{titleContent}</span>
        {subtitle ? <span className="nui-list-item-subtitle">{subtitle}</span> : null}
      </span>
      {endContent ? <span className="nui-list-item-end">{endContent}</span> : null}
      {chevron ? (
        <ChevronRight className="nui-list-item-chevron" size={16} aria-hidden="true" />
      ) : null}
    </>
  );
}

/** 見出しの付いた、角の丸いひとまとまりのリストである。 */
export function ListSection({
  title,
  footer,
  loading = false,
  children,
  className,
}: {
  title?: ReactNode;
  footer?: ReactNode;
  loading?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <ListChrome
      title={title}
      footer={footer}
      loading={loading}
      listRole="list"
      className={className}
    >
      {children}
    </ListChrome>
  );
}

/** 見出しの付いた、角の丸いひとまとまりのラジオ選択グループである。 */
export function ListRadioGroup({
  title,
  footer,
  loading = false,
  name,
  className,
  children,
}: {
  title?: ReactNode;
  footer?: ReactNode;
  loading?: boolean;
  /** ラジオグループ名。未指定時はコンポーネントごとに一意の名前を割り当てる */
  name?: string;
  className?: string;
  children: ReactNode;
}) {
  const generatedName = useId();
  const groupName = name ?? `nui-radio-${generatedName}`;
  return (
    <ListChrome
      title={title}
      footer={footer}
      loading={loading}
      listRole="radiogroup"
      className={className}
    >
      <ListRadioGroupContext.Provider value={groupName}>{children}</ListRadioGroupContext.Provider>
    </ListChrome>
  );
}

interface ListItemProps {
  title?: ReactNode;
  subtitle?: ReactNode;
  start?: ReactNode;
  end?: ReactNode;
  /** 右端に「>」を出す (押すと別の画面へ移る項目) */
  chevron?: boolean;
  /** 移り先 (NuageProvider 経由のリンクになる) */
  href?: string;
  /** react-router 互換の移り先エイリアス */
  to?: string;
  onClick?: () => void;
  disabled?: boolean;
  /** 値部分やタイトルの未取得状態・処理中を示す */
  loading?: boolean;
  /** 未読などで強調する */
  emphasized?: boolean;
  selected?: boolean;
  htmlTitle?: string;
  className?: string;
}

/** リストの 1 行である。role="listitem" で包み、中の link/button の支援技術上のロールを保持する。 */
export function ListItem({
  title,
  subtitle,
  start,
  end,
  chevron,
  href,
  to,
  onClick,
  disabled = false,
  loading = false,
  emphasized,
  selected,
  htmlTitle,
  className,
}: ListItemProps) {
  const dest = href ?? to;
  const inner = (
    <ListItemInner
      title={title}
      subtitle={subtitle}
      start={start}
      end={end}
      chevron={chevron}
      loading={loading}
      showSpinnerWhenLoading={Boolean(onClick)}
    />
  );
  const interactive = Boolean((dest || onClick) && !disabled);
  const itemProps = {
    className: `nui-list-item ${interactive ? "nui-pressable" : ""} ${className ?? ""}`.trim(),
    "data-emphasized": emphasized ? "true" : "false",
    "data-selected": selected ? "true" : "false",
    "data-loading": loading ? "true" : "false",
    "aria-busy": loading || undefined,
    title: htmlTitle,
  };

  let control: ReactNode;
  if (dest && !disabled) {
    control = (
      <NuageLink
        href={dest}
        onClick={onClick}
        {...itemProps}
        aria-current={selected ? "page" : undefined}
      >
        {inner}
      </NuageLink>
    );
  } else if (onClick) {
    control = (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled || loading}
        aria-pressed={selected !== undefined ? selected : undefined}
        {...itemProps}
      >
        {inner}
      </button>
    );
  } else {
    control = <div {...itemProps}>{inner}</div>;
  }

  return (
    <div className="nui-list-row" role="listitem">
      {control}
    </div>
  );
}

interface ListRadioItemProps {
  title: ReactNode;
  subtitle?: ReactNode;
  start?: ReactNode;
  end?: ReactNode;
  value?: string;
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  loading?: boolean;
  className?: string;
}

/** `ListRadioGroup` 内のラジオ選択肢の 1 行である。ネイティブの radio 入力で Tab 停止と矢印キー操作を担う。 */
export function ListRadioItem({
  title,
  subtitle,
  start,
  end,
  value,
  checked,
  onChange,
  disabled = false,
  loading = false,
  className,
}: ListRadioItemProps) {
  const contextName = useContext(ListRadioGroupContext);
  const fallbackName = useId();
  const groupName = contextName ?? `nui-radio-${fallbackName}`;
  const unavailable = disabled || loading;

  return (
    <label
      className={`nui-list-item ${unavailable ? "" : "nui-pressable"} ${className ?? ""}`.trim()}
      data-selected={checked ? "true" : "false"}
      data-loading={loading ? "true" : "false"}
      aria-busy={loading || undefined}
    >
      <input
        type="radio"
        className="nui-list-radio-input"
        name={groupName}
        value={value}
        checked={checked}
        disabled={unavailable}
        onChange={() => {
          if (!unavailable) onChange();
        }}
      />
      <ListItemInner
        title={title}
        subtitle={subtitle}
        start={start}
        end={end}
        loading={loading}
        showSpinnerWhenLoading
      />
    </label>
  );
}
