export type GridSize = 3 | 4 | 5;

export type TabKey = 'lock' | 'pattern' | 'settings' | 'apk';

export type AutoLockDelay = 0 | 30 | 60 | 300; // seconds (0 = instant on tab hide/manual)

export type MaxAttempts = 3 | 5 | 10;

export interface PatternSettings {
  gridSize: GridSize;
  stealthMode: boolean;
  vibration: boolean;
  sound: boolean;
  maxAttempts: MaxAttempts;
  lockoutSeconds: number;
  autoLockDelay: AutoLockDelay;
  theme: 'dark' | 'light';
}

export interface AttemptRecord {
  id: string;
  timestamp: number;
  success: boolean;
  method: 'pattern' | 'pin';
  nodeCount?: number;
}

export interface VaultNote {
  id: string;
  title: string;
  body: string;
  updatedAt: number;
}

export interface ApkExportConfig {
  appName: string;
  packageName: string;
  accentHex: string;
  targetSdk: 28 | 33;
  minSdk: 21 | 23 | 28;
  includeBackupPin: boolean;
}

export interface StoredLockState {
  patternHash: string | null;
  patternSalt: string;
  patternLength: number;
  patternPreview: number[]; // only kept in memory or optionally cleared; we keep in-app only for strength check on setup
  pinHash: string | null;
  pinSalt: string;
  hasPin: boolean;
  settings: PatternSettings;
  attempts: AttemptRecord[];
  notes: VaultNote[];
  failedStreak: number;
  lockoutUntil: number | null;
  apkConfig: ApkExportConfig;
}
