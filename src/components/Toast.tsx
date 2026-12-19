"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Tone } from "./Badge.js";
import { waitForExit } from "./Presence.js";

interface ToastItem {
  id: number;
  message: ReactNode;
  tone: Tone;
  duration: number;
}

const ToastContext = createContext<((message: ReactNode, tone?: Tone) => void) | null>(null);

function Toast({ item, remove }: { item: ToastItem; remove: (id: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setExiting(true), item.duration);
    return () => window.clearTimeout(timer);
  }, [item.duration]);

  useLayoutEffect(() => {
    if (!exiting || !ref.current) return;
    return waitForExit([ref.current], null, () => remove(item.id));
  }, [exiting, item.id, remove]);

  return (
    <div
      ref={ref}
      className="nui-toast"
      data-tone={item.tone}
      data-state={exiting ? "exiting" : "open"}
      inert={exiting}
      aria-hidden={exiting || undefined}
    >
      {item.message}
    </div>
  );
}

/** 画面の上に短く出す知らせ (トースト) を出せるようにする。 */
export function ToastProvider({
  children,
  duration = 2600,
}: {
  children: ReactNode;
  duration?: number;
}) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);
  const show = useCallback(
    (message: ReactNode, tone: Tone = "neutral") => {
      const id = ++seq.current;
      setItems((prev) => [...prev, { id, message, tone, duration }]);
    },
    [duration],
  );
  const remove = useCallback((id: number) => {
    setItems((prev) => prev.filter((t) => t.id !== id));
  }, []);
  const value = useMemo(() => show, [show]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="nui-toasts" aria-live="polite">
        {items.map((t) => (
          <Toast key={t.id} item={t} remove={remove} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/** ToastProvider が存在する場合はトースト送信関数を返し、存在しない場合は null を返す。 */
export function useOptionalToast(): ((message: ReactNode, tone?: Tone) => void) | null {
  return useContext(ToastContext);
}

/** トーストを出す関数を返す。ToastProvider の外では使えない。 */
export function useToast(): (message: ReactNode, tone?: Tone) => void {
  const show = useContext(ToastContext);
  if (!show) throw new Error("useToast は ToastProvider の内側で使う");
  return show;
}
