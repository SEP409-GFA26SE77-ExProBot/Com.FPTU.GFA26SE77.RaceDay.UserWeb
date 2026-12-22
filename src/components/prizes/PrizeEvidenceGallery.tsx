"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { PrizeEvidenceLinks } from "@/dto/prize.dto";
import { readPrizeEvidence, renewSignedImage } from "@/api/prize-evidence";
import { imageId, isPublicImage, signedImage, type RefreshEvidence } from "@/lib/prize-evidence";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

const groups = {
  paymentEvidenceLinks: "BTC chuyển khoản",
  receiptEvidenceLinks: "VĐV nhận tiền",
  disputeEvidenceLinks: "Khiếu nại",
};
type Group = keyof PrizeEvidenceLinks;
type Album = { label: string; group: Group; links: string[]; refresh: RefreshEvidence };

function Viewer({ label, group, links, refresh }: Album) {
  const [index, setIndex] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [images, setImages] = useState<Record<number, string | null | undefined>>({});
  const [zoom, setZoom] = useState(false);
  const failed = useRef<(position: number, source: string) => void>(() => {});
  const src = images[index];
  const alt = label + " · Ảnh " + (index + 1);

  useEffect(() => {
    const controller = new AbortController();
    const urls: string[] = [];
    let request: ReturnType<RefreshEvidence> | undefined;
    const renew: RefreshEvidence = (signal) => request ??= refresh(signal).finally(() => {
      request = undefined;
    });
    const timers: number[] = [];
    const retried = new Set<number>();
    const update = (position: number, value: string | null | undefined) => {
      if (!controller.signal.aborted) setImages((prev) => ({ ...prev, [position]: value }));
    };
    failed.current = async (position, source) => {
      if (controller.signal.aborted) return;
      if (!signedImage(source) || source !== links[position]) {
        update(position, null);
        return;
      }
      if (retried.has(position)) return;
      retried.add(position);
      update(position, undefined);
      const next = await renewSignedImage(source, group, renew, controller.signal).catch(() => null);
      update(position, next);
    };
    links.forEach(async (link, position) => {
      try {
        const signed = signedImage(link);
        if (signed) {
          const delay = signed.expires - Date.now() - 15_000;
          if (delay <= 0) return failed.current(position, link);
          timers.push(window.setTimeout(() => failed.current(position, link), Math.min(delay, 300_000)));
        }
        const image = await readPrizeEvidence(link, group, renew, controller.signal);
        if (controller.signal.aborted) return;
        const url = typeof image === "string" ? image : URL.createObjectURL(image);
        if (typeof image !== "string") urls.push(url);
        setImages((prev) => ({ ...prev, [position]: url }));
      } catch {
        if (!controller.signal.aborted) setImages((prev) => ({ ...prev, [position]: null }));
      }
    });
    return () => {
      controller.abort();
      timers.forEach((timer) => window.clearTimeout(timer));
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [group, links, refresh, attempt]);

  function select(next: number) {
    setZoom(false);
    setIndex((next + links.length) % links.length);
  }

  return (
    <DialogContent className="max-h-[95dvh] grid-cols-1 overflow-y-auto sm:max-w-2xl"
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") select(index + 1);
        if (e.key === "ArrowLeft") select(index - 1);
      }}>
      <DialogHeader>
        <DialogTitle className="pr-6">Minh chứng · {label}</DialogTitle>
        <DialogDescription>Ảnh {index + 1}/{links.length} · Chọn ảnh lớn để phóng to hoặc thu nhỏ.</DialogDescription>
        {links.some(isPublicImage) && <p className="text-xs">Ảnh công khai cũ có thể được xem bởi bất kỳ ai có đường dẫn.</p>}
        {links.some(signedImage) && <p className="text-xs">Người có đường dẫn ảnh riêng tư có thể xem ảnh trong thời hạn liên kết còn hiệu lực.</p>}
      </DialogHeader>
      <div className="grid min-h-40 place-items-center rounded-xl bg-muted">
        {src ? (
          <button type="button" className="max-h-[58dvh] w-full overflow-auto" aria-label={zoom ? "Thu nhỏ" : "Phóng to"}
            onClick={() => setZoom(!zoom)}>
            <Image key={src} unoptimized referrerPolicy="no-referrer" src={src} alt={alt} width={1200} height={1200}
              className={zoom ? "h-auto w-[200%] max-w-none cursor-zoom-out" : "max-h-[58dvh] w-full cursor-zoom-in object-contain"}
              onError={() => failed.current(index, src)} />
          </button>
        ) : src === null ? (
          <div role="alert" className="space-y-2 p-4 text-center">
            <p>Không thể xem ảnh. Vui lòng kiểm tra kết nối hoặc quyền truy cập.</p>
            <Button type="button" variant="outline" className="min-h-11" onClick={() => {
              setImages({});
              setAttempt(attempt + 1);
            }}>Thử lại</Button>
          </div>
        ) : <p role="status">Đang tải ảnh…</p>}
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {links.map((_, i) => (
          <button key={i} type="button" aria-label={"Ảnh " + (i + 1)} aria-pressed={i === index}
            className="size-14 overflow-hidden rounded-lg border aria-pressed:ring-2 aria-pressed:ring-orange-600"
            onClick={() => select(i)}>
            {images[i] ? <Image unoptimized referrerPolicy="no-referrer" width={56} height={56} className="size-full object-cover" src={images[i]} alt="" onError={() => failed.current(i, images[i]!)} /> : i + 1}
          </button>
        ))}
      </div>
    </DialogContent>
  );
}

function AlbumButton({ label, group, links, refresh }: Album) {
  const [album, setAlbum] = useState<Album | null>(null);
  return (
    <Dialog open={!!album} onOpenChange={(open) => setAlbum(open ? { label, group, links, refresh } : null)}>
      <DialogTrigger asChild>
        <Button type="button" variant="link" className="min-h-11 whitespace-normal px-0 text-xs text-orange-800 underline"
          aria-label={`Xem minh chứng ${label} (${links.length})`}>
          {label} ({links.length})
        </Button>
      </DialogTrigger>
      {album && <Viewer {...album} />}
    </Dialog>
  );
}

export function PrizeEvidenceGallery({ prize, refresh, disputeLabel }: {
  disputeLabel?: string;
  prize: PrizeEvidenceLinks & { status: string };
  refresh: RefreshEvidence;
}) {
  return (
    <div className="flex flex-wrap gap-x-2">
      {(Object.keys(groups) as Group[]).map((group) => {
        const label = group === "disputeEvidenceLinks" && disputeLabel ? disputeLabel : groups[group];
        const links = (prize[group] ?? []).filter((link) => isPublicImage(link) || signedImage(link) || imageId(link));
        if (!links.length && prize[group]?.length) {
          return <p key={group} className="text-xs">{label} · Không thể xác minh đường dẫn ảnh.</p>;
        }
        if (!links.length) return group === "paymentEvidenceLinks" && prize.status === "paid"
          ? <p key={group} className="text-xs">Chưa có ảnh minh chứng chuyển khoản</p> : null;
        return (
          <AlbumButton key={group} label={label} group={group} links={links} refresh={refresh} />
        );
      })}
    </div>
  );
}
