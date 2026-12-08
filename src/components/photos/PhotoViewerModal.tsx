"use client";

import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Flag,
  ImagePlus,
  Link2,
  Loader2,
  X,
} from "lucide-react";
import { downloadPhotoById, fetchPhotoBlob } from "@/lib/download-photo";
import { mediaDisplayUrl } from "@/lib/media-url";
import type { PhotoListItemDto } from "@/dto/photo.dto";
import { getApiErrorMessage } from "@/lib/error";
import { toastError, toastSuccess } from "@/lib/toast";
import ZoomablePhoto from "@/components/photos/ZoomablePhoto";

export type PhotoViewerModalProps = {
  open: boolean;
  photo: PhotoListItemDto | null;
  bibHint?: string;
  eventName?: string;
  allowAuthActions?: boolean;
  reportRequiresLogin?: boolean;
  onClose: () => void;
  onReport?: () => void;
};

const PUBLIC_SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || ""
).replace(/\/$/, "");

function isPrivateHostname(hostname: string): boolean {
  const h = hostname.trim().toLowerCase();
  if (
    !h ||
    h === "localhost" ||
    h === "127.0.0.1" ||
    h === "0.0.0.0" ||
    h === "::1" ||
    h === "[::1]" ||
    h.endsWith(".local")
  ) {
    return true;
  }
  if (/^10\./.test(h) || /^192\.168\./.test(h)) return true;
  const m172 = h.match(/^172\.(\d{1,3})\./);
  if (m172) {
    const second = Number.parseInt(m172[1], 10);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

function isPublicHttpUrl(rawUrl: string): boolean {
  if (!rawUrl) return false;
  try {
    const u = new URL(rawUrl);
    return (
      (u.protocol === "https:" || u.protocol === "http:") &&
      !isPrivateHostname(u.hostname)
    );
  } catch {
    return false;
  }
}

function resolveShareTarget(photoId: string, mediaUrl: string): {
  pageUrl: string;
  socialUrl: string;
  isLocalSite: boolean;
} {
  if (typeof window === "undefined") {
    return {
      pageUrl: "",
      socialUrl: isPublicHttpUrl(mediaUrl) ? mediaUrl : "",
      isLocalSite: true,
    };
  }

  const current = new URL(window.location.href);
  if (photoId) current.searchParams.set("photoId", photoId);
  const pageUrl = current.toString();

  if (isPublicHttpUrl(PUBLIC_SITE_URL)) {
    const publicBase = new URL(PUBLIC_SITE_URL);
    return {
      pageUrl,
      socialUrl: `${publicBase.origin}${current.pathname}${current.search}`,
      isLocalSite: false,
    };
  }

  if (!isPrivateHostname(current.hostname)) {
    return {
      pageUrl,
      socialUrl: pageUrl,
      isLocalSite: false,
    };
  }

  return {
    pageUrl,
    socialUrl: isPublicHttpUrl(mediaUrl) ? mediaUrl : "",
    isLocalSite: true,
  };
}

async function blobToPngBlob(blob: Blob): Promise<Blob> {
  if (blob.type === "image/png") return blob;
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Không giải mã được ảnh."));
      el.src = objectUrl;
    });
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Trình duyệt không hỗ trợ xử lý ảnh.");
    ctx.drawImage(img, 0, 0);
    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((out) => resolve(out), "image/png")
    );
    if (!pngBlob) throw new Error("Không chuyển được ảnh sang định dạng dán.");
    return pngBlob;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export default function PhotoViewerModal({
  open,
  photo,
  bibHint,
  eventName,
  allowAuthActions = true,
  reportRequiresLogin = false,
  onClose,
  onReport,
}: PhotoViewerModalProps) {
  if (!open || !photo) return null;
  return (
    <PhotoViewerModalInner
      key={photo.id}
      photo={photo}
      bibHint={bibHint}
      eventName={eventName}
      allowAuthActions={allowAuthActions}
      reportRequiresLogin={reportRequiresLogin}
      onClose={onClose}
      onReport={onReport}
    />
  );
}

function PhotoViewerModalInner({
  photo,
  bibHint,
  eventName,
  allowAuthActions,
  reportRequiresLogin,
  onClose,
  onReport,
}: {
  photo: PhotoListItemDto;
  bibHint?: string;
  eventName?: string;
  allowAuthActions: boolean;
  reportRequiresLogin: boolean;
  onClose: () => void;
  onReport?: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [copiedImage, setCopiedImage] = useState(false);
  const [copyingImage, setCopyingImage] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const src = mediaDisplayUrl(photo.url || "");
  const tags = photo.tags ?? [];
  const bibs =
    tags.map((t) => t.bib).filter(Boolean).join(", ") || bibHint || "—";

  const { pageUrl, socialUrl, isLocalSite } = resolveShareTarget(photo.id, src);
  const shareText = `Ảnh của tôi tại ${eventName?.trim() || "RaceDay"} — BIB ${bibs}`;

  const openShare = (kind: "facebook" | "x") => {
    const targetUrl = socialUrl || (isLocalSite ? "" : pageUrl);
    if (navigator.clipboard?.writeText) {
      const clipPayload = targetUrl ? `${shareText}\n${targetUrl}` : shareText;
      void navigator.clipboard.writeText(clipPayload).catch(() => undefined);
    }

    if (kind === "facebook") {
      if (!targetUrl) {
        toastError(
          "Đang chạy local nên Facebook không đọc được URL nội bộ — bấm 'Copy ảnh' rồi Ctrl+V thẳng vào bài viết."
        );
        window.open(
          "https://www.facebook.com/",
          "_blank",
          "noopener,noreferrer,width=720,height=640"
        );
        return;
      }
      const u = encodeURIComponent(targetUrl);
      const quote = encodeURIComponent(shareText);
      window.open(
        `https://www.facebook.com/sharer/sharer.php?u=${u}&quote=${quote}`,
        "_blank",
        "noopener,noreferrer,width=640,height=560"
      );
      toastSuccess(
        isLocalSite
          ? "Đã mở Facebook với link ảnh CDN & copy chú thích. Muốn đính kèm ảnh gốc trực tiếp, bấm 'Copy ảnh' rồi Ctrl+V vào bài viết."
          : "Đã mở Facebook & copy sẵn chú thích."
      );
      return;
    }

    const url = encodeURIComponent(targetUrl || pageUrl || src);
    const text = encodeURIComponent(shareText);
    window.open(
      `https://twitter.com/intent/tweet?url=${url}&text=${text}`,
      "_blank",
      "noopener,noreferrer,width=640,height=560"
    );
  };

  const copyLink = async () => {
    const value = socialUrl || pageUrl || src || photo.url;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toastSuccess("Đã copy link ảnh.");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const copyImageToClipboard = async () => {
    if (
      typeof navigator === "undefined" ||
      !navigator.clipboard?.write ||
      typeof ClipboardItem === "undefined"
    ) {
      toastError("Trình duyệt chưa hỗ trợ copy ảnh trực tiếp — hãy dùng nút Tải ảnh.");
      return;
    }
    setCopyingImage(true);
    try {
      const pngPromise = (async () => {
        let rawBlob: Blob;
        if (allowAuthActions) {
          rawBlob = await fetchPhotoBlob(photo.id);
        } else if (src) {
          const res = await fetch(src);
          if (!res.ok) throw new Error("Không tải được dữ liệu ảnh.");
          rawBlob = await res.blob();
        } else {
          throw new Error("Không có URL ảnh hợp lệ.");
        }
        return blobToPngBlob(rawBlob);
      })();

      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": pngPromise }),
      ]);
      setCopiedImage(true);
      toastSuccess(
        "Đã copy ảnh! Mở Facebook → Tạo bài viết → nhấn Ctrl+V để dán thẳng ảnh."
      );
      window.setTimeout(() => setCopiedImage(false), 2500);
    } catch (e) {
      toastError(
        getApiErrorMessage(
          e,
          "Không copy được ảnh vào clipboard — hãy bấm Tải ảnh để đăng lên Facebook."
        )
      );
    } finally {
      setCopyingImage(false);
    }
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      if (allowAuthActions) {
        await downloadPhotoById(photo.id, `raceday-bib-${bibs || "photo"}.jpg`);
      } else if (src) {
        window.open(src, "_blank", "noopener,noreferrer");
      }
      toastSuccess("Đã tải ảnh.");
    } catch (e) {
      toastError(getApiErrorMessage(e, "Tải ảnh thất bại."));
    } finally {
      setDownloading(false);
    }
  };

  const created =
    photo.createdAtUtc &&
    new Date(photo.createdAtUtc).toLocaleString("vi-VN", {
      dateStyle: "medium",
      timeStyle: "short",
    });

  return (
    <div
      className="fixed inset-0 z-[80] flex items-stretch justify-center bg-black/40 p-0 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Chi tiết ảnh"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-6xl flex-col overflow-hidden border border-border/60 bg-card text-foreground shadow-2xl sm:h-[min(92vh,880px)] sm:rounded-2xl lg:flex-row"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Ảnh — zoom + kéo, full rõ không crop */}
        <div className="relative flex min-h-[45vh] flex-1 items-center justify-center bg-zinc-950 lg:min-h-0">
          <button
            type="button"
            onClick={onClose}
            className="absolute right-3 top-3 z-20 inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-zinc-950/80 text-white shadow-sm hover:bg-zinc-900 lg:hidden"
            aria-label="Đóng"
          >
            <X className="h-5 w-5" />
          </button>
          {src ? (
            <ZoomablePhoto
              key={photo.id}
              src={src}
              alt={`Ảnh BIB ${bibs}`}
              className="h-[min(52vh,520px)] lg:h-full"
            />
          ) : (
            <p className="text-sm text-zinc-400">Không tải được ảnh</p>
          )}
        </div>

        {/* Info + share */}
        <aside className="flex w-full shrink-0 flex-col border-t border-border bg-background lg:w-[340px] lg:border-l lg:border-t-0">
          <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-orange-500">
                Chi tiết ảnh
              </p>
              <h2 className="truncate text-lg font-extrabold tracking-tight text-foreground">
                BIB {bibs}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-muted/40 text-foreground hover:bg-muted lg:inline-flex"
              aria-label="Đóng"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 text-sm">
            <dl className="space-y-3">
              {eventName ? (
                <div>
                  <dt className="text-xs text-muted-foreground">Giải</dt>
                  <dd className="font-semibold text-foreground">{eventName}</dd>
                </div>
              ) : null}
              <div>
                <dt className="text-xs text-muted-foreground">BIB gắn OCR</dt>
                <dd className="font-semibold tabular-nums text-foreground">
                  {bibs}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Trạng thái</dt>
                <dd className="capitalize text-foreground">
                  {photo.status || "—"}
                </dd>
              </div>
              {created ? (
                <div>
                  <dt className="text-xs text-muted-foreground">
                    Thời gian upload
                  </dt>
                  <dd className="text-foreground">{created}</dd>
                </div>
              ) : null}
            </dl>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Chia sẻ
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => openShare("facebook")}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1877F2] px-3 py-2.5 text-xs font-bold text-white hover:brightness-110"
                >
                  Facebook
                </button>
                <button
                  type="button"
                  onClick={() => openShare("x")}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-900 px-3 py-2.5 text-xs font-bold text-white hover:bg-zinc-800"
                >
                  X
                </button>
                <button
                  type="button"
                  disabled={copyingImage}
                  onClick={() => void copyImageToClipboard()}
                  className="col-span-2 inline-flex items-center justify-center gap-2 rounded-xl border border-orange-300 bg-orange-50 px-3 py-2.5 text-xs font-bold text-orange-800 hover:bg-orange-100 disabled:opacity-60"
                >
                  {copyingImage ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : copiedImage ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <ImagePlus className="h-3.5 w-3.5" />
                  )}
                  {copyingImage
                    ? "Đang chuẩn bị ảnh…"
                    : copiedImage
                      ? "Đã copy ảnh (Ctrl+V vào FB)"
                      : "Copy ảnh (dán vào Facebook)"}
                </button>
                <button
                  type="button"
                  onClick={() => void copyLink()}
                  className="col-span-2 inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-white px-3 py-2.5 text-xs font-bold text-foreground hover:border-orange-400 hover:text-orange-700"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copied ? "Đã copy link" : "Copy link ảnh"}
                  <Link2 className="h-3.5 w-3.5 opacity-50" />
                </button>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                {isLocalSite
                  ? "Đang chạy localhost nên Facebook không đọc được link nội bộ; nút Facebook dùng link ảnh CDN công khai. Muốn đăng thẳng ảnh gốc, bấm Copy ảnh rồi Ctrl+V vào khung Tạo bài viết."
                  : "Bấm Copy ảnh rồi Ctrl+V vào khung Tạo bài viết Facebook nếu muốn đăng ảnh gốc trực tiếp."}
              </p>
            </div>
          </div>

          <div className="space-y-2 border-t border-border p-4">
            <button
              type="button"
              disabled={downloading}
              onClick={() => void handleDownload()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-white px-3 py-2.5 text-xs font-bold text-foreground hover:border-orange-400 hover:text-orange-700 disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5" />
              {downloading ? "Đang tải…" : "Tải ảnh"}
            </button>
            {onReport ? (
              <button
                type="button"
                onClick={onReport}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-orange-300 bg-orange-50 px-3 py-2.5 text-xs font-bold text-orange-800 hover:bg-orange-100"
              >
                <Flag className="h-3.5 w-3.5" />
                {reportRequiresLogin
                  ? "Đăng nhập để khiếu nại / gỡ ảnh"
                  : "Báo ảnh sai / không phải tôi"}
              </button>
            ) : null}
          </div>
        </aside>
      </div>
    </div>
  );
}
