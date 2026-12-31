import type { Metadata } from "next";
import Link from "next/link";
import LegalDocShell, { INLINE_LINK, SECTION_HEADING } from "../LegalDocShell";

export const metadata: Metadata = {
  title: "Điều khoản dành cho Ban tổ chức — RaceDay",
};

const SECTIONS = [
  { id: "btc-1", title: "1. Phạm vi áp dụng và chấp thuận" },
  { id: "btc-2", title: "2. Tài khoản BTC và quyền quản lý" },
  { id: "btc-3", title: "3. Gói tổ chức giải" },
  { id: "btc-4", title: "4. Hồ sơ giải và thẩm định" },
  { id: "btc-5", title: "5. Thông tin giải, mở đăng ký và sức chứa" },
  { id: "btc-6", title: "6. Thay đổi, hoãn và hủy giải" },
  { id: "btc-7", title: "7. Doanh thu, phí nền tảng và giải ngân" },
  { id: "btc-8", title: "8. Hoàn tiền cho VĐV" },
  { id: "btc-9", title: "9. BIB, check-in, đổi cự ly và chuyển nhượng" },
  { id: "btc-10", title: "10. Quy tắc thi đấu và kết quả" },
  { id: "btc-11", title: "11. Nhân sự giải và hình ảnh" },
  { id: "btc-12", title: "12. Dữ liệu của VĐV" },
  { id: "btc-13", title: "13. Khiếu nại, báo cáo và kiểm duyệt" },
  { id: "btc-14", title: "14. Hành vi bị cấm" },
  { id: "btc-15", title: "15. Giới hạn trách nhiệm" },
  { id: "btc-16", title: "16. Cập nhật điều khoản và hiệu lực" },
] as const;

export default function OrganizerTermsPage() {
  return (
    <LegalDocShell
      current="organizer"
      title="Điều khoản dành cho Ban tổ chức — RaceDay"
      version="1.1"
      updatedIso="2026-12-31"
      updatedLabel="31/12/2026"
      audience="Ban tổ chức (BTC)"
      sections={SECTIONS}
    >
      <section aria-labelledby="btc-1">
        <h2 id="btc-1" tabIndex={-1} className={SECTION_HEADING}>
          1. Phạm vi áp dụng và chấp thuận
        </h2>
        <p>
          Điều khoản này áp dụng cho Ban tổ chức (BTC) khi mua gói tổ chức giải, tạo và quản lý giải chạy,
          mở đăng ký cho vận động viên (VĐV), vận hành ngày thi đấu và nhận giải ngân trên RaceDay. Điều
          khoản này bổ sung cho{" "}
          <Link href="/terms" className={INLINE_LINK}>
            Điều khoản sử dụng
          </Link>{" "}
          chung của RaceDay.
        </p>
        <p>
          Khi đánh dấu đồng ý và thanh toán gói tổ chức giải, BTC xác nhận đã đọc, hiểu và đồng ý với điều
          khoản này. Điều lệ riêng của giải do BTC ban hành không được trái với điều khoản này và các
          chính sách cấp nền tảng của RaceDay, đặc biệt là chính sách hoàn tiền trong{" "}
          <Link href="/terms/ticket" className={INLINE_LINK}>
            Điều khoản mua vé và hoàn tiền
          </Link>
          .
        </p>
      </section>

      <section aria-labelledby="btc-2">
        <h2 id="btc-2" tabIndex={-1} className={SECTION_HEADING}>
          2. Tài khoản BTC và quyền quản lý
        </h2>
        <ul>
          <li>
            Mỗi tài khoản có một danh tính duy nhất. BTC chịu trách nhiệm về tính chính xác của thông tin tổ
            chức, người đại diện và thông tin liên hệ đã khai báo.
          </li>
          <li>
            Mỗi giải gắn với một BTC chịu trách nhiệm chính. BTC chỉ được quản lý các giải do mình sở hữu
            hoặc được ủy quyền quản lý.
          </li>
          <li>
            BTC chỉ được dùng các chức năng tương ứng với vai trò và quyền được cấp. Tài khoản bị khóa hoặc
            bị thu hồi quyền không được truy cập các chức năng bị giới hạn.
          </li>
          <li>
            Các thao tác quan trọng về tài khoản, phân quyền, giải và tài chính được ghi nhật ký hệ thống
            (người thực hiện, thời điểm, lý do).
          </li>
        </ul>
      </section>

      <section aria-labelledby="btc-3">
        <h2 id="btc-3" tabIndex={-1} className={SECTION_HEADING}>
          3. Gói tổ chức giải
        </h2>
        <ul>
          <li>
            Để tạo giải, BTC mua một gói tổ chức giải. Gói quy định thời hạn sử dụng và quy mô VĐV tối đa
            của giải; các thông số này được hiển thị trước khi thanh toán và không chỉnh sửa được sau khi
            mua.
          </li>
          <li>
            Giải chỉ được tạo sau khi thanh toán gói thành công qua cổng thanh toán. Lịch mở và đóng đăng
            ký không được vượt quá thời hạn của gói.
          </li>
          <li>
            Phí gói không được hoàn, trừ trường hợp BTC bị thu tiền sai do lỗi hệ thống (thu nhiều lần cho
            cùng một đơn, thu dư, hoặc đã thanh toán nhưng hệ thống không tạo được giải).
          </li>
        </ul>
      </section>

      <section aria-labelledby="btc-4">
        <h2 id="btc-4" tabIndex={-1} className={SECTION_HEADING}>
          4. Hồ sơ giải và thẩm định
        </h2>
        <p>
          Giải phải có đầy đủ thông tin bắt buộc trước khi gửi thẩm định. Hồ sơ bắt buộc gồm:
        </p>
        <ul>
          <li>Công văn đề nghị cấp phép tổ chức sự kiện gửi cơ quan có thẩm quyền.</li>
          <li>Phương án an ninh, trật tự và phòng cháy chữa cháy (PCCC), bao gồm phương án cứu hộ.</li>
        </ul>
        <p>
          Tùy từng giải, RaceDay có thể yêu cầu thêm tài liệu khác như kế hoạch tổ chức, điều lệ giải,
          chương trình thi đấu hoặc danh sách người nước ngoài tham dự.
        </p>
        <ul>
          <li>
            Chỉ giải đã được bộ phận có thẩm quyền của RaceDay phê duyệt mới được hiển thị công khai và mở
            đăng ký. Giải bị từ chối có thể được BTC chỉnh sửa và gửi thẩm định lại.
          </li>
          <li>
            RaceDay chỉ xác minh hồ sơ có tồn tại và đầy đủ theo danh mục. Việc RaceDay phê duyệt giải{" "}
            <strong>không</strong> có nghĩa là giải đã có đủ giấy phép hoặc đã hoàn thành mọi nghĩa vụ pháp
            lý. BTC tự chịu trách nhiệm xin phép và tuân thủ quy định của cơ quan nhà nước.
          </li>
        </ul>
      </section>

      <section aria-labelledby="btc-5">
        <h2 id="btc-5" tabIndex={-1} className={SECTION_HEADING}>
          5. Thông tin giải, mở đăng ký và sức chứa
        </h2>
        <ul>
          <li>
            Trước khi mở đăng ký, BTC phải công bố đầy đủ: ngày giờ, địa điểm, cự ly, giá vé, điều kiện tham
            gia (độ tuổi, sức khỏe…), quy tắc thi đấu, cách tính thời gian, tiêu chí xếp hạng, điều kiện
            DNS/DNF/DQ và chính sách đổi cự ly, chuyển nhượng.
          </li>
          <li>
            Mỗi cự ly có thể đặt điều kiện tham gia riêng. Hệ thống kiểm tra hồ sơ VĐV theo điều kiện của
            từng cự ly trước khi nhận đăng ký.
          </li>
          <li>
            Mỗi VĐV chỉ đăng ký một cự ly trong một giải. Số đăng ký hợp lệ không được vượt quá sức chứa của
            cự ly và quy mô của gói.
          </li>
          <li>
            Đăng ký chỉ mở khi giải đã được duyệt và phải đóng trước ngày tổ chức. Hệ thống tự mở và đóng
            đăng ký theo lịch BTC đã đặt.
          </li>
          <li>
            Đăng ký có thu phí chỉ được xác nhận sau khi cổng thanh toán báo thanh toán thành công. BTC không
            được xác nhận đăng ký dựa trên ảnh chụp chuyển khoản hay thanh toán ngoài RaceDay.
          </li>
        </ul>
      </section>

      <section aria-labelledby="btc-6">
        <h2 id="btc-6" tabIndex={-1} className={SECTION_HEADING}>
          6. Thay đổi, hoãn và hủy giải
        </h2>
        <ul>
          <li>
            Thay đổi quan trọng (ngày, giờ, địa điểm, cự ly, điều kiện thi đấu) phải đi qua quy trình cập
            nhật và phê duyệt của RaceDay.
          </li>
          <li>
            Cảnh báo thời tiết không tự động hủy hay hoãn giải. Quyết định tiếp tục, hoãn hoặc hủy giải
            thuộc về người có thẩm quyền của BTC và phải được ghi nhận kèm lý do.
          </li>
          <li>
            Khi giải bị hoãn hoặc hủy, hệ thống cập nhật trạng thái, ghi lại người thay đổi, thời điểm, lý
            do, và thông báo cho VĐV bị ảnh hưởng cùng các bước tiếp theo.
          </li>
          <li>
            <strong>Giải bị hoãn:</strong> vé của VĐV tiếp tục có hiệu lực cho ngày thi đấu mới và không
            phát sinh hoàn tiền.
          </li>
          <li>
            <strong>Giải bị hủy:</strong> VĐV có đơn đã thanh toán được hoàn toàn bộ số tiền của đơn đó.
            Khoản hoàn được trừ vào doanh thu của giải; BTC không được giải ngân phần doanh thu đã hoàn.
          </li>
          <li>
            BTC phải dùng quy trình hủy giải của RaceDay và không được xóa giải để xóa lịch sử đăng ký hoặc
            giao dịch.
          </li>
        </ul>
      </section>

      <section aria-labelledby="btc-7">
        <h2 id="btc-7" tabIndex={-1} className={SECTION_HEADING}>
          7. Doanh thu, phí nền tảng và giải ngân
        </h2>
        <ul>
          <li>
            Tiền vé VĐV được thu qua cổng thanh toán về RaceDay và ghi vào ví riêng của từng giải. RaceDay
            không tự động chuyển tiền cho BTC.
          </li>
          <li>
            RaceDay thu phí nền tảng theo tỷ lệ phần trăm trên doanh thu vé (hiện là 10%). Số BTC thực nhận
            bằng doanh thu từ các đăng ký đã thanh toán thành công, trừ phí nền tảng và các khoản đã hoàn
            cho VĐV.
          </li>
          <li>
            Giải ngân theo hai đợt: <strong>đợt 1</strong> tạm ứng tối đa 30% số thực nhận, mở từ 4 tuần
            trước ngày giải; <strong>đợt 2</strong> phần còn lại sau khi giải kết thúc và được quyết toán.
          </li>
          <li>
            BTC phải lưu tài khoản ngân hàng nhận giải ngân hợp lệ. Mỗi yêu cầu rút tối thiểu 1.000đ và không
            vượt quá số khả dụng của giải tại thời điểm gửi.
          </li>
          <li>
            Yêu cầu rút có các trạng thái: chờ duyệt, đã duyệt, đã chuyển khoản, bị từ chối. Chỉ người có
            thẩm quyền tài chính của RaceDay được duyệt hoặc từ chối; mỗi thay đổi ghi lại người thực hiện,
            thời điểm và lý do. Sau khi chuyển khoản, RaceDay đính kèm biên nhận để BTC đối chiếu.
          </li>
          <li>
            Số dư hiển thị trong ví giải là số liệu đối soát trên RaceDay, không phải cam kết về khả năng
            chi trả ngoài phạm vi các khoản đã thu thành công.
          </li>
        </ul>
      </section>

      <section aria-labelledby="btc-8">
        <h2 id="btc-8" tabIndex={-1} className={SECTION_HEADING}>
          8. Hoàn tiền cho VĐV
        </h2>
        <p>
          Chính sách hoàn tiền là chính sách cấp nền tảng và áp dụng cho mọi giải. VĐV chỉ được hoàn tiền
          trong hai trường hợp: bị thu tiền sai do lỗi hệ thống, hoặc giải bị BTC hủy. Mọi lý do khác (lý do
          cá nhân, giải bị thay đổi hoặc hoãn, DNS, DNF, DQ, thời tiết, chuyển nhượng, đổi sang cự ly rẻ
          hơn…) đều không được hoàn. Chi tiết xem tại{" "}
          <Link href="/terms/ticket" className={INLINE_LINK}>
            Điều khoản mua vé và hoàn tiền
          </Link>
          .
        </p>
        <ul>
          <li>BTC không được cam kết với VĐV các mức hoàn tiền khác với chính sách này.</li>
          <li>
            Mỗi khoản hoàn gắn với giao dịch gốc, ghi rõ lý do, số tiền, trạng thái và người xử lý. Tổng số
            tiền hoàn không vượt quá số tiền đã thanh toán của giao dịch đó.
          </li>
        </ul>
      </section>

      <section aria-labelledby="btc-9">
        <h2 id="btc-9" tabIndex={-1} className={SECTION_HEADING}>
          9. BIB, check-in, đổi cự ly và chuyển nhượng
        </h2>
        <ul>
          <li>
            Số BIB là duy nhất trong phạm vi giải và cự ly. Mỗi đăng ký hợp lệ chỉ có một BIB đang hoạt
            động; khi cấp BIB thay thế, BIB cũ phải bị vô hiệu hóa.
          </li>
          <li>
            Chỉ VĐV có đăng ký hợp lệ mới được nhận BIB. Mã QR phải được đối chiếu với đăng ký trước khi
            check-in hoặc phát BIB. Nhân sự phải xác minh danh tính VĐV trước khi hỗ trợ mất mã QR hoặc mất
            BIB.
          </li>
          <li>
            Đổi cự ly hoặc chuyển nhượng chỉ được thực hiện khi điều lệ giải và chính sách RaceDay cho phép,
            được BTC phê duyệt và hoàn tất trên RaceDay ít nhất 07 ngày trước ngày giải.
          </li>
          <li>
            Nếu BTC đồng ý cho VĐV chuyển nhượng hoặc đổi cự ly ngoài RaceDay mà không cập nhật lên hệ thống,
            RaceDay không xử lý khiếu nại về sai sót kết quả hoặc hình ảnh liên quan đến thay đổi đó.
          </li>
        </ul>
      </section>

      <section aria-labelledby="btc-10">
        <h2 id="btc-10" tabIndex={-1} className={SECTION_HEADING}>
          10. Quy tắc thi đấu và kết quả
        </h2>
        <ul>
          <li>
            Kết quả chính thức dựa trên quy tắc thi đấu đã công bố và dữ liệu thời gian, checkpoint phù hợp.
            Dữ liệu GPS chỉ dùng để theo dõi và cảnh báo, không dùng riêng để xếp hạng.
          </li>
          <li>
            Cảnh báo chạy lệch tuyến chỉ là dấu hiệu cần kiểm tra, không tự chứng minh VĐV gian lận.
            DNS, DNF và DQ được xác định theo điều lệ đã công bố.
          </li>
          <li>
            Chỉ người được phân quyền mới được sửa kết quả chính thức; mỗi lần sửa phải ghi lý do và được
            lưu lịch sử.
          </li>
        </ul>
      </section>

      <section aria-labelledby="btc-11">
        <h2 id="btc-11" tabIndex={-1} className={SECTION_HEADING}>
          11. Nhân sự giải và hình ảnh
        </h2>
        <ul>
          <li>
            Nhân sự do BTC phân công (nhân viên vận hành, Photographer) chỉ được truy cập giải và chức năng
            được giao, và không được thay đổi đăng ký hoặc quyền sở hữu BIB ngoài phạm vi quyền của mình.
          </li>
          <li>
            Photographer chỉ quản lý ảnh của giải được phân công. Kết quả nhận diện số BIB trên ảnh chỉ là
            gợi ý và phải được xác minh trước khi coi là chính thức.
          </li>
          <li>
            BTC phối hợp xử lý báo cáo ảnh gắn sai và yêu cầu gỡ ảnh theo{" "}
            <Link href="/terms/photos" className={INLINE_LINK}>
              Điều khoản hình ảnh
            </Link>
            .
          </li>
        </ul>
      </section>

      <section aria-labelledby="btc-12">
        <h2 id="btc-12" tabIndex={-1} className={SECTION_HEADING}>
          12. Dữ liệu của VĐV
        </h2>
        <ul>
          <li>
            BTC chỉ được truy cập và sử dụng dữ liệu VĐV của giải mình, cho mục đích tổ chức và vận hành
            giải.
          </li>
          <li>
            Thông tin y tế chỉ được truy cập bởi người có thẩm quyền và cho mục đích được phép (ví dụ duyệt
            đăng ký có khai báo bệnh lý, cứu hộ y tế). Không được để lộ cho người không cần dùng.
          </li>
          <li>
            BTC không được bán, chia sẻ dữ liệu VĐV cho bên thứ ba hoặc dùng cho quảng cáo khi chưa có sự
            đồng ý hợp lệ. Dữ liệu GPS, ảnh và dữ liệu nhận diện phải được bảo vệ tương ứng với mức độ rủi
            ro.
          </li>
          <li>
            Ảnh giấy tờ tùy thân của VĐV chỉ được mở để đối chiếu khi check-in. BTC và nhân sự không được
            chụp lại, tải xuống, sao chép hoặc chuyển ảnh cho người khác. Mỗi lần mở ảnh đều được ghi
            nhật ký. Quy định này áp dụng cho mọi giải, kể cả giải tạo trước ngày cập nhật.
          </li>
        </ul>
      </section>

      <section aria-labelledby="btc-13">
        <h2 id="btc-13" tabIndex={-1} className={SECTION_HEADING}>
          13. Khiếu nại, báo cáo và kiểm duyệt
        </h2>
        <ul>
          <li>
            VĐV có thể khiếu nại về thời gian, thứ hạng và kết quả trong vòng 30 ngày sau khi giải kết thúc.
            BTC có trách nhiệm phản hồi và xử lý các khiếu nại thuộc phạm vi giải của mình.
          </li>
          <li>
            Bất kỳ người dùng nào cũng có thể báo cáo BTC hoặc giải nghi là giả mạo, spam hoặc đáng ngờ.
            Báo cáo luôn được xem xét nhưng không tự chứng minh vi phạm và không tự động hủy giải.
          </li>
          <li>
            Tỷ lệ khiếu nại cao trong thời gian ngắn có thể kích hoạt cảnh báo rủi ro và rà soát. Cảnh báo
            rủi ro không tự chứng minh BTC vi phạm hay gian lận.
          </li>
          <li>
            Giải chỉ có thể bị ẩn hoặc tạm ngưng khi có căn cứ hợp lệ và do người có thẩm quyền của RaceDay
            quyết định; quyết định được ghi nhận kèm lý do.
          </li>
        </ul>
      </section>

      <section aria-labelledby="btc-14">
        <h2 id="btc-14" tabIndex={-1} className={SECTION_HEADING}>
          14. Hành vi bị cấm
        </h2>
        <ul>
          <li>Đăng giải giả, giải không có thật hoặc cung cấp hồ sơ giả mạo.</li>
          <li>Thu tiền VĐV ngoài RaceDay cho cùng một đăng ký hoặc thu thêm phí không công bố.</li>
          <li>Xóa hoặc chỉnh sửa dữ liệu để che giấu lịch sử đăng ký, giao dịch hoặc kết quả.</li>
          <li>Sửa kết quả không có lý do hoặc nhằm thiên vị VĐV.</li>
          <li>Dùng dữ liệu VĐV sai mục đích hoặc chia sẻ trái phép.</li>
        </ul>
        <p>
          Khi phát hiện vi phạm, RaceDay có thể ẩn hoặc tạm ngưng giải, tạm giữ giải ngân, khóa tài khoản
          và phối hợp với cơ quan có thẩm quyền khi cần.
        </p>
      </section>

      <section aria-labelledby="btc-15">
        <h2 id="btc-15" tabIndex={-1} className={SECTION_HEADING}>
          15. Giới hạn trách nhiệm
        </h2>
        <ul>
          <li>
            RaceDay là nền tảng hỗ trợ quản lý giải; RaceDay không thay thế BTC, đội y tế, lực lượng cứu hộ
            hoặc cơ quan có thẩm quyền. BTC chịu trách nhiệm chuyên môn về tổ chức giải, an toàn, y tế và
            phương án ứng phó khẩn cấp.
          </li>
          <li>
            Việc kiểm duyệt của RaceDay giới hạn trong phạm vi nền tảng và không thay thế trách nhiệm pháp lý
            của BTC đối với giải.
          </li>
        </ul>
      </section>

      <section aria-labelledby="btc-16">
        <h2 id="btc-16" tabIndex={-1} className={SECTION_HEADING}>
          16. Cập nhật điều khoản và hiệu lực
        </h2>
        <p>
          RaceDay có thể cập nhật điều khoản này. Phiên bản mới có hiệu lực kể từ ngày cập nhật ghi ở đầu
          trang và áp dụng cho các gói, giải tạo sau thời điểm đó. Các giải đã mở đăng ký tiếp tục áp dụng
          chính sách đã công bố với VĐV tại thời điểm VĐV đăng ký.
        </p>
      </section>
    </LegalDocShell>
  );
}
