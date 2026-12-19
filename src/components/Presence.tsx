"use client";

import {
  createContext,
  type ReactElement,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

// 閉じる親がある間だけ、Portal などの終了を待つ要素を集める。
export const ExitContext = createContext<Set<Element> | null>(null);

/** 自前のダイアログで、閉じ始めに role や aria-modal を外すために使う。 */
export function useIsExiting(): boolean {
  return useContext(ExitContext) !== null;
}

/** 閉じる直前の描画内容を保持し、終了後に参照も解放する。 */
export function useRetained<T>(value: T | null) {
  const [last, setLast] = useState(value);
  if (value !== null && !Object.is(value, last)) setLast(value);
  const clear = useCallback(() => setLast(null), []);
  return [value ?? last, clear] as const;
}

/** 子の layout effect は親より先に走るため、親は Portal の動きもまとめて待てる。 */
export function waitForExit(elements: Element[], parent: Set<Element> | null, done: () => void) {
  if (parent) {
    for (const element of elements) parent.add(element);
    return () => {
      for (const element of elements) parent.delete(element);
    };
  }

  const pending: Promise<Animation>[] = [];
  let deadline = 0;
  if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    for (const element of elements) {
      for (const animation of element.getAnimations?.() ?? []) {
        const end = Number(animation.effect?.getComputedTiming().endTime);
        if (!Number.isFinite(end) || end <= 0 || animation.playState === "finished") continue;
        deadline = Math.max(deadline, end);
        pending.push(animation.finished);
      }
    }
  }
  if (!pending.length) {
    done();
    return;
  }

  // キャンセル時は finished が reject する。通知が届かない場合も CSS の終了時刻を基に打ち切る。
  let active = true;
  const finish = () => {
    if (!active) return;
    active = false;
    window.clearTimeout(timer);
    done();
  };
  const timer = window.setTimeout(finish, deadline * 2);
  void Promise.allSettled(pending).then(finish);
  return () => {
    active = false;
    window.clearTimeout(timer);
  };
}

/** 条件付きの子を、直下の要素と Modal の終了アニメーションが終わるまで保持する。 */
export function Presence({
  children,
}: {
  children: ReactElement | null | undefined | boolean | "";
}) {
  const parent = useContext(ExitContext);
  const [portals] = useState(() => new Set<Element>());
  const wrapper = useRef<HTMLDivElement>(null);
  const present = children != null && typeof children !== "boolean" && children !== "";
  const [content, clear] = useRetained(present ? children : null);
  const exiting = !present || parent !== null;

  useLayoutEffect(() => {
    if (!exiting || !wrapper.current) return;
    return waitForExit([...wrapper.current.children, ...portals], parent, clear);
  }, [exiting, parent, portals, clear]);

  if (content === null) return null;
  return (
    <ExitContext.Provider value={exiting ? (parent ?? portals) : null}>
      <div
        ref={wrapper}
        style={{ display: "contents" }}
        data-state={exiting ? "exiting" : "open"}
        inert={exiting}
        aria-hidden={exiting || undefined}
      >
        {content}
      </div>
    </ExitContext.Provider>
  );
}
