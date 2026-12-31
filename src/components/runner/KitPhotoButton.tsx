"use client";

import { useEffect, useState } from "react";
import { Image as ImageIcon } from "lucide-react";
import api from "@/config/axios";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export default function KitPhotoButton({ registrationId, resolution = false }: { registrationId: string; resolution?: boolean }) {
  const label = resolution ? "Ảnh xác nhận trao bổ sung kit" : "Ảnh xác nhận nhận kit";
  const [open, setOpen] = useState(false);
  const [image, setImage] = useState("");
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    let objectUrl = "";
    void api.get<Blob, Blob>(`api/v1/event/registrations/${encodeURIComponent(registrationId)}/${resolution ? "kit-support" : "kit"}/photo`, {
      responseType: "blob",
      signal: controller.signal,
    }).then((blob) => {
      if (controller.signal.aborted) return;
      if (!["image/jpeg", "image/png"].includes(blob.type) || !blob.size) throw new Error("Invalid kit photo");
      objectUrl = URL.createObjectURL(blob);
      setImage(objectUrl);
    }).catch(() => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [open, registrationId, resolution]);

  return (
    <Dialog open={open} onOpenChange={(value) => { setOpen(value); setImage(""); setError(false); }}>
      <DialogTrigger asChild>
        <button type="button" className="inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-sm font-semibold">
          <ImageIcon className="size-4" aria-hidden /> {resolution ? "Xem ảnh trao bổ sung" : "Xem ảnh nhận kit"}
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader><DialogTitle>{label}</DialogTitle></DialogHeader>
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt={label} className="mx-auto max-h-[72dvh] max-w-full object-contain" />
        ) : error ? (
          <p role="alert" className="text-sm">Không tải được ảnh. Hãy đóng rồi thử lại.</p>
        ) : <p role="status" className="text-sm">Đang tải ảnh…</p>}
      </DialogContent>
    </Dialog>
  );
}
