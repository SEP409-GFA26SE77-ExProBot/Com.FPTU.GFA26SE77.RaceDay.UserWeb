"use client";

import { useParams } from "next/navigation";
import OrganizerSuspensionAppeal from "@/components/organizer/OrganizerSuspensionAppeal";

export default function OrganizerAppealPage() {
  const params = useParams();
  return <OrganizerSuspensionAppeal eventId={String(params?.id || "")} />;
}
