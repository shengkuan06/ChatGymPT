import type { EndedBy } from '../types';

// [SAFETY] CONTRACT §6.5 / SPEC §10 table. Pure: ui ticks it with ms since the trigger and sends the action.
// Not linked → ui's sendNotify returns false without sending, and ui logs alertNotSent.
export type FallAlertAction = 'none' | 'send_fall_possible' | 'send_fall_ok' | 'send_fall_no_response';
export interface FallAlertState { possibleSent: boolean; noResponseSent: boolean; resolved: boolean }
export const initialFallAlertState: FallAlertState = Object.freeze({ possibleSent: false, noResponseSent: false, resolved: false });

const POSSIBLE_MS = 10_000;     // lead decision (was 30 s): tell the family sooner
const NO_RESPONSE_MS = 60_000;  // lead decision (was 3 min)

export function stepFallAlert(
  s: FallAlertState, elapsedMs: number, okPressed: boolean,
): { state: FallAlertState; action: FallAlertAction; endedBy?: EndedBy } {
  if (s.resolved) return { state: s, action: 'none' };
  if (okPressed) {
    // Nothing sent yet → resume quietly; otherwise tell the family it was a false alarm.
    return s.possibleSent
      ? { state: { ...s, resolved: true }, action: 'send_fall_ok', endedBy: 'fall_false_alarm' }
      : { state: { ...s, resolved: true }, action: 'none' };
  }
  if (elapsedMs >= NO_RESPONSE_MS) {
    return { state: { ...s, noResponseSent: true, resolved: true }, action: 'send_fall_no_response', endedBy: 'fall_alert' };
  }
  if (elapsedMs >= POSSIBLE_MS && !s.possibleSent) return { state: { ...s, possibleSent: true }, action: 'send_fall_possible' };
  return { state: s, action: 'none' };
}
