import { requireServerUser } from "@/lib/require-server-user";
import OrganizerStaffDirectory from "@/components/organizer/OrganizerStaffDirectory";

export default async function OrganizerStaffPage() {
  await requireServerUser(["ORGANIZER"]);
  return <OrganizerStaffDirectory />;
}
