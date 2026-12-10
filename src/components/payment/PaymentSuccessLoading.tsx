import { CheckCircle2, Loader2 } from "lucide-react";

interface PaymentSuccessLoadingProps {
  title?: string;
  description?: string;
}

/**
 * Màn "Thanh toán thành công" + loader xanh lá — giữ nguyên từ lúc PayOS báo PAID
 * cho tới khi đơn có BIB/QR (hoặc chuyển sang chờ BTC duyệt).
 */
export default function PaymentSuccessLoading({
  title = "Thanh toán thành công!",
  description = "Đang xác nhận đơn và cấp số BIB / mã QR…",
}: PaymentSuccessLoadingProps) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
      <div className="h-20 w-20 rounded-full bg-emerald-500/10 flex items-center justify-center mb-5">
        <CheckCircle2 className="h-12 w-12 text-emerald-500" />
      </div>
      <h2 className="text-xl font-bold text-foreground mb-1">{title}</h2>
      <p className="text-sm text-muted-foreground">{description}</p>
      <Loader2 className="mt-3 h-5 w-5 text-emerald-500 animate-spin" />
    </div>
  );
}
