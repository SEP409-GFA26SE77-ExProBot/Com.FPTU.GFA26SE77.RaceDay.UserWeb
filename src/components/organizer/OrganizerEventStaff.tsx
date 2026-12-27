"use client";
import { useOrganizerErrorState } from "@/lib/use-organizer-error-state";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CircleCheck,
  ClipboardCheck,
  Copy,
  Loader2,
  QrCode,
  RefreshCw,
  Search,
  UserMinus,
  UserPlus,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  assignEventStaffStation,
  listEventStaff,
  listStaffMapData,
  revokeEventStaff,
} from "@/api/event-staff";
import type {
  EventStaffMemberDto,
  EventStaffRole,
  StaffDistanceOption,
  StaffRouteDto,
  StaffStationDto,
} from "@/dto/event-staff.dto";
import { memberStationIds, toStationItems } from "@/dto/event-staff.dto";
import { getApiErrorMessage } from "@/lib/error";
import { memberDistanceId, staffDistances } from "@/lib/event-staff-stations";
import {
  STAFF_ROLE_LABELS,
  staffCoverageGaps,
  isInternalStaffEmail,
  organizerStaffHref,
} from "@/lib/organizer-staff";
import StaffCheckInQrDialog from "@/components/organizer/StaffCheckInQrDialog";
import StaffDistanceAssignment from "@/components/organizer/StaffDistanceAssignment";
import StaffCheckInPanel from "@/components/organizer/StaffCheckInPanel";
import StaffAssignDialog from "@/components/organizer/StaffAssignDialog";
import EventStaffLockBanner from "@/components/organizer/EventStaffLockBanner";
import { useEventStaffLock } from "@/lib/use-event-staff-lock";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PAGE_SHELL } from "@/lib/page-shell";
import { cn } from "@/lib/utils";
import { toastError, toastSuccess } from "@/lib/toast";

const StaffAssignmentMap = dynamic(
  () => import("@/components/organizer/StaffAssignmentMap"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full min-h-[320px] items-center justify-center rounded-2xl border border-border/60 bg-muted/30 text-sm text-muted-foreground">
        Đang tải bản đồ…
      </div>
    ),
  }
);

const ROLE_TABS: EventStaffRole[] = ["race-staff", "photographer"];

type StaffView = "assign" | "check-in";
const VIEW_TABS: { id: StaffView; label: string; icon: LucideIcon }[] = [
  { id: "assign", label: "Phân công", icon: Users },
  { id: "check-in", label: "Check-in nhân sự", icon: ClipboardCheck },
];

/** Bộ lọc cự ly: mọi nhân sự, nhân sự ở 1 cự ly, hoặc nhân sự chưa gán cự ly. */
const ALL_DISTANCES = "all";
const NO_DISTANCE = "none";

/** Badge trên dòng nhân sự: tài khoản khoá / chưa đăng nhập / đang hoạt động. */
function accountBadge(m: EventStaffMemberDto) {
  if (!m.userId) {
    return {
      label: "Chưa có tài khoản",
      className: "border-amber-300 bg-amber-50 text-amber-800",
    };
  }
  if (m.accountLocked) {
    return {
      label: "Đã khoá",
      className: "border-red-300 bg-red-50 text-red-700",
    };
  }
  if (m.status === "invited") {
    return {
      label: "Chưa đăng nhập",
      className: "border-sky-300 bg-sky-50 text-sky-800",
    };
  }
  return {
    label: "Đang hoạt động",
    className: "border-emerald-500/30 bg-emerald-500/15 text-emerald-800",
  };
}

type RoleCounts = Record<EventStaffRole, number>;
const emptyCounts = (): RoleCounts => ({ "race-staff": 0, photographer: 0 });

/** Một dòng "vai trò — số lượng" trong ô cự ly; `required` = cự ly thật, cần ≥ 1 người mỗi vai trò. */
function CoverageLine({
  label,
  count,
  required,
}: {
  label: string;
  count: number;
  required: boolean;
}) {
  const missing = required && count === 0;
  return (
    <span
      className={cn(
        "flex items-center justify-between gap-2",
        missing ? "text-amber-800" : "text-muted-foreground"
      )}
    >
      <span className="inline-flex min-w-0 items-center gap-1.5">
        {required ? (
          missing ? (
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden />
          ) : (
            <CircleCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden />
          )
        ) : null}
        <span className="truncate">{label}</span>
      </span>
      <span className="shrink-0 font-semibold tabular-nums">
        {count}
        {missing ? <span className="sr-only"> (thiếu)</span> : null}
      </span>
    </span>
  );
}

/**
 * Nhân sự của một giải: chỉ phân công (thêm theo email, đổi vị trí, gỡ khỏi giải).
 * Hồ sơ, mật khẩu và khoá tài khoản quản lý ở trang Nhân sự của tôi (/my-events/staff).
 */
export default function OrganizerEventStaff({ eventId }: { eventId: string }) {
  const [role, setRole] = useState<EventStaffRole>("race-staff");
  const [members, setMembers] = useState<EventStaffMemberDto[]>([]);
  const [allMembers, setAllMembers] = useState<EventStaffMemberDto[]>([]);
  const [stations, setStations] = useState<StaffStationDto[]>([]);
  const [routes, setRoutes] = useState<StaffRouteDto[]>([]);
  const [eventDistances, setEventDistances] = useState<StaffDistanceOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useOrganizerErrorState();
  // Giải đã bắt đầu: khoá thêm / đổi vị trí / gỡ nhân sự (BE cũng chặn).
  const staffLock = useEventStaffLock(eventId);

  const [assignOpen, setAssignOpen] = useState(false);
  const [checkInQrOpen, setCheckInQrOpen] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<EventStaffMemberDto | null>(
    null
  );
  const [selectedMapStationId, setSelectedMapStationId] = useState<
    string | null
  >(null);
  const [memberQuery, setMemberQuery] = useState("");
  const [distanceFilter, setDistanceFilter] = useState<string>(ALL_DISTANCES);
  const [view, setView] = useState<StaffView>("assign");

  const loadVersion = useRef(0);
  const load = useCallback(async () => {
    const version = ++loadVersion.current;
    setError(null);
    try {
      const [list, mapData] = await Promise.all([
        listEventStaff(eventId),
        listStaffMapData(eventId, role),
      ]);
      if (loadVersion.current !== version) return;
      const current = list.filter((m) => m.status !== "revoked");
      setAllMembers(current);
      setMembers(current.filter((m) => m.role === role));
      setStations(mapData.stations);
      setRoutes(mapData.routes);
      setEventDistances(mapData.distances);
    } catch (e) {
      if (loadVersion.current !== version) return;
      setError(getApiErrorMessage(e, "Không tải được nhân sự."));
      setMembers([]);
      setAllMembers([]);
    } finally {
      if (loadVersion.current === version) setLoading(false);
    }
  }, [eventId, role, setError]);

  useEffect(() => {
    setLoading(true);
    void load();
    return () => {
      loadVersion.current += 1;
    };
  }, [load]);

  /** Lưu cự ly + vị trí (ids[0] = vị trí chính, còn lại = vị trí phụ của Photographer). */
  const onAssign = async (memberId: string, distanceId: string | null, ids: string[]) => {
    const items = toStationItems(ids, stations);
    setBusy(true);
    try {
      await assignEventStaffStation(eventId, {
        memberId,
        distanceId,
        stationId: items[0]?.stationId ?? null,
        stationLabel: items[0]?.stationLabel ?? null,
        stations: items,
      });
      toastSuccess("Đã cập nhật vị trí. Nhân sự sẽ nhận email thông báo.");
      await load();
    } catch (e) {
      toastError(e, "Đổi vị trí thất bại.");
      void staffLock.refresh();
    } finally {
      setBusy(false);
    }
  };

  const confirmRevoke = async () => {
    if (!revokeTarget) return;
    setBusy(true);
    try {
      await revokeEventStaff(eventId, revokeTarget.id);
      toastSuccess(`Đã gỡ ${revokeTarget.fullName} khỏi giải.`);
      setRevokeTarget(null);
      await load();
    } catch (e) {
      toastError(e, "Gỡ khỏi giải thất bại.");
      void staffLock.refresh();
    } finally {
      setBusy(false);
    }
  };

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toastSuccess(`Đã sao chép ${label}.`);
    } catch {
      toastError(null, "Không sao chép được — hãy bôi đen copy thủ công.");
    }
  };

  const switchRole = (id: EventStaffRole) => {
    if (id === role) return;
    setLoading(true);
    setStations([]);
    setSelectedMapStationId(null);
    setRole(id);
  };

  // Mọi cự ly của giải (kể cả cự ly chưa vẽ bản đồ); dự phòng: cự ly có điểm / lộ trình.
  const distances = useMemo(
    () => (eventDistances.length ? eventDistances : staffDistances(stations, routes)),
    [eventDistances, stations, routes]
  );
  // Cự ly đã chọn không còn (đổi vai trò / đang tải) → xem tất cả, giữ lựa chọn để quay lại khi có.
  const activeFilter =
    distanceFilter === ALL_DISTANCES ||
    distanceFilter === NO_DISTANCE ||
    distances.some((d) => d.id === distanceFilter)
      ? distanceFilter
      : ALL_DISTANCES;
  const activeDistance = distances.find((d) => d.id === activeFilter) ?? null;

  /** Cự ly của mọi nhân sự (cả hai vai trò). */
  const memberDistance = useMemo(() => {
    const byId = new Map<string, string | null>();
    for (const m of allMembers) {
      byId.set(m.id, memberDistanceId(m, stations));
    }
    return byId;
  }, [allMembers, stations]);

  const matchesDistance = useCallback(
    (m: EventStaffMemberDto) => {
      if (activeFilter === ALL_DISTANCES) return true;
      const d = memberDistance.get(m.id) ?? null;
      return activeFilter === NO_DISTANCE ? !d : d === activeFilter;
    },
    [activeFilter, memberDistance]
  );

  /** Số nhân sự theo cự ly và vai trò (khoá NO_DISTANCE = chưa gán cự ly). */
  const coverage = useMemo(() => {
    const byDistance = new Map<string, RoleCounts>();
    const total = emptyCounts();
    for (const m of allMembers) {
      const key = memberDistance.get(m.id) ?? NO_DISTANCE;
      const counts = byDistance.get(key) ?? emptyCounts();
      counts[m.role] += 1;
      byDistance.set(key, counts);
      total[m.role] += 1;
    }
    return { byDistance, total };
  }, [allMembers, memberDistance]);

  const roleCounts = useMemo(() => {
    const counts = emptyCounts();
    for (const m of allMembers) if (matchesDistance(m)) counts[m.role] += 1;
    return counts;
  }, [allMembers, matchesDistance]);

  const distanceMembers = useMemo(
    () => members.filter(matchesDistance),
    [members, matchesDistance]
  );

  const pickDistance = (id: string) => {
    setDistanceFilter(id);
    setSelectedMapStationId(null);
  };

  const filteredMembers = useMemo(() => {
    const q = memberQuery.trim().toLowerCase();
    if (!q) return distanceMembers;
    return distanceMembers.filter(
      (m) =>
        m.fullName.toLowerCase().includes(q) ||
        (m.username || "").toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        (m.stationLabel || "").toLowerCase().includes(q) ||
        (m.phone || "").includes(q)
    );
  }, [distanceMembers, memberQuery]);

  const roleLabel = STAFF_ROLE_LABELS[role];

  // Điều kiện gửi duyệt: tính trên cả hai vai trò (allMembers).
  const coverageGaps = useMemo(
    () =>
      staffCoverageGaps(eventDistances, allMembers, (m) =>
        memberDistanceId(m, stations)
      ),
    [eventDistances, allMembers, stations]
  );

  const distanceTiles = [
    {
      id: ALL_DISTANCES,
      name: "Tất cả cự ly",
      counts: coverage.total,
      required: false,
    },
    ...distances.map((d) => ({
      id: d.id,
      name: d.name,
      counts: coverage.byDistance.get(d.id) ?? emptyCounts(),
      required: true,
    })),
    ...(coverage.byDistance.has(NO_DISTANCE) || activeFilter === NO_DISTANCE
      ? [
          {
            id: NO_DISTANCE,
            name: "Chưa gán cự ly",
            counts: coverage.byDistance.get(NO_DISTANCE) ?? emptyCounts(),
            required: false,
          },
        ]
      : []),
  ];

  const scopeLabel = activeDistance
    ? activeDistance.name
    : activeFilter === NO_DISTANCE
      ? "Chưa gán cự ly"
      : "Tất cả cự ly";

  const canAdd = !staffLock.locked;

  return (
    <div className={`${PAGE_SHELL} space-y-6 py-1`}>
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0 max-w-2xl">
          <h1 className="text-2xl font-extrabold tracking-tight">
            Phân công nhân sự
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Gán cự ly và vị trí cho nhân viên giải và nhiếp ảnh gia. Hồ sơ, mật
            khẩu và khoá tài khoản quản lý tại{" "}
            <Link
              href="/my-events/staff"
              className="font-semibold text-orange-700 underline-offset-2 hover:underline"
            >
              Nhân sự của tôi
            </Link>
            .
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {view === "assign" ? (
            <button
              type="button"
              onClick={() => void load()}
              aria-label="Làm mới danh sách nhân sự"
              title="Làm mới"
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50 sm:h-9 sm:w-9"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setCheckInQrOpen(true)}
            className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 text-sm font-semibold transition-colors duration-150 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50 sm:h-9"
          >
            <QrCode className="h-4 w-4 text-orange-600" /> QR check-in
          </button>
          <button
            type="button"
            onClick={() => setAssignOpen(true)}
            disabled={!canAdd}
            title={canAdd ? undefined : "Giải đã bắt đầu, không thêm nhân sự được nữa"}
            className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-gradient-to-r from-orange-500 to-red-600 px-4 text-sm font-bold text-white shadow-sm transition-colors duration-150 hover:from-orange-400 hover:to-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 sm:h-9"
          >
            <UserPlus className="h-4 w-4" /> Thêm nhân sự
          </button>
        </div>
      </header>

      <StaffCheckInQrDialog eventId={eventId} open={checkInQrOpen} onOpenChange={setCheckInQrOpen} />

      <StaffAssignDialog
        open={assignOpen}
        onOpenChange={setAssignOpen}
        eventId={eventId}
        eventMembers={allMembers}
        distanceId={activeDistance?.id ?? null}
        onAssigned={(member) => {
          if (member.role !== role) {
            setLoading(true);
            setStations([]);
            setRole(member.role);
          } else {
            void load();
          }
        }}
      />

      <div
        role="tablist"
        aria-label="Chế độ xem"
        className="-mt-2 flex gap-5 border-b border-border"
      >
        {VIEW_TABS.map((tab) => {
          const active = view === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setView(tab.id)}
              className={cn(
                "-mb-px inline-flex h-11 shrink-0 items-center gap-1.5 border-b-2 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50",
                active
                  ? "border-orange-500 text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              <tab.icon
                className={cn("h-4 w-4", active ? "text-orange-600" : "")}
              />
              {tab.label}
            </button>
          );
        })}
      </div>

      {view === "check-in" ? (
        <StaffCheckInPanel
          eventId={eventId}
          members={allMembers}
          distances={distances}
        />
      ) : (
        <>
          {staffLock.locked ? <EventStaffLockBanner reason={staffLock.reason} /> : null}

          {error ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              <span>{error}</span>
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  void load();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-bold text-red-800 hover:bg-red-100"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Thử lại
              </button>
            </div>
          ) : null}

          {/* Độ phủ theo cự ly: vừa là điều kiện gửi duyệt, vừa là bộ lọc danh sách + bản đồ. */}
          <section aria-labelledby="staff-coverage-heading" className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h2 id="staff-coverage-heading" className="text-base font-bold">
                Độ phủ theo cự ly
              </h2>
              {!loading && distances.length > 0 ? (
                coverageGaps.length > 0 ? (
                  <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-800">
                    <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden />
                    Còn {coverageGaps.length}/{distances.length} cự ly thiếu nhân sự
                  </p>
                ) : (
                  <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
                    <CircleCheck className="h-4 w-4" aria-hidden />
                    Đủ nhân sự để gửi duyệt
                  </p>
                )
              ) : null}
            </div>
            <p className="text-sm text-muted-foreground">
              Mỗi cự ly cần ít nhất 1 {STAFF_ROLE_LABELS["race-staff"].toLowerCase()} và
              1 {STAFF_ROLE_LABELS.photographer.toLowerCase()} mới gửi duyệt được. Chọn một
              cự ly để lọc danh sách và bản đồ.
            </p>

            {loading && distances.length === 0 ? (
              <div className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] sm:overflow-visible sm:px-0 sm:pb-0">
                {Array.from({ length: 4 }, (_, i) => (
                  <Skeleton key={i} className="h-[5.25rem] w-[10.5rem] shrink-0 rounded-xl sm:w-auto" />
                ))}
              </div>
            ) : distances.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border px-4 py-3 text-sm text-muted-foreground">
                Giải chưa có cự ly. Thêm cự ly ở hồ sơ giải trước khi phân công nhân sự.
              </p>
            ) : (
              <div className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] sm:overflow-visible sm:px-0 sm:pb-0">
                {distanceTiles.map((tile) => {
                  const active = activeFilter === tile.id;
                  return (
                    <button
                      key={tile.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => pickDistance(tile.id)}
                      className={cn(
                        "relative flex w-[10.5rem] shrink-0 snap-start flex-col gap-2 rounded-xl border px-3 py-2.5 text-left sm:w-auto sm:min-w-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50",
                        active
                          ? "border-orange-400 bg-orange-50 shadow-sm"
                          : "border-border bg-card hover:border-orange-300 hover:bg-orange-50/40"
                      )}
                    >
                      <span
                        className={cn(
                          "break-words text-sm font-bold leading-snug",
                          active ? "text-orange-800" : "text-foreground"
                        )}
                        title={tile.name}
                      >
                        {tile.name}
                      </span>
                      <span className="space-y-0.5 text-xs">
                        {ROLE_TABS.map((r) => (
                          <CoverageLine
                            key={r}
                            label={STAFF_ROLE_LABELS[r]}
                            count={tile.counts[r]}
                            required={tile.required}
                          />
                        ))}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Danh sách (việc chính) bên trái, bản đồ tham chiếu dính bên phải trên màn rộng. */}
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(360px,34%)]">
            <section
              aria-labelledby="staff-list-heading"
              className="@container min-w-0 overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm"
            >
              <div className="space-y-3 border-b border-border/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 id="staff-list-heading" className="text-base font-bold">
                    Danh sách nhân sự
                    <span className="font-medium text-muted-foreground"> · {scopeLabel}</span>
                  </h2>
                  <div
                    role="group"
                    aria-label="Vai trò"
                    className="flex w-full rounded-xl bg-muted p-1 sm:inline-flex sm:w-auto"
                  >
                    {ROLE_TABS.map((id) => {
                      const active = role === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => switchRole(id)}
                          className={cn(
                            "inline-flex h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm font-semibold sm:h-9 sm:flex-none transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50",
                            active
                              ? "bg-card text-foreground shadow-sm"
                              : "text-muted-foreground hover:text-foreground"
                          )}
                        >
                          {STAFF_ROLE_LABELS[id]}
                          <span
                            className={cn(
                              "rounded-full px-1.5 text-xs tabular-nums",
                              active ? "bg-orange-100 text-orange-800" : "bg-background"
                            )}
                          >
                            {roleCounts[id]}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="relative">
                  <label htmlFor="staff-search" className="sr-only">
                    Tìm nhân sự
                  </label>
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    id="staff-search"
                    type="search"
                    value={memberQuery}
                    onChange={(e) => setMemberQuery(e.target.value)}
                    placeholder="Tìm theo tên, email, SĐT hoặc vị trí…"
                    className="h-10 w-full rounded-xl border border-border bg-background pl-9 pr-9 text-sm outline-none transition-colors focus:border-orange-500/60 focus:ring-2 focus:ring-orange-500/20"
                  />
                  {memberQuery ? (
                    <button
                      type="button"
                      onClick={() => setMemberQuery("")}
                      aria-label="Xoá từ khoá"
                      className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  ) : null}
                </div>
              </div>

              {loading ? (
                <ul aria-label="Đang tải nhân sự" className="divide-y divide-border/60">
                  {Array.from({ length: 3 }, (_, i) => (
                    <li key={i} className="flex gap-3 p-4">
                      <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-40" />
                        <Skeleton className="h-3 w-56" />
                        <Skeleton className="h-10 w-full rounded-xl" />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : filteredMembers.length === 0 ? (
                <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-orange-50 text-orange-600">
                    <Users className="h-5 w-5" />
                  </span>
                  <p className="max-w-sm text-sm text-muted-foreground">
                    {members.length === 0 ? (
                      <>Chưa có {roleLabel.toLowerCase()} nào cho giải này. Thêm nhân sự để bắt đầu phân công cự ly và vị trí.</>
                    ) : distanceMembers.length === 0 ? (
                      activeDistance ? (
                        <>Chưa có {roleLabel.toLowerCase()} được phân công ở cự ly {activeDistance.name}.</>
                      ) : (
                        <>Mọi {roleLabel.toLowerCase()} đều đã được gán cự ly.</>
                      )
                    ) : (
                      <>Không có {roleLabel.toLowerCase()} khớp “{memberQuery.trim()}”.</>
                    )}
                  </p>
                  {members.length > 0 && distanceMembers.length > 0 ? (
                    <Button type="button" variant="outline" size="sm" onClick={() => setMemberQuery("")}>
                      Xoá từ khoá
                    </Button>
                  ) : canAdd ? (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setAssignOpen(true)}
                      className="bg-orange-600 text-white hover:bg-orange-700"
                    >
                      <UserPlus /> Thêm nhân sự
                    </Button>
                  ) : null}
                </div>
              ) : (
                <ul className="divide-y divide-border/60">
                  {filteredMembers.map((m) => {
                    const ids = memberStationIds(m);
                    const mapSelected =
                      !!selectedMapStationId && ids.includes(selectedMapStationId);
                    const badge = accountBadge(m);
                    const contact =
                      [
                        m.email && !isInternalStaffEmail(m.email) ? m.email : null,
                        m.phone || null,
                      ]
                        .filter(Boolean)
                        .join(" · ") || "Chưa có email / SĐT";
                    return (
                      <li
                        key={m.id}
                        className={cn(
                          "grid gap-x-6 gap-y-3 p-4 transition-colors @xl:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]",
                          mapSelected && "bg-orange-50/70"
                        )}
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                            {m.organizerStaffId ? (
                              <Link
                                href={organizerStaffHref(m.organizerStaffId)}
                                className="min-w-0 truncate text-sm font-bold underline-offset-2 hover:text-orange-700 hover:underline"
                                title="Xem hồ sơ nhân sự"
                              >
                                {m.fullName}
                              </Link>
                            ) : (
                              <p className="min-w-0 truncate text-sm font-bold">{m.fullName}</p>
                            )}
                            <span
                              className={`inline-flex shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badge.className}`}
                            >
                              {badge.label}
                            </span>
                          </div>
                          {m.username ? (
                            <p className="flex min-w-0 items-center gap-0.5 text-xs">
                              <span className="truncate font-mono font-semibold text-foreground">
                                @{m.username}
                              </span>
                              <button
                                type="button"
                                onClick={() => void copyText(m.username!, "tên đăng nhập")}
                                aria-label={`Sao chép tên đăng nhập ${m.username}`}
                                title="Sao chép tên đăng nhập"
                                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </button>
                            </p>
                          ) : null}
                          <p className="break-words text-xs text-muted-foreground">{contact}</p>
                          <button
                            type="button"
                            disabled={busy || staffLock.locked}
                            onClick={() => setRevokeTarget(m)}
                            className="-ml-2 inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/40 disabled:opacity-40"
                          >
                            <UserMinus className="h-3.5 w-3.5" /> Gỡ khỏi giải
                          </button>
                        </div>

                        <StaffDistanceAssignment
                          role={m.role}
                          distanceId={memberDistance.get(m.id) ?? null}
                          stationIds={ids}
                          stations={stations}
                          distances={distances}
                          disabled={busy || staffLock.locked}
                          onSave={(distanceId, next) => void onAssign(m.id, distanceId, next)}
                        />

                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section
              aria-labelledby="staff-map-heading"
              className="flex min-w-0 flex-col gap-3 rounded-2xl border border-border/60 bg-card p-4 shadow-sm xl:sticky xl:top-24"
            >
              <h2 id="staff-map-heading" className="text-base font-bold">
                Bản đồ phân bổ
                <span className="font-medium text-muted-foreground"> · {roleLabel}</span>
              </h2>
              <div className="h-[420px] xl:h-[min(calc(100dvh-11rem),640px)]">
                <StaffAssignmentMap
                  role={role}
                  stations={stations}
                  routes={routes}
                  members={members}
                  distanceId={activeDistance?.id ?? null}
                  selectedStationId={selectedMapStationId}
                  onSelectStation={setSelectedMapStationId}
                />
              </div>
            </section>
          </div>
        </>
      )}

      <Dialog
        open={!!revokeTarget}
        onOpenChange={(next) => {
          if (!next && !busy) setRevokeTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Gỡ nhân sự khỏi giải?</DialogTitle>
            <DialogDescription>
              <span className="font-semibold text-foreground">
                {revokeTarget?.fullName}
              </span>{" "}
              sẽ không còn được phân công ở giải này và nhận email thông báo. Hồ sơ và tài
              khoản vẫn giữ trong danh sách Nhân sự của tôi.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => setRevokeTarget(null)}
            >
              Huỷ
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={busy}
              onClick={() => void confirmRevoke()}
            >
              {busy ? <Loader2 className="animate-spin" /> : <UserMinus />}
              Gỡ khỏi giải
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
