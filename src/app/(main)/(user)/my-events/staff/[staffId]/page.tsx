import { requireServerUser } from "@/lib/require-server-user";
import OrganizerStaffProfile from "@/components/organizer/OrganizerStaffProfile";

type Props = { params: Promise<{ staffId: string }> };

export default async function OrganizerStaffDetailPage({ params }: Props) {
  await requireServerUser(["ORGANIZER"]);
  const { staffId } = await params;
  return <OrganizerStaffProfile staffId={staffId} />;
}
