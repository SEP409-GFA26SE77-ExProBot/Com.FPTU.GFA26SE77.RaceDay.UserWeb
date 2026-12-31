"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Lock, Unlock } from "lucide-react";
import { EVENT_STATUS_CHANGED, getEventById, invalidateEventCache } from "@/api/events";
import {
  closeEventRegistration,
  openEventRegistration,
} from "@/api/event-packages";
import type { RaceEventDto } from "@/dto/event.dto";
import { toastError, toastSuccess } from "@/lib/toast";
import {
  canOpenRegistration,
  statusKey,
} from "@/app/(organizer)/organizer/events/[id]/profile/_shared";

/**
 * Nút mở / đóng đăng ký thủ công, đặt ở trang gốc Giả lập đua
 * (hiện luôn, không cần tạo lượt giả lập). Trước đây nằm ở Hồ sơ giải → Xét mở chính thức.
 */
export default function RegistrationToggleButton({ eventId }: { eventId: string }) {
  const [event, setEvent] = useState<RaceEventDto | null>(null);
  const [acting, setActing] = useState(false);

  const load = useCallback(async () => {
    try {
      invalidateEventCache(eventId);
      setEvent(await getEventById(eventId));
    } catch {
      setEvent(null);
    }
  }, [eventId]);

  useEffect(() => {
    void load();
    // Các nút giả lập (mở check-in, xuất phát, ghi kết quả) đổi trạng thái giải → làm mới ngay, và khi quay lại tab.
    const onFocus = () => void load();
    window.addEventListener("focus", onFocus);
    window.addEventListener(EVENT_STATUS_CHANGED, onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.removeEventListener(EVENT_STATUS_CHANGED, onFocus);
    };
  }, [load]);

  if (!event) return null;

  const sk = statusKey(event.status);
  const isOpen = sk === "registration-open";
  const canOpen = canOpenRegistration(event.status);
  if (!isOpen && !canOpen) return null;

  const run = async (open: boolean) => {
    if (acting) return;
    if (
      !window.confirm(
        open
          ? "Mở đăng ký ngay cho giải này?"
          : "Đóng đăng ký ngay? VĐV sẽ không đăng ký mới được nữa."
      )
    ) {
      return;
    }
    setActing(true);
    try {
      if (open) await openEventRegistration(eventId);
      else await closeEventRegistration(eventId);
      await load();
      toastSuccess(open ? "Đã mở đăng ký." : "Đã đóng đăng ký.");
    } catch (e) {
      toastError(e, open ? "Mở ĐK thất bại." : "Đóng ĐK thất bại.");
    } finally {
      setActing(false);
    }
  };

  return isOpen ? (
    <button
      type="button"
      disabled={acting}
      onClick={() => void run(false)}
      title="Đóng đăng ký thủ công ngay bây giờ"
      className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-2 text-xs font-bold text-muted-foreground hover:border-red-300 hover:text-red-600 disabled:opacity-50"
    >
      {acting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Lock className="h-3.5 w-3.5" />}
      Đóng ĐK ngay
    </button>
  ) : (
    <button
      type="button"
      disabled={acting}
      onClick={() => void run(true)}
      title="Mở đăng ký thủ công ngay bây giờ"
      className="inline-flex items-center gap-1.5 rounded-full border border-orange-300 px-3 py-2 text-xs font-bold text-orange-600 hover:bg-orange-50 disabled:opacity-50"
    >
      {acting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Unlock className="h-3.5 w-3.5" />}
      Mở ĐK ngay
    </button>
  );
}
