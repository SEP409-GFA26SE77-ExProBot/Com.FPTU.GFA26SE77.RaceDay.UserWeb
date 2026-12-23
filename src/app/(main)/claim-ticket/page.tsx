"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { resendVerificationOtp, verifyEmail } from "@/api/auth";
import { OtpInput } from "@/components/auth/OtpInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getApiErrorMessage } from "@/lib/error";
import { useAuthStore } from "@/stores/auth-store";

type ClaimContext = { email: string; account: "new" | "existing" | "pending" | "locked" };

async function request(action: "context" | "register" | "accept", values?: Record<string, string>) {
  const response = await fetch("/api/ticket-claim", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...values }),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new Error(payload?.error || payload?.message || "Không thể nhận vé. Vui lòng thử lại.");
  return payload;
}

export default function ClaimTicketPage() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const [context, setContext] = useState<ClaimContext>();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [otp, setOtp] = useState("");

  useEffect(() => {
    const token = window.location.hash.slice(1);
    let active = true;
    request("context", token ? { token } : undefined)
      .then((data: ClaimContext) => {
        if (token) window.history.replaceState(null, "", "/claim-ticket");
        if (active) setContext(data);
      })
      .catch((err: Error) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    setMessage("");
    try { await work(); }
    catch (err) { setError(err instanceof Error && !("response" in err) ? err.message : getApiErrorMessage(err, "Vui lòng thử lại.")); }
    finally { setBusy(false); }
  }

  function createAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    void run(async () => {
      await request("register", { username: String(fields.get("username")), password: String(fields.get("password")) });
      setContext((previous) => previous && { ...previous, account: "pending" });
      setMessage("Mã xác thực đã được gửi đến email của bạn.");
    });
  }

  function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!context || busy || !/^[0-9]{6}$/.test(otp)) return;
    void run(async () => {
      await verifyEmail({ email: context.email, otp });
      router.push("/login?from=%2Fclaim-ticket");
    });
  }

  return (
    <main className="mx-auto max-w-lg px-4 py-12 sm:py-20">
      <section className="space-y-5 rounded-2xl border bg-card p-6 shadow-sm">
        <h1 className="text-2xl font-bold">Nhận vé RaceDay</h1>
        {loading && <p role="status">Đang kiểm tra lời mời…</p>}
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        {message && <p role="status" className="text-sm">{message}</p>}
        {!loading && !context && <p>Hãy mở lại link trong email hoặc nhờ người đại diện gửi link mới.</p>}
        {context && <>
          <p className="break-all text-sm">Email nhận vé <strong>{context.email}</strong></p>
          {user && user.email?.toLowerCase() !== context.email ? <>
            <p>Bạn đang đăng nhập bằng email khác. Hãy đổi sang đúng tài khoản nhận vé.</p>
            <Button disabled={busy} onClick={() => void run(logout)}>Đổi tài khoản</Button>
          </> : user ? (
            <Button disabled={busy} onClick={() => void run(async () => {
              const { registrationId } = await request("accept");
              router.push("/my-registrations/" + registrationId);
            })}>{busy ? "Đang nhận vé…" : "Nhận vé"}</Button>
          ) : context.account === "new" ? (
            <form className="space-y-4" onSubmit={createAccount}>
              <div><label htmlFor="claim-email">Email</label><Input id="claim-email" readOnly value={context.email} /></div>
              <div><label htmlFor="claim-user">Tên đăng nhập</label><Input id="claim-user" name="username" required autoComplete="username" /></div>
              <div><label htmlFor="claim-password">Mật khẩu</label><Input id="claim-password" name="password" type="password" minLength={8} maxLength={100} required autoComplete="new-password" /></div>
              <Button type="submit" disabled={busy}>Tạo tài khoản và gửi mã OTP</Button>
            </form>
          ) : context.account === "pending" ? (
            <form className="space-y-4" onSubmit={verify}>
              <fieldset className="min-w-0 space-y-2" disabled={busy}>
                <legend className="text-sm font-medium">Mã xác thực email</legend>
                <OtpInput
                  length={6}
                  value={otp}
                  onChange={setOtp}
                  disabled={busy}
                  className="flex justify-between gap-1 sm:gap-2 [&_input]:h-12 [&_input]:w-9 [&_input]:min-w-0 [&_input]:rounded-lg [&_input]:border [&_input]:border-input [&_input]:bg-background [&_input]:text-center [&_input]:text-xl [&_input]:font-semibold [&_input]:text-foreground [&_input:focus]:outline-2 [&_input:focus]:outline-orange-600 sm:[&_input]:w-12"
                />
              </fieldset>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={busy || otp.length !== 6}>Xác thực và đăng nhập</Button>
                <Button type="button" variant="outline" disabled={busy} onClick={() => void run(async () => {
                  await resendVerificationOtp(context.email);
                  setMessage("Đã yêu cầu gửi lại mã xác thực.");
                })}>Gửi lại OTP</Button>
              </div>
              <Link className="text-sm underline" href="/forgot-password">Quên mật khẩu</Link>
            </form>
          ) : context.account === "locked" ? (
            <p>Tài khoản đang bị khóa. Hãy liên hệ bộ phận hỗ trợ.</p>
          ) : (
            <Button asChild><Link href="/login?from=%2Fclaim-ticket">Đăng nhập để nhận vé</Link></Button>
          )}
        </>}
      </section>
    </main>
  );
}
