import type { Meta, StoryObj } from "@storybook/react-vite";
import { BookOpen, Image, MessageCircle, Send } from "lucide-react";
import { TabBar } from "../navigation/TabBar.js";
import { Avatar } from "./Avatar.js";
import { Button, IconButton } from "./Button.js";
import { Chat, ChatDay, ChatRow } from "./Chat.js";
import { TextArea } from "./Fields.js";
import { Page } from "./Page.js";
import { Spinner } from "./Spinner.js";

const meta: Meta = { title: "Components/Chat" };
export default meta;

const members = ["花子", "太郎", "Ken"];
const ai = { side: "start" as const, name: "AI", avatar: <Avatar name="AI" bot /> };

export const Conversation: StoryObj = {
  render: () => (
    <div className="nui-app" style={{ position: "relative", height: 640, maxWidth: 390, display: "flex", flexDirection: "column" }}>
      <Page
        title="春の箱根"
        footer={
          <div style={{ display: "flex", alignItems: "flex-end", gap: 4 }}>
            <IconButton label="画像を付ける" icon={<Image size={20} />} />
            <div style={{ flex: 1 }}>
              <TextArea aria-label="送る文" placeholder="メッセージ" />
            </div>
            <IconButton variant="filled" label="送る" icon={<Send size={18} />} />
          </div>
        }
      >
        <Chat>
          <ChatDay>4/11(日)</ChatDay>
          <ChatRow side="start" name="花子" avatar={<Avatar name="花子" others={members} />} time="13:05">
            集合は 8 時、新宿駅の西口で
          </ChatRow>
          <ChatRow side="end" time="13:06">了解。帰りは 16 時台がいいな</ChatRow>
          <ChatRow side="start" name="太郎" avatar={<Avatar name="太郎" others={members} />} time="13:07">
            同じく
          </ChatRow>
          <ChatRow {...ai} tone="warn">
            返答できませんでした <Button size="sm">もう一度</Button>
          </ChatRow>
          <ChatRow {...ai}>
            <Spinner size={20} />
          </ChatRow>
        </Chat>
      </Page>
      <TabBar
        variant="docked"
        items={[
          { key: "chat", label: "チャット", icon: <MessageCircle size={22} />, active: true, onSelect: () => {} },
          { key: "guide", label: "しおり", icon: <BookOpen size={22} />, dot: true, active: false, onSelect: () => {} },
        ]}
      />
    </div>
  ),
};
