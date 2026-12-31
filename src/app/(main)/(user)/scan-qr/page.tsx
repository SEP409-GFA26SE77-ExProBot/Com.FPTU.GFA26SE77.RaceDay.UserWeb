"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Scanner } from "@yudiel/react-qr-scanner";
import {
  AlertCircle,
  CheckCircle2,
  Keyboard,
  Loader2,
  MapPin,
  QrCode,
  RefreshCw,
  WifiOff,
} from "lucide-react";
import { listOrganizerEvents } from "@/api/organizer";
import {
  checkInRegistration,
  previewCheckIn,
  confirmKitCollected,
  getIdentityPhoto,
  CheckInError,
  KIT_OUTSIDE_WINDOW,
  listEventCheckIns,
  listMyStaffAssignments,
  type CheckInListItem,
  type CheckInResult,
  type StaffAssignmentDto,
  type CheckInPreview,
  type CheckInRequest,
} from "@/api/check-in";
import type { RaceEventListItemDto } from "@/dto/event.dto";
import {
  cacheAssignment,
  cacheCheckInList,
  isProbablyOffline,
  mergeListWithPending,
  offlineCheckIn,
  previewOfflineCheckIn,
  markPendingFailed,
  readCachedAssignment,
  readCachedCheckInList,
  readQueue,
  removePending,
} from "@/lib/check-in-offline";
import { getApiErrorMessage } from "@/lib/error";
import { birthAndGender, identityCheck, type IdentityCheck } from "@/lib/identity-check";
import { toastError } from "@/lib/toast";
import { formatDateTime } from "@/lib/format";
import { PAGE_SHELL } from "@/lib/page-shell";
import { extractBibFromQrPayload } from "@/lib/registration-qr";
import { usePositionAlerts } from "@/hooks/usePositionAlerts";
import KitPhotoDialog from "@/components/organizer/KitPhotoDialog";
import IdentityPhotoButton from "@/components/runner/IdentityPhotoButton";

/** Cùng một QR còn trong khung hình thì chỉ xử lý một lần. */
const SAME_QR_MS = 4000;

const IDENTITY_TONE: Record<IdentityCheck["tone"], string> = {
  match: "bg-emerald-50 text-emerald-900",
  warning: "bg-amber-50 text-amber-950",
  look: "bg-sky-50 text-sky-950",
};

type ActiveContext = {
  eventId: string;
  eventName: string;
  stationLabel?: string | null;
  role?: string;
  source: "staff" | "organizer";
};

function toAssignment(c: ActiveContext): StaffAssignmentDto {
  return {
    eventId: c.eventId,
    eventName: c.eventName,
    role: c.role || c.source,
    status: "active",
    stationLabel: c.stationLabel,
  };
}

function fromAssignment(a: StaffAssignmentDto): ActiveContext {
  return {
    eventId: a.eventId,
    eventName: a.eventName,
    stationLabel: a.stationLabel,
    role: a.role,
    source: a.role === "organizer" ? "organizer" : "staff",
  };
}

export default function ScanQrPage() {
  const [ctx, setCtx] = useState<ActiveContext | null>(null);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [manualBib, setManualBib] = useState("");
  const [showBib, setShowBib] = useState(false);
  const [busy, setBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [last, setLast] = useState<(CheckInResult & { idNumber?: string | null }) | null>(null);
  const [list, setList] = useState<CheckInListItem[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [listFilter, setListFilter] = useState<"all" | "in" | "out">("all");
  const [online, setOnline] = useState(true);
  const [pendingCount, setPendingCount] = useState(0);
  const cooldownRef = useRef(false);
  /** QR vừa đọc: camera đọc lại liên tục khi vé còn trong khung hình, bỏ qua để không gửi lặp. */
  const lastScanRef = useRef({ raw: "", at: 0 });
  const requestBusyRef = useRef(false);
  const [preview, setPreview] = useState<{ data: CheckInPreview; request: CheckInRequest } | null>(null);
  const [outsideMessage, setOutsideMessage] = useState("");
  const [kitTarget, setKitTarget] = useState<CheckInListItem | null>(null);
  const [kitBusy, setKitBusy] = useState(false);
  const panelRef = useRef<HTMLElement>(null);

  // Trên điện thoại khung đối chiếu nằm dưới camera: cuộn tới để thấy nút xác nhận.
  useEffect(() => {
    if (preview) panelRef.current?.scrollIntoView({ block: "nearest" });
  }, [preview]);

  /** Vé vừa xử lý có thể còn trong khung hình khi camera chạy lại: không mở lại khung đối chiếu của vé đó. */
  const closePreview = useCallback(() => {
    lastScanRef.current.at = Date.now();
    setPreview(null);
    setOutsideMessage("");
  }, []);

  const eventId = ctx?.eventId ?? "";
  usePositionAlerts(eventId);

  const refreshPending = useCallback((eid: string) => {
    setPendingCount(eid ? readQueue(eid).length : 0);
  }, []);

  const applyList = useCallback(
    (eid: string, rows: CheckInListItem[]) => {
      setList(mergeListWithPending(rows, eid));
      refreshPending(eid);
    },
    [refreshPending]
  );

  const loadEvents = useCallback(async () => {
    setLoadingEvents(true);
    setError(null);
    try {
      const [staff, org] = await Promise.all([
        listMyStaffAssignments().catch(() => [] as StaffAssignmentDto[]),
        listOrganizerEvents().catch(() => [] as RaceEventListItemDto[]),
      ]);

      let next: ActiveContext | null = null;
      if (staff.length > 0) {
        const s = staff[0];
        next = {
          eventId: s.eventId,
          eventName: s.eventName,
          stationLabel: s.stationLabel,
          role: s.role,
          source: "staff",
        };
      } else if (org?.length) {
        const ev = org[0];
        next = {
          eventId: ev.id,
          eventName: ev.name,
          source: "organizer",
          role: "organizer",
        };
      }

      setCtx(next);
      cacheAssignment(next ? toAssignment(next) : null);
      if (!next) {
        setError(
          "Chưa có giải để check-in. Staff cần được mời/kích hoạt, hoặc bạn phải là chủ giải."
        );
      }
    } catch (e) {
      const cached = readCachedAssignment();
      if (cached && isProbablyOffline(e)) {
        setCtx(fromAssignment(cached));
        setError(null);
      } else {
        setCtx(null);
        setError(getApiErrorMessage(e, "Không tải được phân công."));
      }
    } finally {
      setLoadingEvents(false);
    }
  }, []);

  const loadList = useCallback(
    async (eid: string) => {
      if (!eid) {
        setList([]);
        return;
      }
      setLoadingList(true);
      try {
        const rows = await listEventCheckIns(eid);
        cacheCheckInList(eid, rows);
        applyList(eid, rows);
      } catch (e) {
        const cached = readCachedCheckInList(eid);
        if (cached.length) {
          applyList(eid, cached);
          if (!isProbablyOffline(e)) {
            setError(getApiErrorMessage(e, "Không tải được danh sách check-in."));
          }
        } else {
          setList([]);
          setError(getApiErrorMessage(e, "Không tải được danh sách check-in."));
        }
      } finally {
        setLoadingList(false);
      }
    },
    [applyList]
  );

  const flushQueue = useCallback(
    async (eid: string) => {
      const q = readQueue(eid);
      if (!q.length || !navigator.onLine) return;
      setSyncing(true);
      try {
        for (const p of [...q].reverse()) {
          if (p.error) continue;
          try {
            const request = { eventId: eid, bib: p.bib, qrPayload: p.qrPayload, capturedAtUtc: p.createdAtUtc };
            await checkInRegistration(request);
            removePending(eid, p.id);
          } catch (e) {
            if (isProbablyOffline(e)) break;
            markPendingFailed(eid, p.id, getApiErrorMessage(e, "Máy chủ từ chối check-in."));
            setError(getApiErrorMessage(e, "Máy chủ từ chối check-in."));
          }
        }
        await loadList(eid);
      } finally {
        setSyncing(false);
        refreshPending(eid);
      }
    },
    [loadList, refreshPending]
  );

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  useEffect(() => {
    if (eventId) void loadList(eventId);
  }, [eventId, loadList]);

  useEffect(() => {
    const syncOnline = () => {
      const on = typeof navigator !== "undefined" ? navigator.onLine : true;
      setOnline(on);
      if (on && eventId) void flushQueue(eventId);
    };
    syncOnline();
    window.addEventListener("online", syncOnline);
    window.addEventListener("offline", syncOnline);
    return () => {
      window.removeEventListener("online", syncOnline);
      window.removeEventListener("offline", syncOnline);
    };
  }, [eventId, flushQueue]);

  const submit = useCallback(
    async (payload: { bib?: string; qrPayload?: string }, verified = false) => {
      if (!eventId.trim()) {
        toastError("Chưa có giải được phân công.");
        return;
      }
      if (requestBusyRef.current || busy || kitBusy || kitTarget || (!verified && (cooldownRef.current || preview))) return;
      if (verified && (!preview || preview.data.eventId !== eventId || preview.data.checkedIn || preview.data.canConfirmPresence === false)) return;
      cooldownRef.current = true;
      requestBusyRef.current = true;
      setBusy(true);
      try {
        // Quét QR hay nhập BIB đều chỉ mở khung đối chiếu; bấm «Xác nhận check-in» mới ghi.
        if (!verified) {
          const request = { eventId, ...payload };
          let data: CheckInPreview;
          try {
            data = navigator.onLine ? await previewCheckIn(request) : previewOfflineCheckIn(request);
          } catch (e) {
            if (!isProbablyOffline(e)) throw e;
            data = previewOfflineCheckIn(request);
            setOnline(false);
          }
          setLast(null);
          setOutsideMessage("");
          setPreview({ data, request });
          return;
        }
        if (!navigator.onLine) {
          const result = offlineCheckIn({
            eventId: eventId.trim(),
            bib: payload.bib,
            qrPayload: payload.qrPayload,
          });
          setLast(result);
          closePreview();
          if (payload.bib) setManualBib("");
          applyList(eventId, readCachedCheckInList(eventId));
          return;
        }

        try {
          const result = await checkInRegistration({
            eventId: eventId.trim(),
            bib: payload.bib,
            qrPayload: payload.qrPayload,
          });
          setLast({ ...result, idNumber: preview?.data.idNumber });
          closePreview();
          for (const pending of readQueue(eventId).filter((item) => item.registrationId === result.registrationId))
            removePending(eventId, pending.id);
          if (payload.bib) setManualBib("");
          await loadList(eventId);
        } catch (e) {
          if (e instanceof CheckInError && e.code === KIT_OUTSIDE_WINDOW) {
            setOutsideMessage(e.message);
            return;
          }
          if (isProbablyOffline(e)) {
            const result = offlineCheckIn({
              eventId: eventId.trim(),
              bib: payload.bib,
              qrPayload: payload.qrPayload,
            });
            setLast(result);
            closePreview();
            if (payload.bib) setManualBib("");
            applyList(eventId, readCachedCheckInList(eventId));
            setOnline(false);
            return;
          }
          throw e;
        }
      } catch (e) {
        setLast(null);
        toastError(
          e instanceof Error
            ? e.message
            : getApiErrorMessage(e, "Check-in thất bại.")
        );
      } finally {
        requestBusyRef.current = false;
        setBusy(false);
        window.setTimeout(() => {
          cooldownRef.current = false;
        }, 1600);
      }
    },
    [eventId, busy, kitBusy, kitTarget, preview, loadList, applyList, closePreview]
  );

  const confirmKit = async (photo: Blob) => {
    if (!kitTarget || kitBusy) return;
    if (!navigator.onLine) throw new Error("Xác nhận nhận kit cần kết nối mạng.");
    setKitBusy(true);
    try {
      const result = await confirmKitCollected(eventId, kitTarget.registrationId, photo);
      setPreview((value) => value?.data.registrationId === kitTarget.registrationId
        ? { ...value, data: { ...value.data, kitCollectedAtUtc: result.kitCollectedAtUtc } } : value);
      setLast((value) => value?.registrationId === kitTarget.registrationId
        ? { ...value, kitCollectedAtUtc: result.kitCollectedAtUtc } : value);
      await loadList(eventId);
    } finally {
      setKitBusy(false);
    }
  };

  const onScan = useCallback(
    (detected: { rawValue?: string }[]) => {
      const raw = detected?.[0]?.rawValue?.trim();
      if (!raw || requestBusyRef.current) return;
      const now = Date.now();
      const repeated = raw === lastScanRef.current.raw && now - lastScanRef.current.at < SAME_QR_MS;
      if (repeated) {
        lastScanRef.current.at = now;
        return;
      }
      if (cooldownRef.current) return;
      lastScanRef.current = { raw, at: now };
      if (raw === "[object Object]") {
        toastError(
          "QR vé lỗi. Mở lại vé trong «Đăng ký của tôi», hoặc nhập BIB."
        );
        return;
      }
      const bibHint = extractBibFromQrPayload(raw);
      void submit(
        bibHint && !raw.startsWith("{")
          ? { bib: bibHint }
          : { qrPayload: raw }
      );
    },
    [submit]
  );

  const onManual = () => {
    const bib = manualBib.trim();
    if (!bib) {
      toastError("Nhập số BIB.");
      return;
    }
    void submit({ bib });
  };

  const filtered = useMemo(() => {
    if (listFilter === "in") return list.filter((x) => x.checkedIn);
    if (listFilter === "out") return list.filter((x) => !x.checkedIn);
    return list;
  }, [list, listFilter]);

  const checkedCount = list.filter((x) => x.checkedIn).length;
  /** Vé chưa có người nhận thì chưa check-in được, không cần đối chiếu giấy tờ. */
  const identity =
    preview && preview.data.canConfirmPresence !== false ? identityCheck(preview.data) : null;
  const birth = preview ? birthAndGender(preview.data.dateOfBirth, preview.data.gender) : "";
  const canConfirm =
    preview && !preview.data.checkedIn && preview.data.canConfirmPresence !== false;

  return (
    <div className={`${PAGE_SHELL} max-w-5xl space-y-5 py-7`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-orange-500">
            Vận hành giải
          </p>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
            <QrCode className="h-7 w-7 text-orange-500" />
            Check-in VĐV
          </h1>
        </div>
        <button
          type="button"
          onClick={() => {
            void loadEvents();
            if (eventId) void loadList(eventId);
            if (eventId && navigator.onLine) void flushQueue(eventId);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-xs font-bold hover:bg-muted"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Làm mới
        </button>
      </div>

      {!online || pendingCount > 0 ? (
        <div
          className={`flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2 text-xs ${
            !online
              ? "border-amber-200 bg-amber-50 text-amber-950"
              : "border-sky-200 bg-sky-50 text-sky-950"
          }`}
        >
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span className="font-semibold">
            {!online
              ? "Mất mạng — check-in lưu máy, đồng bộ khi có sóng"
              : syncing
                ? "Đang đồng bộ check-in offline…"
                : `${pendingCount} check-in chờ đồng bộ`}
          </span>
          {online && pendingCount > 0 && !syncing ? (
            <button
              type="button"
              onClick={() => void flushQueue(eventId)}
              className="ml-auto font-bold underline"
            >
              Đồng bộ ngay
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <section className="space-y-3 rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
          {loadingEvents ? (
            <div className="flex h-14 items-center gap-2 rounded-xl border border-border bg-muted/40 px-3 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-orange-500" /> Đang
              tải phân công…
            </div>
          ) : ctx ? (
            <div className="rounded-xl border border-orange-200/80 bg-orange-50/80 px-3.5 py-3">
              <p className="flex items-start gap-2 text-sm font-extrabold text-foreground">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-orange-500" />
                <span>
                  {ctx.stationLabel?.trim() ||
                    (ctx.source === "organizer"
                      ? "Chủ giải · check-in"
                      : "Chưa gán điểm (quầy / tiếp tế)")}
                </span>
              </p>
              <p className="mt-1 pl-6 text-xs text-muted-foreground">
                {ctx.eventName}
                {ctx.role ? ` · ${ctx.role}` : ""}
              </p>
            </div>
          ) : (
            <p className="rounded-xl border border-amber-200/80 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              Chưa có giải được phân công.
            </p>
          )}

          <div className="overflow-hidden rounded-2xl border border-border bg-zinc-950">
            {eventId ? (
              <Scanner
                onScan={onScan}
                onError={() => {}}
                constraints={{
                  facingMode: "environment",
                  width: { ideal: 1920 },
                  height: { ideal: 1080 },
                }}
                formats={["qr_code"]}
                sound
                allowMultiple
                scanDelay={1800}
                components={{ torch: true, finder: true }}
                styles={{ container: { width: "100%" } }}
                paused={busy || !!preview || !!kitTarget || !eventId}
              />
            ) : (
              <div className="flex aspect-[4/3] items-center justify-center px-6 text-center text-sm text-white/60">
                Chưa có giải để mở camera
              </div>
            )}
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setShowBib((v) => !v)}
              className="text-xs font-bold text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
            >
              {showBib ? "Ẩn nhập BIB" : "QR lỗi? Nhập BIB thủ công"}
            </button>
            {showBib ? (
              <div className="flex gap-2">
                <div className="relative min-w-0 flex-1">
                  <Keyboard className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    value={manualBib}
                    onChange={(e) => setManualBib(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") onManual();
                    }}
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="VD: 0001 hoặc 150001"
                    className="h-10 w-full rounded-xl border border-border bg-background py-2 pl-10 pr-3 text-sm font-semibold outline-none focus:border-orange-500/50 focus:ring-2 focus:ring-orange-500/20"
                    disabled={busy || !!preview || !!kitTarget || !eventId}
                  />
                </div>
                <button
                  type="button"
                  onClick={onManual}
                  disabled={busy || !!preview || !!kitTarget || !eventId}
                  className="inline-flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-orange-500 to-red-600 px-4 text-sm font-bold text-white disabled:opacity-50"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "OK"}
                </button>
              </div>
            ) : null}
          </div>

          {error ? (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-2.5 py-2 text-xs text-red-800">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {error}
            </div>
          ) : null}

          {preview ? (
            <section ref={panelRef} aria-labelledby="check-in-panel-title" className="space-y-3 rounded-xl border border-border p-4">
              <h2 id="check-in-panel-title" className="text-xs font-semibold text-muted-foreground">Xác minh thông tin VĐV</h2>
              <div>
                <p className="break-words text-lg font-extrabold">{preview.data.fullName}</p>
                <p className="text-sm text-muted-foreground">
                  BIB {preview.data.bibNumber}{preview.data.distanceLabel ? ` · ${preview.data.distanceLabel}` : ""}
                </p>
              </div>
              {birth || preview.data.idNumber ? (
                <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
                  {birth ? <><dt className="text-muted-foreground">Ngày sinh</dt><dd className="font-semibold">{birth}</dd></> : null}
                  {preview.data.idNumber ? <><dt className="text-muted-foreground">CCCD / hộ chiếu</dt><dd className="break-all font-semibold">{preview.data.idNumber}</dd></> : null}
                </dl>
              ) : null}
              {preview.data.checkedIn ? <p className="text-sm font-semibold">Đã check-in trước đó</p> : null}
              {preview.data.canConfirmPresence === false ? <p className="text-sm text-amber-700">VĐV cần nhận vé hợp lệ trước khi check-in.</p> : null}
              {identity ? (
                <p role="status" className={`flex items-start gap-2 rounded-lg px-3 py-2 text-sm font-semibold ${IDENTITY_TONE[identity.tone]}`}>
                  {identity.tone === "match"
                    ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                    : <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />}
                  {identity.text}
                </p>
              ) : null}
              {identity?.photoLabel ? (
                <IdentityPhotoButton
                  key={preview.data.registrationId}
                  label={identity.photoLabel}
                  title={`${identity.photoLabel.replace("Xem ảnh", "Ảnh")} của ${preview.data.fullName}`}
                  description={[birth, preview.data.idNumber].filter(Boolean).join(" · ")}
                  load={(signal) => getIdentityPhoto(preview.data.registrationId, signal)}
                  className="w-full"
                />
              ) : null}
              {outsideMessage ? <p role="alert" className="text-sm text-red-800">{outsideMessage}</p> : null}
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy || kitBusy} onClick={closePreview}
                  className="min-h-11 rounded-lg border px-4 text-sm font-semibold disabled:opacity-50">{canConfirm ? "Huỷ" : "Đóng"}</button>
                {canConfirm ? (
                  <button type="button" disabled={busy || !!outsideMessage}
                    onClick={() => void submit(preview.request, true)}
                    className="min-h-11 flex-1 rounded-lg bg-orange-600 px-4 text-sm font-bold text-white disabled:opacity-50">Xác nhận check-in</button>
                ) : null}
                {preview.data.checkedIn && !preview.data.fromCache && !preview.data.kitCollectedAtUtc ? (
                  <button type="button" disabled={busy || kitBusy} onClick={() => setKitTarget(preview.data)}
                    className="min-h-11 flex-1 rounded-lg bg-emerald-600 px-4 text-sm font-bold text-white disabled:opacity-50">Xác nhận đã nhận kit</button>
                ) : null}
              </div>
            </section>
          ) : null}

          {last ? (
            <div
              className={`flex items-center gap-2.5 rounded-lg border px-2.5 py-2 ${
                last.alreadyCheckedIn
                  ? "border-amber-200 bg-amber-50"
                  : last.status === "pending_sync"
                    ? "border-sky-200 bg-sky-50"
                    : "border-emerald-200 bg-emerald-50"
              }`}
            >
              <CheckCircle2
                className={`h-4 w-4 shrink-0 ${
                  last.alreadyCheckedIn
                    ? "text-amber-600"
                    : last.status === "pending_sync"
                      ? "text-sky-600"
                      : "text-emerald-600"
                }`}
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold">
                  {last.alreadyCheckedIn
                    ? "Đã check-in trước đó"
                    : last.status === "pending_sync"
                      ? "Đã ghi máy (chờ sync)"
                      : "Check-in thành công"}{" "}
                  · BIB {last.bibNumber}
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {last.fullName}
                  {last.distanceLabel ? ` · ${last.distanceLabel}` : ""} ·{" "}
                  {formatDateTime(last.checkedInAtUtc)}
                </p>
                {last.idNumber ? (
                  <p className="text-[11px] font-semibold">CCCD / hộ chiếu {last.idNumber}</p>
                ) : null}
                {last.status !== "pending_sync" && !last.kitCollectedAtUtc ? (
                  <button type="button" disabled={kitBusy} onClick={() => setKitTarget({ ...last, checkedIn: true })}
                    className="mt-2 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Xác nhận đã nhận kit</button>
                ) : last.kitCollectedAtUtc ? <p className="mt-1 text-xs text-emerald-700">Đã nhận kit</p> : null}
              </div>
            </div>
          ) : null}
        </section>

        <section className="flex min-h-[28rem] flex-col rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold">Danh sách check-in</h2>
              <p className="text-[11px] text-muted-foreground">
                {checkedCount}/{list.length} đã check-in
                {pendingCount > 0 ? ` · ${pendingCount} chờ sync` : ""}
              </p>
            </div>
            <div className="flex gap-1 rounded-lg bg-muted p-0.5 text-[11px] font-bold">
              {(
                [
                  ["all", "Tất cả"],
                  ["out", "Chưa check-in"],
                  ["in", "Đã check-in"],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setListFilter(k)}
                  className={`rounded-md px-2.5 py-1 ${
                    listFilter === k
                      ? "bg-background text-orange-600 shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 min-h-0 flex-1 overflow-auto">
            {loadingList ? (
              <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin text-orange-500" /> Đang
                tải…
              </div>
            ) : filtered.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                {list.length ? "Không có VĐV nào trong mục này." : "Chưa có VĐV confirmed trên giải này."}
              </p>
            ) : (
              <ul className="divide-y divide-border/60">
                {filtered.map((r) => (
                  <li
                    key={r.registrationId}
                    className="flex items-center justify-between gap-2 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold">
                        <span className="text-orange-600">
                          BIB {r.bibNumber || "—"}
                        </span>{" "}
                        · {r.fullName}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {r.distanceLabel || "—"}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          r.status === "pending_sync"
                            ? "bg-sky-100 text-sky-700"
                            : r.checkedIn
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {r.status === "pending_sync"
                          ? "Chờ sync"
                          : r.checkedIn
                            ? "Đã check-in"
                            : "Chưa check-in"}
                      </span>
                      <p className="mt-0.5 text-[10px] text-muted-foreground">
                        {r.checkedInAtUtc
                          ? formatDateTime(r.checkedInAtUtc)
                          : "—"}
                      </p>
                      {r.checkedIn && r.status !== "pending_sync" && !r.kitCollectedAtUtc ? (
                        <button type="button" disabled={busy || kitBusy || !!preview || !!kitTarget} onClick={() => setKitTarget(r)}
                          className="mt-1 rounded-lg border px-2 py-1 text-xs font-semibold disabled:opacity-50">Xác nhận đã nhận kit</button>
                      ) : r.kitCollectedAtUtc ? <p className="text-xs text-emerald-700">Đã nhận kit</p> : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {kitTarget ? <KitPhotoDialog runner={kitTarget} onClose={() => setKitTarget(null)} onConfirm={confirmKit} /> : null}
      <p className="text-center text-xs text-muted-foreground">
        <Link href="/" className="font-semibold text-orange-600 hover:underline">
          Về trang chủ
        </Link>
      </p>
    </div>
  );
}
