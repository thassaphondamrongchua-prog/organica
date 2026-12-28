import test from 'node:test';
import assert from 'node:assert/strict';
import { SKILLS, SKILL, SUB, SUBSTANCES, CLASSES, multiplier } from '../src/chem.js';
import { CLASS_ZONE, today, mastery, makeDaily, progress, isDone, allDone, missionTitle, missionDetail, missionClass, reward, pickReview } from '../src/missions.js';

const seeded = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const memory = {};
globalThis.localStorage = { getItem: (k) => memory[k] ?? null, setItem: (k, v) => { memory[k] = v; } };
const cast = (cls, ok, mult, skill = 'x') => ({ mix: ['a', 'b', 'c'], ok, mult, skill, target: CLASSES[cls].name });

test('วันที่ใช้เวลาของเครื่อง ไม่ใช่ UTC', () => {
  assert.equal(today(new Date(2027, 0, 5, 0, 30)), '2027-01-05');
  assert.equal(today(new Date(2027, 0, 5, 23, 30)), '2027-01-05');
});

test('ภารกิจทุกข้อทำได้จริงที่เลเวลนั้น', () => {
  const rnd = seeded(3);
  for (let level = 1; level <= 8; level++) for (let i = 0; i < 300; i++) {
    const known = Object.fromEntries(SKILLS.filter(() => rnd() < i / 300).map((s) => [s.id, 1 + Math.floor(rnd() * 9)]));
    const d = makeDaily({ level, known, log: i % 2 ? [cast('alkene', true, 2)] : [] }, '2027-01-05', rnd);
    assert.deepEqual(d.list.map((m) => m.kind === 'use' ? 'find' : m.kind), ['hit', 'find', 'review']);
    const [hit, second] = d.list, can = (s) => s.recipes.some((r) => r.in.every((id) => SUB[id].level <= level));
    assert.ok(SKILLS.some((s) => s.id !== 'combustion' && can(s) && s.recipes.some((r) => multiplier(s, r, hit.cls) === 2)), hit.cls);
    assert.ok(can(SKILL[second.skill]) && second.skill !== 'combustion');
    assert.equal(second.kind === 'find', !known[second.skill]);
    for (const m of d.list) { assert.ok(missionTitle(m).length > 8 && missionDetail(m).length > 8); if (m.kind !== 'review') assert.ok(CLASS_ZONE[missionClass(m)]); }
  }
});

test('คนเริ่มเล่นได้ฝึกแอลคีนก่อน ตรงกับคำแนะนำแรกของเกม', () => {
  assert.equal(makeDaily({ level: 1, known: {}, log: [] }, 'd').list[0].cls, 'alkene');
});

test('เลือกหมู่ที่อ่อนที่สุด และไม่นับการเผาไหม้', () => {
  const burn = SKILL.combustion.rxn;
  const log = [cast('alkane', true, 2), cast('alkene', true, 2), cast('alkene', true, 2), cast('alcohol', true, 2), cast('acid', true, 2), cast('acid', false), cast('acid', false), ...Array(9).fill(cast('acid', true, 2, burn))];
  assert.equal(mastery(log).acid, -1);
  for (let i = 0; i < 30; i++) assert.equal(makeDaily({ level: 3, known: {}, log }, 'd').list[0].cls, 'acid');
  assert.notEqual(makeDaily({ level: 2, known: {}, log }, 'd').list[0].cls, 'acid'); // ยังไม่ปลดล็อก
  assert.equal(mastery([{ quiz: 'q', ok: false, skill: 'x' }, { mission: 'm', ok: true }]).alkene, 0);
});

test('นับความคืบหน้าเฉพาะการกระทำที่ตรง และสำเร็จครั้งเดียว', () => {
  const d = { list: [{ kind: 'hit', cls: 'acid', n: 2, have: 0 }, { kind: 'use', skill: 'bicarbonate', n: 1, have: 0 }, { kind: 'review', n: 1, have: 0 }] };
  assert.deepEqual(progress(d, { type: 'cast', skill: 'combustion', cls: 'acid', mult: 2 }), []);
  assert.deepEqual(progress(d, { type: 'cast', skill: 'bicarbonate', cls: 'alkene', mult: 1 }), []);
  assert.deepEqual(progress(d, { type: 'cast', skill: 'bicarbonate', cls: null, mult: null }), []);
  assert.equal(d.list[0].have + d.list[1].have, 0);
  assert.equal(progress(d, { type: 'cast', skill: 'bicarbonate', cls: 'acid', mult: 2 }).length, 1);
  assert.equal(progress(d, { type: 'cast', skill: 'esterification', cls: 'acid', mult: 2 }).length, 1);
  assert.equal(progress(d, { type: 'cast', skill: 'esterification', cls: 'acid', mult: 2 }).length, 0);
  assert.ok(!allDone(d)); progress(d, { type: 'review' }); assert.ok(allDone(d) && d.list.every(isDone));
});

test('รางวัลผลึกตรงกับหมู่ที่ฝึก', () => {
  assert.deepEqual(reward({ kind: 'hit', cls: 'ester' }).crystals, { ester: 3 });
  assert.deepEqual(reward({ kind: 'use', skill: 'esterification' }).crystals, { acid: 2, alcohol: 2 });
  assert.ok(reward({ kind: 'review' }).xp > 0);
});

test('ทบทวน: เริ่มจากเรื่องที่ตอบผิด ไม่ถามซ้ำติดกัน และถามเฉพาะที่ค้นพบแล้ว', () => {
  const known = { bromination: 3, alkoxide: 1, hydration: 1 }, log = [{ quiz: 'q', ok: false, skill: SKILL.alkoxide.rxn }, { quiz: 'q', ok: true, skill: SKILL.bromination.rxn }];
  assert.equal(pickReview({ known, log }), 'alkoxide');
  assert.equal(pickReview({ known, log }, 'alkoxide'), 'hydration');
  assert.equal(pickReview({ known: { bromination: 1 }, log: [] }, 'bromination'), 'bromination');
  assert.equal(pickReview({ known: {}, log: [] }), null);
});

test('CSV แยกคำถามทบทวนกับภารกิจ และเซฟเก่าเปิดได้', async () => {
  memory['organica.v1'] = JSON.stringify({ student: { room: '6/2', no: '3', nick: 'ก' }, level: 2, log: [] });
  const { save, load, record, toCSV } = await import('../src/store.js');
  load(); assert.equal(save.daily, null); assert.equal(save.days, 0);
  record({ quiz: 'โจทย์', skill: 'ปฏิกิริยา', review: true, ok: true, chose: 'แสง' });
  record({ mission: 'โจมตีแพ้ทางกรด 5 ครั้ง', ok: true });
  const rows = toCSV().split('\r\n');
  assert.match(rows.at(-2), /,คำถามทบทวน,.*,ปฏิกิริยา: โจทย์,1,ตอบ แสง$/);
  assert.match(rows.at(-1), /,ภารกิจรายวัน,.*,โจมตีแพ้ทางกรด 5 ครั้ง,1,สำเร็จ$/);
  assert.ok(SUBSTANCES.length);
});
