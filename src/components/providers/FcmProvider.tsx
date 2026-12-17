"use client";

import { useEffect } from "react";
import { notificationHref } from "@/lib/notification-href";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import { useAuthStore } from "@/stores/auth-store";
import { subscribeForegroundPush, syncWebPushTokenIfGranted } from "@/lib/firebase-client";

export const NOTIFICATIONS_UPDATED_EVENT = "raceday:notifications-updated";

export default function FcmProvider() {
  const userId = useAuthStore((s) => s.user?.id);
  const router = useRouter();

  useEffect(() => {
    if (!userId) return;
    let active = true;
    let unsubscribe = () => {};

    void (async () => {
      try {
        await syncWebPushTokenIfGranted(userId);
        if (!active) return;
        unsubscribe = await subscribeForegroundPush((payload) => {
          const data = payload.data || {};
          const title = payload.notification?.title || data.title || "RaceDay";
          const body = payload.notification?.body || data.body || "";
          const clickUrl = notificationHref({
            category: data.type, eventId: data.eventId, distanceId: data.distanceId,
            title, clickUrl: data.url,
          });
          window.dispatchEvent(new Event(NOTIFICATIONS_UPDATED_EVENT));
          toast.info(
            <div>
              <p className="font-semibold text-sm">{title}</p>
              {body ? <p className="mt-0.5 text-xs opacity-90">{body}</p> : null}
            </div>,
            {
              position: "top-right",
              autoClose: 6000,
              onClick: clickUrl ? () => router.push(clickUrl) : undefined,
            },
          );
        });
      } catch {
        /* Firebase Web Push optional when keys aren't configured */
      }
    })();

    return () => {
      active = false;
      unsubscribe();
    };
  }, [userId, router]);

  return null;
}
