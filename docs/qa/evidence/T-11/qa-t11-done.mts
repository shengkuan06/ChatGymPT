// qa independent checks for exerciseDone (T-11 completion, SPEC §8.2 last bullet)
import { pathToFileURL } from 'node:url';
const root = process.argv[2];
const { exerciseDone } = await import(pathToFileURL(root + '/src/exercises/repCounter.ts').href);
const { LIBRARY, getExercise } = await import(pathToFileURL(root + '/src/exercises/library.ts').href);
let fail = 0; const is = (c: boolean, m: string) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
for (const def of LIBRARY.filter((e: any) => !e.timedSeconds)) for (const lvl of [0, 1, 2]) {
  const target = def.reps[lvl]; const limit = 2 * target * def.secondsPerRep * 1000;
  const d = (reps: number, manual: number, ms: number) => exerciseDone({ reps, manualReps: manual, targetReps: target, elapsedMs: ms, def });
  is(d(0, 0, 0) === null, `${def.id} L${lvl + 1}: start -> null`);
  is(d(target - 1, 0, limit - 1) === null, `${def.id} L${lvl + 1}: one short, just before 2x -> null`);
  is(d(target, 0, 1) === 'reps', `${def.id} L${lvl + 1}: ${target} detected -> reps`);
  is(d(target - 2, 2, 1) === 'reps', `${def.id} L${lvl + 1}: detected + manual = target -> reps`);
  is(d(0, 0, limit) === 'timeout', `${def.id} L${lvl + 1}: 0 reps at 2x expected (${limit} ms) -> timeout`);
  is(d(target, 0, limit + 5000) === 'reps', `${def.id} L${lvl + 1}: reps win over timeout`);
  is(d(target + 3, 1, 1) === 'reps', `${def.id} L${lvl + 1}: over target still reps`);
}
const br = getExercise('breathing');
is(exerciseDone({ reps: 0, manualReps: 0, targetReps: 1, elapsedMs: 59999, def: br }) === null, 'breathing 59.999s -> null');
is(exerciseDone({ reps: 0, manualReps: 5, targetReps: 1, elapsedMs: 1000, def: br }) === null, 'breathing manual taps do not end early');
is(exerciseDone({ reps: 0, manualReps: 0, targetReps: 1, elapsedMs: 60000, def: br }) === 'reps', 'breathing 60s -> reps (never timeout)');
is(exerciseDone({ reps: 0, manualReps: 0, targetReps: 1, elapsedMs: 10 * 60000, def: br }) === 'reps', 'breathing 10 min -> reps');
console.log(fail ? `RESULT: ${fail} FAIL` : 'RESULT: all ok'); process.exit(fail ? 1 : 0);
