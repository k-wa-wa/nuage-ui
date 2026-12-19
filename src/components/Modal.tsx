"use client";

import { X } from "lucide-react";
import {
  type ReactNode,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useNuageUILabels } from "../shell/labels.js";
import { IconButton } from "./Button.js";
import { ExitContext, useRetained, waitForExit } from "./Presence.js";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(", ");

function getEffectiveZIndex(el: HTMLElement): number {
  let maxZ = 0;
  let cur: HTMLElement | null = el;
  while (cur && cur !== document.body) {
    const raw = cur.style.zIndex || getComputedStyle(cur).zIndex;
    const parsed = Number.parseInt(raw, 10);
    if (Number.isFinite(parsed) && parsed > maxZ) {
      maxZ = parsed;
    }
    cur = cur.parentElement;
  }
  return maxZ;
}

function getTopmostModalDialog(): HTMLElement | null {
  const modalDialogs = Array.from(
    document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"]'),
  ).filter((dialog) => !dialog.closest("[inert]"));
  if (modalDialogs.length === 0) return null;
  let topmost = modalDialogs[0];
  let highestZ = getEffectiveZIndex(topmost);
  for (let i = 1; i < modalDialogs.length; i++) {
    const candidate = modalDialogs[i];
    const z = getEffectiveZIndex(candidate);
    if (z >= highestZ) {
      highestZ = z;
      topmost = candidate;
    }
  }
  return topmost;
}

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => el.getAttribute("aria-hidden") !== "true" && !el.closest("[inert]"),
  );
}

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  /** モーダル幅のプリセット */
  size?: "sm" | "md" | "lg";
  /** 送信中などに閉じる操作（Esc・背景クリック・×ボタン）を抑止する */
  closeDisabled?: boolean;
  /** false を指定すると閉じる操作（Esc・背景クリック・×ボタン）を抑止する（closeDisabled の互換） */
  dismissible?: boolean;
  /** 閉じるボタンのアクセシブル名 */
  closeLabel?: string;
  /** 他のモーダルより手前（高 z-index）に出す */
  elevated?: boolean;
  /** 開いた直後にフォーカスを当てたい要素 (未指定時はダイアログ自身で × ボタンに青枠を出さない) */
  initialFocusRef?: RefObject<HTMLElement | null>;
}

/**
 * 補助的な詳細・設定を出すモーダルである (規約 4)。スマホ幅では下から出るシートになる。
 * 背景を押す・右上の × ・Esc で閉じる。Tab トラップと閉じた際のフォーカス復帰を備える。
 */
export function Modal(props: ModalProps) {
  const parent = useContext(ExitContext);
  const [portals] = useState(() => new Set<Element>());
  const open = props.open && !parent;
  const [content, clear] = useRetained(open ? props : null);
  const {
    onClose,
    title,
    children,
    footer,
    size = "md",
    closeDisabled = false,
    dismissible = true,
    closeLabel,
    elevated = false,
    initialFocusRef,
  } = content ?? props;
  const backdropRef = useRef<HTMLDivElement>(null);
  const labels = useNuageUILabels();
  const isCloseDisabled = closeDisabled || !dismissible;
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  const closeDisabledRef = useRef(isCloseDisabled);
  onCloseRef.current = onClose;
  closeDisabledRef.current = isCloseDisabled;

  useLayoutEffect(() => {
    if (open || !backdropRef.current || !dialogRef.current) return;
    return waitForExit([backdropRef.current, dialogRef.current, ...portals], parent, clear);
  }, [open, parent, portals, clear]);

  const previousActive = useRef<HTMLElement | null>(null);
  const restoreFocus = useCallback(() => {
    const target = previousActive.current;
    if (target?.isConnected && !target.closest("[inert]")) target.focus();
  }, []);

  // open の切り替えを経ずに部品ごと取り外されたときも、DOM 更新後に復帰する。
  useEffect(() => restoreFocus, [restoreFocus]);

  useLayoutEffect(() => {
    if (!open) {
      // 呼び出し元の disabled や inert が解除されるまで待つ。
      restoreFocus();
      previousActive.current = null;
      return;
    }
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (!previousActive.current && document.activeElement instanceof HTMLElement) {
      previousActive.current = document.activeElement;
    }

    if (getTopmostModalDialog() === dialog) {
      const target = initialFocusRef?.current ?? dialog;
      target.focus({ preventScroll: true });
    }

    const onKey = (e: KeyboardEvent) => {
      const currentDialog = dialogRef.current;
      if (!currentDialog) return;

      const topmost = getTopmostModalDialog();
      if (topmost !== null && topmost !== currentDialog) {
        return;
      }

      if (e.key === "Escape") {
        if (!closeDisabledRef.current) {
          e.preventDefault();
          onCloseRef.current();
        }
        return;
      }

      if (e.key !== "Tab") return;

      const items = getFocusableElements(currentDialog);
      if (items.length === 0) {
        e.preventDefault();
        currentDialog.focus({ preventScroll: true });
        return;
      }

      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;

      if (!currentDialog.contains(active) || active === currentDialog) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
        return;
      }

      if (e.shiftKey) {
        if (active === first) {
          e.preventDefault();
          last.focus();
        }
      } else if (active === last) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [open, initialFocusRef, restoreFocus]);

  if (!content || typeof document === "undefined") return null;

  const portal = createPortal(
    <div
      ref={backdropRef}
      className="nui-modal-backdrop"
      data-state={open ? "open" : "exiting"}
      inert={!open}
      aria-hidden={!open || undefined}
      data-elevated={elevated ? "true" : "false"}
      style={{ zIndex: elevated ? 250 : 200 }}
      onClick={open && !isCloseDisabled ? onClose : undefined}
    >
      <div
        ref={dialogRef}
        className="nui-modal"
        data-size={size}
        role={open ? "dialog" : undefined}
        aria-modal={open || undefined}
        aria-labelledby={open ? titleId : undefined}
        tabIndex={open ? -1 : undefined}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="nui-modal-header">
          <h2 id={titleId} className="nui-modal-title">
            {title}
          </h2>
          <IconButton
            label={closeLabel ?? labels.close}
            icon={<X size={18} aria-hidden="true" />}
            disabled={isCloseDisabled}
            onClick={open ? onClose : undefined}
          />
        </div>
        <div className="nui-modal-body nui-scroll">{children}</div>
        {footer ? <div className="nui-modal-footer">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
  return (
    <ExitContext.Provider value={open ? null : (parent ?? portals)}>{portal}</ExitContext.Provider>
  );
}
