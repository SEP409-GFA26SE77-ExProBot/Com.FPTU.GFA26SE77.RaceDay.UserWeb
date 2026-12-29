"use client";

import { useState } from "react";
import { Check, Loader2, PackageX } from "lucide-react";
import type { RegistrationDto } from "@/dto/event.dto";
import { getRegistrationById } from "@/api/events";
import { getApiErrorMessage } from "@/lib/error";
import { Button } from "@/components/ui/button";
import KitPhotoButton from "./KitPhotoButton";

const outcomes = {
  supplemented: "Đã trao bổ sung kit/vật phẩm còn thiếu",
  verified: "Đã đối chiếu và xác nhận nhận đủ kit",
  other: "Đã xử lý tại quầy",
};

export default function KitSupportStatus({ reg, onChanged }: {
  reg: RegistrationDto;
  onChanged: (patch: Partial<RegistrationDto>) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  if (!reg.kitNotReceivedReportedAtUtc || reg.kitSupport === null) return null;
  const support = reg.kitSupport;
  const resolved = support?.status === "resolved";
  async function refresh() {
    setLoading(true);
    setError("");
    try {
      const latest = await getRegistrationById(reg.id);
      onChanged({ kitSupport: latest.kitSupport });
    } catch (e) {
      setError(getApiErrorMessage(e, "Không cập nhật được. Vui lòng thử lại."));
    } finally {
      setLoading(false);
    }
  }
  return (
    <section aria-label="Yêu cầu hỗ trợ kit" className="space-y-2 rounded-lg border bg-muted/30 p-3 text-sm">
      <p className="flex items-center gap-2 font-semibold" role="status">
        {resolved ? <Check className="size-4 text-emerald-700" aria-hidden /> : <PackageX className="size-4 text-amber-700" aria-hidden />}
        Hỗ trợ kit · {resolved ? "Đã xử lý" : "Chờ xử lý"}
      </p>
      {resolved ? (
        <>
          <p>{support?.outcome ? outcomes[support.outcome] : "Đã xử lý tại quầy"}</p>
          {support?.resolutionNote ? <p className="whitespace-pre-wrap break-words">{support.resolutionNote}</p> : null}
          {support?.resolvedAtUtc ? <p className="text-muted-foreground">{new Date(support.resolvedAtUtc).toLocaleString("vi-VN")}</p> : null}
          {support?.hasResolutionPhoto ? <KitPhotoButton registrationId={reg.id} resolution /> : null}
        </>
      ) : (
        <>
          <p>Bạn vui lòng đến quầy phát kit để nhân sự kiểm tra và hỗ trợ.</p>
          <Button type="button" variant="outline" className="min-h-11" onClick={() => void refresh()} disabled={loading}>
            {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            {loading ? "Đang cập nhật…" : "Cập nhật trạng thái"}
          </Button>
        </>
      )}
      {error ? <p role="alert" className="text-destructive">{error}</p> : null}
    </section>
  );
}
