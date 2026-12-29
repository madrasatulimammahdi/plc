import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, FolderArchive, Smartphone } from 'lucide-react';
import type { ApkExportConfig, PatternSettings } from '../types';
import {
  buildAndroid9ProjectFiles,
  downloadAndroid9ProjectZip,
} from '../utils/androidProjectGenerator';
import { toBengaliNum } from '../utils/patternMath';
import { PWAInstallButton } from './PWAInstallButton';

interface ApkExportPanelProps {
  apkConfig: ApkExportConfig;
  settings: PatternSettings;
  patternHash: string | null;
  patternSalt: string;
  pinHash: string | null;
  pinSalt: string;
  hasPin: boolean;
  onChangeConfig: (next: Partial<ApkExportConfig>) => void;
  onToast: (message: string) => void;
}

const ACCENT_PRESETS = [
  { hex: '#2DD4BF', name: 'টিল' },
  { hex: '#38BDF8', name: 'স্কাই' },
  { hex: '#10B981', name: 'এমেরাল্ড' },
  { hex: '#F59E0B', name: 'অ্যাম্বার' },
];

export const ApkExportPanel: React.FC<ApkExportPanelProps> = ({
  apkConfig,
  settings,
  patternHash,
  patternSalt,
  pinHash,
  pinSalt,
  hasPin,
  onChangeConfig,
  onToast,
}) => {
  const [downloading, setDownloading] = useState(false);
  const [guideTab, setGuideTab] = useState<'github' | 'studio'>('github');
  const [selectedFilePath, setSelectedFilePath] = useState<string>('app/build.gradle');
  const [copied, setCopied] = useState(false);

  const generatedFiles = useMemo(
    () =>
      buildAndroid9ProjectFiles({
        apkConfig,
        settings,
        patternHash,
        patternSalt,
        pinHash,
        pinSalt,
      }),
    [apkConfig, settings, patternHash, patternSalt, pinHash, pinSalt]
  );

  const previewableFiles = useMemo(
    () =>
      generatedFiles.filter(
        (f) =>
          f.path === 'app/build.gradle' ||
          f.path.endsWith('MainActivity.java') ||
          f.path.endsWith('PatternLockView.java') ||
          f.path.endsWith('build-apk.yml') ||
          f.path.endsWith('AndroidManifest.xml')
      ),
    [generatedFiles]
  );

  const activeFile =
    previewableFiles.find((f) => f.path === selectedFilePath) || previewableFiles[0];

  const handleDownloadZip = async () => {
    setDownloading(true);
    try {
      const name = await downloadAndroid9ProjectZip({
        apkConfig,
        settings,
        patternHash,
        patternSalt,
        pinHash,
        pinSalt,
      });
      onToast(`ডাউনলোড হয়েছে: ${name}`);
    } catch {
      onToast('ZIP ফাইল তৈরিতে সমস্যা হয়েছে, আবার চেষ্টা করুন।');
    } finally {
      setDownloading(false);
    }
  };

  const handleCopyCode = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      onToast('কোড কপি করা হয়েছে');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onToast('কপি করা যায়নি');
    }
  };

  return (
    <div className="space-y-8">
      {/* Honest note & Instant PWA install */}
      <section className="rounded-2xl bg-white dark:bg-[#171D25] border border-slate-200 dark:border-slate-800 p-6">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-500/10 text-[#0D7A6F] dark:text-[#2DD4BF]">
            <Smartphone className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Android 9 (Pie)-তে ব্যবহার ও APK তৈরি
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              ব্রাউজার থেকে সরাসরি সাইন করা <span className="font-mono text-xs">.apk</span> বাইনারি কম্পাইল করা সম্ভব নয়। তাই আপনার Android 9 ফোনের জন্য দুটি কার্যকর উপায় দেওয়া হয়েছে: সরাসরি ফোনে ইনস্টল (PWA) এবং সম্পূর্ণ রেডি নেটিভ APK প্রজেক্ট (<span className="font-mono text-xs">.zip</span>)।
            </p>
          </div>
        </div>

        <div className="mt-5 pt-5 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="text-sm">
            <p className="font-semibold text-slate-900 dark:text-slate-100">
              পদ্ধতি ১: সরাসরি মোবাইলে ইনস্টল (সবচেয়ে দ্রুত)
            </p>
            <p className="text-slate-600 dark:text-slate-400">
              Android 9 Chrome দিয়ে হোম স্ক্রিনে ফুল-স্ক্রিন অ্যাপ হিসেবে ইনস্টল করুন · অফলাইনে কাজ করে
            </p>
          </div>
          <PWAInstallButton variant="card" />
        </div>
      </section>

      {/* Native Android 9 Studio Project Builder */}
      <section className="rounded-2xl bg-white dark:bg-[#171D25] border border-slate-200 dark:border-slate-800 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              পদ্ধতি ২: নেটিভ Android 9 APK প্রজেক্ট (.zip)
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {toBengaliNum(generatedFiles.length)}টি ফাইল · API {toBengaliNum(apkConfig.minSdk)}–{toBengaliNum(apkConfig.targetSdk)} · গ্রিড {toBengaliNum(settings.gridSize)}×{toBengaliNum(settings.gridSize)} · {patternHash ? 'আপনার সেট করা প্যাটার্ন যুক্ত' : 'অ্যাপ খোলার পর প্যাটার্ন সেট হবে'}
            </p>
          </div>
        </div>

        <div className="mt-5 grid sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              অ্যাপের নাম
            </span>
            <input
              type="text"
              value={apkConfig.appName}
              onChange={(e) => onChangeConfig({ appName: e.target.value })}
              placeholder="নিরাপদ লক"
              className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0F1419] px-3.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] dark:focus:ring-[#2DD4BF]"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              প্যাকেজ আইডি (Package Name)
            </span>
            <input
              type="text"
              value={apkConfig.packageName}
              onChange={(e) => onChangeConfig({ packageName: e.target.value })}
              placeholder="com.nirapod.patternlock"
              className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0F1419] px-3.5 font-mono text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] dark:focus:ring-[#2DD4BF]"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Target Android SDK
            </span>
            <select
              value={apkConfig.targetSdk}
              onChange={(e) =>
                onChangeConfig({ targetSdk: Number(e.target.value) as 28 | 33 })
              }
              className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0F1419] px-3.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] dark:focus:ring-[#2DD4BF]"
            >
              <option value={28}>API 28 — Android 9 (Pie) সরাসরি উপযোগী</option>
              <option value={33}>API 33 — Android 13 (Android 9-এও চলে)</option>
            </select>
          </label>

          <div>
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              প্যাটার্ন লাইন কালার
            </span>
            <div className="mt-1.5 flex items-center gap-2 min-h-[44px]">
              {ACCENT_PRESETS.map((preset) => {
                const active = apkConfig.accentHex.toLowerCase() === preset.hex.toLowerCase();
                return (
                  <button
                    key={preset.hex}
                    type="button"
                    onClick={() => onChangeConfig({ accentHex: preset.hex })}
                    className={`flex items-center gap-1.5 px-3 min-h-[40px] rounded-lg border text-xs font-medium transition ${
                      active
                        ? 'border-slate-900 dark:border-white bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <span
                      className="h-3 w-3 rounded-full shrink-0"
                      style={{ backgroundColor: preset.hex }}
                    />
                    <span>{preset.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <label className="mt-4 flex items-center gap-3 min-h-[44px] cursor-pointer text-sm text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            checked={apkConfig.includeBackupPin && hasPin}
            disabled={!hasPin}
            onChange={(e) => onChangeConfig({ includeBackupPin: e.target.checked })}
            className="h-4 w-4 rounded accent-[#0D7A6F] dark:accent-[#2DD4BF]"
          />
          <span>
            {hasPin
              ? 'আপনার সেট করা ব্যাকআপ পিন হ্যাশ APK প্রজেক্টে যুক্ত করুন'
              : 'ব্যাকআপ পিন যুক্ত করতে আগে “প্যাটার্ন” ট্যাব থেকে পিন সেট করুন'}
          </span>
        </label>

        <div className="mt-6 flex flex-col sm:flex-row sm:items-center gap-3">
          <button
            type="button"
            onClick={handleDownloadZip}
            disabled={downloading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-[#2DD4BF] px-5 py-3 text-sm font-semibold text-white dark:text-[#0F1419] hover:opacity-90 active:scale-[0.98] transition min-h-[48px] disabled:opacity-60"
          >
            {downloading ? (
              <FolderArchive className="h-4 w-4 animate-pulse" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span>
              {downloading ? 'প্রজেক্ট তৈরি হচ্ছে...' : 'APK প্রজেক্ট ডাউনলোড (.zip)'}
            </span>
          </button>
        </div>

        {/* Step-by-step build instructions */}
        <div className="mt-7 pt-6 border-t border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0F1419] w-fit">
            <button
              type="button"
              onClick={() => setGuideTab('github')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition min-h-[38px] whitespace-nowrap ${
                guideTab === 'github'
                  ? 'bg-white dark:bg-[#1E2631] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              মোবাইল থেকে APK (GitHub)
            </button>
            <button
              type="button"
              onClick={() => setGuideTab('studio')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition min-h-[38px] whitespace-nowrap ${
                guideTab === 'studio'
                  ? 'bg-white dark:bg-[#1E2631] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Android Studio দিয়ে
            </button>
          </div>

          {guideTab === 'github' ? (
            <ol className="mt-4 space-y-2.5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              <li>১. GitHub-এ একটি ফ্রি রিপোজিটরি খুলে ডাউনলোড করা ZIP-এর ফাইলগুলো (অবশ্যই <span className="font-mono text-xs">.github/workflows/build-apk.yml</span> সহ) আপলোড করুন।</li>
              <li>২. রিপোজিটরির <strong>Actions</strong> ট্যাবে গিয়ে <strong>Build Android 9 APK</strong> সিলেক্ট করে <strong>Run workflow</strong> চাপুন।</li>
              <li>৩. ২–৩ মিনিট পর Artifacts থেকে তৈরি হওয়া <span className="font-mono text-xs">app-debug.apk</span> ফাইলটি নামিয়ে আপনার Android 9 ফোনে ইনস্টল করুন।</li>
            </ol>
          ) : (
            <ol className="mt-4 space-y-2.5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              <li>১. ডাউনলোড করা ZIP আনজিপ করে <strong>Android Studio</strong> দিয়ে ফোল্ডারটি খুলুন।</li>
              <li>২. Gradle Sync শেষ হলে <strong>Build → Build Bundle(s) / APK(s) → Build APK(s)</strong> ক্লিক করুন।</li>
              <li>৩. <span className="font-mono text-xs">app/build/outputs/apk/debug/app-debug.apk</span> ফাইলটি ফোনে নিয়ে ইনস্টল করুন।</li>
            </ol>
          )}
        </div>
      </section>

      {/* Code Previewer */}
      <section className="rounded-2xl bg-white dark:bg-[#171D25] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <FileCode2 className="h-4 w-4 text-[#0D7A6F] dark:text-[#2DD4BF]" />
            <span>সোর্স কোড প্রিভিউ</span>
          </div>
          <button
            type="button"
            onClick={handleCopyCode}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'কপি হয়েছে' : 'কপি করুন'}</span>
          </button>
        </div>

        <div className="flex overflow-x-auto gap-1 px-3 py-2 bg-slate-50 dark:bg-[#0F1419] border-b border-slate-200 dark:border-slate-800">
          {previewableFiles.map((file) => {
            const label = file.path.split('/').pop() || file.path;
            const active = file.path === activeFile?.path;
            return (
              <button
                key={file.path}
                type="button"
                onClick={() => setSelectedFilePath(file.path)}
                className={`px-3 py-1.5 text-xs font-mono rounded-lg whitespace-nowrap shrink-0 min-h-[34px] transition ${
                  active
                    ? 'bg-white dark:bg-[#1E2631] text-slate-900 dark:text-[#2DD4BF] shadow-sm font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <pre className="p-4 overflow-x-auto max-h-[340px] text-xs leading-relaxed font-mono text-slate-800 dark:text-slate-200 bg-slate-50/70 dark:bg-[#0C1015]">
          <code>{activeFile?.content}</code>
        </pre>
      </section>
    </div>
  );
};
