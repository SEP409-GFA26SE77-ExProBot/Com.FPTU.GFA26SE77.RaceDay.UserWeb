import { Fragment } from "react";
import Link from "next/link";

/** Khung trung tính cho mọi câu cam kết / xác nhận của VĐV; chỉ cụm từ quan trọng dùng <Key> màu đỏ. */
export const PLEDGE_BOX = "border-line bg-wash";
export const PLEDGE_TEXT = "block min-w-0 text-sm leading-relaxed text-ink-soft";

/** Cụm từ VĐV không được bỏ sót. Chỉ dùng cho hậu quả hoặc điều kiện, không tô cả câu. */
export function Key({ children }: { children: React.ReactNode }) {
  return <strong className="font-semibold text-red-700">{children}</strong>;
}

function PledgeLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="font-semibold text-ink underline underline-offset-2 hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
    >
      {children}
      <span className="sr-only"> (mở trong tab mới)</span>
    </Link>
  );
}

/** Dùng span thay cho ul/li vì nội dung nằm trong <label>. */
function PledgeItems({ lead, items }: { lead: string; items: React.ReactNode[] }) {
  return (
    <>
      <strong className="block font-semibold text-ink">{lead}</strong>
      {items.map((item, i) => (
        <span key={i} className="mt-1.5 flex gap-2">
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
      <strong className="block font-semibold text-ink">
        {isProxy
          ? "Tôi cam kết đã được người này đồng ý cho khai báo hộ và khai báo đầy đủ, đúng sự thật mọi bệnh lý, chấn thương của họ."
          : "Tôi cam kết khai báo đầy đủ, đúng sự thật mọi bệnh lý, chấn thương của mình."}
      </strong>
      <span className="mt-1 block">
        Nếu che giấu hoặc khai báo sai, tôi <Key>tự chịu toàn bộ trách nhiệm</Key> về tai nạn, chi
        phí và thiệt hại phát sinh. {isProxy ? "Người này" : "Tôi"} có thể bị{" "}
        <Key>dừng thi đấu</Key> và <Key>không được hoàn tiền</Key>.
      </span>
      <span className="mt-1.5 block">
        <PledgeLink href="/terms#dieu-3">Xem điều khoản sức khỏe</PledgeLink>
      </span>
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
          <Fragment key="medical">
            {who} <Key>không mắc bệnh lý nào</Key> trong danh sách khai báo và đủ sức khỏe để thi đấu
            cự ly đã chọn.
          </Fragment>,
          `${who} đã hiểu các rủi ro khi chạy bộ như chấn thương, kiệt sức, tai nạn và tự nguyện tham gia.`,
        ]}
      />
      <span className="mt-1.5 block">
        Nội dung đầy đủ: <PledgeLink href="/terms">Điều khoản sử dụng</PledgeLink>
      </span>
    </span>
  );
}

/** Cam kết duy nhất ở cuối phần y tế, cho đăng ký cá nhân và từng người trong nhóm. */
export function HealthCommitPledge({ isProxy = false }: { isProxy?: boolean }) {
  const who = isProxy ? "Người này" : "Tôi";
  return (
    <span className={PLEDGE_TEXT}>
      <PledgeItems
        lead="Tôi cam kết và chịu trách nhiệm về các nội dung sau: *"
        items={[
          ...(isProxy ? ["Người này đã đồng ý cho tôi đăng ký và khai báo thay."] : []),
          "Toàn bộ thông tin cá nhân, sức khỏe và liên hệ khẩn cấp đã khai báo là đầy đủ, đúng sự thật.",
          <Fragment key="medical">
            {who} <Key>không mắc bệnh lý nào</Key> trong danh sách và đủ sức khỏe để thi đấu cự ly đã
            chọn.
          </Fragment>,
          `${who} đã hiểu các rủi ro khi chạy bộ như chấn thương, kiệt sức, tai nạn và tự nguyện tham gia.`,
          <Fragment key="liability">
            Nếu che giấu hoặc khai báo sai, tôi <Key>tự chịu toàn bộ trách nhiệm</Key> về tai nạn, chi
            phí và thiệt hại phát sinh. {who} có thể bị <Key>dừng thi đấu</Key> và{" "}
            <Key>không được hoàn tiền</Key>.
          </Fragment>,
        ]}
      />
      <span className="mt-1.5 block">
        Nội dung đầy đủ: <PledgeLink href="/terms#dieu-3">Điều khoản sức khỏe</PledgeLink>
      </span>
    </span>
  );
}

/** Xác nhận trước khi thanh toán đơn cá nhân hoặc đơn nhóm. */
export function PaymentPledge({ isGroup = false }: { isGroup?: boolean }) {
  return (
    <span className={PLEDGE_TEXT}>
      <PledgeItems
        lead={`Tôi xác nhận trước khi thanh toán${isGroup ? " cho cả nhóm" : ""}: *`}
        items={[
          "Đã đọc và chấp nhận quy định của giải.",
          "Đã kiểm tra đúng giải, cự ly, số tiền và thông tin người tham gia.",
          ...(isGroup
            ? [
                <Fragment key="no-swap">
                  Đơn nhóm thanh toán một lần và <Key>không đổi người</Key> sau khi đã thanh toán.
                </Fragment>,
              ]
            : []),
          <Fragment key="no-refund">
            Vé chỉ được hoàn tiền khi hệ thống thu tiền sai hoặc giải bị BTC hủy. Mọi lý do khác đều{" "}
            <Key>không được hoàn</Key>.
          </Fragment>,
        ]}
      />
      <span className="mt-1.5 block">
        Nội dung đầy đủ:{" "}
        <PledgeLink href="/terms/ticket">Điều khoản mua vé và hoàn tiền</PledgeLink>
      </span>
    </span>
  );
}
