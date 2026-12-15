"use client";
import { useOrganizerErrorState } from "@/lib/use-organizer-error-state";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Copy,
  Loader2,
  MapPin,
  QrCode,
  RefreshCw,
  Search,
  UserMinus,
  UserPlus,
  Users,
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
  StaffRouteDto,
  StaffStationDto,
} from "@/dto/event-staff.dto";
import { memberStationIds, toStationItems } from "@/dto/event-staff.dto";
import { getApiErrorMessage } from "@/lib/error";
import {
  STAFF_ROLE_LABELS,
  isInternalStaffEmail,
  organizerStaffHref,
} from "@/lib/organizer-staff";
import StaffCheckInQrDialog from "@/components/organizer/StaffCheckInQrDialog";
import StationPicker from "@/components/organizer/StaffStationPicker";
import StaffAssignDialog from "@/components/organizer/StaffAssignDialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { PAGE_SHELL } from "@/lib/page-shell";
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

/** Badge trên card: tài khoản khoá / chưa đăng nhập / đang hoạt động. */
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
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useOrganizerErrorState();

  const [assignOpen, setAssignOpen] = useState(false);
  const [checkInQrOpen, setCheckInQrOpen] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<EventStaffMemberDto | null>(
    null
  );
  const [selectedMapStationId, setSelectedMapStationId] = useState<
    string | null
  >(null);
  const [memberQuery, setMemberQuery] = useState("");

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

  const onAssign = async (memberId: string, next: string | string[]) => {
    const ids = Array.isArray(next) ? next.slice(0, 1) : next ? [next] : [];
    const items = toStationItems(ids, stations);
    setBusy(true);
    try {
      await assignEventStaffStation(eventId, {
        memberId,
        stationId: items[0]?.stationId ?? null,
        stationLabel: items[0]?.stationLabel ?? null,
        stations: items,
      });
      toastSuccess("Đã cập nhật vị trí. Nhân sự sẽ nhận email thông báo.");
      await load();
    } catch (e) {
      toastError(e, "Đổi vị trí thất bại.");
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

  const filteredMembers = useMemo(() => {
    const q = memberQuery.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.fullName.toLowerCase().includes(q) ||
        (m.username || "").toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        (m.stationLabel || "").toLowerCase().includes(q) ||
        (m.phone || "").includes(q)
    );
  }, [members, memberQuery]);

  const roleLabel = STAFF_ROLE_LABELS[role];

  return (
    <div className={`${PAGE_SHELL} space-y-4 py-1`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-orange-500">
            Nhân sự giải
          </p>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-extrabold tracking-tight">
            <Users className="h-6 w-6 text-orange-500" />
            Phân công nhân sự
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Hồ sơ, mật khẩu và khoá tài khoản quản lý tại{" "}
            <Link
              href="/my-events/staff"
              className="font-semibold text-orange-700 hover:underline"
            >
              Nhân sự của tôi
            </Link>
            .
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-xs font-bold transition-colors duration-150 hover:bg-muted-foreground/10 active:scale-95"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Làm mới
          </button>
          <button
            type="button"
            onClick={() => setCheckInQrOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-orange-500/40 px-3 py-2 text-xs font-bold text-orange-600 transition-colors duration-150 hover:bg-orange-500/10 active:scale-95"
          >
            <QrCode className="h-3.5 w-3.5" /> QR check-in nhân sự
          </button>
          <button
            type="button"
            onClick={() => setAssignOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-orange-500 to-red-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition-colors duration-150 hover:from-orange-400 hover:to-red-500 active:scale-95"
          >
            <UserPlus className="h-3.5 w-3.5" /> Thêm nhân sự
          </button>
        </div>
      </div>

      <StaffCheckInQrDialog eventId={eventId} open={checkInQrOpen} onOpenChange={setCheckInQrOpen} />

      <StaffAssignDialog
        open={assignOpen}
        onOpenChange={setAssignOpen}
        eventId={eventId}
        eventMembers={allMembers}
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

      <div className="flex flex-wrap gap-1 border-b border-border/60 pb-px">
        {ROLE_TABS.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              if (id === role) return;
              setLoading(true);
              setStations([]);
              setSelectedMapStationId(null);
              setRole(id);
            }}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              role === id
                ? "bg-orange-500/15 text-orange-600"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {STAFF_ROLE_LABELS[id]}
          </button>
        ))}
      </div>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <section className="space-y-3 rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold">
              {roleLabel} trong giải ({members.length})
            </h2>
            <div className="relative min-w-[10rem] flex-1 sm:max-w-[14rem]">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                value={memberQuery}
                onChange={(e) => setMemberQuery(e.target.value)}
                placeholder="Tìm tên / email…"
                className="w-full rounded-xl border border-border bg-background py-1.5 pl-8 pr-3 text-xs outline-none focus:border-orange-500/50"
              />
            </div>
          </div>

          {loading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-orange-500" />
              Đang tải…
            </div>
          ) : filteredMembers.length === 0 ? (
            <div className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">
              {members.length === 0 ? (
                <>
                  Chưa có {roleLabel.toLowerCase()} cho giải này. Bấm{" "}
                  <span className="font-semibold text-foreground">
                    Thêm nhân sự
                  </span>{" "}
                  và nhập email để phân công.
                </>
              ) : (
                "Không có nhân sự khớp từ khoá."
              )}
            </div>
          ) : (
            <ul className="max-h-[min(60vh,560px)] space-y-2 overflow-y-auto pr-1">
              {filteredMembers.map((m) => {
                const ids = memberStationIds(m);
                const mapSelected =
                  !!selectedMapStationId &&
                  ids.includes(selectedMapStationId);
                const badge = accountBadge(m);
                return (
                  <li
                    key={m.id}
                    className={`rounded-2xl border p-3 shadow-sm transition ${
                      mapSelected
                        ? "border-orange-400 bg-orange-50/60"
                        : "border-border/60 bg-background"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        {m.organizerStaffId ? (
                          <Link
                            href={organizerStaffHref(m.organizerStaffId)}
                            className="block truncate text-sm font-bold hover:text-orange-700 hover:underline"
                            title="Xem hồ sơ nhân sự"
                          >
                            {m.fullName}
                          </Link>
                        ) : (
                          <p className="truncate text-sm font-bold">{m.fullName}</p>
                        )}
                        {m.username ? (
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center rounded-md border border-orange-200 bg-orange-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-orange-800">
                              @{m.username}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                void copyText(m.username!, "tên đăng nhập")
                              }
                              className="inline-flex items-center gap-1 rounded border border-border px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
                              title="Sao chép tên đăng nhập"
                            >
                              <Copy className="h-2.5 w-2.5" />
                              Copy
                            </button>
                          </div>
                        ) : null}
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          {[
                            m.email && !isInternalStaffEmail(m.email)
                              ? m.email
                              : null,
                            m.phone || null,
                          ]
                            .filter(Boolean)
                            .join(" · ") || "Chưa có email / SĐT"}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </div>

                    <div className="mt-2">
                      <p className="mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                        <MapPin className="h-3 w-3" /> Vị trí trong giải
                      </p>
                      <StationPicker
                        value={ids[0] || ""}
                        stations={stations}
                        disabled={busy}
                        compact
                        onChange={(next) => void onAssign(m.id, next)}
                      />
                    </div>

                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setRevokeTarget(m)}
                        className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-40"
                      >
                        <UserMinus className="h-3 w-3" /> Gỡ khỏi giải
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm lg:sticky lg:top-4">
          <div className="mb-3">
            <h2 className="text-sm font-bold">Bản đồ phân bổ</h2>
          </div>
          <div className="h-[min(70vh,640px)]">
            <StaffAssignmentMap
              role={role}
              stations={stations}
              routes={routes}
              members={members}
              selectedStationId={selectedMapStationId}
              onSelectStation={setSelectedMapStationId}
            />
          </div>
        </section>
      </div>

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
