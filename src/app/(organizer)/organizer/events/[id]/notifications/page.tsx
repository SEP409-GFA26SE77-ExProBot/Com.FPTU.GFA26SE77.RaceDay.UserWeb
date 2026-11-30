"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import OrganizerNotifications from "@/components/organizer/OrganizerNotifications";

function NotificationsContent() {
  const params = useParams();
  const eventId = String(params?.id || "");
  return <OrganizerNotifications eventId={eventId} />;
}

export default function OrganizerNotificationsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[40vh] flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-7 w-7 animate-spin text-foreground" strokeWidth={1.75} />
          Đang tải thông báo…
        </div>
      }
    >
      <NotificationsContent />
    </Suspense>
  );
}
