"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { AlertTriangle, Search, UserPlus } from "lucide-react";
import { listOrganizerStaff } from "@/api/event-staff";
import type { EventStaffRole } from "@/dto/event-staff.dto";
import { Metric, RefreshButton, ResourceState } from "@/components/dashboard/DashboardUI";
import StaffAssignDialog from "@/components/organizer/StaffAssignDialog";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useDashboardResource } from "@/hooks/useDashboardResource";
import {
  STAFF_ACCOUNT_STATE_META,
  STAFF_ROLE_OPTIONS,
  type StaffAccountState,
  isInternalStaffEmail,
  organizerStaffHref,
  staffAccountState,
  staffDateRange,
  staffRoleLabel,
} from "@/lib/organizer-staff";
import { PAGE_SHELL } from "@/lib/page-shell";

type StateFilter = "" | StaffAccountState;

const STATE_FILTERS: { id: StateFilter; label: string }[] = [
  { id: "", label: "Tất cả (chưa xoá)" },
  { id: "invited", label: STAFF_ACCOUNT_STATE_META.invited.label },
  { id: "active", label: STAFF_ACCOUNT_STATE_META.active.label },
  { id: "locked", label: STAFF_ACCOUNT_STATE_META.locked.label },
  { id: "no-account", label: STAFF_ACCOUNT_STATE_META["no-account"].label },
  { id: "removed", label: STAFF_ACCOUNT_STATE_META.removed.label },
];

const SELECT_CLASS =
  "min-h-11 rounded-lg border border-border bg-background px-3 text-sm outline-none focus-visible:border-orange-500/60 focus-visible:ring-2 focus-visible:ring-orange-500/20";

/** Trang «Nhân sự của tôi»: toàn bộ nhân sự thuộc Organizer, bấm vào một người để xem chi tiết. */
export default function OrganizerStaffDirectory() {
  const router = useRouter();
  const [role, setRole] = useState<"" | EventStaffRole>("");
  const [state, setState] = useState<StateFilter>("");
  const [query, setQuery] = useState("");
  const [addOpen, setAddOpen] = useState(false);

  const showRemoved = state === "removed";
  // Danh sách chưa xoá luôn tải (để đếm); hồ sơ đã xoá chỉ tải khi lọc «Đã xoá».
  const loader = useCallback(
    async () => {
      const [active, removed] = await Promise.all([
        listOrganizerStaff(),
        showRemoved ? listOrganizerStaff({ status: "removed" }) : Promise.resolve([]),
      ]);
      return { active, removed };
    },
    [showRemoved]
  );
  const resource = useDashboardResource(loader);
  const items = useMemo(() => resource.data?.active ?? [], [resource.data]);
  const removed = useMemo(() => resource.data?.removed ?? [], [resource.data]);
  const loading = resource.loading;
  const error = resource.error;
  const reload = resource.reload;

  const counts = useMemo(() => {
    const byState = (s: StaffAccountState) =>
      items.filter((x) => staffAccountState(x) === s).length;
    return {
      total: items.length,
      raceStaff: items.filter((x) => x.role === "race-staff").length,
      photographer: items.filter((x) => x.role === "photographer").length,
      invited: byState("invited"),
      active: byState("active"),
      locked: byState("locked"),
    };
  }, [items]);

  const rows = useMemo(() => {
    const source = showRemoved ? removed : items;
    const q = query.trim().toLowerCase();
    return source.filter((x) => {
      if (role && x.role !== role) return false;
      if (state && !showRemoved && staffAccountState(x) !== state) return false;
      if (!q) return true;
      return (
        x.fullName.toLowerCase().includes(q) ||
        x.email.toLowerCase().includes(q) ||
        (x.username || "").toLowerCase().includes(q) ||
        (x.phone || "").includes(q)
      );
    });
  }, [items, removed, showRemoved, role, state, query]);

  const metrics = [
    { label: "Tổng nhân sự", value: counts.total },
    { label: "Nhân viên giải", value: counts.raceStaff },
    { label: "Nhiếp ảnh gia", value: counts.photographer },
    { label: "Chưa đăng nhập", value: counts.invited },
    { label: "Đang hoạt động", value: counts.active },
    { label: "Đã khoá", value: counts.locked },
  ];

  return (
    <div className={`${PAGE_SHELL} space-y-5 py-6`}>
      <header className="space-y-3">
        <Link
          href="/my-events"
          className="inline-flex min-h-11 items-center text-sm font-semibold text-orange-700 hover:underline focus-visible:outline-2 focus-visible:outline-orange-600"
        >
          Quay lại tổng quan
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-foreground">Nhân sự của tôi</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Mỗi email là một nhân sự với vai trò cố định. Phân công vị trí cho từng giải tại trang Nhân sự
              của giải.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <RefreshButton onClick={reload} />
            <Button
              className="min-h-11 gap-2 bg-gradient-to-r from-orange-500 to-red-600 text-white hover:from-orange-400 hover:to-red-500"
              onClick={() => setAddOpen(true)}
            >
              <UserPlus className="h-4 w-4" /> Thêm nhân sự
            </Button>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {metrics.map((m) => (
          <Metric key={m.label} compact label={m.label} value={m.value} />
        ))}
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-card p-3">
        <label className="grid gap-1 text-xs font-semibold">
          Vai trò
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as "" | EventStaffRole)}
            className={SELECT_CLASS}
          >
            <option value="">Tất cả vai trò</option>
            {STAFF_ROLE_OPTIONS.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-semibold">
          Trạng thái
          <select
            value={state}
            onChange={(e) => {
              setState(e.target.value as StateFilter);
            }}
            className={SELECT_CLASS}
          >
            {STATE_FILTERS.map((o) => (
              <option key={o.id || "all"} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <label className="grid min-w-[14rem] flex-1 gap-1 text-xs font-semibold">
          Tìm kiếm
          <span className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tên, email, username, SĐT…"
              className={`${SELECT_CLASS} w-full pl-9`}
            />
          </span>
        </label>
      </div>

      <ResourceState loading={loading} error={error} retry={reload} />

      {!loading && !error ? (
        rows.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            {items.length === 0 && !showRemoved
              ? "Chưa có nhân sự. Bấm «Thêm nhân sự» và nhập email để tạo."
              : "Không có nhân sự khớp bộ lọc."}
          </p>
        ) : (
          <div className="rounded-2xl border border-border bg-card shadow-sm">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Họ tên</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>SĐT</TableHead>
                  <TableHead>Vai trò</TableHead>
                  <TableHead>Username</TableHead>
                  <TableHead>Giải sắp tới</TableHead>
                  <TableHead>Trạng thái</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((x) => {
                  const meta = STAFF_ACCOUNT_STATE_META[staffAccountState(x)];
                  const href = organizerStaffHref(x.id);
                  return (
                    <TableRow
                      key={x.id}
                      className="cursor-pointer"
                      onClick={() => router.push(href)}
                    >
                      <TableCell className="font-semibold">
                        <Link
                          href={href}
                          className="hover:text-orange-700 hover:underline"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {x.fullName}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          <span className="text-muted-foreground">
                            {isInternalStaffEmail(x.email) ? "Chưa có email" : x.email}
                          </span>
                          {x.emailNeedsFix && x.status !== "removed" ? (
                            <span className="inline-flex w-fit items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                              <AlertTriangle className="h-3 w-3" /> Email trùng, cần xử lý
                            </span>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell className="tabular-nums">{x.phone || "—"}</TableCell>
                      <TableCell>{staffRoleLabel(x.role)}</TableCell>
                      <TableCell className="font-mono text-xs">
                        {x.username ? `@${x.username}` : "—"}
                      </TableCell>
                      <TableCell>
                        {x.nextEvent ? (
                          <div className="flex flex-col">
                            <span className="max-w-[16rem] truncate">{x.nextEvent.eventName}</span>
                            <span className="text-xs text-muted-foreground">
                              {staffDateRange(x.nextEvent.eventDate, x.nextEvent.endDate)}
                              {x.upcomingEventCount > 1
                                ? ` · +${x.upcomingEventCount - 1} giải`
                                : ""}
                            </span>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${meta.className}`}
                        >
                          {meta.label}
                        </span>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )
      ) : null}

      <StaffAssignDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        onSaved={reload}
      />
    </div>
  );
}
