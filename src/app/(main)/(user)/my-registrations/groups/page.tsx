"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ChevronDown, ChevronsDownUp, ChevronsUpDown, Clock3, Mail, PackageCheck, ScanLine, Ticket, Users } from "lucide-react";
import { cancelRegistrationGroup, listManagedRegistrationGroups, resendGroupTicket } from "@/api/registration-groups";
import RunnerPageHeader from "@/components/runner/RunnerPageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { RegistrationDto } from "@/dto/event.dto";
import type { RegistrationGroupDto } from "@/dto/registration-group.dto";
import { getApiErrorMessage } from "@/lib/error";
import { getRegistrationStatusLabel } from "@/lib/format";
import { PAGE_SHELL_FORM } from "@/lib/page-shell";
import { cn } from "@/lib/utils";

/** Vé đủ điều kiện nhưng thành viên chưa bấm link nhận: còn gửi lại link được. */
function isWaitingClaim(member: RegistrationDto): boolean {
  return (member.status === "confirmed" || member.status === "pending_approval")
    && !member.claimedAtUtc && !member.ticketSuspended;
}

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

  const allCollapsed = !!groups?.length && groups.every((group) => collapsedIds.has(group.id));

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
    {groups && groups.length > 1 && (
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{groups.length} nhóm</p>
        <Button
          type="button"
          variant="ghost"
          className="min-h-11 px-3 text-sm font-semibold"
          onClick={() => setCollapsedIds(allCollapsed ? new Set() : new Set(groups.map((group) => group.id)))}
        >
          {allCollapsed ? <ChevronsUpDown aria-hidden /> : <ChevronsDownUp aria-hidden />}
          {allCollapsed ? "Mở rộng tất cả" : "Thu gọn tất cả"}
        </Button>
      </div>
    )}
    {groups?.map((group) => {
      const open = !collapsedIds.has(group.id);
      const panelId = `group-panel-${group.id}`;
      const eventName = group.eventName || "Nhóm đăng ký";
      const waitingClaim = group.members.filter(isWaitingClaim).length;
      const progress = [
        { label: "Nhận vé", icon: Ticket, done: group.members.filter((m) => m.claimedAtUtc).length },
        { label: "Nhận kit", icon: PackageCheck, done: group.members.filter((m) => m.kitCollectedAtUtc).length },
        { label: "Check-in", icon: ScanLine, done: group.members.filter((m) => m.checkedInAtUtc).length },
      ];
      return <section key={group.id} className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <h2>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => toggleCollapsed(group.id)}
            className="group flex w-full items-center gap-3 px-4 py-4 text-left outline-none transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-orange-500/50 sm:px-5"
          >
            <span className="min-w-0 flex-1">
              <span className="block break-words text-lg font-bold leading-snug tracking-tight">{eventName}</span>
              <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm font-normal text-muted-foreground">
                <span className="inline-flex items-center gap-1.5"><Users className="size-4" aria-hidden />{group.memberCount} thành viên</span>
                {group.status === "pending_payment" && <Badge variant="outline" className="h-auto border-orange-200 bg-orange-50 py-0.5 text-orange-800">Chờ thanh toán</Badge>}
                {waitingClaim > 0 && <Badge variant="outline" className="h-auto border-orange-200 bg-orange-50 py-0.5 text-orange-800">{waitingClaim} người chờ nhận vé</Badge>}
              </span>
            </span>
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors group-hover:border-orange-300 group-hover:text-orange-700">
              <ChevronDown className={cn("size-5 transition-transform motion-reduce:transition-none", open && "rotate-180")} aria-hidden />
            </span>
          </button>
        </h2>
        <dl className="grid grid-cols-3 divide-x divide-border border-t border-border bg-muted/30">
          {progress.map(({ label, icon: Icon, done }) => (
            <div key={label} className="flex flex-col items-center gap-0.5 px-2 py-2.5 sm:flex-row sm:justify-center sm:gap-2">
              <dt className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground sm:text-sm"><Icon className="size-4" aria-hidden />{label}</dt>
              <dd className="font-bold tabular-nums">{done}<span className="text-sm font-medium text-muted-foreground">/{group.memberCount}</span></dd>
            </div>
          ))}
        </dl>
        {group.status === "pending_payment" && (
          <div className="flex flex-wrap items-center gap-2 border-t border-border px-4 py-3 sm:px-5">
            <Button asChild variant="outline" className="min-h-11"><Link href={`/events/${group.eventId}/group-payment?groupId=${group.id}`}>Tiếp tục thanh toán</Link></Button>
            <Button variant="outline" className="min-h-11" disabled={!!sending} onClick={async () => {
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
        <div id={panelId} hidden={!open} className="border-t border-border">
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
                {isWaitingClaim(member) && (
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
