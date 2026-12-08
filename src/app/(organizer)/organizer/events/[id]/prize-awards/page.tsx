"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import OrganizerPrizeAwards from "@/components/organizer/OrganizerPrizeAwards";

function PrizeAwardsContent() {
  const params = useParams();
  const eventId = String(params?.id || "");
  return <OrganizerPrizeAwards eventId={eventId} />;
}

export default function OrganizerPrizeAwardsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[40vh] flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-7 w-7 animate-spin text-orange-500" aria-hidden />
          Đang tải danh sách trao giải…
        </div>
      }
    >
      <PrizeAwardsContent />
    </Suspense>
  );
}
