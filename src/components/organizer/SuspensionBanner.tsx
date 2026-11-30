"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight, ShieldAlert } from "lucide-react";
import { getOrganizerSuspension, type OrganizerSuspension } from "@/api/suspension";

/** Thông báo đầu trang cho giải bị đình chỉ. Bấm vào để mở trang giải trình / kháng cáo. */
export default function SuspensionBanner({ eventId }: { eventId: string }) {
  const [info, setInfo] = useState<OrganizerSuspension | null>(null);

  useEffect(() => {
    let active = true;
    getOrganizerSuspension(eventId)
      .then((data) => {
        if (active) setInfo(data);
      })
      .catch(() => {
        if (active) setInfo(null);
      });
    return () => {
      active = false;
    };
  }, [eventId]);

  if (!info?.suspended) return null;

  if (info.kind === "package-expired") {
    return (
      <div role="alert" className="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
        <p>
          <span className="font-bold">Giải đang bị khoá</span> vì gói tổ chức đã hết hạn. Giải không hiển thị công khai và
          không nhận đăng ký mới.
        </p>
      </div>
    );
  }

  const declined = !info.hasPendingAppeal && info.appeals[0]?.status === "declined";
  return (
    <Link
      href={`/organizer/events/${eventId}/appeal`}
      role="alert"
      className="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900 transition-colors hover:bg-red-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-500"
    >
      <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block font-bold">Giải đang bị đình chỉ</span>
        {info.reason ? <span className="block break-words">Lý do: {info.reason}</span> : null}
        <span className="mt-1 block font-semibold underline-offset-2">
          {info.hasPendingAppeal
            ? "Đã gửi kháng cáo — đang chờ Manager xem xét. Bấm để xem chi tiết."
            : declined
              ? "Kháng cáo gần nhất bị từ chối. Bấm để xem lý do và gửi kháng cáo mới."
              : "Bấm để gửi giải trình / kháng cáo."}
        </span>
      </span>
      <ChevronRight className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
    </Link>
  );
}
