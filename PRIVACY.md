# Quyền riêng tư (Privacy)

Lottie Lab xử lý file anim ngay trên máy bạn.

- **Không thu thập, không gửi dữ liệu đi.** Plugin không có telemetry, không gọi mạng từ chính mã của nó, không gửi file anim, đường dẫn hay cấu hình tới bên nào.
- **Đọc:** chỉ file `.lottie` / `.json` bạn chọn hoặc nhờ mở, và thư mục bạn chỉ định để liệt kê file.
- **Ghi:** chỉ nơi bạn bấm lưu hoặc export (mặc định cạnh file gốc), thư mục tạm của hệ điều hành (xoá sau khi dùng), và `/tmp/lottie-lab-check` khi bạn chủ động bấm "Kiểm cả 3".
- **Lưu lại:** vài tuỳ chọn giao diện (thư mục, nền, bảng màu, cỡ PNG, màu đã chỉnh) lưu trong trạng thái phiên của Claude Code trên máy bạn.
- **Mạng:** (1) nút "Chạy bằng dotlottie-web" trong trang xem trước tải thư viện từ `cdn.jsdelivr.net` khi bạn bấm; (2) nút "Kiểm cả 3" (chỉ macOS, chỉ khi bạn đã dựng môi trường kiểm) chạy công cụ build của bạn, các công cụ đó tải thư viện từ GitHub, Maven, JitPack, Google. Ngoài ra không có kết nối nào.
- **File bạn nhúng vào trang xem trước trong Chat** được Claude nhúng vào một trang HTML chạy trong trình duyệt hoặc artifact của bạn; plugin không đẩy nó đi đâu khác.

Liên hệ: mở issue tại https://github.com/pknguyen89/lottie-lab-repo/issues
