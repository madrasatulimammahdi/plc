import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'card';
  label?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'header',
  label = 'অ্যাপ ইনস্টল',
}) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'card') {
      return (
        <div className="inline-flex items-center gap-2 text-sm font-medium text-emerald-600 dark:text-emerald-400">
          <Smartphone className="h-4 w-4" />
          <span>আপনার ফোনে অ্যাপটি ইতিমধ্যে ইনস্টল করা আছে</span>
        </div>
      );
    }
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  const buttonClasses =
    variant === 'header'
      ? 'inline-flex items-center gap-2 rounded-lg bg-[#0D7A6F] dark:bg-[#2DD4BF] px-3.5 py-2 text-xs font-semibold text-white dark:text-[#0F1419] hover:opacity-90 active:scale-[0.98] transition whitespace-nowrap shrink-0 min-h-[40px]'
      : 'inline-flex items-center justify-center gap-2 rounded-xl bg-[#0D7A6F] dark:bg-[#2DD4BF] px-5 py-3 text-sm font-semibold text-white dark:text-[#0F1419] hover:opacity-90 active:scale-[0.98] transition min-h-[48px] w-full sm:w-auto whitespace-nowrap';

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClasses}>
        <Download className="h-4 w-4 shrink-0" />
        <span>{isInstallable ? label : variant === 'header' ? 'ইনস্টল গাইড' : 'Android 9-এ ইনস্টল করুন'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setShowGuide(false)}
          role="dialog"
          aria-modal="true"
          aria-label="মোবাইলে ইনস্টল নির্দেশিকা"
        >
          <div
            className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#171D25] border border-slate-200 dark:border-slate-800 p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  {isIOS ? 'iPhone / iPad-এ ইনস্টল' : 'Android 9 Chrome-এ ইনস্টল'}
                </h3>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  {isAndroid
                    ? 'কোনো APK ফাইল ছাড়াই হোম স্ক্রিনে আসল অ্যাপ হিসেবে যুক্ত করুন।'
                    : 'অ্যাপটি অফলাইনে আসল মোবাইল অ্যাপের মতো ব্যবহার করুন।'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[44px] min-w-[44px] -mt-2 -mr-2 flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white"
                aria-label="বন্ধ করুন"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-5 space-y-3 text-sm text-slate-700 dark:text-slate-300">
                <li className="flex gap-3">
                  <span className="font-mono font-semibold text-[#0D7A6F] dark:text-[#2DD4BF] tabular-nums">১.</span>
                  <span>Safari ব্রাউজারের নিচে <strong>Share</strong> বাটনে ট্যাপ করুন।</span>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono font-semibold text-[#0D7A6F] dark:text-[#2DD4BF] tabular-nums">২.</span>
                  <span>স্ক্রল করে <strong>Add to Home Screen</strong> সিলেক্ট করুন।</span>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono font-semibold text-[#0D7A6F] dark:text-[#2DD4BF] tabular-nums">৩.</span>
                  <span>উপরে <strong>Add</strong> চাপলেই হোম স্ক্রিনে আইকন চলে আসবে।</span>
                </li>
              </ol>
            ) : (
              <ol className="mt-5 space-y-3 text-sm text-slate-700 dark:text-slate-300">
                <li className="flex gap-3">
                  <span className="font-mono font-semibold text-[#0D7A6F] dark:text-[#2DD4BF] tabular-nums">১.</span>
                  <span>এই পেজটি আপনার Android 9 ফোনের <strong>Google Chrome</strong> ব্রাউজারে খুলুন।</span>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono font-semibold text-[#0D7A6F] dark:text-[#2DD4BF] tabular-nums">২.</span>
                  <span>ডানদিকের উপরে <strong>তিনটি ডট (⋮)</strong> মেনুতে ট্যাপ করুন।</span>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono font-semibold text-[#0D7A6F] dark:text-[#2DD4BF] tabular-nums">৩.</span>
                  <span><strong>Install app</strong> বা <strong>Add to Home screen</strong> চাপুন—ব্যস, এটি ফুল-স্ক্রিন অ্যাপ হিসেবে ইনস্টল হয়ে যাবে!</span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
            >
              বুঝেছি
            </button>
          </div>
        </div>
      )}
    </>
  );
};
