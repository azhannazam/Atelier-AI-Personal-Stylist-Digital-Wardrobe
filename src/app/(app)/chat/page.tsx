import { ChatView } from "@/components/chat-view";
import { PageHeader } from "@/components/ui/misc";
import { requireUser } from "@/lib/auth/session";

export const metadata = { title: "AI Chat" };

export default async function ChatPage() {
  const user = await requireUser();
  return (
    <>
      <PageHeader eyebrow="Ask your stylist" title="Chat" description="Ask about outfits, colours or what to buy. Answers are based on the clothes in your wardrobe." />
      <ChatView name={user.name ?? "there"} />
    </>
  );
}
