package com.kosta.krug;

import android.app.Activity;
import android.app.DownloadManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInstaller;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.view.Gravity;
import android.view.View;
import android.view.animation.AlphaAnimation;
import android.view.animation.Animation;
import android.view.animation.ScaleAnimation;
import java.io.File;
import java.io.InputStream;
import java.io.OutputStream;

public class MainActivity extends Activity {
    static final String BASE = "https://krug.kosat.dpdns.org";
    static final String APK_NAME = "KRUG.apk";
    WebView web;
    ImageView splash;
    View splashView;
    long downloadId = -1;
    Uri apkUri;
    BroadcastReceiver downloadDone;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        int bg = Color.parseColor("#0c0b16");
        getWindow().setStatusBarColor(bg);
        getWindow().setNavigationBarColor(bg);
        web = new WebView(this);
        web.setBackgroundColor(bg);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(bg);
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        splash = new ImageView(this);
        splash.setImageResource(R.mipmap.ic_launcher_fg);
        splash.setBackgroundColor(bg);
        splash.setScaleType(ImageView.ScaleType.CENTER_INSIDE);
        int size = Math.round(193 * getResources().getDisplayMetrics().density);
        FrameLayout splashBox = new FrameLayout(this);
        splashBox.setBackgroundColor(bg);
        splashBox.addView(splash, new FrameLayout.LayoutParams(size, size, Gravity.CENTER));
        root.addView(splashBox, new FrameLayout.LayoutParams(-1, -1));
        splashView = splashBox;
        ScaleAnimation pulse = new ScaleAnimation(1f, 1.05f, 1f, 1.05f, Animation.RELATIVE_TO_SELF, 0.5f, Animation.RELATIVE_TO_SELF, 0.5f);
        pulse.setDuration(700);
        pulse.setStartOffset(500);
        pulse.setRepeatMode(Animation.REVERSE);
        pulse.setRepeatCount(Animation.INFINITE);
        splash.startAnimation(pulse);
        setContentView(root);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setUserAgentString(s.getUserAgentString() + " KrugAndroid/1");
        web.addJavascriptInterface(new Bridge(), "KrugAndroid");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageCommitVisible(WebView v, String url) {
                hideSplash();
            }

            @Override
            public void onPageFinished(WebView v, String url) {
                hideSplash();
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (u.toString().startsWith(BASE)) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { }
                return true;
            }
        });
        if (state != null) web.restoreState(state);
        else web.loadUrl(startUrl(getIntent()));
    }

    void hideSplash() {
        if (splashView == null) return;
        final View box = splashView;
        splashView = null;
        splash.clearAnimation();
        AlphaAnimation fade = new AlphaAnimation(1f, 0f);
        fade.setDuration(160);
        fade.setAnimationListener(new Animation.AnimationListener() {
            public void onAnimationStart(Animation a) { }
            public void onAnimationRepeat(Animation a) { }
            public void onAnimationEnd(Animation a) {
                box.setVisibility(View.GONE);
                ((FrameLayout) box.getParent()).removeView(box);
            }
        });
        box.startAnimation(fade);
    }

    String startUrl(Intent i) {
        Uri data = i == null ? null : i.getData();
        return data != null && data.getHost() != null && data.getHost().equalsIgnoreCase("krug.kosat.dpdns.org") ? BASE + (data.getPath() == null ? "/" : data.getPath()) : BASE + "/";
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        if ("KRUG_INSTALL".equals(i.getAction())) {
            int status = i.getIntExtra(PackageInstaller.EXTRA_STATUS, -999);
            if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                Intent confirm = (Intent) i.getParcelableExtra(Intent.EXTRA_INTENT);
                if (confirm != null) {
                    confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    try { startActivity(confirm); } catch (Exception e) { }
                }
            } else if (status != PackageInstaller.STATUS_SUCCESS) {
                Toast.makeText(this, "Instalacija nije uspela", Toast.LENGTH_LONG).show();
            }
            return;
        }
        if (i.getData() != null) web.loadUrl(startUrl(i));
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        web.saveState(state);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else finish();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (apkUri != null && getPackageManager().canRequestPackageInstalls()) install();
    }

    @Override
    protected void onDestroy() {
        if (downloadDone != null) try { unregisterReceiver(downloadDone); } catch (Exception e) { }
        super.onDestroy();
    }

    void startUpdate(String url) {
        if (downloadId != -1) return;
        final DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
        File old = new File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), APK_NAME);
        if (old.exists()) old.delete();
        DownloadManager.Request r = new DownloadManager.Request(Uri.parse(url.startsWith("/") ? BASE + url : url));
        r.setTitle("KRUG");
        r.setDescription("Nova verzija");
        r.setMimeType("application/vnd.android.package-archive");
        r.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE);
        r.setDestinationInExternalFilesDir(this, Environment.DIRECTORY_DOWNLOADS, APK_NAME);
        downloadDone = new BroadcastReceiver() {
            @Override
            public void onReceive(Context c, Intent i) {
                if (i.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -2) != downloadId) return;
                apkUri = dm.getUriForDownloadedFile(downloadId);
                downloadId = -1;
                if (apkUri == null) {
                    Toast.makeText(MainActivity.this, "Skidanje nije uspelo", Toast.LENGTH_LONG).show();
                    return;
                }
                if (getPackageManager().canRequestPackageInstalls()) install();
                else {
                    Toast.makeText(MainActivity.this, "Dozvoli instaliranje za KRUG, pa se vrati", Toast.LENGTH_LONG).show();
                    startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName())));
                }
            }
        };
        IntentFilter f = new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE);
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(downloadDone, f, Context.RECEIVER_EXPORTED);
        else registerReceiver(downloadDone, f);
        downloadId = dm.enqueue(r);
        Toast.makeText(this, "Skidam novu verziju…", Toast.LENGTH_SHORT).show();
    }

    void install() {
        final Uri u = apkUri;
        apkUri = null;
        Toast.makeText(this, "Instaliram novu verziju…", Toast.LENGTH_SHORT).show();
        new Thread(() -> {
            try {
                PackageInstaller pi = getPackageManager().getPackageInstaller();
                PackageInstaller.SessionParams sp = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
                int id = pi.createSession(sp);
                PackageInstaller.Session session = pi.openSession(id);
                try (InputStream in = getContentResolver().openInputStream(u); OutputStream out = session.openWrite("krug", 0, -1)) {
                    byte[] buf = new byte[65536];
                    int n;
                    while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                    session.fsync(out);
                }
                Intent back = new Intent(this, MainActivity.class).setAction("KRUG_INSTALL");
                int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
                session.commit(PendingIntent.getActivity(this, 7, back, flags).getIntentSender());
                session.close();
            } catch (Exception e) {
                runOnUiThread(() -> Toast.makeText(this, "Instalacija nije uspela", Toast.LENGTH_LONG).show());
            }
        }).start();
    }

    class Bridge {
        @JavascriptInterface
        public int versionCode() {
            try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionCode; } catch (Exception e) { return 0; }
        }

        @JavascriptInterface
        public void update(String url) {
            runOnUiThread(() -> startUpdate(url));
        }
    }
}
