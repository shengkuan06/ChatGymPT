// qa independent T-17 check: brute force vs SPEC §6.1 pseudocode written by qa, plus the §14 table rows.
import { pathToFileURL } from 'node:url';
const root = process.argv[2];
const { sessionLength } = await import(pathToFileURL(root + '/src/safety/sessionLength.ts').href);
const { estimateSeconds } = await import(pathToFileURL(root + '/src/plan/duration.ts').href);
let fail = 0, n = 0; const is = (c: boolean, m: string, quiet = false) => { n++; if (!c || !quiet) console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const P = (o: any) => ({ usualDuration: '10-20', activityLevel: '1-2', ageBand: '70-79', fellPast12m: false, doctorCleared: false, screening: { heartCondition: false, chestPain: false, dizziness: false, recentSurgery: false }, ...o });
const yes = (k: string) => ({ heartCondition: false, chestPain: false, dizziness: false, recentSurgery: false, [k]: true });
// §14 table rows
let r = sessionLength(P({ usualDuration: '20-30', ageBand: '80+' })); is(r.defaultMinutes === 10 && r.cap === 10 && r.options.join() === '5,10', `§14 usual 20-30 + 80+ -> ${r.defaultMinutes}, options [${r.options}]`);
r = sessionLength(P({ usualDuration: '30+', screening: yes('chestPain') })); is(r.defaultMinutes === 5 && r.options.join() === '5', `§14 usual 30+ + screening yes -> ${r.defaultMinutes}, options [${r.options}]`);
r = sessionLength(P({ usualDuration: '30+', activityLevel: 'none' })); is(r.defaultMinutes === 5 && r.suggested === 5, `§14 0 days + usual 30+ -> ${r.defaultMinutes}`);
r = sessionLength(P({ usualDuration: '30+', screening: yes('dizziness'), doctorCleared: true })); is(r.cap === 15 && r.defaultMinutes === 15, 'doctor cleared lifts the screening cap');
r = sessionLength(P({ usualDuration: '30+', fellPast12m: true })); is(r.cap === 10 && r.defaultMinutes === 10, 'fall -> cap 10');
r = sessionLength(P({ usualDuration: '30+', fellPast12m: true, ageBand: '80+', screening: yes('heartCondition') })); is(r.cap === 5, 'fall + 80+ + screening -> cap 5 (strictest wins)');
// brute force: my own SPEC §6.1 implementation
const DUR = ['none', '<10', '10-20', '20-30', '30+'], ACT = ['none', '1-2', '3+'], AGE = ['60-69', '70-79', '80+'];
const SCR = [{}, ...['heartCondition', 'chestPain', 'dizziness', 'recentSurgery'].map(k => ({ [k]: true }))];
for (const usualDuration of DUR) for (const activityLevel of ACT) for (const ageBand of AGE) for (const fellPast12m of [false, true]) for (const s of SCR) for (const doctorCleared of [false, true]) {
  const screening = { heartCondition: false, chestPain: false, dizziness: false, recentSurgery: false, ...s };
  const flag = Object.values(screening).some(Boolean) && !doctorCleared;
  let sug = ({ none: 5, '<10': 5, '10-20': 10, '20-30': 15, '30+': 15 } as any)[usualDuration]; if (activityLevel === 'none') sug = 5;
  let cap = 15; if (ageBand === '80+' || fellPast12m) cap = 10; if (flag) cap = 5;
  const got = sessionLength({ usualDuration, activityLevel, ageBand, fellPast12m, screening, doctorCleared });
  const tag = JSON.stringify({ usualDuration, activityLevel, ageBand, fellPast12m, s, doctorCleared });
  is(got.suggested === sug && got.cap === cap && got.defaultMinutes === Math.min(sug, cap) && got.options.join() === [5, 10, 15].filter(m => m <= cap).join() && got.options.includes(got.defaultMinutes) && got.options.every((o: number) => o <= cap), tag, true);
}
console.log(`brute force: ${5 * 3 * 3 * 2 * 5 * 2} combos checked`);
// estimateSeconds
is(estimateSeconds([{ exerciseId: 'breathing', reps: 1 }, { exerciseId: 'arm_raise', reps: 8 }, { exerciseId: 'breathing', reps: 1 }]) === 60 + (8 * 4 + 20) + 60, 'breathing + arm_raise 8 + breathing = 172 s');
is(estimateSeconds([{ exerciseId: 'seated_march', reps: 14 }]) === 14 * 2 + 20, 'seated_march 14 = 48 s');
is(estimateSeconds([{ exerciseId: 'sit_to_stand', reps: 6 }, { exerciseId: 'bicep_curl', reps: 10 }]) === (30 + 20) + (30 + 20), 'sit_to_stand 6 + bicep 10 = 100 s');
is(estimateSeconds([{ exerciseId: 'nope', reps: 1 }]) === Infinity, 'unknown id -> Infinity (fails any limit)');
is(estimateSeconds([]) === 0, 'empty -> 0');
const noBreath = estimateSeconds([{ exerciseId: 'arm_raise', reps: 8 }]);
console.log(`info: a plan without breathing items gets no 60+60 s warm-up/cool-down added (${noBreath} s for arm_raise 8). CONTRACT §4.1 reading; flag for T-30 validator.`);
console.log(fail ? `RESULT: ${fail} FAIL of ${n}` : `RESULT: all ok (${n} checks)`); process.exit(fail ? 1 : 0);
