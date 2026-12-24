package com.cuoti.suyuan;

import android.app.DownloadManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.os.Environment;
import android.os.SystemClock;
import android.system.Os;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.ThreadFactory;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicLong;

/**
 * 云端内容更新（APK 外壳不变）与 APK 新版本下载。
 *
 * 内容更新先下载到版本目录，校验 SHA-256 后写 state.json；当前 WebView 继续用启动时的
 * 版本，下一次启动或 JS 调用 activateLatestContent() 后才切换，避免运行中混用两版 JS。
 */
public class UpdateManager {
    private static final String TAG = "CuotiUpdate";
    public static final String MANIFEST_URL = "https://ota--cuoti-suyuan.netlify.app/ota/manifest.json";
    private static final String PREF = "cuoti_ota";
    private static final int CONTENT_THREADS = 5;
    private static final int CONNECT_TIMEOUT_MS = 10000;
    private static final int READ_TIMEOUT_MS = 30000;

    public interface Listener {
        void onEvent(JSONObject event);
    }

    private final Context context;
    private final SharedPreferences prefs;
    private final Listener listener;
    private final int appVersionCode;
    private final String appVersionName;
    private final boolean mineApp;
    private final int builtinContentCode;
    private final String builtinContentVersion;
    private final File otaDir;
    private final File versionsDir;
    private final File stateFile;
    private final ExecutorService control;
    private final AtomicBoolean checking = new AtomicBoolean(false);
    private final AtomicBoolean downloadHandling = new AtomicBoolean(false);
    private volatile int activeContentCode;
    private volatile File activeRoot;
    private volatile JSONObject lastAppUpdate;

    public UpdateManager(Context context, Listener listener, int appVersionCode, String appVersionName,
                         boolean mineApp, int builtinContentCode, String builtinContentVersion) {
        this.context = context;
        this.listener = listener;
        this.appVersionCode = appVersionCode;
        this.appVersionName = appVersionName;
        this.mineApp = mineApp;
        this.builtinContentCode = builtinContentCode;
        this.builtinContentVersion = builtinContentVersion;
        this.prefs = context.getSharedPreferences(PREF, Context.MODE_PRIVATE);
        this.otaDir = new File(context.getFilesDir(), "ota");
        this.versionsDir = new File(otaDir, "versions");
        this.stateFile = new File(otaDir, "state.json");
        this.control = Executors.newSingleThreadExecutor(new ThreadFactory() {
            @Override public Thread newThread(Runnable r) {
                Thread t = new Thread(r, "cuoti-ota-control");
                t.setDaemon(true);
                return t;
            }
        });
        this.activeContentCode = builtinContentCode;
        this.activeRoot = null;
        JSONObject st = validState();
        if (st != null && st.optInt("versionCode", 0) >= builtinContentCode) {
            int code = st.optInt("versionCode", 0);
            File dir = versionDir(code);
            if (code > builtinContentCode && dir.isDirectory()) {
                this.activeContentCode = code;
                this.activeRoot = dir;
            } else if (code == builtinContentCode && dir.isDirectory()) {
                this.activeContentCode = code;
                this.activeRoot = dir;
            }
        }
        cleanupOldVersions(activeContentCode, pendingVersionCode());
    }

    public File getActiveRoot() { return activeRoot; }

    public int getActiveContentCode() { return activeContentCode; }

    /** 切换到这个进程启动后已经下载完成的最新内容，并返回是否切换了版本。 */
    public boolean activateLatestContent() {
        JSONObject st = validState();
        if (st == null) return false;
        int code = st.optInt("versionCode", 0);
        if (code <= activeContentCode || code < builtinContentCode) return false;
        File dir = versionDir(code);
        if (!dir.isDirectory()) return false;
        activeContentCode = code;
        activeRoot = dir;
        return true;
    }

    public String getStateJson() {
        try {
            JSONObject o = new JSONObject();
            o.put("appVersionCode", appVersionCode);
            o.put("appVersionName", appVersionName);
            o.put("activeContentVersionCode", activeContentCode);
            o.put("activeContentVersion", versionLabel(activeContentCode));
            o.put("activeContentNotes", notesFor(activeContentCode));
            o.put("activeContentFromOta", activeRoot != null);
            int pending = pendingVersionCode();
            o.put("pendingContentVersionCode", pending);
            o.put("pendingContentVersion", pending > 0 ? versionLabel(pending) : "");
            o.put("pendingContentNotes", pending > 0 ? notesFor(pending) : new JSONArray());
            o.put("checking", checking.get());
            return o.toString();
        } catch (JSONException e) {
            return "{}";
        }
    }

    public void check(final boolean manual) {
        if (!checking.compareAndSet(false, true)) return;
        emit(jsonObject("type", "check-start", "manual", manual));
        control.execute(new Runnable() {
            @Override public void run() {
                JSONObject result = null;
                try {
                    JSONObject manifest = fetchManifest();
                    result = buildCheckResult(manifest, manual);
                } catch (Exception e) {
                    Log.w(TAG, "update check failed", e);
                    try {
                        result = new JSONObject();
                        result.put("type", "check-result");
                        result.put("manual", manual);
                        result.put("error", "网络不可用或更新服务暂不可用");
                        result.put("upToDate", false);
                        result.put("content", currentContentJson(false, 0, 0));
                    } catch (JSONException ignored) {}
                } finally {
                    checking.set(false);
                }
                if (result != null) emit(result);
            }
        });
    }

    private JSONObject buildCheckResult(JSONObject manifest, boolean manual) throws Exception {
        int remoteContent = manifest.optInt("contentVersionCode", 0);
        int minApp = manifest.optInt("minAppVersionCode", 0);
        JSONObject appUpdate = buildAppUpdate(manifest, minApp);
        lastAppUpdate = appUpdate;

        boolean downloadedNow = false;
        int fileCount = 0;
        long bytes = 0;
        if (remoteContent > 0 && remoteContent > activeContentCode && appVersionCode >= minApp) {
            int pending = pendingVersionCode();
            if (pending >= remoteContent && versionDir(pending).isDirectory()) {
                // 已经下载过（例如上次下载后用户选择稍后重启），不要重复下载。
            } else {
                try {
                    ContentResult cr = downloadContent(manifest, remoteContent);
                    downloadedNow = true;
                    fileCount = cr.fileCount;
                    bytes = cr.bytes;
                } catch (Exception e) {
                    Log.w(TAG, "content update failed", e);
                    // 内容更新失败不影响使用，仍把 App 更新信息交给界面。
                    if (appUpdate == null) {
                        // 没有 App 更新时把错误交给 JS，手动检查可以看到原因。
                        JSONObject result = new JSONObject();
                        result.put("type", "check-result");
                        result.put("manual", manual);
                        result.put("error", "内容更新失败，继续使用当前版本");
                        result.put("upToDate", false);
                        result.put("content", currentContentJson(false, 0, 0));
                        return result;
                    }
                }
            }
        }

        JSONObject result = new JSONObject();
        result.put("type", "check-result");
        result.put("manual", manual);
        result.put("upToDate", appUpdate == null && !downloadedNow && pendingVersionCode() <= activeContentCode);
        if (appUpdate != null) result.put("appUpdate", appUpdate);
        result.put("content", currentContentJson(downloadedNow, fileCount, bytes));
        return result;
    }

    private JSONObject buildAppUpdate(JSONObject manifest, int minApp) throws JSONException {
        JSONObject apps = manifest.optJSONObject("apps");
        if (apps == null) return null;
        JSONObject a = apps.optJSONObject(mineApp ? "mine" : "free");
        if (a == null) return null;
        int versionCode = a.optInt("versionCode", 0);
        boolean required = appVersionCode < minApp;
        if (versionCode <= appVersionCode && !required) return null;
        JSONArray rawUrls = a.optJSONArray("urls");
        JSONArray urls = new JSONArray();
        if (rawUrls != null) {
            for (int i = 0; i < rawUrls.length(); i++) {
                String u = rawUrls.optString(i, "");
                if (u.startsWith("https://")) urls.put(u);
            }
        }
        if (urls.length() == 0) return null;
        JSONObject out = new JSONObject();
        out.put("versionCode", versionCode);
        out.put("versionName", a.optString("versionName", String.valueOf(versionCode)));
        out.put("notes", notesOf(a));
        out.put("size", a.optLong("size", 0));
        out.put("sha256", a.optString("sha256", ""));
        out.put("urls", urls);
        out.put("required", required);
        return out;
    }

    private JSONObject currentContentJson(boolean downloadedNow, int fileCount, long bytes) throws JSONException {
        JSONObject c = new JSONObject();
        c.put("activeVersionCode", activeContentCode);
        c.put("activeVersion", versionLabel(activeContentCode));
        c.put("activeNotes", notesFor(activeContentCode));
        c.put("activeFromOta", activeRoot != null);
        int pending = pendingVersionCode();
        c.put("pendingVersionCode", pending);
        c.put("pendingVersion", pending > 0 ? versionLabel(pending) : "");
        c.put("pendingNotes", pending > 0 ? notesFor(pending) : new JSONArray());
        c.put("downloadedNow", downloadedNow);
        c.put("fileCount", fileCount);
        c.put("bytes", bytes);
        return c;
    }

    private JSONObject fetchManifest() throws IOException, JSONException {
        String url = MANIFEST_URL + "?t=" + System.currentTimeMillis();
        Exception last = null;
        for (int attempt = 0; attempt < 2; attempt++) {
            HttpURLConnection c = null;
            try {
                c = (HttpURLConnection) new URL(url).openConnection();
                c.setConnectTimeout(CONNECT_TIMEOUT_MS);
                c.setReadTimeout(15000);
                c.setInstanceFollowRedirects(true);
                c.setRequestProperty("Accept", "application/json");
                c.setRequestProperty("Cache-Control", "no-cache");
                c.setRequestProperty("Accept-Encoding", "identity");
                c.setRequestProperty("User-Agent", "CuotiApp/" + appVersionName);
                int code = c.getResponseCode();
                if (code != 200) {
                    IOException e = new IOException("manifest http " + code);
                    if (code == 429 || code >= 500) last = e; else throw e;
                    if (attempt == 0) { SystemClock.sleep(350); continue; }
                    throw e;
                }
                String body = readText(c.getInputStream(), 2 * 1024 * 1024);
                JSONObject m = new JSONObject(body);
                if (m.optInt("schema", 0) != 1) throw new IOException("bad manifest schema");
                if (m.optInt("contentVersionCode", 0) <= 0) throw new IOException("bad content version");
                return m;
            } catch (IOException e) {
                last = e;
                if (attempt == 0) { SystemClock.sleep(350); c = null; continue; }
                throw e;
            } finally {
                if (c != null) c.disconnect();
            }
        }
        throw (last instanceof IOException) ? (IOException) last : new IOException("manifest unavailable");
    }

    private ContentResult downloadContent(JSONObject manifest, int remoteCode) throws Exception {
        JSONArray files = manifest.optJSONArray("files");
        if (files == null) throw new IOException("manifest files missing");
        JSONObject oldState = validState();
        File baselineRoot = null;
        if (oldState != null) {
            int oldCode = oldState.optInt("versionCode", 0);
            File oldDir = versionDir(oldCode);
            if (oldCode >= builtinContentCode && oldDir.isDirectory()) baselineRoot = oldDir;
        }

        File stage = new File(otaDir, "stage-" + remoteCode);
        deleteRecursive(stage);
        ensureDir(stage);
        final List<DownloadTask> tasks = new ArrayList<>();
        final AtomicLong totalBytes = new AtomicLong(0);
        int declared = 0;
        for (int i = 0; i < files.length(); i++) {
            JSONObject f = files.optJSONObject(i);
            if (f == null) continue;
            String rel = safeRelPath(f.optString("path", ""));
            if (!mineApp && rel.startsWith("audio/")) {
                // 免费版朗读走远程 TTS，不需要把离线音频下载到本机。
                declared++;
                continue;
            }
            String sha = f.optString("sha256", "").toLowerCase(Locale.US);
            if (!isSha256(sha)) throw new IOException("bad file hash: " + rel);
            long size = f.optLong("size", -1);
            if (size < 0) throw new IOException("bad file size: " + rel);
            String url = f.optString("url", "");
            if (!url.startsWith("https://")) throw new IOException("bad file url: " + rel);
            File out = new File(stage, rel);
            ensureInside(stage, out);

            File base = baselineRoot == null ? null : new File(baselineRoot, rel);
            if (base != null && base.isFile() && sha.equalsIgnoreCase(sha256(base))) {
                copyFile(base, out);
                declared++;
                continue;
            }
            String builtin = assetSha(rel);
            if (builtin != null && sha.equalsIgnoreCase(builtin)) {
                // 与 APK 内置文件相同：不保存覆盖文件，让请求回退到 assets。
                declared++;
                continue;
            }
            tasks.add(new DownloadTask(rel, url, sha, size, out));
            totalBytes.addAndGet(size);
            declared++;
        }

        if (!tasks.isEmpty()) {
            ExecutorService pool = Executors.newFixedThreadPool(Math.min(CONTENT_THREADS, tasks.size()),
                    new ThreadFactory() {
                        @Override public Thread newThread(Runnable r) {
                            Thread t = new Thread(r, "cuoti-ota-download");
                            t.setDaemon(true);
                            return t;
                        }
                    });
            List<Future<Void>> futures = new ArrayList<>();
            for (final DownloadTask t : tasks) {
                futures.add(pool.submit(new Callable<Void>() {
                    @Override public Void call() throws Exception {
                        downloadOne(t);
                        return null;
                    }
                }));
            }
            pool.shutdown();
            Exception first = null;
            for (Future<Void> f : futures) {
                try { f.get(); }
                catch (Exception e) { if (first == null) first = e; }
            }
            if (!pool.awaitTermination(60, TimeUnit.SECONDS)) pool.shutdownNow();
            if (first != null) {
                deleteRecursive(stage);
                if (first instanceof Exception) throw (Exception) first;
                throw new IOException("content download failed");
            }
        }

        File dest = versionDir(remoteCode);
        deleteRecursive(dest);
        ensureDir(dest.getParentFile());
        if (!stage.renameTo(dest)) {
            deleteRecursive(stage);
            throw new IOException("cannot activate content dir");
        }

        JSONObject state = new JSONObject();
        state.put("versionCode", remoteCode);
        state.put("version", manifest.optString("contentVersion", String.valueOf(remoteCode)));
        state.put("notes", notesOf(manifest));
        state.put("installedAt", System.currentTimeMillis());
        state.put("fileCount", declared);
        state.put("bytes", totalBytes.get());
        writeState(state);
        cleanupOldVersions(activeContentCode, remoteCode);
        return new ContentResult(declared, totalBytes.get());
    }

    private void downloadOne(DownloadTask t) throws Exception {
        Exception last = null;
        for (int attempt = 0; attempt < 2; attempt++) {
            HttpURLConnection c = null;
            File tmp = new File(t.out.getParentFile(), t.out.getName() + ".part");
            try {
                ensureDir(t.out.getParentFile());
                c = (HttpURLConnection) new URL(t.url).openConnection();
                c.setConnectTimeout(CONNECT_TIMEOUT_MS);
                c.setReadTimeout(READ_TIMEOUT_MS);
                c.setInstanceFollowRedirects(true);
                c.setRequestProperty("Accept-Encoding", "identity");
                c.setRequestProperty("Cache-Control", "no-cache");
                c.setRequestProperty("User-Agent", "CuotiApp/" + appVersionName);
                int code = c.getResponseCode();
                if (code != 200) {
                    Exception e = new IOException("file http " + code + " " + t.rel);
                    if (code == 429 || code >= 500) last = e; else throw e;
                    if (attempt == 0) { SystemClock.sleep(250); continue; }
                    throw e;
                }
                MessageDigest md = MessageDigest.getInstance("SHA-256");
                long written = 0;
                try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(tmp)) {
                    byte[] buf = new byte[32768];
                    int n;
                    while ((n = in.read(buf)) != -1) {
                        out.write(buf, 0, n);
                        md.update(buf, 0, n);
                        written += n;
                        if (written > t.size + 1024 * 1024) throw new IOException("file too large " + t.rel);
                    }
                }
                if (written != t.size) throw new IOException("size mismatch " + t.rel);
                if (!hex(md.digest()).equalsIgnoreCase(t.sha)) throw new IOException("sha mismatch " + t.rel);
                if (t.out.exists()) t.out.delete();
                if (!tmp.renameTo(t.out)) throw new IOException("rename failed " + t.rel);
                return;
            } catch (Exception e) {
                last = e;
                if (tmp.exists()) tmp.delete();
                if (attempt == 0) { SystemClock.sleep(300); continue; }
            } finally {
                if (c != null) c.disconnect();
            }
        }
        if (last instanceof Exception) throw (Exception) last;
        throw new IOException("download failed " + t.rel);
    }

    /** 请求下载 APK。JS 只会在当前会话刚检查到新版本后调用。 */
    public void downloadAppUpdate() {
        final JSONObject app = lastAppUpdate;
        if (app == null) {
            emit(jsonObject("type", "download-error", "message", "请先检查更新"));
            return;
        }
        control.execute(new Runnable() {
            @Override public void run() {
                try {
                    long oldId = prefs.getLong("dm_id", -1);
                    if (oldId > 0) {
                        try { dm().remove(oldId); } catch (Exception ignored) {}
                    }
                    JSONArray urls = app.optJSONArray("urls");
                    if (urls == null || urls.length() == 0) throw new IOException("no apk url");
                    String name = app.optString("versionName", "new");
                    String safeName = ("timai-" + name + ".apk").replaceAll("[^A-Za-z0-9._-]", "_");
                    File dir = context.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                    if (dir == null) throw new IOException("no download dir");
                    ensureDir(dir);
                    File out = new File(dir, safeName);
                    if (out.exists()) out.delete();
                    prefs.edit()
                            .putString("dm_urls", urls.toString())
                            .putInt("dm_index", 0)
                            .putString("dm_sha", app.optString("sha256", ""))
                            .putString("dm_path", out.getAbsolutePath())
                            .putString("dm_version", name)
                            .putLong("dm_size", app.optLong("size", 0))
                            .remove("apk_ready_id")
                            .remove("apk_ready_name")
                            .apply();
                    startApkDownload(0);
                } catch (Exception e) {
                    Log.w(TAG, "start apk download failed", e);
                    emit(jsonObject("type", "download-error", "message", "无法开始下载，请检查网络后重试"));
                }
            }
        });
    }

    private void startApkDownload(int index) {
        try {
            JSONArray urls = new JSONArray(prefs.getString("dm_urls", "[]"));
            if (index < 0 || index >= urls.length()) throw new IOException("no more mirrors");
            String url = urls.optString(index, "");
            if (!url.startsWith("https://")) throw new IOException("bad mirror");
            String versionName = prefs.getString("dm_version", "new");
            String path = prefs.getString("dm_path", "");
            if (path.isEmpty()) throw new IOException("no destination");
            File out = new File(path);
            if (out.exists()) out.delete();
            String fileName = out.getName();
            DownloadManager.Request req = new DownloadManager.Request(Uri.parse(url));
            req.setTitle("题脉 " + versionName);
            req.setDescription("正在下载新版本");
            req.setMimeType("application/vnd.android.package-archive");
            req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            req.setDestinationInExternalFilesDir(context, Environment.DIRECTORY_DOWNLOADS, fileName);
            req.setAllowedOverMetered(true);
            req.setAllowedOverRoaming(false);
            long id = dm().enqueue(req);
            prefs.edit().putLong("dm_id", id).putInt("dm_index", index).apply();
            emit(jsonObject("type", "download-start", "versionName", versionName, "mirror", index));
        } catch (Exception e) {
            Log.w(TAG, "apk download enqueue failed", e);
            emit(jsonObject("type", "download-error", "message", "无法开始下载，请检查网络后重试"));
        }
    }

    /** Activity 收到 DownloadManager 完成广播后调用。 */
    public void onDownloadComplete(final long id) {
        control.execute(new Runnable() {
            @Override public void run() {
                handleDownload(id);
            }
        });
    }

    /** 回到前台时补核对：系统可能在 Activity 不在时已完成或失败。 */
    public void onResume() {
        long ready = prefs.getLong("apk_ready_id", -1);
        if (ready > 0) {
            emit(jsonObject("type", "install-apk", "downloadId", ready));
            return;
        }
        long id = prefs.getLong("dm_id", -1);
        if (id > 0) onDownloadComplete(id);
    }

    public void markInstallLaunched() {
        prefs.edit().remove("apk_ready_id").remove("apk_ready_name").remove("dm_id").apply();
    }

    public Uri getDownloadedApkUri(long id) {
        try { return dm().getUriForDownloadedFile(id); } catch (Exception e) { return null; }
    }

    private void handleDownload(long id) {
        long expect = prefs.getLong("dm_id", -1);
        if (expect <= 0 || id != expect) return;
        if (!downloadHandling.compareAndSet(false, true)) return;
        try {
            DownloadManager.Query q = new DownloadManager.Query().setFilterById(id);
            Cursor cursor = null;
            int status = -1;
            try {
                cursor = dm().query(q);
                if (cursor != null && cursor.moveToFirst()) {
                    status = cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
                }
            } finally {
                if (cursor != null) cursor.close();
            }
            if (status == DownloadManager.STATUS_RUNNING || status == DownloadManager.STATUS_PENDING
                    || status == DownloadManager.STATUS_PAUSED) {
                return;
            }
            if (status != DownloadManager.STATUS_SUCCESSFUL) {
                fallbackMirror();
                return;
            }
            String path = prefs.getString("dm_path", "");
            String expectSha = prefs.getString("dm_sha", "");
            File file = path.isEmpty() ? null : new File(path);
            if (file == null || !file.isFile()) {
                fallbackMirror();
                return;
            }
            if (!expectSha.isEmpty()) {
                String actual = sha256(file);
                if (!expectSha.equalsIgnoreCase(actual)) {
                    Log.w(TAG, "apk sha mismatch");
                    if (file.exists()) file.delete();
                    fallbackMirror();
                    return;
                }
            }
            String version = prefs.getString("dm_version", "new");
            prefs.edit()
                    .putLong("apk_ready_id", id)
                    .putString("apk_ready_name", version)
                    .apply();
            emit(jsonObject("type", "download-complete", "versionName", version, "downloadId", id));
            emit(jsonObject("type", "install-apk", "downloadId", id));
        } catch (Exception e) {
            Log.w(TAG, "download completion failed", e);
            emit(jsonObject("type", "download-error", "message", "安装包校验失败，请稍后重试"));
        } finally {
            downloadHandling.set(false);
        }
    }

    private void fallbackMirror() {
        try {
            JSONArray urls = new JSONArray(prefs.getString("dm_urls", "[]"));
            int next = prefs.getInt("dm_index", 0) + 1;
            if (next < urls.length()) {
                startApkDownload(next);
            } else {
                prefs.edit().remove("dm_id").apply();
                emit(jsonObject("type", "download-error", "message", "下载失败，请检查网络后重试"));
            }
        } catch (Exception e) {
            prefs.edit().remove("dm_id").apply();
            emit(jsonObject("type", "download-error", "message", "下载失败，请检查网络后重试"));
        }
    }

    private DownloadManager dm() {
        return (DownloadManager) context.getSystemService(Context.DOWNLOAD_SERVICE);
    }

    private File versionDir(int code) {
        return new File(versionsDir, "v" + code);
    }

    private int pendingVersionCode() {
        JSONObject st = validState();
        if (st == null) return 0;
        int code = st.optInt("versionCode", 0);
        return code > activeContentCode ? code : 0;
    }

    private JSONObject validState() {
        if (!stateFile.isFile()) return null;
        try {
            JSONObject st = new JSONObject(readText(new FileInputStream(stateFile), 64 * 1024));
            int code = st.optInt("versionCode", 0);
            if (code <= 0) return null;
            if (code < builtinContentCode) return st;
            if (!versionDir(code).isDirectory()) return null;
            return st;
        } catch (Exception e) {
            return null;
        }
    }

    private String versionLabel(int code) {
        if (code == builtinContentCode) return builtinContentVersion;
        JSONObject st = validState();
        if (st != null && st.optInt("versionCode", 0) == code) {
            String v = st.optString("version", "");
            if (!v.isEmpty()) return v;
        }
        return String.valueOf(code);
    }

    private JSONArray notesFor(int code) {
        JSONObject st = validState();
        if (st != null && st.optInt("versionCode", 0) == code) return notesOf(st);
        return new JSONArray();
    }

    private void writeState(JSONObject state) throws IOException {
        ensureDir(otaDir);
        File tmp = new File(otaDir, "state.json.tmp");
        byte[] bytes = state.toString().getBytes(StandardCharsets.UTF_8);
        try (FileOutputStream out = new FileOutputStream(tmp)) {
            out.write(bytes);
            out.flush();
            try { out.getFD().sync(); } catch (Exception ignored) {}
        }
        try {
            // POSIX rename 覆盖原子完成，避免旧 state 先被删掉时进程意外退出导致回退。
            Os.rename(tmp.getAbsolutePath(), stateFile.getAbsolutePath());
            return;
        } catch (Exception ignored) {
            if (tmp.exists() && stateFile.exists()) stateFile.delete();
        }
        if (!tmp.renameTo(stateFile)) {
            try (FileOutputStream out = new FileOutputStream(stateFile)) {
                out.write(bytes);
                out.flush();
            }
            tmp.delete();
        }
    }

    private void cleanupOldVersions(int keepA, int keepB) {
        File[] dirs = versionsDir.listFiles();
        if (dirs == null) return;
        for (File d : dirs) {
            String n = d.getName();
            if (!n.startsWith("v")) continue;
            int code;
            try { code = Integer.parseInt(n.substring(1)); } catch (Exception e) { continue; }
            if (code != keepA && code != keepB) deleteRecursive(d);
        }
        File[] staleStages = otaDir.listFiles();
        if (staleStages != null) {
            for (File f : staleStages) {
                if (f.getName().startsWith("stage-") && !f.getName().equals("stage-" + Math.max(keepA, keepB))) {
                    deleteRecursive(f);
                }
            }
        }
    }

    private String assetSha(String rel) {
        try (InputStream in = context.getAssets().open("www/" + rel)) {
            return sha256(in);
        } catch (FileNotFoundException e) {
            return null;
        } catch (Exception e) {
            Log.w(TAG, "asset hash failed " + rel, e);
            return null;
        }
    }

    private void emit(JSONObject event) {
        if (listener != null) {
            try { listener.onEvent(event); } catch (Exception e) { Log.w(TAG, "listener failed", e); }
        }
    }

    private static JSONObject jsonObject(Object... kv) {
        JSONObject o = new JSONObject();
        try {
            for (int i = 0; i + 1 < kv.length; i += 2) o.put(String.valueOf(kv[i]), kv[i + 1]);
        } catch (Exception ignored) {}
        return o;
    }

    private static JSONArray notesOf(JSONObject o) {
        JSONArray arr = o.optJSONArray("notes");
        if (arr != null) return arr;
        JSONArray out = new JSONArray();
        String s = o.optString("notes", "");
        if (!s.isEmpty()) out.put(s);
        return out;
    }

    private static String readText(InputStream in, int limit) throws IOException {
        try (InputStream is = in; ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[8192];
            int n, total = 0;
            while ((n = is.read(buf)) != -1) {
                out.write(buf, 0, n);
                total += n;
                if (total > limit) throw new IOException("response too large");
            }
            return out.toString("UTF-8");
        }
    }

    private static String safeRelPath(String path) throws IOException {
        String p = path == null ? "" : path.replace('\\', '/');
        while (p.startsWith("/")) p = p.substring(1);
        if (p.isEmpty() || p.contains("..") || p.indexOf(':') >= 0) throw new IOException("unsafe path");
        return p;
    }

    private static void ensureInside(File root, File file) throws IOException {
        String r = root.getCanonicalPath() + File.separator;
        if (!file.getCanonicalPath().startsWith(r)) throw new IOException("path escapes root");
    }

    private static boolean isSha256(String s) {
        if (s == null || s.length() != 64) return false;
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (!((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f'))) return false;
        }
        return true;
    }

    private static String sha256(File f) throws IOException {
        try (InputStream in = new FileInputStream(f)) { return sha256(in); }
    }

    private static String sha256(InputStream in) throws IOException {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] buf = new byte[32768];
            int n;
            while ((n = in.read(buf)) != -1) md.update(buf, 0, n);
            return hex(md.digest());
        } catch (NoSuchAlgorithmException e) {
            throw new IOException("sha256 unavailable", e);
        }
    }

    private static String hex(byte[] bytes) {
        StringBuilder sb = new StringBuilder(bytes.length * 2);
        for (byte b : bytes) sb.append(String.format(Locale.US, "%02x", b & 0xff));
        return sb.toString();
    }

    private static void ensureDir(File dir) throws IOException {
        if (dir != null && dir.isDirectory()) return;
        if (dir != null && !dir.mkdirs() && !dir.isDirectory()) throw new IOException("mkdir failed: " + dir);
    }

    private static void copyFile(File from, File to) throws IOException {
        ensureDir(to.getParentFile());
        byte[] buf = new byte[32768];
        try (InputStream in = new FileInputStream(from); OutputStream out = new FileOutputStream(to)) {
            int n;
            while ((n = in.read(buf)) != -1) out.write(buf, 0, n);
        }
    }

    private static void deleteRecursive(File f) {
        if (f == null || !f.exists()) return;
        if (f.isDirectory()) {
            File[] children = f.listFiles();
            if (children != null) for (File c : children) deleteRecursive(c);
        }
        //noinspection ResultOfMethodCallIgnored
        f.delete();
    }

    private static class DownloadTask {
        final String rel, url, sha;
        final long size;
        final File out;
        DownloadTask(String rel, String url, String sha, long size, File out) {
            this.rel = rel; this.url = url; this.sha = sha; this.size = size; this.out = out;
        }
    }

    private static class ContentResult {
        final int fileCount;
        final long bytes;
        ContentResult(int fileCount, long bytes) { this.fileCount = fileCount; this.bytes = bytes; }
    }
}
