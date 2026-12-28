import test from 'node:test';
import assert from 'node:assert/strict';
import { SKILLS, COND, CONDITIONS, CLASSES, MOLECULES, SUBSTANCES, consumes, multiplier, sideAtoms } from '../src/chem.js';
import { SLOTS, RARITY, MAX_RANK, itemStats, itemName, rollItem, gearTotals, upgradeCost, canPay, powerScale, cooldownScale, crystalDrop, makeQuestion, questionKinds } from '../src/gear.js';

// ตัวสุ่มที่ให้ผลซ้ำได้
const seeded = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const memory = {};
globalThis.localStorage = { getItem: (k) => memory[k] ?? null, setItem: (k, v) => { memory[k] = v; } };

test('ผลึกที่ใช้อัปเกรดมาจากหมู่ที่เป็นสารตั้งต้นของปฏิกิริยานั้นเท่านั้น', () => {
  for (const s of SKILLS) {
    const need = new Set(s.recipes.flatMap(consumes));
    let before = 0;
    for (let r = 1; r < MAX_RANK; r++) {
      const cost = upgradeCost(s, r), total = Object.values(cost).reduce((a, b) => a + b, 0);
      assert.deepEqual(new Set(Object.keys(cost)), need, s.id);
      assert.ok(total >= before && total > 0); before = total;
    }
    assert.equal(canPay({}, upgradeCost(s, 1)), false);
    assert.equal(canPay(Object.fromEntries(Object.keys(CLASSES).map((c) => [c, 99])), upgradeCost(s, MAX_RANK - 1)), true);
  }
});

test('คำถามทุกแบบมี 4 ตัวเลือกไม่ซ้ำ และเฉลยอยู่ในตัวเลือก', () => {
  const rnd = seeded(7);
  for (const s of SKILLS) for (const kind of questionKinds(s)) for (let i = 0; i < 200; i++) {
    const q = makeQuestion(s.id, rnd, kind);
    assert.equal(q.o.length, 4, `${s.id} ${kind}: ${q.o}`);
    assert.equal(new Set(q.o).size, 4);
    assert.ok(q.a >= 0 && q.a < 4);
  }
});

test('คำถามภาวะ: เฉลยใช้ได้จริง ตัวลวงใช้ไม่ได้ในเกม', () => {
  const rnd = seeded(11), id = Object.fromEntries(CONDITIONS.map((c) => [c.name, c.id]));
  for (const s of SKILLS) for (let i = 0; i < 100; i++) {
    const q = makeQuestion(s.id, rnd, 'condition');
    q.o.forEach((o, k) => assert.equal(s.recipes[0].cond.includes(id[o]), k === q.a, `${s.id}: ${o}`));
  }
  assert.ok(COND.rt);
});

test('คำถามผลิตภัณฑ์: มีตัวเลือกเดียวที่ทำให้สมการดุล', () => {
  const rnd = seeded(13);
  const parse = (t) => t.split(' + ').map((x) => { const m = /^(?:(\d+) )?(.+)$/.exec(x.trim()); return [Number(m[1] || 1), m[2]]; });
  const same = (a, b) => { try { assert.deepEqual(a, b); return true; } catch { return false; } };
  for (const s of SKILLS) for (let i = 0; i < 200; i++) {
    const q = makeQuestion(s.id, rnd, 'product'), [l, r] = q.q.replace(' สารในช่องว่างคือข้อใด', '').split(' → ');
    q.o.forEach((o, k) => assert.equal(same(sideAtoms(parse(l)), sideAtoms(parse(r.replace('[ ? ]', o)))), k === q.a, `${q.q} ${o}`));
  }
});

test('คำถามแพ้ทาง: เฉลยแรง x2 ตัวลวงไม่ใช่', () => {
  const rnd = seeded(17), byFormula = Object.fromEntries(Object.values(MOLECULES).map((m) => [m.formula, m.cls]));
  for (const s of SKILLS.filter((x) => questionKinds(x).includes('target'))) for (let i = 0; i < 100; i++) {
    const q = makeQuestion(s.id, rnd, 'target');
    q.o.forEach((o, k) => assert.equal(s.recipes.some((r) => multiplier(s, r, byFormula[o]) === 2), k === q.a, `${s.id}: ${o}`));
  }
  assert.ok(!questionKinds(SKILLS.find((s) => s.id === 'combustion')).includes('target'));
});

test('เฉลยกระจายทั้งสี่ตำแหน่ง', () => {
  const rnd = seeded(19), n = [0, 0, 0, 0];
  for (let i = 0; i < 4000; i++) n[makeQuestion(SKILLS[i % SKILLS.length].id, rnd).a]++;
  assert.ok(Math.min(...n) > 850 && Math.max(...n) < 1150, n.join());
});

test('อุปกรณ์: ของหายากกว่าหรือเลเวลสูงกว่าต้องดีกว่าเสมอ', () => {
  for (const slot of Object.keys(SLOTS)) for (let lv = 1; lv <= 6; lv++) for (let rar = 0; rar < RARITY.length; rar++) {
    const a = itemStats({ slot, cls: 'acid', lv, rar });
    assert.ok(itemName({ slot, cls: 'acid' }).length > 5);
    if (rar) assert.ok(a.main > itemStats({ slot, cls: 'acid', lv, rar: rar - 1 }).main);
    if (lv > 1) assert.ok(a.main > itemStats({ slot, cls: 'acid', lv: lv - 1, rar }).main);
  }
});

test('อุปกรณ์ชุดดีที่สุดยังไม่แรงกว่าการเลือกแพ้ทาง', () => {
  // ถ้าของแรงเกิน x2 นักเรียนจะไม่ต้องอ่านหมู่ฟังก์ชัน
  const best = Object.fromEntries(Object.keys(SLOTS).map((slot) => [slot, { slot, cls: 'acid', rar: 2, lv: 6 }])), t = gearTotals(best);
  assert.ok(powerScale(1, t, 'acid') < 2, String(powerScale(1, t, 'acid')));
  assert.ok(t.guard < 30 && t.haste < 30);
  assert.ok(cooldownScale(MAX_RANK, t) > 0.6);
  assert.equal(powerScale(1, gearTotals({ wand: null }), 'acid'), 1);
  assert.equal(cooldownScale(1, gearTotals({})), 1);
});

test('ของดรอป: บอสได้ของดีแน่นอน ตัวธรรมดาได้บ้าง', () => {
  const rnd = seeded(23); let n = 0;
  for (let i = 0; i < 5000; i++) { const x = rollItem('ester', 4, false, rnd); if (x) { n++; assert.equal(x.cls, 'ester'); assert.ok(SLOTS[x.slot]); } }
  assert.ok(n > 900 && n < 1300, String(n));
  for (let i = 0; i < 200; i++) assert.ok(rollItem('acid', 6, true, rnd).rar >= 1);
  assert.ok(crystalDrop(true, 6) > crystalDrop(false, 4));
});

test('เซฟรุ่นเก่าที่ยังไม่มีอุปกรณ์เปิดต่อได้ คะแนนเดิมไม่หาย และ CSV มีผลคำถามอัปเกรด', async () => {
  const pre = { t: '2026-12-28T10:00:00.000Z', picks: Array(10).fill(0), right: Array(10).fill(true), score: 10 };
  memory['organica.v1'] = JSON.stringify({ student: { room: '6/1', no: '7', nick: 'Somying' }, level: 3, xp: 20, stock: { methane: 2 }, known: { bromination: 4 }, kills: { alkene: 5 }, pre, post: null, log: [{ t: pre.t, mix: ['CH4', 'Br2', 'แสง'], ok: true, skill: 'ปฏิกิริยาการแทนที่', target: null, mult: null }], settings: { sound: false } });
  const { save, load, record, toCSV } = await import('../src/store.js');
  load();
  assert.equal(save.level, 3); assert.equal(save.pre.score, 10); assert.equal(save.settings.sound, false);
  assert.equal(Object.keys(save.stock).length, SUBSTANCES.length);
  assert.deepEqual(Object.keys(save.crystals).sort(), Object.keys(CLASSES).sort());
  assert.deepEqual(Object.keys(save.gear).sort(), Object.keys(SLOTS).sort());
  assert.deepEqual(save.bag, []); assert.deepEqual(save.ranks, {}); assert.deepEqual(save.practice, {});
  record({ quiz: 'CH2=CH2 + Br2 ใช้ภาวะใด', skill: 'ปฏิกิริยาการเติมโบรมีน', rank: 2, ok: false, chose: 'แสง (UV)' });
  const rows = toCSV().split('\r\n');
  assert.equal(rows.length, 1 + 10 + 2);
  assert.match(rows.at(-1), /ม\.6\/1,7,Somying,คำถามอัปเกรด,.*ระดับ 2.*,0,ตอบ แสง/);
  assert.match(rows.at(-2), /ผสมสาร/);
});
