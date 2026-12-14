"use client";

import {
  AlertCircle,
  Bell,
  CalendarClock,
  CheckCircle2,
  Flag,
  Ticket,
  Trophy,
} from "lucide-react";

export function formatNotificationRelativeTime(iso: string): string {
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return "";
  const diffMin = Math.floor((Date.now() - ts) / 60_000);
  if (diffMin < 1) return "Vừa xong";
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} giờ trước`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay} ngày trước`;
  return new Date(ts).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function NotificationCategoryIcon({ category }: { category: string }) {
  switch (category) {
    case "ticket_confirmed":
    case "payment_received":
      return (
        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
          <Ticket className="size-4" />
        </span>
      );
    case "event_approved":
    case "registration_opened":
      return (
        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-tint text-brand">
          <CheckCircle2 className="size-4" />
        </span>
      );
    case "event_rejected":
    case "registration_rejected":
      return (
        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
          <AlertCircle className="size-4" />
        </span>
      );
    case "results_published":
      return (
        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
          <Trophy className="size-4" />
        </span>
      );
    case "race_started":
    case "race_start_60m":
      return (
        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
          <Flag className="size-4" />
        </span>
      );
    case "kit_pickup":
    case "race_day_minus_1":
    case "organizer_race_minus_1":
    case "registration_closed":
      return (
        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
          <CalendarClock className="size-4" />
        </span>
      );
    default:
      return (
        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-wash text-ink-soft">
          <Bell className="size-4" />
        </span>
      );
  }
}
