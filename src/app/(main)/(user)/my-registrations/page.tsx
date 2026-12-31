"use client";
import { useAuthStore } from "@/stores/auth-store";
import { getAuthUser } from "@/stores/auth-store";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { LogIn, Ticket, XCircle } from "lucide-react";
import { getMyRegistrations, cancelRegistration, getEventById } from "@/api/events";
import { RegistrationDto, RaceEventDto } from "@/dto/event.dto";
import { formatPrice, formatDate } from "@/lib/format";
import { getApiErrorMessage } from "@/lib/error";
import { PAGE_SHELL_FORM } from "@/lib/page-shell";
import PageLoading from "@/components/ui/PageLoading";
import Pagination from "@/components/ui/Pagination";
import { usePagedList } from "@/hooks/usePagedList";
import RunnerPageHeader from "@/components/runner/RunnerPageHeader";
import FilterChip from "@/components/events/FilterChip";
import RegistrationProgress from "@/components/runner/RegistrationProgress";
import CancelRefundPanel from "@/components/runner/CancelRefundPanel";
import GroupTicketCard from "@/components/runner/GroupTicketCard";
import {
  EventDetailLink,
  PaymentHistoryLink,
  TICKET_CARD,
  TicketBanner,
  TicketLinks,
  TicketPaymentAction,
  TicketStatusBadge,
} from "@/components/runner/TicketParts";
import { hasRaceProgress } from "@/lib/race-progress";
import { buildTicketEntries, ticketPrice } from "@/lib/ticket-groups";
import { Button } from "@/components/ui/button";

const PAGE_SIZE = 4;

type FilterKey =
  | "all"
  | "pending_payment"
  | "pending_approval"
  | "confirmed"
  | "rejected"
  | "cancelled";

export default function MyRegistrationsPage() {
  const owner = useAuthStore((state) => state.user?.id);
  return <AccountContent key={owner} />;
}

function AccountContent() {
  const [list, setList] = useState<RegistrationDto[]>([]);
  const [eventMap, setEventMap] = useState<Record<string, RaceEventDto | undefined>>({});
  const [ready, setReady] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);

  const reload = async () => {
    const apiList = await getMyRegistrations();
    const regs = Array.isArray(apiList) ? apiList : [];
    setList(regs);
    const ids = [...new Set(regs.map((r) => String(r.eventId)).filter(Boolean))];
    const pairs = await Promise.all(
      ids.map(async (id) => {
        try {
          return [id, await getEventById(id)] as const;
        } catch {
          return [id, undefined] as const;
        }
      })
    );
    setEventMap(Object.fromEntries(pairs));
  };

  useEffect(() => {
    const authenticatedUser = getAuthUser();
    setLoggedIn(Boolean(authenticatedUser));
    if (!authenticatedUser) {
      setReady(true);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        await reload();
        if (!cancelled) setError(null);
      } catch (e) {
        if (!cancelled) {
          setError(getApiErrorMessage(e, "Không tải được vé."));
          setList([]);
        }
      } finally {
        if (!cancelled) setReady(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [loadAttempt]);

  const handleCancel = async (regId: string) => {
    if (!window.confirm("Hủy đơn chờ thanh toán này? Bạn có thể đăng ký lại sau.")) return;
    setCancellingId(regId);
    setError(null);
    try {
      await cancelRegistration(regId);
      await reload();
    } catch (e) {
      setError(getApiErrorMessage(e, "Hủy đơn thất bại."));
    } finally {
      setCancellingId(null);
    }
  };

  const patchRegistration = (id: string, patch: Partial<RegistrationDto>) =>
    setList((prev) => prev.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  // Mỗi nhóm đăng ký chỉ chiếm một mục trong danh sách và phân trang.
  const entries = useMemo(
    () => buildTicketEntries(list, (r) => filter === "all" || r.status === filter),
    [list, filter]
  );
  const pager = usePagedList(entries, PAGE_SIZE, filter);

  if (!ready) {
    return (
      <PageLoading
        title="Đang tải vé của bạn…"
        description="Lấy danh sách đăng ký và mã QR."
        icon={Ticket}
      />
    );
  }

  if (!loggedIn) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4 gap-4">
        <LogIn className="h-10 w-10 text-orange-500" />
        <h1 className="text-2xl font-bold">Bạn chưa đăng nhập</h1>
        <p className="text-muted-foreground">Đăng nhập để xem vé và đăng ký của bạn.</p>
        <Link
          href="/login?from=/my-registrations"
          className="rounded-full bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Đăng nhập
        </Link>
      </div>
    );
  }

  return (
    <div className={`${PAGE_SHELL_FORM} py-7 space-y-5`}>
      <RunnerPageHeader title="Vé của tôi" description="Xem mã QR, theo dõi duyệt hồ sơ và tiếp tục các đăng ký đang chờ thanh toán." actions={
        <Button asChild variant="outline" className="min-h-11"><Link href="/my-registrations/groups">Nhóm tôi quản lý</Link></Button>
      } />

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <p>{error}</p>
          <Button type="button" variant="outline" onClick={() => { setReady(false); setLoadAttempt((attempt) => attempt + 1); }} className="mt-3 min-h-11 bg-card">Thử lại</Button>
        </div>
      )}

      <div role="group" aria-label="Lọc vé theo trạng thái" className="flex flex-wrap gap-2">
        {(
          [
            { key: "all", label: "Tất cả" },
            { key: "pending_payment", label: "Chờ thanh toán" },
            { key: "pending_approval", label: "Chờ duyệt" },
            { key: "confirmed", label: "Đã xác nhận" },
            { key: "rejected", label: "Từ chối" },
            { key: "cancelled", label: "Đã hủy" },
          ] as const
        ).map((f) => (
          <FilterChip
            key={f.key}
            active={filter === f.key}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
          </FilterChip>
        ))}
      </div>

      {!(error && list.length === 0) && (entries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-white p-10 text-center space-y-3">
          <Ticket className="mx-auto h-10 w-10 text-muted-foreground" />
          <h2 className="font-bold text-lg">{list.length ? "Không có vé ở trạng thái này" : "Bạn chưa có vé nào"}</h2>
          <p className="text-sm text-muted-foreground">{list.length ? "Chọn trạng thái khác hoặc xem tất cả vé của bạn." : "Tìm giải chạy phù hợp và đăng ký để bắt đầu hành trình."}</p>
          {list.length ? <Button type="button" variant="outline" className="min-h-11" onClick={() => setFilter("all")}>Xem tất cả vé</Button> : <Link
            href="/events"
            className="inline-flex min-h-11 items-center rounded-xl bg-orange-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-800"
          >
            Xem giải đang mở
          </Link>}
        </div>
      ) : (
        <>
          <div
            className={`list-fade ${pager.visible ? "list-fade-in" : "list-fade-out"} space-y-4 list-stagger min-h-[200px]`}
          >
            {pager.turning
              ? Array.from({ length: PAGE_SIZE }).map((_, i) => (
                  <div
                    key={i}
                    className="h-32 rounded-2xl border bg-muted/40 skeleton-shimmer"
                  />
                ))
              : pager.pageItems.map((entry) => {
                  if (entry.kind === "group") {
                    return (
                      <GroupTicketCard
                        key={`${entry.key}-${filter}`}
                        members={entry.members}
                        matches={entry.matches}
                        filtered={filter !== "all"}
                        event={eventMap[String(entry.members[0].eventId)]}
                        onChanged={patchRegistration}
                      />
                    );
                  }
                  const { reg } = entry;
                  const event = eventMap[String(reg.eventId)];
                  const price = ticketPrice(reg);
                  return (
                    <article key={entry.key} className={TICKET_CARD}>
                      <div className="flex flex-col sm:flex-row">
                        <TicketBanner event={event} />
                        <div className="min-w-0 flex-1 p-4 sm:p-5 space-y-3 [overflow-wrap:anywhere]">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <TicketStatusBadge reg={reg} />
                              <h2 className="text-lg font-bold mt-1">
                                {reg.eventName || event?.name || "Giải chạy"}
                              </h2>
                              <p className="text-sm text-muted-foreground">
                                {reg.distanceName ||
                                  (reg.distanceKm ? `${reg.distanceKm}K` : "—")}{" "}
                                · {reg.fullName}
                                {reg.isProxy ? (
                                  <span className="ml-2 rounded bg-muted px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground">
                                    Đăng ký hộ
                                  </span>
                                ) : null}
                              </p>
                              <p className="text-xs text-muted-foreground mt-1">
                                {reg.createdAt
                                  ? `Đăng ký: ${new Date(reg.createdAt).toLocaleString("vi-VN")}`
                                  : ""}
                                {event ? ` · Ngày đua: ${formatDate(reg.raceDate ?? event.date)}` : ""}
                              </p>
                              {reg.status === "rejected" && reg.rejectionReason && (
                                <p className="mt-2 text-sm text-red-700">
                                  Lý do: {reg.rejectionReason}
                                </p>
                              )}
                            </div>
                            <p className="text-lg font-extrabold text-orange-700">
                              {price == null ? "Chưa có giá" : formatPrice(price)}
                            </p>
                          </div>
                          {hasRaceProgress(reg) ? (
                            <RegistrationProgress
                              reg={reg}
                              onChanged={(patch) => patchRegistration(reg.id, patch)}
                            />
                          ) : null}
                          {reg.eventCancelled ? (
                            <CancelRefundPanel reg={reg} />
                          ) : null}
                          <div className="flex flex-wrap gap-2">
                            {reg.status === "pending_payment" && (
                              <>
                                <TicketPaymentAction reg={reg} />
                                {reg.groupId ? null : (
                                <button
                                  type="button"
                                  disabled={cancellingId === reg.id}
                                  onClick={() => void handleCancel(reg.id)}
                                  className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-800 disabled:opacity-60"
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  {cancellingId === reg.id ? "Đang hủy…" : "Hủy đơn"}
                                </button>
                                )}
                              </>
                            )}
                            <TicketLinks reg={reg} />
                            {reg.status === "rejected" && <PaymentHistoryLink />}
                            <EventDetailLink eventId={reg.eventId} />
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
          </div>

          <div className="border-t border-border/60 pt-4">
            <Pagination
              page={pager.page}
              totalPages={pager.totalPages}
              totalItems={pager.totalItems}
              pageSize={PAGE_SIZE}
              onChange={pager.goTo}
              disabled={pager.turning}
            />
          </div>
        </>
      ))}
    </div>
  );
}
