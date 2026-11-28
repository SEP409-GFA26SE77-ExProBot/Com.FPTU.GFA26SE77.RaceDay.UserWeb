"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ExternalLink, Loader2, Send, ShieldAlert, ShieldCheck } from "lucide-react";
import { getOrganizerSuspension, submitSuspensionAppeal, type OrganizerSuspension } from "@/api/suspension";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { getApiErrorMessage } from "@/lib/error";
import { PAGE_SHELL_NARROW } from "@/lib/page-shell";

const MESSAGE_MAX = 2000;
const LINKS_MAX = 5;

const APPEAL_STATUS: Record<string, { label: string; className: string }> = {
  pending: { label: "Đang chờ Manager xem xét", className: "border-amber-300 bg-amber-50 text-amber-900" },
  approved: { label: "Đã chấp nhận · giải được gỡ đình chỉ", className: "border-emerald-300 bg-emerald-50 text-emerald-900" },
  declined: { label: "Bị từ chối", className: "border-red-300 bg-red-50 text-red-900" },
};

function formatDateTime(iso?: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric", hour12: false });
}

/** Trang giải trình / kháng cáo khi Manager đình chỉ giải. Chỉ Manager gỡ đình chỉ (khi chấp nhận kháng cáo). */
export default function OrganizerSuspensionAppeal({ eventId }: { eventId: string }) {
  const [data, setData] = useState<OrganizerSuspension | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [links, setLinks] = useState("");
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await getOrganizerSuspension(eventId));
      setError(null);
    } catch (e) {
      setError(getApiErrorMessage(e, "Không tải được thông tin đình chỉ."));
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const submit = async () => {
    if (sending) return;
    const evidence = links.split(/\s+/).map((l) => l.trim()).filter(Boolean);
    if (!message.trim()) return setFormError("Vui lòng nhập nội dung giải trình.");
    if (evidence.length > LINKS_MAX) return setFormError(`Tối đa ${LINKS_MAX} link minh chứng.`);
    if (evidence.some((l) => !/^https?:\/\//i.test(l))) {
      return setFormError("Link minh chứng phải bắt đầu bằng http:// hoặc https://.");
    }
    setSending(true);
    setFormError(null);
    try {
      setData(await submitSuspensionAppeal(eventId, { message, evidenceLinks: evidence }));
      setMessage("");
      setLinks("");
      setSent(true);
    } catch (e) {
      setFormError(getApiErrorMessage(e, "Gửi kháng cáo thất bại."));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className={`${PAGE_SHELL_NARROW} space-y-5 py-1`}>
      <Link
        href={`/organizer/events/${eventId}`}
        className="inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden /> Về trang giải
      </Link>
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Giải trình / kháng cáo</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-foreground">{data?.eventName || "Giải của bạn"}</h1>
      </div>

      {error ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="flex min-h-[30vh] items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> Đang tải…
        </div>
      ) : !data ? null : !data.suspended ? (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <p>Giải hiện không bị đình chỉ.</p>
        </div>
      ) : (
        <>
          <section className="space-y-2 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-900">
            <p className="flex items-center gap-2 text-base font-bold">
              <ShieldAlert className="h-5 w-5" aria-hidden />
              {data.kind === "package-expired" ? "Giải bị khoá do hết hạn gói tổ chức" : "Giải đang bị đình chỉ"}
            </p>
            {data.reason ? <p className="whitespace-pre-wrap">Lý do: {data.reason}</p> : null}
            {data.suspendedAtUtc ? <p className="text-red-800/80">Từ {formatDateTime(data.suspendedAtUtc)}</p> : null}
            <p className="text-red-800/80">
              Giải không hiển thị công khai và không nhận đăng ký mới. Đăng ký, thanh toán và kết quả hiện có được giữ nguyên.
            </p>
          </section>

          {data.kind === "manager" ? (
            data.canAppeal ? (
              <section className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
                <div>
                  <h2 className="text-lg font-bold text-foreground">Gửi giải trình / kháng cáo</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Trình bày đã khắc phục những gì và kèm link minh chứng (Drive, ảnh, văn bản…). Manager sẽ xem và quyết
                    định gỡ hoặc giữ đình chỉ.
                  </p>
                </div>
                <label className="block space-y-1.5 text-sm">
                  <span className="font-semibold text-foreground">Nội dung giải trình *</span>
                  <Textarea
                    value={message}
                    onChange={(e) => setMessage(e.target.value.slice(0, MESSAGE_MAX))}
                    rows={7}
                    disabled={sending}
                    placeholder="VD: Chúng tôi đã hoàn tiền thu sai cho 32 VĐV ngày 25/11, đính kèm sao kê…"
                  />
                  <span className="block text-right text-xs text-muted-foreground">
                    {message.length}/{MESSAGE_MAX}
                  </span>
                </label>
                <label className="block space-y-1.5 text-sm">
                  <span className="font-semibold text-foreground">Link minh chứng (không bắt buộc, tối đa {LINKS_MAX})</span>
                  <Textarea
                    value={links}
                    onChange={(e) => setLinks(e.target.value)}
                    rows={3}
                    disabled={sending}
                    placeholder="Mỗi link một dòng"
                  />
                </label>
                {formError ? (
                  <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                    {formError}
                  </p>
                ) : null}
                <Button type="button" onClick={() => void submit()} disabled={sending || !message.trim()} className="gap-2">
                  {sending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Send className="h-4 w-4" aria-hidden />}
                  Gửi kháng cáo
                </Button>
              </section>
            ) : (
              <div role="status" className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900">
                {sent ? "Đã gửi kháng cáo. " : ""}Kháng cáo của bạn đang chờ Manager xem xét. Bạn sẽ thấy quyết định ở đây.
              </div>
            )
          ) : (
            <div className="rounded-2xl border border-border p-5 text-sm text-muted-foreground">
              Khoá do hết hạn gói không thể kháng cáo. Vui lòng gia hạn hoặc liên hệ RaceDay.
            </div>
          )}

          {data.appeals.length > 0 ? (
            <section className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Các lần kháng cáo</h2>
              <ol className="space-y-3">
                {data.appeals.map((appeal) => {
                  const meta = APPEAL_STATUS[appeal.status] ?? { label: appeal.status, className: "border-border" };
                  return (
                    <li key={appeal.id} className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-muted-foreground">Gửi lúc {formatDateTime(appeal.submittedAtUtc)}</span>
                        <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${meta.className}`}>{meta.label}</span>
                      </div>
                      <p className="whitespace-pre-wrap text-sm text-foreground">{appeal.message}</p>
                      {appeal.evidenceLinks.length > 0 ? (
                        <ul className="mt-2 space-y-1">
                          {appeal.evidenceLinks.map((link) => (
                            <li key={link}>
                              <a
                                href={link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex max-w-full items-center gap-1 break-all text-sm font-semibold text-foreground underline-offset-2 hover:underline"
                              >
                                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden /> {link}
                              </a>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                      {appeal.status !== "pending" ? (
                        <p className="mt-3 rounded-xl bg-muted px-3 py-2 text-sm">
                          <span className="font-semibold">Manager ({formatDateTime(appeal.decidedAtUtc)}):</span>{" "}
                          {appeal.decisionNote || "Không có ghi chú."}
                        </p>
                      ) : null}
                    </li>
                  );
                })}
              </ol>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
