import test from 'node:test';
import assert from 'node:assert/strict';
import { SKILLS, SUBSTANCES, CONDITIONS, SUB, CLASSES, MOLECULES, mix, multiplier, atoms, sideAtoms, sub } from '../src/chem.js';
import { PRE, POST, TOPICS } from '../src/quiz.js';

const sum = (...fs) => sideAtoms(fs.map((f) => (Array.isArray(f) ? f : [1, f])));

test('ตัวอ่านสูตรนับอะตอมถูก', () => {
  assert.deepEqual(atoms('CH2(OH)CH2OH'), { C: 2, H: 6, O: 2 });
  assert.deepEqual(atoms('KMnO4'), { K: 1, Mn: 1, O: 4 });
});

test('ทุกสมการดุลทั้งธาตุและจำนวนอะตอม', () => {
  for (const s of SKILLS) for (const r of s.recipes) assert.deepEqual(sideAtoms(r.l), sideAtoms(r.r), `${s.id} ${r.in}`);
});

test('สารในขวดต้องปรากฏเป็นสารตั้งต้นในสมการ', () => {
  for (const s of SKILLS) for (const r of s.recipes) for (const id of r.in)
    assert.ok(r.l.some(([, f]) => f === SUB[id].formula), `${s.id}: ${id}`);
});

test('หมู่ที่ระบุว่าเป็นผลิตภัณฑ์ มีจริงทางขวาของสมการ', () => {
  const pattern = { alkane: /^CH3CH3$/, alcohol: /OH$/, ester: /COOC/, acid: /COOH$/ };
  for (const s of SKILLS) for (const cls of s.produces || [])
    assert.ok(s.recipes[0].r.some(([, f]) => pattern[cls].test(f)), `${s.id} -> ${cls}`);
});

test('ผสมได้ผลเดียวกันไม่ว่าเลือกสารไหนก่อน และหนึ่งสูตรให้สกิลเดียว', () => {
  const found = new Set();
  for (const a of SUBSTANCES) for (const b of SUBSTANCES) for (const c of CONDITIONS) {
    const x = mix(a.id, b.id, c.id), y = mix(b.id, a.id, c.id);
    assert.equal(x.skill?.id, y.skill?.id);
    if (x.ok) found.add(x.skill.id);
    else assert.ok(x.message.length > 5);
    const n = SKILLS.flatMap((s) => s.recipes).filter((r) => r.cond.includes(c.id) && r.in.includes(a.id) && r.in.includes(b.id) && a !== b);
    assert.ok(n.length <= 1);
  }
  assert.equal(found.size, SKILLS.length);
});

test('ทุกหมู่ฟังก์ชันมีสกิลแพ้ทางที่ไม่ใช่การเผาไหม้ และใช้ได้เมื่อสารของหมู่นั้นปลดล็อก', () => {
  for (const cls of Object.keys(CLASSES)) {
    const lv = SUBSTANCES.find((s) => s.cls === cls).level;
    const hit = SKILLS.filter((s) => s.id !== 'combustion' && s.recipes.some((r) => multiplier(s, r, cls) === 2 && r.in.every((i) => SUB[i].level <= lv)));
    assert.ok(hit.length >= 1, `${cls} ที่เลเวล ${lv}`);
    assert.ok(Object.values(MOLECULES).some((m) => m.cls === cls));
  }
});

test('ตัวอย่างแพ้ทาง', () => {
  const m = (a, b, c, cls) => { const r = mix(a, b, c); return multiplier(r.skill, r.recipe, cls); };
  assert.equal(m('acetic', 'ethanol', 'acid', 'acid'), 2);
  assert.equal(m('acetic', 'ethanol', 'acid', 'alcohol'), 2);
  assert.equal(m('acetic', 'ethanol', 'acid', 'ester'), 0.5);
  assert.equal(m('ethene', 'h2o', 'acid', 'alcohol'), 0.5);
  assert.equal(m('methane', 'br2', 'light', 'acid'), 1);
  assert.equal(mix('methane', 'br2', 'rt').kind, 'condition');
});

test('ปุ่มลัดไม่ซ้ำกันและไม่ชนกับปุ่มเดิน', () => {
  const keys = [...SUBSTANCES, ...CONDITIONS].map((x) => x.key);
  assert.equal(new Set(keys).size, keys.length);
  for (const k of 'wasd') assert.ok(!keys.includes(k));
});

test('ข้อสอบ: จำนวนข้อ ตัวเลือก และการกระจายเฉลย', () => {
  for (const set of [PRE, POST]) {
    assert.equal(set.length, TOPICS.length);
    const n = [0, 0, 0, 0];
    for (const x of set) { assert.equal(new Set(x.o).size, 4); n[x.a]++; }
    assert.ok(Math.min(...n) >= 2 && Math.max(...n) <= 3, n.join());
  }
});

test('ข้อสอบ: เฉลยข้อที่คำนวณได้ตรงกับการดุลสมการ และตัวเลือกอื่นไม่ดุล', () => {
  const right = (set, i, make) => set[i].o.forEach((o, k) => {
    const [l, r] = make(o);
    let same = true; try { assert.deepEqual(l, r); } catch { same = false; }
    assert.equal(same, k === set[i].a, `ข้อ ${i + 1} ตัวเลือก ${o}`);
  });
  const pair = (o) => sum(...o.split(' และ '));
  right(PRE, 7, (o) => [sum('C2H5OH', [Number(o), 'O2']), sum([2, 'CO2'], [3, 'H2O'])]);
  right(POST, 7, (o) => [sum('C3H8', [Number(o), 'O2']), sum([3, 'CO2'], [4, 'H2O'])]);
  // ข้อที่มีไอโซเมอร์เป็นตัวลวง ตรวจเฉพาะว่าเฉลยดุล
  const ok = (l, r) => assert.deepEqual(sum(...l), r);
  ok(['CH3COOH', 'C2H5OH'], sum(PRE[3].o[PRE[3].a], 'H2O'));
  ok(['CH3CH2COOH', 'CH3OH'], sum(POST[3].o[POST[3].a], 'H2O'));
  ok(['CH3COOC2H5', 'NaOH'], pair(PRE[4].o[PRE[4].a]));
  ok(['CH3CH2COOCH3', 'NaOH'], pair(POST[4].o[POST[4].a]));
  ok(['CH2=CH2', 'H2O'], sum(PRE[8].o[PRE[8].a]));
  ok(['CH3CH=CHCH3', 'H2O'], sum(POST[8].o[POST[8].a]));
  ok(['CH3COOH', 'CH3NH2'], sum(PRE[9].o[PRE[9].a], 'H2O'));
  ok(['CH3COOH', 'C2H5NH2'], sum(POST[9].o[POST[9].a], 'H2O'));
});

test('ตัวห้อยไม่ไปโดนสัมประสิทธิ์', () => {
  assert.equal(sub('2 H2O'), '2 H<sub>2</sub>O');
});
