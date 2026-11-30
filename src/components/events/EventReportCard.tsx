"use client";

import { useCallback, useEffect, useState } from "react";
import { Flag, Loader2, Send } from "lucide-react";
import {
  EVENT_REPORT_CATEGORIES,
  createEventReport,
  getMyEventReports,
  type EventReportCategory,
  type MyEventReports,
} from "@/api/event-reports";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { getApiErrorMessage } from "@/lib/error";
import { toastSuccess } from "@/lib/toast";

const TITLE_MAX = 200;
const CONTENT_MAX = 2000;

const STATUS: Record<string, { label: string; className: string }> = {
  open: { label: "Đang chờ xử lý", className: "border-amber-300 bg-amber-50 text-amber-900" },
  resolved: { label: "Đã xử lý", className: "border-emerald-300 bg-emerald-50 text-emerald-900" },
  dismissed: { label: "Không vi phạm", className: "border-border bg-muted text-foreground" },
};

const categoryLabel = (id: string) => EVENT_REPORT_CATEGORIES.find((c) => c.id === id)?.label ?? id;

/** Thẻ "Báo cáo vi phạm" trên trang giải: chỉ VĐV đã đăng ký giải (đã xác nhận) gửi được, chỉ Manager RaceDay xem. */
export default function EventReportCard({ eventId }: { eventId: string }) {
  const [data, setData] = useState<MyEventReports | null>(null);
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<EventReportCategory>("safety");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [links, setLinks] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await getMyEventReports(eventId));
    } catch {
      setData(null);
    }
  }, [eventId]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  if (!data) return null;

  const start = () => {
    setCategory("safety");
    setTitle("");
    setContent("");
    setLinks("");
    setFormError(null);
    setOpen(true);
  };

  const submit = async () => {
    if (busy) return;
    const evidence = links.split(/\s+/).map((l) => l.trim()).filter(Boolean);
    if (!title.trim()) return setFormError("Nhập tiêu đề.");
    if (!content.trim()) return setFormError("Mô tả vấn đề bạn gặp.");
    if (evidence.length > 5) return setFormError("Tối đa 5 link minh chứng.");
    if (evidence.some((l) => !/^https?:\/\//i.test(l))) {
      return setFormError("Link minh chứng phải bắt đầu bằng http:// hoặc https://.");
    }
    setBusy(true);
    setFormError(null);
    try {
      await createEventReport(eventId, { category, title, content, evidenceLinks: evidence });
      toastSuccess("Đã gửi báo cáo tới RaceDay.");
      setOpen(false);
      await load();
    } catch (e) {
      setFormError(getApiErrorMessage(e, "Gửi báo cáo thất bại."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-border/60 bg-card p-4">
      <div className="flex items-start gap-3">
        <Flag className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-semibold text-foreground">Báo cáo vi phạm</p>
          <p className="text-xs text-muted-foreground">
            Gửi trực tiếp tới RaceDay khi giải có dấu hiệu vi phạm. Ban tổ chức không xem được báo cáo này.
          </p>
        </div>
      </div>
      {data.canReport ? (
        <Button type="button" variant="outline" size="sm" className="w-full" onClick={start}>
          Gửi báo cáo
        </Button>
      ) : data.cannotReportReason && data.items.length > 0 ? (
        <p className="text-xs text-muted-foreground">{data.cannotReportReason}</p>
      ) : null}

      {data.items.length > 0 ? (
        <ul className="space-y-2">
          {data.items.map((r) => {
            const meta = STATUS[r.status] ?? { label: r.status, className: "border-border" };
            return (
              <li key={r.id} className="rounded-xl border border-border p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-foreground">{r.title}</span>
                  <span className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${meta.className}`}>{meta.label}</span>
                </div>
                <p className="mt-1 text-muted-foreground">{categoryLabel(r.category)}</p>
                {r.managerNote ? <p className="mt-2 rounded-lg bg-muted px-2 py-1.5 text-foreground">RaceDay: {r.managerNote}</p> : null}
              </li>
            );
          })}
        </ul>
      ) : null}

      <Dialog open={open} onOpenChange={(value) => !busy && setOpen(value)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Báo cáo vi phạm</DialogTitle>
            <DialogDescription>Chỉ Manager RaceDay đọc báo cáo này. Kết quả xử lý hiện tại đây.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <label className="block space-y-1.5">
              <span className="font-semibold">Loại vi phạm</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as EventReportCategory)}
                disabled={busy}
                className="h-10 w-full rounded-lg border border-input bg-background px-3"
              >
                {EVENT_REPORT_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="font-semibold">Tiêu đề *</span>
              <Input value={title} onChange={(e) => setTitle(e.target.value.slice(0, TITLE_MAX))} disabled={busy} />
            </label>
            <label className="block space-y-1.5">
              <span className="font-semibold">Nội dung *</span>
              <Textarea
                value={content}
                onChange={(e) => setContent(e.target.value.slice(0, CONTENT_MAX))}
                rows={5}
                disabled={busy}
                placeholder="Bạn gặp vấn đề gì, ở đâu, lúc nào…"
              />
              <span className="block text-right text-xs text-muted-foreground">
                {content.length}/{CONTENT_MAX}
              </span>
            </label>
            <label className="block space-y-1.5">
              <span className="font-semibold">Link minh chứng (không bắt buộc, tối đa 5)</span>
              <Textarea value={links} onChange={(e) => setLinks(e.target.value)} rows={2} disabled={busy} placeholder="Mỗi link một dòng" />
            </label>
            {formError ? (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-800">
                {formError}
              </p>
            ) : null}
          </div>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={busy}>
              Huỷ
            </Button>
            <Button type="button" onClick={() => void submit()} disabled={busy || !title.trim() || !content.trim()} className="gap-2">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Send className="h-4 w-4" aria-hidden />}
              Gửi báo cáo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
