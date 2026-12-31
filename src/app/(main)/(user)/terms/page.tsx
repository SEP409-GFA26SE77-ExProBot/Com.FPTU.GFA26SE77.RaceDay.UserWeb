import Link from "next/link";
import LegalDocShell, { INLINE_LINK, SECTION_HEADING } from "./LegalDocShell";

const SECTIONS = [
  { id: "dieu-1", title: "1. Giới thiệu và chấp thuận" },
  { id: "dieu-2", title: "2. Tài khoản và thông tin cá nhân" },
  { id: "dieu-3", title: "3. Điều kiện sức khỏe và an toàn" },
  { id: "dieu-4", title: "4. Đăng ký giải và lựa chọn cự ly" },
  { id: "dieu-5", title: "5. Thanh toán qua cổng thanh toán" },
  { id: "dieu-6", title: "6. Hủy đăng ký, đổi cự ly, chuyển nhượng và hoàn tiền" },
  { id: "dieu-7", title: "7. BIB, mã QR và nhận vật phẩm" },
  { id: "dieu-8", title: "8. Chip RFID, checkpoint và thời gian thi đấu" },
  { id: "dieu-9", title: "9. Quy tắc thi đấu và kết quả" },
  { id: "dieu-10", title: "10. Hình ảnh sự kiện và tìm ảnh theo BIB" },
  { id: "dieu-11", title: "11. Dữ liệu cá nhân và quyền riêng tư" },
  { id: "dieu-12", title: "12. Hành vi bị nghiêm cấm" },
  { id: "dieu-13", title: "13. Khiếu nại và hỗ trợ" },
  { id: "dieu-14", title: "14. Thay đổi, hoãn hoặc hủy giải" },
  { id: "dieu-15", title: "15. Giới hạn trách nhiệm và giải quyết tranh chấp" },
  { id: "dieu-16", title: "16. Cập nhật điều khoản và hiệu lực" },
] as const;

// Content transcribed from public/RaceDay_Dieu_khoan_su_dung_Runner.md.
// Keep the native JSX in sync with that source when the document is updated.
export default function TermsPage() {
  return (
    <LegalDocShell
      current="terms"
      title="Điều khoản sử dụng dành cho vận động viên — RaceDay"
      version="1.8"
      updatedIso="2026-12-31"
      updatedLabel="31/12/2026"
      audience="Vận động viên (VĐV)"
      sections={SECTIONS}
    >
      <section aria-labelledby="dieu-1">
        <h2 id="dieu-1" tabIndex={-1} className={SECTION_HEADING}>
          1. Giới thiệu và chấp thuận
        </h2>
        <p>
          RaceDay là nền tảng hỗ trợ vận động viên (VĐV) tìm kiếm và đăng ký các giải chạy do Ban tổ chức (BTC) độc lập tổ chức; quản lý thanh toán, BIB, check-in, dữ liệu checkpoint, kết quả và tìm kiếm ảnh sự kiện. RaceDay cung cấp công cụ công nghệ, không mặc nhiên là BTC hoặc đơn vị y tế, cứu hộ.
        </p>
        <p>
          Khi tạo tài khoản hoặc xác nhận đăng ký một giải, VĐV cần đọc và chấp thuận điều khoản này cùng điều lệ, chính sách và thông báo riêng của giải. Nếu không đồng ý, VĐV không nên tiếp tục đăng ký. Việc chấp thuận phải được ghi nhận bằng thao tác xác nhận rõ ràng trên hệ thống.
        </p>
        <p>
          Điều khoản này đi kèm hai văn bản chi tiết:{" "}
          <Link href="/terms/ticket" className={INLINE_LINK}>
            Điều khoản mua vé và hoàn tiền
          </Link>{" "}
          và{" "}
          <Link href="/terms/photos" className={INLINE_LINK}>
            Điều khoản hình ảnh
          </Link>
          . Khi có nội dung khác nhau về vé, thanh toán, hoàn tiền hoặc hình ảnh, văn bản chi tiết được ưu tiên áp dụng.
        </p>
      </section>

      <section aria-labelledby="dieu-2">
        <h2 id="dieu-2" tabIndex={-1} className={SECTION_HEADING}>
          2. Tài khoản và thông tin cá nhân
        </h2>
        <p>
          VĐV phải cung cấp thông tin chính xác, đầy đủ và cập nhật khi đăng ký; bảo mật thông tin đăng nhập và thông báo khi phát hiện truy cập trái phép. Không được sử dụng danh tính người khác hoặc tạo hồ sơ gian lận.
        </p>
        <p>
          Người chưa thành niên chỉ tham gia khi đáp ứng điều kiện độ tuổi của giải và các yêu cầu đồng ý hoặc đại diện hợp pháp tương ứng; RaceDay không mặc nhiên cho phép mọi độ tuổi tham gia mọi cự ly.
        </p>
        <p>
          VĐV phải hoàn thiện hồ sơ trước khi đăng ký giải, gồm họ tên, số điện thoại, ngày sinh, giới tính, loại giấy tờ tùy thân, số giấy tờ và ảnh giấy tờ. Ảnh cần tải là mặt trước của căn cước công dân (CCCD) hoặc thẻ căn cước, hoặc trang có ảnh của hộ chiếu. RaceDay không nhận chứng minh nhân dân. Hệ thống có thể dùng mã QR trên ảnh CCCD để điền hoặc sửa thông tin, VĐV cần kiểm tra lại trước khi lưu. VĐV dưới 14 tuổi chưa có giấy tờ tùy thân thì dùng giấy tờ của cha, mẹ hoặc người giám hộ và phải được người đó đồng ý. Cách RaceDay xử lý ảnh được quy định tại Mục 11.
        </p>
        <p>
          Khi người khác đăng ký hộ bằng email của VĐV, hệ thống dùng thông tin trong hồ sơ của VĐV để điền đơn. Người đăng ký hộ xem được họ tên, giới tính và một phần đã che của ngày sinh, số điện thoại, số giấy tờ; không xem được ảnh giấy tờ. Vé được đưa vào tài khoản của VĐV. VĐV được đăng ký hộ phải hoàn thiện hồ sơ trước khi lấy mã QR check-in.
        </p>
      </section>

      <section aria-labelledby="dieu-3">
        <h2 id="dieu-3" tabIndex={-1} className={SECTION_HEADING}>
          3. Điều kiện sức khỏe và an toàn
        </h2>
        <p>
          VĐV có trách nhiệm tìm hiểu yêu cầu sức khỏe, độ tuổi, cự ly, địa hình, thời tiết, thời gian giới hạn và các rủi ro của môn chạy bộ. Nếu có lo ngại về sức khỏe, VĐV nên tham khảo ý kiến chuyên môn trước khi đăng ký hoặc thi đấu.
        </p>
        <p>
          VĐV phải khai báo trung thực thông tin sức khỏe bắt buộc theo biểu mẫu của giải, tuân thủ hướng dẫn an toàn, chỉ dẫn của nhân sự có thẩm quyền và chủ động dừng thi đấu khi có dấu hiệu nguy hiểm. Việc hệ thống tiếp nhận hồ sơ không phải là giấy chứng nhận đủ sức khỏe.
        </p>
        <p>
          <strong>VĐV cam kết thông tin sức khỏe đã khai báo là đúng sự thật, đầy đủ và tự chịu toàn bộ trách nhiệm về nội dung khai báo. Cụ thể:</strong>
        </p>
        <ul>
          <li>
            VĐV có bệnh lý hoặc tình trạng sức khỏe thuộc danh sách khai báo (tim mạch, hô hấp, thần kinh, chấn thương, mang thai và các mục khác) không được đăng ký tham gia. Hệ thống từ chối ngay khi khai báo, không chuyển BTC duyệt.
          </li>
          <li>
            VĐV khai báo sai, che giấu bệnh lý hoặc nộp phiếu khám sức khỏe không đúng sự thật phải tự chịu trách nhiệm về các rủi ro sức khỏe, tai nạn, chi phí và thiệt hại phát sinh từ việc khai báo sai đó.
          </li>
          <li>
            Nếu tình trạng sức khỏe thay đổi sau khi đăng ký, VĐV phải báo cho BTC trước khi thi đấu và không nên tham gia khi không đủ sức khỏe.
          </li>
          <li>
            BTC có quyền từ chối đăng ký, không cho xuất phát hoặc dừng phần thi của VĐV khi phát hiện khai báo sai. Các trường hợp này không được hoàn tiền.
          </li>
          <li>
            Người đăng ký hộ hoặc đăng ký nhóm phải được người tham gia đồng ý, khai báo đúng theo thông tin họ cung cấp và chịu trách nhiệm về nội dung mình khai báo hộ.
          </li>
          <li>
            RaceDay và BTC dựa trên thông tin VĐV tự khai báo và không chịu trách nhiệm về hậu quả do khai báo sai, trong phạm vi pháp luật cho phép.
          </li>
        </ul>
        <p>
          Trong trường hợp khẩn cấp, VĐV cần liên hệ trực tiếp nhân viên hiện trường hoặc dịch vụ cấp cứu khi có thể. Chức năng SOS trên RaceDay chỉ hỗ trợ chuyển cảnh báo và có thể chậm hoặc gián đoạn do thiết bị, kết nối hay hệ thống.
        </p>
      </section>

      <section aria-labelledby="dieu-4">
        <h2 id="dieu-4" tabIndex={-1} className={SECTION_HEADING}>
          4. Đăng ký giải và lựa chọn cự ly
        </h2>
        <p>
          VĐV cần kiểm tra tên giải, thời gian, địa điểm, cự ly, mức phí, quyền lợi, giới hạn số lượng, điều kiện tham gia và điều lệ trước khi xác nhận. Mỗi hồ sơ đăng ký gắn với cự ly được chọn và thông tin định danh theo quy trình RaceDay.
        </p>
        <p>
          Việc gửi biểu mẫu không tự động đồng nghĩa đăng ký đã được thanh toán hoặc bảo đảm suất tham gia. Số chỗ phụ thuộc giới hạn sức chứa và trạng thái xác nhận trên hệ thống.
        </p>
      </section>

      <section aria-labelledby="dieu-5">
        <h2 id="dieu-5" tabIndex={-1} className={SECTION_HEADING}>
          5. Thanh toán qua cổng thanh toán
        </h2>
        <p>
          RaceDay sử dụng cổng thanh toán trực tuyến cho các khoản thanh toán đăng ký có thu phí. VĐV phải kiểm tra số tiền, nội dung giao dịch và thông tin đơn đăng ký trước khi thanh toán.
        </p>
        <p>
          Đăng ký trả phí chỉ được xác nhận thanh toán sau khi backend RaceDay xác minh giao dịch qua cổng thanh toán bằng cơ chế xác thực phía máy chủ, bao gồm thông báo giao dịch/webhook hợp lệ. Màn hình chuyển hướng hoặc ảnh chụp giao dịch không phải bằng chứng duy nhất để xác nhận thanh toán.
        </p>
        <p>
          Nếu đã bị trừ tiền nhưng trạng thái chưa cập nhật, VĐV cần giữ mã giao dịch và gửi yêu cầu hỗ trợ; không tự ý thanh toán lặp khi chưa kiểm tra trạng thái. Các giao dịch bất thường được đối soát theo dữ liệu thực tế.
        </p>
      </section>

      <section aria-labelledby="dieu-6">
        <h2 id="dieu-6" tabIndex={-1} className={SECTION_HEADING}>
          6. Hủy đăng ký, đổi cự ly, chuyển nhượng và hoàn tiền
        </h2>
        <p>
          <strong>
            RaceDay chỉ hoàn tiền trong hai trường hợp: VĐV bị thu tiền sai do lỗi hệ thống (chẳng hạn bị trừ tiền nhiều lần cho cùng một đơn, bị trừ dư, hoặc đã thanh toán nhưng hệ thống không thể xác nhận đăng ký), hoặc giải bị BTC hủy. Mọi lý do khác đều bị từ chối hoàn tiền.
          </strong>
        </p>
        <p>
          Lý do cá nhân, chọn nhầm cự ly, không đủ điều kiện tham gia, DNS, DNF, DQ, vi phạm điều lệ, thời tiết, cũng như việc giải bị thay đổi hoặc hoãn đều không được hoàn tiền. Danh sách đầy đủ, cách gửi yêu cầu và cách xét duyệt nằm trong{" "}
          <Link href="/terms/ticket#ve-6" className={INLINE_LINK}>
            Điều khoản mua vé và hoàn tiền
          </Link>
          .
        </p>
        <p>
          Đổi cự ly hoặc chuyển nhượng chỉ được phép nếu điều lệ giải và hệ thống hỗ trợ, được BTC phê duyệt và hoàn tất ít nhất 07 ngày trước ngày thi đấu. Đổi cự ly hoặc chuyển nhượng không làm phát sinh quyền hoàn tiền. Giao dịch chuyển nhượng ngoài quy trình RaceDay không được công nhận.
        </p>
        <p>
          Yêu cầu hoàn tiền được phân biệt với trạng thái đang xử lý và hoàn tiền đã hoàn tất; việc gửi yêu cầu không có nghĩa tiền đã được chuyển trả.
        </p>
      </section>

      <section aria-labelledby="dieu-7">
        <h2 id="dieu-7" tabIndex={-1} className={SECTION_HEADING}>
          7. BIB, mã QR và nhận vật phẩm
        </h2>
        <p>
          Sau khi thanh toán được xác minh, hệ thống có thể cấp BIB theo định dạng được RaceDay tạo tự động và mã QR xác nhận. VĐV không được tự ý sửa, làm giả, nhân bản hoặc sử dụng BIB của người khác.
        </p>
        <p>
          VĐV phải bảo quản BIB và QR, thực hiện check-in theo hướng dẫn của BTC và cung cấp thông tin xác minh phù hợp khi nhận BIB hoặc vật phẩm. Khi mất hoặc sai BIB, cần yêu cầu hỗ trợ theo quy trình của giải; không tự ý sử dụng mã thay thế.
        </p>
        <p>
          VĐV phải có ảnh giấy tờ tùy thân trong hồ sơ trước khi lấy mã QR check-in. Khi check-in, nhân sự của giải có thể mở ảnh này để đối chiếu. VĐV cần mang theo giấy tờ gốc và xuất trình khi ảnh không rõ, thông tin không khớp hoặc nhân sự của giải yêu cầu.
        </p>
      </section>

      <section aria-labelledby="dieu-8">
        <h2 id="dieu-8" tabIndex={-1} className={SECTION_HEADING}>
          8. Chip RFID, checkpoint và thời gian thi đấu
        </h2>
        <p>
          Tùy cấu hình giải, chip/thẻ RFID được gắn với BIB và các đầu đọc tại checkpoint ghi nhận lượt đi qua, thời gian và dữ liệu hỗ trợ kết quả. VĐV phải đeo và bảo quản BIB/chip đúng hướng dẫn, không tráo chip hoặc cố ý gây nhiễu, giả mạo lượt quét.
        </p>
        <p>
          Dữ liệu RFID có thể thiếu, trùng, trễ hoặc sai do vị trí đeo, thiết bị, sóng hoặc kết nối. Khi có bất thường, BTC có thể đối chiếu với dữ liệu checkpoint, nhật ký và chứng cứ hợp lệ khác trước khi công bố kết quả chính thức. Một lượt đọc RFID đơn lẻ không mặc nhiên quyết định mọi tranh chấp.
        </p>
      </section>

      <section aria-labelledby="dieu-9">
        <h2 id="dieu-9" tabIndex={-1} className={SECTION_HEADING}>
          9. Quy tắc thi đấu và kết quả
        </h2>
        <p>
          VĐV phải tuân thủ tuyến đường, checkpoint, cut-off time và quy tắc thi đấu do BTC công bố; không gian lận, đi tắt, nhờ người khác chạy thay hoặc can thiệp dữ liệu.
        </p>
        <p>
          Kết quả hiển thị trong thời gian diễn ra giải có thể là tạm thời. Kết quả chính thức, xếp hạng và các trạng thái DNS (không xuất phát), DNF (không hoàn thành), DQ (bị loại) do người có thẩm quyền xác nhận theo điều lệ và dữ liệu kiểm chứng.
        </p>
        <p>
          RaceDay có thể cung cấp chứng nhận hoàn thành dạng số dựa trên kết quả đã được xác nhận; chứng nhận có thể được điều chỉnh khi kết quả chính thức thay đổi.
        </p>
      </section>

      <section aria-labelledby="dieu-10">
        <h2 id="dieu-10" tabIndex={-1} className={SECTION_HEADING}>
          10. Hình ảnh sự kiện và tìm ảnh theo BIB
        </h2>
        <p>
          Ảnh do Photographer hoặc người được phân công tải lên có thể được xử lý bằng OCR/AI để gợi ý BIB xuất hiện trong ảnh, giúp VĐV tìm kiếm hình ảnh của mình. Công nghệ nhận diện có thể bỏ sót hoặc gắn sai BIB; kết quả không phải xác nhận chắc chắn danh tính.
        </p>
        <p>
          VĐV có thể yêu cầu kiểm tra, chỉnh sửa liên kết BIB–ảnh hoặc báo cáo hình ảnh không phù hợp theo quy trình công bố. Việc dùng ảnh cho mục đích quảng bá riêng cần có cơ sở pháp lý và sự đồng ý phù hợp, không được suy ra chỉ từ việc VĐV đăng ký giải.
        </p>
        <p>
          Quyền xem, tải, sử dụng ảnh và yêu cầu gỡ ảnh được quy định chi tiết trong{" "}
          <Link href="/terms/photos" className={INLINE_LINK}>
            Điều khoản hình ảnh
          </Link>
          .
        </p>
      </section>

      <section aria-labelledby="dieu-11">
        <h2 id="dieu-11" tabIndex={-1} className={SECTION_HEADING}>
          11. Dữ liệu cá nhân và quyền riêng tư
        </h2>
        <p>
          RaceDay có thể xử lý dữ liệu tài khoản, thông tin đăng ký, giao dịch, BIB/QR, RFID checkpoint, kết quả, ảnh và dữ liệu cần thiết cho an toàn, hỗ trợ hoặc khiếu nại. Dữ liệu y tế và vị trí, nếu được thu thập, cần có mục đích rõ ràng và biện pháp bảo vệ phù hợp.
        </p>
        <p>
          Dữ liệu chỉ được chia sẻ với BTC, nhân sự được phân quyền, cổng thanh toán hoặc nhà cung cấp kỹ thuật trong phạm vi cần thiết và theo chính sách quyền riêng tư áp dụng. VĐV có thể gửi yêu cầu về quyền dữ liệu cá nhân theo quy trình được công bố; phạm vi xử lý phụ thuộc nghĩa vụ lưu giữ hợp pháp.
        </p>
        <p>
          <strong>Ảnh giấy tờ tùy thân.</strong> Ảnh CCCD và thẻ căn cước là dữ liệu cá nhân nhạy cảm. Ảnh hộ chiếu được bảo vệ theo cùng mức. RaceDay chỉ nhận ảnh khi VĐV tự tải lên và đánh dấu đồng ý.
        </p>
        <ul>
          <li>
            <strong>Mục đích:</strong> đọc mã QR trên ảnh CCCD để điền hoặc sửa họ tên, ngày sinh, giới tính và số CCCD trong hồ sơ; đối chiếu người tham gia khi check-in. RaceDay không dùng ảnh cho mục đích khác.
          </li>
          <li>
            <strong>Người được xem:</strong> VĐV; BTC và nhân sự đã điểm danh của giải mà VĐV có vé; quản trị viên RaceDay. Ngoài VĐV, những người này chỉ xem được trong khung giờ check-in của cự ly VĐV tham gia.
          </li>
          <li>
            <strong>Bảo vệ:</strong> ảnh được mã hóa và lưu trong kho riêng tư trên dịch vụ lưu trữ đám mây mà RaceDay thuê, không có đường dẫn công khai. Mỗi lần BTC, nhân sự hoặc quản trị viên mở ảnh đều được ghi nhật ký.
          </li>
          <li>
            <strong>Thời gian lưu:</strong> ảnh được giữ trong suốt thời gian tài khoản còn tồn tại để dùng lại cho các giải sau. Khi VĐV thay ảnh, ảnh cũ bị xóa.
          </li>
          <li>
            <strong>Rút đồng ý và yêu cầu xóa:</strong> VĐV gửi yêu cầu tới{" "}
            <a href="mailto:raceday.system@gmail.com" className={INLINE_LINK}>
              raceday.system@gmail.com
            </a>
            . RaceDay phản hồi trong 02 ngày làm việc và xóa ảnh cùng dữ liệu đọc từ mã QR trong 15 ngày. Thông tin VĐV đã lưu trong hồ sơ và vé đã đăng ký vẫn giữ nguyên, VĐV xuất trình giấy tờ gốc khi check-in. VĐV phải tải lại ảnh nếu muốn đăng ký giải mới.
          </li>
          <li>
            <strong>Chia sẻ:</strong> RaceDay không bán ảnh giấy tờ tùy thân và không chuyển ảnh cho bên khác sử dụng, trừ khi cơ quan nhà nước có thẩm quyền yêu cầu theo quy định của pháp luật.
          </li>
          <li>
            <strong>VĐV chưa thành niên:</strong> cha, mẹ hoặc người đại diện hợp pháp phải đồng ý trước khi VĐV tải ảnh. Ảnh giấy tờ của cha, mẹ hoặc người giám hộ được xử lý theo cùng quy định này.
          </li>
        </ul>
        <p>
          Với các dữ liệu khác, thông tin về thời hạn lưu trữ, đầu mối liên hệ, quyền và cơ chế rút lại đồng ý cần được hoàn thiện trong chính sách quyền riêng tư trước khi vận hành thực tế.
        </p>
      </section>

      <section aria-labelledby="dieu-12">
        <h2 id="dieu-12" tabIndex={-1} className={SECTION_HEADING}>
          12. Hành vi bị nghiêm cấm
        </h2>
        <p>
          Không giả mạo tài khoản, thanh toán, BIB, QR, chip RFID, dữ liệu checkpoint hoặc kết quả; không truy cập trái phép tài khoản và hệ thống; không khai thác, phát tán dữ liệu người khác; không quấy rối, gian lận hoặc lạm dụng SOS. Không tải lên ảnh giấy tờ của người khác, ảnh đã chỉnh sửa hoặc giấy tờ giả. Giấy tờ của cha, mẹ hoặc người giám hộ theo Mục 2 không thuộc trường hợp này.
        </p>
        <p>
          RaceDay có thể xác minh, cảnh báo, hạn chế chức năng hoặc tạm khóa tài khoản theo mức độ vi phạm và quy trình công bố. Việc xử lý tài khoản không tự động xóa bỏ nghĩa vụ thanh toán hoặc quyền khiếu nại hợp lệ.
        </p>
      </section>

      <section aria-labelledby="dieu-13">
        <h2 id="dieu-13" tabIndex={-1} className={SECTION_HEADING}>
          13. Khiếu nại và hỗ trợ
        </h2>
        <p>
          VĐV có thể khiếu nại về đăng ký, giao dịch, BIB, check-in, checkpoint, kết quả hoặc hình ảnh, kèm mã đăng ký và bằng chứng phù hợp. Theo chính sách dự án hiện tại, khiếu nại liên quan đến giải phải gửi trong vòng 30 ngày kể từ ngày giải kết thúc; thời điểm chốt chính xác cần được công bố.
        </p>
        <p>
          RaceDay có thể tiếp nhận và chuyển các vấn đề thuộc trách nhiệm BTC để xác minh. Quyết định kết quả thi đấu thuộc người có thẩm quyền của giải; các vấn đề giao dịch cần đối chiếu dữ liệu thanh toán thực tế.
        </p>
      </section>

      <section aria-labelledby="dieu-14">
        <h2 id="dieu-14" tabIndex={-1} className={SECTION_HEADING}>
          14. Thay đổi, hoãn hoặc hủy giải
        </h2>
        <p>
          BTC chịu trách nhiệm công bố thay đổi quan trọng về thời gian, địa điểm, cự ly, quyền lợi, điều lệ hoặc quyết định hoãn/hủy giải. RaceDay hỗ trợ cập nhật trạng thái và thông báo qua kênh khả dụng.
        </p>
        <p>
          Khi giải bị BTC hủy, VĐV có đơn đã thanh toán được hoàn toàn bộ số tiền đã thanh toán cho đơn đó mà không cần gửi yêu cầu. Khi giải bị thay đổi hoặc hoãn, VĐV không được hoàn tiền; với giải bị hoãn, vé tiếp tục có hiệu lực cho ngày thi đấu mới. VĐV bị ảnh hưởng được thông báo các bước tiếp theo và có thể gửi khiếu nại về BTC theo Mục 13.
        </p>
      </section>

      <section aria-labelledby="dieu-15">
        <h2 id="dieu-15" tabIndex={-1} className={SECTION_HEADING}>
          15. Giới hạn trách nhiệm và giải quyết tranh chấp
        </h2>
        <p>
          RaceDay là nền tảng công nghệ, không bảo đảm mọi dữ liệu thiết bị, RFID, GPS, AI, mạng hoặc thông báo luôn chính xác và liên tục. BTC chịu trách nhiệm đối với các hoạt động tổ chức và an toàn thực tế trong phạm vi của mình. Các quy định này không loại trừ trách nhiệm bắt buộc theo pháp luật.
        </p>
        <p>
          Các bên ưu tiên xử lý vấn đề thông qua quy trình hỗ trợ và khiếu nại công bố; nếu không đạt được giải pháp, tranh chấp được giải quyết theo pháp luật có liên quan.
        </p>
      </section>

      <section aria-labelledby="dieu-16">
        <h2 id="dieu-16" tabIndex={-1} className={SECTION_HEADING}>
          16. Cập nhật điều khoản và hiệu lực
        </h2>
        <p>
          RaceDay có thể cập nhật điều khoản khi tính năng hoặc chính sách thay đổi, đồng thời công bố phiên bản và thời điểm áp dụng. Thay đổi quan trọng ảnh hưởng quyền lợi VĐV cần được thông báo và yêu cầu xác nhận lại khi phù hợp.
        </p>
        <p>
          Tài liệu này là bản dự thảo dành cho đồ án tốt nghiệp, chưa phải văn bản pháp lý hoàn chỉnh. Chủ thể vận hành, thông tin liên hệ chính thức, lưu giữ dữ liệu và thủ tục chấp thuận cần được xác nhận trước khi sử dụng thương mại.
        </p>
        <p>
          Nguồn tham khảo: Điều khoản sử dụng iRace.vn (tham khảo cấu trúc); RaceDay — Điều khoản sử dụng phiên bản 1.4 (23/10/2026). Phiên bản 1.5 (06/12/2026) cập nhật chính sách hoàn tiền: chỉ hoàn tiền khi lỗi hệ thống hoặc giải bị hủy. Phiên bản 1.6 (22/12/2026) bổ sung trách nhiệm khi khai báo sai thông tin sức khỏe tại Mục 3. Phiên bản 1.7 (28/12/2026) quy định VĐV có bệnh lý không được đăng ký. Phiên bản 1.8 (31/12/2026) bổ sung quy định về hồ sơ bắt buộc, ảnh giấy tờ tùy thân và đăng ký hộ tại Mục 2, 7, 11 và 12. Nội dung đã được biên soạn riêng cho chức năng dành cho VĐV của RaceDay.
        </p>
      </section>
    </LegalDocShell>
  );
}
