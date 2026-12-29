import React, { useState } from 'react';
import { Check, KeyRound, ShieldCheck } from 'lucide-react';
import type { GridSize } from '../types';
import {
  analyzePatternStrength,
  toBengaliNum,
} from '../utils/patternMath';
import { PatternPad, type PadVisualState } from './PatternPad';

interface PatternSetupPanelProps {
  gridSize: GridSize;
  hasPattern: boolean;
  hasPin: boolean;
  patternLength: number;
  vibration: boolean;
  sound: boolean;
  accentHex: string;
  onChangeGridSize: (size: GridSize) => void;
  onSavePattern: (nodes: number[]) => Promise<void>;
  onSavePin: (pin: string) => Promise<void>;
  onRemovePin: () => void;
  onToast: (msg: string) => void;
}

export const PatternSetupPanel: React.FC<PatternSetupPanelProps> = ({
  gridSize,
  hasPattern,
  hasPin,
  patternLength,
  vibration,
  sound,
  accentHex,
  onChangeGridSize,
  onSavePattern,
  onSavePin,
  onRemovePin,
  onToast,
}) => {
  const [step, setStep] = useState<'draw' | 'confirm'>('draw');
  const [draft, setDraft] = useState<number[]>([]);
  const [liveNodes, setLiveNodes] = useState<number[]>([]);
  const [visualState, setVisualState] = useState<PadVisualState>('idle');
  const [resetToken, setResetToken] = useState(0);
  const [message, setMessage] = useState<string>('নতুন প্যাটার্ন আঁকুন (অন্তত ৪টি বিন্দু)');

  const [pinInput, setPinInput] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [pinError, setPinError] = useState('');

  const strengthSource = liveNodes.length > 0 ? liveNodes : draft;
  const strength = analyzePatternStrength(strengthSource, gridSize);

  const handleResetFlow = (nextMsg?: string) => {
    setStep('draw');
    setDraft([]);
    setLiveNodes([]);
    setVisualState('idle');
    setResetToken((t) => t + 1);
    setMessage(nextMsg ?? 'নতুন প্যাটার্ন আঁকুন (অন্তত ৪টি বিন্দু)');
  };

  const handlePatternComplete = async (nodes: number[]) => {
    if (step === 'draw') {
      if (nodes.length < 4) {
        setVisualState('error');
        setMessage('অন্তত ৪টি বিন্দু যুক্ত করুন');
        setTimeout(() => {
          setVisualState('idle');
          setLiveNodes([]);
          setResetToken((t) => t + 1);
        }, 650);
        return;
      }
      setDraft(nodes);
      setStep('confirm');
      setVisualState('success');
      setMessage('নিশ্চিত করতে আবার একই প্যাটার্ন আঁকুন');
      setTimeout(() => {
        setVisualState('idle');
        setLiveNodes([]);
        setResetToken((t) => t + 1);
      }, 420);
      return;
    }

    // Confirm step
    const same =
      nodes.length === draft.length && nodes.every((v, idx) => v === draft[idx]);
    if (!same) {
      setVisualState('error');
      setMessage('প্যাটার্ন মেলেনি, প্রথম থেকে আবার আঁকুন');
      setTimeout(() => {
        handleResetFlow('নতুন প্যাটার্ন আঁকুন (অন্তত ৪টি বিন্দু)');
      }, 800);
      return;
    }

    setVisualState('success');
    await onSavePattern(nodes);
    setMessage('নতুন প্যাটার্ন সফলভাবে সংরক্ষিত হয়েছে');
    onToast('প্যাটার্ন সফলভাবে আপডেট হয়েছে');
    setTimeout(() => {
      handleResetFlow('অন্য প্যাটার্ন দিতে চাইলে আবার আঁকুন');
    }, 900);
  };

  const handleSavePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');
    if (!/^\d{4,6}$/.test(pinInput)) {
      setPinError('৪ থেকে ৬ সংখ্যার পিন দিন।');
      return;
    }
    if (pinInput !== pinConfirm) {
      setPinError('দুটি পিন মিলেনি।');
      return;
    }
    await onSavePin(pinInput);
    setPinInput('');
    setPinConfirm('');
    onToast('ব্যাকআপ পিন সংরক্ষিত হয়েছে');
  };

  return (
    <div className="space-y-8">
      <section className="rounded-2xl bg-white dark:bg-[#171D25] border border-slate-200 dark:border-slate-800 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              প্যাটার্ন স্টুডিও
            </h2>
            <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
              {hasPattern
                ? `বর্তমান প্যাটার্নে ${toBengaliNum(patternLength)}টি বিন্দু সেট করা আছে`
                : 'এখনো কোনো প্যাটার্ন সেট করা হয়নি'}
            </p>
          </div>

          {/* Grid size segmented selector */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0F1419]">
            {([3, 4, 5] as GridSize[]).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => {
                  onChangeGridSize(sz);
                  handleResetFlow(`${toBengaliNum(sz)}×${toBengaliNum(sz)} গ্রিডে নতুন প্যাটার্ন আঁকুন`);
                }}
                className={`px-3 py-1.5 min-h-[38px] text-xs font-semibold rounded-lg transition whitespace-nowrap ${
                  gridSize === sz
                    ? 'bg-white dark:bg-[#1E2631] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {toBengaliNum(sz)}×{toBengaliNum(sz)}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 grid md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-7">
            <div className="rounded-2xl bg-slate-50 dark:bg-[#0F1419] border border-slate-200/80 dark:border-slate-800 p-4">
              <p
                className={`text-center text-sm font-semibold mb-2 min-h-[22px] ${
                  visualState === 'error'
                    ? 'text-rose-600 dark:text-rose-400'
                    : visualState === 'success'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                {message}
              </p>

              <PatternPad
                gridSize={gridSize}
                stealthMode={false}
                vibration={vibration}
                sound={sound}
                visualState={visualState}
                resetToken={resetToken}
                accentHex={accentHex}
                onChange={setLiveNodes}
                onComplete={handlePatternComplete}
              />

              <div className="mt-2 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => handleResetFlow()}
                  className="px-3.5 py-1.5 min-h-[38px] text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                >
                  আবার আঁকুন
                </button>
              </div>
            </div>
          </div>

          <div className="md:col-span-5 space-y-5">
            <div>
              <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-400">
                <span>ধাপ</span>
                <span className="tabular-nums text-slate-900 dark:text-slate-100">
                  {step === 'draw' ? '১ / ২ — প্যাটার্ন আঁকুন' : '২ / ২ — নিশ্চিত করুন'}
                </span>
              </div>
              <div className="mt-2 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-[#0D7A6F] dark:bg-[#2DD4BF] transition-all duration-200"
                  style={{ width: step === 'draw' ? '50%' : '100%' }}
                />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between text-sm">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                  <ShieldCheck className="h-4 w-4 text-[#0D7A6F] dark:text-[#2DD4BF]" />
                  <span>প্যাটার্নের শক্তি</span>
                </span>
                <span
                  className={`text-xs font-semibold ${
                    strength.tier === 'strong'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : strength.tier === 'medium'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {strength.label}
                </span>
              </div>
              <div className="mt-2 h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-200 ${
                    strength.tier === 'strong'
                      ? 'bg-emerald-500'
                      : strength.tier === 'medium'
                      ? 'bg-amber-500'
                      : 'bg-rose-500'
                  }`}
                  style={{ width: `${strength.score}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {strength.detail}
              </p>
              <div className="mt-3 flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                <span>বিন্দু: {toBengaliNum(strengthSource.length)}</span>
                <span aria-hidden="true">·</span>
                <span>বাঁক: {toBengaliNum(strength.directionChanges)}</span>
                <span aria-hidden="true">·</span>
                <span>কৌণিক: {toBengaliNum(strength.knightMoves)}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Backup PIN */}
      <section className="rounded-2xl bg-white dark:bg-[#171D25] border border-slate-200 dark:border-slate-800 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <KeyRound className="h-5 w-5 text-[#0D7A6F] dark:text-[#2DD4BF] mt-0.5 shrink-0" />
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                ব্যাকআপ পিন (Recovery PIN)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {hasPin
                  ? 'ব্যাকআপ পিন সক্রিয় আছে। প্যাটার্ন ভুলে গেলে এটি দিয়ে খুলতে পারবেন।'
                  : 'প্যাটার্ন ভুলে গেলে আনলক করার জন্য ৪–৬ সংখ্যার পিন সেট করুন।'}
              </p>
            </div>
          </div>
          {hasPin && (
            <button
              type="button"
              onClick={onRemovePin}
              className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline min-h-[36px]"
            >
              পিন মুছুন
            </button>
          )}
        </div>

        <form onSubmit={handleSavePinSubmit} className="mt-4 grid sm:grid-cols-3 gap-3">
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
            placeholder="নতুন পিন (৪–৬ সংখ্যা)"
            className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0F1419] px-3.5 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] dark:focus:ring-[#2DD4BF]"
          />
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            value={pinConfirm}
            onChange={(e) => setPinConfirm(e.target.value.replace(/\D/g, ''))}
            placeholder="পিন নিশ্চিত করুন"
            className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0F1419] px-3.5 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] dark:focus:ring-[#2DD4BF]"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] rounded-xl bg-slate-900 dark:bg-[#2DD4BF] text-sm font-semibold text-white dark:text-[#0F1419] hover:opacity-90 transition"
          >
            <Check className="h-4 w-4" />
            <span>{hasPin ? 'পিন পরিবর্তন' : 'পিন সেভ করুন'}</span>
          </button>
        </form>
        {pinError && (
          <p className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400">
            {pinError}
          </p>
        )}
      </section>
    </div>
  );
};
