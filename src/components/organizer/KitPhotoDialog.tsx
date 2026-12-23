"use client";

import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { getApiErrorMessage } from "@/lib/error";

export default function KitPhotoDialog({ runner, onClose, onConfirm }: {
  runner: { fullName: string; bibNumber?: string | null };
  onClose: () => void;
  onConfirm: (photo: Blob) => Promise<void>;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const captureBusy = useRef(false);
  const active = useRef(false);

  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  useEffect(() => {
    if (photo) return;
    const target = video.current;
    let cancelled = false;
    let stream: MediaStream | undefined;
    if (target) {
      void (async () => {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
          if (cancelled) {
            stream.getTracks().forEach((track) => track.stop());
          } else {
            target.srcObject = stream;
          }
        } catch {
          if (!cancelled) setError("Không mở được camera. Cấp quyền camera hoặc dùng StaffMobile để phát kit.");
        }
      })();
    }
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((track) => track.stop());
      if (target) target.srcObject = null;
    };
  }, [photo, attempt]);

  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);

  function capture() {
    const source = video.current;
    if (!source?.videoWidth || !source.videoHeight || captureBusy.current) return;
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1280 / Math.max(source.videoWidth, source.videoHeight));
    canvas.width = Math.round(source.videoWidth * scale);
    canvas.height = Math.round(source.videoHeight * scale);
    const context = canvas.getContext("2d");
    if (!context) { setError("Không tạo được ảnh. Hãy thử lại."); return; }
    captureBusy.current = true;
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      captureBusy.current = false;
      if (!active.current) return;
      if (!blob || blob.size > 2 * 1024 * 1024) {
        setError("Ảnh phải có dung lượng tối đa 2 MB. Hãy chụp lại.");
        return;
      }
      setError("");
      setPhoto({ blob, url: URL.createObjectURL(blob) });
    }, "image/jpeg", 0.8);
  }

  async function submit() {
    if (!photo || sending) return;
    setSending(true);
    setError("");
    try {
      await onConfirm(photo.blob);
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, "Chưa xác nhận được nhận kit. Hãy gửi lại ảnh."));
    } finally {
      setSending(false);
    }
  }

  function retryCamera() {
    setPhoto(null);
    setError("");
    setCameraReady(false);
    setAttempt((value) => value + 1);
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !sending) onClose(); }}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Xác nhận phát kit</DialogTitle>
          <DialogDescription>BIB {runner.bibNumber || "—"} · {runner.fullName}</DialogDescription>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">Chụp kit và BIB. Tránh chụp CCCD hoặc mã QR của vé.</p>
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo.url} alt="Ảnh vừa chụp" className="mx-auto max-h-64 max-w-full rounded-md object-contain" />
        ) : (
          <video ref={video} autoPlay muted playsInline aria-label="Camera chụp ảnh nhận kit"
            onLoadedData={() => setCameraReady(true)} className="aspect-video w-full rounded-md bg-black object-contain" />
        )}
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={sending}>Hủy</Button>
          {photo ? <Button type="button" variant="outline" onClick={retryCamera} disabled={sending}>Chụp lại</Button>
            : cameraReady ? <Button type="button" variant="outline" onClick={capture}>Chụp ảnh</Button>
            : <Button type="button" variant="outline" onClick={retryCamera}>Mở lại camera</Button>}
          <Button type="button" disabled={!photo || sending} onClick={() => void submit()}>
            {sending ? "Đang gửi…" : "Xác nhận phát kit"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
