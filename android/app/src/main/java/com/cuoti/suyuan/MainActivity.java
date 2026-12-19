package com.cuoti.suyuan;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

public class MainActivity extends Activity {
    // 使用同源的新路径加载 APK 内资源：保持 localStorage 记录不丢，
    // 同时避开旧版 GitHub Pages Service Worker 的缓存控制。
    private static final String START_URL = "https://yzd34822-dot.github.io/cuoti-suyuan-local/index.html";
    private static final String LOCAL_HOST = "yzd34822-dot.github.io";
    private static final String LOCAL_PATH_PREFIX = "/cuoti-suyuan-local/";
    private WebView webView;
    private ValueCallback<Uri[]> fileCallback;
    private boolean keyChecked = false;
    private boolean classroomImmersive = false;
    private static final int REQ_FILE = 1001;
    private static final int REQ_WEB_MEDIA = 1002;
    private PermissionRequest pendingWebPermission;
    private int fileAccessGeneration = 0;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        webView = new WebView(this);
        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setSupportZoom(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        CharSequence ua0 = s.getUserAgentString();
        boolean mineApp = BuildConfig.DS_KEY != null && BuildConfig.DS_KEY.length() > 10;
        s.setUserAgentString(ua0 + (mineApp ? " CuotiMine/1.0 CuotiLocal/1.0" : " CuotiApp/1.0 CuotiLocal/1.0"));

        webView.addJavascriptInterface(new NativeBridge(), "CuotiNative");
        webView.setBackgroundColor(0xFFF3F6FB);

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        if (request == null) return;
                        if (Build.VERSION.SDK_INT < 23) { request.grant(request.getResources()); return; }
                        java.util.List<String> need = new java.util.ArrayList<>();
                        for (String res : request.getResources()) {
                            if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res)
                                    && checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED)
                                need.add(Manifest.permission.CAMERA);
                            if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res)
                                    && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED)
                                need.add(Manifest.permission.RECORD_AUDIO);
                        }
                        if (need.isEmpty()) { request.grant(request.getResources()); return; }
                        if (pendingWebPermission != null) { pendingWebPermission.deny(); }
                        pendingWebPermission = request;
                        requestPermissions(need.toArray(new String[0]), REQ_WEB_MEDIA);
                    }
                });
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                             FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                // 文件选择期间临时允许 content://，选完后延时收回，避免长期暴露 ContentProvider。
                fileAccessGeneration++;
                view.getSettings().setAllowContentAccess(true);
                try {
                    Intent intent = params.createIntent();
                    intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, false);
                    startActivityForResult(intent, REQ_FILE);
                    return true;
                } catch (Exception e) {
                    fileCallback = null;
                    view.getSettings().setAllowContentAccess(false);
                    return false;
                }
            }
        });

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                try {
                    Uri uri = request.getUrl();
                    if (uri == null || !LOCAL_HOST.equals(uri.getHost())) return null;
                    String path = uri.getPath();
                    if (path == null) return null;
                    if (LOCAL_PATH_PREFIX.equals(path)) path = LOCAL_PATH_PREFIX + "index.html";
                    if (!path.startsWith(LOCAL_PATH_PREFIX)) return null;
                    String assetPath = "www/" + path.substring(LOCAL_PATH_PREFIX.length());
                    if (assetPath.contains("..")) return null;
                    String mime = mimeType(assetPath);
                    String encoding = (mime.startsWith("text/") || mime.contains("javascript")
                            || mime.contains("json") || mime.contains("svg")) ? "utf-8" : null;
                    String range = null;
                    Map<String, String> reqHeaders = request.getRequestHeaders();
                    if (reqHeaders != null) {
                        for (Map.Entry<String, String> entry : reqHeaders.entrySet()) {
                            if ("range".equalsIgnoreCase(entry.getKey())) {
                                range = entry.getValue();
                                break;
                            }
                        }
                    }
                    return assetResponse(assetPath, mime, encoding, range);
                } catch (IOException e) {
                    return null;
                }
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                if (!keyChecked) {
                    keyChecked = true;
                    String key = BuildConfig.DS_KEY;
                    if (key != null && key.length() > 10) {
                        String js = "(function(){try{var c=JSON.parse(localStorage.getItem('cuoti.ai')||'{}');"
                                + "if(!c.dsKey){localStorage.setItem('cuoti.ai',JSON.stringify({dsKey:'" + key + "',use:true}));location.reload();}"
                                + "}catch(e){}})()";
                        view.evaluateJavascript(js, null);
                    }
                }
            }
        });

        setContentView(webView);
        webView.loadUrl(START_URL);
    }

    /** 真正让系统切到横屏并进入沉浸全屏（课堂模式） */
    private void applyImmersive(boolean on) {
        classroomImmersive = on;
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(!on);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                if (on) {
                    c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                    c.hide(WindowInsets.Type.systemBars());
                } else {
                    c.show(WindowInsets.Type.systemBars());
                }
            }
        } else {
            View decor = getWindow().getDecorView();
            if (on) {
                decor.setSystemUiVisibility(
                        View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                                | View.SYSTEM_UI_FLAG_FULLSCREEN
                                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
            } else {
                decor.setSystemUiVisibility(View.SYSTEM_UI_FLAG_VISIBLE);
            }
        }
    }

    private void enterClassroom() {
        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
        applyImmersive(true);
    }

    private void exitClassroom() {
        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
        applyImmersive(false);
    }

    private static String mimeType(String path) {
        String p = path.toLowerCase();
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".js")) return "application/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".json") || p.endsWith(".webmanifest")) return "application/json";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
        if (p.endsWith(".webp")) return "image/webp";
        if (p.endsWith(".mp3")) return "audio/mpeg";
        if (p.endsWith(".ogg") || p.endsWith(".opus")) return "audio/ogg";
        if (p.endsWith(".wav")) return "audio/wav";
        if (p.endsWith(".woff2")) return "font/woff2";
        if (p.endsWith(".ttf")) return "font/ttf";
        return "application/octet-stream";
    }

    private WebResourceResponse assetResponse(String assetPath, String mime, String encoding, String rangeHeader)
            throws IOException {
        byte[] data;
        try (InputStream in = getAssets().open(assetPath)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) != -1) out.write(buf, 0, n);
            data = out.toByteArray();
        }
        String lower = mime == null ? "" : mime.toLowerCase(Locale.US);
        boolean media = lower.startsWith("audio/") || lower.startsWith("video/");
        int start = 0, end = data.length - 1, status = 200;
        String reason = "OK";
        if (media && rangeHeader != null && rangeHeader.startsWith("bytes=")) {
            String spec = rangeHeader.substring(6).split(",")[0].trim();
            String[] parts = spec.split("-", 2);
            try {
                if (!parts[0].isEmpty()) {
                    start = Integer.parseInt(parts[0]);
                    if (parts.length > 1 && !parts[1].isEmpty()) end = Integer.parseInt(parts[1]);
                } else if (parts.length > 1 && !parts[1].isEmpty()) {
                    int suffix = Integer.parseInt(parts[1]);
                    start = Math.max(0, data.length - suffix);
                }
                if (start < 0) start = 0;
                if (end < start || end >= data.length) end = data.length - 1;
                if (start > end) start = end;
                status = 206;
                reason = "Partial Content";
            } catch (NumberFormatException e) {
                start = 0;
                end = data.length - 1;
                status = 200;
                reason = "OK";
            }
        }
        int length = data.length == 0 ? 0 : end - start + 1;
        Map<String, String> headers = new HashMap<>();
        headers.put("Accept-Ranges", "bytes");
        headers.put("Content-Length", String.valueOf(length));
        if (status == 206) headers.put("Content-Range", "bytes " + start + "-" + end + "/" + data.length);
        if (media) headers.put("Cache-Control", "public, max-age=3600");
        return new WebResourceResponse(mime, encoding, status, reason, headers,
                new ByteArrayInputStream(data, start, length));
    }

    private class NativeBridge {
        @JavascriptInterface
        public void enterClassroom() {
            runOnUiThread(new Runnable() {
                @Override public void run() { MainActivity.this.enterClassroom(); }
            });
        }

        @JavascriptInterface
        public void exitClassroom() {
            runOnUiThread(new Runnable() {
                @Override public void run() { MainActivity.this.exitClassroom(); }
            });
        }

        @JavascriptInterface
        public void setFullscreen(final boolean on) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (on) setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
                    applyImmersive(on);
                }
            });
        }
        @JavascriptInterface
        public void exitApp() {
            runOnUiThread(new Runnable() {
                @Override public void run() { finishAndRemoveTask(); }
            });
        }

        @JavascriptInterface
        public void openUrl(final String url) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception e) {}
                }
            });
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        if (requestCode == REQ_WEB_MEDIA && pendingWebPermission != null) {
            boolean granted = grantResults.length > 0;
            for (int r : grantResults) if (r != PackageManager.PERMISSION_GRANTED) granted = false;
            PermissionRequest pr = pendingWebPermission;
            pendingWebPermission = null;
            if (granted) pr.grant(pr.getResources()); else pr.deny();
            return;
        }
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQ_FILE) {
            if (fileCallback != null) {
                Uri[] result = null;
                try {
                    result = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
                } catch (Exception e) {
                    result = null;
                }
                fileCallback.onReceiveValue(result);
                fileCallback = null;
                final int generation = fileAccessGeneration;
                webView.postDelayed(new Runnable() {
                    @Override public void run() {
                        if (webView != null && generation == fileAccessGeneration) {
                            webView.getSettings().setAllowContentAccess(false);
                        }
                    }
                }, 30_000);
            }
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    @Override
    public void onBackPressed() {
        if (webView == null) { super.onBackPressed(); return; }
        webView.evaluateJavascript(
                "(function(){try{return !!(window.handleAppBack && window.handleAppBack());}catch(e){return false;}})()",
                new ValueCallback<String>() {
                    @Override
                    public void onReceiveValue(String value) {
                        if ("true".equals(value)) return;
                        if (webView != null && webView.canGoBack()) webView.goBack();
                        else finish();
                    }
                });
    }

    @Override
    protected void onDestroy() {
        if (webView != null) webView.destroy();
        super.onDestroy();
    }
}
