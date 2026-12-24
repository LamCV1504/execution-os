# Execution OS — Đề xuất màn hình theo micro-frontend

Thiết kế đề xuất, không phải danh sách route đã chạy. Đối chiếu [nghiệp vụ](./BUSINESS_RULES.md) và [checklist](./FEATURE_CHECKLIST.md).

Hiện [Shell](./apps/shell/src/App.tsx) tải trực tiếp [Planning](./apps/planning/src/App.tsx); [danh sách remote](./apps/shell/src/mf.ts) mới có Planning. [FocusPanel](./apps/planning/src/FocusPanel.tsx) đang ghép kế hoạch, timer và lịch sử. Đích đến: một host và ba remote theo nghiệp vụ, không tạo app cho từng màn hình.

## Home và điều hướng tối giản

Bốn mục chính: Home, Goals, Planning, Insights. Settings và tài khoản là tiện ích riêng. Sidebar và thanh điều hướng dưới trên mobile không chứa widget, heatmap, tiến độ hay điều khiển timer. Không thêm mục Overview. Mini Timer khi rời Home là lớp điều khiển ngoài thanh điều hướng.

Home (/home) thay Today, là trang mặc định của Execution. Tổng quan và công việc hằng ngày nằm trên cùng một trang, không cần chuyển tab.

| Vị trí trong nội dung Home | Nội dung và hành động |
|---|---|
| Đầu trang | Ngày, bộ lọc Area và phiên Focus hiện tại nếu có. Điều khiển phiên ngay tại đây. |
| Hàng chỉ số | Mục tiêu hôm nay: phút Focus, Pomodoro đủ giờ và WU đã xong so với đích. Tôn trọng chỉ số được bật, Rest Day và trạng thái chưa đặt đích. |
| Cột chính | Việc hôm nay theo Nhóm 4, không lặp WU, bắt đầu Focus từ từng WU. |
| Cột phụ | Streak hiện tại, kỷ lục và heatmap kiểu GitHub 8 tuần × 7 ngày. Mỗi cột là một tuần, màu theo phút Focus hợp lệ. Chọn ngày mở /insights/history?date=YYYY-MM-DD. |
| Cột phụ, dưới heatmap | Mục tiêu đang theo đuổi: tên, Outcome chính nếu có và chỉ số “Thực thi WU” (số đã xong / tổng không bị hủy). Không dùng tỷ lệ WU làm mức đạt Goal. Nếu không có WU hợp lệ hiện “—”. Chọn Goal mở chi tiết trong Goals. |

Mobile xếp một cột: phiên hiện tại, mục tiêu ngày, việc hôm nay, streak và mục tiêu đang theo đuổi. Widget vẫn trong nội dung Home. Ô heatmap hỗ trợ bàn phím và chạm, có nhãn ngày và số liệu; phân biệt ngày nghỉ, ngày trống, ngày tương lai và dữ liệu chưa tải.

Execution sở hữu bố cục Home, dùng dữ liệu tổng hợp chung với Planning và Insights, không tính từ 50 phiên gần nhất. Làm mới khi đổi Area, cập nhật phiên, WU, Goal, mục tiêu hoặc qua ngày theo múi giờ tài khoản. Lỗi widget không chặn Focus. Insights giữ phân tích chi tiết, heatmap 52 tuần và các chế độ đo khác.

## Trải nghiệm Focus đã chốt (1D, 2B, 3B, 4B, 5B)

- Focus mở Start Focus, mặc định chọn toàn bộ WU. Có thể chọn hoặc thêm một bước, chọn Pomodoro, Countdown hoặc Stopwatch và chỉnh số phút trước khi bắt đầu. Continue focus giữ lại lựa chọn của phiên trước. Không tự chạy khi chỉ mở URL.
- Settings cho chọn cách hiển thị khi bắt đầu. Focus Mode ẩn điều hướng, có panel checklist và ghi chú bật/tắt, nền theo theme, gradient hoặc ảnh cá nhân.
- Thu nhỏ về màn hình trước với Mini Timer nổi ngoài điều hướng. Hỗ trợ Picture-in-Picture khi trình duyệt cho phép, nếu không dùng Mini Timer. Chuyển chế độ không tạo phiên mới.
- Trong Focus, Pause thủ công dừng tính giờ ngay và mở modal bắt buộc chọn lý do từng lần (45B).
- Lưu phiên trước khi mở Summary. Từ đó có thể nghỉ, tiếp tục, hoàn thành WU hoặc về Home. Break không cộng thời gian Focus.

## Goals và Planning

- Goals quản lý định hướng dài hạn, Area, Goal, Outcome và phân rã thành Sub-goal → Task. Có thể chuẩn bị Sub-goal chưa xếp vào Cycle.
- Planning quản lý thời gian: Cycles và Weekly Plan là hai tab. Mỗi Cycle tập hợp các Sub-goal của nhiều Goal và lĩnh vực để lập cam kết và review. Không sao chép Goal hay Task.
- Weekly Plan phân bổ WU thuộc Task vào tuần. List, Board theo ngày và Calendar theo giờ dùng chung dữ liệu. Có thể để chưa xếp lịch, chỉ chọn ngày hoặc chia một WU thành nhiều buổi. Lịch dự kiến không tạo Focus Session thực tế.
- Hai mục điều hướng dùng chung remote Planning. Shell đánh dấu mục đang mở theo URL, không theo tên remote.

## Goals Overview — lựa chọn đã chốt

- **3C:** Cho phép tùy chỉnh các trường hiển thị trên Goal Card. Ẩn trường không làm thay đổi dữ liệu Goal.
- **4C:** Dialog tạo nhanh hiển thị ngay tên Goal, lĩnh vực (Area) và hạn hoàn thành (deadline). Sau khi tạo thành công, mở Goal Detail để lập kế hoạch. Không cần tạo Sub-goal, Task hay WU trong dialog.

### Goal Detail — phương án ngày 24/12/2026

- Goals Overview có tìm kiếm, lọc theo Area và trạng thái. Mỗi thẻ hiển thị kết quả, số Sub-goal hoàn thành, tỷ lệ thực thi và hạn mục tiêu theo cấu hình.
- Goal Detail có bốn tab Overview, Sub-goals, Outcomes và Insights. Overview tóm tắt kết quả, thực thi và thời gian Focus. Sub-goals hiển thị cây có thể thu gọn. Outcomes quản lý chỉ số chính, phụ và lịch sử đo. Insights đối chiếu kết quả với công sức theo thời gian.
- Chỉ đặt thao tác Focus ở Working Unit. Giữ Mini Timer khi đang có phiên. Dùng các component Glass chung của Design System.

## Bản đồ màn hình

P0: vòng làm việc mỗi ngày. P1: mở rộng lập lịch, phân tích và đánh giá. Các đường dẫn là URL phía trình duyệt, không phải API.

| Chủ sở hữu | Màn hình / URL | Nội dung và hành động | Đợt |
|---|---|---|---|
| Shell | Đăng nhập /login | Khôi phục phiên, đăng nhập, quay lại URL đã yêu cầu. Demo dùng dữ liệu riêng. | P0 |
| Shell | Tùy chọn /settings | General, Appearance, Focus & Timer, Planning, Goals & Targets, Notifications, Templates, Insights & Analytics, Account & Data. Phân biệt giá trị tài khoản và ghi đè thiết bị. Các mục nghiệp vụ mở route của remote tương ứng. | P0 |
| Planning | Mục tiêu /goals | Lọc theo Area và trạng thái, tạo Goal, xem tiến độ, mở kho lưu trữ. | P0 |
| Planning | Chi tiết /goals/:goalId | Cây Sub-goal → Task → WU, sửa và sắp xếp, xem hạn và tiến độ. Sub-goal và Task mở ngay trong cây. | P0 |
| Planning | Công việc /planning/units/:unitId | Checklist, ước lượng, lịch, tổng thời gian, hoàn thành/mở lại, chuyển sang Focus. Modal trên desktop, modal toàn màn hình trên mobile. | P0 |
| Planning | Cycles /planning/cycles | Phân bổ Sub-goal, review liên lĩnh vực. Chặn kích hoạt kỳ mới nếu kỳ trước chưa đóng; hiển thị Review & Close và xem trước việc chuyển tiếp. Kỳ mới có nhãn và bộ lọc Carry-over. | P0 |
| Planning | Weekly Plan /planning/weekly | List, Board, Calendar trong cùng kế hoạch tuần. | P0 |
| Planning | Calendar /planning/weekly?view=calendar | Xếp buổi, dời lịch, xem buổi lỡ, cảnh báo trùng; cấu hình lặp và ôn cách quãng từng WU. | P1 |
| Planning | Kết quả /goals/:goalId/outcomes | Đặt chỉ số, cập nhật các lần đo và xác nhận Goal. | P1 |
| Planning | Phân loại /goals/areas | Tạo, đổi tên Area và phân loại Goal; không viết lại lịch sử phiên. | P1 |
| Execution | Home /home | Trang mặc định sau đăng nhập. Phiên hiện tại, mục tiêu ngày, WU không trùng, lọc Area theo thiết bị, bắt đầu từ WU hoặc buổi cụ thể. | P0 |
| Execution | Tập trung /focus | Khi chưa chạy: chọn WU đủ điều kiện, chế độ và thời lượng. Khi đang chạy: phục hồi phiên, Pause, Resume, gia hạn, Finish, Cancel, chuyển việc. | P0 |
| Execution | Kết quả /focus/summary/:sessionId | Hiện thời gian đã lưu, ghi chú, nghỉ, tiếp tục, xác nhận hoàn thành WU hoặc để sau. Xác nhận buổi riêng. | P0 |
| Execution | Cấu hình /execution/settings | Thời lượng, nghỉ, nhắc Pause, xác nhận Stopwatch, Daily Target theo thứ/Area, Rest Day, chỉ số streak chính. | P1 |
| Insights | Nhật ký /insights/history | Danh sách phân trang và lọc; Timeline và Calendar là chế độ xem cùng dữ liệu thực tế. | P0 cho danh sách, P1 cho phần còn lại |
| Insights | Chi tiết /insights/history/:sessionId | Đoạn chạy/nghỉ, ghi chú, thông tin gốc, yêu cầu vô hiệu hóa qua API Execution. Không cho nhập lại thời gian. | P0 |
| Insights | Tổng quan /insights | KPI, so kỳ trước, phân bổ Area, heatmap, streak, gián đoạn. Chọn chỉ số để mở lịch sử đã lọc. | P1 |
| Insights | Phân tích /insights/planning | Đi sâu từng cấp; ước lượng gốc/hiện tại/thực tế, tuân thủ lịch gốc, Outcome cùng kỳ. | P1 |
| Insights | Đánh giá /insights/reviews | Tổng hợp tuần/tháng, nhận xét và ưu tiên kỳ sau. Xuất Excel, CSV và PDF Review; sao lưu JSON tài khoản từ Settings. | P1 |

## Ranh giới tích hợp

- Shell chuyển / sang /home, tải remote theo URL, giữ đăng nhập, điều hướng và vị trí Mini Timer. Nếu mở thẳng một URL chi tiết, máy chủ trả Shell; không chuyển yêu cầu API hoặc tài nguyên remote về HTML.
- Execution cung cấp một bộ điều khiển phiên tồn tại suốt phiên đăng nhập. Mini Timer và Focus Mode dùng chung trạng thái, không tạo hai đồng hồ. Server xác định thời gian, phiên và revision. Đổi màn không dừng timer. Đăng xuất xóa trạng thái cục bộ của tài khoản.
- Planning sở hữu WU, Area, lịch, checklist và Outcome. Home đọc dữ liệu tổng hợp và gửi lệnh thay đổi WU/lịch tới API Planning. Khi bắt đầu Focus, backend kiểm tra quyền, trạng thái và quan hệ lịch–WU. Không tự tạo WU.
- Dùng /focus?unitId=…&scheduleId=… để chuẩn bị phiên, bỏ scheduleId khi ngoài lịch. Mở URL không tự Start. Khi có phiên khác cần xác nhận chuyển. Kết quả dùng ID phiên đã lưu; tải lại không tạo thêm bản ghi.
- Insights sở hữu truy vấn báo cáo và review. Execution sở hữu phiên, ghi chú và thao tác đánh dấu không hợp lệ. Sau thao tác, cập nhật lại tổng hợp liên quan. Không cộng số liệu từ 50 phiên gần đây để làm báo cáo.
- Dùng chung Design System, kiểu dữ liệu, API client và hợp đồng điều hướng. Không import component nội bộ hoặc store của remote khác. Một backend vẫn đủ. Mỗi remote có trạng thái tải, lỗi và thử lại riêng.

## Thứ tự chuyển đổi và nghiệm thu

1. Gắn Shell với router và đăng nhập, giữ Planning hoạt động. Chặn tạo phiên mới thiếu WU cả ở API và demo; giữ lịch sử cũ.
2. Tách Execution và Mini Timer trước. Thử IELTS → Present Perfect → Focus → quay về Planning → tải lại → Finish. Chỉ có một phiên; WU chưa tự hoàn thành.
3. Đưa Home thành trang mặc định khi đọc được danh sách WU. Một WU có hai lịch trong ngày chỉ hiện một dòng nhưng chọn được từng buổi.
4. Tách History rồi mở rộng Insights. Kiểm thử 23:45–00:10 không nghỉ: 15 và 10 phút, chỉ một phiên vào ngày kết thúc. Nếu Insights lỗi, vẫn điều khiển được timer.
