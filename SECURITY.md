# Bảo mật (Security)

- Mã nguồn mở, MIT, xem toàn bộ tại repo này. Plugin không chứa khoá, token hay thông tin đăng nhập.
- Mod chạy lệnh trên máy bạn để đọc / ghi `.lottie`, lưu PNG, chọn file; danh sách đầy đủ ở `submission/SUBMISSION.md` mục "Quyền và lệnh plugin chạy". Mọi lệnh chạy theo danh sách tham số, không qua shell, và đều do thao tác của bạn (mở file, bấm nút) khởi động.
- Tên file bạn chọn chỉ dùng làm tham số lệnh hoặc đường dẫn, không ghép vào chuỗi lệnh shell. Tên file xuất ra chỉ giữ chữ, số và `._ ()-`. Trên Windows, đường dẫn có ký tự điều khiển của `cmd` (`& | < > ^ % !` và dấu nháy kép) không được đưa vào lệnh `cmd /c`.
- Báo lỗi bảo mật: mở issue (không đưa dữ liệu nhạy cảm vào nội dung) tại https://github.com/pknguyen89/lottie-lab-repo/issues
