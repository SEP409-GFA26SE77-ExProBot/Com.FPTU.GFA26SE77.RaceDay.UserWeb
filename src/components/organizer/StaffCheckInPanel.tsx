"use client";

import { useEffect, useMemo, useState } from "react";
import { CircleCheck, CircleDashed, Loader2, RefreshCw, Search } from "lucide-react";
import { listStaffCheckIns } from "@/api/staff-check-in";
import type { EventStaffMemberDto, StaffDistanceOption } from "@/dto/event-staff.dto";
import { getApiErrorMessage } from "@/lib/error";
import { memberDistanceId } from "@/lib/event-staff-stations";
import { STAFF_ROLE_LABELS, isInternalStaffEmail } from "@/lib/organizer-staff";

/** Tự làm mới khi đang mở tab (check-in diễn ra trong khoảng 1 giờ trước giờ xuất phát). */
const REFRESH_MS = 30_000;

type StatusFilter = "all" | "in" | "out";

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
  });
}

/**
 * Danh sách nhân sự của giải (cả Race staff và Photographer) và trạng thái check-in QR.
 * Check-in mở từ 1 giờ trước giờ xuất phát; hết hạn sau 24 giờ hoặc khi nhân sự tắt Check-in trên app.
 */
export default function StaffCheckInPanel({
  eventId,
  members,
  distances,
}: {
  eventId: string;
  members: EventStaffMemberDto[];
  distances: StaffDistanceOption[];
}) {
  const [checkIns, setCheckIns] = useState<Map<string, string> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [status, setStatus] = useState<StatusFilter>("all");
  const [distanceId, setDistanceId] = useState("");
  const [query, setQuery] = useState("");

  /** Tăng khi bấm Làm mới: tải lại ngay và đặt lại chu kỳ 30 giây. */
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    const tick = () =>
      listStaffCheckIns(eventId)
        .then((list) => {
          if (!active) return;
          setCheckIns(new Map(list.map((c) => [c.userId, c.checkedInAtUtc])));
          setError(null);
        })
        .catch((e) => {
          if (active) setError(getApiErrorMessage(e, "Không tải được trạng thái check-in."));
        })
        .finally(() => {
          if (active) setRefreshing(false);
        });
    void tick();
    const timer = window.setInterval(() => void tick(), REFRESH_MS);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [eventId, revision]);

  const load = () => {
    setRefreshing(true);
    setRevision((r) => r + 1);
  };

  const distanceName = useMemo(
    () => new Map(distances.map((d) => [d.id, d.name])),
    [distances]
  );

  const rows = useMemo(
    () =>
      members
        .filter((m) => m.status !== "revoked")
        .map((m) => ({
          member: m,
          distanceId: memberDistanceId(m),
          checkedInAt: m.userId ? checkIns?.get(m.userId) ?? null : null,
        }))
        .sort(
          (a, b) =>
            Number(!!b.checkedInAt) - Number(!!a.checkedInAt) ||
            a.member.fullName.localeCompare(b.member.fullName, "vi")
        ),
    [members, checkIns]
  );

  const inDistance = rows.filter((r) => !distanceId || r.distanceId === distanceId);
  const checkedInCount = inDistance.filter((r) => r.checkedInAt).length;
  const needle = query.trim().toLowerCase();
  const visible = inDistance.filter(
    (r) =>
      (status === "all" || (status === "in") === !!r.checkedInAt) &&
      (!needle ||
        r.member.fullName.toLowerCase().includes(needle) ||
        r.member.email.toLowerCase().includes(needle) ||
        (r.member.username || "").toLowerCase().includes(needle))
  );

  const statusChips: { id: StatusFilter; label: string; count: number }[] = [
    { id: "all", label: "Tất cả", count: inDistance.length },
    { id: "in", label: "Đã check-in", count: checkedInCount },
    { id: "out", label: "Chưa check-in", count: inDistance.length - checkedInCount },
  ];

  return (
    <section className="space-y-3 rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold">Trạng thái check-in nhân sự</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Nhân sự quét «QR check-in nhân sự» trên app RaceDay Staff trước khi làm việc. Dùng khung giờ
            BTC đã mở cho VĐV và nhân sự; nếu chưa đặt thì mở từ 1 giờ trước xuất phát. Tự làm mới mỗi 30 giây.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-1.5 text-xs font-bold hover:bg-muted disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} /> Làm mới
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {statusChips.map((chip) => (
          <button
            key={chip.id}
            type="button"
            aria-pressed={status === chip.id}
            onClick={() => setStatus(chip.id)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ${
              status === chip.id
                ? "border-orange-400 bg-orange-500/15 text-orange-700"
                : "border-border text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            {chip.label}
            <span className="rounded-full bg-muted px-1.5 text-[10px]">{chip.count}</span>
          </button>
        ))}
        {distances.length > 0 ? (
          <select
            value={distanceId}
            onChange={(e) => setDistanceId(e.target.value)}
            aria-label="Lọc theo cự ly"
            className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold outline-none focus:border-orange-500/50"
          >
            <option value="">Mọi cự ly</option>
            {distances.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        ) : null}
        <div className="relative min-w-[10rem] flex-1 sm:max-w-[14rem]">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm tên / email…"
            className="w-full rounded-xl border border-border bg-background py-1.5 pl-8 pr-3 text-xs outline-none focus:border-orange-500/50"
          />
        </div>
      </div>

      {error ? (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
          {error}
        </p>
      ) : null}

      {checkIns === null && !error ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-orange-500" /> Đang tải…
        </p>
      ) : visible.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">
          {rows.length === 0 ? "Giải chưa có nhân sự." : "Không có nhân sự khớp bộ lọc."}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border/60">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="bg-muted/50 text-[11px] uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-semibold">Nhân sự</th>
                <th className="px-3 py-2 font-semibold">Vai trò</th>
                <th className="px-3 py-2 font-semibold">Cự ly</th>
                <th className="px-3 py-2 font-semibold">Vị trí chính</th>
                <th className="px-3 py-2 font-semibold">Check-in</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {visible.map(({ member: m, distanceId: d, checkedInAt }) => (
                <tr key={m.id} className="bg-background">
                  <td className="px-3 py-2">
                    <p className="font-bold text-foreground">{m.fullName}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {m.email && !isInternalStaffEmail(m.email) ? m.email : m.username ? `@${m.username}` : ""}
                    </p>
                  </td>
                  <td className="px-3 py-2">{STAFF_ROLE_LABELS[m.role]}</td>
                  <td className="px-3 py-2">
                    {d ? distanceName.get(d) ?? "—" : <span className="text-amber-700">Chưa gán</span>}
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">{m.stationLabel || "—"}</td>
                  <td className="px-3 py-2">
                    {!m.userId ? (
                      <span className="text-muted-foreground">Chưa có tài khoản</span>
                    ) : checkedInAt ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 font-bold text-emerald-800">
                        <CircleCheck className="h-3 w-3" /> Đã check-in · {formatTime(checkedInAt)}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-2 py-0.5 font-bold text-muted-foreground">
                        <CircleDashed className="h-3 w-3" /> Chưa check-in
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
