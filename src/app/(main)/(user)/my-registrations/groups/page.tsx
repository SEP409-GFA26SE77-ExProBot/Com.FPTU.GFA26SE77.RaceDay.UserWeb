"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ChevronDown, Clock3, Mail, PackageCheck, ScanLine, Ticket, Users } from "lucide-react";
import { cancelRegistrationGroup, listManagedRegistrationGroups, resendGroupTicket } from "@/api/registration-groups";
import RunnerPageHeader from "@/components/runner/RunnerPageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { RegistrationGroupDto } from "@/dto/registration-group.dto";
import { getApiErrorMessage } from "@/lib/error";
import { getRegistrationStatusLabel } from "@/lib/format";
import { PAGE_SHELL_FORM } from "@/lib/page-shell";
import { cn } from "@/lib/utils";

export default function ManagedGroupsPage() {
  const router = useRouter();
  const [groups, setGroups] = useState<RegistrationGroupDto[]>();
  const [feedback, setFeedback] = useState<{ error: boolean; text: string }>();
  const [sending, setSending] = useState<string>();
  const [collapsedIds, setCollapsedIds] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    let active = true;
    listManagedRegistrationGroups()
      .then((result) => { if (active) setGroups(result); })
      .catch((error: unknown) => {
        if (active) setFeedback({ error: true, text: getApiErrorMessage(error, "Không tải được danh sách nhóm.") });
      });
    return () => { active = false; };
  }, []);

  function toggleCollapsed(groupId: string) {
    setCollapsedIds((current) => {
      const next = new Set(current);
      if (!next.delete(groupId)) next.add(groupId);
      return next;
    });
  }

  async function resend(groupId: string, registrationId: string) {
    setSending(registrationId);
    try {
      await resendGroupTicket(groupId, registrationId);
      setFeedback({ error: false, text: "Đã yêu cầu gửi lại link nhận vé." });
    } catch (error) {
      setFeedback({ error: true, text: getApiErrorMessage(error, "Không gửi lại được link.") });
    } finally { setSending(undefined); }
  }

  return <div className={`${PAGE_SHELL_FORM} space-y-5 py-8`}>
    <RunnerPageHeader
      title="Nhóm tôi quản lý"
      description="Xem BIB và theo dõi nhận vé, nhận race kit, check-in của từng thành viên. Mỗi người tự check-in bằng tài khoản của mình."
      actions={<Button asChild variant="outline" className="min-h-11"><Link href="/my-registrations">Vé của tôi</Link></Button>}
    />
    {feedback && <p role={feedback.error ? "alert" : "status"} className={`rounded-xl border p-4 text-sm ${feedback.error ? "border-red-200 bg-red-50 text-red-800" : "border-border bg-card text-foreground"}`}>{feedback.text}</p>}
    {!groups && !feedback && <p role="status">Đang tải nhóm…</p>}
    {groups?.length === 0 && <p>Bạn chưa có nhóm nhận vé qua email.</p>}
    {groups?.map((group) => {
      const open = !collapsedIds.has(group.id);
      const panelId = `group-panel-${group.id}`;
      const eventName = group.eventName || "Nhóm đăng ký";
      return <section key={group.id} className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className={cn("bg-muted/30 p-4 sm:p-5", open && "border-b border-border")}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="break-words text-lg font-bold tracking-tight sm:text-xl">{eventName}</h2>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground"><Users className="size-4" aria-hidden />{group.memberCount} thành viên</p>
            </div>
            <Button
              type="button"
              variant="ghost"
              aria-expanded={open}
              aria-controls={panelId}
              onClick={() => toggleCollapsed(group.id)}
              className="min-h-11 shrink-0 px-3 text-sm font-semibold"
            >
              <span>{open ? "Thu gọn" : "Mở rộng"}<span className="sr-only"> {eventName}</span></span>
              <ChevronDown className={cn("transition-transform motion-reduce:transition-none", open && "rotate-180")} aria-hidden />
            </Button>
          </div>
          <dl className="mt-4 grid gap-2 sm:grid-cols-3">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-3 py-2.5 text-foreground">
              <dt className="flex items-center gap-2 text-sm font-medium text-muted-foreground"><Ticket className="size-4" aria-hidden />Đã nhận vé</dt>
              <dd className="text-2xl font-bold tabular-nums">{group.members.filter((m) => m.claimedAtUtc).length}<span className="ml-0.5 text-sm font-medium text-muted-foreground">/{group.memberCount}</span></dd>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-3 py-2.5 text-foreground">
              <dt className="flex items-center gap-2 text-sm font-medium text-muted-foreground"><PackageCheck className="size-4" aria-hidden />Đã nhận kit</dt>
              <dd className="text-2xl font-bold tabular-nums">{group.members.filter((m) => m.kitCollectedAtUtc).length}<span className="ml-0.5 text-sm font-medium text-muted-foreground">/{group.memberCount}</span></dd>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-3 py-2.5 text-foreground">
              <dt className="flex items-center gap-2 text-sm font-medium text-muted-foreground"><ScanLine className="size-4" aria-hidden />Đã check-in</dt>
              <dd className="text-2xl font-bold tabular-nums">{group.members.filter((m) => m.checkedInAtUtc).length}<span className="ml-0.5 text-sm font-medium text-muted-foreground">/{group.memberCount}</span></dd>
            </div>
          </dl>
        </div>
        <div id={panelId} hidden={!open}>
          {group.status === "pending_payment" && (
            <div className="flex flex-wrap items-center gap-2 px-4 pt-4 sm:px-5">
              <Button asChild variant="outline"><Link href={`/events/${group.eventId}/group-payment?groupId=${group.id}`}>Tiếp tục thanh toán</Link></Button>
              <Button variant="outline" disabled={!!sending} onClick={async () => {
                if (!window.confirm("Hủy đơn chưa thanh toán để đăng ký lại và sửa email? Chỗ đang giữ sẽ được nhả.")) return;
                setSending(group.id);
                try {
                  await cancelRegistrationGroup(group.id);
                  router.push(`/events/${group.eventId}/register-group`);
                } catch (error) {
                  setFeedback({ error: true, text: getApiErrorMessage(error, "Không thể hủy đơn này.") });
                } finally { setSending(undefined); }
              }}>Hủy đơn để sửa thông tin</Button>
            </div>
          )}
          <ul className="divide-y divide-border px-4 sm:px-5">
            {group.members.map((member) => {
              const eligible = member.status === "confirmed" || member.status === "pending_approval";
              return <li key={member.id} className="flex flex-col gap-3 py-5 lg:flex-row lg:items-center lg:justify-between lg:gap-5">
                <div className="min-w-0 flex-1 space-y-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="break-words font-semibold">{member.fullName}</p>
                      <Badge variant="outline" className="h-auto whitespace-normal bg-muted/50 py-1 text-foreground">{getRegistrationStatusLabel(member.status)}</Badge>
                      {member.ticketSuspended && <Badge variant="outline" className="h-auto border-red-200 bg-red-50 py-1 text-red-800">Vé tạm khóa</Badge>}
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">{member.distanceName || (member.distanceKm ? `${member.distanceKm} km` : "Chưa có cự ly")}{member.bibNumber ? ` · BIB ${member.bibNumber}` : " · Chưa có BIB"}</p>
                    <p className="mt-1 break-all text-sm text-muted-foreground">{member.email}</p>
                  </div>
                  <dl className="flex flex-wrap gap-x-5 gap-y-3">
                    <div className="space-y-1">
                      <dt className="text-xs font-medium text-muted-foreground">Nhận vé</dt>
                      <dd><Badge variant="outline" className={`h-auto py-1 ${member.claimedAtUtc ? "border-transparent bg-muted/60 text-muted-foreground" : eligible && !member.ticketSuspended ? "border-orange-200 bg-orange-50 text-orange-800" : "bg-card text-muted-foreground"}`}>
                        {member.claimedAtUtc ? <CheckCircle2 aria-hidden /> : <Clock3 aria-hidden />}
                        {member.claimedAtUtc ? "Đã nhận vé" : eligible ? "Chờ nhận vé" : "Chưa thể nhận vé"}
                      </Badge></dd>
                    </div>
                    <div className="space-y-1">
                      <dt className="text-xs font-medium text-muted-foreground">Race kit</dt>
                      <dd><Badge variant="outline" className={`h-auto py-1 ${member.kitCollectedAtUtc ? "border-transparent bg-muted/60 text-muted-foreground" : "bg-card text-muted-foreground"}`}>
                        <PackageCheck aria-hidden />{member.kitCollectedAtUtc ? "Đã nhận kit" : "Chưa nhận kit"}
                      </Badge></dd>
                    </div>
                    <div className="space-y-1">
                      <dt className="text-xs font-medium text-muted-foreground">Có mặt tại giải</dt>
                      <dd><Badge variant="outline" className={`h-auto py-1 ${member.checkedInAtUtc ? "border-transparent bg-muted/60 text-muted-foreground" : "bg-card text-muted-foreground"}`}>
                        <ScanLine aria-hidden />{member.checkedInAtUtc ? "Đã check-in" : "Chưa check-in"}
                      </Badge></dd>
                    </div>
                  </dl>
                </div>
                {eligible && !member.claimedAtUtc && !member.ticketSuspended && (
                  <Button variant="outline" className="min-h-11 self-start border-orange-200 text-orange-800 hover:border-orange-300 hover:bg-orange-50 hover:text-orange-900 focus-visible:border-orange-500 focus-visible:ring-orange-500/25 lg:self-center" disabled={!!sending} onClick={() => void resend(group.id, member.id)}>
                    <Mail aria-hidden />
                    {sending === member.id ? "Đang gửi…" : "Gửi lại link"}
                  </Button>
                )}
              </li>;
            })}
          </ul>
        </div>
      </section>;
    })}
  </div>;
}
