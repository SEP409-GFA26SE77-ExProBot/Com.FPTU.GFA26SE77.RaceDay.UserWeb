"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  Bell,
  Flag,
  Loader2,
  LogIn,
  LogOut,
  MapPin,
  RefreshCw,
  Search,
} from "lucide-react";
import { getEventById } from "@/api/events";
import {
  listStaffActivity,
  type StaffActivity,
  type StaffActivityGroup,
  type StaffActivityPage,
  type StaffIncidentType,
} from "@/api/staff-incidents";
import Pagination from "@/components/ui/Pagination";
import { Input } from "@/components/ui/input";
import { getApiErrorMessage } from "@/lib/error";
import { mediaDisplayUrl } from "@/lib/media-url";
import { PAGE_SHELL } from "@/lib/page-shell";

const PAGE_SIZE = 30;
/** Trang tự tải lại để BTC thấy thông báo mới trong lúc giải diễn ra. */
const REFRESH_MS = 30_000;
/** Mốc "đã xem" theo từng giải, chỉ trên trình duyệt này. */
const SEEN_KEY = (eventId: string) => `raceday:staff-feed-seen:${eventId}`;
/** Icon nét mảnh, một màu (trắng đen). */
const ICON_STROKE = 1.75;

const TYPE_LABELS: Record<StaffIncidentType, string> = {
  Logistics: "Hậu cần, phương tiện",
  Medical: "Y tế",
  CourseHazard: "Nguy hiểm trên đường chạy",
  Security: "An ninh",
  Weather: "Thời tiết",
  Other: "Khác",
};

const ROLE_LABELS: Record<string, string> = {
  "race-staff": "Nhân viên giải",
  photographer: "Nhiếp ảnh gia",
};

type Filter = "all" | StaffActivityGroup;

function roleLabel(role: string) {
  return role
    .split(",")
    .map((r) => ROLE_LABELS[r.trim()] ?? r.trim())
    .filter(Boolean)
    .join(", ");
}

function readSeen(eventId: string): number | null {
  try {
    const raw = window.localStorage.getItem(SEEN_KEY(eventId));
    const value = raw ? Number(raw) : NaN;
    return Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}

function writeSeen(eventId: string, at: number) {
  try {
    window.localStorage.setItem(SEEN_KEY(eventId), String(at));
  } catch {
    /* Trình duyệt chặn lưu trữ: chỉ mất nhãn "Mới". */
  }
}

const ms = (iso: string) => new Date(iso).getTime();

function clock(iso: string) {
  return new Date(iso).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", hour12: false });
}

function fullTime(iso: string) {
  return new Date(iso).toLocaleString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour12: false,
  });
}

function duration(fromMs: number, toMs: number) {
  const minutes = Math.max(0, Math.round((toMs - fromMs) / 60_000));
  if (minutes < 1) return "dưới 1 phút";
  if (minutes < 60) return `${minutes} phút`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} giờ ${rest} phút` : `${hours} giờ`;
}

function ago(iso: string, now: number) {
  const minutes = Math.round((now - ms(iso)) / 60_000);
  if (minutes < 1) return "vừa xong";
  if (minutes < 60) return `${minutes} phút trước`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} giờ trước`;
  return `${Math.floor(hours / 24)} ngày trước`;
}

function dayKey(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function dayLabel(iso: string, now: number) {
  const key = dayKey(iso);
  if (key === dayKey(new Date(now).toISOString())) return "Hôm nay";
  if (key === dayKey(new Date(now - 86_400_000).toISOString())) return "Hôm qua";
  return new Date(iso).toLocaleDateString("vi-VN", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function LocationLink({ item }: { item: StaffActivity }) {
  if (item.latitude == null || item.longitude == null) return null;
  return (
    <a
      href={`https://www.google.com/maps?q=${item.latitude},${item.longitude}`}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 text-xs font-semibold text-foreground underline-offset-2 hover:underline"
    >
      <MapPin className="h-3.5 w-3.5" strokeWidth={ICON_STROKE} aria-hidden /> Xem vị trí
      {item.accuracyMeters != null ? ` (±${Math.round(item.accuracyMeters)} m)` : ""}
    </a>
  );
}

const ICONS = { LeftZone: LogOut, ReturnedToZone: LogIn, Report: AlertTriangle, BroomArrived: Flag } as const;

/** Nhãn phụ: viền mảnh, chữ đậm, không màu. */
const TAG = "ml-1.5 inline-flex items-center rounded-full border border-foreground/30 px-2 py-0.5 text-[11px] font-bold text-foreground";

/** "Ai làm gì": một câu ngắn theo loại thông báo. */
function Action({ item, now }: { item: StaffActivity; now: number }) {
  if (item.type === "LeftZone") {
    return (
      <>
        đã <strong className="font-bold">rời khỏi vùng hoạt động</strong>
        {item.returnedAtUtc ? (
          <span className="text-muted-foreground">
            {" "}· quay lại lúc {clock(item.returnedAtUtc)} (ở ngoài {duration(ms(item.occurredAtUtc), ms(item.returnedAtUtc))})
          </span>
        ) : (
          <span className={TAG}>Vẫn ở ngoài · {duration(ms(item.occurredAtUtc), now)}</span>
        )}
      </>
    );
  }
  if (item.type === "ReturnedToZone") {
    return (
      <>
        đã <strong className="font-bold">quay lại vùng hoạt động</strong>
        {item.leftZoneAtUtc ? (
          <span className="text-muted-foreground">
            {" "}· rời vùng lúc {clock(item.leftZoneAtUtc)} (ở ngoài {duration(ms(item.leftZoneAtUtc), ms(item.occurredAtUtc))})
          </span>
        ) : null}
      </>
    );
  }
  if (item.type === "BroomArrived") {
    return (
      <>
        đã <strong className="font-bold">tới checkpoint {item.zoneName ?? ""}</strong>
        {item.dnfCount == null ? (
          <span className={TAG}>Đang chờ dữ liệu chip để chốt DNF</span>
        ) : item.dnfCount === 0 ? (
          <span className="text-muted-foreground"> · không có VĐV nào bị chuyển DNF</span>
        ) : (
          <span className={TAG}>{item.dnfCount} VĐV chuyển DNF</span>
        )}
      </>
    );
  }
  return (
    <>
      đã <strong className="font-bold">báo cáo sự cố</strong>
      <span className={TAG}>{item.incidentType ? TYPE_LABELS[item.incidentType] ?? item.incidentType : "Khác"}</span>
    </>
  );
}

function FeedItem({ item, now, isNew }: { item: StaffActivity; now: number; isNew: boolean }) {
  const Icon = ICONS[item.type];
  return (
    <li className={`flex gap-3 px-4 py-3.5 ${isNew ? "bg-muted/60" : ""}`}>
      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-foreground/20 text-foreground">
        <Icon className="h-4 w-4" strokeWidth={ICON_STROKE} aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
          <p className="min-w-0 text-sm leading-relaxed text-foreground">
            <strong className="font-bold">{item.staffName}</strong>{" "}
            <span className="text-xs text-muted-foreground">
              ({item.type === "BroomArrived" ? "Xe chốt đoàn" : roleLabel(item.role)}
              {item.zoneName && item.type !== "BroomArrived" ? ` · ${item.zoneName}` : ""})
            </span>{" "}
            <Action item={item} now={now} />
          </p>
          <div className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
            {isNew ? (
              <span className="rounded-full bg-foreground px-2 py-0.5 text-[10px] font-bold uppercase text-background">Mới</span>
            ) : null}
            <time dateTime={item.occurredAtUtc} title={fullTime(item.occurredAtUtc)} className="tabular-nums">
              <span className="font-semibold text-foreground">{clock(item.occurredAtUtc)}</span> · {ago(item.occurredAtUtc, now)}
            </time>
          </div>
        </div>
        {item.type === "BroomArrived" && item.description ? (
          <p className="mt-2 break-words rounded-xl border border-border px-3 py-2 text-sm text-foreground">
            <span className="font-bold">VĐV chưa qua checkpoint → DNF</span> · {item.description}
          </p>
        ) : null}
        {item.type === "Report" && item.description ? (
          <p className="mt-2 whitespace-pre-line rounded-xl border border-border px-3 py-2 text-sm text-foreground">
            {item.description}
          </p>
        ) : null}
        {item.type === "Report" && item.photoUrl ? (
          <a
            href={mediaDisplayUrl(item.photoUrl)}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 block w-fit"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={mediaDisplayUrl(item.photoUrl)}
              alt={`Ảnh sự cố của ${item.staffName}`}
              className="h-32 max-w-full rounded-xl border object-cover"
              loading="lazy"
            />
          </a>
        ) : null}
        <div className="mt-1.5">
          <LocationLink item={item} />
        </div>
      </div>
    </li>
  );
}

/** Nút lọc trắng đen: đang chọn = nền đen chữ trắng. */
function FilterButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`min-h-11 rounded-xl border px-3.5 py-2 text-sm font-bold transition-colors ${
        active
          ? "border-foreground bg-foreground text-background"
          : "border-border bg-card text-foreground hover:border-foreground"
      }`}
    >
      {children}
    </button>
  );
}

export default function OrganizerNotifications({ eventId }: { eventId: string }) {
  const [eventName, setEventName] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<StaffActivityPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  /** Mốc "đã xem" lúc mở trang; thông báo sau mốc này hiện nhãn "Mới" trong suốt lượt xem. */
  const [seenBefore, setSeenBefore] = useState<number | null>(null);
  const seenLoaded = useRef(false);
  const requestId = useRef(0);

  useEffect(() => {
    let cancelled = false;
    getEventById(eventId)
      .then((event) => {
        if (!cancelled) setEventName(event.name);
      })
      .catch(() => {
        /* Tên giải chỉ để hiển thị; danh sách vẫn tải được. */
      });
    return () => {
      cancelled = true;
    };
  }, [eventId]);

  /** Spinner only for a manual refresh; the 30-second refresh runs quietly. */
  const load = useCallback(async () => {
    const id = ++requestId.current;
    try {
      const result = await listStaffActivity(eventId, {
        group: filter === "all" ? undefined : filter,
        search,
        page,
        pageSize: PAGE_SIZE,
      });
      if (id !== requestId.current) return;
      if (!seenLoaded.current) {
        seenLoaded.current = true;
        setSeenBefore(readSeen(eventId));
      }
      // Dùng giờ máy chủ để "x phút trước" không lệch khi đồng hồ máy BTC sai.
      const serverNow = ms(result.serverNowUtc);
      writeSeen(eventId, Number.isFinite(serverNow) ? serverNow : Date.now());
      setData(result);
      setError(null);
      setNow(Number.isFinite(serverNow) ? serverNow : Date.now());
    } catch (e) {
      if (id !== requestId.current) return;
      setError(getApiErrorMessage(e, "Không tải được thông báo nhân sự."));
    } finally {
      if (id === requestId.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [eventId, filter, search, page]);

  useEffect(() => {
    // First load right away, then every 30 s while the tab is visible.
    const first = window.setTimeout(() => void load(), 0);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, REFRESH_MS);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [load]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const refresh = () => {
    setRefreshing(true);
    void load();
  };

  const changeFilter = (next: Filter) => {
    if (next === filter) return;
    setFilter(next);
    setPage(1);
  };

  const isNew = useCallback(
    (item: StaffActivity) => seenBefore != null && ms(item.occurredAtUtc) > seenBefore,
    [seenBefore],
  );

  const groups = useMemo(() => {
    const result: { key: string; label: string; items: StaffActivity[] }[] = [];
    for (const item of data?.items ?? []) {
      const key = dayKey(item.occurredAtUtc);
      const last = result[result.length - 1];
      if (last?.key === key) last.items.push(item);
      else result.push({ key, label: dayLabel(item.occurredAtUtc, now), items: [item] });
    }
    return result;
  }, [data, now]);

  const newCount = data?.items.filter(isNew).length ?? 0;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <div className={`${PAGE_SHELL} space-y-5 py-1`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Thông báo nhân sự & sự cố</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-foreground">
            {eventName || "Giải của bạn"}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Ai làm gì, lúc nào: nhân sự rời hoặc quay lại vùng hoạt động, các báo cáo gửi từ app RaceDay Staff và
            xe chốt đoàn tới checkpoint (VĐV chưa qua checkpoint đó được chuyển DNF).
            Trang chỉ để theo dõi — hãy liên hệ nhân sự qua kênh nhắn tin của ban tổ chức. Tự cập nhật mỗi 30 giây.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {data ? (
            <span className="text-xs text-muted-foreground">Cập nhật {clock(data.serverNowUtc)}</span>
          ) : null}
          <button
            type="button"
            onClick={refresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-xs font-bold hover:bg-muted disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} strokeWidth={ICON_STROKE} aria-hidden /> Làm mới
          </button>
        </div>
      </div>

      {data && (newCount > 0 || data.currentlyOutsideCount > 0) ? (
        <div role="status" className="flex flex-wrap gap-2 text-sm font-semibold">
          {newCount > 0 ? (
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-foreground px-3 py-1.5 text-foreground">
              <Bell className="h-4 w-4" strokeWidth={ICON_STROKE} aria-hidden /> {newCount} thông báo mới từ lần xem trước
            </span>
          ) : null}
          {data.currentlyOutsideCount > 0 ? (
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-1.5 text-foreground">
              <LogOut className="h-4 w-4" strokeWidth={ICON_STROKE} aria-hidden /> {data.currentlyOutsideCount} nhân sự đang ở ngoài vùng hoạt động
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <FilterButton active={filter === "all"} onClick={() => changeFilter("all")}>
          Tất cả ({(data?.zoneCount ?? 0) + (data?.reportCount ?? 0) + (data?.broomCount ?? 0)})
        </FilterButton>
        <FilterButton active={filter === "Zone"} onClick={() => changeFilter("Zone")}>
          Rời / quay lại vùng ({data?.zoneCount ?? 0})
        </FilterButton>
        <FilterButton active={filter === "Report"} onClick={() => changeFilter("Report")}>
          Báo cáo sự cố ({data?.reportCount ?? 0})
        </FilterButton>
        <FilterButton active={filter === "Broom"} onClick={() => changeFilter("Broom")}>
          Xe chốt đoàn ({data?.broomCount ?? 0})
        </FilterButton>
        <label className="relative ml-auto w-full sm:w-72">
          <span className="sr-only">Tìm thông báo</span>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            strokeWidth={ICON_STROKE}
            aria-hidden
          />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Tên, vai trò, vùng, mô tả…"
            className="h-11 rounded-xl pl-9"
          />
        </label>
      </div>

      {error ? (
        <div role="alert" className="rounded-xl border border-foreground px-4 py-3 text-sm font-bold text-foreground">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="flex min-h-[30vh] items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin text-foreground" strokeWidth={ICON_STROKE} aria-hidden />
          Đang tải thông báo nhân sự…
        </div>
      ) : !data || data.items.length === 0 ? (
        <div className="rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          {search
            ? "Không có thông báo khớp từ khóa."
            : filter === "Zone"
              ? "Chưa có nhân sự nào rời vùng hoạt động."
              : filter === "Report"
                ? "Chưa có báo cáo sự cố nào."
                : filter === "Broom"
                  ? "Xe chốt đoàn chưa tới checkpoint nào."
                  : "Chưa có thông báo nào từ nhân sự."}
        </div>
      ) : (
        <>
          <div className="space-y-4">
            {groups.map((group) => (
              <section key={group.key} aria-label={group.label}>
                <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground first-letter:uppercase">
                  {group.label}
                </h2>
                <ol className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm">
                  {group.items.map((item) => (
                    <FeedItem key={item.id} item={item} now={now} isNew={isNew(item)} />
                  ))}
                </ol>
              </section>
            ))}
          </div>
          <Pagination
            page={data.page}
            totalPages={totalPages}
            totalItems={data.total}
            pageSize={data.pageSize}
            onChange={setPage}
            disabled={refreshing}
          />
        </>
      )}
    </div>
  );
}
