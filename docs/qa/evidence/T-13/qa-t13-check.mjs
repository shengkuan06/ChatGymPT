import { readFileSync } from 'node:fs';
const root = process.argv[2];
const en = JSON.parse(readFileSync(root + '/src/i18n/en.json', 'utf8'));
const contract = readFileSync(root + '/docs/CONTRACT.md', 'utf8');
const spec = readFileSync(root + '/SPEC.md', 'utf8');
const cueBlock = contract.split('export type CueId =')[1].split(';')[0];
const cues = [...cueBlock.matchAll(/'([a-z_0-9]+)'/g)].map(m => m[1]);
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
ok(cues.length === 14, `CONTRACT §6.3 has ${cues.length} CueIds`);
for (const c of cues) ok(typeof en['cue.' + c] === 'string' && en['cue.' + c].length > 0, `cue.${c} present`);
for (const c of cues.filter(c => c.startsWith('range_') || c === 'slow_down')) ok(/^Good!/.test(en['cue.' + c]), `cue.${c} starts with praise (F5)`);
const disc = spec.match(/footer: "([^"]+)"/)[1];
ok(en.disclaimer === disc, 'disclaimer verbatim = SPEC §12');
ok(en['ob.consent.q'] === 'The camera checks your movement. Nothing is recorded or sent.', 'consent text = SPEC §4 screen 14');
const need = ['ob.welcome.body','ob.language.q','ob.name.q','ob.age.q','ob.mobility.q','ob.pain.q','ob.activity.q','ob.usual.q','ob.duration.q','ob.fall.q','ob.health.q','ob.doctor.q','ob.schedule.q','ob.minutes.q','ob.contact.q','ob.telegram.q','ob.consent.q','ob.camera.q','ob.plan.q'];
for (const k of need) ok(k in en, `onboarding question ${k} (SPEC §4)`);
for (const k of ['ageBand:60-69,70-79,80+:age','mobility:independent,aid,seated_only:mobility','pain:neck,shoulder,back,hip,knee,ankle,wrist:pain','activity:none,1-2,3+:activity','usual:walking,taichi,dance,stretching,gardening,swimming,other:usual','duration:none,<10,10-20,20-30,30+:duration','health:heartCondition,chestPain,dizziness,recentSurgery:health']) {
  const [, vals, pre] = k.split(':'); for (const v of vals.split(',')) ok(`ob.${pre}.${v}` in en, `option ob.${pre}.${v}`); }
console.log(fail ? `RESULT: ${fail} FAIL` : 'RESULT: all ok'); process.exit(fail ? 1 : 0);
