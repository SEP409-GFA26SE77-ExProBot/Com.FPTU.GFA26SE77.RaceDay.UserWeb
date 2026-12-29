import { OctagonX } from "lucide-react";
import { formatMedicalLabels, hasSpecialMedical } from "@/lib/registration-medical";

type Props = {
  codes: string[];
  /** Việc người dùng có thể làm tiếp, tùy form. */
  hint?: string;
};

/** Báo từ chối ngay khi VĐV tích bất kỳ bệnh lý nào (BE cũng chặn khi gửi đơn). */
export default function MedicalRefusal({ codes, hint }: Props) {
  const refused = hasSpecialMedical(codes);
  return (
    // Vùng live luôn có mặt để trình đọc màn hình đọc được khi nội dung xuất hiện.
    <div role="alert">
      {refused ? (
        <div className="mt-3 flex items-start gap-3 rounded-lg border border-line bg-wash px-4 py-3 text-ink-soft">
          <OctagonX className="mt-0.5 size-5 shrink-0 text-red-700" aria-hidden />
          <div className="min-w-0 text-sm leading-relaxed">
            <p className="font-bold text-red-700">Không đủ điều kiện đăng ký</p>
            <p>
              Đã khai báo:{" "}
              <span className="font-semibold text-ink">{formatMedicalLabels(codes)}</span>. Vì an toàn, giải
              không nhận VĐV có bệnh lý hoặc tình trạng sức khỏe này.{hint ? ` ${hint}` : ""}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
