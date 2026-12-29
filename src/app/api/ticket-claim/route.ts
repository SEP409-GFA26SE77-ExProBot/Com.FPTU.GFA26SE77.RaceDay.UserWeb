import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, backendOrigin, cookieOptions, sameOriginMutation } from "@/lib/server-auth";
import { isStaffToken } from "@/lib/staff-account";

const CLAIM_COOKIE = "raceday_ticket_claim";

export async function POST(request: NextRequest) {
  if (!sameOriginMutation(request)) {
    return NextResponse.json({ message: "Yêu cầu không hợp lệ." }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const action = body?.action;
  if (action !== "context" && action !== "register" && action !== "accept") {
    return NextResponse.json({ message: "Yêu cầu không hợp lệ." }, { status: 400 });
  }

  const token = action === "context" && typeof body.token === "string"
    ? body.token : request.cookies.get(CLAIM_COOKIE)?.value;
  if (!token || !/^[a-f0-9]{32}\.[a-f0-9]{64}$/.test(token)) {
    return NextResponse.json({ message: "Hãy mở link nhận vé trong email." }, { status: 400 });
  }

  const cookie = request.cookies.get(SESSION_COOKIE)?.value;
  const session = isStaffToken(cookie) ? undefined : cookie;
  const upstream = await fetch(backendOrigin() + "/api/v1/event/ticket-claims/" + action, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(action === "accept" && session ? { Authorization: "Bearer " + session } : {}),
    },
    body: JSON.stringify({ token, username: body.username, password: body.password, fullName: body.fullName, phone: body.phone }),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  }).catch(() => null);
  if (!upstream) return NextResponse.json({ message: "Không thể kết nối. Vui lòng thử lại." }, { status: 502 });

  const response = new NextResponse(upstream.body, {
    status: upstream.status,
    headers: { "Cache-Control": "no-store", "Content-Type": "application/json", "Referrer-Policy": "no-referrer" },
  });
  if (upstream.ok && action === "context" && typeof body.token === "string") {
    response.cookies.set(CLAIM_COOKIE, token, { ...cookieOptions, path: "/api/ticket-claim", maxAge: 48 * 60 * 60 });
  }
  return response;
}
