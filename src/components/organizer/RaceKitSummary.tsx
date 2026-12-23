"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ImageOff, Shirt } from "lucide-react";
import { getRaceKit } from "@/api/race-kit";
import type { RaceKit } from "@/dto/race-kit.dto";
import { getApiErrorMessage } from "@/lib/error";
import { mediaDisplayUrl } from "@/lib/media-url";

const detailLink = "inline-flex min-h-11 items-center text-sm font-semibold text-orange-700 hover:underline focus-visible:outline-2 focus-visible:outline-orange-600";

/** Mục race-kit trên trang tổng quan giải: ảnh áo (2 mặt), ảnh bảng size, ảnh BIB. */
export default function RaceKitSummary({ eventId }: { eventId: string }) {
  const [kit, setKit] = useState<RaceKit>();
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getRaceKit(eventId)
      .then((data) => { if (active) setKit(data); })
      .catch((err) => { if (active) setError(getApiErrorMessage(err, "Không tải được áo và BIB.")); });
    return () => { active = false; };
  }, [eventId]);

  const slots = [
    { title: "Hình ảnh áo", url: kit?.shirt?.imageUrl ?? null },
    { title: "Bảng size áo", url: kit?.shirt?.sizeChartImageUrl ?? null },
    { title: "Mẫu BIB", url: kit?.bib?.imageUrl ?? null },
  ];

  return (
    <section aria-labelledby="race-kit-summary" className="min-w-0 rounded-2xl border border-border bg-card p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="race-kit-summary" className="flex items-center gap-2 text-base font-bold">
          <Shirt className="h-5 w-5 text-orange-600" aria-hidden /> Áo và BIB
        </h2>
        <Link href={`/organizer/events/${eventId}/profile/race-kit`} className={detailLink}>Cập nhật ảnh →</Link>
      </div>
      {error ? <p role="alert" className="mt-2 text-sm text-destructive">{error}</p> : (
        <ul className="mt-3 grid gap-3 sm:grid-cols-3">
          {slots.map((slot) => (
            <li key={slot.title} className="min-w-0 overflow-hidden rounded-xl border bg-muted/40">
              <div className="relative grid aspect-[4/3] place-items-center">
                {!kit ? <span className="h-full w-full animate-pulse bg-muted" /> : slot.url
                  ? <Image unoptimized fill sizes="(min-width: 640px) 300px, 100vw" className="object-contain p-2"
                      src={mediaDisplayUrl(slot.url)} alt={slot.title} />
                  : <span className="flex flex-col items-center gap-1 text-xs text-muted-foreground">
                      <ImageOff className="h-5 w-5" aria-hidden /> Chưa có ảnh
                    </span>}
              </div>
              <p className="border-t bg-card py-2 text-center text-sm font-medium">{slot.title}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
