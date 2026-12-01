import type { Metadata } from "next";
import { ChatScreen } from "@/components/chat/chat-screen";
import type { UiMessage } from "@/components/chat/use-chat";
import { HandoffProvider } from "@/components/handoff/handoff-sheet";
import { firstName, requireViewer } from "@/lib/auth/session";
import { getModels, getShowrooms } from "@/lib/data/catalog";
import { pick, type Locale } from "@/lib/i18n/config";
import { listBookings } from "@/lib/services/bookings";
import { activeConversation, listMessages } from "@/lib/services/conversations";
import { voiceAvailable } from "@/lib/voice/elevenlabs";

export const metadata: Metadata = { title: "Fahim" };

export default async function FahimPage({ params, searchParams }: PageProps<"/[locale]/fahim">) {
  const locale = (await params).locale as Locale;
  const viewer = await requireViewer(locale);
  const query = await searchParams;
  const [conversationId, bookings, showrooms, models] = await Promise.all([activeConversation(viewer.userId, locale, false), listBookings(viewer.userId), getShowrooms(), getModels()]);
  const rows = conversationId ? await listMessages(conversationId) : [];
  const initial: UiMessage[] = rows.map((m) => ({ id: m.id, role: m.role, text: m.text, parts: m.parts, via: m.via }));
  return (
    <HandoffProvider kind={viewer.kind}>
      <ChatScreen
        initial={initial}
        kind={viewer.kind}
        name={firstName(viewer.name)}
        bookings={bookings}
        placeNames={Object.fromEntries(showrooms.map((p) => [p.id, pick(p.name, locale)]))}
        modelNames={Object.fromEntries(models.map((m) => [m.id, m.name]))}
        voice={voiceAvailable()}
        startCall={query.call === "1"}
        ask={query.ask === "fault" ? "fault" : null}
      />
    </HandoffProvider>
  );
}
