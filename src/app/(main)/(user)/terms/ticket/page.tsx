import type { Metadata } from "next";
import Link from "next/link";
import LegalDocShell, { INLINE_LINK, SECTION_HEADING } from "../LegalDocShell";

export const metadata: Metadata = {
  title: "Điều khoản mua vé và hoàn tiền — RaceDay",
};

const SECTIONS = [
  { id: "ve-1", title: "1. Phạm vi và chấp thuận" },
  { id: "ve-2", title: "2. Thông tin vé và điều kiện đăng ký" },
  { id: "ve-3", title: "3. Giữ chỗ và thanh toán" },
  { id: "ve-4", title: "4. Xác nhận đăng ký, BIB và mã QR" },
  { id: "ve-5", title: "5. Đổi cự ly và chuyển nhượng" },
  { id: "ve-6", title: "6. Nguyên tắc hoàn tiền: lỗi hệ thống hoặc giải bị hủy" },
  { id: "ve-7", title: "7. Các trường hợp không được hoàn tiền" },
  { id: "ve-8", title: "8. Giải bị thay đổi, hoãn hoặc hủy" },
  { id: "ve-9", title: "9. Cách gửi yêu cầu hoàn tiền" },
  { id: "ve-10", title: "10. Xét duyệt, số tiền và trạng thái hoàn tiền" },
  { id: "ve-11", title: "11. Thanh toán mô phỏng trong giai đoạn đồ án" },
  { id: "ve-12", title: "12. Khiếu nại về vé và thanh toán" },
] as const;

export default function TicketTermsPage() {
  return (
    <LegalDocShell
      current="ticket"
      title="Điều khoản mua vé và hoàn tiền — RaceDay"
      version="1.0"
      updatedIso="2026-12-06"
      updatedLabel="06/12/2026"
      audience="VĐV mua vé (đăng ký) giải chạy"
      sections={SECTIONS}
    >
      <section aria-labelledby="ve-1">
        <h2 id="ve-1" tabIndex={-1} className={SECTION_HEADING}>
          1. Phạm vi và chấp thuận
        </h2>
        <p>
          Điều khoản này áp dụng khi vận động viên (VĐV) mua vé, tức là tạo và thanh toán một đơn đăng ký tham gia
          một cự ly của giải chạy trên RaceDay. Điều khoản này bổ sung cho{" "}
          <Link href="/terms" className={INLINE_LINK}>
            Điều khoản sử dụng
          </Link>{" "}
          chung của RaceDay và điều lệ riêng của từng giải.
        </p>
        <p>
          Khi đánh dấu xác nhận và tiến hành thanh toán, VĐV xác nhận đã đọc và đồng ý với điều
          khoản này, đặc biệt là chính sách hoàn tiền tại Mục 6 đến Mục 10. Chính sách hoàn tiền thuộc
          cấp nền tảng RaceDay; điều lệ riêng của giải không được đưa ra quy định trái với chính sách
          này.
        </p>
      </section>

      <section aria-labelledby="ve-2">
        <h2 id="ve-2" tabIndex={-1} className={SECTION_HEADING}>
          2. Thông tin vé và điều kiện đăng ký
        </h2>
        <p>
          Trước khi mua vé, VĐV phải tự kiểm tra tên giải, ngày giờ, địa điểm, cự ly, mức phí, quyền
          lợi đi kèm, điều kiện tham gia và điều lệ giải. Vì vé không được hoàn tiền vì lý do cá nhân,
          VĐV cần chắc chắn về lựa chọn của mình trước khi thanh toán.
        </p>
        <ul>
          <li>Mỗi đơn đăng ký gắn với một VĐV, một giải và một cự ly cụ thể.</li>
          <li>
            Mỗi cự ly có thể có điều kiện riêng về độ tuổi, sức khỏe và các yêu cầu khác. Đủ điều kiện
            ở một cự ly không có nghĩa là đủ điều kiện ở cự ly khác hoặc ở giải khác.
          </li>
          <li>
            VĐV phải khai báo trung thực thông tin cá nhân và thông tin y tế bắt buộc. Hệ thống kiểm
            tra điều kiện dựa trên thông tin khai báo; kết quả kiểm tra không phải là chứng nhận sức
            khỏe.
          </li>
          <li>
            Chỉ được mua vé khi giải đang mở đăng ký và cự ly còn chỗ. Cổng đăng ký đóng trước ngày
            thi đấu từ 1 đến 2 ngày theo cấu hình của giải.
          </li>
        </ul>
      </section>

      <section aria-labelledby="ve-3">
        <h2 id="ve-3" tabIndex={-1} className={SECTION_HEADING}>
          3. Giữ chỗ và thanh toán
        </h2>
        <p>
          Sau khi gửi biểu mẫu, hệ thống giữ chỗ cho đơn đăng ký trong thời hạn hiển thị trên trang
          thanh toán. VĐV cần hoàn tất thanh toán qua cổng thanh toán trong thời hạn này; hết thời hạn mà chưa
          thanh toán thì đơn tự hết hiệu lực và chỗ được trả lại cho người khác.
        </p>
        <ul>
          <li>VĐV phải kiểm tra số tiền và nội dung giao dịch trước khi thanh toán.</li>
          <li>
            Thanh toán chỉ được coi là thành công khi máy chủ RaceDay xác minh giao dịch với cổng thanh toán. Màn
            hình chuyển hướng, ảnh chụp màn hình hoặc thông báo từ trình duyệt không phải là bằng chứng
            thanh toán thành công.
          </li>
          <li>
            Nếu đã bị trừ tiền nhưng trạng thái chưa cập nhật, VĐV không nên thanh toán lại ngay.
            Hãy giữ mã giao dịch, kiểm tra trang Lịch sử thanh toán và gửi yêu cầu theo Mục 9 nếu trạng
            thái vẫn sai.
          </li>
        </ul>
      </section>

      <section aria-labelledby="ve-4">
        <h2 id="ve-4" tabIndex={-1} className={SECTION_HEADING}>
          4. Xác nhận đăng ký, BIB và mã QR
        </h2>
        <p>
          Trạng thái đăng ký và trạng thái thanh toán được quản lý riêng. Đơn đăng ký có thu phí chỉ được
          xác nhận sau khi thanh toán được xác minh và, nếu giải yêu cầu, sau khi Ban tổ chức (BTC) duyệt hồ
          sơ. Nếu hồ sơ bị yêu cầu chỉnh sửa, VĐV sửa và nộp lại mà không phải thanh toán lại.
        </p>
        <p>
          VĐV có đăng ký hợp lệ được cấp BIB và mã QR. Mỗi đăng ký chỉ có một BIB đang hoạt động tại
          một thời điểm. VĐV phải bảo quản BIB và mã QR, không tự sửa, sao chép hoặc cho người khác
          sử dụng. Mất BIB hoặc mã QR không phải là lý do hoàn tiền; VĐV liên hệ nhân sự của giải để
          được xác minh danh tính và cấp lại theo quy trình.
        </p>
      </section>

      <section aria-labelledby="ve-5">
        <h2 id="ve-5" tabIndex={-1} className={SECTION_HEADING}>
          5. Đổi cự ly và chuyển nhượng
        </h2>
        <p>
          Đổi cự ly hoặc chuyển nhượng vé cho người khác chỉ được thực hiện khi điều lệ giải và chính
          sách RaceDay cho phép, được BTC phê duyệt, và hoàn tất trên RaceDay ít nhất 07 ngày
          trước ngày thi đấu.
        </p>
        <ul>
          <li>
            Đổi cự ly hoặc chuyển nhượng không làm phát sinh quyền hoàn tiền. Nếu đổi sang cự ly có mức
            phí thấp hơn, phần chênh lệch không được hoàn lại.
          </li>
          <li>
            Chuyển nhượng hoặc đổi cự ly thỏa thuận ngoài RaceDay mà không được BTC cập nhật
            trên hệ thống sẽ không được công nhận. RaceDay không xử lý hoàn tiền, khiếu nại kết quả hay
            khiếu nại hình ảnh phát sinh từ thay đổi chưa được cập nhật này.
          </li>
        </ul>
      </section>

      <section aria-labelledby="ve-6">
        <h2 id="ve-6" tabIndex={-1} className={SECTION_HEADING}>
          6. Nguyên tắc hoàn tiền: lỗi hệ thống hoặc giải bị hủy
        </h2>
        <p>
          <strong>
            Vé đã thanh toán trên RaceDay chỉ được hoàn tiền trong hai trường hợp: VĐV bị thu tiền sai
            do lỗi hệ thống, hoặc giải bị BTC hủy (Mục 8). Mọi lý do khác đều bị từ chối hoàn
            tiền.
          </strong>
        </p>
        <p>
          &ldquo;Lỗi hệ thống&rdquo; là lỗi phát sinh từ nền tảng RaceDay hoặc từ quá trình xử lý thanh
          toán giữa RaceDay và cổng thanh toán, được xác minh bằng dữ liệu giao dịch và nhật ký hệ thống. Các trường
          hợp được xem là lỗi hệ thống gồm:
        </p>
        <ol>
          <li>
            VĐV bị trừ tiền nhiều lần cho cùng một đơn đăng ký. Chỉ khoản thu trùng được hoàn; đơn
            đăng ký vẫn giữ nguyên.
          </li>
          <li>
            VĐV bị trừ số tiền lớn hơn số tiền phải thanh toán của đơn. Chỉ phần thu dư được hoàn; đơn
            đăng ký vẫn giữ nguyên.
          </li>
          <li>
            Cổng thanh toán ghi nhận thanh toán thành công nhưng hệ thống không thể xác nhận đơn đăng ký, chẳng
            hạn khoản tiền được ghi nhận sau khi đơn đã hết thời hạn giữ chỗ, hoặc cự ly đã hết chỗ tại
            thời điểm hệ thống xử lý khoản tiền.
          </li>
          <li>
            Lỗi của RaceDay làm đơn đăng ký đã thanh toán bị hủy, mất, hoặc không thể cấp BIB, và lỗi đó
            không được khắc phục trước ngày thi đấu.
          </li>
        </ol>
      </section>

      <section aria-labelledby="ve-7">
        <h2 id="ve-7" tabIndex={-1} className={SECTION_HEADING}>
          7. Các trường hợp không được hoàn tiền
        </h2>
        <p>Ngoài các trường hợp tại Mục 6, yêu cầu hoàn tiền bị từ chối, bao gồm nhưng không giới hạn:</p>
        <ul>
          <li>
            Lý do cá nhân: bận việc, đổi ý, ốm đau, chấn thương, mang thai, đi công tác, không sắp xếp
            được việc di chuyển hoặc lưu trú.
          </li>
          <li>Chọn nhầm giải, nhầm cự ly hoặc nhập sai thông tin khi đăng ký.</li>
          <li>
            Không đủ điều kiện tham gia hoặc bị BTC từ chối hồ sơ do khai báo sai, thiếu hoặc
            không trung thực.
          </li>
          <li>
            Không xuất phát (DNS), không hoàn thành (DNF), bị loại (DQ) hoặc bị dừng thi đấu do không
            đạt cut-off time.
          </li>
          <li>Bị hủy đăng ký hoặc khóa tài khoản do vi phạm điều lệ giải hay điều khoản của RaceDay.</li>
          <li>Thời tiết xấu, thiên tai, dịch bệnh hoặc yêu cầu của cơ quan có thẩm quyền.</li>
          <li>Giải bị thay đổi hoặc hoãn sang ngày khác, theo Mục 8.</li>
          <li>Đổi cự ly sang mức phí thấp hơn hoặc chuyển nhượng vé, theo Mục 5.</li>
          <li>Mất BIB, mã QR, vật phẩm, hoặc không đến nhận vật phẩm đúng thời gian.</li>
          <li>
            Sự cố do thiết bị, mạng, tài khoản ngân hàng hoặc thao tác của chính VĐV, trừ khi sự cố đó
            dẫn đến một trường hợp tại Mục 6.
          </li>
        </ul>
      </section>

      <section aria-labelledby="ve-8">
        <h2 id="ve-8" tabIndex={-1} className={SECTION_HEADING}>
          8. Giải bị thay đổi, hoãn hoặc hủy
        </h2>
        <p>
          Quyết định thay đổi, hoãn hoặc hủy giải thuộc thẩm quyền của BTC. Khi có quyết định,
          RaceDay cập nhật trạng thái giải và đơn đăng ký, ghi nhận lý do và gửi thông báo đến VĐV bị
          ảnh hưởng cùng các bước tiếp theo.
        </p>
        <ul>
          <li>
            <strong>Giải bị hủy:</strong> VĐV có đơn đăng ký đã thanh toán thành công được hoàn toàn bộ
            số tiền đã thanh toán cho đơn đó. Hệ thống tự tạo yêu cầu hoàn tiền cho từng đơn, VĐV không
            cần gửi yêu cầu. Đơn đăng ký và BIB liên quan bị hủy.
          </li>
          <li>
            <strong>Giải bị hoãn:</strong> vé tiếp tục có hiệu lực cho ngày thi đấu mới và không được hoàn
            tiền, kể cả khi VĐV không tham gia được vào ngày mới.
          </li>
          <li>
            <strong>Giải thay đổi thông tin</strong> như địa điểm, giờ xuất phát, cung đường hoặc quyền lợi:
            không được hoàn tiền.
          </li>
        </ul>
        <p>VĐV có thể gửi khiếu nại về BTC theo Mục 12.</p>
      </section>

      <section aria-labelledby="ve-9">
        <h2 id="ve-9" tabIndex={-1} className={SECTION_HEADING}>
          9. Cách gửi yêu cầu hoàn tiền
        </h2>
        <p>
          VĐV gửi yêu cầu từ trang{" "}
          <Link href="/payments" className={INLINE_LINK}>
            Lịch sử thanh toán
          </Link>
          , chọn giao dịch liên quan và bấm yêu cầu hoàn tiền. Yêu cầu cần có:
        </p>
        <ul>
          <li>Mô tả lỗi cụ thể, tối thiểu 20 ký tự.</li>
          <li>
            Bằng chứng nếu có, tối đa 3 tệp, ví dụ ảnh sao kê ngân hàng thể hiện các lần bị trừ tiền.
          </li>
        </ul>
        <p>
          Yêu cầu phải được gửi chậm nhất 30 ngày sau ngày giải kết thúc. VĐV không cần gửi yêu cầu khi
          giải bị hủy (Mục 8); trường hợp thanh toán được ghi nhận sau khi đơn hết hạn giữ chỗ (Mục 6,
          trường hợp 3) cũng có thể được hệ thống tự tạo yêu cầu hoàn tiền.
        </p>
      </section>

      <section aria-labelledby="ve-10">
        <h2 id="ve-10" tabIndex={-1} className={SECTION_HEADING}>
          10. Xét duyệt, số tiền và trạng thái hoàn tiền
        </h2>
        <ul>
          <li>
            Yêu cầu được xem xét trong tối đa 07 ngày làm việc bởi người có thẩm quyền tài chính của
            RaceDay. Staff, Coordinator và Photographer không có quyền duyệt hoàn tiền.
          </li>
          <li>
            RaceDay đối chiếu yêu cầu với giao dịch gốc, dữ liệu cổng thanh toán và nhật ký hệ thống. Yêu cầu không
            chứng minh được lỗi hệ thống sẽ bị từ chối kèm lý do.
          </li>
          <li>
            Số tiền hoàn không vượt quá số tiền VĐV đã thanh toán thành công cho giao dịch gốc. Với
            trường hợp thu trùng hoặc thu dư, chỉ hoàn phần thu sai.
          </li>
          <li>
            Với các trường hợp đơn không thể được xác nhận hoặc bị mất do lỗi hệ thống, và với giải bị hủy,
            khi yêu cầu hoàn tiền được duyệt, đơn đăng ký và BIB liên quan bị hủy vĩnh viễn.
          </li>
          <li>
            Trạng thái yêu cầu được hiển thị riêng: đang chờ xét, đã duyệt, đã hoàn tiền, bị từ chối. Yêu
            cầu đã được tạo hoặc đã được duyệt chưa có nghĩa là tiền đã được chuyển trả.
          </li>
        </ul>
      </section>

      <section aria-labelledby="ve-11">
        <h2 id="ve-11" tabIndex={-1} className={SECTION_HEADING}>
          11. Thanh toán mô phỏng trong giai đoạn đồ án
        </h2>
        <p>
          Trong phiên bản phục vụ đồ án, thanh toán, hoàn tiền và chi trả cho BTC có thể chỉ được
          mô phỏng. Giao dịch mô phỏng không phải là tiền thật được chuyển, nhận, giữ hoặc hoàn trả, và
          không phải là cam kết rằng RaceDay đang giữ tiền để hoàn cho VĐV.
        </p>
      </section>

      <section aria-labelledby="ve-12">
        <h2 id="ve-12" tabIndex={-1} className={SECTION_HEADING}>
          12. Khiếu nại về vé và thanh toán
        </h2>
        <p>
          VĐV có thể khiếu nại về đơn đăng ký, giao dịch, BIB hoặc quyết định từ chối hoàn tiền trong
          vòng 30 ngày kể từ ngày giải kết thúc, kèm mã đăng ký và bằng chứng phù hợp. Khiếu nại về Ban tổ
          chức hoặc vận hành giải phải gắn với một đăng ký hoặc sự tham gia có thể xác minh.
        </p>
        <p>
          Việc gửi khiếu nại không làm thay đổi nguyên tắc hoàn tiền tại Mục 6. Kết quả xử lý được ghi
          nhận và thông báo cho VĐV.
        </p>
      </section>
    </LegalDocShell>
  );
}
