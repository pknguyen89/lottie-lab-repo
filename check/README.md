# Kiểm state machine trên player thật

Nút **Kiểm cả 3** của panel chạy `run.sh <file> <web|ios|android|all> <thư-mục-ra>`: nạp file vào dotlottie-web (Node), dotlottie-ios (simulator) và dotlottie-android (emulator), thử mọi cặp chuyển giữa các state ổn định, đo thời gian, bắn hai lệnh cách 50 ms, chụp ảnh từng state. Kết quả: `<ra>/{web,ios,android}.json` và dải ảnh `<platform>-snaps.svg`.

Cần môi trường kiểm ở `$LOTTIE_TOOLS` (mặc định `/tmp/lottie-test`): `work/` (npm: `@lottiefiles/dotlottie-web@0.84.0 @napi-rs/canvas`), `tools/` (JDK 17, Gradle 8.10.2, Android SDK + emulator + AVD `t34` ở `avd/`), runtime iOS simulator của Xcode. Cách cài: `../../lottie-tools/README.md` (folder skill). Lần đầu mỗi app tự dựng (~2 phút); các lần sau ~1 phút khi simulator và emulator đã bật.
