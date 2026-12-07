"use client";

import { useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import EventPackageCheckout from "@/components/organizer/EventPackageCheckout";

export default function CreateEventClient() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const draftId = searchParams.get("draftId");
  // Link cũ /events/create?purchaseId= chuyển sang trang thanh toán riêng.
  const purchaseId = searchParams.get("purchaseId");

  useEffect(() => {
    if (draftId) {
      router.replace(`/organizer/events/${draftId}/profile`);
    } else if (purchaseId) {
      router.replace(`/events/create/payment?purchaseId=${encodeURIComponent(purchaseId)}`);
    }
  }, [draftId, purchaseId, router]);

  if (draftId || purchaseId) return null;

  return <EventPackageCheckout />;
}
