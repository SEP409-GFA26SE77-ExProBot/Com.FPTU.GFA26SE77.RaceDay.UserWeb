"use client";

import { useEffect, useState } from "react";
import { IdCard, ZoomIn, ZoomOut } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type Props = {
  /** Chữ trên nút, ví dụ «Xem ảnh CCCD». */
  label: string;
  title: string;
  description?: string;
  /** Tải ảnh qua API đã kiểm quyền; lỗi thì ném Error có câu báo cho người xem. */
  load: (signal: AbortSignal) => Promise<Blob>;
  className?: string;
};

/** Mở ảnh giấy tờ trong hộp thoại. Ảnh chỉ nằm trong bộ nhớ và bị bỏ khi đóng, không có URL công khai. */
export default function IdentityPhotoButton({ label, title, description, load, className }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className={cn(
            "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold hover:bg-muted outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50 disabled:opacity-50",
            className
          )}
        >
          <IdCard className="size-4" aria-hidden /> {label}
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className={description ? undefined : "sr-only"}>
            {description ?? "Ảnh giấy tờ tùy thân"}
          </DialogDescription>
        </DialogHeader>
        {open ? <LoadedPhoto load={load} alt={title} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function LoadedPhoto({ load, alt }: { load: Props["load"]; alt: string }) {
  const [image, setImage] = useState("");
  const [error, setError] = useState("");
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl = "";
    load(controller.signal)
      .then((blob) => {
        if (controller.signal.aborted) return;
        if (!blob.size || !["image/jpeg", "image/png"].includes(blob.type)) throw new Error();
        objectUrl = URL.createObjectURL(blob);
        setImage(objectUrl);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError((err instanceof Error && err.message) || "Không tải được ảnh. Hãy đóng rồi thử lại.");
      });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
    // Mỗi lần mở hộp thoại chỉ tải một lần: mỗi lượt xem của nhân sự đều được ghi nhật ký.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (error) return <p role="alert" className="text-sm text-red-700">{error}</p>;
  if (!image) return <p role="status" className="py-16 text-center text-sm text-muted-foreground">Đang tải ảnh…</p>;
  return (
    <>
      <div className="max-h-[68dvh] overflow-auto rounded-lg bg-muted">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={image}
          alt={alt}
          draggable={false}
          className={zoomed ? "w-[220%] max-w-none" : "mx-auto max-h-[68dvh] max-w-full object-contain"}
        />
      </div>
      <button
        type="button"
        onClick={() => setZoomed((value) => !value)}
        className="inline-flex min-h-11 items-center justify-center gap-2 justify-self-start rounded-xl border border-border px-4 text-sm font-semibold hover:bg-muted outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50"
      >
        {zoomed ? <ZoomOut className="size-4" aria-hidden /> : <ZoomIn className="size-4" aria-hidden />}
        {zoomed ? "Thu nhỏ" : "Phóng to"}
      </button>
    </>
  );
}
