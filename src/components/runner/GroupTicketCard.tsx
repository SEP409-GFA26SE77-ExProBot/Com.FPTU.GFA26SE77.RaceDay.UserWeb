"use client";

import { useId, useState } from "react";
import { AlertTriangle, Ban, ChevronDown, Search, Users } from "lucide-react";
import type { RaceEventDto, RegistrationDto } from "@/dto/event.dto";
import CancelRefundPanel from "@/components/runner/CancelRefundPanel";
import RegistrationProgress from "@/components/runner/RegistrationProgress";
import {
  EventDetailLink,
  PaymentHistoryLink,
  TICKET_CARD,
  TicketBanner,
  TicketLinks,
  TicketPaymentAction,
  TicketStatusBadge,
  ticketStatusColor,
  ticketStatusLabel,
} from "@/components/runner/TicketParts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDate, formatPrice } from "@/lib/format";
import { hasRaceProgress } from "@/lib/race-progress";
import { groupTotalPrice, memberActionNeeded, searchMembers } from "@/lib/ticket-groups";
import { cn } from "@/lib/utils";

/** Danh sách dài hơn số này thì có ô tìm kiếm. */
const SEARCH_OVER = 8;
/** Danh sách ngắn thì mở sẵn, không bắt bấm thêm. */
const OPEN_UP_TO = 2;

type OnChanged = (id: string, patch: Partial<RegistrationDto>) => void;

const distanceLabel = (reg: RegistrationDto) => reg.distanceName || (reg.distanceKm ? `${reg.distanceKm}K` : "—");

/** Đếm theo nhãn, giữ thứ tự xuất hiện. */
function countBy(members: RegistrationDto[], label: (m: RegistrationDto) => string) {
  const counts = new Map<string, { count: number; first: RegistrationDto }>();
  for (const m of members) {
    const key = label(m);
    const hit = counts.get(key);
    if (hit) hit.count += 1;
    else counts.set(key, { count: 1, first: m });
  }
  return [...counts].map(([key, value]) => ({ key, ...value }));
}

const hasPanels = (reg: RegistrationDto) => hasRaceProgress(reg) || Boolean(reg.eventCancelled);

/** Tiến trình ngày đua, kit, giải thưởng và hoàn tiền — cùng các panel với thẻ vé lẻ. */
function MemberPanels({ reg, onChanged }: { reg: RegistrationDto; onChanged: OnChanged }) {
  return (
    <>
      {hasRaceProgress(reg) ? (
        <RegistrationProgress reg={reg} onChanged={(patch) => onChanged(reg.id, patch)} />
      ) : null}
      {reg.eventCancelled ? <CancelRefundPanel reg={reg} /> : null}
    </>
  );
}

function MemberRow({ reg, onChanged }: { reg: RegistrationDto; onChanged: OnChanged }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const action = memberActionNeeded(reg);

  return (
    <li className="py-3">
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between md:gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="text-sm font-semibold text-foreground">{reg.fullName}</p>
            <TicketStatusBadge reg={reg} withBib={false} />
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
            {distanceLabel(reg)} · {reg.bibNumber ? `BIB ${reg.bibNumber}` : "Chưa có BIB"}
          </p>
          {reg.status === "rejected" && reg.rejectionReason ? (
            <p className="mt-1 text-xs text-red-700">Lý do: {reg.rejectionReason}</p>
          ) : null}
          {action && reg.status !== "rejected" ? (
            <p className="mt-1 text-xs font-semibold text-amber-800">{action}</p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2 md:shrink-0">
          <TicketLinks reg={reg} named />
          {hasPanels(reg) ? (
            <Button
              type="button"
              variant="ghost"
              aria-expanded={open}
              aria-controls={panelId}
              onClick={() => setOpen((v) => !v)}
              className="px-3 text-xs font-semibold"
            >
              <span>
                {reg.eventCancelled ? "Hoàn tiền" : "Tiến trình"}
                <span className="sr-only"> của {reg.fullName}</span>
              </span>
              <ChevronDown
                className={cn("transition-transform motion-reduce:transition-none", open && "rotate-180")}
                aria-hidden
              />
            </Button>
          ) : null}
        </div>
      </div>
      {hasPanels(reg) ? (
        <div id={panelId} hidden={!open} className="mt-3 space-y-3 rounded-xl bg-muted/40 p-3">
          {open ? <MemberPanels reg={reg} onChanged={onChanged} /> : null}
        </div>
      ) : null}
    </li>
  );
}

/**
 * Đăng ký nhóm gộp thành một thẻ trên «Vé của tôi»: tóm tắt nhóm, vé của chủ tài khoản ghim sẵn,
 * các thành viên còn lại là hàng gọn trong danh sách mở/đóng.
 */
export default function GroupTicketCard({
  members,
  matches,
  filtered,
  event,
  onChanged,
}: {
  members: RegistrationDto[];
  matches: RegistrationDto[];
  /** Đang lọc theo trạng thái: chỉ liệt kê người khớp và mở sẵn danh sách. */
  filtered: boolean;
  event?: RaceEventDto;
  onChanged: OnChanged;
}) {
  const self = matches.find((m) => !m.isProxy);
  const others = matches.filter((m) => m !== self);
  const [open, setOpen] = useState(filtered || others.length <= OPEN_UP_TO);
  const [query, setQuery] = useState("");
  const listId = useId();
  const searchId = useId();

  const lead = members[0];
  const total = groupTotalPrice(members);
  const unpaid = members.find((m) => m.status === "pending_payment");
  const needAction = others.filter((m) => memberActionNeeded(m) !== null);
  // Người cần xử lý lên đầu, còn lại giữ thứ tự đăng ký.
  const shown = searchMembers([...needAction, ...others.filter((m) => !needAction.includes(m))], query);

  return (
    <article className={TICKET_CARD}>
      <div className="flex flex-col sm:flex-row">
        <TicketBanner event={event} />
        <div className="min-w-0 flex-1 space-y-3 p-4 [overflow-wrap:anywhere] sm:p-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full border border-orange-200 bg-orange-50 px-2 py-0.5 text-xs font-semibold text-orange-800">
                  <Users className="h-3.5 w-3.5" aria-hidden />
                  Nhóm · {members.length} VĐV
                </span>
                {countBy(members, ticketStatusLabel).map((s) => (
                  <span
                    key={s.key}
                    className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold ${ticketStatusColor(s.first)}`}
                  >
                    {s.count} {s.key}
                  </span>
                ))}
              </div>
              <h2 className="mt-1 text-lg font-bold">{lead.eventName || event?.name || "Giải chạy"}</h2>
              <p className="text-sm text-muted-foreground">
                {countBy(members, distanceLabel)
                  .map((d) => `${d.key} × ${d.count}`)
                  .join(" · ")}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {[
                  lead.createdAt ? `Đăng ký: ${new Date(lead.createdAt).toLocaleString("vi-VN")}` : null,
                  event
                    ? `Ngày đua: ${[...new Set(members.map((m) => m.raceDate ?? event.date))].sort().map(formatDate).join(", ")}`
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <div className="shrink-0 sm:text-right">
              <p className="text-lg font-extrabold text-orange-700">
                {total == null ? "Chưa có giá" : formatPrice(total)}
              </p>
              <p className="text-xs text-muted-foreground">Tổng cả nhóm</p>
            </div>
          </div>

          {members.some((m) => m.eventCancelled) ? (
            <p className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 px-3 py-2.5 text-sm text-red-800">
              <Ban className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>
                <span className="font-bold">Giải đã bị BTC huỷ.</span> Mỗi vé có yêu cầu hoàn tiền riêng
                {others.length > 0 ? " — mở «Hoàn tiền» ở từng thành viên để nhập tài khoản nhận." : "."}
              </span>
            </p>
          ) : null}

          {needAction.length > 0 ? (
            <p className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm text-amber-950">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>
                <span className="font-bold">{needAction.length} thành viên cần xử lý:</span>{" "}
                {countBy(needAction, (m) => memberActionNeeded(m) ?? "")
                  .map((a) => `${a.key} (${a.count > 1 ? a.count : a.first.fullName})`)
                  .join(" · ")}
              </span>
            </p>
          ) : null}

          {self ? (
            <section aria-label="Vé của bạn" className="space-y-3 rounded-xl border border-border bg-muted/30 p-3 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-orange-800">Vé của bạn</p>
                  <p className="font-bold text-foreground">{self.fullName}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                    <span>{distanceLabel(self)}</span>
                    <TicketStatusBadge reg={self} />
                  </div>
                  {self.status === "rejected" && self.rejectionReason ? (
                    <p className="mt-1 text-sm text-red-700">Lý do: {self.rejectionReason}</p>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  <TicketLinks reg={self} />
                </div>
              </div>
              <MemberPanels reg={self} onChanged={onChanged} />
            </section>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            {unpaid ? <TicketPaymentAction reg={unpaid} /> : null}
            <PaymentHistoryLink />
            <EventDetailLink eventId={lead.eventId} />
            {others.length > 0 ? (
              <Button
                type="button"
                variant="outline"
                aria-expanded={open}
                aria-controls={listId}
                onClick={() => setOpen((v) => !v)}
                className="px-3 text-xs font-semibold sm:ml-auto"
              >
                {open ? "Ẩn" : "Xem"} {others.length} {self ? "thành viên khác" : "thành viên"}
                <ChevronDown
                  className={cn("transition-transform motion-reduce:transition-none", open && "rotate-180")}
                  aria-hidden
                />
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      {others.length > 0 ? (
        <div
          id={listId}
          hidden={!open}
          className="border-t border-border px-4 pb-1 pt-3 [overflow-wrap:anywhere] sm:px-5"
        >
          {filtered ? (
            <p className="text-xs text-muted-foreground">
              {matches.length}/{members.length} VĐV của nhóm khớp bộ lọc.
            </p>
          ) : null}
          {others.length > SEARCH_OVER ? (
            <div className="relative mt-1 max-w-sm">
              <label htmlFor={searchId} className="sr-only">
                Tìm thành viên theo tên hoặc BIB
              </label>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                id={searchId}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm theo tên hoặc BIB"
                className="h-11 rounded-xl pl-9"
              />
            </div>
          ) : null}
          {shown.length > 0 ? (
            <ul aria-label="Thành viên nhóm" className="divide-y divide-border">
              {shown.map((m) => (
                <MemberRow key={m.id} reg={m} onChanged={onChanged} />
              ))}
            </ul>
          ) : (
            <p role="status" className="py-6 text-center text-sm text-muted-foreground">
              Không có thành viên nào khớp «{query.trim()}».
            </p>
          )}
        </div>
      ) : null}
    </article>
  );
}
