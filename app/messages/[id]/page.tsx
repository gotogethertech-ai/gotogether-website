import { redirect } from "next/navigation";

/**
 * Older "Open Trip Chat" links pointed at /messages/<tripId>, which had no
 * page (404). Send them to the chat list with that trip's group chat open.
 */
export default async function TripChatRedirect({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const safe = /^[0-9a-f-]{36}$/i.test(id) ? id : "";
  redirect(safe ? `/messages?trip=${safe}` : "/messages");
}
