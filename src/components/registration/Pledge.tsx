import Link from "next/link";

/** Khung + chữ đỏ cho mọi câu cam kết / xác nhận của VĐV trong luồng đăng ký. */
export const PLEDGE_BOX = "border-red-300 bg-red-50";
export const PLEDGE_TEXT = "block min-w-0 text-sm font-medium leading-relaxed text-red-800";

function PledgeLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="font-bold underline underline-offset-2 hover:text-red-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
    >
      {children}
      <span className="sr-only"> (mở trong tab mới)</span>
    </Link>
  );
}

/** Dùng span thay cho ul/li vì nội dung nằm trong <label>. */
function PledgeItems({ lead, items }: { lead: string; items: string[] }) {
  return (
    <>
      <strong className="block font-bold text-red-700">{lead}</strong>
      {items.map((item) => (
        <span key={item} className="mt-1.5 flex gap-2">
          <span aria-hidden>•</span>
          <span className="min-w-0">{item}</span>
        </span>
      ))}
    </>
  );
}

/** Cam kết ở phần khai báo sức khỏe. */
export function HealthPledge({ isProxy = false }: { isProxy?: boolean }) {
  return (
    <span className={PLEDGE_TEXT}>
      <strong className="font-bold text-red-700">
        {isProxy
          ? "Tôi cam kết đã được người này đồng ý cho khai báo hộ và khai báo đầy đủ, đúng sự thật mọi bệnh lý, chấn thương của họ."
          : "Tôi cam kết khai báo đầy đủ, đúng sự thật mọi bệnh lý, chấn thương của mình."}
      </strong>{" "}
      Nếu che giấu hoặc khai báo sai, tôi tự chịu toàn bộ trách nhiệm về tai nạn, chi phí và thiệt
      hại phát sinh. {isProxy ? "Người này" : "Tôi"} có thể bị dừng thi đấu và không được hoàn tiền.{" "}
      <PledgeLink href="/terms#dieu-3">Xem điều khoản sức khỏe</PledgeLink>
    </span>
  );
}

/** Xác nhận trách nhiệm khi đăng ký cho một người (đăng ký mới hoặc nộp lại). */
export function LiabilityPledge({ isProxy = false }: { isProxy?: boolean }) {
  const who = isProxy ? "Người tham gia" : "Tôi";
  return (
    <span className={PLEDGE_TEXT}>
      <PledgeItems
        lead="Tôi xác nhận và chịu trách nhiệm về các nội dung sau: *"
        items={[
          "Toàn bộ thông tin cá nhân, sức khỏe và liên hệ khẩn cấp đã khai báo là đúng sự thật.",
          `${who} không mắc bệnh lý nào trong danh sách khai báo và đủ sức khỏe để thi đấu cự ly đã chọn.`,
          `${who} đã hiểu các rủi ro khi chạy bộ như chấn thương, kiệt sức, tai nạn và tự nguyện tham gia.`,
        ]}
      />
      <span className="mt-1.5 block">
        Nội dung đầy đủ: <PledgeLink href="/terms">Điều khoản sử dụng</PledgeLink>
      </span>
    </span>
  );
}

/** Xác nhận của người đăng ký thay cho cả nhóm. */
export function GroupPledge() {
  return (
    <span className={PLEDGE_TEXT}>
      <PledgeItems
        lead="Tôi xác nhận và chịu trách nhiệm về các nội dung sau: *"
        items={[
          "Từng VĐV trong nhóm đã đồng ý cho tôi đăng ký và khai báo thông tin thay họ.",
          "Toàn bộ thông tin cá nhân, sức khỏe và liên hệ khẩn cấp đã khai báo là đúng sự thật.",
          "Không VĐV nào trong nhóm mắc bệnh lý trong danh sách khai báo và tất cả đủ sức khỏe để thi đấu.",
          "Từng VĐV đã hiểu các rủi ro khi chạy bộ như chấn thương, kiệt sức, tai nạn và tự nguyện tham gia.",
          "Đơn nhóm thanh toán một lần và không đổi người sau khi đã thanh toán.",
        ]}
      />
      <span className="mt-1.5 block">
        Nội dung đầy đủ: <PledgeLink href="/terms">Điều khoản sử dụng</PledgeLink>
      </span>
    </span>
  );
}

/** Xác nhận trước khi thanh toán đơn cá nhân. */
export function PaymentPledge() {
  return (
    <span className={PLEDGE_TEXT}>
      <PledgeItems
        lead="Tôi xác nhận trước khi thanh toán: *"
        items={[
          "Đã đọc và chấp nhận quy định của giải.",
          "Đã kiểm tra đúng giải, cự ly, số tiền và thông tin người tham gia.",
          "Vé chỉ được hoàn tiền khi hệ thống thu tiền sai hoặc giải bị BTC hủy. Mọi lý do khác đều không được hoàn.",
        ]}
      />
      <span className="mt-1.5 block">
        Nội dung đầy đủ:{" "}
        <PledgeLink href="/terms/ticket">Điều khoản mua vé và hoàn tiền</PledgeLink>
      </span>
    </span>
  );
}
