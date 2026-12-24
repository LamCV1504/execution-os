# Execution OS — Checklist tính năng

**Mục tiêu đầu tiên:** ở công ty mở trình duyệt, chọn mục tiêu và ghi một phiên tập trung. Về nhà đăng nhập cùng tài khoản, xem đúng thời lượng mà không cần bật máy công ty.

Cập nhật 19/12/2026 theo mã nguồn và kiểm thử hiện có. Ô đã đánh dấu chỉ xác nhận đúng phạm vi ghi trong dòng đó. **P0** để dùng thật trên hai máy; **P1** để quản lý công việc trọn vẹn; **P2** để hoàn thiện portfolio. Không cần làm xong P1/P2 mới dùng được timer.

## Goals — thứ tự triển khai đã chốt

Ngày 24/12/2026. Mỗi bước dưới đây chỉ đánh dấu khi đã nghiệm thu đủ phạm vi.

- [ ] P0 · 1. Chuẩn hóa trạng thái Goal và các cấp con, tách lưu trữ khỏi trạng thái và kiểm tra chuyển đổi dữ liệu cũ.
- [ ] P0 · 2. Đồng bộ Complete, Cancel và Reopen giữa các cấp, kiểm thử cả API và demo.
- [ ] P0 · 3. Đối chiếu Outcome, Sub-goal Completion, Execution và Effort trên Goals, Home và Insights.
- [ ] P1 · 4. Hoàn thiện Goals Overview và Goal Detail theo [thiết kế](./MFE_SCREENS.md#goals-overview--lựa-chọn-đã-chốt).
- [ ] P1 · 5. Hỗ trợ nhiều Outcome và lịch sử đo, bảo toàn dữ liệu measure hiện có.
- [ ] P1 · 6. Hoàn thiện phân bổ Cycle theo Sub-goal và liên kết với lịch Working Unit.
- [ ] P2 · 7. Hoàn thiện Goal Insights để đối chiếu kết quả với thời gian và số phiên.

## P0 · 1. Thống nhất giao diện trước khi phát triển tiếp

- [x] Tích hợp FINORA Glass Lite vào [Design System](packages/design-system/src/styles/index.scss), Shell, Planning và Storybook; có thể tắt bằng cách gỡ thuộc tính data-ui-style trên html.
- [x] Kiểm tra Planning mẫu ở chiều rộng 390 và 1366 px, sáng/tối, bật/tắt Glass; kiểm tra form, popup Select và các mức clear/blur/frost.
- [x] Sửa lỗi MSW khởi động hai lần; mở Planning độc lập và qua Shell không hiện màn hình lỗi.
- [x] Sửa các import route không tồn tại trong Planning và lỗi kiểu ở module registry, Header, Sidebar của Shell.
- [x] Kiểm tra đăng nhập, chọn mục tiêu, timer và lịch sử trên màn hình nhỏ; không tràn ngang, không che nút thao tác.
- [x] Kiểm tra Dialog, Popover, Tooltip và Toast trong Storybook ở cả hai theme; thử bàn phím, focus, trạng thái lỗi và giảm độ trong suốt.
- [x] Thống nhất cách hiển thị khi đang tải, chưa có dữ liệu, mất kết nối và lưu thất bại; giữ nội dung đang nhập khi thử lại.

**Phạm vi kiểm tra UI:** 58 story × 2 theme, kiểm tra tràn ngang ở 375 và 1280 px. Đã thử bàn phím, đóng và trả focus cho Dialog, Popover, Tooltip và Select; đóng Toast bằng bàn phím; kiểm tra giảm độ trong suốt trên cả 5 loại. Luồng cá nhân ở 320 px dùng xác thực và API mô phỏng, bao gồm lỗi lưu rồi thử lại. Chưa thay thế kiểm thử tài khoản thật trên hai máy.

| Nhóm đã kiểm tra | Component |
| --- | --- |
| Nội dung | Heading, Text, Icon |
| Bố cục | Surface, Card |
| Thao tác và biểu mẫu | Button, Field, Input, Select, Checkbox |
| Phản hồi | Alert, Badge, Toast |
| Lớp nổi | Dialog, Popover, Tooltip |

Bộ hiện tại đủ cho form và timer. Planning demo lưu mục tiêu và mốc trong trình duyệt; bản cá nhân dùng API và PostgreSQL. Khi làm danh sách công việc và báo cáo, cân nhắc tách Progress, bộ lọc ngày, bảng và biểu đồ dùng chung theo nhu cầu thực tế. Execution và Insights chưa có màn hình riêng.

## P0 · 2. Dữ liệu cá nhân và phiên tập trung

- [x] Có [API Goal](apps/api/src/modules/planning.ts) để tạo, liệt kê, đọc và sửa mục tiêu; giao diện cho tạo, chọn và đổi tên.
- [x] Có [Focus Timer](apps/planning/src/FocusPanel.tsx) để nhập tên việc, chọn thời lượng, bắt đầu, tạm dừng, tiếp tục, hoàn thành hoặc hủy.
- [x] Lưu phiên bằng PostgreSQL; phục hồi sau khi tải lại trang và khởi động lại API trong môi trường thử nghiệm.
- [x] [Kiểm thử hai client](apps/api/test/sessions.spec.ts): chỉ một phiên đang chạy hoặc tạm dừng, từ chối thao tác cũ, tách dữ liệu tài khoản và chốt phiên hết giờ khi mở lại.
- [x] Hiển thị 50 phiên hoàn thành gần nhất; cập nhật phiên mỗi 15 giây và danh sách mục tiêu mỗi 60 giây.
- [x] Kiểm tra hủy phiên không cộng thời gian, hoàn thành sớm chỉ ghi thời gian thực và khoảng tạm dừng không bị tính.
- [ ] Khi một máy mất mạng, hiển thị trạng thái chưa đồng bộ; sau khi có mạng, đọc lại phiên trước khi cho phép gửi lại thao tác.
- [ ] Khi quay lại tab, cập nhật ngay mục tiêu và timer từ server, không chờ hết chu kỳ đồng bộ.

## P0 · 3. Đăng nhập và đưa ứng dụng lên mạng

- [x] Có [màn hình đăng nhập](apps/planning/src/Workspace.tsx), kiểm tra token phía API và đăng xuất trên thiết bị hiện tại. Đã thử với dịch vụ xác thực mô phỏng.
- [x] Build được Shell, Planning, API và Storybook; Express phục vụ frontend và API trên cùng một địa chỉ.
- [ ] Tạo hoặc kết nối Supabase, cấu hình PostgreSQL và tài khoản email đã xác nhận; tắt đăng ký công khai nếu chỉ dùng cá nhân.
- [ ] Cấu hình biến môi trường theo [mẫu](.env.example); chỉ backend giữ chuỗi kết nối database. Kiểm tra schema riêng không được công khai qua Data API.
- [ ] Deploy bản cá nhân lên Railway theo [hướng dẫn](apps/api/README.md); xác nhận HTTPS, tải được Planning và không gọi localhost hoặc MSW.
- [ ] Đăng nhập thật, thử sai mật khẩu, hết hạn phiên, đăng xuất và đổi tài khoản; không còn dữ liệu người trước trên màn hình.
- [ ] Thiết lập sao lưu và thử khôi phục sang database riêng trước khi lưu dữ liệu sử dụng hằng ngày.

### Nghiệm thu P0 trên hai máy thật

- [ ] Tắt máy nhà. Tại công ty, đăng nhập bằng trình duyệt, tạo Goal → Sub-goal → Task → Working Unit và bắt đầu phiên 25 phút từ Working Unit.
- [ ] Sau 5 phút, tạm dừng 2 phút rồi tiếp tục. Tải lại trang và xác nhận còn khoảng 20 phút ngay khi tiếp tục.
- [ ] Đóng trình duyệt công ty. Sau khi hết giờ, mở máy nhà và xác nhận lịch sử có đúng một phiên 25 phút, không cộng 2 phút nghỉ.
- [ ] Mở đồng thời trên hai máy, thử bắt đầu hai phiên và gửi thao tác từ tab cũ; chỉ một phiên hợp lệ, cả hai máy trở về cùng trạng thái.
- [ ] Đăng xuất ở máy công ty; tải lại trang không xem được lịch sử, máy nhà vẫn dùng được.

## P1 · 4. Planning — từ mục tiêu đến từng đơn vị công việc

- [x] Cho sửa mô tả, hạn hoàn thành, trạng thái và lưu trữ mục tiêu; thay ID cố định bằng mục tiêu được chọn.
- [x] Thêm Milestone thuộc Goal: tạo, sửa, sắp thứ tự, đặt hạn và hủy.
- [x] Task thuộc Milestone: tạo, xem, sửa, xóa, ưu tiên, hạn, trạng thái và số phiên dự kiến.
- [x] Working Unit thuộc Task: tạo, sửa, xóa, lên lịch, ước lượng số phiên, hoàn thành và mở lại.
- [x] Kiểm tra quyền sở hữu xuyên suốt các cấp; không cho gắn dữ liệu vào mục tiêu của người khác.
- [x] Form CRUD mục tiêu và mốc; tiến độ tính theo mốc hoàn thành, loại trừ mốc đã hủy. Mục tiêu có phiên tập trung chỉ được lưu trữ thay vì xóa.
Theo [Nhóm 3 — Trạng thái và Progress Engine](./BUSINESS_RULES.md#nhóm-3--trạng-thái-và-progress-engine):

- [ ] Đồng bộ trạng thái khi Focus, hoàn thành, mở lại hoặc thêm Working Unit; kiểm tra WU không có phiên và các trường hợp checklist.
- [ ] Gợi ý hoàn thành Task; yêu cầu xác nhận Task, Sub-goal và Goal, hỗ trợ đạt Goal sớm.
- [ ] Tính Completion và Weighted Progress từ WU không bị hủy ở mọi cấp; tập rỗng hiển thị “—”, không tự hoàn thành.
- [ ] Tách Archive và Overdue khỏi trạng thái; xử lý On Hold, hủy có xác nhận và ngăn xóa mất lịch sử qua cấp cha.
- [ ] Lưu ước lượng ban đầu và hiện tại; kiểm thử ví dụ 66,67% Completion, 40% Weighted Progress, 80% Effort.
- [ ] Hỗ trợ nhiều chỉ số Outcome tùy chọn và lịch sử cập nhật theo ngày cho từng Goal.

## P1 · 5. Execution và Insights

Theo [Nhóm 2 — Focus Timer và Pomodoro](./BUSINESS_RULES.md#nhóm-2--focus-timer-và-pomodoro):

- [ ] Bổ sung Stopwatch, Pomodoro, cấu hình mặc định, gia hạn và dùng lại cấu hình phiên trước.
- [ ] Phân biệt Finish sớm và Pomodoro đủ giờ; xác nhận Cancel và chuyển Working Unit.
- [ ] Nhắc khi Pause 15 phút; xác nhận định kỳ cho Stopwatch, không tự dừng vì thiếu thao tác chuột/phím.
- [ ] Đếm Pomodoro xuyên Working Unit, đề xuất nghỉ ngắn/dài, cho bỏ qua, lưu lịch sử nghỉ riêng và chờ Start khi hết nghỉ.
- [ ] Thêm tùy chọn thông báo, Mini Timer, tiêu đề tab và Focus Mode.
- [ ] Focus một chạm từ WU, Setup tùy chọn, cấu hình chế độ hiển thị và hình nền, panel checklist/ghi chú.
- [ ] Kiểm thử chuyển Focus Mode ↔ Mini Timer nổi ↔ Picture-in-Picture trên cùng phiên và phương án thay thế khi trình duyệt không hỗ trợ.

- [x] Cho chọn Working Unit khi bắt đầu phiên thay vì chỉ nhập tên việc; vẫn đọc được lịch sử cũ gắn trực tiếp với Goal.
- [x] Tách thao tác kết thúc phiên khỏi hoàn thành Working Unit để một việc có thể cần nhiều phiên.
- [ ] Áp dụng [quy tắc Working Unit](./BUSINESS_RULES.md) cho UI, API và demo: bỏ luồng nhập tên từ Goal, từ chối phiên mới thiếu Working Unit; giữ lịch sử cũ.
- [x] WU có thể tạo trước, bắt buộc chọn bước khi Start; thêm nhiều lịch theo ngày hoặc giờ trong Weekly Plan.
- [ ] Đặt widget mục tiêu ngày, streak với heatmap kiểu GitHub và tiến độ Goal đang theo đuổi trong [nội dung Home](./MFE_SCREENS.md), không trong thanh điều hướng.
- [ ] Home mặc định theo [Nhóm 4](./BUSINESS_RULES.md#nhóm-4--home-và-scheduling): phân nhóm, không lặp WU, thu gọn Unscheduled và cho Focus ngoài lịch.
- [ ] Tách hạn và ngày bắt đầu khỏi lịch WU. Mỗi buổi có ngày, giờ tùy chọn, ghi chú, ước lượng và trạng thái riêng; cảnh báo trùng lịch.
- [ ] Liên kết phiên với buổi tùy chọn trên cùng WU. Xác nhận hoàn thành buổi độc lập với WU.
- [ ] Kiểm thử lỡ lịch khác quá hạn, buổi làm dở, lịch sử dời lịch và hủy buổi tương lai khi WU hoàn thành sớm.
- [ ] Lịch lặp theo từng WU (17C, 18B): đề xuất mẫu gồm ôn cách quãng, chỉ tạo Schedule; sửa hoặc tắt lặp ở một mục không đổi lịch mục khác.
- [ ] Quản lý Area cho Goal, nhớ bộ lọc Home riêng từng thiết bị.
- [x] Cấu hình mục tiêu tổng và theo Area cho từng thứ, bật/tắt ba chỉ số độc lập và hỗ trợ Rest Day.
- [ ] Sau khi lưu phiên, cho ghi chú tùy chọn và chọn Nghỉ / Tiếp tục / Hoàn thành Working Unit / Để sau.
- [ ] Kiểm thử hoàn thành → chặn Focus → Reopen → Focus tiếp, giữ nguyên lịch sử.
- [ ] Phân trang toàn bộ lịch sử, lọc theo ngày, mục tiêu và công việc; không giới hạn báo cáo ở 50 phiên gần nhất.
- [ ] Tổng hợp số phiên, phút tập trung và Working Unit hoàn thành theo ngày, tuần, tháng; kiểm tra phiên qua nửa đêm theo múi giờ người dùng.
- [ ] Hiển thị tiến độ theo Goal và Sub-goal, so sánh số phiên dự kiến với thực tế.
- [ ] Hoàn thiện điều hướng Shell tới Planning, Execution và Insights; tải lại đường dẫn trực tiếp vẫn mở đúng màn hình.

### Nhóm 5 — History và Analytics

- [ ] Lưu đoạn chạy, nghỉ, tạm dừng và sự kiện trạng thái; giữ Area và thời lượng quy đổi lịch sử. Không tự xóa dữ liệu.
- [ ] List, Timeline, Calendar, lọc kết hợp, sửa ghi chú và vô hiệu hóa phiên mà không sửa thời gian.
- [ ] Kiểm thử chia ngày theo tài khoản, tách số tạm tính, cộng mili giây, không đếm trùng và loại phiên không hợp lệ.
- [ ] Tổng quan, so sánh cùng kỳ, phân bổ theo cấp, ước lượng, đúng lịch, heatmap, gián đoạn và hai loại streak.
- [ ] Đối chiếu Outcome, review tuần/tháng, xuất CSV và sao lưu JSON.

## P2 · 6. Portfolio và chất lượng phát hành

- [ ] Tách bản demo công khai khỏi dữ liệu cá nhân; dùng dữ liệu mẫu có thể đặt lại, không cần chia sẻ tài khoản thật.
- [ ] Cho khách demo hoàn tất một luồng: tạo mục tiêu → chọn việc → tập trung → xem kết quả.
- [ ] Bổ sung kiểm thử trình duyệt cho đăng nhập, lưu mục tiêu, phục hồi timer và đăng xuất.
- [ ] Đồng bộ CI với pnpm và lockfile, chạy build, typecheck, kiểm thử PostgreSQL và kiểm thử giao diện.
- [ ] Cập nhật README với kiến trúc thực tế, cách chạy, ảnh màn hình và đường dẫn demo đã kiểm tra.

**Để sau nếu có nhu cầu:** cộng tác nhóm, phân quyền theo vai trò, thông báo đa thiết bị và ứng dụng desktop. Các mục này không chặn việc sử dụng cá nhân.

## Điều hướng và phân bổ mục tiêu
- [x] Home, Goals, Planning, Insights; Goals và Planning dùng chung remote Planning (đang điều hướng bằng hash).
- [ ] Chuyển Milestone hiện có sang Sub-goal, bảo toàn Task, WU và lịch sử phiên.
- [x] Cycles: phân bổ Sub-goal theo giờ hoặc % sau dự phòng, checkpoint và review cuối kỳ (cam kết ban đầu, việc phát sinh, thời gian thực tế và ước tính còn lại).
- [ ] Kiểm tra API và UI chặn kích hoạt trước review; Review & Close tự chuyển việc dở có nhãn Carry-over, không trùng khi thử lại, giữ báo cáo kỳ cũ.
- [x] Weekly Plan: đặt capacity từng ngày, cảnh báo vượt quỹ, phân bổ phút cho WU không cần lịch. List, Board và Calendar dùng cùng dữ liệu.
- [x] Commit plan giữ lịch và phân bổ gốc; Review week lưu báo cáo riêng cho cam kết, phát sinh và ghi chú. Continue next week giữ nguyên WU, không sao chép lịch hay ghi đè phân bổ hiện có.
- [ ] Áp dụng mẫu capacity từ Settings, lịch sử từng lần chỉnh lịch, xử lý hàng loạt việc dở khi review.

## Settings và kiểm thử liên thiết bị (71–80)
- [ ] Kiểm tra EN/VI, preset kế thừa, mẫu tuần và thay đổi mặc định không sửa dữ liệu cũ.
- [ ] Hai thiết bị cùng tài khoản: cùng thời gian Focus, khác âm thanh, Privacy Mode, DND và bộ lọc Home. Không lộ tên việc qua ngoại lệ timer.
- [ ] Stopwatch: xác nhận trên máy A không tự Pause trên B; quá hạn chỉ ghi một lần Pause hệ thống. Pause thủ công phải có lý do.
- [ ] Import JSON lỗi không ghi dữ liệu; preview không thay đổi dữ liệu; kiểm tra thu hồi từng phiên đăng nhập và toàn bộ thiết bị.

## Kiểm chứng luồng FE/BE — 20/12/2026

- [x] Bản demo: Weekly Plan → thêm lịch → Calendar → chọn checklist → Focus → chuyển Home → Pause có lý do → tải lại → Resume → Finish → xem Insights.
- [x] Bản demo: tạo Cycle, gán WU trực tiếp và theo Sub-goal, kích hoạt, ghi checkpoint, review và đóng kỳ. Kiểm tra 2 WU và 1 Sub-goal chuyển kỳ sau khi tải lại trang.
- [x] Bản demo: tạo Goal số 5 → 6.5 / 8, hiển thị 50%. Xem [smoke test](./apps/planning/demo.e2e.mjs).
- [ ] Kiểm tra PostgreSQL riêng với TEST_DATABASE_URL: quyền sở hữu, lịch, checklist, hai thiết bị, lịch sử. Không sử dụng DB cá nhân làm DB test.
- [ ] Chuyển runtime từ Planning sang Execution, điều hướng sang Shell; hoàn thiện Settings, Outcomes theo thời gian, Insights và báo cáo.

