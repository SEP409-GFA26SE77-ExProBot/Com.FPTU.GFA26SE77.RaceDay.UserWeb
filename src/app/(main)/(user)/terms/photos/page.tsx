import type { Metadata } from "next";
import Link from "next/link";
import LegalDocShell, { INLINE_LINK, SECTION_HEADING } from "../LegalDocShell";

export const metadata: Metadata = {
  title: "Điều khoản hình ảnh — RaceDay",
};

const SECTIONS = [
  { id: "anh-1", title: "1. Phạm vi áp dụng" },
  { id: "anh-2", title: "2. Ghi hình tại giải và hình ảnh của VĐV" },
  { id: "anh-3", title: "3. Tìm ảnh theo BIB và công nghệ nhận diện" },
  { id: "anh-4", title: "4. Xem và tải ảnh" },
  { id: "anh-5", title: "5. Quyền sở hữu và quyền sử dụng ảnh" },
  { id: "anh-6", title: "6. Phí ảnh và hoàn tiền" },
  { id: "anh-7", title: "7. Báo ảnh gắn sai và yêu cầu gỡ ảnh" },
  { id: "anh-8", title: "8. Quyền riêng tư và bảo vệ dữ liệu ảnh" },
  { id: "anh-9", title: "9. Trách nhiệm của Photographer" },
  { id: "anh-10", title: "10. Hành vi bị cấm" },
] as const;

export default function PhotoTermsPage() {
  return (
    <LegalDocShell
      current="photos"
      title="Điều khoản hình ảnh — RaceDay"
      version="1.0"
      updatedIso="2026-12-06"
      updatedLabel="06/12/2026"
      audience="VĐV, Photographer"
      sections={SECTIONS}
    >
      <section aria-labelledby="anh-1">
        <h2 id="anh-1" tabIndex={-1} className={SECTION_HEADING}>
          1. Phạm vi áp dụng
        </h2>
        <p>
          Điều khoản này áp dụng cho ảnh giải chạy được tải lên RaceDay và chức năng tìm ảnh theo BIB, bao
          gồm việc ghi hình, gắn BIB, xem, tải ảnh, báo lỗi và yêu cầu gỡ ảnh. Điều khoản này bổ sung cho{" "}
          <Link href="/terms" className={INLINE_LINK}>
            Điều khoản sử dụng
          </Link>{" "}
          chung của RaceDay.
        </p>
      </section>

      <section aria-labelledby="anh-2">
        <h2 id="anh-2" tabIndex={-1} className={SECTION_HEADING}>
          2. Ghi hình tại giải và hình ảnh của vận động viên (VĐV)
        </h2>
        <p>
          Giải chạy là sự kiện diễn ra ở nơi công cộng. Photographer do Ban tổ chức (BTC) phân công có thể chụp
          ảnh trên đường chạy, tại khu xuất phát, về đích và các khu vực khác của giải. VĐV tham gia giải
          hiểu rằng hình ảnh của mình có thể xuất hiện trong ảnh giải, kể cả ảnh của VĐV khác.
        </p>
        <p>
          Ảnh được tải lên RaceDay để giúp VĐV tìm và lưu lại ảnh của mình. Việc đăng ký giải không có
          nghĩa là VĐV đồng ý cho RaceDay hoặc BTC dùng ảnh có hình VĐV vào quảng cáo hay
          mục đích thương mại; việc đó cần sự đồng ý riêng và cơ sở pháp lý phù hợp.
        </p>
      </section>

      <section aria-labelledby="anh-3">
        <h2 id="anh-3" tabIndex={-1} className={SECTION_HEADING}>
          3. Tìm ảnh theo BIB và công nghệ nhận diện
        </h2>
        <ul>
          <li>
            Ảnh có thể được xử lý bằng công nghệ nhận diện ký tự (OCR) để đọc số BIB xuất hiện trong ảnh.
            Kết quả nhận diện chỉ là gợi ý: có thể bỏ sót ảnh, hoặc gắn ảnh với sai BIB khi số BIB bị che,
            mờ hoặc gần giống nhau.
          </li>
          <li>
            Liên kết giữa ảnh và BIB không phải là xác nhận chính thức về danh tính người trong ảnh.
          </li>
          <li>
            Nếu RaceDay sử dụng nhận diện khuôn mặt, RaceDay phải đánh giá cơ sở pháp lý, tác động quyền
            riêng tư và biện pháp bảo vệ dữ liệu trước khi triển khai, và thông báo rõ cho VĐV trong
            điều khoản này.
          </li>
          <li>
            Ảnh có thể chưa xuất hiện ngay sau giải vì còn đang được tải lên hoặc xử lý.
          </li>
        </ul>
      </section>

      <section aria-labelledby="anh-4">
        <h2 id="anh-4" tabIndex={-1} className={SECTION_HEADING}>
          4. Xem và tải ảnh
        </h2>
        <p>
          VĐV đăng nhập và tìm ảnh tại trang{" "}
          <Link href="/photos" className={INLINE_LINK}>
            Tìm ảnh theo BIB
          </Link>{" "}
          theo giải và số BIB từ đăng ký của chính mình. VĐV chỉ nên tìm và tải ảnh có hình của mình.
        </p>
        <p>
          Nếu BIB được chuyển nhượng hoặc đổi cự ly ngoài RaceDay mà không được BTC cập nhật, ảnh
          gắn với BIB đó có thể là của người khác. RaceDay không xử lý khiếu nại hình ảnh phát sinh từ thay
          đổi chưa được cập nhật này.
        </p>
      </section>

      <section aria-labelledby="anh-5">
        <h2 id="anh-5" tabIndex={-1} className={SECTION_HEADING}>
          5. Quyền sở hữu và quyền sử dụng ảnh
        </h2>
        <p>
          Quyền tác giả của ảnh thuộc Photographer hoặc BTC theo thỏa thuận của từng giải. RaceDay
          chỉ lưu trữ và hiển thị ảnh để phục vụ chức năng tìm ảnh.
        </p>
        <p>Khi tải ảnh có hình của mình, VĐV được phép:</p>
        <ul>
          <li>Lưu, in và sử dụng ảnh cho mục đích cá nhân, phi thương mại.</li>
          <li>
            Chia sẻ ảnh lên mạng xã hội cá nhân; khuyến khích ghi nguồn tên giải hoặc Photographer khi có
            thể.
          </li>
        </ul>
        <p>VĐV không được:</p>
        <ul>
          <li>Bán, cấp phép lại hoặc dùng ảnh cho quảng cáo, mục đích thương mại khi chưa được phép.</li>
          <li>Xóa hoặc che dấu bản quyền, logo giải hoặc tên Photographer trên ảnh, nếu có.</li>
          <li>
            Chỉnh sửa ảnh để xúc phạm, gây hiểu nhầm hoặc làm sai lệch kết quả, thời gian thi đấu.
          </li>
        </ul>
      </section>

      <section aria-labelledby="anh-6">
        <h2 id="anh-6" tabIndex={-1} className={SECTION_HEADING}>
          6. Phí ảnh và hoàn tiền
        </h2>
        <p>
          Hiện tại VĐV xem và tải ảnh giải trên RaceDay miễn phí. Nếu sau này RaceDay hoặc BTC
          thu phí ảnh, mức phí sẽ được công bố trước khi VĐV thanh toán.
        </p>
        <p>
          Khoản thanh toán cho ảnh, nếu có, áp dụng cùng nguyên tắc với vé:{" "}
          <strong>chỉ được hoàn tiền khi lỗi hệ thống</strong>, ví dụ bị trừ tiền nhiều lần hoặc đã thanh
          toán nhưng hệ thống không cho tải ảnh và không khắc phục được. Không hoàn tiền vì không thích ảnh,
          ảnh mờ do điều kiện chụp, mua nhầm ảnh hoặc ảnh có người khác. Cách gửi và xét duyệt yêu cầu theo{" "}
          <Link href="/terms/ticket#ve-9" className={INLINE_LINK}>
            Điều khoản mua vé và hoàn tiền
          </Link>
          .
        </p>
      </section>

      <section aria-labelledby="anh-7">
        <h2 id="anh-7" tabIndex={-1} className={SECTION_HEADING}>
          7. Báo ảnh gắn sai và yêu cầu gỡ ảnh
        </h2>
        <p>Từ khung xem ảnh, VĐV có thể gửi báo cáo với một trong các lý do:</p>
        <ul>
          <li>BIB trên ảnh không phải của mình.</li>
          <li>Người trong ảnh không phải là mình.</li>
          <li>Yêu cầu gỡ ảnh vì lý do riêng tư.</li>
          <li>Lý do khác, kèm mô tả.</li>
        </ul>
        <p>
          Photographer hoặc người có thẩm quyền của giải xem xét báo cáo, sửa liên kết BIB hoặc gỡ ảnh khi
          có căn cứ. Khi yêu cầu gỡ ảnh vì lý do riêng tư được chấp nhận, ảnh bị ẩn hoàn toàn khỏi RaceDay.
          Khiếu nại về hình ảnh cần gửi trong vòng 30 ngày kể từ ngày giải kết thúc.
        </p>
      </section>

      <section aria-labelledby="anh-8">
        <h2 id="anh-8" tabIndex={-1} className={SECTION_HEADING}>
          8. Quyền riêng tư và bảo vệ dữ liệu ảnh
        </h2>
        <ul>
          <li>
            Ảnh, số BIB và dữ liệu nhận diện được xem là dữ liệu cá nhân và được bảo vệ theo mức độ rủi ro.
            Chỉ người có quyền theo vai trò và theo giải được phân công mới được quản lý ảnh.
          </li>
          <li>
            RaceDay không bán ảnh hoặc dữ liệu nhận diện của VĐV cho bên thứ ba. Dữ liệu chỉ được chia
            sẻ với bên có thẩm quyền và cho mục đích được phép.
          </li>
          <li>
            Thời hạn lưu giữ ảnh và dữ liệu nhận diện được xác định trong chính sách lưu giữ dữ liệu của
            RaceDay. Khi không còn cần thiết, dữ liệu được xóa hoặc ẩn danh theo chính sách đó.
          </li>
        </ul>
      </section>

      <section aria-labelledby="anh-9">
        <h2 id="anh-9" tabIndex={-1} className={SECTION_HEADING}>
          9. Trách nhiệm của Photographer
        </h2>
        <ul>
          <li>Chỉ tải lên và quản lý ảnh của các giải được phân công.</li>
          <li>
            Không tải lên ảnh phản cảm, ảnh chụp ở khu vực riêng tư như phòng thay đồ, khu vệ sinh, hoặc ảnh
            làm lộ thông tin y tế của VĐV.
          </li>
          <li>Không cố ý gắn ảnh với sai BIB hoặc sai VĐV.</li>
          <li>Xử lý báo cáo ảnh gắn sai và yêu cầu gỡ ảnh kịp thời, trung thực.</li>
          <li>
            Không dùng ảnh hoặc dữ liệu lấy từ RaceDay cho mục đích ngoài phạm vi được giải cho phép.
          </li>
        </ul>
      </section>

      <section aria-labelledby="anh-10">
        <h2 id="anh-10" tabIndex={-1} className={SECTION_HEADING}>
          10. Hành vi bị cấm
        </h2>
        <ul>
          <li>Tìm, tải hoặc thu thập hàng loạt ảnh của VĐV khác.</li>
          <li>Dùng ảnh của người khác để giả mạo danh tính, kết quả hoặc thành tích.</li>
          <li>Dùng công cụ tự động để vượt qua giới hạn truy cập ảnh.</li>
          <li>Đăng ảnh của người khác kèm thông tin cá nhân của họ khi chưa được đồng ý.</li>
        </ul>
        <p>
          RaceDay có thể cảnh báo, hạn chế chức năng hoặc khóa tài khoản vi phạm theo{" "}
          <Link href="/terms" className={INLINE_LINK}>
            Điều khoản sử dụng
          </Link>
          .
        </p>
      </section>
    </LegalDocShell>
  );
}
