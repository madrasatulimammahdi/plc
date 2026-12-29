import type { GridSize } from '../types';

const BENGALI_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBengaliNum(value: number | string): string {
  return String(value).replace(/\d/g, (d) => BENGALI_DIGITS[Number(d)] ?? d);
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x;
}

/**
 * Returns any unvisited intermediate node indices strictly between `from` and `to`
 * on a collinear grid line (matches native Android LockPatternView behavior).
 */
export function getIntermediateNodes(
  from: number,
  to: number,
  gridSize: GridSize,
  visited: Set<number>
): number[] {
  const r1 = Math.floor(from / gridSize);
  const c1 = from % gridSize;
  const r2 = Math.floor(to / gridSize);
  const c2 = to % gridSize;

  const dr = r2 - r1;
  const dc = c2 - c1;
  const steps = gcd(dr, dc);
  if (steps <= 1) return [];

  const stepR = dr / steps;
  const stepC = dc / steps;
  const result: number[] = [];

  for (let i = 1; i < steps; i++) {
    const nr = r1 + stepR * i;
    const nc = c1 + stepC * i;
    const idx = nr * gridSize + nc;
    if (!visited.has(idx)) {
      result.push(idx);
    }
  }
  return result;
}

export function generateSalt(): string {
  const bytes = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function serializePattern(nodes: number[]): string {
  return nodes.join('-');
}

export async function sha256Hex(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const buffer = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Lightweight pure-JS fallback hash (non-secure context only)
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}

export async function hashSecret(secret: string, salt: string): Promise<string> {
  return sha256Hex(`${salt}:${secret}`);
}

export interface PatternStrength {
  score: number; // 0..100
  label: string;
  tier: 'weak' | 'medium' | 'strong';
  knightMoves: number;
  directionChanges: number;
  detail: string;
}

export function analyzePatternStrength(nodes: number[], gridSize: GridSize): PatternStrength {
  if (nodes.length === 0) {
    return { score: 0, label: 'কোনো প্যাটার্ন নেই', tier: 'weak', knightMoves: 0, directionChanges: 0, detail: 'অন্তত ৪টি বিন্দু যুক্ত করুন' };
  }
  let knightMoves = 0;
  let directionChanges = 0;
  let prevDir: [number, number] | null = null;

  for (let i = 1; i < nodes.length; i++) {
    const r1 = Math.floor(nodes[i - 1] / gridSize);
    const c1 = nodes[i - 1] % gridSize;
    const r2 = Math.floor(nodes[i] / gridSize);
    const c2 = nodes[i] % gridSize;
    const dr = r2 - r1;
    const dc = c2 - c1;
    const g = gcd(dr, dc) || 1;
    const curDir: [number, number] = [dr / g, dc / g];

    if ((Math.abs(dr) === 2 && Math.abs(dc) === 1) || (Math.abs(dr) === 1 && Math.abs(dc) === 2)) {
      knightMoves++;
    }
    if (prevDir && (prevDir[0] !== curDir[0] || prevDir[1] !== curDir[1])) {
      directionChanges++;
    }
    prevDir = curDir;
  }

  const maxNodes = gridSize * gridSize;
  const lengthScore = Math.min(48, (nodes.length / Math.min(8, maxNodes)) * 48);
  const turnScore = Math.min(28, directionChanges * 7);
  const knightScore = Math.min(24, knightMoves * 12);
  const score = Math.round(Math.min(100, lengthScore + turnScore + knightScore));

  if (nodes.length < 4 || score < 42) {
    return {
      score,
      label: 'দুর্বল',
      tier: 'weak',
      knightMoves,
      directionChanges,
      detail: 'আরও বিন্দু বা বাঁক যোগ করলে নিরাপত্তা বাড়বে',
    };
  }
  if (score < 72) {
    return {
      score,
      label: 'মাঝারি',
      tier: 'medium',
      knightMoves,
      directionChanges,
      detail: 'সাধারণ ব্যবহারের জন্য ভালো, তবে তির্যক বাঁক আরও নিরাপদ',
    };
  }
  return {
    score,
    label: 'শক্তিশালী',
    tier: 'strong',
    knightMoves,
    directionChanges,
    detail: 'অনুমান করা বেশ কঠিন এবং Android 9 ব্যবহারে চমৎকার',
  };
}

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function triggerHaptic(pattern: number | number[], enabled: boolean): void {
  if (!enabled) return;
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore on unsupported browsers
    }
  }
}

export function playFeedbackSound(
  type: 'dot' | 'unlock' | 'error' | 'saved',
  enabled: boolean
): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);

  if (type === 'dot') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(540, now);
    osc.frequency.exponentialRampToValueAtTime(720, now + 0.045);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.start(now);
    osc.stop(now + 0.06);
  } else if (type === 'unlock' || type === 'saved') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(523.25, now);
    osc.frequency.setValueAtTime(659.25, now + 0.07);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.start(now);
    osc.stop(now + 0.24);
  } else {
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(125, now + 0.16);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.start(now);
    osc.stop(now + 0.2);
  }
}
