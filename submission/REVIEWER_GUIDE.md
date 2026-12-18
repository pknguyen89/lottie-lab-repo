# Hướng dẫn cho người duyệt (test trong ~5 phút)

Cần: Claude Code (terminal, VS Code hoặc app Desktop), Google Chrome / Edge (chỉ để thử lưu PNG).

1. **Cài:** `/plugin install lottie-lab --marketplace pknguyen89/lottie-lab-repo`. Kỳ vọng: "Installed lottie-lab".
2. **Mở file mẫu:** `/lottie-lab <đường dẫn tới examples/sample-states.lottie>` (hoặc bấm ➕ Thêm file…). Kỳ vọng: panel hiện khung xem trước, anim chạy, dòng đầu "sample-states.lottie · 24×24 · 60 fps · 10 marker · 12 state".
3. **Play / Pause / Loop:** bấm ⏸ Pause: anim dừng, nút Pause có `●`. Bấm ◀ −1 và +1 ▶: frame đổi 1. Bấm ▶ Play: chạy tiếp. 🔁 Loop: bật `●`.
4. **State machine:** trong nhóm State bấm `bars`, rồi `spin`, rồi `mic`. Kỳ vọng: nút đang chọn có `●`; lịch sử hiện chuỗi `out_… → in_… → <state>`; icon đổi theo.
5. **Màu và theme:** chọn Nền Đen; chọn theme `dark`; bấm "Chỉnh từng màu" và đổi một màu. Kỳ vọng: xem trước đổi theo.
6. **Lưu PNG đúng frame:** Pause tại một frame rồi bấm 💾 PNG. Kỳ vọng: thông báo "Đã lưu PNG … frame N" và file `.png` cạnh file gốc, đúng cỡ, nền trong suốt nếu chọn "Trong suốt".
7. **Export:** bấm ⬇ .json và ⬇ .lottie. Kỳ vọng: file `sample-states_lab.json` / `.lottie` cạnh file gốc; `.lottie` mở lại được bằng chính panel.
8. **Tương thích:** mở "Tương thích". Kỳ vọng: "Qua quét Web / Android / iOS".
9. **Máy thiếu công cụ:** nút không chạy được (PNG khi không có Chrome, ➕ khi không có hộp thoại, ⬇ .lottie khi không có tar/zip/python3, Kiểm cả 3 khi không có môi trường dựng) **không hiện**, không báo lỗi.
10. **Chat:** gửi `sample-states.lottie` vào Chat và nhờ "xem trước anim này". Kỳ vọng: skill `lottie-preview` dựng trang tương tác có cùng các nhóm nút.

Không cần tài khoản, khoá API hay mạng (trừ nút "Chạy bằng dotlottie-web" cần tải thư viện từ `cdn.jsdelivr.net`).
