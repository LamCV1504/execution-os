# Execution OS — Working Unit và Focus Session

Đã chốt ngày 19/12/2026. Đây là quy tắc sản phẩm, không phải báo cáo triển khai. Xem [checklist](./FEATURE_CHECKLIST.md) để biết phần còn thiếu.

## Goals — quyết định ngày 24/12/2026

- Giữ một cây Goal → Sub-goal → Task → Working Unit. Chỉ Working Unit được bắt đầu Focus. Checklist Step và lịch là tùy chọn. Cycle và Weekly Plan tham chiếu công việc trong cây.
- Tách trạng thái nghiệp vụ và thời điểm lưu trữ. Khôi phục phải giữ trạng thái trước khi lưu trữ. Khi đạt Goal sớm, cho phép giữ hoặc hủy phần việc chưa xong sau khi xác nhận. Không đánh dấu hoàn thành thay người dùng.
- Hiển thị riêng kết quả Goal, số Sub-goal hoàn thành, tỷ lệ Working Unit hoàn thành và nỗ lực thực tế so với dự kiến. Chỉ dùng trọng số Sub-goal để tính kết quả khi người dùng chọn Weighted sub-goals. Nếu chưa đặt cách đo hoặc chưa có mẫu số hợp lệ, hiển thị “—”.
- Dùng chung quy tắc chuyển trạng thái và tính tiến độ cho API và demo. Xem các quy tắc 1B–24B bên dưới, [bố cục Goals](./MFE_SCREENS.md#goals-overview--lựa-chọn-đã-chốt) và [thứ tự triển khai](./FEATURE_CHECKLIST.md#goals--thứ-tự-triển-khai-đã-chốt).

## Đơn vị thực thi

Goal → Sub-goal → Task → **Working Unit** → Focus Session.

- Goals quản lý mục tiêu dài hạn. Planning phân bổ theo thời gian, không nhân bản cây mục tiêu. Sub-goal thay Milestone trong mô hình đích.
- Một Cycle chính hoạt động tại một thời điểm. Một Goal có thể có nhiều Sub-goal trong cùng Cycle hoặc chưa phân bổ.

### Chuyển Cycle (thay đề xuất 57C và 60C)

- Có thể chuẩn bị Cycle mới ở DRAFT. Khi hết kỳ, Cycle cũ chuyển PENDING_REVIEW. Không kích hoạt hay thực thi theo Cycle mới cho đến khi review và đóng kỳ cũ, kể cả khi đã đến ngày bắt đầu.
- Xác nhận review đồng thời chốt kết quả, đóng Cycle cũ và chuyển toàn bộ phần việc chưa hoàn thành, chưa hủy sang kỳ kế tiếp. Nếu chưa có kỳ kế tiếp thì tạo bản nháp. Không yêu cầu thao tác đóng riêng.
- Gắn nhãn Carry-over trên liên kết với kỳ nhận, giữ ID công việc, kỳ nguồn, số lần chuyển và phần ước lượng còn lại nếu có. Không sao chép lịch sử Focus, không tự xếp lại giờ, không tạo trùng khi gửi lại. WU đã xong không chuyển dù Task còn mở.
- Lưu kết quả tại thời điểm đóng: hoàn thành ở kỳ mới không làm thay đổi kết quả kỳ cũ. Khi review, tách việc chuyển tiếp, việc mới và việc phát sinh; không cộng trùng các cấp cha và con.
- Weekly Plan lưu cam kết đầu tuần, thay đổi và review cuối tuần. Có thể tạo WU trước khi chọn tuần. List, Board và Calendar là ba cách xem cùng kế hoạch; lịch không tạo phiên thực tế.

- Mọi phiên mới phải gắn với đúng một Working Unit có sẵn thuộc người dùng. Không bắt đầu từ Goal, Sub-goal hay Task; không tự tạo Working Unit, không Quick Focus độc lập, không Inbox.
- Một Working Unit có thể có nhiều phiên trong nhiều ngày. Số phiên dự kiến chỉ là ước lượng, không giới hạn số phiên thực tế và không quyết định việc hoàn thành.
- Thời gian thực tế là tổng thời gian chạy của các phiên đã kết thúc hợp lệ, không tính thời gian tạm dừng, nghỉ hoặc phiên đã hủy. Không yêu cầu nhập lại thời gian.
- Phiên cũ chỉ gắn với Goal vẫn đọc được. Không tự gán các phiên đó cho một Working Unit.

## Năm quyết định

| Mã | Quy tắc |
| --- | --- |
| 1B | Có thể lập WU chưa có checklist. Khi bắt đầu Focus, mặc định chọn toàn bộ WU. Có thể chọn một mục checklist thuộc WU đó. Nếu chưa có mục, cho thêm và chọn ngay. Checklist không phải cấp công việc mới. |
| 2B | Sau mỗi phiên có thể ghi chú kết quả. Bỏ qua ghi chú không làm mất phiên hoặc thời gian. |
| 3A | Muốn Focus tiếp trên Working Unit đã hoàn thành, người dùng phải chọn Reopen trước. Giữ nguyên lịch sử và thời gian đã tích lũy. |
| 4B | Một Working Unit có thể có nhiều lịch thực hiện. Mỗi lịch không tạo bản sao công việc hay tự ghi thời gian. Lịch lặp là tùy chọn theo Nhóm 4, câu 17C. |
| 5B | Khi hết giờ hoặc Finish, lưu phiên trước rồi cho chọn Nghỉ, Tiếp tục, Hoàn thành Working Unit hoặc Để sau. Chỉ lựa chọn Hoàn thành mới đánh dấu công việc đã xong. Tiếp tục tạo phiên mới trên cùng Working Unit. |

## Ví dụ nghiệm thu: IELTS — Present Perfect

1. Tạo một Working Unit dự kiến 2 phiên, checklist Học → Thực hành → Review, đặt lịch ngày 1, 2 và 5.
2. Ngày 1 học 25 phút, bỏ qua ghi chú, chọn Để sau. Ngày 2 thực hành 20 phút, ghi chú lỗi sai. Đủ 2 phiên nhưng việc vẫn chưa hoàn thành.
3. Ngày 5 Review thêm 15 phút, chọn Hoàn thành. Kết quả: 1 Working Unit, 3 phiên, 60 phút. Không tạo thêm việc để phân loại.
4. Thử bắt đầu phiên thứ tư: phải Reopen trước. Sau khi mở lại vẫn còn 3 phiên và 60 phút.

## Nhóm 2 — Focus Timer và Pomodoro

Đã chốt 20 lựa chọn. Mọi chế độ đều bắt đầu từ Working Unit. Mỗi tài khoản chỉ có một phiên đang chạy hoặc tạm dừng.

| Mã | Quy tắc |
| --- | --- |
| 1C | Countdown đếm ngược, Stopwatch đếm xuôi, Pomodoro đếm ngược theo chu kỳ làm việc và nghỉ. Cả ba dùng chung cách ghi thời gian thực tế. |
| 2B | Cấu hình mặc định trong Settings, cho phép đổi trước mỗi phiên. Ban đầu: Focus 25 phút, nghỉ ngắn 5 phút, nghỉ dài 15 phút sau 4 Pomodoro đủ thời lượng. |
| 3B | Khi đang đếm ngược, cho gia hạn 5, 10 hoặc 15 phút trên chính phiên đó. |
| 4B | Finish sớm ghi thời gian thực và phân biệt với phiên đủ giờ. Ví dụ: 12/25 phút = 12 phút Focus, 1 phiên kết thúc sớm, 0 Pomodoro đủ giờ. |
| 5B | Giữ bản ghi Cancelled nhưng không cộng thời gian Focus hay tính là Pomodoro hoàn thành. |
| 6B | Luôn yêu cầu xác nhận trước khi Cancel. |
| 7C | Pause thủ công phải ghi nhận lý do cho từng lần (45B). Dừng tính giờ ngay khi bấm Pause, không tính thời gian chọn lý do. Pause không cộng thời gian. Sau 15 phút tạm dừng chỉ nhắc, không tự Finish. |
| 8B | Khi chuyển Working Unit, yêu cầu xác nhận trước khi Finish phiên cũ và Start phiên mới. Không tự đánh dấu công việc cũ hoàn thành. |
| 9B | Tiếp tục tạo phiên mới trên cùng Working Unit, giữ cấu hình phiên trước và cho phép đổi trước khi bắt đầu. |
| 10B | Đề xuất nghỉ sau Pomodoro, cho phép bỏ qua. |
| 11B | Đếm Pomodoro đủ thời lượng trên mọi Working Unit để đề xuất nghỉ dài. Không tính phiên kết thúc sớm, bị hủy, Countdown độc lập hay Stopwatch. |
| 12B | Hết nghỉ thì thông báo và chờ người dùng bấm Start. |
| 13B | Lưu lịch sử nghỉ riêng, không cộng vào thời gian Focus. |
| 14A | Đóng trình duyệt hoặc tắt máy không tự dừng phiên. Dùng thời gian máy chủ; phiên đếm ngược chốt đúng hạn, không cộng thời gian đến lúc mở lại. |
| 15C | Stopwatch yêu cầu xác nhận định kỳ, không phản hồi thì tự Pause. Theo 77C, mặc định nhắc sau mỗi 60 phút chạy, tự Pause sau 5 phút không phản hồi; cho phép cấu hình. Ghi lý do hệ thống, không yêu cầu người vắng mặt chọn lý do. |
| 16B | Không tự Pause chỉ vì không có thao tác chuột hoặc bàn phím. |
| 17B | Mất mạng vẫn chạy phiên hiện tại. Khi kết nối lại, đối chiếu trạng thái máy chủ và đồng bộ, không ghi trùng. |
| 18B | Các thiết bị cùng tài khoản có thể xem và điều khiển cùng một phiên. Thao tác dựa trên phiên bản cũ không được ghi đè trạng thái mới. |
| 19C | Cho bật/tắt riêng thông báo trong ứng dụng, âm thanh và thông báo hệ điều hành. |
| 20C | Hiển thị Mini Timer xuyên màn hình, thời gian trên tiêu đề tab và chế độ Focus riêng. |

## Nhóm 3 — Trạng thái và Progress Engine

Đã chốt 24 lựa chọn. WU là Working Unit. Tiến độ kế hoạch, công sức thực tế và kết quả đạt được là ba chỉ số riêng.

| Mã | Quy tắc |
| --- | --- |
| 1B | Goal có DRAFT, SCHEDULED, ACTIVE; Sub-goal, Task và WU có TODO, IN_PROGRESS. Cả bốn cấp có ON_HOLD, COMPLETED, CANCELLED. Archive là thuộc tính độc lập, không ghi đè trạng thái. |
| 2A | Bắt đầu Focus chuyển WU, Task và Sub-goal đủ điều kiện từ TODO sang IN_PROGRESS. Goal đang ACTIVE vẫn ACTIVE. |
| 3A | Kết thúc phiên không làm WU đang thực hiện trở về TODO hay tự chuyển sang ON_HOLD. |
| 4B | Cho phép xác nhận hoàn thành WU chưa có phiên. Ghi nhận 0 phút, không tạo phiên giả. |
| 5B | Nếu checklist còn mục chưa xong, cảnh báo và cho phép xác nhận hoàn thành WU. |
| 6B | Khi checklist đã xong, đề xuất hoàn thành WU và chờ xác nhận. |
| 7A | Chỉ gợi ý người dùng xác nhận hoàn thành Task khi có ít nhất một WU không bị hủy và tất cả WU không bị hủy đều hoàn thành. |
| 8B | Khi mọi Task hoàn thành, Sub-goal vẫn cần người dùng xác nhận. |
| 9B | Khi mọi Sub-goal hoàn thành, Goal vẫn cần người dùng xác nhận kết quả. |
| 10B | Cho phép xác nhận đạt Goal sớm và tùy chọn hủy phần việc còn lại, không đánh dấu phần chưa làm là đã xong. |
| 11C | Thanh chính hiển thị Completion theo số WU. Chi tiết tách Weighted Progress theo ước lượng và Effort theo số phiên thực tế so với dự kiến. Effort có thể vượt 100%. |
| 12A | WU chưa hoàn thành đóng góp 0 vào tử số tiến độ, dù đã có phiên hoặc đã làm một phần checklist. |
| 13B | Tỷ lệ hoàn thành WU tại Task, Sub-goal và Goal là chỉ số thực thi, không phải Outcome. Tổng hợp trực tiếp từ toàn bộ WU bên dưới, không lấy trung bình phần trăm của các cấp con. |
| 14A | Loại WU bị hủy khỏi cả tử số và mẫu số tiến độ. Không xóa lịch sử Focus hợp lệ. |
| 15C | Không có WU hoặc tất cả đều bị hủy: hiển thị “—”, không tự hoàn thành. |
| 16A | Reopen WU mở lại Task và Sub-goal đã hoàn thành, tính lại tiến độ. Nếu Goal đã hoàn thành, yêu cầu xác nhận riêng trước khi mở lại Goal. |
| 17A | Thêm WU vào Task đã hoàn thành tự mở lại Task và tính lại tiến độ. |
| 18C | Cho sửa số phiên dự kiến, giữ cả ước lượng ban đầu và hiện tại để so với thực tế. |
| 19B | Goal ON_HOLD giữ trạng thái cấp con, chặn Focus và ẩn các việc thuộc Goal khỏi Home. |
| 20B | Hủy Task hoặc Sub-goal phải xác nhận, chỉ hủy các việc con chưa hoàn thành. Giữ việc đã xong và lịch sử Focus. |
| 21B | Công việc đã phát sinh phiên Focus chỉ được lưu trữ, không xóa cả trực tiếp lẫn qua cấp cha. |
| 22B | Overdue tính từ hạn, không thay thế trạng thái nghiệp vụ hoặc tự dời lịch. |
| 23C | Mỗi Goal có thể có nhiều chỉ số Outcome tùy chọn, phân biệt chỉ số chính và phụ. Mỗi chỉ số có đơn vị, giá trị ban đầu và đích riêng. |
| 24B | Lưu các lần cập nhật Outcome theo ngày cho từng chỉ số. Nhập kết quả không tạo hay sửa thời gian Focus. |

### Ví dụ nghiệm thu

Ba WU dự kiến 1, 3, 6 phiên, thực tế 2, 4, 2 phiên. Hai WU đầu đã xong, WU cuối đang làm:

- Completion = 2/3 = 66,67%.
- Weighted Progress = (1 + 3) / (1 + 3 + 6) = 40%.
- Effort = (2 + 4 + 2) / 10 = 80%. Hai phiên của WU cuối vẫn được ghi nhận dù WU chưa xong.
- Nếu hoàn tất WU cuối, Task chỉ được gợi ý hoàn thành. Tiến độ 100% không tự xác nhận Sub-goal, Goal hay thay đổi điểm IELTS.

### Planning Overview — vòng đời Goal (8C–11C)

- Goal có thời hạn cần deadline; Goal duy trì lâu dài không bắt buộc có deadline.
- Goal ACTIVE quá hạn vẫn ACTIVE, hiện cảnh báo Overdue. Cho phép đổi deadline và lưu lịch sử thay đổi, không tự gia hạn.
- Chỉ Goal SCHEDULED tự chuyển sang ACTIVE khi đến ngày bắt đầu theo múi giờ tài khoản. DRAFT không tự kích hoạt.

## Weekly Plan — phân bổ và thực thi linh hoạt

Lịch là dự kiến, không khóa giờ thực hiện, không tự bật/dừng timer. Có thể làm sớm, muộn, đổi thứ tự hoặc dời riêng một buổi khi có việc khẩn cấp. Thao tác Focus không tự sửa lịch hay dời các buổi khác.

| Chọn | Quy tắc |
|---|---|
| 29B–30B | Tự tạo kế hoạch khi bắt đầu lập kế hoạch hoặc thêm WU vào tuần. Một WU có thể phân bổ thời lượng qua nhiều tuần, không sao chép WU. |
| 31C | Capacity mặc định theo thứ trong Settings, chỉnh riêng theo tuần. Phân biệt quỹ thời gian, mục tiêu ngày, phút phân bổ trong tuần, phút đã xếp lịch và phút thực tế. Không cộng lịch vào phân bổ lần nữa. |
| 32C | Kéo WU vào ngày để chọn 25 phút, 50 phút, phần còn lại hoặc tùy chỉnh. Có thể chỉ chọn ngày hoặc đặt giờ. |
| 33C–34B | Vượt ước lượng hoặc quỹ ngày chỉ cảnh báo, không chặn, không tự tăng ước lượng gốc. |
| 35B | Focus từ WU đủ điều kiện chưa phân bổ vào tuần là việc phát sinh trong Weekly Review, không ghi ngược vào cam kết. |
| 36B | Commit Plan lưu cam kết ban đầu để đối chiếu, không khóa chỉnh sửa. Giữ riêng lịch gốc, lịch hiện tại và phiên thực tế. |
| 37C | Review từng WU còn dở: tiếp tục tuần sau, xếp lịch lại, để chưa phân bổ hoặc hủy. Giữ lịch sử tuần cũ. |
| 38C | Hoàn thành WU tự hủy các buổi tương lai chưa thực hiện, giải phóng thời gian đã xếp, giữ lịch sử. |
| 39D | Mở Board lần đầu, sau đó nhớ View gần nhất. |

## Nhóm 4 — Home và Scheduling

Đã chốt 25 lựa chọn. Schedule là một buổi dự định thực hiện, không phải một Working Unit (WU) mới hay một phiên Focus đã ghi nhận.

| Mã | Quy tắc |
| --- | --- |
| 1B | Mở ứng dụng vào Home theo mặc định. |
| 2C | Home chia nhóm: đang Focus, quá hạn, có lịch hôm nay, đang thực hiện và đã hoàn thành hôm nay. |
| 3B | Mỗi WU chỉ xuất hiện một lần theo thứ tự ưu tiên trên, kèm các nhãn liên quan. |
| 4B | WU chưa có lịch và không thuộc nhóm ưu tiên nào nằm trong Unscheduled, mặc định thu gọn. |
| 5B | Cho phép Focus ngoài lịch trên WU đủ điều kiện, không tự đổi lịch dự kiến. |
| 6A | Goal, Sub-goal, Task và WU có ngày bắt đầu và hạn hoàn thành. Chỉ WU có lịch thực hiện, có thể có nhiều buổi. |
| 7B | Mỗi buổi cần ngày, giờ là tùy chọn. |
| 8C | Mỗi buổi hỗ trợ ghi chú và số phiên dự kiến riêng. |
| 9B | Phiên mới bắt buộc có workingUnitId; checklistItemId là tùy chọn và phải thuộc đúng WU nếu được gửi. scheduleId không bắt buộc; nếu có phải thuộc chính WU đó. Một lịch có thể gắn nhiều phiên. |
| 10C | Người dùng xác nhận hoàn thành buổi. Đủ số phiên chỉ là căn cứ đề xuất, không tự hoàn thành buổi hay WU. |
| 11C | Trạng thái lịch: Scheduled, In Progress, Completed, Missed, Skipped, Rescheduled và Cancelled. |
| 12B | Qua ngày mà chưa thực hiện: giữ lịch cũ, đánh dấu Missed và đưa vào nhóm cần xử lý, không tự dời lịch. |
| 13B | Buổi đã thực hiện một phần giữ kết quả và cho phép lên lịch tiếp phần còn lại. |
| 14B | Lưu lịch gốc và từng lần dời để thống kê. |
| 15B | Missed áp dụng cho buổi bị lỡ. Overdue của WU chỉ phụ thuộc hạn hoàn thành, không phụ thuộc việc lỡ lịch. |
| 16B | Hoàn thành WU sớm thì tự hủy các buổi tương lai chưa thực hiện, giữ lịch sử và lý do hủy. |
| 17C | Mỗi WU có thể chọn, sửa hoặc tắt lịch lặp độc lập. Đề xuất sẵn mẫu hằng ngày, ngày làm việc, hằng tuần, hằng tháng và ôn cách quãng (Spaced Repetition); cho phép tùy chỉnh. |
| 18B | Mỗi lần lặp tạo một Schedule trên cùng WU, không nhân bản WU. |
| 19B | Cảnh báo trùng lịch nhưng vẫn cho lưu. |
| 20C | Mục tiêu ngày gồm thời gian Focus, số Pomodoro và số WU hoàn thành. Có thể bật/tắt từng chỉ số. |
| 21B | Cấu hình mục tiêu riêng cho từng thứ trong tuần. |
| 22B | Rest Day không bị tính là ngày thất bại nếu không Focus. |
| 23C | Người dùng tự quản lý Area để phân loại Goal. Area không phải cấp thực thi. |
| 24B | Home lọc một hoặc nhiều Area và ghi nhớ riêng theo thiết bị. Bộ lọc không thay đổi quyền truy cập hoặc dữ liệu đồng bộ. |
| 25C | Hỗ trợ mục tiêu ngày tổng và mục tiêu riêng theo từng Area. |

Ví dụ: đề xuất ôn từ vựng IELTS vào ngày 1, 3, 7, 14 tính từ buổi đầu (ngày 1). Đây là mẫu có thể sửa, không phải lịch bắt buộc.

## Nhóm 5 — History và Analytics

Đã chốt 32 lựa chọn ngày 20/12/2026. Đây là yêu cầu nghiệp vụ, không phải kết quả triển khai.

| Mã | Quy tắc |
| --- | --- |
| 1C | Lưu mọi phiên Focus, Break, các lần Pause/Resume và thay đổi trạng thái công việc. |
| 2C | Xem lịch sử dạng danh sách, dòng thời gian và lịch. |
| 3B | Kết hợp bộ lọc khoảng ngày, Area, Goal, Sub-goal, Task, WU, loại timer, trạng thái, có/không có lịch và từ khóa tên/ghi chú. |
| 4B | Chỉ sửa ghi chú phiên, không sửa thời gian hay chuyển phiên sang WU khác. |
| 5B | Cho đánh dấu Invalidated: giữ bản gốc, loại phiên khỏi thống kê. |
| 6A | Tính thời gian thực của Pomodoro đủ giờ, Finish sớm, Countdown và Stopwatch hoàn thành. Chỉ Pomodoro đủ giờ được tính Full Pomodoro. Loại Cancelled, Invalidated, Break và Pause khỏi thời gian Focus. |
| 7C | Tách thời gian đã ghi và đang chạy. Tổng trực tiếp chỉ là tạm tính. |
| 8C | Chia từng đoạn Focus thực qua nửa đêm theo ngày, không chia thời gian nghỉ. Đếm phiên và Full Pomodoro đúng một lần vào ngày kết thúc. |
| 9B | Cộng mili giây trước, chỉ làm tròn khi hiển thị. |
| 10B | Lưu thời điểm UTC; chia kỳ theo múi giờ tài khoản, mặc định Asia/Ho_Chi_Minh, không theo thiết bị. |
| 11B | Tổng quan gồm Focus Time, Pomodoro, WU hoàn thành, ngày hoạt động, mục tiêu ngày và phân bổ thời gian. |
| 12B | Báo cáo ngày, tuần, tháng, quý, năm và khoảng tùy chọn; có lựa chọn nhanh hôm qua, 7/30 ngày qua và các kỳ thông dụng. |
| 13B | So sánh kỳ trước tương ứng. Kỳ chưa kết thúc chỉ so cùng phần thời gian đã trôi qua. |
| 14B | Xem từ Area → Goal → Sub-goal → Task → WU → phiên. Không cộng trùng khi tổng hợp nhiều cấp. |
| 15B | Giữ Area tại thời điểm thực hiện phiên; chuyển Goal không viết lại báo cáo cũ. |
| 16B | Archive ẩn khỏi danh sách hoạt động nhưng không xóa lịch sử hay loại số liệu hợp lệ. |
| 17B | So sánh ước lượng gốc, ước lượng hiện tại và thực tế. |
| 18C | Đo sai lệch theo phiên và thời gian, ưu tiên thời gian. Lưu thời lượng quy đổi lúc ước lượng. Sai lệch = (thực tế − dự kiến) / dự kiến. |
| 19B | Chỉ đánh giá độ chính xác với WU hoàn thành và ước lượng hợp lệ, mẫu số dương. WU đang làm vẫn hiển thị Effort. |
| 20B | Tách tỷ lệ hoàn thành lịch và tỷ lệ đúng lịch. Ví dụ 20 buổi, 14 đúng lịch, 2 xong trễ: hoàn thành 80%, đúng lịch 70%. |
| 21C | Lịch có giờ xét lúc bắt đầu với dung sai cấu hình, mặc định ±30 phút. Lịch không giờ xét đúng ngày. |
| 22B | Đánh giá theo lịch gốc, thống kê riêng số lần dời, không coi mỗi lần dời là một buổi mới. |
| 23C | Heatmap chuyển giữa thời gian Focus, Pomodoro và WU hoàn thành. |
| 24B | Phân bổ theo khung giờ và thứ trong tuần; không suy diễn chất lượng từ thời lượng. |
| 25B | Thống kê số lần và thời gian Pause, số phiên Cancel, Finish sớm. |
| 26C | Tách chuỗi ngày có phiên Focus hợp lệ và chuỗi ngày đạt mục tiêu. |
| 27B | Rest Day không tăng và không làm mất chuỗi. |
| 28C | Người dùng chọn chỉ số chính tính chuỗi đạt mục tiêu; chỉ số khác để tham khảo. |
| 29B | Đối chiếu Outcome, Focus Time và Progress cùng kỳ. |
| 30C | Tổng hợp tuần/tháng, cho ghi nhận xét và ưu tiên kỳ sau, không bắt buộc. |
| 31C | Xuất báo cáo Excel, CSV, PDF Review và sao lưu dữ liệu cá nhân JSON. |
| 32C | Không tự động xóa lịch sử. |

### Insights & Review — bổ sung 61–70

- 61C–62C: Thêm bộ lọc Cycle và so sánh với Cycle trước hoặc khoảng tự chọn, bên cạnh các kỳ lịch và so sánh kỳ trước.
- 63C, 69B: Bật/tắt, sắp xếp, đổi kích thước widget. Chọn dữ liệu trên biểu đồ mở chi tiết tương ứng và giữ bộ lọc.
- 64B: Cho thêm, sửa, lưu trữ nguyên nhân gián đoạn cá nhân bên cạnh danh sách mặc định. Giữ lịch sử khi lưu trữ.
- 65C: Trước Review & Close, bắt buộc chọn lý do cho từng việc chuyển tiếp, hỗ trợ gán hàng loạt. Sau xác nhận vẫn tự chuyển, không cần chọn lại việc.
- 66C: Hiển thị tỷ lệ Carry-over theo số WU và thời lượng ước lượng còn lại. Tách việc phát sinh khỏi cam kết gốc.
- 67B–68B: Nhận xét theo quy tắc và ngưỡng cấu hình, không cần AI. Tách từng chỉ số, không chấm điểm năng suất tổng hợp.
- 70C: Excel, CSV, JSON và PDF Review theo quy tắc xuất dữ liệu ở trên.

## Settings & Preferences — lựa chọn 71–80

| Chọn | Quy tắc |
|---|---|
| 71C | Đồng bộ quy tắc nghiệp vụ theo tài khoản. Giao diện và thông báo cho phép ghi đè trên từng thiết bị. Bộ lọc Area của Home vẫn riêng từng thiết bị. |
| 72C | Tiếng Anh mặc định, hỗ trợ tiếng Việt. Ngôn ngữ không đổi múi giờ tính báo cáo. |
| 73C | Preset Focus kế thừa theo Global → Area → Goal → Sub-goal → Task → WU → phiên. Cấp gần nhất có cấu hình được ưu tiên. |
| 74B | Nhiều mẫu quỹ thời gian theo tuần; chọn mẫu khi lập Weekly Plan. |
| 75B | Mặc định mới chỉ áp dụng cho dữ liệu mới. Cho chủ động áp dụng lại với kế hoạch chưa thực hiện; không sửa cam kết gốc, phiên đang chạy hay lịch sử. |
| 76C | Privacy Mode theo thiết bị: Mini Timer chỉ hiện giờ, ẩn tên Goal/WU trên tab, thông báo không chứa nội dung công việc, cho ẩn dữ liệu nhạy cảm ở Home. |
| 77C | Stopwatch mặc định nhắc sau 60 phút, tự Pause sau 5 phút không phản hồi. Xem Nhóm 2 câu 15C. |
| 78C | Do Not Disturb theo khung giờ và thiết bị; cho phép ngoại lệ timer. Ngoại lệ không bỏ qua Privacy Mode. |
| 79C | Xuất/nhập JSON cá nhân. Kiểm tra và xem trước trước khi xác nhận khôi phục; preview không ghi dữ liệu. |
| 80B | Xem phiên đăng nhập, đăng xuất một hoặc tất cả thiết bị. Phân biệt phiên đăng nhập và phiên Focus. |

## Rà soát liên module — 20/12/2026

Mã dưới đây theo vòng thiết kế màn hình 1–80, khác mã trong từng nhóm nghiệp vụ. Các điểm đề xuất không phải quyết định đã duyệt.

| Phạm vi | Kết quả đối chiếu |
|---|---|
| 1–11 Goals | 3C, 4C, 8–11 đã có quy tắc. 1–2, 5–7 (Grid/List, nhóm Area, template, ghim, sắp xếp) chưa có xác nhận riêng. |
| 12–20 Goal Detail | Dùng Modal, không Drawer; Sub-goal thay Milestone. Tree/Table, tạo nhanh, kéo thả, paste, dependency và thao tác hàng loạt còn là đề xuất. |
| 21–28 Cycle và Task | Hết WU chỉ gợi ý đóng Task. Home tách tỷ lệ thực thi WU khỏi Outcome. Chưa chốt cách hiển thị Goal không có Outcome. |
| 29–39 Weekly Plan | Commit không khóa lịch. Làm ngoài lịch không ghi đè cam kết. Không cộng Scheduled thêm lần nữa vào Planned. |
| 40–49 WU | 42B cho phép Focus toàn bộ WU hoặc một mục checklist. 45B áp dụng từng lần Pause thủ công. Quick Create phải tạo WU trước Start; không tự sinh WU. Template, Notes và Next Action chưa chốt chi tiết. |
| 50–60 Cycles | Review & Close bắt buộc thay 57C/60C ban đầu. Chưa chốt cách xử lý phiên đang mở lúc đóng kỳ. |
| 61–70 Insights | 65C phải thu lý do trước khi chuyển tự động. 66C cần xác định mẫu số cho việc phát sinh, việc thiếu ước lượng và việc chuyển qua nhiều kỳ. |
| 71–80 Settings | Múi giờ theo tài khoản; thiết bị chỉ ghi đè trải nghiệm. Cần thống nhất xung đột khi nhập JSON và khi đăng xuất giữa phiên. |

## Quyết định sau rà soát (81–90, thay các câu hỏi mở tương ứng)

- 81C–82C: Goal chọn Outcome số (mức thay đổi so với khoảng cách từ ban đầu đến đích), phần trăm thủ công hoặc tổng trọng số Sub-goal đã xong / tổng trọng số không hủy. Không có mẫu số hiện “—”. Tách riêng thực thi WU.
- 83B: Cho thêm và chọn bước ngay trong modal Start Focus. Có thể bắt đầu với toàn bộ WU.
- 84C: Hết Cycle không ngắt timer. Phải kết thúc hoặc hủy phiên đang chạy hoặc tạm dừng trước Review & Close.
- 85B–86B: Tách cam kết gốc và phát sinh; mỗi nhóm tính tỷ lệ WU chuyển tiếp và tỷ lệ phút ước lượng còn lại so với quỹ ước lượng nhóm. Không có Estimate chỉ tính số lượng. Không cộng trùng WU trong cùng kỳ.
- 87C–88B: Đăng xuất không dừng Focus. Cùng tài khoản được điều khiển trên nhiều thiết bị, một phiên duy nhất, máy chủ từ chối revision cũ.
- 89C: Nhập JSON cho chọn Merge hoặc Replace, xem trước và sao lưu trước khi áp dụng.
- 90C: Dữ liệu có lịch sử thực thi chỉ lưu trữ hoặc hủy, không xóa cứng; giữ lịch sử ở cả cấp cha.


## Cycles — quy ước tính toán trong bản triển khai

- Nhập tổng giờ, lưu phút nguyên. Dự phòng mặc định 15%, có thể đặt 0. Khi nhập tỷ lệ, mẫu số là tổng phút trừ quỹ dự phòng. Ví dụ 100 giờ, dự phòng 20%, phân bổ 50% = 40 giờ. Khi sửa tổng quỹ, số phút đã phân bổ không tự thay đổi. Cảnh báo nếu vượt quỹ.
- Một Sub-goal chỉ nằm trong một Cycle chưa đóng. Bao gồm WU mở ngay khi gán và việc mới về sau. Không nhân bản WU đã gán riêng. Lưu cam kết khi Activate; cập nhật sau đó không sửa số liệu gốc.
- Tính ngày bắt đầu là ngày 1. Checkpoint p% đặt vào ngày làm tròn lên của tổng số ngày nhân p/100. Giữ nhận xét khi đổi cấu hình, không xóa mốc đã review.
- Focus thực tế tính từ lúc kích hoạt đến hết ngày cuối theo giờ Việt Nam, loại Pause. Khi đóng sớm, giữ số liệu đã ghi nhận tại thời điểm đóng.
- Review & Close yêu cầu lý do cho từng WU dở; Sub-goal còn mở không có WU dở cần lý do riêng. Giữ ID, số lần chuyển và kỳ nguồn. Việc chuyển tiếp không tự lấy ngân sách hoặc thời gian thực thi của kỳ trước.


### Quy ước triển khai trạng thái Goal — 24/12/2026

- Goal mới mặc định ACTIVE. SCHEDULED cần ngày bắt đầu và nếu có hạn thì hạn không được trước ngày bắt đầu. Khi đọc hoặc lưu Goal, hệ thống kích hoạt lịch đã đến hạn theo Asia/Ho_Chi_Minh, cùng múi giờ với lịch tuần hiện tại. DRAFT và bản ghi đang lưu trữ không tự kích hoạt.
- Lưu trữ ghi archivedAt riêng trên từng cấp. Khôi phục xóa archivedAt và giữ trạng thái nghiệp vụ. Riêng Goal SCHEDULED đã đến ngày bắt đầu được kích hoạt khi khôi phục.
- Bản ghi cũ chỉ có trạng thái ARCHIVED được chuyển sang ON_HOLD, lấy updatedAt làm mốc lưu trữ gần đúng. Người dùng cần chủ động kích hoạt lại sau khi khôi phục.
- Chặn bắt đầu Focus nếu bất kỳ cấp nào đang lưu trữ hoặc tạm dừng. Khi phiên đang chạy hoặc tạm dừng, phải kết thúc phiên trước khi lưu trữ hay chuyển nhánh đó sang trạng thái không cho phép Focus.
