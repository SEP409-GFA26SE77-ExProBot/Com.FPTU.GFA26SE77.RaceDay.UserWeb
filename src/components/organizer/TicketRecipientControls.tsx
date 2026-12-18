"use client";

import { useState, type FormEvent } from "react";
import api from "@/config/axios";
import type { ApiRegistration } from "@/dto/organizer.dto";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getApiErrorMessage } from "@/lib/error";

export default function TicketRecipientControls({ registration }: { registration: ApiRegistration }) {
  const [email, setEmail] = useState(registration.email);
  const [claimed, setClaimed] = useState(Boolean(registration.claimedAtUtc));
  const [suspended, setSuspended] = useState(Boolean(registration.ticketSuspended));
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ error: boolean; text: string }>();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const reason = String(new FormData(form).get("reason") || "").trim();
    const path = `api/v1/event/organizer/registrations/${registration.id}`;
    setBusy(true);
    try {
      if (claimed && !suspended) {
        await api.post(path + "/suspend-ticket", { reason });
        setSuspended(true);
        setFeedback({ error: false, text: "Đã tạm khóa vé để đối chiếu." });
      } else {
        await api.patch(path + "/recipient-email", { email, reason, reissue: suspended });
        setClaimed(false);
        setSuspended(false);
        setFeedback({ error: false, text: "Đã cập nhật email và yêu cầu gửi link mới." });
      }
      form.reset();
    } catch (error) {
      setFeedback({ error: true, text: getApiErrorMessage(error, "Không cập nhật được vé.") });
    } finally { setBusy(false); }
  }

  return <form onSubmit={(event) => void submit(event)} className="mb-5 space-y-3 rounded-xl border p-4">
    <h3 className="font-semibold">Email nhận vé</h3>
    <p className="text-sm text-muted-foreground">Đối chiếu hồ sơ và giấy tờ VĐV trước khi sửa email hoặc cấp lại vé.</p>
    <label className="block text-sm">Địa chỉ email
      <Input type="email" value={email} required readOnly={claimed && !suspended} onChange={(e) => setEmail(e.target.value)} maxLength={100} />
    </label>
    <label className="block text-sm">Lý do
      <Input name="reason" required maxLength={500} />
    </label>
    <Button type="submit" disabled={busy} variant="outline">
      {suspended ? "Cấp lại vé sau đối chiếu" : claimed ? "Tạm khóa vé" : "Sửa email và gửi link mới"}
    </Button>
    {feedback && <p role={feedback.error ? "alert" : "status"} className="text-sm">{feedback.text}</p>}
  </form>;
}
