export type ClaimContext = {
  email: string;
  fullName: string;
  phone: string | null;
  account: "new" | "existing" | "pending" | "locked";
};

export async function ticketClaimRequest<T>(
  action: "context" | "register" | "accept",
  values?: Record<string, string>,
): Promise<T> {
  const response = await fetch("/api/ticket-claim", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...values }),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new Error(payload?.error || payload?.message || "Không thể nhận vé. Vui lòng thử lại.");
  return payload as T;
}
