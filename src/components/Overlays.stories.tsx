import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "./Button.js";
import { Modal } from "./Modal.js";
import { Presence } from "./Presence.js";
import { ToastProvider, useToast } from "./Toast.js";

const meta: Meta = { title: "Components/Overlays" };
export default meta;

export const ModalAndSheet: StoryObj = {
  render: function Render() {
    const [open, setOpen] = useState(true);
    return (
      <>
        <Button onClick={() => setOpen(true)}>開く</Button>
        <Modal
          open={open}
          onClose={() => setOpen(false)}
          title="ログアウトする？"
          size="sm"
          footer={
            <>
              <Button onClick={() => setOpen(false)}>キャンセル</Button>
              <Button variant="danger" onClick={() => setOpen(false)}>
                ログアウト
              </Button>
            </>
          }
        >
          <p>スマホ幅では下から出るシートになる。</p>
        </Modal>
      </>
    );
  },
};

function EditModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal open title="プロフィールの編集" onClose={onClose}>
      <p>閉じると編集画面ごと取り外す。</p>
      <Button onClick={onClose}>完了</Button>
    </Modal>
  );
}

export const ConditionalModal: StoryObj = {
  render: function Render() {
    const [editing, setEditing] = useState(false);
    return (
      <>
        <Button onClick={() => setEditing(true)}>編集する</Button>
        <Presence>{editing && <EditModal onClose={() => setEditing(false)} />}</Presence>
      </>
    );
  },
};

function ToastDemo() {
  const show = useToast();
  return (
    <div style={{ display: "flex", gap: 8 }}>
      <Button onClick={() => show("コピーした")}>標準</Button>
      <Button onClick={() => show("通知を受け取るように登録した。", "success")}>成功</Button>
      <Button onClick={() => show("送信に失敗した。", "warn")}>警告</Button>
    </div>
  );
}

export const Toasts: StoryObj = {
  render: () => (
    <ToastProvider>
      <ToastDemo />
    </ToastProvider>
  ),
};
