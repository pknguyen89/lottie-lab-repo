package com.test.dl

import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Rect
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.view.PixelCopy
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import com.lottiefiles.dotlottie.core.model.Config
import com.lottiefiles.dotlottie.core.util.DotLottieEventListener
import com.lottiefiles.dotlottie.core.util.DotLottieSource
import com.lottiefiles.dotlottie.core.util.StateMachineEventListener
import com.lottiefiles.dotlottie.core.widget.DotLottieAnimation
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

// Đọc filesDir/in/{config.json,anim.lottie}, ghi externalFilesDir/out/result.json và ảnh từng state.
class MainActivity : ComponentActivity() {
    private val ui = Handler(Looper.getMainLooper())
    private lateinit var root: FrameLayout
    private lateinit var view: DotLottieAnimation
    private val states = ArrayList<String>()

    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        root = FrameLayout(this); root.setBackgroundColor(Color.WHITE); setContentView(root)
        Thread { run() }.start()
    }

    private fun <T> onUi(block: () -> T): T {
        var r: Any? = null; var err: Throwable? = null; val l = CountDownLatch(1)
        ui.post { try { r = block() } catch (t: Throwable) { err = t }; l.countDown() }
        l.await(15, TimeUnit.SECONDS); err?.let { throw it }
        @Suppress("UNCHECKED_CAST") return r as T
    }
    private fun cur(): String = onUi { view.stateMachineCurrentState() ?: "" }
    private fun mark() = synchronized(states) { states.size }
    private fun since(i: Int) = synchronized(states) { states.drop(i) }
    private fun waitState(n: String, ms: Long = 6000): Boolean { val t = SystemClock.elapsedRealtime(); while (SystemClock.elapsedRealtime() - t < ms) { if (cur() == n) return true; Thread.sleep(8) }; return false }

    private fun run() {
        val inDir = File(filesDir, "in")  // runner chép vào bằng run-as
        val outDir = File(getExternalFilesDir(null), "out").also { it.deleteRecursively(); it.mkdirs() }
        val res = JSONObject().put("platform", "android").put("version", "dotlottie-android 0.18.1")
        fun finish() { File(outDir, "result.json").writeText(res.toString()) }
        try {
            val cfg = JSONObject(File(inDir, "config.json").readText())
            val data = File(inDir, "anim.lottie").readBytes()
            val smId = cfg.optString("smId"); val mode = cfg.optString("mode", "event"); val input = cfg.optString("input", "status")
            val stable = (0 until cfg.getJSONArray("stable").length()).map { cfg.getJSONArray("stable").getString(it) }
            Thread.sleep(400)
            val loaded = CountDownLatch(1)
            onUi {
                view = DotLottieAnimation(this); root.addView(view, FrameLayout.LayoutParams(480, 480))
                view.addEventListener(object : DotLottieEventListener { override fun onLoad() { loaded.countDown() } })
                view.load(Config.Builder().autoplay(true).loop(false).source(DotLottieSource.Data(data)).build())
            }
            val ok = loaded.await(10, TimeUnit.SECONDS); res.put("loaded", ok)
            if (!ok) { res.put("error", "không nạp được file"); finish(); return }
            if (smId.isEmpty() || stable.size < 2) { res.put("pairs", JSONObject().put("pass", 0).put("total", 0)).put("note", "không có state machine"); finish(); return }
            res.put("smLoad", onUi { view.stateMachineLoad(smId) && view.stateMachineStart() })
            var lastS: String? = null; var running = true
            val sampler = Thread { while (running) { val c = try { cur() } catch (e: Throwable) { "" }; if (c != lastS) { lastS = c; synchronized(states) { states.add(c) } }; Thread.sleep(3) } }
            sampler.start()
            fun fire(n: String) = onUi { if (mode == "string") view.stateMachineSetStringInput(input, n) else view.stateMachineFireEvent(n) }
            waitState(stable[0], 8000)
            res.put("initial", JSONArray(since(0)))
            var pass = 0; var total = 0; val fails = JSONArray(); val durs = ArrayList<Long>()
            var pairs = ArrayList<Pair<String, String>>()
            for (x in stable) for (y in stable) if (x != y) pairs.add(x to y)
            val maxPairs = cfg.optInt("maxPairs", 30)
            if (pairs.size > maxPairs) { pairs = ArrayList(); stable.forEachIndexed { i, x -> pairs.add(x to stable[(i + 1) % stable.size]); pairs.add(x to stable[(i + stable.size - 1) % stable.size]) } }
            for ((x, y) in pairs) {
                total++
                if (cur() != x) { fire(x); if (!waitState(x)) { fails.put("không về được $x"); continue } }
                Thread.sleep(100)
                val from = mark(); val t0 = SystemClock.elapsedRealtime(); fire(y)
                val okk = waitState(y); val ms = SystemClock.elapsedRealtime() - t0; Thread.sleep(25)
                val seq = since(from)
                if (okk && seq.size >= 2 && seq.last() == y) { pass++; durs.add(ms) } else if (fails.length() < 6) fails.put("$x→$y: $seq")
            }
            res.put("pairs", JSONObject().put("pass", pass).put("total", total).put("fails", fails))
            if (durs.isNotEmpty()) res.put("ms", JSONObject().put("min", durs.min()).put("max", durs.max()).put("avg", durs.sum() / durs.size))
            val a = stable[0]; val b = stable[1]; val c = if (stable.size > 2) stable[2] else stable[0]
            if (cur() != a) { fire(a); waitState(a) }; Thread.sleep(100)
            val from = mark(); fire(b); Thread.sleep(50); val mid = cur(); fire(c); Thread.sleep(2800)
            res.put("mid", JSONObject().put("state", mid).put("final", cur()).put("handled", cur() == c && c != b).put("seq", JSONArray(since(from))))
            val snaps = JSONArray()
            for (s in stable) {
                if (cur() != s) { fire(s); waitState(s); Thread.sleep(700) } else Thread.sleep(300)
                val bmp = Bitmap.createBitmap(480, 480, Bitmap.Config.ARGB_8888)
                val rc = IntArray(1) { -1 }; val pc = CountDownLatch(1)
                onUi { val loc = IntArray(2); view.getLocationInWindow(loc); PixelCopy.request(window, Rect(loc[0], loc[1], loc[0] + 480, loc[1] + 480), bmp, { code -> rc[0] = code; pc.countDown() }, ui) }
                pc.await(5, TimeUnit.SECONDS)
                if (rc[0] == PixelCopy.SUCCESS) { val n = "snap_${snaps.length()}.png"; FileOutputStream(File(outDir, n)).use { bmp.compress(Bitmap.CompressFormat.PNG, 100, it) }; snaps.put(n) }
            }
            res.put("snaps", snaps)
            running = false; sampler.join(); onUi { view.stateMachineStop() }
        } catch (t: Throwable) { res.put("error", t.toString()) }
        finish()
    }
}
