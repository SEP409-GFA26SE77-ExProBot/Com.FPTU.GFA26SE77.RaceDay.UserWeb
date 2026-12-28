"use client";

import { useEffect, useState } from "react";
import { getPublicRaceKit } from "@/api/race-kit";
import { DEFAULT_SHIRT_SIZES } from "@/lib/shirt-size-options";

/**
 * Size áo VĐV được chọn ở giải này. `undefined` khi đang tải; giải chưa cấu hình
 * hoặc tải lỗi thì dùng bộ size mặc định (API vẫn kiểm tra lại khi gửi đơn).
 */
export function useShirtSizes(eventId: string | undefined): string[] | undefined {
  const [loaded, setLoaded] = useState<{ eventId: string; sizes: string[] }>();

  useEffect(() => {
    if (!eventId) return;
    const controller = new AbortController();
    const { signal } = controller;
    const done = (sizes?: string[] | null) => {
      if (!signal.aborted) setLoaded({ eventId, sizes: sizes?.length ? sizes : DEFAULT_SHIRT_SIZES });
    };
    getPublicRaceKit(eventId, signal).then((kit) => done(kit.shirtSizes)).catch(() => done());
    return () => controller.abort();
  }, [eventId]);

  return loaded && loaded.eventId === eventId ? loaded.sizes : undefined;
}
