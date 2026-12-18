#!/bin/bash
# run.sh <anim.lottie|.json> <web|ios|android|all> <outdir>
# Kiểm state machine của file trên dotlottie-web, dotlottie-ios (simulator), dotlottie-android (emulator).
# Ghi <outdir>/{web,ios,android}.json và <platform>-snaps.svg; in các dòng tiến độ ra stdout.
# Môi trường: LOTTIE_TOOLS (mặc định /tmp/lottie-test) có work/ (npm), tools/ (JDK, gradle, Android SDK), avd/, ios_udid. Xem README.md.
ANIM="$1"; WHICH="${2:-all}"; OUT="$3"
HERE="$(cd "$(dirname "$0")" && pwd)"
T="${LOTTIE_TOOLS:-/tmp/lottie-test}"
mkdir -p "$OUT"
say() { echo "[$1] $2"; }
fail() { printf '{"platform":"%s","error":"%s"}' "$1" "$2" > "$OUT/$1.json"; say "$1" "THIẾU / LỖI: $2"; }

python3 -I "$HERE/mkconfig.py" "$ANIM" "$OUT" > "$OUT/config.log" 2>&1 || { fail web "không đọc được file anim"; exit 1; }
STABLE="$(python3 -I -c "import json,sys;print(','.join(json.load(open('$OUT/config.json'))['stable']))")"
say all "cấu hình: $(cat "$OUT/config.log" | head -c 200)"

run_web() {
  rm -f "$OUT/web.json"; rm -rf "$OUT/web-snaps"
  [ -d "$T/work/node_modules/@lottiefiles/dotlottie-web" ] || { fail web "thiếu $T/work (npm i @lottiefiles/dotlottie-web @napi-rs/canvas)"; return; }
  say web "chạy dotlottie-web…"
  LOTTIE_TOOLS="$T" node "$HERE/web.mjs" "$OUT/anim.lottie" "$OUT/config.json" "$OUT" >/dev/null 2>"$OUT/web.err" || true
  [ -f "$OUT/web.json" ] || fail web "web.mjs không ghi kết quả: $(head -c 120 "$OUT/web.err")"
  python3 -I "$HERE/snaps_svg.py" "$OUT/web-snaps" "$OUT/web-snaps.svg" "$STABLE" 2>/dev/null
  say web "xong"
}

run_ios() {
  rm -f "$OUT/ios.json"; rm -rf "$OUT/ios-snaps"
  command -v xcrun >/dev/null || { fail ios "không có xcrun (Xcode)"; return; }
  local APPDIR="$T/dlcheck/ios"; local APP="$APPDIR/DLTestApp.app"; local BID="com.test.dlios"
  local UDID; UDID="$(cat "$T/ios_udid" 2>/dev/null)"
  if [ -z "$UDID" ] || ! xcrun simctl list devices | grep -q "$UDID"; then
    local DT RT
    DT="$(xcrun simctl list devicetypes | grep -E 'iPhone 1[5-9]( Pro)? \(' | head -1 | sed -E 's/.*\((com\.apple[^)]*)\).*/\1/')"
    RT="$(xcrun simctl list runtimes -j | python3 -I -c "import json,sys;r=[x for x in json.load(sys.stdin)['runtimes'] if x['isAvailable'] and 'iOS' in x['name']];print(r[0]['identifier'] if r else '')")"
    [ -n "$RT" ] || { fail ios "chưa cài runtime iOS simulator (xcodebuild -downloadPlatform iOS)"; return; }
    UDID="$(xcrun simctl create lottielab "$DT" "$RT")"; mkdir -p "$T"; echo "$UDID" > "$T/ios_udid"
  fi
  if ! xcrun simctl list devices | grep "$UDID" | grep -q Booted; then say ios "bật simulator…"; xcrun simctl boot "$UDID" >/dev/null 2>&1; xcrun simctl bootstatus "$UDID" -b >/dev/null 2>&1; fi
  if [ ! -d "$APP" ] || [ "$HERE/ios/Sources/DLTestApp/main.swift" -nt "$APP/DLTestApp" ]; then
    say ios "dựng app kiểm (lần đầu ~2 phút)…"
    mkdir -p "$APPDIR"; rm -rf "$APPDIR/Sources" "$APPDIR/Package.swift"; cp -R "$HERE/ios/Sources" "$HERE/ios/Package.swift" "$APPDIR/"
    ( cd "$APPDIR" && swift build -c debug --sdk "$(xcrun --sdk iphonesimulator --show-sdk-path)" --triple arm64-apple-ios15.0-simulator >"$OUT/ios-build.log" 2>&1 ) || { fail ios "swift build lỗi, xem $OUT/ios-build.log"; return; }
    rm -rf "$APP"; mkdir -p "$APP/Frameworks"
    cp "$APPDIR/.build/out/Products/Debug-iphonesimulator/DLTestApp" "$APP/"
    cp -R "$APPDIR/.build/out/Products/Debug-iphonesimulator/DotLottiePlayer.framework" "$APP/Frameworks/"
    cp "$HERE/ios/Info.plist" "$APP/Info.plist"
    install_name_tool -add_rpath @executable_path/Frameworks "$APP/DLTestApp" 2>/dev/null
    codesign -f -s - "$APP/Frameworks/DotLottiePlayer.framework" >/dev/null 2>&1; codesign -f -s - "$APP" >/dev/null 2>&1
  fi
  say ios "cài và chạy trên simulator…"
  xcrun simctl terminate "$UDID" "$BID" >/dev/null 2>&1; xcrun simctl uninstall "$UDID" "$BID" >/dev/null 2>&1
  xcrun simctl install "$UDID" "$APP" >/dev/null 2>&1 || { fail ios "simctl install lỗi"; return; }
  local DATA; DATA="$(xcrun simctl get_app_container "$UDID" "$BID" data 2>/dev/null)"
  if [ -z "$DATA" ]; then xcrun simctl launch "$UDID" "$BID" >/dev/null 2>&1; sleep 4; xcrun simctl terminate "$UDID" "$BID" >/dev/null 2>&1; DATA="$(xcrun simctl get_app_container "$UDID" "$BID" data 2>/dev/null)"; fi
  [ -n "$DATA" ] || { fail ios "không thấy container của app"; return; }
  mkdir -p "$DATA/Documents/in"; rm -rf "$DATA/Documents/out"
  cp "$OUT/config.json" "$OUT/anim.lottie" "$DATA/Documents/in/"
  xcrun simctl launch "$UDID" "$BID" >/dev/null 2>&1
  local i; for i in $(seq 1 120); do [ -f "$DATA/Documents/out/result.json" ] && break; sleep 2; done
  [ -f "$DATA/Documents/out/result.json" ] || { fail ios "quá thời gian chờ kết quả"; return; }
  cp "$DATA/Documents/out/result.json" "$OUT/ios.json"; mkdir -p "$OUT/ios-snaps"; cp "$DATA/Documents/out/"snap_*.png "$OUT/ios-snaps/" 2>/dev/null
  python3 -I "$HERE/snaps_svg.py" "$OUT/ios-snaps" "$OUT/ios-snaps.svg" "$STABLE" 2>/dev/null
  say ios "xong"
}

run_android() {
  rm -f "$OUT/android.json"; rm -rf "$OUT/android-snaps"
  local AH="$T/tools/sdk" JH; JH="$(ls -d "$T"/tools/jdk/*/Contents/Home 2>/dev/null | head -1)"
  [ -x "$AH/platform-tools/adb" ] && [ -n "$JH" ] || { fail android "thiếu Android SDK / JDK trong $T/tools"; return; }
  local ADB="$AH/platform-tools/adb"; local APPDIR="$T/dlcheck/android"; local APK="$APPDIR/app/build/outputs/apk/debug/app-debug.apk"
  export ANDROID_HOME="$AH" JAVA_HOME="$JH" GRADLE_USER_HOME="$T/gradle-home" ANDROID_AVD_HOME="$T/avd" ANDROID_SDK_HOME="$T/avdhome"
  if ! "$ADB" devices | grep -q "emulator.*device"; then
    say android "bật emulator…"
    nohup "$AH/emulator/emulator" -avd t34 -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect >"$OUT/emulator.log" 2>&1 &
    local i; for i in $(seq 1 60); do [ "$("$ADB" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = "1" ] && break; sleep 5; done
  fi
  "$ADB" devices | grep -q "emulator.*device" || { fail android "emulator không chạy (AVD t34)"; return; }
  if [ ! -f "$APK" ] || [ "$HERE/android/app/src/main/java/com/test/dl/MainActivity.kt" -nt "$APK" ]; then
    say android "dựng app kiểm (lần đầu ~2 phút)…"
    mkdir -p "$APPDIR"; rm -rf "$APPDIR/app/src" ; mkdir -p "$APPDIR/app"; cp -R "$HERE/android/app/src" "$APPDIR/app/"; cp "$HERE/android/app/build.gradle" "$APPDIR/app/"; cp "$HERE/android/"{settings.gradle,build.gradle,gradle.properties} "$APPDIR/"
    echo "sdk.dir=$AH" > "$APPDIR/local.properties"
    ( cd "$APPDIR" && "$T/tools/gradle/gradle-8.10.2/bin/gradle" --no-daemon -q :app:assembleDebug >"$OUT/android-build.log" 2>&1 ) || { fail android "gradle lỗi, xem $OUT/android-build.log"; return; }
  fi
  say android "cài và chạy trên emulator…"
  "$ADB" shell input keyevent 82 >/dev/null 2>&1
  "$ADB" uninstall com.test.dl >/dev/null 2>&1   # bản cũ ký bằng khóa debug khác thì cài đè báo INSTALL_FAILED_UPDATE_INCOMPATIBLE
  local k ok=0; for k in 1 2 3 4 5 6; do "$ADB" shell pm path android >/dev/null 2>&1 && "$ADB" install -r "$APK" >"$OUT/android-install.log" 2>&1 && { ok=1; break; }; sleep 6; done
  [ "$ok" = 1 ] || { fail android "adb install lỗi: $(tr '\n' ' ' < "$OUT/android-install.log" | head -c 100)"; return; }
  "$ADB" shell pm clear com.test.dl >/dev/null 2>&1
  local D=/sdcard/Android/data/com.test.dl/files
  "$ADB" shell "mkdir -p $D/out; rm -rf /data/local/tmp/lab_in; mkdir -p /data/local/tmp/lab_in" >/dev/null 2>&1
  "$ADB" push "$OUT/config.json" /data/local/tmp/lab_in/config.json >/dev/null 2>&1; "$ADB" push "$OUT/anim.lottie" /data/local/tmp/lab_in/anim.lottie >/dev/null 2>&1
  "$ADB" shell "chmod -R a+rX /data/local/tmp/lab_in; run-as com.test.dl sh -c 'mkdir -p files/in && cp /data/local/tmp/lab_in/* files/in/'" >/dev/null 2>&1
  "$ADB" shell am start -n com.test.dl/.MainActivity >/dev/null 2>&1
  local j; for j in $(seq 1 120); do
    "$ADB" shell "ls $D/out/result.json" >/dev/null 2>&1 && break
    # app bị hệ thống kill lúc khởi động (race hiếm sau pm clear): không còn tiến trình thì mở lại
    if [ $((j % 10)) = 0 ] && [ -z "$("$ADB" shell pidof com.test.dl 2>/dev/null | tr -d '\r')" ]; then "$ADB" shell am start -n com.test.dl/.MainActivity >/dev/null 2>&1; fi
    sleep 2
  done
  "$ADB" shell "ls $D/out/result.json" >/dev/null 2>&1 || { fail android "quá thời gian chờ kết quả"; return; }
  mkdir -p "$OUT/android-snaps"; "$ADB" pull "$D/out/." "$OUT/android-snaps/" >/dev/null 2>&1
  cp "$OUT/android-snaps/result.json" "$OUT/android.json"
  python3 -I "$HERE/snaps_svg.py" "$OUT/android-snaps" "$OUT/android-snaps.svg" "$STABLE" 2>/dev/null
  say android "xong"
}

# Ba nền tảng chạy song song
case "$WHICH" in
  web) run_web ;;
  ios) run_ios ;;
  android) run_android ;;
  all) run_web & run_ios & run_android & wait ;;
  *) echo "nền tảng không rõ: $WHICH"; exit 2 ;;
esac
say all "hoàn tất"
