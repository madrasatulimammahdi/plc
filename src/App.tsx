import React, { useCallback, useEffect, useState } from 'react';
import {
  Grid3x3,
  KeyRound,
  Lock,
  LockOpen,
  Package,
  Settings,
  ShieldAlert,
  WifiOff,
} from 'lucide-react';
import { ApkExportPanel } from './components/ApkExportPanel';
import { PatternPad, type PadVisualState } from './components/PatternPad';
import { PatternSetupPanel } from './components/PatternSetupPanel';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SettingsPanel } from './components/SettingsPanel';
import { VaultPanel } from './components/VaultPanel';
import { useOnlineStatus } from './hooks/usePWAInstall';
import type {
  ApkExportConfig,
  AttemptRecord,
  PatternSettings,
  StoredLockState,
  TabKey,
  VaultNote,
} from './types';
import {
  generateSalt,
  hashSecret,
  playFeedbackSound,
  serializePattern,
  toBengaliNum,
  triggerHaptic,
} from './utils/patternMath';

const STORAGE_KEY = 'nirapod_lock_state_v1';

const DEFAULT_SETTINGS: PatternSettings = {
  gridSize: 3,
  stealthMode: false,
  vibration: true,
  sound: true,
  maxAttempts: 5,
  lockoutSeconds: 30,
  autoLockDelay: 60,
  theme: 'dark',
};

const DEFAULT_APK_CONFIG: ApkExportConfig = {
  appName: 'নিরাপদ লক',
  packageName: 'com.nirapod.patternlock',
  accentHex: '#2DD4BF',
  targetSdk: 28,
  minSdk: 21,
  includeBackupPin: true,
};

function createInitialState(): StoredLockState {
  return {
    patternHash: null,
    patternSalt: generateSalt(),
    patternLength: 0,
    patternPreview: [],
    pinHash: null,
    pinSalt: generateSalt(),
    hasPin: false,
    settings: DEFAULT_SETTINGS,
    attempts: [],
    notes: [],
    failedStreak: 0,
    lockoutUntil: null,
    apkConfig: DEFAULT_APK_CONFIG,
  };
}

function loadState(): StoredLockState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<StoredLockState>;
    const base = createInitialState();
    return {
      ...base,
      ...parsed,
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
      apkConfig: { ...DEFAULT_APK_CONFIG, ...(parsed.apkConfig || {}) },
      attempts: Array.isArray(parsed.attempts) ? parsed.attempts : [],
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
    };
  } catch {
    return createInitialState();
  }
}

export default function App() {
  const [state, setState] = useState<StoredLockState>(loadState);
  const [activeTab, setActiveTab] = useState<TabKey>('lock');
  const [isUnlocked, setIsUnlocked] = useState<boolean>(false);
  const [padVisual, setPadVisual] = useState<PadVisualState>('idle');
  const [padResetToken, setPadResetToken] = useState(0);
  const [lockMessage, setLockMessage] = useState<string>('');
  const [now, setNow] = useState<number>(() => Date.now());
  const [showPinModal, setShowPinModal] = useState(false);
  const [pinEntry, setPinEntry] = useState('');
  const [pinEntryError, setPinEntryError] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const isOnline = useOnlineStatus();

  const hasPattern = Boolean(state.patternHash);
  const lockoutRemaining = state.lockoutUntil
    ? Math.max(0, Math.ceil((state.lockoutUntil - now) / 1000))
    : 0;
  const isLockedOut = lockoutRemaining > 0;

  // Persist state safely in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  // Apply light/dark theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (state.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.settings.theme]);

  // Keep clock and lockout countdown fresh
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Auto-clear expired lockout streak
  useEffect(() => {
    if (state.lockoutUntil && now >= state.lockoutUntil) {
      setState((prev) => ({
        ...prev,
        lockoutUntil: null,
        failedStreak: 0,
      }));
      setLockMessage('আবার চেষ্টা করুন');
    }
  }, [state.lockoutUntil, now]);

  // Auto-lock when leaving tab if configured
  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden && hasPattern && isUnlocked && state.settings.autoLockDelay === 0) {
        setIsUnlocked(false);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [hasPattern, isUnlocked, state.settings.autoLockDelay]);

  // Inactivity auto-lock timer
  useEffect(() => {
    if (!hasPattern || !isUnlocked || state.settings.autoLockDelay === 0) return;
    let timer = window.setTimeout(() => {
      setIsUnlocked(false);
    }, state.settings.autoLockDelay * 1000);

    const bump = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        setIsUnlocked(false);
      }, state.settings.autoLockDelay * 1000);
    };

    window.addEventListener('pointerdown', bump, { passive: true });
    window.addEventListener('keydown', bump, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', bump);
      window.removeEventListener('keydown', bump);
    };
  }, [hasPattern, isUnlocked, state.settings.autoLockDelay]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 2800);
  }, []);

  const recordAttempt = useCallback((success: boolean, method: 'pattern' | 'pin', nodeCount?: number) => {
    const record: AttemptRecord = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: Date.now(),
      success,
      method,
      nodeCount,
    };
    setState((prev) => ({
      ...prev,
      attempts: [record, ...prev.attempts].slice(0, 30),
    }));
  }, []);

  const handleLockPadComplete = async (nodes: number[]) => {
    if (isLockedOut) return;

    // First-time quick enroll right from the main lock pad if no pattern is set
    if (!hasPattern) {
      if (nodes.length < 4) {
        setPadVisual('error');
        setLockMessage('অন্তত ৪টি বিন্দু যুক্ত করুন');
        triggerHaptic([60, 40, 60], state.settings.vibration);
        playFeedbackSound('error', state.settings.sound);
        window.setTimeout(() => {
          setPadVisual('idle');
          setPadResetToken((t) => t + 1);
        }, 700);
        return;
      }
      await handleSavePattern(nodes);
      showToast('নতুন প্যাটার্ন সেট করা হয়েছে');
      setPadVisual('success');
      setLockMessage('প্যাটার্ন সেট হয়েছে — এখন লক টেস্ট করুন');
      window.setTimeout(() => {
        setPadVisual('idle');
        setPadResetToken((t) => t + 1);
      }, 650);
      return;
    }

    const encoded = serializePattern(nodes);
    const attemptHash = await hashSecret(encoded, state.patternSalt);

    if (attemptHash === state.patternHash) {
      recordAttempt(true, 'pattern', nodes.length);
      setState((prev) => ({ ...prev, failedStreak: 0, lockoutUntil: null }));
      setPadVisual('success');
      setLockMessage('সফলভাবে আনলক হয়েছে');
      triggerHaptic(35, state.settings.vibration);
      playFeedbackSound('unlock', state.settings.sound);
      window.setTimeout(() => {
        setIsUnlocked(true);
        setPadVisual('idle');
        setPadResetToken((t) => t + 1);
      }, 360);
    } else {
      recordAttempt(false, 'pattern', nodes.length);
      const nextStreak = state.failedStreak + 1;
      const hitLimit = nextStreak >= state.settings.maxAttempts;
      setState((prev) => ({
        ...prev,
        failedStreak: nextStreak,
        lockoutUntil: hitLimit ? Date.now() + prev.settings.lockoutSeconds * 1000 : null,
      }));
      setPadVisual('error');
      triggerHaptic([90, 50, 90], state.settings.vibration);
      playFeedbackSound('error', state.settings.sound);
      if (hitLimit) {
        setLockMessage(`অনেকবার ভুল চেষ্টা! ${toBengaliNum(state.settings.lockoutSeconds)} সেকেন্ড অপেক্ষা করুন`);
      } else {
        const left = state.settings.maxAttempts - nextStreak;
        setLockMessage(`ভুল প্যাটার্ন — আর ${toBengaliNum(left)} বার চেষ্টা বাকি`);
      }
      window.setTimeout(() => {
        setPadVisual('idle');
        setPadResetToken((t) => t + 1);
      }, 720);
    }
  };

  const handleSavePattern = async (nodes: number[]) => {
    const salt = generateSalt();
    const hash = await hashSecret(serializePattern(nodes), salt);
    setState((prev) => ({
      ...prev,
      patternSalt: salt,
      patternHash: hash,
      patternLength: nodes.length,
      failedStreak: 0,
      lockoutUntil: null,
    }));
    setIsUnlocked(false);
    playFeedbackSound('saved', state.settings.sound);
    triggerHaptic(40, state.settings.vibration);
  };

  const handleSavePin = async (pin: string) => {
    const salt = generateSalt();
    const hash = await hashSecret(pin, salt);
    setState((prev) => ({
      ...prev,
      pinSalt: salt,
      pinHash: hash,
      hasPin: true,
    }));
    playFeedbackSound('saved', state.settings.sound);
  };

  const handleRemovePin = () => {
    setState((prev) => ({
      ...prev,
      pinHash: null,
      hasPin: false,
    }));
    showToast('ব্যাকআপ পিন মুছে ফেলা হয়েছে');
  };

  const handlePinUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinEntryError('');
    if (!state.pinHash) return;
    const h = await hashSecret(pinEntry.trim(), state.pinSalt);
    if (h === state.pinHash) {
      recordAttempt(true, 'pin');
      setState((prev) => ({ ...prev, failedStreak: 0, lockoutUntil: null }));
      setIsUnlocked(true);
      setShowPinModal(false);
      setPinEntry('');
      setLockMessage('পিন দিয়ে আনলক হয়েছে');
      playFeedbackSound('unlock', state.settings.sound);
      triggerHaptic(35, state.settings.vibration);
    } else {
      recordAttempt(false, 'pin');
      setPinEntryError('ভুল পিন, আবার চেষ্টা করুন।');
      playFeedbackSound('error', state.settings.sound);
      triggerHaptic([80, 40, 80], state.settings.vibration);
    }
  };

  const handleAddNote = (title: string, body: string) => {
    const note: VaultNote = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      body,
      updatedAt: Date.now(),
    };
    setState((prev) => ({ ...prev, notes: [note, ...prev.notes] }));
    showToast('নোট নিরাপদে সংরক্ষিত হয়েছে');
  };

  const handleDeleteNote = (id: string) => {
    setState((prev) => ({
      ...prev,
      notes: prev.notes.filter((n) => n.id !== id),
    }));
  };

  const handleResetAll = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState(createInitialState());
    setIsUnlocked(false);
    setPadResetToken((t) => t + 1);
    setLockMessage('');
    showToast('সব তথ্য রিসেট হয়েছে');
  };

  const timeFormatted = new Date(now).toLocaleTimeString('bn-BD', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  const dateFormatted = new Date(now).toLocaleDateString('bn-BD', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  const navItems: { key: TabKey; label: string; shortLabel: string; icon: React.ReactNode }[] = [
    { key: 'lock', label: 'লক স্ক্রিন', shortLabel: 'লক', icon: <Lock className="h-5 w-5" /> },
    { key: 'pattern', label: 'প্যাটার্ন সেট', shortLabel: 'প্যাটার্ন', icon: <Grid3x3 className="h-5 w-5" /> },
    { key: 'settings', label: 'সেটিংস', shortLabel: 'সেটিংস', icon: <Settings className="h-5 w-5" /> },
    { key: 'apk', label: 'APK এক্সপোর্ট', shortLabel: 'APK', icon: <Package className="h-5 w-5" /> },
  ];

  return (
    <div className="min-h-screen bg-[#F4F6F9] dark:bg-[#0F1419] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Desktop Top Bar (3-zone contract) & compact 48px mobile bar */}
      <header className="sticky top-0 z-30 h-12 md:h-16 bg-white/90 dark:bg-[#0F1419]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/90">
        <div className="max-w-6xl mx-auto h-full px-4 md:px-6 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('lock');
            }}
            className="text-base md:text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            নিরাপদ লক
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            {navItems.map((item) => {
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  className={`py-1 whitespace-nowrap shrink-0 transition border-b-2 ${
                    active
                      ? 'text-slate-900 dark:text-[#2DD4BF] border-[#0D7A6F] dark:border-[#2DD4BF]'
                      : 'text-slate-600 dark:text-slate-400 border-transparent hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <PWAInstallButton variant="header" />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="top" className="flex-1 w-full max-w-6xl mx-auto px-4 md:px-6 py-6 md:py-10 pb-24 md:pb-12">
        {/* Compact page intro line */}
        <div className="mb-6 md:mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
              Android 9 প্যাটার্ন লক
            </h1>
            <p className="mt-1 text-xs md:text-sm text-slate-600 dark:text-slate-400">
              {hasPattern
                ? `${toBengaliNum(state.settings.gridSize)}×${toBengaliNum(state.settings.gridSize)} গ্রিড · ${state.settings.stealthMode ? 'স্টিলথ মোড চালু' : 'লাইন দৃশ্যমান'} · Android 9 (API ${toBengaliNum(state.apkConfig.targetSdk)})`
                : 'শুরু করতে আপনার পছন্দের প্যাটার্ন আঁকুন অথবা APK প্রজেক্ট তৈরি করুন'}
            </p>
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Interactive Phone Lock Surface (always visible on desktop, shown on Lock tab on mobile) */}
          <div className={`lg:col-span-5 ${activeTab !== 'lock' ? 'hidden lg:block' : 'block'}`}>
            <div className="rounded-3xl bg-white dark:bg-[#171D25] border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
              {/* Simulated Android 9 status & live clock */}
              <div className="text-center">
                <p className="text-4xl font-semibold tracking-tight text-slate-900 dark:text-white tabular-nums">
                  {timeFormatted}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {dateFormatted}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-center gap-2 text-sm font-semibold">
                {isLockedOut ? (
                  <span className="inline-flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
                    <ShieldAlert className="h-4 w-4" />
                    <span className="tabular-nums">
                      অপেক্ষা করুন: {toBengaliNum(lockoutRemaining)} সেকেন্ড
                    </span>
                  </span>
                ) : !hasPattern ? (
                  <span className="inline-flex items-center gap-1.5 text-[#0D7A6F] dark:text-[#2DD4BF]">
                    <Lock className="h-4 w-4" />
                    <span>শুরু করতে প্যাটার্ন আঁকুন</span>
                  </span>
                ) : isUnlocked ? (
                  <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                    <LockOpen className="h-4 w-4" />
                    <span>আনলক করা আছে</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                    <Lock className="h-4 w-4 text-[#0D7A6F] dark:text-[#2DD4BF]" />
                    <span>খোলার জন্য প্যাটার্ন আঁকুন</span>
                  </span>
                )}
              </div>

              {lockMessage && (
                <p
                  className={`mt-1.5 text-center text-xs min-h-[18px] ${
                    padVisual === 'error' || isLockedOut
                      ? 'text-rose-600 dark:text-rose-400'
                      : padVisual === 'success'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {lockMessage}
                </p>
              )}

              {/* Live Pattern Pad or Unlocked Card */}
              <div className="mt-4">
                {isUnlocked && hasPattern ? (
                  <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/20 py-14 px-6 text-center">
                    <LockOpen className="mx-auto h-10 w-10 text-emerald-600 dark:text-emerald-400" />
                    <p className="mt-3 text-base font-bold text-slate-900 dark:text-white">
                      স্ক্রিন আনলক হয়েছে
                    </p>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      এখন আপনি নিরাপদ নোট দেখতে বা সেটিংস বদলাতে পারবেন।
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setIsUnlocked(false);
                        setLockMessage('');
                        setPadResetToken((t) => t + 1);
                      }}
                      className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-[#2DD4BF] px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white dark:text-[#0F1419] hover:opacity-90 transition"
                    >
                      <Lock className="h-4 w-4" />
                      <span>এখনই লক করুন</span>
                    </button>
                  </div>
                ) : (
                  <PatternPad
                    gridSize={state.settings.gridSize}
                    stealthMode={state.settings.stealthMode}
                    vibration={state.settings.vibration}
                    sound={state.settings.sound}
                    disabled={isLockedOut}
                    visualState={padVisual}
                    resetToken={padResetToken}
                    accentHex={state.apkConfig.accentHex}
                    onStart={() => {
                      if (!isLockedOut) setLockMessage('');
                    }}
                    onComplete={handleLockPadComplete}
                  />
                )}
              </div>

              {/* Bottom quick actions on lock surface */}
              <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                {hasPattern && state.hasPin && !isUnlocked ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPinEntryError('');
                      setShowPinModal(true);
                    }}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#0D7A6F] dark:text-[#2DD4BF] min-h-[40px] px-2 hover:underline"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    <span>ব্যাকআপ পিন</span>
                  </button>
                ) : (
                  <span className="text-slate-500 dark:text-slate-400">
                    {hasPattern
                      ? `${toBengaliNum(state.patternLength)} বিন্দুর লক`
                      : 'কমপক্ষে ৪টি বিন্দু'}
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => setActiveTab('apk')}
                  className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300 min-h-[40px] px-2 hover:text-[#0D7A6F] dark:hover:text-[#2DD4BF]"
                >
                  <Package className="h-3.5 w-3.5" />
                  <span>APK প্রজেক্ট</span>
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Active Tab Workspace */}
          <div className="lg:col-span-7">
            {activeTab === 'lock' && (
              <VaultPanel
                isUnlocked={isUnlocked}
                hasPattern={hasPattern}
                notes={state.notes}
                attempts={state.attempts}
                onLockNow={() => {
                  setIsUnlocked(false);
                  setLockMessage('');
                  setPadResetToken((t) => t + 1);
                }}
                onAddNote={handleAddNote}
                onDeleteNote={handleDeleteNote}
                onClearAttempts={() => setState((prev) => ({ ...prev, attempts: [] }))}
                onGoToSetup={() => setActiveTab('pattern')}
              />
            )}

            {activeTab === 'pattern' && (
              <PatternSetupPanel
                gridSize={state.settings.gridSize}
                hasPattern={hasPattern}
                hasPin={state.hasPin}
                patternLength={state.patternLength}
                vibration={state.settings.vibration}
                sound={state.settings.sound}
                accentHex={state.apkConfig.accentHex}
                onChangeGridSize={(gridSize) =>
                  setState((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, gridSize },
                    patternHash: null,
                    patternLength: 0,
                    failedStreak: 0,
                    lockoutUntil: null,
                  }))
                }
                onSavePattern={handleSavePattern}
                onSavePin={handleSavePin}
                onRemovePin={handleRemovePin}
                onToast={showToast}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsPanel
                settings={state.settings}
                onUpdate={(patch) =>
                  setState((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, ...patch },
                  }))
                }
                onResetAll={handleResetAll}
              />
            )}

            {activeTab === 'apk' && (
              <ApkExportPanel
                apkConfig={state.apkConfig}
                settings={state.settings}
                patternHash={state.patternHash}
                patternSalt={state.patternSalt}
                pinHash={state.pinHash}
                pinSalt={state.pinSalt}
                hasPin={state.hasPin}
                onChangeConfig={(next) =>
                  setState((prev) => ({
                    ...prev,
                    apkConfig: { ...prev.apkConfig, ...next },
                  }))
                }
                onToast={showToast}
              />
            )}
          </div>
        </div>
      </main>

      {/* Mobile Fixed Bottom Thumb-Zone Tab Bar (56px height) */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 pb-safe bg-white/95 dark:bg-[#0F1419]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800"
        aria-label="প্রধান নেভিগেশন"
      >
        <div className="grid grid-cols-4 h-full">
          {navItems.map((item) => {
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`flex flex-col items-center justify-center min-h-[44px] transition ${
                  active
                    ? 'text-[#0D7A6F] dark:text-[#2DD4BF]'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {item.icon}
                <span className="text-[11px] font-medium mt-0.5 leading-none">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Offline Banner */}
      {!isOnline && (
        <div className="fixed bottom-16 md:bottom-4 left-4 z-50 inline-flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg">
          <WifiOff className="h-3.5 w-3.5" />
          <span>অফলাইন মোড — আপনার ফোনের সেভ করা তথ্য দিয়ে চলছে</span>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-16 md:bottom-6 right-4 z-50 rounded-xl bg-slate-900 dark:bg-slate-100 px-4 py-2.5 text-xs font-semibold text-white dark:text-slate-900 shadow-lg"
        >
          {toast}
        </div>
      )}

      {/* Backup PIN Dialog */}
      {showPinModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setShowPinModal(false)}
          role="dialog"
          aria-modal="true"
          aria-label="ব্যাকআপ পিন দিয়ে আনলক"
        >
          <form
            onSubmit={handlePinUnlock}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#171D25] border border-slate-200 dark:border-slate-800 p-6 shadow-xl"
          >
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              ব্যাকআপ পিন দিন
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              প্যাটার্ন ভুলে গেলে আপনার সেট করা পিন দিয়ে আনলক করুন।
            </p>
            <input
              type="password"
              inputMode="numeric"
              autoFocus
              maxLength={6}
              value={pinEntry}
              onChange={(e) => setPinEntry(e.target.value.replace(/\D/g, ''))}
              placeholder="৪–৬ সংখ্যার পিন"
              className="mt-4 w-full min-h-[48px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0F1419] px-4 text-center font-mono text-lg tracking-widest text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] dark:focus:ring-[#2DD4BF]"
            />
            {pinEntryError && (
              <p className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400">
                {pinEntryError}
              </p>
            )}
            <div className="mt-5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowPinModal(false)}
                className="flex-1 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-300"
              >
                বাতিল
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[44px] rounded-xl bg-[#0D7A6F] dark:bg-[#2DD4BF] text-sm font-semibold text-white dark:text-[#0F1419]"
              >
                খুলুন
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
