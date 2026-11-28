import { redirect } from "next/navigation";

/** Trang cũ "Sự cố nhân viên" đã đổi thành "Thông báo"; giữ bookmark cũ. */
export default async function OrganizerStaffIncidentsRedirectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/organizer/events/${id}/notifications`);
}
