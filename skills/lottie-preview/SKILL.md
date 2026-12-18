---
name: lottie-preview
description: Xem trước và thử anim Lottie / dotLottie bằng một trang tương tác (play, pause, loop, bấm chuyển state, đổi màu / theme, lưu PNG đúng frame, export .json / .lottie). Dùng khi người dùng gửi file .lottie hoặc .json, hoặc nhờ xem, test, preview anim Lottie, đặc biệt trong Chat nơi panel /lottie-lab không chạy.
---

# Lottie preview (trang tương tác)

Panel `/lottie-lab` của plugin chỉ chạy trong Claude Code (terminal, VS Code, tab Code của app Desktop). Trong Chat thì dùng skill này: dựng một trang HTML tương tác từ file mẫu `lottie-lab.html` nằm cạnh skill, nhúng sẵn file anim của người dùng.

## Các bước

1. Lấy file anim: file người dùng gửi hoặc đường dẫn họ nêu. `.lottie` là zip (kiểm bằng `unzip -l`), `.json` là Lottie JSON. Không phải hai loại này thì nói rõ rồi dừng.
2. Đọc `lottie-lab.html` trong thư mục của skill này. **Không sửa gì khác** ngoài đúng một chuỗi: thay `window.__LOTTIE__ = null;` bằng `window.__LOTTIE__ = {"name":"<tên file>","b64":"<base64 của file>"};`. Lấy base64 bằng `base64 -i <file> | tr -d '\n'`.
3. File lớn hơn khoảng 700 KB: đừng nhúng (trang quá nặng). Đưa trang không nhúng; người dùng bấm "Chọn file" hoặc kéo thả file vào.
4. Đưa trang cho người dùng:
   - Trong Chat (claude.ai): tạo thành artifact HTML tương tác.
   - Trong Claude Code: nếu mod `lottie-lab` đã nạp thì chỉ cần `/lottie-lab <đường dẫn>`; không thì lưu trang ra file `.html` và đưa đường dẫn tuyệt đối để mở bằng trình duyệt.
5. Nói ngắn trang làm được gì và giới hạn: engine tự vẽ tập tính năng chung của Web, Android, iOS (không vẽ mask, matte, effect, text, ảnh); nút "Chạy bằng dotlottie-web" là player thật nhưng cần mạng tải thư viện từ cdn.jsdelivr.net (một số môi trường chặn).

## Trang làm được

Xem anim chạy (SVG động), Play / Pause / Loop / từ đầu / bước ±1 frame, bấm chuyển state của state machine (Event hoặc input String) với lịch sử state, chọn marker, đổi nền, bảng màu, theme trong file, chỉnh từng màu, quét tương thích, lưu PNG đúng frame đang tạm dừng (đúng cỡ, nền trong suốt được), export `.json` và `.lottie` với màu đã chỉnh, và chạy bằng player thật dotlottie-web.

## Luật anim liên quan

Một file chạy cả Web, Android, iOS: không Merge Paths, Repeater, effects, expression, text layer, luma matte, blend mode; trim chỉ trên shape có nét; canvas bội số của 8; marker bắt đầu sau keyframe đầu 1 frame; app điều khiển state bằng input String thay cho Event (Event mất khi bắn lúc đang chuyển).
