"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { cancelRegistrationGroup, listManagedRegistrationGroups, resendGroupTicket } from "@/api/registration-groups";
import { Button } from "@/components/ui/button";
import type { RegistrationGroupDto } from "@/dto/registration-group.dto";
import { getApiErrorMessage } from "@/lib/error";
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
    <Link href="/my-registrations" className="text-sm underline">Vé của tôi</Link>
    <h1 className="text-2xl font-bold">Nhóm tôi quản lý</h1>
    {feedback && <p role={feedback.error ? "alert" : "status"}>{feedback.text}</p>}
    {!groups && !feedback && <p role="status">Đang tải nhóm…</p>}
    {groups?.length === 0 && <p>Bạn chưa có nhóm nhận vé qua email.</p>}
    {groups?.map((group) => <section key={group.id} className="rounded-2xl border bg-card p-5">
      <h2 className="text-lg font-bold">{group.eventName || "Nhóm đăng ký"}</h2>
      <p className="mt-2 text-sm">
        Nhận vé {group.members.filter((m) => m.claimedAtUtc).length}/{group.memberCount} · Phát kit {group.members.filter((m) => m.kitCollectedAtUtc).length}/{group.memberCount} · Có mặt {group.members.filter((m) => m.checkedInAtUtc).length}/{group.memberCount}
      </p>
      {group.status === "pending_payment" && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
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
      <ul className="mt-4 divide-y">
        {group.members.map((member) => {
          const eligible = member.status === "confirmed" || member.status === "pending_approval";
          return <li key={member.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="font-semibold">{member.fullName} · {member.distanceName}</p>
              <p className="break-all text-sm">{member.email}</p>
              <p className="text-sm text-muted-foreground">
                {member.ticketSuspended ? "Vé đang tạm khóa" : member.claimedAtUtc ? "Đã nhận vé" : eligible ? "Chờ nhận vé" : "Chưa thể nhận vé"}
                {" · "}{member.checkedInAtUtc ? "Có mặt" : "Chưa check-in"}
              </p>
            </div>
            {eligible && !member.claimedAtUtc && !member.ticketSuspended && (
              <Button variant="outline" disabled={!!sending} onClick={() => void resend(group.id, member.id)}>
                {sending === member.id ? "Đang gửi…" : "Gửi lại link"}
              </Button>
            )}
          </li>;
        })}
      </ul>
    </section>)}
  </div>;
}
