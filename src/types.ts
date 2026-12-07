// Copied verbatim from docs/CONTRACT.md §1 (SPEC §3). Do not redeclare these elsewhere.
import type { Category } from './exercises/library.js';
export type Lang = 'ms' | 'en' | 'zh' | 'ta';
export type BodyArea = 'neck' | 'shoulder' | 'back' | 'hip' | 'knee' | 'ankle' | 'wrist';
export type AgeBand = '60-69' | '70-79' | '80+';
export type Mobility = 'independent' | 'aid' | 'seated_only';
export type ActivityLevel = 'none' | '1-2' | '3+';
export type UsualExercise = 'walking' | 'taichi' | 'dance' | 'stretching' | 'gardening' | 'swimming' | 'other';
export type UsualDuration = 'none' | '<10' | '10-20' | '20-30' | '30+';
export type SessionMinutes = 5 | 10 | 15;
export type Level = 1 | 2 | 3;
export type Equipment = 'dumbbells' | 'ankle_weights';

export interface Profile {
  name: string;                       // display only, NEVER sent to the AI
  language: Lang;
  ageBand: AgeBand;
  mobility: Mobility;
  painAreas: BodyArea[];
  activityLevel: ActivityLevel;       // days per week
  usualExercise: UsualExercise[];     // empty = none
  usualDuration: UsualDuration;       // minutes per time
  fellPast12m: boolean;
  screening: { heartCondition: boolean; chestPain: boolean; dizziness: boolean; recentSurgery: boolean };
  doctorCleared: boolean;
  schedule: { time: string /* 'HH:MM' */; days: number[] /* 0=Sun */ };
  sessionMinutes: SessionMinutes;
  emergencyContact: { name: string; relationship: string; phone: string; telegramChatId?: number; telegramLinkSig?: string /* T-55; a chatId without it counts as not linked */ };
  cameraConsent: boolean;
  equipment: Equipment[];             // plan D9: weighted moves only when she has them; [] = none
  createdAt: string;                  // ISO 8601
}

export interface RoutineItem { exerciseId: string; reps: number }

export interface Routine {
  items: RoutineItem[];
  message: string;                    // may contain '{name}', filled in on the device
  source: 'ai' | 'default';
  createdAt: string;
  focus?: Category[];                 // plan 3c: categories this session works on; missing on routines saved before it
}

export type EndedBy = 'completed' | 'stopped_pain' | 'stopped_user' | 'help' | 'fall_false_alarm' | 'fall_alert';

export interface SessionLog {
  date: string;                       // 'YYYY-MM-DD'
  startedAt: string; endedAt?: string;
  results: { exerciseId: string; reps: number; target: number; manualReps: number }[];
  endedBy: EndedBy;
  alertNotSent?: boolean;             // an alert was due but Telegram wasn't linked
}

/** One MediaPipe pose landmark. x, y normalised 0..1, y points DOWN. */
export interface Landmark { x: number; y: number; z: number; visibility: number }
/** 33 landmarks in MediaPipe order, or null when no person is detected this frame. */
export type Pose = Landmark[] | null;
