"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Shirt } from "lucide-react";
import { getPublicApparel } from "@/api/apparel";
import type { Apparel } from "@/dto/apparel.dto";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getApiErrorMessage } from "@/lib/error";
import { mediaDisplayUrl } from "@/lib/media-url";

function DesignPhoto({ url, side, name }: { url: string; side: string; name: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <figure className="overflow-hidden rounded-xl border">
      <div className="relative grid aspect-[4/3] place-items-center bg-muted/40">
        {failed ? <p className="text-sm text-muted-foreground">Không tải được ảnh.</p> : (
          <Image fill unoptimized src={mediaDisplayUrl(url)} alt={`${name} – ${side}`}
            className="object-contain" onError={() => setFailed(true)} />
        )}
      </div>
      <figcaption className="border-t py-2 text-center text-sm font-medium">{side}</figcaption>
    </figure>
  );
}

export default function EventApparel({ eventId }: { eventId: string }) {
  const [apparel, setApparel] = useState<Apparel>();
  const { shirt, bib } = apparel ?? {};
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    getPublicApparel(eventId, signal).then((data) => {
      if (!signal.aborted) setApparel(data);
    }).catch((err) => {
      if (!signal.aborted) setError(getApiErrorMessage(err, "Không thể tải thông tin áo và BIB."));
    });
    return () => controller.abort();
  }, [eventId, attempt]);

  return (
    <div className="space-y-4">
      <h2 className="flex items-center gap-2 text-xl font-bold">
        <Shirt className="size-5 text-orange-600" aria-hidden /> Áo và BIB
      </h2>
      {error ? (
        <div role="alert" className="space-y-2 text-sm">
          <p>{error}</p>
          <Button type="button" variant="outline" onClick={() => {
            setError("");
            setAttempt(attempt + 1);
          }}>Thử lại</Button>
        </div>
      ) : !apparel ? (
        <div role="status">
          <span className="sr-only">Đang tải thông tin áo và BIB…</span>
          <Skeleton className="h-48 w-full" />
        </div>
      ) : !shirt ? (
        <p className="text-sm text-muted-foreground">BTC chưa công bố thông tin áo cho giải này.</p>
      ) : (
        <>
          <div className="space-y-1 [overflow-wrap:anywhere]">
            <h3 className="font-semibold">Mẫu áo · {shirt.name}</h3>
            {shirt.description && (
              <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{shirt.description}</p>
            )}
          </div>
          {(shirt.imageUrl || shirt.backImageUrl) && (
            <div className="grid gap-3 sm:grid-cols-2">
              {shirt.imageUrl && <DesignPhoto url={shirt.imageUrl} side="Mặt trước" name={shirt.name} />}
              {shirt.backImageUrl && <DesignPhoto url={shirt.backImageUrl} side="Mặt sau" name={shirt.name} />}
            </div>
          )}
          <h3 className="font-semibold">Bảng size áo (cm)</h3>
          {shirt.availableSizes?.length ? (
            <div className="overflow-hidden rounded-xl border">
              <Table aria-label="Số đo áo theo size, đơn vị cm" className="text-center">
                <TableHeader className="bg-orange-50">
                  <TableRow>
                    {["Size", "Ngang ngực", "Dài áo", "Dài tay"].map((title) => (
                      <TableHead key={title} scope="col" className="text-center whitespace-normal font-semibold">
                        {title}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shirt.availableSizes.map((row) => (
                    <TableRow key={row.size} className="tabular-nums">
                      <th scope="row" className="p-2 font-semibold">{row.size}</th>
                      <TableCell>{row.chestWidth}</TableCell>
                      <TableCell>{row.shirtLength}</TableCell>
                      <TableCell>{row.sleeveLength}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : <p className="text-sm text-muted-foreground">BTC chưa cập nhật bảng size áo.</p>}
        </>
      )}
      {apparel && (
        <div className="space-y-3 border-t pt-4 [overflow-wrap:anywhere]">
          <h3 className="font-semibold">Mẫu BIB{bib && ` · ${bib.name}`}</h3>
          {!bib && <p className="text-sm text-muted-foreground">BTC chưa công bố mẫu BIB.</p>}
          {bib?.description && (
            <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{bib.description}</p>
          )}
          {bib?.imageUrl && (
            <div className="max-w-lg">
              <DesignPhoto url={bib.imageUrl} side="Thiết kế BIB" name={bib.name} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
