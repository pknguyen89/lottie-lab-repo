# Hồ sơ gửi danh mục plugin (điền form)

Plugin: **lottie-lab** · phiên bản **0.3.1** · giấy phép **MIT** · tác giả **pknguyen89**
Repo: https://github.com/pknguyen89/lottie-lab-repo · Tag phát hành: `lottie-lab--v0.3.1`
Cài thử: `/plugin install lottie-lab --marketplace pknguyen89/lottie-lab-repo`

## 1. Thông tin niêm yết

| Trường | Nội dung |
|---|---|
| Tên | Lottie Lab |
| Tagline (EN) | Preview, test and export Lottie / dotLottie animations next to your chat |
| Tagline (VI) | Xem, thử và export anim Lottie / dotLottie ngay cạnh chat |
| Mô tả ngắn (EN) | A panel for Claude Code that plays Lottie and dotLottie files, lets you switch state-machine states, change colors and themes, save the exact paused frame as PNG, and export .json / .lottie. A bundled skill builds the same tool as an interactive page for Chat. |
| Mô tả ngắn (VI) | Panel cho Claude Code để chạy file Lottie / dotLottie, bấm chuyển state của state machine, đổi màu và theme, lưu PNG đúng frame đang tạm dừng, export .json / .lottie. Kèm skill dựng cùng công cụ thành trang tương tác cho Chat. |
| Danh mục gợi ý | Design tools / Developer tools (animation) |
| Từ khoá | lottie, dotlottie, animation, preview, state-machine, svg |
| Biểu tượng | `.claude-plugin/icon.png` (512×512, PNG) |
| Ảnh chụp | `submission/screenshots/` (4 ảnh, mô tả ở mục 5) |
| Ngôn ngữ giao diện | Tiếng Việt (nhãn nút, thông báo). Chưa có bản tiếng Anh |

## 2. Mô tả dài (EN)

Lottie Lab gives designers and developers a fast way to check a Lottie or dotLottie animation without leaving Claude.

- **Live preview** of any `.lottie` or `.json` file, drawn as animated SVG, with Play, Pause, Loop, restart and frame-by-frame stepping.
- **State machine testing:** click the states of a dotLottie state machine (Event or String-input driven) and see the state history, including the transition states.
- **Colors and themes:** switch background, apply palette presets, pick a theme defined in the file, edit individual colors.
- **Save the exact frame:** pause on a frame and save it as PNG at any size, transparent background supported.
- **Export** `.json` and `.lottie` with your color edits baked in.
- **Compatibility scan** for features that do not run on Web, Android and iOS together (Merge Paths, Repeater, effects, text layers, canvas size not a multiple of 8).
- **Player checks (macOS, optional):** run the state machine on dotlottie-web, dotlottie-ios (simulator) and dotlottie-android (emulator) and see pass/fail with state snapshots.
- **Works in Chat too:** the `lottie-preview` skill builds the same tool as an interactive page (artifact) for Claude Chat on web, desktop and mobile.

## 3. Cài và dùng
1. Cài: `/plugin install lottie-lab --marketplace pknguyen89/lottie-lab-repo` (terminal), hoặc app Desktop: dấu +, Plugins, Add marketplace `pknguyen89/lottie-lab-repo`, Add plugin.
2. Claude Code: gõ `/lottie-lab` hoặc `/lottie-lab <đường dẫn file>`.
3. Chat: gửi file `.lottie` / `.json` và nhờ "xem trước anim này".
4. File mẫu: `examples/sample-states.lottie` (3 trạng thái mic / bars / spin, theme light / dark).

## 4. Quyền và lệnh plugin chạy

Plugin có một mod (module hook) và một skill. Mod không gọi mạng. Mọi lệnh chạy bằng danh sách tham số (không qua shell) và do thao tác của người dùng khởi động.

| Khi nào | Lệnh / quyền | Mục đích |
|---|---|---|
| Mở panel | `$.session.machine`, `uname -s` (dự phòng), `which` / `where` (tar, python3, unzip, zip, osascript, powershell, zenity, chrome), `fs.exists` trên đường dẫn Chrome / Edge và `/tmp/lottie-test/work` | Nhận biết máy để ẩn nút không chạy được. Chỉ đọc |
| Mở file `.lottie` | `tar -tf` / `tar -xOf`, hoặc `unzip -Z1` / `unzip -p`, hoặc `python3 -c` (zipfile) | Đọc manifest, anim, state machine, theme trong file. Chỉ đọc |
| Liệt kê và đọc file | `fs.list`, `fs.read` | Thư mục anim do người dùng chọn |
| ➕ Thêm file | `osascript` (macOS), `powershell` (Windows), `zenity` (Linux) | Hộp thoại chọn file của hệ điều hành |
| 💾 PNG | `fs.write` file SVG tạm vào thư mục tạm; Chrome / Chromium / Edge `--headless --screenshot`; xoá file tạm | Chụp đúng frame thành PNG |
| ⬇ Export | `fs.write`; `.lottie`: `tar --format zip` hoặc `zip` hoặc `python3`; `mkdir`, `rm` / `del` | Ghi file ở thư mục người dùng chọn |
| Kiểm cả 3 (macOS, tuỳ chọn) | `bash check/run.sh`: `python3`, `node`, `swift build`, `xcrun simctl`, `codesign`, `gradle`, `adb`, `emulator`, `sips` | Dựng 2 app thử nhỏ, cài lên simulator / emulator của người dùng, chạy state machine. Nút chỉ hiện khi máy đã có môi trường kiểm ở `/tmp/lottie-test`; **tự ẩn trên máy không có** |
| Lưu cấu hình | `$.state` | Nhớ thư mục, nền, bảng màu, cỡ PNG |

Mạng (khai báo trong `plugin.json` → `network.hosts`): `cdn.jsdelivr.net` (nút "Chạy bằng dotlottie-web" trong trang xem trước, khi người dùng bấm); `github.com`, `jitpack.io`, `repo.maven.apache.org`, `dl.google.com`, `plugins.gradle.org`, `services.gradle.org` (chỉ khi người dùng bấm "Kiểm cả 3" và công cụ build tải thư viện). Mã mod không tự gọi mạng.

Dữ liệu: không thu thập, không telemetry, không gửi file đi. Chi tiết: `PRIVACY.md`, `SECURITY.md`.

## 5. Ảnh chụp màn hình

Đều chụp từ trang tương tác của skill với file mẫu `examples/sample-states.lottie`, trong Chrome. Panel trong VS Code / Desktop dùng cùng engine và cùng nhóm nút nhưng **chưa có ảnh chụp panel thật**.

| Ảnh | Nội dung |
|---|---|
| `01-xem-truoc-va-state.png` | Xem trước anim đang chạy, nút Play / Pause / Loop, bấm chuyển state, lịch sử state |
| `02-theme-mau-export.png` | Theme `dark`, nền đen, chỉnh từng màu, nút export |
| `03-pause-luu-png.png` | Tạm dừng đúng frame, lưu PNG |
| `04-dien-thoai.png` | Giao diện trên màn hình điện thoại (giả lập 390×844) |

## 6. Đã kiểm (bằng chứng)

- `claude plugin validate . --profile directory`: **qua**.
- `claude plugin test .`: 5 bài test qua (bề mặt vscode, desktop, mobile; máy Windows và Linux giả lập; ẩn / hiện nút theo khả năng máy).
- Engine vẽ so với lottie-web: lệch 0,00% (tối đa 0,02%) trên 340 frame của 3 file; SVG động kiểm trong Chrome thật.
- State machine trên dotlottie-web, dotlottie-ios 0.18.0, dotlottie-android 0.18.1: 30/30 cặp chuyển trên file thử, thời gian chuyển 0,50–0,58 s.
- `.lottie` xuất bằng `tar` chạy 30/30 trên dotlottie-web; thư viện chính thức `@lottiefiles/dotlottie-io` mở được.
- Quét khoá bí mật: sạch. Công cụ quét chính thức chạy sạch trên 29 file ở bản 0.3.0; bản 0.3.1 quét bằng mẫu khoá thông dụng (công cụ chính thức không còn trong phiên đó), nên nên chạy lại quét chính thức trước khi gửi.

## 7. Giới hạn đã biết
- Chỉ vẽ tập tính năng chung của Web, Android, iOS: **không** vẽ mask, matte, effect, text layer, ảnh nhúng. Quét tương thích cảnh báo các tính năng đó.
- Giao diện tiếng Việt.
- Panel trong Claude Code chưa kiểm trên: máy Windows thật, Claude Code trên web, app Android / iOS thật. Trang trong Chat chưa kiểm trong app thật.
- Mod chỉ nạp trong Claude Code; trong Chat dùng skill `lottie-preview`.
- "Kiểm cả 3" cần môi trường dựng (Xcode, Android SDK) do người dùng tự cài.

## 8. Việc còn lại trước khi gửi (cần chủ plugin)
- [ ] Đẩy tag `lottie-lab--v0.3.1` lên GitHub (Source Control → Git: Push Tags).
- [ ] Quyết định có kèm thư mục `check/` (dựng app thử, chạy công cụ build) trong bản gửi danh mục hay tách thành bản riêng, vì người duyệt có thể coi đây là quyền rộng.
- [ ] Gửi qua cổng developer portal trên web (Claude Code không có lệnh gửi trực tiếp).
- [ ] (Tuỳ chọn) Chụp ảnh panel thật trong VS Code và thêm vào `submission/screenshots/`.
