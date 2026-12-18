"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock3, Mail, PackageCheck, ScanLine, Ticket, Users } from "lucide-react";
import { cancelRegistrationGroup, listManagedRegistrationGroups, resendGroupTicket } from "@/api/registration-groups";
import RunnerPageHeader from "@/components/runner/RunnerPageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { RegistrationGroupDto } from "@/dto/registration-group.dto";
import { getApiErrorMessage } from "@/lib/error";
import { getRegistrationStatusColor, getRegistrationStatusLabel } from "@/lib/format";
import { PAGE_SHELL_FORM } from "@/lib/page-shell";

export default function ManagedGroupsPage() {
  const router = useRouter();
  const [groups, setGroups] = useState<RegistrationGroupDto[]>();
  const [feedback, setFeedback] = useState<{ error: boolean; text: string }>();
  const [sending, setSending] = useState<string>();
  useEffect(() => {
    let active = true;
    listManagedRegistrationGroups()
      .then((result) => { if (active) setGroups(result); })
      .catch((error: unknown) => {
        if (active) setFeedback({ error: true, text: getApiErrorMessage(error, "Không tải được danh sách nhóm.") });
      });
    return () => { active = false; };
  }, []);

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
      description="Theo dõi nhận vé, nhận race kit và check-in của từng thành viên."
      actions={<Button asChild variant="outline" className="min-h-11"><Link href="/my-registrations">Vé của tôi</Link></Button>}
    />
    {feedback && <p role={feedback.error ? "alert" : "status"} className={`rounded-xl border p-4 text-sm ${feedback.error ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>{feedback.text}</p>}
    {!groups && !feedback && <p role="status">Đang tải nhóm…</p>}
    {groups?.length === 0 && <p>Bạn chưa có nhóm nhận vé qua email.</p>}
    {groups?.map((group) => <section key={group.id} className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <div className="border-b border-border bg-orange-50/50 p-4 sm:p-5">
        <h2 className="text-lg font-bold">{group.eventName || "Nhóm đăng ký"}</h2>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground"><Users className="size-4" aria-hidden />{group.memberCount} thành viên</p>
        <dl className="mt-4 grid gap-2 sm:grid-cols-3">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2.5 text-blue-800">
            <dt className="flex items-center gap-2 text-sm font-medium"><Ticket className="size-4" aria-hidden />Đã nhận vé</dt>
            <dd className="text-lg font-bold tabular-nums">{group.members.filter((m) => m.claimedAtUtc).length}/{group.memberCount}</dd>
          </div>
          <div className="flex items-center justify-between gap-3 rounded-xl border border-violet-200 bg-violet-50 px-3 py-2.5 text-violet-800">
            <dt className="flex items-center gap-2 text-sm font-medium"><PackageCheck className="size-4" aria-hidden />Đã nhận kit</dt>
            <dd className="text-lg font-bold tabular-nums">{group.members.filter((m) => m.kitCollectedAtUtc).length}/{group.memberCount}</dd>
          </div>
          <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-emerald-800">
            <dt className="flex items-center gap-2 text-sm font-medium"><ScanLine className="size-4" aria-hidden />Đã check-in</dt>
            <dd className="text-lg font-bold tabular-nums">{group.members.filter((m) => m.checkedInAtUtc).length}/{group.memberCount}</dd>
          </div>
        </dl>
      </div>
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
                  <Badge variant="outline" className={`h-auto whitespace-normal py-1 ${getRegistrationStatusColor(member.status)}`}>{getRegistrationStatusLabel(member.status)}</Badge>
                  {member.ticketSuspended && <Badge variant="outline" className="h-auto border-red-200 bg-red-50 py-1 text-red-800">Vé tạm khóa</Badge>}
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{member.distanceName || (member.distanceKm ? `${member.distanceKm} km` : "Chưa có cự ly")}{member.bibNumber ? ` · BIB ${member.bibNumber}` : " · Chưa có BIB"}</p>
                <p className="mt-1 break-all text-sm text-muted-foreground">{member.email}</p>
              </div>
              <dl className="flex flex-wrap gap-x-5 gap-y-3">
                <div className="space-y-1">
                  <dt className="text-xs font-medium text-muted-foreground">Nhận vé</dt>
                  <dd><Badge variant="outline" className={`h-auto py-1 ${member.claimedAtUtc ? "border-blue-200 bg-blue-50 text-blue-800" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
                    {member.claimedAtUtc ? <CheckCircle2 aria-hidden /> : <Clock3 aria-hidden />}
                    {member.claimedAtUtc ? "Đã nhận vé" : eligible ? "Chờ nhận vé" : "Chưa thể nhận vé"}
                  </Badge></dd>
                </div>
                <div className="space-y-1">
                  <dt className="text-xs font-medium text-muted-foreground">Race kit</dt>
                  <dd><Badge variant="outline" className={`h-auto py-1 ${member.kitCollectedAtUtc ? "border-violet-200 bg-violet-50 text-violet-800" : "border-slate-200 bg-slate-50 text-slate-700"}`}>
                    <PackageCheck aria-hidden />{member.kitCollectedAtUtc ? "Đã nhận kit" : "Chưa nhận kit"}
                  </Badge></dd>
                </div>
                <div className="space-y-1">
                  <dt className="text-xs font-medium text-muted-foreground">Có mặt tại giải</dt>
                  <dd><Badge variant="outline" className={`h-auto py-1 ${member.checkedInAtUtc ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
                    <ScanLine aria-hidden />{member.checkedInAtUtc ? "Đã check-in" : "Chưa check-in"}
                  </Badge></dd>
                </div>
              </dl>
            </div>
            {eligible && !member.claimedAtUtc && !member.ticketSuspended && (
              <Button variant="outline" className="min-h-11 self-start lg:self-center" disabled={!!sending} onClick={() => void resend(group.id, member.id)}>
                <Mail aria-hidden />
                {sending === member.id ? "Đang gửi…" : "Gửi lại link"}
              </Button>
            )}
          </li>;
        })}
      </ul>
    </section>)}
  </div>;
}
