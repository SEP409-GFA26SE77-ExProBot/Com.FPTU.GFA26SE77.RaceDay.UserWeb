"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Shirt } from "lucide-react";
import { getPublicRaceKit } from "@/api/race-kit";
import type { RaceKit } from "@/dto/race-kit.dto";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getApiErrorMessage } from "@/lib/error";
import { mediaDisplayUrl } from "@/lib/media-url";

function DesignPhoto({ url, side, name, wide }: { url: string; side: string; name: string; wide?: boolean }) {
  const [failed, setFailed] = useState(false);
  return (
    <figure className="min-w-0 overflow-hidden rounded-xl border bg-muted/40">
      <div className={`relative grid place-items-center ${wide ? "aspect-[16/10]" : "aspect-square sm:aspect-[4/3]"}`}>
        {failed ? <p className="px-2 text-center text-sm text-muted-foreground">Không tải được ảnh.</p> : (
          <Image fill unoptimized src={mediaDisplayUrl(url)} alt={`${name} – ${side}`}
            sizes="(min-width: 1024px) 400px, 50vw"
            className="object-contain p-2" onError={() => setFailed(true)} />
        )}
      </div>
      <figcaption className="border-t bg-card py-2 text-center text-sm font-medium">{side}</figcaption>
    </figure>
  );
}

function DesignTitle({ kind, name, description }: { kind: string; name: string; description: string | null }) {
  return (
    <div className="space-y-1 [overflow-wrap:anywhere]">
      <h3 className="font-semibold text-foreground">
        {kind} <span className="text-muted-foreground">·</span> {name}
      </h3>
      {description && (
        <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{description}</p>
      )}
    </div>
  );
}

export default function EventRaceKit({ eventId }: { eventId: string }) {
  const [raceKit, setRaceKit] = useState<RaceKit>();
  const { shirt, bib, shirtSizes } = raceKit ?? {};
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    getPublicRaceKit(eventId, signal).then((data) => {
      if (!signal.aborted) setRaceKit(data);
    }).catch((err) => {
      if (!signal.aborted) setError(getApiErrorMessage(err, "Không thể tải thông tin áo và BIB."));
    });
    return () => controller.abort();
  }, [eventId, attempt]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Shirt className="h-5 w-5 text-orange-500" aria-hidden />
        <h2 className="text-xl font-bold text-foreground">Áo và BIB</h2>
      </div>
      {error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/20 bg-red-500/5 p-3 text-sm text-red-700">
          <p>{error}</p>
          <Button type="button" variant="outline" className="h-11" onClick={() => {
            setError("");
            setAttempt(attempt + 1);
          }}>Thử lại</Button>
        </div>
      ) : !raceKit ? (
        <div role="status" className="space-y-3">
          <span className="sr-only">Đang tải thông tin áo và BIB…</span>
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="aspect-[16/10]" />
        </div>
      ) : !shirt && !bib && !shirtSizes?.length ? (
        <p className="rounded-xl border border-dashed bg-muted/30 p-4 text-sm text-muted-foreground">
          BTC chưa công bố mẫu áo, bảng size và mẫu BIB cho giải này.
        </p>
      ) : (
        <>
          {shirt ? (
            <div className="space-y-4">
              <DesignTitle kind="Mẫu áo" name={shirt.name} description={shirt.description} />
              {shirt.imageUrl && (
                <DesignPhoto url={shirt.imageUrl} side="Mặt trước và mặt sau" name={shirt.name} wide />
              )}
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-foreground">Bảng size áo</h3>
                {shirt.sizeChartImageUrl
                  ? <DesignPhoto url={shirt.sizeChartImageUrl} side="Bảng size áo" name={shirt.name} wide />
                  : <p className="text-sm text-muted-foreground">BTC chưa cập nhật bảng size áo.</p>}
              </div>
            </div>
          ) : <p className="text-sm text-muted-foreground">BTC chưa công bố mẫu áo cho giải này.</p>}
          {shirtSizes?.length ? (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-foreground">Các size có thể chọn</h3>
              <ul className="flex flex-wrap gap-2">
                {shirtSizes.map((size) => (
                  <li key={size} className="rounded-lg border bg-muted/40 px-3 py-1.5 text-sm font-medium [overflow-wrap:anywhere]">{size}</li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="space-y-3 border-t pt-4">
            {bib ? (
              <>
                <DesignTitle kind="Mẫu BIB" name={bib.name} description={bib.description} />
                {bib.imageUrl && (
                  <div className="max-w-md">
                    <DesignPhoto url={bib.imageUrl} side="Thiết kế BIB" name={bib.name} wide />
                  </div>
                )}
              </>
            ) : <p className="text-sm text-muted-foreground">BTC chưa công bố mẫu BIB.</p>}
          </div>
        </>
      )}
    </div>
  );
}
