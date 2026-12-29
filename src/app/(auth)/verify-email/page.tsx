"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { VerifyEmailCard } from "@/components/auth/VerifyEmailCard";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import { ticketClaimRequest, type ClaimContext } from "@/api/ticket-claim";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const emailParam = searchParams.get("email") || "";
  const claiming = searchParams.get("claim") === "1";
  const [invitation, setInvitation] = useState<ClaimContext>();
  const [error, setError] = useState("");

  useEffect(() => {
    if (!claiming) return;
    let active = true;
    ticketClaimRequest<ClaimContext>("context")
      .then((context) => { if (active) setInvitation(context); })
      .catch((err: Error) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [claiming]);

  if (claiming && !invitation) return <div className="auth-card">
    <p role={error ? "alert" : "status"}>{error || "Đang tải lời mời nhận vé…"}</p>
    {error && <Link href="/claim-ticket" className="auth-switch-link">Kiểm tra lại lời mời</Link>}
  </div>;

  return <VerifyEmailCard initialEmail={claiming ? invitation!.email : emailParam}
    lockEmail={claiming} redirectOnSuccess={claiming ? "/login?from=%2Fclaim-ticket" : "/login"} />;
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="auth-card flex items-center justify-center p-12 text-ink-soft">
          <Loader2 className="animate-spin text-brand mr-2" size={24} />
          <span>Đang tải trang xác thực…</span>
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
