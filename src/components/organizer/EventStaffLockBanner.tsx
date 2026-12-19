import { Lock } from "lucide-react";

/** Thông báo khoá thay đổi nhân sự khi giải đã bắt đầu. */
export default function EventStaffLockBanner({
  reason,
}: {
  reason?: string | null;
}) {
  return (
    <div
      role="status"
      className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
    >
      <Lock className="mt-0.5 h-4 w-4 shrink-0" />
      <p>
        <span className="font-semibold">Giải đã bắt đầu.</span>{" "}
        {reason ||
          "Không thể thêm, đổi vị trí hoặc gỡ nhân sự / nhiếp ảnh gia nữa."}{" "}
        Danh sách và bản đồ vẫn xem được.
      </p>
    </div>
  );
}
