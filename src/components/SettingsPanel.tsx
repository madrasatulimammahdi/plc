import React, { useState } from 'react';
import { Moon, RotateCcw, Sun } from 'lucide-react';
import type { AutoLockDelay, MaxAttempts, PatternSettings } from '../types';
import { toBengaliNum } from '../utils/patternMath';

interface SettingsPanelProps {
  settings: PatternSettings;
  onUpdate: (patch: Partial<PatternSettings>) => void;
  onResetAll: () => void;
}

interface ToggleRowProps {
  title: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}

const ToggleRow: React.FC<ToggleRowProps> = ({ title, description, checked, onToggle }) => (
  <div className="py-4 flex items-center justify-between gap-4">
    <div className="min-w-0">
      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</p>
      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
        {description}
      </p>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D7A6F] dark:focus-visible:ring-[#2DD4BF] ${
        checked ? 'bg-[#0D7A6F] dark:bg-[#2DD4BF]' : 'bg-slate-300 dark:bg-slate-700'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 transform rounded-full bg-white dark:bg-[#0F1419] transition-transform ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  </div>
);

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  settings,
  onUpdate,
  onResetAll,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="space-y-8">
      <section className="rounded-2xl bg-white dark:bg-[#171D25] border border-slate-200 dark:border-slate-800 p-6">
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          নিরাপত্তা ও আচরণ
        </h2>
        <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
          এই সেটিংসগুলো আপনার অ্যাপে এবং ডাউনলোড করা Android 9 APK প্রজেক্টেও যুক্ত হবে।
        </p>

        <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
          <ToggleRow
            title="প্যাটার্ন লাইন লুকান (Stealth Mode)"
            description="আঁকার সময় লাইন দেখা যাবে না—অন্য কেউ পাশে থাকলেও প্যাটার্ন দেখতে পারবে না।"
            checked={settings.stealthMode}
            onToggle={() => onUpdate({ stealthMode: !settings.stealthMode })}
          />
          <ToggleRow
            title="ভাইব্রেশন (Haptic Feedback)"
            description="প্রতিটি বিন্দু ছোঁয়ার সময় Android 9 ফোনে হালকা ভাইব্রেশন হবে।"
            checked={settings.vibration}
            onToggle={() => onUpdate({ vibration: !settings.vibration })}
          />
          <ToggleRow
            title="সাউন্ড এফেক্ট"
            description="প্যাটার্ন আঁকা, আনলক বা ভুল চেষ্টায় মৃদু শব্দ বাজবে।"
            checked={settings.sound}
            onToggle={() => onUpdate({ sound: !settings.sound })}
          />

          <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                সর্বোচ্চ ভুল চেষ্টা
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                সীমা ছাড়ালে {toBengaliNum(settings.lockoutSeconds)} সেকেন্ড অপেক্ষা করতে হবে।
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0F1419] w-fit">
              {([3, 5, 10] as MaxAttempts[]).map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => onUpdate({ maxAttempts: num })}
                  className={`px-3.5 py-1.5 min-h-[38px] text-xs font-semibold rounded-lg tabular-nums transition ${
                    settings.maxAttempts === num
                      ? 'bg-white dark:bg-[#1E2631] text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {toBengaliNum(num)} বার
                </button>
              ))}
            </div>
          </div>

          <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                অটো-লক টাইমার
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                নিষ্ক্রিয় থাকলে বা অন্য অ্যাপে গেলে স্বয়ংক্রিয়ভাবে লক হবে।
              </p>
            </div>
            <select
              value={settings.autoLockDelay}
              onChange={(e) =>
                onUpdate({ autoLockDelay: Number(e.target.value) as AutoLockDelay })
              }
              className="min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0F1419] px-3 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] dark:focus:ring-[#2DD4BF]"
            >
              <option value={0}>তাৎক্ষণিক (পেজ লুকালেই)</option>
              <option value={30}>৩০ সেকেন্ড পর</option>
              <option value={60}>১ মিনিট পর</option>
              <option value={300}>৫ মিনিট পর</option>
            </select>
          </div>

          <div className="py-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                থিম নির্বাচন
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                রাতে ব্যবহারের জন্য ডার্ক মোড বেশি আরামদায়ক।
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0F1419]">
              <button
                type="button"
                onClick={() => onUpdate({ theme: 'dark' })}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] text-xs font-semibold rounded-lg transition ${
                  settings.theme === 'dark'
                    ? 'bg-white dark:bg-[#1E2631] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                <span>ডার্ক</span>
              </button>
              <button
                type="button"
                onClick={() => onUpdate({ theme: 'light' })}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] text-xs font-semibold rounded-lg transition ${
                  settings.theme === 'light'
                    ? 'bg-white dark:bg-[#1E2631] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                <span>লাইট</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-2xl bg-white dark:bg-[#171D25] border border-slate-200 dark:border-slate-800 p-6">
        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
          ডেটা রিসেট
        </h3>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          আপনার সেভ করা প্যাটার্ন, পিন, নোট এবং চেষ্টার ইতিহাস স্থায়ীভাবে মুছে ফেলতে নিচের বাটন ব্যবহার করুন।
        </p>

        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="mt-4 inline-flex items-center gap-2 rounded-xl border border-rose-300 dark:border-rose-800/70 px-4 py-2.5 min-h-[44px] text-xs font-semibold text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
          >
            <RotateCcw className="h-4 w-4" />
            <span>সব তথ্য রিসেট করুন</span>
          </button>
        ) : (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                onResetAll();
                setConfirmReset(false);
              }}
              className="rounded-xl bg-rose-600 px-4 py-2.5 min-h-[44px] text-xs font-semibold text-white hover:bg-rose-700 transition"
            >
              হ্যাঁ, সব মুছে ফেলুন
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 min-h-[44px] text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              বাতিল
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
