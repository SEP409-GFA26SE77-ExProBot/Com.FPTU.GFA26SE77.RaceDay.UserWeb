"use client";

import { useCallback, useEffect, useState } from "react";
import api from "@/config/axios";

/**
 * Khoá thay đổi nhân sự của giải (BE GET /organizer/{eventId}/staff/lock).
 * Giải đã bắt đầu (từ giờ xuất phát sớm nhất, giờ Việt Nam) hoặc đã Completed thì không thêm,
 * đổi vị trí hay gỡ nhân sự / nhiếp ảnh gia được nữa; BE trả 400 code STAFF_EVENT_STARTED.
 */
export interface EventStaffLockDto {
  locked: boolean;
  startsAtUtc: string;
  reason?: string | null;
}

export const STAFF_EVENT_STARTED = "STAFF_EVENT_STARTED";

export async function getEventStaffLock(eventId: string): Promise<EventStaffLockDto> {
  return api.get(`api/v1/event/organizer/${eventId}/staff/lock`);
}

/** Trạng thái khoá; tự kiểm tra lại mỗi phút để khoá đúng lúc giải bắt đầu khi trang đang mở. */
export function useEventStaffLock(eventId: string) {
  const [lock, setLock] = useState<EventStaffLockDto | null>(null);

  const refresh = useCallback(async () => {
    try {
      setLock(await getEventStaffLock(eventId));
    } catch {
      // Không chặn trang khi không đọc được; BE vẫn từ chối thao tác nếu giải đã bắt đầu.
    }
  }, [eventId]);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 60_000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  return {
    locked: lock?.locked ?? false,
    startsAtUtc: lock?.startsAtUtc ?? null,
    reason: lock?.reason ?? null,
    refresh,
  };
}
