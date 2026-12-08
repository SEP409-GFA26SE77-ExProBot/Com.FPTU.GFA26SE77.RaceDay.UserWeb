"use client";

import { useAuthStore } from "@/stores/auth-store";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Camera,
  Download,
  Eye,
  Flag,
  FolderArchive,
  Loader2,
  Search,
  Ticket,
} from "lucide-react";
import { getEvents, getMyRegistrations } from "@/api/events";
import {
  createPhotoDispute,
  getPhotoDetail,
  getPublicPhotoEventIds,
  listMyPhotoDisputes,
  searchPhotos,
} from "@/api/photos";
import type { RaceEventListItemDto, RegistrationDto } from "@/dto/event.dto";
import type { PhotoDisputeDto, PhotoListItemDto } from "@/dto/photo.dto";
import { downloadPhotoById, downloadPhotosAsZip } from "@/lib/download-photo";
import { isEventEnded, isEventStarted } from "@/lib/event-lifecycle";
import { getApiErrorMessage } from "@/lib/error";
import { mediaDisplayUrl } from "@/lib/media-url";
import { PAGE_SHELL } from "@/lib/page-shell";
import { toastError, toastSuccess } from "@/lib/toast";
import PageLoading from "@/components/ui/PageLoading";
import Pagination from "@/components/ui/Pagination";
import PhotoDisputeModal from "@/components/photos/PhotoDisputeModal";
import PhotoViewerModal from "@/components/photos/PhotoViewerModal";

const PAGE_SIZE = 10;

/** Giải đã diễn ra/đang diễn ra HOẶC thực sự đã có ảnh publish, bỏ giải đã huỷ. */
function eventHasPhotos(
  ev: RaceEventListItemDto,
  photoEventIds: Set<string>
): boolean {
  const st = (ev.status || "").toLowerCase();
  if (st.includes("cancel")) return false;
  if (photoEventIds.has(ev.id)) return true;
  return isEventStarted(ev) || isEventEnded(ev);
}

type BibOption = {
  key: string;
  eventId: string;
  eventName: string;
  bibNumber: string;
};

function PhotosInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const bibFromUrl = (searchParams.get("bib") || "").trim();
  const eventFromUrl = (searchParams.get("eventId") || "").trim();
  const photoIdFromUrl = (searchParams.get("photoId") || "").trim();
  const pageFromUrl = Math.max(
    1,
    Number.parseInt(searchParams.get("page") || "1", 10) || 1
  );

  const loggedIn = useAuthStore((s) => Boolean(s.user));
  const [regs, setRegs] = useState<RegistrationDto[]>([]);
  const [allEvents, setAllEvents] = useState<RaceEventListItemDto[]>([]);
  const [photoEventIds, setPhotoEventIds] = useState<string[]>([]);
  const [loadingRegs, setLoadingRegs] = useState(true);

  const [eventId, setEventId] = useState(eventFromUrl);
  const [bib, setBib] = useState(bibFromUrl);
  const [page, setPage] = useState(pageFromUrl);
  const [photos, setPhotos] = useState<PhotoListItemDto[]>([]);
  const [total, setTotal] = useState(0);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [zipBusy, setZipBusy] = useState(false);
  const [zipProgress, setZipProgress] = useState<{ done: number; total: number } | null>(null);
  const [disputePhoto, setDisputePhoto] = useState<PhotoListItemDto | null>(
    null
  );
  const [viewPhoto, setViewPhoto] = useState<PhotoListItemDto | null>(null);
  const [reporting, setReporting] = useState(false);
  const [myDisputes, setMyDisputes] = useState<PhotoDisputeDto[]>([]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const bibOptions = useMemo((): BibOption[] => {
    const map = new Map<string, BibOption>();
    for (const r of regs) {
      const b = (r.bibNumber || "").trim();
      if (!b || !r.eventId) continue;
      const key = `${r.eventId}:${b.toUpperCase()}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          eventId: r.eventId,
          eventName: r.eventName || "Giải",
          bibNumber: b,
        });
      }
    }
    return Array.from(map.values());
  }, [regs]);

  const myEventOptions = useMemo(() => {
    const map = new Map<string, { eventId: string; eventName: string }>();
    for (const o of bibOptions) {
      if (!map.has(o.eventId)) {
        map.set(o.eventId, { eventId: o.eventId, eventName: o.eventName });
      }
    }
    return Array.from(map.values());
  }, [bibOptions]);

  const photoEventIdSet = useMemo(
    () => new Set(photoEventIds),
    [photoEventIds]
  );

  const otherEventOptions = useMemo(() => {
    const mySet = new Set(myEventOptions.map((o) => o.eventId));
    return allEvents
      .filter(
        (ev) => ev?.id && !mySet.has(ev.id) && eventHasPhotos(ev, photoEventIdSet)
      )
      .sort((a, b) => {
        const aHas = photoEventIdSet.has(a.id) ? 1 : 0;
        const bHas = photoEventIdSet.has(b.id) ? 1 : 0;
        if (aHas !== bHas) return bHas - aHas;
        return (b.date || "").localeCompare(a.date || "");
      })
      .map((ev) => ({ eventId: ev.id, eventName: ev.name || "Giải chạy" }));
  }, [allEvents, myEventOptions, photoEventIdSet]);

  const selectedEventName = useMemo(() => {
    const hit =
      myEventOptions.find((o) => o.eventId === eventId) ??
      otherEventOptions.find((o) => o.eventId === eventId);
    return hit?.eventName || "";
  }, [myEventOptions, otherEventOptions, eventId]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getEvents().catch(() => [] as RaceEventListItemDto[]),
      getPublicPhotoEventIds().catch(() => [] as string[]),
      loggedIn ? getMyRegistrations() : Promise.resolve([] as RegistrationDto[]),
      loggedIn
        ? listMyPhotoDisputes().catch(() => [] as PhotoDisputeDto[])
        : Promise.resolve([] as PhotoDisputeDto[]),
    ])
      .then(([events, eventIdsWithPhotos, list, disputes]) => {
        if (cancelled) return;
        const withBib = (Array.isArray(list) ? list : []).filter((r) =>
          Boolean(r.bibNumber)
        );
        setAllEvents(Array.isArray(events) ? events : []);
        setPhotoEventIds(
          Array.isArray(eventIdsWithPhotos) ? eventIdsWithPhotos : []
        );
        setRegs(withBib);
        setMyDisputes(Array.isArray(disputes) ? disputes : []);
        setError(null);
        // URL chỉ có bib → map event từ đăng ký
        if (bibFromUrl && !eventFromUrl) {
          const hit = withBib.find(
            (r) =>
              (r.bibNumber || "").trim().toUpperCase() ===
              bibFromUrl.toUpperCase()
          );
          if (hit?.eventId) {
            setEventId(hit.eventId);
            if (hit.bibNumber) setBib(hit.bibNumber);
          }
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setError(getApiErrorMessage(e, "Không tải được đăng ký."));
          setRegs([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingRegs(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loggedIn, bibFromUrl, eventFromUrl]);

  // Hỗ trợ deep-link ?photoId=... khi mở từ link chia sẻ (công khai, không cần đăng nhập)
  useEffect(() => {
    if (!photoIdFromUrl) return;
    let cancelled = false;
    getPhotoDetail(photoIdFromUrl)
      .then((detail) => {
        if (cancelled) return;
        setViewPhoto(detail);
        if (detail.eventId) setEventId((cur) => cur || detail.eventId);
        const firstBib = detail.tags?.[0]?.bib;
        if (firstBib) setBib((cur) => cur || firstBib);
      })
      .catch((e) => {
        if (!cancelled) {
          toastError(
            getApiErrorMessage(e, "Ảnh không tồn tại hoặc đã bị ẩn.")
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [photoIdFromUrl]);

  const runSearch = useCallback(
    async (
      nextEventId: string,
      nextBib: string,
      nextPage = 1,
      syncUrl = true
    ) => {
      const eId = nextEventId.trim();
      const b = nextBib.trim();
      if (!eId || !b) {
        setError("Chọn giải và nhập số BIB.");
        return;
      }
      let safePage = Math.max(1, nextPage);
      setSearching(true);
      setError(null);
      setSearched(true);
      try {
        let result = await searchPhotos({
          eventId: eId,
          bib: b,
          page: safePage,
          pageSize: PAGE_SIZE,
        });
        // Hết trang (sau dispute / URL page quá lớn) → về trang cuối còn ảnh.
        const pages = Math.max(1, Math.ceil(result.total / PAGE_SIZE));
        if (result.total > 0 && safePage > pages) {
          safePage = pages;
          result = await searchPhotos({
            eventId: eId,
            bib: b,
            page: safePage,
            pageSize: PAGE_SIZE,
          });
        }
        setPage(safePage);
        setPhotos(result.items);
        setTotal(result.total);
        setSelectedIds(new Set());
        if (syncUrl) {
          const qs = new URLSearchParams({
            eventId: eId,
            bib: b,
            page: String(safePage),
          });
          router.replace(`/photos?${qs.toString()}`, { scroll: false });
        }
      } catch (e) {
        setPhotos([]);
        setTotal(0);
        setError(getApiErrorMessage(e, "Không tìm được ảnh."));
      } finally {
        setSearching(false);
      }
    },
    [router]
  );

  // Auto-search một lần khi đã có eventId + bib
  useEffect(() => {
    if (loadingRegs || searched || searching) return;
    const eId = eventId.trim();
    const b = bib.trim();
    if (!eId || !b) return;
    const id = window.setTimeout(() => {
      void runSearch(eId, b, pageFromUrl);
    }, 0);
    return () => window.clearTimeout(id);
  }, [
    loadingRegs,
    eventId,
    bib,
    pageFromUrl,
    searched,
    searching,
    runSearch,
  ]);

  const pickBib = (opt: BibOption) => {
    setEventId(opt.eventId);
    setBib(opt.bibNumber);
    void runSearch(opt.eventId, opt.bibNumber, 1);
  };

  const goToPage = (next: number) => {
    if (next < 1 || next === page || searching) return;
    void runSearch(eventId, bib, next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDownload = async (photo: PhotoListItemDto) => {
    try {
      const bibPart =
        photo.tags?.map((t) => t.bib).filter(Boolean).join("-") ||
        bib ||
        "photo";
      await downloadPhotoById(photo.id, `raceday-bib-${bibPart}.jpg`);
      toastSuccess("Đã tải ảnh.");
    } catch (e) {
      toastError(getApiErrorMessage(e, "Tải ảnh thất bại."));
    }
  };

  const toggleSelectPhoto = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllVisible = () => {
    const allSelected =
      photos.length > 0 && photos.every((p) => selectedIds.has(p.id));
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(photos.map((p) => p.id)));
    }
  };

  const handleBatchDownload = async () => {
    const targets = photos.filter((p) => selectedIds.has(p.id));
    if (!targets.length) return;
    setZipBusy(true);
    setZipProgress({ done: 0, total: targets.length });
    try {
      const zipName = `raceday-bib-${(bib || "photos").trim().replace(/\s+/g, "-")}.zip`;
      const res = await downloadPhotosAsZip(
        targets.map((p, idx) => {
          const bibPart =
            p.tags?.map((t) => t.bib).filter(Boolean).join("-") ||
            bib ||
            "photo";
          return {
            id: p.id,
            fileName: `raceday-bib-${bibPart}-${idx + 1}.jpg`,
          };
        }),
        zipName,
        (done, totalCount) => setZipProgress({ done, total: totalCount })
      );
      if (res.failed > 0) {
        toastSuccess(`Đã tạo file ZIP (${res.downloaded} ảnh, lỗi ${res.failed}).`);
      } else {
        toastSuccess(`Đã tải ${res.downloaded} ảnh dưới dạng file ZIP.`);
      }
    } catch (e) {
      toastError(getApiErrorMessage(e, "Tải file ZIP thất bại."));
    } finally {
      setZipBusy(false);
      setZipProgress(null);
    }
  };

  const submitDispute = async (reason: string, kind: "wrong-tag" | "removal") => {
    if (!disputePhoto) return;
    setReporting(true);
    try {
      await createPhotoDispute(disputePhoto.id, reason, kind);
      toastSuccess(
        kind === "removal"
          ? "Đã gửi yêu cầu gỡ ảnh — ảnh tạm ẩn trong lúc photographer xem xét."
          : "Đã gửi khiếu nại — photographer và BTC sẽ xem lại.",
      );
      setDisputePhoto(null);
      const updatedDisputes = await listMyPhotoDisputes().catch(() => []);
      if (Array.isArray(updatedDisputes)) setMyDisputes(updatedDisputes);
      // Reload trang hiện tại (nếu trống sẽ tự lùi trang trong runSearch).
      await runSearch(eventId, bib, page, true);
    } catch (e) {
      toastError(getApiErrorMessage(e, "Gửi khiếu nại thất bại."));
    } finally {
      setReporting(false);
    }
  };

  const buildLoginUrl = (targetPhotoId?: string) => {
    const qs = new URLSearchParams();
    if (eventId) qs.set("eventId", eventId);
    if (bib) qs.set("bib", bib);
    const pid = targetPhotoId || photoIdFromUrl;
    if (pid) qs.set("photoId", pid);
    const from = `/photos${qs.toString() ? `?${qs.toString()}` : ""}`;
    return `/login?from=${encodeURIComponent(from)}`;
  };

  /** Khiếu nại ảnh cần đăng nhập (để nhận phản hồi); tìm / xem / tải / chia sẻ thì không. */
  const goLoginToReport = (targetPhotoId?: string) => {
    router.push(buildLoginUrl(targetPhotoId));
  };

  const viewedEventName =
    bibOptions.find(
      (o) => o.eventId === (viewPhoto?.eventId || eventId)
    )?.eventName ||
    allEvents.find((e) => e.id === (viewPhoto?.eventId || eventId))?.name;

  if (loadingRegs) {
    return (
      <PageLoading
        title="Đang tải…"
        description="Đang tải danh sách giải…"
        icon={Camera}
      />
    );
  }

  return (
    <div className={`${PAGE_SHELL} space-y-6 py-7`}>
      <div>
        <p className="mb-1 text-xs font-bold uppercase tracking-widest text-orange-500">
          Ảnh sự kiện
        </p>
        <h1 className="text-3xl font-extrabold tracking-tight">
          Tìm ảnh theo BIB
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Chọn giải và nhập số BIB để tìm, xem, tải ảnh lẻ/ZIP và chia sẻ mà
          không cần đăng nhập. Chỉ hiển thị ảnh đã sẵn sàng — ảnh đang xử lý
          sẽ xuất hiện sau khi BTC hoàn tất.
        </p>
        {!loggedIn ? (
          <p className="mt-2 text-sm text-muted-foreground">
            <Link
              href={buildLoginUrl()}
              className="font-semibold text-orange-600 hover:underline"
            >
              Đăng nhập
            </Link>{" "}
            chỉ khi bạn muốn chọn nhanh BIB đã đăng ký hoặc gửi khiếu nại / yêu
            cầu gỡ ảnh.
          </p>
        ) : null}
      </div>

      <form
        className="flex flex-col gap-3 rounded-2xl border border-border/60 bg-card p-4 sm:flex-row sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          void runSearch(eventId, bib, 1);
        }}
      >
        <label className="min-w-0 flex-1 space-y-1.5 text-sm">
          <span className="font-semibold text-foreground">Giải</span>
          <select
            value={eventId}
            onChange={(e) => setEventId(e.target.value)}
            className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-orange-400"
          >
            <option value="">— Chọn giải —</option>
            {myEventOptions.length > 0 ? (
              <optgroup label="Giải bạn đã đăng ký">
                {myEventOptions.map((o) => (
                  <option key={o.eventId} value={o.eventId}>
                    {o.eventName}
                  </option>
                ))}
              </optgroup>
            ) : null}
            {otherEventOptions.length > 0 ? (
              myEventOptions.length > 0 ? (
                <optgroup label="Giải khác">
                  {otherEventOptions.map((o) => (
                    <option key={o.eventId} value={o.eventId}>
                      {o.eventName}
                    </option>
                  ))}
                </optgroup>
              ) : (
                otherEventOptions.map((o) => (
                  <option key={o.eventId} value={o.eventId}>
                    {o.eventName}
                  </option>
                ))
              )
            ) : null}
            {eventId &&
            !myEventOptions.some((o) => o.eventId === eventId) &&
            !otherEventOptions.some((o) => o.eventId === eventId) ? (
              <option value={eventId}>Giải đã chọn</option>
            ) : null}
          </select>
        </label>
        <label className="w-full space-y-1.5 text-sm sm:w-40">
          <span className="font-semibold text-foreground">Số BIB</span>
          <input
            value={bib}
            onChange={(e) => setBib(e.target.value)}
            placeholder="vd. A1001"
            className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-orange-400"
          />
        </label>
        <button
          type="submit"
          disabled={searching || !eventId.trim() || !bib.trim()}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-red-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
        >
          {searching ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Search className="h-4 w-4" />
          )}
          Tìm
        </button>
      </form>

      {bibOptions.length > 0 && (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 font-bold">
            <Ticket className="h-4 w-4 text-orange-500" />
            BIB của bạn
          </h2>
          <ul className="flex flex-wrap gap-2">
            {bibOptions.map((o) => (
              <li key={o.key}>
                <button
                  type="button"
                  onClick={() => pickBib(o)}
                  className={`inline-flex rounded-full border px-3 py-1.5 text-xs font-semibold transition hover:border-orange-500/40 ${
                    eventId === o.eventId &&
                    bib.toUpperCase() === o.bibNumber.toUpperCase()
                      ? "border-orange-500 bg-orange-500/10 text-orange-700"
                      : ""
                  }`}
                >
                  BIB {o.bibNumber} · {o.eventName}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {searching && (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin text-orange-500" />
          Đang tìm ảnh…
        </div>
      )}

      {!searching && searched && photos.length === 0 && !error && (
        <div className="space-y-3 rounded-2xl border border-dashed bg-muted/20 p-10 text-center">
          <Camera className="mx-auto h-10 w-10 text-muted-foreground" />
          <h2 className="text-lg font-bold">Chưa có ảnh cho BIB này</h2>
          <p className="mx-auto max-w-md text-sm text-muted-foreground">
            Có thể ảnh chưa được tải lên hoặc đang xử lý. Thử lại sau, hoặc kiểm
            tra lại số BIB và giải bạn đã chọn.
          </p>
        </div>
      )}

      {!searching && photos.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">
              <Flag className="mr-1 inline h-3.5 w-3.5 text-orange-500" />
              {total} ảnh · BIB <span className="font-semibold">{bib}</span>
              {totalPages > 1 ? (
                <span>
                  {" "}
                  · trang {page}/{totalPages}
                </span>
              ) : null}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={toggleSelectAllVisible}
                disabled={zipBusy}
                className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-semibold hover:border-orange-400"
              >
                {photos.length > 0 &&
                photos.every((p) => selectedIds.has(p.id))
                  ? "Bỏ chọn trang"
                  : `Chọn tất cả (${photos.length})`}
              </button>
              {selectedIds.size > 0 ? (
                <button
                  type="button"
                  disabled={zipBusy}
                  onClick={() => void handleBatchDownload()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-orange-500 to-red-600 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-60"
                >
                  {zipBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <FolderArchive className="h-3.5 w-3.5" />
                  )}
                  {zipProgress
                    ? `Đang nén (${zipProgress.done}/${zipProgress.total})…`
                    : `Tải ${selectedIds.size} ảnh (.zip)`}
                </button>
              ) : null}
            </div>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {photos.map((p) => {
              const src = mediaDisplayUrl(p.url);
              const isChecked = selectedIds.has(p.id);
              return (
                <li
                  key={p.id}
                  className={`relative overflow-hidden rounded-2xl border bg-card shadow-sm transition ${
                    isChecked ? "border-orange-500 ring-2 ring-orange-500/20" : "border-border/60"
                  }`}
                >
                  <label className="absolute left-2.5 top-2.5 z-10 inline-flex cursor-pointer items-center rounded-md border border-border bg-card/90 px-1.5 py-1 shadow backdrop-blur-sm">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      disabled={zipBusy}
                      onChange={() => toggleSelectPhoto(p.id)}
                      aria-label={`Chọn ảnh ${p.id.slice(0, 6)}`}
                      className="h-4 w-4 accent-orange-500"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setViewPhoto(p)}
                    className="relative aspect-[4/3] w-full bg-muted text-left"
                    aria-label="Xem ảnh đầy đủ"
                  >
                    {src ? (
                      <Image
                        src={src}
                        alt={`Ảnh BIB ${bib}`}
                        fill
                        className="object-cover"
                        sizes="(max-width:640px) 100vw, 33vw"
                        unoptimized
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-muted-foreground">
                        <Camera className="h-8 w-8" />
                      </div>
                    )}
                  </button>
                  <div className="space-y-2 p-3">
                    <p className="text-xs text-muted-foreground">
                      {p.tags?.map((t) => t.bib).filter(Boolean).join(", ") ||
                        bib}
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setViewPhoto(p)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border py-2 text-xs font-semibold hover:border-orange-400 hover:text-orange-700"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Xem chi tiết
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDownload(p)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border py-2 text-xs font-semibold hover:border-orange-400 hover:text-orange-700"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Tải ảnh
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          <Pagination
            page={page}
            totalPages={totalPages}
            totalItems={total}
            pageSize={PAGE_SIZE}
            onChange={goToPage}
            disabled={searching}
          />
        </section>
      )}

      {myDisputes.length > 0 && (
        <section className="space-y-3 rounded-2xl border border-border/60 bg-card p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <Flag className="h-4 w-4 text-orange-500" />
              Phản hồi khiếu nại ảnh của bạn ({myDisputes.length})
            </h2>
          </div>
          <ul className="space-y-2.5">
            {myDisputes.slice(0, 10).map((d) => {
              const st = (d.status || "").toLowerCase();
              const statusLabel =
                st === "approved"
                  ? "Đã chấp nhận"
                  : st === "rejected"
                    ? "Từ chối"
                    : "Đang chờ xử lý";
              const statusBadgeClass =
                st === "approved"
                  ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                  : st === "rejected"
                    ? "border-red-300 bg-red-50 text-red-800"
                    : "border-amber-300 bg-amber-50 text-amber-800";
              const kindLabel =
                d.kind === "removal" ? "Yêu cầu gỡ ảnh" : "Sai BIB / nhầm ảnh";
              return (
                <li
                  key={d.id}
                  className="rounded-xl border border-border/60 bg-background p-3.5 text-sm space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-border bg-muted/40 px-2.5 py-0.5 text-[11px] font-semibold">
                        {kindLabel}
                      </span>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        #{d.photoId.slice(0, 8)}
                      </span>
                    </div>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusBadgeClass}`}
                    >
                      {statusLabel}
                    </span>
                  </div>
                  <p className="text-foreground">
                    <span className="font-semibold">Lý do gửi:</span>{" "}
                    {d.reason || "—"}
                  </p>
                  {d.reviewNote ? (
                    <p className="rounded-lg border border-border/60 bg-muted/30 px-3 py-2 text-xs text-foreground">
                      <span className="font-bold">Phản hồi từ Photographer:</span>{" "}
                      {d.reviewNote}
                    </p>
                  ) : null}
                  <p className="text-[11px] text-muted-foreground">
                    Gửi lúc{" "}
                    {new Date(d.createdAtUtc).toLocaleString("vi-VN")}
                    {d.reviewedAtUtc
                      ? ` · Xử lý lúc ${new Date(d.reviewedAtUtc).toLocaleString("vi-VN")}`
                      : ""}
                  </p>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <PhotoViewerModal
        open={Boolean(viewPhoto)}
        photo={viewPhoto}
        bibHint={bib}
        eventName={viewedEventName || selectedEventName}
        reportRequiresLogin={!loggedIn}
        onClose={() => {
          setViewPhoto(null);
          if (photoIdFromUrl) {
            const qs = new URLSearchParams(searchParams.toString());
            qs.delete("photoId");
            const next = qs.toString();
            router.replace(next ? `/photos?${next}` : "/photos", { scroll: false });
          }
        }}
        onReport={() => {
          if (!viewPhoto) return;
          if (!loggedIn) {
            const pid = viewPhoto.id;
            setViewPhoto(null);
            goLoginToReport(pid);
            return;
          }
          setDisputePhoto(viewPhoto);
          setViewPhoto(null);
        }}
      />

      <PhotoDisputeModal
        open={Boolean(disputePhoto)}
        photoId={disputePhoto?.id || ""}
        photoUrl={disputePhoto?.url || ""}
        bibHint={bib}
        busy={reporting}
        onClose={() => !reporting && setDisputePhoto(null)}
        onSubmit={submitDispute}
      />
    </div>
  );
}

export default function PhotosPage() {
  return (
    <Suspense
      fallback={
        <PageLoading
          title="Đang tải…"
          description="Chuẩn bị trang ảnh."
          icon={Camera}
        />
      }
    >
      <PhotosInner />
    </Suspense>
  );
}
