package com.zaferdajani.bunnydash;

import android.Manifest;
import android.app.Presentation;
import android.content.Context;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.RectF;
import android.hardware.display.DisplayManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;
import android.view.Display;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.camera.core.Camera;
import androidx.camera.core.CameraSelector;
import androidx.camera.core.ImageAnalysis;
import androidx.camera.core.ImageProxy;
import androidx.camera.core.Preview;
import androidx.camera.lifecycle.ProcessCameraProvider;
import androidx.camera.view.PreviewView;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.lifecycle.LifecycleOwner;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.common.util.concurrent.ListenableFuture;
import com.google.mediapipe.framework.image.BitmapImageBuilder;
import com.google.mediapipe.framework.image.MPImage;
import com.google.mediapipe.tasks.components.containers.NormalizedLandmark;
import com.google.mediapipe.tasks.core.BaseOptions;
import com.google.mediapipe.tasks.core.Delegate;
import com.google.mediapipe.tasks.vision.core.RunningMode;
import com.google.mediapipe.tasks.vision.poselandmarker.PoseLandmarker;
import com.google.mediapipe.tasks.vision.poselandmarker.PoseLandmarkerResult;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * The scanner on Android, done by the phone itself: CameraX for the camera, Google MediaPipe for the 33 body points.
 * Every camera frame is looked at on the phone and thrown away; only body-point numbers go to the game.
 * Also: the live camera box with body lines (drawn natively, every frame) and the TV screen (Miracast, Smart View, HDMI):
 * when a second display appears the game moves there and the phone shows the camera and a Home button.
 */
@CapacitorPlugin(name = "BDCamera")
public class BDCameraPlugin extends Plugin {
    private static final String TAG = "BD";
    private final ExecutorService exec = Executors.newSingleThreadExecutor();
    private final Handler main = new Handler(Looper.getMainLooper());
    private ProcessCameraProvider provider;
    private Camera camera;
    private Preview preview;
    private PoseLandmarker landmarker;
    private String engine = "none";
    private String kind = "full";
    private boolean gpu = true;
    private int maxPeople = 4;
    private boolean frontCam = false;
    private float aspect = 4f / 3f;
    private final List<Long> times = new ArrayList<>();
    private boolean tuned = false;
    private boolean autoZoom = false;
    private long frameT = 0, noOneSince = 0;
    // delivery to the game: frames wait while the game is busy and go together, none dropped
    private final List<String> queue = new ArrayList<>();
    private boolean pending = false;
    // the live camera boxes
    private FrameLayout pageBox, phoneBox;
    private PreviewView pagePreview, phonePreview;
    private Skeleton pageSkel, phoneSkel;
    private float[][][] lastBodies = new float[0][][];
    private PluginCall pendingStart;
    // TV
    private Presentation tv;
    private ViewGroup webParent;
    private int webIndex;
    private LinearLayout phonePanel;
    private TextView phoneLabel;

    @Override public void load() {
        DisplayManager dm = (DisplayManager) getContext().getSystemService(Context.DISPLAY_SERVICE);
        dm.registerDisplayListener(new DisplayManager.DisplayListener() {
            @Override public void onDisplayAdded(int id) { main.post(BDCameraPlugin.this::checkTV); }
            @Override public void onDisplayRemoved(int id) { main.post(BDCameraPlugin.this::checkTV); }
            @Override public void onDisplayChanged(int id) { }
        }, main);
        main.postDelayed(this::checkTV, 1500);
        // tell the game, before it starts its camera, that the phone's own camera and tracking are here
        main.postDelayed(() -> js("window.BDNative=window.BDNative||{camera:true,platform:'android'}"), 300);
    }

    private void js(String code) { WebView w = getBridge().getWebView(); if (w != null) w.post(() -> w.evaluateJavascript(code, null)); }

    // ---------- messages from the game ----------
    @PluginMethod public void post(PluginCall call) {
        try {
            JSONObject m = new JSONObject(call.getString("msg", "{}"));
            String t = m.optString("t");
            switch (t) {
                case "camStart": maxPeople = m.optInt("max", 4); start(m.optString("want", "wide")); break;
                case "camStop": stopCamera(); break;
                case "camBox": main.post(() -> placeBox(m)); break;
                case "autoZoom": autoZoom = m.optBoolean("on", false); break;
                default: break;
            }
        } catch (Exception e) { Log.w(TAG, "post", e); }
        call.resolve();
    }

    // ---------- camera ----------
    private void start(String want) {
        main.post(() -> {
            if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                ActivityCompat.requestPermissions(getActivity(), new String[]{Manifest.permission.CAMERA}, 7);
                main.postDelayed(() -> {
                    if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) start(want);
                    else ready(false, "{\"error\":\"camera not allowed\"}");
                }, 4000);
                return;
            }
            frontCam = "front".equals(want);
            ListenableFuture<ProcessCameraProvider> f = ProcessCameraProvider.getInstance(getContext());
            f.addListener(() -> {
                try {
                    provider = f.get();
                    exec.execute(this::makeLandmarker);
                    bind(want);
                } catch (Exception e) { ready(false, "{\"error\":\"" + e.getMessage() + "\"}"); }
            }, ContextCompat.getMainExecutor(getContext()));
        });
    }

    private void bind(String want) {
        provider.unbindAll();
        ImageAnalysis analysis = new ImageAnalysis.Builder()
                .setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_RGBA_8888)
                .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                .setTargetResolution(new android.util.Size(960, 720))
                .build();
        analysis.setAnalyzer(exec, this::look);
        preview = new Preview.Builder().build();
        ensureBoxes();
        preview.setSurfaceProvider((tv != null ? phonePreview : pagePreview).getSurfaceProvider());   // one live picture: in the game's box, or on the phone panel while on the TV
        CameraSelector sel = frontCam ? CameraSelector.DEFAULT_FRONT_CAMERA : CameraSelector.DEFAULT_BACK_CAMERA;
        try { camera = provider.bindToLifecycle((LifecycleOwner) getActivity(), sel, preview, analysis); }
        catch (Exception e) { ready(false, "{\"error\":\"camera busy\"}"); return; }
        // back camera: as wide as the phone's lenses go ("wide"), or the main lens ("back"); the phone picks the lens for each zoom
        if (!frontCam && camera.getCameraInfo().getZoomState().getValue() != null) {
            float min = camera.getCameraInfo().getZoomState().getValue().getMinZoomRatio();
            camera.getCameraControl().setZoomRatio("wide".equals(want) ? min : Math.max(1f, min));
        }
        // a mirror, like the game: the front camera's preview is already one; the back camera's is turned round
        pagePreview.setScaleX(frontCam ? 1f : -1f); phonePreview.setScaleX(frontCam ? 1f : -1f);
        ready(true, "{\"w\":960,\"h\":720,\"how\":\"app camera: " + (frontCam ? "front" : "back") + " · " + engine + "\",\"label\":\"" + (frontCam ? "front" : "back") + "\",\"facing\":\"" + (frontCam ? "user" : "environment") + "\",\"model\":\"" + engine + "\"}");
    }

    private void ready(boolean ok, String info) { js("window.__bdCamReady&&window.__bdCamReady(" + ok + "," + info + ")"); }

    private void stopCamera() { main.post(() -> { if (provider != null) provider.unbindAll(); camera = null; }); }

    private void makeLandmarker() {
        if (landmarker != null) return;
        for (String k : new String[]{"full", "lite"}) for (boolean g : new boolean[]{true, false}) {
            try {
                PoseLandmarker.PoseLandmarkerOptions o = PoseLandmarker.PoseLandmarkerOptions.builder()
                        .setBaseOptions(BaseOptions.builder().setModelAssetPath("pose_landmarker_" + k + ".task").setDelegate(g ? Delegate.GPU : Delegate.CPU).build())
                        .setRunningMode(RunningMode.LIVE_STREAM).setNumPoses(maxPeople)
                        .setMinPoseDetectionConfidence(0.3f).setMinPosePresenceConfidence(0.4f).setMinTrackingConfidence(0.5f)
                        .setResultListener(this::result).setErrorListener(e -> Log.w(TAG, "pose", e)).build();
                landmarker = PoseLandmarker.createFromOptions(getContext(), o);
                kind = k; gpu = g; engine = "mediapipe-" + k + "/" + (g ? "GPU" : "CPU");
                return;
            } catch (Throwable e) { Log.w(TAG, "landmarker " + k + " " + g, e); }
        }
    }

    private final java.util.Map<Long, Long> started = new java.util.concurrent.ConcurrentHashMap<>();
    private long lastTs = 0;

    private void look(ImageProxy img) {
        try {
            if (landmarker == null) return;
            Bitmap b = img.toBitmap();
            int rot = img.getImageInfo().getRotationDegrees();
            if (rot != 0) { Matrix mx = new Matrix(); mx.postRotate(rot); b = Bitmap.createBitmap(b, 0, 0, b.getWidth(), b.getHeight(), mx, true); }
            aspect = (float) b.getWidth() / Math.max(1, b.getHeight());
            long ts = img.getImageInfo().getTimestamp() / 1_000_000L;
            if (ts <= lastTs) ts = lastTs + 1;
            lastTs = ts;
            started.put(ts, SystemClock.uptimeMillis());
            MPImage mp = new BitmapImageBuilder(b).build();
            landmarker.detectAsync(mp, ts);
        } catch (Throwable e) { Log.w(TAG, "look", e); }
        finally { img.close(); }
    }

    private void result(PoseLandmarkerResult r, MPImage in) {
        long ts = r.timestampMs();
        Long s0 = started.remove(ts);
        long ms = s0 == null ? 0 : SystemClock.uptimeMillis() - s0;
        tune(ms);
        List<float[][]> bodies = new ArrayList<>();
        for (List<NormalizedLandmark> person : r.landmarks()) {
            if (person.size() < 33) continue;
            float[][] p = new float[33][3];
            for (int i = 0; i < 33; i++) {
                NormalizedLandmark l = person.get(i);
                p[i][0] = l.x(); p[i][1] = l.y(); p[i][2] = l.visibility().isPresent() ? l.visibility().get() : 1f;
            }
            // nobody stands upside down in a living room: a figure head-below-hips is a picture on a screen, not a player
            if (p[0][2] > 0.4 && p[23][2] > 0.4 && p[24][2] > 0.4 && p[0][1] > (p[23][1] + p[24][1]) / 2) continue;
            bodies.add(p);
        }
        lastBodies = bodies.toArray(new float[0][][]);
        main.post(() -> { if (pageSkel != null) pageSkel.invalidate(); if (phoneSkel != null) phoneSkel.invalidate(); });
        if (autoZoom) frame(bodies);
        StringBuilder sb = new StringBuilder();
        sb.append("{\"a\":").append(String.format(java.util.Locale.US, "%.4f", aspect)).append(",\"ms\":").append(ms)
          .append(",\"t\":").append(ts).append(",\"m\":\"").append(engine).append("\",\"P\":[");
        for (int n = 0; n < bodies.size(); n++) {
            if (n > 0) sb.append(',');
            sb.append('[');
            float[][] p = bodies.get(n);
            for (int i = 0; i < 33; i++) {
                if (i > 0) sb.append(',');
                sb.append(Math.round(p[i][0] * 10000)).append(',').append(Math.round(p[i][1] * 10000)).append(',').append(Math.round(p[i][2] * 100));
            }
            sb.append(']');
        }
        sb.append("]}");
        send(sb.toString());
    }

    private void send(String json) {
        synchronized (queue) { queue.add(json); while (queue.size() > 6) queue.remove(0); }
        main.post(this::flush);
    }
    private void flush() {
        String batch;
        synchronized (queue) {
            if (pending || queue.isEmpty()) return;
            pending = true;
            batch = "[" + String.join(",", queue) + "]";
            queue.clear();
        }
        WebView w = getBridge().getWebView();
        if (w == null) { pending = false; return; }
        w.evaluateJavascript("window.__bdPose&&window.__bdPose(" + batch + ")", v -> { synchronized (queue) { pending = false; } flush(); });
    }

    /** once: a phone needing more than 30 ms a look with the full model moves to the light one and stays there */
    private void tune(long ms) {
        if (tuned || ms <= 0) return;
        times.add(ms);
        if (times.size() < 60) return;
        List<Long> s = new ArrayList<>(times); java.util.Collections.sort(s);
        tuned = true;
        if ("full".equals(kind) && s.get(s.size() / 2) > 30) exec.execute(() -> {
            try {
                PoseLandmarker old = landmarker;
                PoseLandmarker.PoseLandmarkerOptions o = PoseLandmarker.PoseLandmarkerOptions.builder()
                        .setBaseOptions(BaseOptions.builder().setModelAssetPath("pose_landmarker_lite.task").setDelegate(gpu ? Delegate.GPU : Delegate.CPU).build())
                        .setRunningMode(RunningMode.LIVE_STREAM).setNumPoses(maxPeople)
                        .setMinPoseDetectionConfidence(0.3f).setMinPosePresenceConfidence(0.4f).setMinTrackingConfidence(0.5f)
                        .setResultListener(this::result).setErrorListener(e -> Log.w(TAG, "pose", e)).build();
                landmarker = PoseLandmarker.createFromOptions(getContext(), o);
                kind = "lite"; engine = "mediapipe-lite/" + (gpu ? "GPU" : "CPU");
                if (old != null) old.close();
            } catch (Throwable e) { Log.w(TAG, "lite", e); }
        });
    }

    /** auto framing during the scan: players fill about 70% of the height, with an 8% margin on every side */
    private void frame(List<float[][]> bodies) {
        if (camera == null || frontCam) return;
        long now = SystemClock.uptimeMillis();
        if (now - frameT < 500) return;
        frameT = now;
        androidx.camera.core.ZoomState zs = camera.getCameraInfo().getZoomState().getValue();
        if (zs == null) return;
        float zMin = zs.getMinZoomRatio(), zMax = Math.min(zs.getMaxZoomRatio(), zMin * 6), z = zs.getZoomRatio();
        float x0 = 1, x1 = 0, y0 = 1, y1 = 0;
        for (float[][] b : bodies) for (float[] p : b) if (p[2] > 0.4f) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
        float nz;
        if (bodies.isEmpty() || x1 <= x0) {
            if (noOneSince == 0) noOneSince = now;
            if (now - noOneSince < 3000) return;
            nz = zMin;
        } else {
            noOneSince = 0;
            float h = y1 - y0; y0 -= h * 0.12f; y1 += h * 0.04f;
            float m = 0.08f, k = 0.70f / Math.max(0.05f, y1 - y0);
            for (float e : new float[]{x0, x1, y0, y1}) { float off = Math.abs(e - 0.5f); if (off > 0.001f) k = Math.min(k, (0.5f - m) / off); }
            k = Math.max(0.6f, Math.min(1.25f, k));
            if (k > 0.95f && k < 1.06f) return;
            nz = Math.max(zMin, Math.min(zMax, z * k));
        }
        final float target = nz;
        main.post(() -> { if (camera != null) camera.getCameraControl().setZoomRatio(target); });
    }

    // ---------- live camera boxes ----------
    private void ensureBoxes() {
        if (pageBox != null) return;
        pageBox = new FrameLayout(getContext()); pagePreview = new PreviewView(getContext()); pageSkel = new Skeleton(getContext());
        phoneBox = new FrameLayout(getContext()); phonePreview = new PreviewView(getContext()); phoneSkel = new Skeleton(getContext());
        for (PreviewView pv : new PreviewView[]{pagePreview, phonePreview}) { pv.setScaleType(PreviewView.ScaleType.FIT_CENTER); pv.setImplementationMode(PreviewView.ImplementationMode.COMPATIBLE); }
        pageBox.addView(pagePreview, new FrameLayout.LayoutParams(-1, -1)); pageBox.addView(pageSkel, new FrameLayout.LayoutParams(-1, -1));
        phoneBox.addView(phonePreview, new FrameLayout.LayoutParams(-1, -1)); phoneBox.addView(phoneSkel, new FrameLayout.LayoutParams(-1, -1));
        pageBox.setBackgroundColor(Color.rgb(38, 48, 74)); pageBox.setVisibility(View.GONE);
        pageBox.setClipToOutline(true);
        ViewGroup root = (ViewGroup) getActivity().getWindow().getDecorView().findViewById(android.R.id.content);
        root.addView(pageBox, new FrameLayout.LayoutParams(10, 10));
    }

    private void placeBox(JSONObject m) {
        ensureBoxes();
        if (!m.optBoolean("show", false) || tv != null) { pageBox.setVisibility(View.GONE); return; }
        float d = getContext().getResources().getDisplayMetrics().density;
        WebView w = getBridge().getWebView();
        int[] at = new int[2]; w.getLocationInWindow(at);
        int[] rootAt = new int[2]; ((View) pageBox.getParent()).getLocationInWindow(rootAt);
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(Math.round((float) m.optDouble("w") * d), Math.round((float) m.optDouble("h") * d));
        lp.leftMargin = Math.round((float) m.optDouble("x") * d) + at[0] - rootAt[0];
        lp.topMargin = Math.round((float) m.optDouble("y") * d) + at[1] - rootAt[1];
        pageBox.setLayoutParams(lp); pageBox.setVisibility(View.VISIBLE); pageBox.bringToFront();
        // the page box shows the preview bound to the camera; rebind the phone panel's preview only while on the TV
    }

    /** body lines over a live camera box, drawn where the picture sits (fit) and as a mirror */
    private class Skeleton extends View {
        private final Paint bone = new Paint(Paint.ANTI_ALIAS_FLAG), dot = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final int[][] B = {{11, 12}, {11, 13}, {13, 15}, {12, 14}, {14, 16}, {11, 23}, {12, 24}, {23, 24}, {23, 25}, {25, 27}, {24, 26}, {26, 28}, {27, 31}, {28, 32}, {15, 19}, {16, 20}, {0, 2}, {0, 5}};
        Skeleton(Context c) { super(c); bone.setColor(Color.WHITE); bone.setStrokeWidth(10); bone.setStrokeCap(Paint.Cap.ROUND); dot.setColor(Color.rgb(255, 112, 160)); }
        @Override protected void onDraw(Canvas c) {
            float W = getWidth(), H = getHeight(); if (W <= 0 || H <= 0) return;
            float w = W, h = w / aspect; if (h > H) { h = H; w = h * aspect; }
            RectF r = new RectF((W - w) / 2, (H - h) / 2, (W + w) / 2, (H + h) / 2);
            for (float[][] p : lastBodies) {
                for (int[] e : B) if (p[e[0]][2] > 0.35f && p[e[1]][2] > 0.35f)
                    c.drawLine(r.left + (1 - p[e[0]][0]) * r.width(), r.top + p[e[0]][1] * r.height(), r.left + (1 - p[e[1]][0]) * r.width(), r.top + p[e[1]][1] * r.height(), bone);
                for (int i : new int[]{0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28}) if (p[i][2] > 0.35f)
                    c.drawCircle(r.left + (1 - p[i][0]) * r.width(), r.top + p[i][1] * r.height(), 9, dot);
            }
        }
    }

    // ---------- the TV (Miracast, Smart View, HDMI, cast screen) ----------
    private void checkTV() {
        DisplayManager dm = (DisplayManager) getContext().getSystemService(Context.DISPLAY_SERVICE);
        Display[] ds = dm.getDisplays(DisplayManager.DISPLAY_CATEGORY_PRESENTATION);
        if (ds.length > 0 && tv == null) toTV(ds[0]);
        else if (ds.length == 0 && tv != null) toPhone();
    }

    private void toTV(Display d) {
        try {
            WebView w = getBridge().getWebView();
            webParent = (ViewGroup) w.getParent(); webIndex = webParent.indexOfChild(w);
            webParent.removeView(w);
            tv = new Presentation(getContext(), d) {
                @Override protected void onCreate(Bundle b) { super.onCreate(b); setContentView(w, new ViewGroup.LayoutParams(-1, -1)); }
            };
            tv.setOnDismissListener(x -> main.post(this::toPhone));
            tv.show();
            // the phone: the live camera with body lines, and a Home button; menus can also be picked by raising a hand
            ensureBoxes();
            pageBox.setVisibility(View.GONE);
            phonePanel = new LinearLayout(getContext()); phonePanel.setOrientation(LinearLayout.VERTICAL); phonePanel.setBackgroundColor(Color.rgb(31, 26, 51));
            phoneLabel = new TextView(getContext()); phoneLabel.setTextColor(Color.WHITE); phoneLabel.setTextSize(20); phoneLabel.setGravity(Gravity.CENTER);
            phoneLabel.setText("The game is on the TV. Stand the phone facing the players.");
            Button home = new Button(getContext()); home.setText("🏠  Home"); home.setTextSize(22);
            home.setOnClickListener(v -> js("window.app&&window.app.goto('hub')"));
            if (phoneBox.getParent() != null) ((ViewGroup) phoneBox.getParent()).removeView(phoneBox);
            phonePanel.addView(phoneBox, new LinearLayout.LayoutParams(-1, 0, 1f));
            phonePanel.addView(phoneLabel, new LinearLayout.LayoutParams(-1, -2));
            phonePanel.addView(home, new LinearLayout.LayoutParams(-1, -2));
            webParent.addView(phonePanel, webIndex, new ViewGroup.LayoutParams(-1, -1));
            if (preview != null) preview.setSurfaceProvider(phonePreview.getSurfaceProvider());   // the live picture moves to the phone panel
            js("window.__bdSetTV&&window.__bdSetTV(true)");
        } catch (Exception e) { Log.w(TAG, "toTV", e); }
    }

    private void toPhone() {
        if (tv == null) return;
        try {
            WebView w = getBridge().getWebView();
            Presentation p = tv; tv = null;
            ((ViewGroup) w.getParent()).removeView(w);
            p.dismiss();
            if (phonePanel != null) { webParent.removeView(phonePanel); phonePanel.removeAllViews(); phonePanel = null; }
            webParent.addView(w, webIndex, new ViewGroup.LayoutParams(-1, -1));
            if (preview != null) preview.setSurfaceProvider(pagePreview.getSurfaceProvider());
            js("window.__bdSetTV&&window.__bdSetTV(false)");
        } catch (Exception e) { Log.w(TAG, "toPhone", e); }
    }
}
