# Lottie Lab

Plugin Claude Code: panel xem trực tiếp anim Lottie / dotLottie ngay cạnh chat.

- Xem anim chạy (SVG động), Play / Pause / Loop, bước từng frame, lưu PNG đúng frame đang tạm dừng.
- Bấm chuyển state của state machine (Event hoặc input String), xem lịch sử state.
- Đổi nền, bảng màu, theme trong file, chỉnh từng màu; export `.json` và `.lottie` với màu đã chỉnh.
- Quét tương thích Web, Android, iOS.
- Kiểm state machine trên dotlottie-web, dotlottie-ios, dotlottie-android (chỉ macOS có Xcode và Android SDK, xem `check/README.md`).

Nút nào máy không chạy được (chọn file bằng hộp thoại, lưu PNG, export `.lottie`, kiểm 3 nền tảng) sẽ tự ẩn.

## Chạy ở đâu

Có hai phần, mỗi phần chạy ở nơi khác nhau:

- **Panel `/lottie-lab`** (mod): chỉ nạp trong **Claude Code**.
- **Skill `lottie-preview`**: trang tương tác (artifact), dùng trong **Chat** và mọi nơi có trình duyệt.

| Nơi dùng | Dùng cái gì | Đã kiểm | Chưa kiểm |
|---|---|---|---|
| Claude Code trong **VS Code** | Panel `/lottie-lab` | Bộ test bề mặt `vscode`; đã nạp trong phiên dựng plugin | Cách VS Code vẽ SVG động trong panel |
| App **Mac** (tab Code) | Panel (bề mặt `desktop`) | Bộ test bề mặt `desktop`; lưu PNG, đọc/ghi `.lottie` bằng `tar` chạy thật trên macOS | Panel trong app thật |
| App **Windows** (tab Code) | Panel (bề mặt `desktop`) | Bộ test giả lập Windows (chọn file bằng PowerShell, PNG bằng Chrome/Edge, `.lottie` bằng `tar`) | **Chưa chạy trên máy Windows thật** |
| App **Mac / Windows**, tab Chat | Skill `lottie-preview` (artifact) | Trang chạy trong Chrome thật | Artifact trong app |
| **claude.ai** web, tab Chat | Skill `lottie-preview` (artifact) | Trang chạy trong Chrome thật | Artifact trên claude.ai |
| **Claude Code trên web** (cloud) | Panel và skill, nếu plugin được cài ở đó | Máy Linux giả lập: nút không chạy được tự ẩn | Chưa biết bề mặt cloud, chưa chạy thật |
| App **Android / iOS**, tab Chat | Skill `lottie-preview` (artifact) | Trang trong Chrome giả lập điện thoại: nút cao 40 px, vừa màn, có ảnh nhấn giữ và nút sao chép khi tải file bị chặn | Artifact trong app thật |
| App **Android / iOS**, tab Code | Panel (bề mặt `mobile`) | Bộ test bề mặt `mobile`: vẽ SVG và nút, ẩn ô nhập | Panel trong app thật |

Panel `/lottie-lab` là mod chỉ nạp trong Claude Code. Trong Chat nó không có lệnh và không hiện; đó là giới hạn của nền tảng, không phải lỗi cài. Trong Chat dùng skill: gửi file `.lottie` / `.json` rồi nhờ "xem trước anim này".

Nút nào máy không chạy được sẽ tự ẩn: chọn file bằng hộp thoại (macOS `osascript`, Windows PowerShell, Linux `zenity`), lưu PNG (cần Chrome, Chromium hoặc Edge), đọc/ghi `.lottie` (`tar` có sẵn trên macOS và Windows, hoặc `unzip`/`zip`, hoặc `python3`), kiểm 3 nền tảng (chỉ macOS có Xcode và Android SDK).

## Cài

Gõ ở prompt của một phiên terminal:

```
/plugin install lottie-lab --marketplace pknguyen89/lottie-lab-repo
```

Hoặc từ shell: `claude plugin install lottie-lab --marketplace pknguyen89/lottie-lab-repo`. Trong app desktop: dấu + cạnh ô nhập, Plugins, Add marketplace với `pknguyen89/lottie-lab-repo`, rồi Add plugin.

Sau khi cài, mở panel bằng `/lottie-lab` hoặc `/lottie-lab <đường dẫn file>`.

## Cần

Chrome, Chromium hoặc Edge (lưu PNG); `tar` (macOS, Windows) hoặc `unzip` và `zip` hoặc `python3` (đọc và export `.lottie`).

## Phát triển

Trang `skills/lottie-preview/lottie-lab.html` được dựng từ `template.html` và `hooks/engine.ts`: chạy `node tools/build-chat-html.mjs` (Node 24+) sau khi sửa engine hoặc template.

## Gửi danh mục

Hồ sơ gửi danh mục plugin (nội dung điền form, quyền và lệnh chạy, ảnh chụp, hướng dẫn người duyệt): `submission/`. Quyền riêng tư: `PRIVACY.md`. Bảo mật: `SECURITY.md`.
