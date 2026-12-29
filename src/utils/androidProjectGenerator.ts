import JSZip from 'jszip';
import type { ApkExportConfig, PatternSettings } from '../types';

export interface ProjectBuildParams {
  apkConfig: ApkExportConfig;
  settings: PatternSettings;
  patternHash: string | null;
  patternSalt: string;
  pinHash: string | null;
  pinSalt: string;
}

export interface GeneratedFile {
  path: string;
  content: string;
  language: string;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, "\\'");
}

function sanitizePackage(pkg: string): string {
  const cleaned = pkg
    .toLowerCase()
    .replace(/[^a-z0-9.]/g, '')
    .split('.')
    .filter(Boolean)
    .map((part) => (/^[0-9]/.test(part) ? `p${part}` : part));
  if (cleaned.length < 2) return 'com.nirapod.patternlock';
  return cleaned.join('.');
}

export function buildAndroid9ProjectFiles(params: ProjectBuildParams): GeneratedFile[] {
  const { apkConfig, settings, patternHash, patternSalt, pinHash, pinSalt } = params;
  const safePkg = sanitizePackage(apkConfig.packageName);
  const pkgPath = safePkg.replace(/\./g, '/');
  const appName = apkConfig.appName.trim() || 'নিরাপদ লক';
  const accentHex = /^#[0-9a-fA-F]{6}$/.test(apkConfig.accentHex) ? apkConfig.accentHex : '#2DD4BF';
  const defaultHash = patternHash ?? '';
  const safePinHash = apkConfig.includeBackupPin && pinHash ? pinHash : '';
  const safePinSalt = apkConfig.includeBackupPin && pinHash ? pinSalt : '';

  const settingsGradle = `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "NirapodPatternLock"
include ':app'
`;

  const rootBuildGradle = `plugins {
    id 'com.android.application' version '7.4.2' apply false
}

task clean(type: Delete) {
    delete rootProject.buildDir
}
`;

  const gradleProperties = `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
android.enableJetifier=false
`;

  const appBuildGradle = `plugins {
    id 'com.android.application'
}

android {
    namespace '${safePkg}'
    compileSdk 33

    defaultConfig {
        applicationId "${safePkg}"
        minSdk ${apkConfig.minSdk}
        targetSdk ${apkConfig.targetSdk}
        versionCode 1
        versionName "1.0.0"
    }

    buildTypes {
        release {
            minifyEnabled false
            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
        }
        debug {
            applicationIdSuffix ".debug"
            debuggable true
        }
    }

    compileOptions {
        sourceCompatibility JavaVersion.VERSION_11
        targetCompatibility JavaVersion.VERSION_11
    }
}

dependencies {
    implementation 'androidx.appcompat:appcompat:1.6.1'
}
`;

  const manifestXml = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.VIBRATE" />

    <application
        android:allowBackup="false"
        android:icon="@mipmap/ic_launcher"
        android:roundIcon="@mipmap/ic_launcher"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/AppTheme">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:screenOrientation="portrait"
            android:windowSoftInputMode="adjustResize">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`;

  const patternLockViewJava = `package ${safePkg};

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.util.AttributeSet;
import android.view.MotionEvent;
import android.view.View;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Custom Canvas PatternLockView tailored for Android 9 (Pie, API 28) and older/newer devices.
 * Includes intermediate collinear node auto-selection, stealth mode, and haptic feedback.
 */
public class PatternLockView extends View {

    public interface OnPatternListener {
        void onPatternStart();
        void onPatternComplete(List<Integer> pattern);
    }

    private int gridSize = ${settings.gridSize};
    private boolean stealthMode = ${settings.stealthMode};
    private boolean vibrateEnabled = ${settings.vibration};
    private boolean errorState = false;
    private boolean successState = false;

    private int accentColor = Color.parseColor("${accentHex}");
    private int errorColor = Color.parseColor("#FB7185");
    private int successColor = Color.parseColor("#34D399");
    private int inactiveDotColor = Color.parseColor("#475569");
    private int bgColor = Color.parseColor("#0F1419");

    private final Paint dotPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint ringPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint linePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path linePath = new Path();

    private final List<Integer> selected = new ArrayList<>();
    private final Set<Integer> selectedSet = new HashSet<>();
    private float[] cx;
    private float[] cy;
    private float touchX = 0f;
    private float touchY = 0f;
    private boolean isDragging = false;
    private float hitRadius = 48f;

    private OnPatternListener listener;
    private Vibrator vibrator;

    public PatternLockView(Context context, AttributeSet attrs) {
        super(context, attrs);
        vibrator = (Vibrator) context.getSystemService(Context.VIBRATOR_SERVICE);
        ringPaint.setStyle(Paint.Style.STROKE);
        linePaint.setStyle(Paint.Style.STROKE);
        linePaint.setStrokeCap(Paint.Cap.ROUND);
        linePaint.setStrokeJoin(Paint.Join.ROUND);
        reallocateGrid();
    }

    public void setGridSize(int size) {
        this.gridSize = Math.max(3, Math.min(5, size));
        reallocateGrid();
        clearPattern();
        computeCenters(getWidth(), getHeight());
        invalidate();
    }

    public void setStealthMode(boolean stealth) {
        this.stealthMode = stealth;
        invalidate();
    }

    public void setVibrateEnabled(boolean enabled) {
        this.vibrateEnabled = enabled;
    }

    public void setOnPatternListener(OnPatternListener listener) {
        this.listener = listener;
    }

    public void setErrorState() {
        this.errorState = true;
        this.successState = false;
        vibrateMs(140);
        invalidate();
    }

    public void setSuccessState() {
        this.successState = true;
        this.errorState = false;
        vibrateMs(45);
        invalidate();
    }

    public void clearPattern() {
        selected.clear();
        selectedSet.clear();
        errorState = false;
        successState = false;
        isDragging = false;
        invalidate();
    }

    private void reallocateGrid() {
        int count = gridSize * gridSize;
        cx = new float[count];
        cy = new float[count];
    }

    private void computeCenters(int w, int h) {
        if (w <= 0 || h <= 0) return;
        float size = Math.min(w, h);
        float pad = size * 0.14f;
        float usable = size - pad * 2f;
        float step = usable / (gridSize - 1);
        float offsetX = (w - usable) / 2f;
        float offsetY = (h - usable) / 2f;
        hitRadius = Math.min(step * 0.38f, size * 0.11f);

        for (int r = 0; r < gridSize; r++) {
            for (int c = 0; c < gridSize; c++) {
                int idx = r * gridSize + c;
                cx[idx] = offsetX + c * step;
                cy[idx] = offsetY + r * step;
            }
        }
    }

    @Override
    protected void onSizeChanged(int w, int h, int oldw, int oldh) {
        super.onSizeChanged(w, h, oldw, oldh);
        computeCenters(w, h);
    }

    @Override
    protected void onMeasure(int widthMeasureSpec, int heightMeasureSpec) {
        int w = MeasureSpec.getSize(widthMeasureSpec);
        setMeasuredDimension(w, w);
    }

    private int activeColor() {
        if (errorState) return errorColor;
        if (successState) return successColor;
        return accentColor;
    }

    @Override
    protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        float minDim = Math.min(getWidth(), getHeight());
        float lineW = Math.max(8f, minDim * 0.018f);
        float outerR = Math.max(22f, minDim * (gridSize == 3 ? 0.075f : gridSize == 4 ? 0.06f : 0.048f));
        float innerR = Math.max(8f, outerR * 0.34f);

        boolean showTrail = !stealthMode || errorState || successState;

        if (showTrail && !selected.isEmpty()) {
            linePaint.setStrokeWidth(lineW);
            linePaint.setColor(activeColor());
            linePaint.setAlpha(errorState ? 225 : 200);
            linePath.reset();
            int first = selected.get(0);
            linePath.moveTo(cx[first], cy[first]);
            for (int i = 1; i < selected.size(); i++) {
                int idx = selected.get(i);
                linePath.lineTo(cx[idx], cy[idx]);
            }
            if (isDragging) {
                linePath.lineTo(touchX, touchY);
            }
            canvas.drawPath(linePath, linePaint);
        }

        int total = gridSize * gridSize;
        for (int i = 0; i < total; i++) {
            boolean isActive = selectedSet.contains(i) && showTrail;
            if (isActive) {
                dotPaint.setColor(bgColor);
                canvas.drawCircle(cx[i], cy[i], outerR, dotPaint);

                ringPaint.setColor(activeColor());
                ringPaint.setStrokeWidth(Math.max(4f, minDim * 0.009f));
                canvas.drawCircle(cx[i], cy[i], outerR, ringPaint);

                dotPaint.setColor(activeColor());
                canvas.drawCircle(cx[i], cy[i], innerR, dotPaint);
            } else {
                dotPaint.setColor(inactiveDotColor);
                canvas.drawCircle(cx[i], cy[i], innerR * 0.92f, dotPaint);
            }
        }
    }

    @Override
    public boolean onTouchEvent(MotionEvent event) {
        if (!isEnabled()) return false;
        touchX = event.getX();
        touchY = event.getY();

        switch (event.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
                selected.clear();
                selectedSet.clear();
                errorState = false;
                successState = false;
                isDragging = true;
                int startNode = hitTest(touchX, touchY);
                if (startNode != -1) {
                    addNode(startNode);
                    if (listener != null) listener.onPatternStart();
                }
                invalidate();
                return true;

            case MotionEvent.ACTION_MOVE:
                if (!isDragging) return false;
                int hit = hitTest(touchX, touchY);
                if (hit != -1 && !selectedSet.contains(hit)) {
                    if (selected.isEmpty() && listener != null) {
                        listener.onPatternStart();
                    }
                    addNodeWithIntermediates(hit);
                }
                invalidate();
                return true;

            case MotionEvent.ACTION_UP:
            case MotionEvent.ACTION_CANCEL:
                isDragging = false;
                if (!selected.isEmpty() && listener != null) {
                    listener.onPatternComplete(new ArrayList<>(selected));
                }
                invalidate();
                return true;
        }
        return super.onTouchEvent(event);
    }

    private int hitTest(float x, float y) {
        int total = gridSize * gridSize;
        for (int i = 0; i < total; i++) {
            float dx = x - cx[i];
            float dy = y - cy[i];
            if ((dx * dx + dy * dy) <= (hitRadius * hitRadius)) {
                return i;
            }
        }
        return -1;
    }

    private void addNodeWithIntermediates(int target) {
        if (!selected.isEmpty()) {
            int last = selected.get(selected.size() - 1);
            int r1 = last / gridSize, c1 = last % gridSize;
            int r2 = target / gridSize, c2 = target % gridSize;
            int dr = r2 - r1, dc = c2 - c1;
            int steps = gcd(dr, dc);
            for (int i = 1; i < steps; i++) {
                int mid = (r1 + (dr / steps) * i) * gridSize + (c1 + (dc / steps) * i);
                if (!selectedSet.contains(mid)) {
                    addNode(mid);
                }
            }
        }
        addNode(target);
    }

    private void addNode(int idx) {
        selected.add(idx);
        selectedSet.add(idx);
        vibrateMs(22);
    }

    private int gcd(int a, int b) {
        a = Math.abs(a);
        b = Math.abs(b);
        while (b != 0) {
            int t = b;
            b = a % b;
            a = t;
        }
        return a;
    }

    private void vibrateMs(long ms) {
        if (!vibrateEnabled || vibrator == null || !vibrator.hasVibrator()) return;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                vibrator.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE));
            } else {
                vibrator.vibrate(ms);
            }
        } catch (Exception ignored) {
        }
    }
}
`;

  const mainActivityJava = `package ${safePkg};

import android.app.AlertDialog;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Bundle;
import android.os.CountDownTimer;
import android.os.Handler;
import android.os.Looper;
import android.text.InputType;
import android.view.View;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import androidx.appcompat.app.AppCompatActivity;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.List;

/**
 * MainActivity with SHA-256 salted pattern verification, optional backup PIN,
 * stealth mode, lockout cooldown, and in-app pattern reset/change flow.
 */
public class MainActivity extends AppCompatActivity {

    private static final String PREFS = "nirapod_lock_prefs";
    private static final String KEY_HASH = "pattern_hash";
    private static final String KEY_SALT = "pattern_salt";
    private static final String KEY_PIN_HASH = "pin_hash";
    private static final String KEY_PIN_SALT = "pin_salt";

    // Pre-configured from web builder
    private static final String DEFAULT_PATTERN_HASH = "${defaultHash}";
    private static final String DEFAULT_PATTERN_SALT = "${patternSalt}";
    private static final String DEFAULT_PIN_HASH = "${safePinHash}";
    private static final String DEFAULT_PIN_SALT = "${safePinSalt}";
    private static final int MAX_ATTEMPTS = ${settings.maxAttempts};
    private static final long LOCKOUT_MS = ${settings.lockoutSeconds * 1000}L;

    private enum Mode { VERIFY, SET_FIRST, SET_CONFIRM }

    private Mode mode = Mode.VERIFY;
    private String pendingPattern = null;
    private int failedAttempts = 0;
    private CountDownTimer lockoutTimer;
    private final Handler handler = new Handler(Looper.getMainLooper());

    private SharedPreferences prefs;
    private PatternLockView patternView;
    private TextView statusText;
    private TextView subText;
    private LinearLayout lockContainer;
    private LinearLayout unlockedContainer;
    private Button pinButton;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        prefs = getSharedPreferences(PREFS, MODE_PRIVATE);
        if (!prefs.contains(KEY_HASH) && !DEFAULT_PATTERN_HASH.isEmpty()) {
            prefs.edit()
                    .putString(KEY_HASH, DEFAULT_PATTERN_HASH)
                    .putString(KEY_SALT, DEFAULT_PATTERN_SALT)
                    .apply();
        }
        if (!prefs.contains(KEY_PIN_HASH) && !DEFAULT_PIN_HASH.isEmpty()) {
            prefs.edit()
                    .putString(KEY_PIN_HASH, DEFAULT_PIN_HASH)
                    .putString(KEY_PIN_SALT, DEFAULT_PIN_SALT)
                    .apply();
        }

        patternView = findViewById(R.id.pattern_view);
        statusText = findViewById(R.id.status_text);
        subText = findViewById(R.id.sub_text);
        lockContainer = findViewById(R.id.lock_container);
        unlockedContainer = findViewById(R.id.unlocked_container);
        pinButton = findViewById(R.id.btn_use_pin);

        Button btnLockNow = findViewById(R.id.btn_lock_now);
        Button btnChangePattern = findViewById(R.id.btn_change_pattern);

        pinButton.setVisibility(prefs.contains(KEY_PIN_HASH) ? View.VISIBLE : View.GONE);
        pinButton.setOnClickListener(v -> showPinDialog());
        btnLockNow.setOnClickListener(v -> lockScreen());
        btnChangePattern.setOnClickListener(v -> startChangePattern());

        patternView.setOnPatternListener(new PatternLockView.OnPatternListener() {
            @Override
            public void onPatternStart() {
                subText.setText("");
            }

            @Override
            public void onPatternComplete(List<Integer> pattern) {
                handlePattern(pattern);
            }
        });

        if (!prefs.contains(KEY_HASH)) {
            mode = Mode.SET_FIRST;
            statusText.setText(getString(R.string.draw_new_pattern));
            subText.setText(getString(R.string.min_four_dots));
        } else {
            lockScreen();
        }
    }

    private void lockScreen() {
        mode = Mode.VERIFY;
        pendingPattern = null;
        lockContainer.setVisibility(View.VISIBLE);
        unlockedContainer.setVisibility(View.GONE);
        patternView.clearPattern();
        statusText.setTextColor(Color.parseColor("#F1F5F9"));
        statusText.setText(getString(R.string.draw_pattern_unlock));
        subText.setText(getString(R.string.android_9_ready));
    }

    private void startChangePattern() {
        mode = Mode.SET_FIRST;
        pendingPattern = null;
        lockContainer.setVisibility(View.VISIBLE);
        unlockedContainer.setVisibility(View.GONE);
        patternView.clearPattern();
        statusText.setTextColor(Color.parseColor("#F1F5F9"));
        statusText.setText(getString(R.string.draw_new_pattern));
        subText.setText(getString(R.string.min_four_dots));
    }

    private void handlePattern(List<Integer> pattern) {
        String encoded = encodePattern(pattern);

        if (mode == Mode.SET_FIRST) {
            if (pattern.size() < 4) {
                patternView.setErrorState();
                statusText.setTextColor(Color.parseColor("#FB7185"));
                statusText.setText(getString(R.string.min_four_dots));
                clearAfter(750);
                return;
            }
            pendingPattern = encoded;
            mode = Mode.SET_CONFIRM;
            patternView.setSuccessState();
            statusText.setTextColor(Color.parseColor("${accentHex}"));
            statusText.setText(getString(R.string.confirm_pattern));
            clearAfter(500);
            return;
        }

        if (mode == Mode.SET_CONFIRM) {
            if (!encoded.equals(pendingPattern)) {
                patternView.setErrorState();
                statusText.setTextColor(Color.parseColor("#FB7185"));
                statusText.setText(getString(R.string.pattern_mismatch));
                pendingPattern = null;
                mode = Mode.SET_FIRST;
                clearAfter(850);
                return;
            }
            String salt = randomSaltHex();
            prefs.edit()
                    .putString(KEY_SALT, salt)
                    .putString(KEY_HASH, sha256(salt + ":" + encoded))
                    .apply();
            patternView.setSuccessState();
            Toast.makeText(this, getString(R.string.pattern_saved), Toast.LENGTH_SHORT).show();
            handler.postDelayed(this::openUnlockedScreen, 350);
            return;
        }

        // VERIFY mode
        String savedSalt = prefs.getString(KEY_SALT, "");
        String savedHash = prefs.getString(KEY_HASH, "");
        String attemptHash = sha256(savedSalt + ":" + encoded);

        if (!savedHash.isEmpty() && savedHash.equals(attemptHash)) {
            failedAttempts = 0;
            patternView.setSuccessState();
            statusText.setTextColor(Color.parseColor("#34D399"));
            statusText.setText(getString(R.string.unlocked_success));
            handler.postDelayed(this::openUnlockedScreen, 260);
        } else {
            failedAttempts++;
            patternView.setErrorState();
            statusText.setTextColor(Color.parseColor("#FB7185"));
            statusText.setText(getString(R.string.wrong_pattern));
            int remaining = Math.max(0, MAX_ATTEMPTS - failedAttempts);
            if (remaining == 0) {
                startLockout();
            } else {
                subText.setText("বাকি চেষ্টা: " + remaining);
                clearAfter(750);
            }
        }
    }

    private void openUnlockedScreen() {
        lockContainer.setVisibility(View.GONE);
        unlockedContainer.setVisibility(View.VISIBLE);
    }

    private void startLockout() {
        patternView.setEnabled(false);
        if (lockoutTimer != null) lockoutTimer.cancel();
        lockoutTimer = new CountDownTimer(LOCKOUT_MS, 1000) {
            @Override
            public void onTick(long ms) {
                subText.setText("অপেক্ষা করুন: " + ((ms / 1000) + 1) + " সেকেন্ড");
            }

            @Override
            public void onFinish() {
                failedAttempts = 0;
                patternView.setEnabled(true);
                patternView.clearPattern();
                statusText.setTextColor(Color.parseColor("#F1F5F9"));
                statusText.setText(getString(R.string.draw_pattern_unlock));
                subText.setText("");
            }
        }.start();
    }

    private void showPinDialog() {
        EditText input = new EditText(this);
        input.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_VARIATION_PASSWORD);
        input.setHint("৪ সংখ্যার পিন");
        new AlertDialog.Builder(this)
                .setTitle(getString(R.string.backup_pin_title))
                .setView(input)
                .setPositiveButton("খুলুন", (d, w) -> {
                    String entered = input.getText().toString().trim();
                    String pinSalt = prefs.getString(KEY_PIN_SALT, "");
                    String pinHash = prefs.getString(KEY_PIN_HASH, "");
                    if (!pinHash.isEmpty() && pinHash.equals(sha256(pinSalt + ":" + entered))) {
                        failedAttempts = 0;
                        if (lockoutTimer != null) lockoutTimer.cancel();
                        patternView.setEnabled(true);
                        openUnlockedScreen();
                    } else {
                        Toast.makeText(this, "ভুল পিন", Toast.LENGTH_SHORT).show();
                    }
                })
                .setNegativeButton("বাতিল", null)
                .show();
    }

    private void clearAfter(long ms) {
        handler.postDelayed(() -> patternView.clearPattern(), ms);
    }

    private String encodePattern(List<Integer> pattern) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < pattern.size(); i++) {
            if (i > 0) sb.append('-');
            sb.append(pattern.get(i));
        }
        return sb.toString();
    }

    private String randomSaltHex() {
        byte[] bytes = new byte[12];
        new SecureRandom().nextBytes(bytes);
        StringBuilder sb = new StringBuilder();
        for (byte b : bytes) sb.append(String.format("%02x", b));
        return sb.toString();
    }

    private String sha256(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] hash = md.digest(input.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : hash) sb.append(String.format("%02x", b));
            return sb.toString();
        } catch (Exception e) {
            return "";
        }
    }

    @Override
    protected void onDestroy() {
        if (lockoutTimer != null) lockoutTimer.cancel();
        handler.removeCallbacksAndMessages(null);
        super.onDestroy();
    }
}
`;

  const activityMainXml = `<?xml version="1.0" encoding="utf-8"?>
<FrameLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@color/canvas_bg"
    android:padding="24dp">

    <LinearLayout
        android:id="@+id/lock_container"
        android:layout_width="match_parent"
        android:layout_height="match_parent"
        android:gravity="center_horizontal"
        android:orientation="vertical">

        <TextClock
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginTop="36dp"
            android:format12Hour="h:mm"
            android:format24Hour="HH:mm"
            android:textColor="@color/text_primary"
            android:textSize="54sp"
            android:fontFamily="sans-serif-light" />

        <TextView
            android:id="@+id/status_text"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginTop="24dp"
            android:text="@string/draw_pattern_unlock"
            android:textColor="@color/text_primary"
            android:textSize="20sp"
            android:textStyle="bold" />

        <TextView
            android:id="@+id/sub_text"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginTop="6dp"
            android:text="@string/android_9_ready"
            android:textColor="@color/text_muted"
            android:textSize="14sp" />

        <${safePkg}.PatternLockView
            android:id="@+id/pattern_view"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="28dp" />

        <Button
            android:id="@+id/btn_use_pin"
            android:layout_width="wrap_content"
            android:layout_height="48dp"
            android:layout_marginTop="16dp"
            android:backgroundTint="@color/surface_bg"
            android:text="@string/backup_pin_btn"
            android:textColor="@color/accent"
            android:visibility="gone" />
    </LinearLayout>

    <LinearLayout
        android:id="@+id/unlocked_container"
        android:layout_width="match_parent"
        android:layout_height="match_parent"
        android:gravity="center"
        android:orientation="vertical"
        android:visibility="gone">

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="@string/unlocked_success"
            android:textColor="@color/accent"
            android:textSize="26sp"
            android:textStyle="bold" />

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginTop="8dp"
            android:gravity="center"
            android:text="@string/unlocked_desc"
            android:textColor="@color/text_muted"
            android:textSize="15sp" />

        <Button
            android:id="@+id/btn_lock_now"
            android:layout_width="match_parent"
            android:layout_height="52dp"
            android:layout_marginTop="32dp"
            android:backgroundTint="@color/accent"
            android:text="@string/lock_now"
            android:textColor="#0F1419" />

        <Button
            android:id="@+id/btn_change_pattern"
            android:layout_width="match_parent"
            android:layout_height="52dp"
            android:layout_marginTop="12dp"
            android:backgroundTint="@color/surface_bg"
            android:text="@string/change_pattern"
            android:textColor="@color/text_primary" />
    </LinearLayout>
</FrameLayout>
`;

  const stringsXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">${escapeXml(appName)}</string>
    <string name="draw_pattern_unlock">খোলার জন্য প্যাটার্ন আঁকুন</string>
    <string name="draw_new_pattern">নতুন প্যাটার্ন আঁকুন</string>
    <string name="confirm_pattern">নিশ্চিত করতে আবার একই প্যাটার্ন আঁকুন</string>
    <string name="min_four_dots">অন্তত ৪টি বিন্দু যুক্ত করুন</string>
    <string name="pattern_mismatch">প্যাটার্ন মেলেনি, আবার চেষ্টা করুন</string>
    <string name="pattern_saved">প্যাটার্ন সফলভাবে সংরক্ষিত হয়েছে</string>
    <string name="wrong_pattern">ভুল প্যাটার্ন! আবার চেষ্টা করুন</string>
    <string name="unlocked_success">সফলভাবে আনলক হয়েছে</string>
    <string name="unlocked_desc">আপনার Android 9 প্যাটার্ন লক অ্যাপ সঠিকভাবে কাজ করছে।</string>
    <string name="android_9_ready">Android 9 (Pie) উপযোগী</string>
    <string name="backup_pin_btn">ব্যাকআপ পিন ব্যবহার করুন</string>
    <string name="backup_pin_title">ব্যাকআপ পিন দিন</string>
    <string name="lock_now">এখনই লক করুন</string>
    <string name="change_pattern">প্যাটার্ন পরিবর্তন করুন</string>
</resources>
`;

  const colorsXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="canvas_bg">#0F1419</color>
    <color name="surface_bg">#1B2430</color>
    <color name="accent">${accentHex}</color>
    <color name="text_primary">#F1F5F9</color>
    <color name="text_muted">#94A3B8</color>
</resources>
`;

  const stylesXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="AppTheme" parent="Theme.AppCompat.NoActionBar">
        <item name="android:windowBackground">@color/canvas_bg</item>
        <item name="android:statusBarColor">@color/canvas_bg</item>
        <item name="android:navigationBarColor">@color/canvas_bg</item>
    </style>
</resources>
`;

  const icLauncherBg = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path android:fillColor="#0F1419" android:pathData="M0,0h108v108h-108z" />
</vector>
`;

  const icLauncherFg = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:pathData="M34,34 L54,34 L54,54 L54,74 L74,74"
        android:strokeWidth="4"
        android:strokeColor="${accentHex}"
        android:strokeLineCap="round"
        android:strokeLineJoin="round" />
    <path android:fillColor="#475569" android:pathData="M74,34m-3.2,0a3.2,3.2 0,1 1,6.4 0a3.2,3.2 0,1 1,-6.4 0" />
    <path android:fillColor="#475569" android:pathData="M34,54m-3.2,0a3.2,3.2 0,1 1,6.4 0a3.2,3.2 0,1 1,-6.4 0" />
    <path android:fillColor="#475569" android:pathData="M74,54m-3.2,0a3.2,3.2 0,1 1,6.4 0a3.2,3.2 0,1 1,-6.4 0" />
    <path android:fillColor="#475569" android:pathData="M34,74m-3.2,0a3.2,3.2 0,1 1,6.4 0a3.2,3.2 0,1 1,-6.4 0" />
    <path android:fillColor="${accentHex}" android:pathData="M34,34m-4.8,0a4.8,4.8 0,1 1,9.6 0a4.8,4.8 0,1 1,-9.6 0" />
    <path android:fillColor="${accentHex}" android:pathData="M54,34m-4.2,0a4.2,4.2 0,1 1,8.4 0a4.2,4.2 0,1 1,-8.4 0" />
    <path android:fillColor="${accentHex}" android:pathData="M54,54m-4.2,0a4.2,4.2 0,1 1,8.4 0a4.2,4.2 0,1 1,-8.4 0" />
    <path android:fillColor="${accentHex}" android:pathData="M54,74m-4.2,0a4.2,4.2 0,1 1,8.4 0a4.2,4.2 0,1 1,-8.4 0" />
    <path android:fillColor="${accentHex}" android:pathData="M74,74m-4.8,0a4.8,4.8 0,1 1,9.6 0a4.8,4.8 0,1 1,-9.6 0" />
</vector>
`;

  const icLauncherAnydpi = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
`;

  const githubWorkflow = `name: Build Android 9 APK

on:
  push:
    branches: [ main, master ]
  workflow_dispatch:

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout code
        uses: actions/checkout@v4

      - name: Set up JDK 11
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: '11'

      - name: Setup Android SDK
        uses: android-actions/setup-android@v3

      - name: Setup Gradle 7.6
        uses: gradle/actions/setup-gradle@v3
        with:
          gradle-version: '7.6.1'

      - name: Build Debug APK
        run: gradle assembleDebug --no-daemon

      - name: Upload APK Artifact
        uses: actions/upload-artifact@v4
        with:
          name: ${safePkg.split('.').pop() || 'nirapod-lock'}-android9-apk
          path: app/build/outputs/apk/debug/*.apk
`;

  const readmeBangla = `# ${appName} — Android 9 (Pie) APK প্রজেক্ট

এই প্রজেক্টটি আপনার সেট করা প্যাটার্ন ও সেটিংসসহ সম্পূর্ণ প্রস্তুত **Android 9 (API ${apkConfig.targetSdk})** সোর্স কোড।

## কনফিগারেশন সারাংশ
- প্যাকেজ নাম: \`${safePkg}\`
- গ্রিড সাইজ: \`${settings.gridSize}x${settings.gridSize}\`
- minimum SDK: \`API ${apkConfig.minSdk}\` (Android 5.0+)
- target SDK: \`API ${apkConfig.targetSdk}\` (Android 9 Pie উপযোগী)
- স্টিলথ মোড: \`${settings.stealthMode ? 'চালু' : 'বন্ধ'}\`
- ভাইব্রেশন: \`${settings.vibration ? 'চালু' : 'বন্ধ'}\`
- সর্বোচ্চ ভুল চেষ্টা: \`${settings.maxAttempts}\` বার

## পদ্ধতি ১: কম্পিউটার ছাড়াই মোবাইল থেকে APK তৈরি (GitHub Actions)
1. GitHub-এ একটি নতুন repository তৈরি করুন।
2. এই ZIP-এর সব ফাইল (অবশ্যই \`.github/workflows/build-apk.yml\` সহ) upload করুন।
3. **Actions** ট্যাবে গিয়ে **Build Android 9 APK** → **Run workflow** চাপুন।
4. ২–৩ মিনিট পর Artifacts থেকে \`app-debug.apk\` ডাউনলোড করে আপনার Android 9 ফোনে ইনস্টল করুন।

## পদ্ধতি ২: Android Studio দিয়ে APK তৈরি
1. Android Studio চালু করে **Open** চাপুন এবং এই ফোল্ডারটি সিলেক্ট করুন।
2. Gradle sync শেষ হলে মেনু থেকে **Build → Build Bundle(s) / APK(s) → Build APK(s)** ক্লিক করুন।
3. তৈরি হওয়া \`app-debug.apk\` ফাইলটি ফোনে নিয়ে ইনস্টল করুন।
`;

  return [
    { path: 'settings.gradle', content: settingsGradle, language: 'gradle' },
    { path: 'build.gradle', content: rootBuildGradle, language: 'gradle' },
    { path: 'gradle.properties', content: gradleProperties, language: 'properties' },
    { path: 'app/build.gradle', content: appBuildGradle, language: 'gradle' },
    { path: 'app/proguard-rules.pro', content: '# ProGuard rules\n', language: 'text' },
    { path: 'app/src/main/AndroidManifest.xml', content: manifestXml, language: 'xml' },
    { path: `app/src/main/java/${pkgPath}/PatternLockView.java`, content: patternLockViewJava, language: 'java' },
    { path: `app/src/main/java/${pkgPath}/MainActivity.java`, content: mainActivityJava, language: 'java' },
    { path: 'app/src/main/res/layout/activity_main.xml', content: activityMainXml, language: 'xml' },
    { path: 'app/src/main/res/values/strings.xml', content: stringsXml, language: 'xml' },
    { path: 'app/src/main/res/values/colors.xml', content: colorsXml, language: 'xml' },
    { path: 'app/src/main/res/values/styles.xml', content: stylesXml, language: 'xml' },
    { path: 'app/src/main/res/drawable/ic_launcher_background.xml', content: icLauncherBg, language: 'xml' },
    { path: 'app/src/main/res/drawable/ic_launcher_foreground.xml', content: icLauncherFg, language: 'xml' },
    { path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml', content: icLauncherAnydpi, language: 'xml' },
    { path: '.github/workflows/build-apk.yml', content: githubWorkflow, language: 'yaml' },
    { path: 'README-BANGLA.md', content: readmeBangla, language: 'markdown' },
  ];
}

export async function downloadAndroid9ProjectZip(params: ProjectBuildParams): Promise<string> {
  const files = buildAndroid9ProjectFiles(params);
  const zip = new JSZip();
  for (const file of files) {
    zip.file(file.path, file.content);
  }
  const blob = await zip.generateAsync({ type: 'blob' });
  const filename = `${(params.apkConfig.packageName.split('.').pop() || 'nirapod-lock').replace(/[^a-z0-9-]/gi, '')}-android9-apk-project.zip`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}
