// ภารกิจรายวัน: เลือกจากสิ่งที่ผู้เล่นคนนั้นยังอ่อน ไฟล์นี้ไม่ยุ่งกับภาพหรือ UI ตรวจด้วย tests/missions.test.js
import { SKILLS, SKILL, SUB, SUBSTANCES, CLASSES, consumes } from './chem.js';

/** มอนสเตอร์แต่ละหมู่อยู่เขตไหน ใช้นำทาง */
export const CLASS_ZONE = { alkane: 'hydro', alkene: 'hydro', alcohol: 'alcohol', acid: 'acid', ester: 'ester', amine: 'ester' };

export const today = (d = new Date()) => d.toLocaleDateString('sv-SE'); // วันที่ตามเวลาเครื่อง เช่น 2027-01-05

const reactants = (skill) => [...new Set(skill.recipes.flatMap(consumes))];
const unlocked = (skill, level) => skill.recipes.some((r) => r.in.every((id) => SUB[id].level <= level));
const lowest = (list, score, rnd) => { const min = Math.min(...list.map(score)), best = list.filter((x) => score(x) === min); return best[Math.floor(rnd() * best.length)]; };

/** คะแนนความคล่องต่อหมู่: โจมตีแพ้ทางถูก +1, ผสมไม่เกิดปฏิกิริยาหรือเลือกฝั่งผลิตภัณฑ์ -1 การเผาไหม้ไม่นับเพราะใช้ได้กับทุกหมู่ */
export function mastery(log) {
  const out = Object.fromEntries(Object.keys(CLASSES).map((c) => [c, 0])), byName = Object.fromEntries(Object.entries(CLASSES).map(([c, x]) => [x.name, c]));
  for (const e of log) {
    const c = byName[e.target];
    if (!c || !e.mix || e.skill === SKILL.combustion.rxn) continue;
    if (!e.ok || e.mult === 0.5) out[c]--; else if (e.mult === 2) out[c]++;
  }
  return out;
}

/** สร้างภารกิจ 3 ข้อของวัน: ฝึกหมู่ที่อ่อนที่สุด, ค้นพบหรือใช้ปฏิกิริยาที่ใช้น้อยที่สุด, ตอบคำถามทบทวน */
export function makeDaily({ level, known, log }, date, rnd = Math.random) {
  const open = [...new Set(SUBSTANCES.filter((s) => s.cls && s.level <= level).map((s) => s.cls))], score = mastery(log);
  const cls = log.length ? lowest(open, (c) => score[c], rnd) : 'alkene';
  const ready = SKILLS.filter((s) => s.id !== 'combustion' && unlocked(s, level)), other = ready.filter((s) => !reactants(s).includes(cls)), pool = other.length ? other : ready;
  const fresh = pool.filter((s) => !known[s.id]);
  const second = fresh.length ? { kind: 'find', skill: fresh[Math.floor(rnd() * fresh.length)].id, n: 1 } : { kind: 'use', skill: lowest(pool, (s) => known[s.id], rnd).id, n: 3 };
  return { date, seen: false, track: -1, list: [{ kind: 'hit', cls, n: 5 }, second, { kind: 'review', n: 3 }].map((m) => ({ ...m, have: 0 })) };
}

export const isDone = (m) => m.have >= m.n;
export const allDone = (daily) => daily.list.every(isDone);

const counts = {
  hit: (m, e) => e.type === 'cast' && e.cls === m.cls && e.mult === 2 && e.skill !== 'combustion',
  use: (m, e) => e.type === 'cast' && e.skill === m.skill && e.mult === 2,
  find: (m, e) => e.type === 'cast' && e.skill === m.skill,
  review: (m, e) => e.type === 'review',
};
/** บันทึกเหตุการณ์ คืนภารกิจที่เพิ่งสำเร็จ */
export function progress(daily, event) {
  const done = [];
  for (const m of daily.list) if (!isDone(m) && counts[m.kind](m, event)) { m.have++; if (isDone(m)) done.push(m); }
  return done;
}

export const missionTitle = (m) => ({
  hit: () => `โจมตีแพ้ทาง${CLASSES[m.cls].name} ${m.n} ครั้ง`,
  use: () => `ใช้${SKILL[m.skill].name}แบบแพ้ทาง ${m.n} ครั้ง`,
  find: () => 'ค้นพบปฏิกิริยาใหม่จากคำใบ้',
  review: () => `ตอบคำถามทบทวนถูก ${m.n} ข้อ`,
}[m.kind]());
export const missionDetail = (m) => ({
  hit: () => `มองหามอนสเตอร์ที่มี${CLASSES[m.cls].group} แล้วใช้ปฏิกิริยาที่หมู่นี้เป็นสารตั้งต้น ไม่นับการเผาไหม้`,
  use: () => `${SKILL[m.skill].rxn} ต้องใช้กับมอนสเตอร์ที่มีหมู่ฟังก์ชันของสารตั้งต้น`,
  find: () => SKILL[m.skill].hint,
  review: () => 'คำถามมาจากปฏิกิริยาที่ค้นพบแล้ว เริ่มจากเรื่องที่เคยตอบผิด',
}[m.kind]());

/** รางวัลของภารกิจ: ผลึกของหมู่ที่ฝึก หรือ EXP เมื่อทบทวน */
export function reward(m) {
  if (m.kind === 'review') return { xp: 80, crystals: {} };
  const list = m.kind === 'hit' ? [m.cls] : reactants(SKILL[m.skill]);
  return { xp: 0, crystals: Object.fromEntries(list.map((c) => [c, list.length > 1 ? 2 : 3])) };
}
/** หมู่ที่ควรไปหาเพื่อทำภารกิจ */
export const missionClass = (m) => (m.kind === 'review' ? null : m.kind === 'hit' ? m.cls : reactants(SKILL[m.skill])[0]);

/** เลือกปฏิกิริยามาทบทวน: ที่ตอบผิดบ่อยกว่าตอบถูกมาก่อน และไม่ถามซ้ำข้อที่เพิ่งถาม */
export function pickReview({ known, log }, last, rnd = Math.random) {
  const list = SKILLS.filter((s) => known[s.id]); if (!list.length) return null;
  const score = Object.fromEntries(list.map((s) => [s.rxn, 0]));
  for (const e of log) if (e.quiz && e.skill in score) score[e.skill] += e.ok ? 1 : -2;
  const rest = list.filter((s) => s.id !== last);
  return lowest(rest.length ? rest : list, (s) => score[s.rxn], rnd).id;
}
