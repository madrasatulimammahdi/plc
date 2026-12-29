import React, { useState } from 'react';
import { CheckCircle2, Lock, Plus, Trash2, XCircle } from 'lucide-react';
import type { AttemptRecord, VaultNote } from '../types';
import { toBengaliNum } from '../utils/patternMath';

interface VaultPanelProps {
  isUnlocked: boolean;
  hasPattern: boolean;
  notes: VaultNote[];
  attempts: AttemptRecord[];
  onLockNow: () => void;
  onAddNote: (title: string, body: string) => void;
  onDeleteNote: (id: string) => void;
  onClearAttempts: () => void;
  onGoToSetup: () => void;
}

function formatTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString('bn-BD', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return new Date(ts).toLocaleTimeString();
  }
}

export const VaultPanel: React.FC<VaultPanelProps> = ({
  isUnlocked,
  hasPattern,
  notes,
  attempts,
  onLockNow,
  onAddNote,
  onDeleteNote,
  onClearAttempts,
  onGoToSetup,
}) => {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [adding, setAdding] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !body.trim()) return;
    onAddNote(title.trim() || 'শিরোনামহীন নোট', body.trim());
    setTitle('');
    setBody('');
    setAdding(false);
  };

  return (
    <div className="space-y-8">
      {/* Protected Private Notes Section */}
      <section className="rounded-2xl bg-white dark:bg-[#171D25] border border-slate-200 dark:border-slate-800 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              নিরাপদ নোট ভল্ট
            </h2>
            <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
              {!hasPattern
                ? 'শুরু করতে আপনার পছন্দের একটি প্যাটার্ন সেট করুন।'
                : isUnlocked
                ? 'আনলক অবস্থায় আপনি গোপন নোট রাখতে ও দেখতে পারবেন।'
                : 'লক করা আছে — দেখতে বাম/উপরের প্যাডে সঠিক প্যাটার্ন আঁকুন।'}
            </p>
          </div>
          {hasPattern && isUnlocked && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAdding((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D7A6F] dark:bg-[#2DD4BF] px-3.5 py-2 text-xs font-semibold text-white dark:text-[#0F1419] min-h-[40px] hover:opacity-90 transition whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>নতুন নোট</span>
              </button>
              <button
                type="button"
                onClick={onLockNow}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 min-h-[40px] hover:bg-slate-50 dark:hover:bg-slate-800 transition whitespace-nowrap"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>লক করুন</span>
              </button>
            </div>
          )}
          {!hasPattern && (
            <button
              type="button"
              onClick={onGoToSetup}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D7A6F] dark:bg-[#2DD4BF] px-4 py-2 text-xs font-semibold text-white dark:text-[#0F1419] min-h-[44px] hover:opacity-90 transition"
            >
              <span>প্যাটার্ন সেট করুন</span>
            </button>
          )}
        </div>

        {!isUnlocked && hasPattern ? (
          <div className="mt-6 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-[#0F1419]/60 p-8 text-center">
            <Lock className="mx-auto h-7 w-7 text-slate-400 dark:text-slate-500" />
            <p className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-200">
              {toBengaliNum(notes.length)}টি গোপন নোট সুরক্ষিত আছে
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              প্যাটার্ন আঁকলে এখানে আপনার সব তথ্য দেখা যাবে।
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            {adding && (
              <form
                onSubmit={handleSave}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F1419] p-4 space-y-3"
              >
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="নোটের শিরোনাম (যেমন: ওয়াইফাই পাসওয়ার্ড)"
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#171D25] px-3 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] dark:focus:ring-[#2DD4BF]"
                />
                <textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  rows={3}
                  placeholder="আপনার গোপন তথ্য লিখুন (শুধু আপনার ফোনেই সেভ থাকবে)..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#171D25] p-3 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0D7A6F] dark:focus:ring-[#2DD4BF]"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setAdding(false)}
                    className="px-4 py-2 min-h-[40px] text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  >
                    বাতিল
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 min-h-[40px] rounded-lg bg-[#0D7A6F] dark:bg-[#2DD4BF] text-xs font-semibold text-white dark:text-[#0F1419]"
                  >
                    সংরক্ষণ করুন
                  </button>
                </div>
              </form>
            )}

            {notes.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                এখনো কোনো নোট যুক্ত করা হয়নি। “নতুন নোট” বাটনে ট্যাপ করে শুরু করুন।
              </p>
            ) : (
              <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                {notes.map((note) => (
                  <li key={note.id} className="py-3.5 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {note.title}
                      </p>
                      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 whitespace-pre-wrap break-words">
                        {note.body}
                      </p>
                      <p className="mt-1 text-xs text-slate-400 dark:text-slate-500 tabular-nums">
                        আপডেট: {formatTime(note.updatedAt)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteNote(note.id)}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition shrink-0"
                      aria-label="নোট মুছুন"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      {/* Attempt history */}
      <section className="rounded-2xl bg-white dark:bg-[#171D25] border border-slate-200 dark:border-slate-800 p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              সাম্প্রতিক খোলার চেষ্টা
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              সর্বশেষ {toBengaliNum(Math.min(attempts.length, 8))}টি রেকর্ড
            </p>
          </div>
          {attempts.length > 0 && (
            <button
              type="button"
              onClick={onClearAttempts}
              className="text-xs font-medium text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 min-h-[36px] px-2"
            >
              মুছে ফেলুন
            </button>
          )}
        </div>

        {attempts.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
            প্যাটার্ন যাচাই করলে তার ইতিহাস এখানে দেখা যাবে।
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-200 dark:divide-slate-800">
            {attempts.slice(0, 8).map((item) => (
              <li key={item.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                <div className="flex items-center gap-2.5 min-w-0">
                  {item.success ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                  ) : (
                    <XCircle className="h-4 w-4 text-rose-500 shrink-0" />
                  )}
                  <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                    {item.success ? 'সফল আনলক' : 'ভুল চেষ্টা'}
                  </span>
                  <span className="text-slate-400 dark:text-slate-500" aria-hidden="true">·</span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {item.method === 'pin'
                      ? 'ব্যাকআপ পিন'
                      : `প্যাটার্ন (${toBengaliNum(item.nodeCount || 0)} বিন্দু)`}
                  </span>
                </div>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums shrink-0">
                  {formatTime(item.timestamp)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
