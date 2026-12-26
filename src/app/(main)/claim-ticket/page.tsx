"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ticketClaimRequest, type ClaimContext } from "@/api/ticket-claim";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/stores/auth-store";

export default function ClaimTicketPage() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const initialized = useAuthStore((state) => state.isInitialized);
  const logout = useAuthStore((state) => state.logout);
  const [context, setContext] = useState<ClaimContext>();
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const onHashChange = () => {
      if (!window.location.hash) return;
      setBusy(true);
      setError("");
      setContext(undefined);
      setAttempt((value) => value + 1);
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    if (!initialized) return;
    let active = true;
    async function continueClaim() {
      try {
        const token = window.location.hash.slice(1);
        const invitation = await ticketClaimRequest<ClaimContext>("context", token ? { token } : undefined);
        if (!active) return;
        if (token) window.history.replaceState(null, "", "/claim-ticket");
        setContext(invitation);
        if (invitation.account === "locked") return;
        if (user && user.email?.toLowerCase() !== invitation.email) return;
        if (invitation.account === "pending") {
          router.replace("/verify-email?claim=1");
        } else if (user) {
          const { registrationId } = await ticketClaimRequest<{ registrationId: string }>("accept");
          if (active) router.replace("/my-registrations/" + registrationId);
        } else {
          router.replace(invitation.account === "new" ? "/register?claim=1" : "/login?from=%2Fclaim-ticket");
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Không thể nhận vé. Vui lòng thử lại.");
      } finally {
        if (active) setBusy(false);
      }
    }
    void continueClaim();
    return () => { active = false; };
  }, [initialized, user, router, attempt]);

  const wrongAccount = user && context && user.email?.toLowerCase() !== context.email;

  return (
    <main className="mx-auto max-w-lg px-4 py-12 sm:py-20">
      <section className="space-y-5 rounded-2xl border bg-card p-6 shadow-sm">
        <h1 className="text-2xl font-bold">Nhận vé RaceDay</h1>
        {(busy || !initialized) && <p role="status">Đang xử lý lời mời nhận vé…</p>}
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        {context && <p className="break-all text-sm">Email nhận vé <strong>{context.email}</strong></p>}
        {context?.account === "locked" ? (
          <p>Tài khoản đang bị khóa. Hãy liên hệ bộ phận hỗ trợ.</p>
        ) : wrongAccount ? <>
          <p>Bạn đang đăng nhập bằng email khác. Hãy đổi sang đúng tài khoản nhận vé.</p>
          <Button disabled={busy} onClick={async () => {
            setBusy(true);
            setError("");
            try { await logout(); }
            catch { setError("Không thể đăng xuất. Vui lòng thử lại."); setBusy(false); }
          }}>Đổi tài khoản</Button>
        </> : null}
        {error && <>
          <Button disabled={busy} onClick={() => {
            setBusy(true);
            setError("");
            setAttempt((value) => value + 1);
          }}>Thử lại</Button>
          {!context && <p>Hãy mở lại link trong email hoặc nhờ người đại diện gửi link mới.</p>}
        </>}
      </section>
    </main>
  );
}
