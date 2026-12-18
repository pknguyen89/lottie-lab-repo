# Lottie Lab

Plugin Claude Code: panel xem trực tiếp anim Lottie / dotLottie ngay cạnh chat.

- Xem anim chạy (SVG động), Play / Pause / Loop, bước từng frame, lưu PNG đúng frame đang tạm dừng.
- Bấm chuyển state của state machine (Event hoặc input String), xem lịch sử state.
- Đổi nền, bảng màu, theme trong file, chỉnh từng màu; export `.json` và `.lottie` với màu đã chỉnh.
- Quét tương thích Web, Android, iOS.
- Kiểm state machine trên dotlottie-web, dotlottie-ios, dotlottie-android (chỉ macOS có Xcode và Android SDK, xem `check/README.md`).

Nút nào máy không chạy được (chọn file bằng hộp thoại, lưu PNG, export `.lottie`, kiểm 3 nền tảng) sẽ tự ẩn.

## Chạy ở đâu

| Nơi dùng | Cách dùng |
|---|---|
| Claude Code: terminal, VS Code, tab Code của app Desktop | Panel đầy đủ: gõ `/lottie-lab` |
| **Chat** (claude.ai, app) | Skill `lottie-preview`: gửi file `.lottie` / `.json` và nhờ "xem trước anim này"; Claude dựng trang tương tác (artifact) |
| Mọi trình duyệt | Mở `skills/lottie-preview/lottie-lab.html`, chọn hoặc kéo thả file |

Panel `/lottie-lab` là mod chỉ nạp trong Claude Code; trong Chat nó không có lệnh và không hiện, đó là giới hạn của nền tảng, không phải lỗi cài. Trong Chat dùng skill ở trên.

## Cài

Gõ ở prompt của một phiên terminal:

```
/plugin install lottie-lab --marketplace pknguyen89/lottie-lab-repo
```

Hoặc từ shell: `claude plugin install lottie-lab --marketplace pknguyen89/lottie-lab-repo`. Trong app desktop: dấu + cạnh ô nhập, Plugins, Add marketplace với `pknguyen89/lottie-lab-repo`, rồi Add plugin.

Sau khi cài, mở panel bằng `/lottie-lab` hoặc `/lottie-lab <đường dẫn file>`.

## Cần

Google Chrome hoặc Chromium (lưu PNG), `unzip` và `zip` (đọc và export `.lottie`).

## Phát triển

Trang `skills/lottie-preview/lottie-lab.html` được dựng từ `template.html` và `hooks/engine.ts`: chạy `node tools/build-chat-html.mjs` (Node 24+) sau khi sửa engine hoặc template.
