"use client";

import { useCallback, useState } from "react";
import { getOrganizerTransactions } from "@/api/dashboard";
import Pagination from "@/components/ui/Pagination";
import { useDashboardResource } from "@/hooks/useDashboardResource";
import { moneyLabel, numberLabel, updatedLabel, type DateRange } from "@/lib/dashboard";
import { Panel, ResourceState } from "./DashboardUI";

export default function TransactionHistory({ range, eventId }: { range: DateRange; eventId?: string }) {
  const [page, setPage] = useState(1);
  const load = useCallback(() => getOrganizerTransactions(range, page, eventId), [range, page, eventId]);
  const result = useDashboardResource(load);
  const data = result.data;
  return (
    <Panel title="Lịch sử giao dịch tiền vé"
      description="Các khoản thu và hoàn tiền thành công trong khoảng ngày đã chọn, mới nhất trước. Thời gian UTC+7."
      action={data && <span className="text-sm text-muted-foreground">{numberLabel(data.totalCount)} giao dịch</span>}>
      <ResourceState loading={result.loading} error={result.error} retry={result.reload} />
      {data && <>
        {data.items.length ? <ul aria-label="Giao dịch tiền vé" className="divide-y divide-border">
          {data.items.map((item) => <li key={`${item.type}-${item.id}`} className="grid min-w-0 gap-3 py-4 first:pt-0 md:grid-cols-[minmax(0,2fr)_minmax(0,1.5fr)_minmax(0,1fr)]">
            <div className="min-w-0 space-y-1">
              <p className="break-words text-sm font-semibold">{item.description}</p>
              <p className="break-words text-sm">{item.eventName} · {item.distanceName}</p>
              <time dateTime={item.occurredAtUtc} className="block text-sm text-muted-foreground">{updatedLabel(item.occurredAtUtc)}</time>
              <p className="break-all text-xs text-muted-foreground">{item.reference ? `Mã giao dịch: ${item.reference}` : `Mã thanh toán: ${item.paymentId}`}</p>
            </div>
            <div className="min-w-0 space-y-1 text-sm">
              <p className="text-muted-foreground">Người đăng ký vé</p>
              <p className="break-words font-medium">{item.registrantName}</p>
              <p className="break-all text-muted-foreground">{item.registrantEmail}</p>
            </div>
            <div className="min-w-0 md:text-right">
              <p className={`break-words text-lg font-bold tabular-nums ${item.type === "refund" ? "text-rose-800" : "text-emerald-800"}`}>
                {item.type === "refund" ? "−" : "+"}{moneyLabel(Math.abs(item.amount), item.currency)}
              </p>
              <p className="text-sm text-muted-foreground">{item.type === "refund" ? "Đã hoàn tiền" : "Đã thu tiền"}</p>
            </div>
          </li>)}
        </ul> : <p className="py-4 text-sm text-muted-foreground">Không có giao dịch trong khoảng ngày này. Bạn có thể chọn khoảng ngày khác ở bộ lọc phía trên.</p>}
        <Pagination page={data.page} totalPages={Math.ceil(data.totalCount / data.pageSize)}
          totalItems={data.totalCount} pageSize={data.pageSize} onChange={setPage} />
        <p className="mt-4 text-xs text-muted-foreground">Tên và email lấy từ thông tin đăng ký vé. Khoản thu chưa trừ phí nền tảng; lịch sử này không bao gồm rút ví hoặc mua gói tổ chức giải.</p>
      </>}
    </Panel>
  );
}
