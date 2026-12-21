package com.kosta.krug;

import android.app.Activity;
import android.app.DownloadManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageInstaller;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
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
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import java.io.File;
import java.io.InputStream;
import java.io.OutputStream;

public class MainActivity extends Activity {
    static final String BASE = "https://krug.kosat.dpdns.org";
    static final String APK_NAME = "KRUG.apk";
    static final float RING = 0.498f;
    WebView web;
    ImageView splash;
    View splashView;
    View sysSplash;
    volatile String geom = "";
    long downloadId = -1;
    Uri apkUri;
    BroadcastReceiver downloadDone;
    String insetsJs = "";
    int imeBottom = -1;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        int bg = Color.parseColor("#0c0b16");
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= 30 ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }
        if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);
        web = new WebView(this);
        web.setBackgroundColor(bg);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(bg);
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        if (Build.VERSION.SDK_INT >= 31) {
            getSplashScreen().setOnExitAnimationListener(new android.window.SplashScreen.OnExitAnimationListener() {
                @Override
                public void onSplashScreenExit(final android.window.SplashScreenView v) {
                    sysSplash = v;
                    v.post(new Runnable() {
                        public void run() {
                            View icon = v.getIconView();
                            if (icon != null) geom = geomOf(icon);
                        }
                    });
                    v.postDelayed(hideSplashTask, 6000);
                }
            });
        } else {
            final float dens = getResources().getDisplayMetrics().density;
            splash = new ImageView(this);
            splash.setImageResource(R.mipmap.ic_launcher_fg);
            splash.setScaleType(ImageView.ScaleType.FIT_CENTER);
            int size = Math.round(144 / RING * dens);
            final FrameLayout box = new FrameLayout(this);
            box.setBackgroundColor(bg);
            box.addView(splash, new FrameLayout.LayoutParams(size, size, Gravity.CENTER));
            root.addView(box, new FrameLayout.LayoutParams(-1, -1));
            splashView = box;
            box.post(new Runnable() {
                public void run() {
                    int[] at = new int[2];
                    splash.getLocationOnScreen(at);
                    float screenMid = getResources().getDisplayMetrics().heightPixels / 2f;
                    splash.setTranslationY(screenMid - (at[1] + splash.getHeight() / 2f));
                    splash.post(new Runnable() {
                        public void run() {
                            geom = geomOf(splash);
                        }
                    });
                }
            });
            box.postDelayed(hideSplashTask, 6000);
        }
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 30) root.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            public WindowInsets onApplyWindowInsets(View v, WindowInsets w) {
                return onInsets(v, w);
            }
        });
        immersive();
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setUserAgentString(s.getUserAgentString() + " KrugAndroid/1");
        web.addJavascriptInterface(new Bridge(), "KrugAndroid");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView v, String url) {
                pushInsets();
                v.postDelayed(hideSplashTask, 1500);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (u.toString().startsWith(BASE)) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { }
                return true;
            }
        });
        if (state == null || web.restoreState(state) == null) web.loadUrl(startUrl(getIntent()));
    }

    void immersive() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c == null) return;
            c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            c.hide(WindowInsets.Type.systemBars());
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
        }
    }

    WindowInsets onInsets(View v, WindowInsets w) {
        android.graphics.Insets safe = w.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
        int ime = w.isVisible(WindowInsets.Type.ime()) ? w.getInsets(WindowInsets.Type.ime()).bottom : 0;
        float d = getResources().getDisplayMetrics().density;
        if (ime != imeBottom) {
            imeBottom = ime;
            FrameLayout.LayoutParams lp = (FrameLayout.LayoutParams) web.getLayoutParams();
            lp.bottomMargin = ime;
            web.setLayoutParams(lp);
        }
        insetsJs = String.format(java.util.Locale.US,
            "(function(s){s.setProperty('--nat-top','%.1fpx');s.setProperty('--nat-right','%.1fpx');s.setProperty('--nat-bottom','%.1fpx');s.setProperty('--nat-left','%.1fpx')})(document.documentElement.style)",
            safe.top / d, safe.right / d, ime > 0 ? 0f : safe.bottom / d, safe.left / d);
        pushInsets();
        return WindowInsets.CONSUMED;
    }

    void pushInsets() {
        if (!insetsJs.isEmpty()) web.evaluateJavascript(insetsJs, null);
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) immersive();
    }

    String geomOf(View icon) {
        float dens = getResources().getDisplayMetrics().density;
        int[] a = new int[2];
        int[] w = new int[2];
        icon.getLocationOnScreen(a);
        web.getLocationOnScreen(w);
        float cx = (a[0] + icon.getWidth() / 2f - w[0]) / dens;
        float cy = (a[1] + icon.getHeight() / 2f - w[1]) / dens;
        float d = icon.getWidth() * RING / dens;
        return String.format(java.util.Locale.US, "{\"x\":%.1f,\"y\":%.1f,\"d\":%.1f}", cx, cy, d);
    }

    final Runnable hideSplashTask = new Runnable() {
        public void run() {
            hideSplash();
        }
    };

    void toast(final String text) {
        runOnUiThread(new Runnable() {
            public void run() {
                Toast.makeText(MainActivity.this, text, Toast.LENGTH_LONG).show();
            }
        });
    }

    void hideSplash() {
        final View sys = sysSplash;
        sysSplash = null;
        if (sys != null) {
            sys.animate().alpha(0f).setDuration(180).withEndAction(new Runnable() {
                public void run() {
                    if (Build.VERSION.SDK_INT >= 31) ((android.window.SplashScreenView) sys).remove();
                }
            }).start();
        }
        final View box = splashView;
        splashView = null;
        if (box != null) {
            box.animate().alpha(0f).setDuration(180).withEndAction(new Runnable() {
                public void run() {
                    if (box.getParent() != null) ((FrameLayout) box.getParent()).removeView(box);
                }
            }).start();
        }
    }

    String startUrl(Intent i) {
        Uri data = i == null ? null : i.getData();
        return data != null && data.getHost() != null && data.getHost().equalsIgnoreCase(Uri.parse(BASE).getHost()) ? BASE + (data.getPath() == null ? "/" : data.getPath()) : BASE + "/";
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
        immersive();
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
        new Thread(new Runnable() {
            public void run() {
                installFrom(u);
            }
        }).start();
    }

    void installFrom(Uri u) {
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
            toast("Instalacija nije uspela");
        }
    }

    void setMode(boolean land) {
        setRequestedOrientation(land ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE : ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
        immersive();
    }

    class Bridge {
        @JavascriptInterface
        public int versionCode() {
            try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionCode; } catch (Exception e) { return 0; }
        }

        @JavascriptInterface
        public String versionName() {
            try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (Exception e) { return ""; }
        }

        @JavascriptInterface
        public void orientation(final String mode) {
            runOnUiThread(new Runnable() {
                public void run() {
                    setMode("landscape".equals(mode));
                }
            });
        }

        @JavascriptInterface
        public String splashGeom() {
            return geom;
        }

        @JavascriptInterface
        public void splashShown() {
            runOnUiThread(hideSplashTask);
        }

        @JavascriptInterface
        public void vibrate(String pattern) {
            try {
                String[] parts = pattern.split(",");
                long[] t = new long[parts.length + 1];
                for (int i = 0; i < parts.length; i++) t[i + 1] = Math.max(0, Long.parseLong(parts[i].trim()));
                Vibrator v;
                if (Build.VERSION.SDK_INT >= 31) v = ((VibratorManager) getSystemService(Context.VIBRATOR_MANAGER_SERVICE)).getDefaultVibrator();
                else v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                if (v == null || !v.hasVibrator()) return;
                v.vibrate(VibrationEffect.createWaveform(t, -1));
            } catch (Exception e) {
            }
        }

        @JavascriptInterface
        public void update(final String url) {
            runOnUiThread(new Runnable() {
                public void run() {
                    startUpdate(url);
                }
            });
        }
    }
}
