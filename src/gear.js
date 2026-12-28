// อุปกรณ์ ผลึก และการอัปเกรดสกิล ไฟล์นี้ไม่ยุ่งกับภาพหรือ UI จึงตรวจด้วย tests/gear.test.js ได้โดยตรง
import { SKILLS, SKILL, CLASSES, CONDITIONS, COND, MOLECULES, consumes, multiplier } from './chem.js';

// ---------- อุปกรณ์ ----------
export const SLOTS = {
  wand: { name: 'แท่งแก้วคนสาร', stat: 'power', label: (v) => `พลังสกิล +${v}%` },
  coat: { name: 'เสื้อกาวน์', stat: 'hp', label: (v) => `พลังชีวิต +${v}` },
  goggles: { name: 'แว่นนิรภัย', stat: 'guard', label: (v) => `รับดาเมจน้อยลง ${v}%` },
  gloves: { name: 'ถุงมือแล็บ', stat: 'haste', label: (v) => `คูลดาวน์ลดลง ${v}%` },
};
export const RARITY = [
  { name: 'มาตรฐาน', q: 1, color: '#c4cde0', salvage: 1 },
  { name: 'คุณภาพสูง', q: 1.5, color: '#6fc3ff', salvage: 2 },
  { name: 'เกรดวิเคราะห์', q: 2.2, color: '#ffc862', salvage: 4 },
];
export const BAG_MAX = 20;

const round = (x) => Math.round(x * 10) / 10;
const BASE = { wand: (l) => 3 + l, coat: (l) => 6 + 4 * l, goggles: (l) => 2 + 0.6 * l, gloves: (l) => 2 + 0.6 * l };

/** ค่าของอุปกรณ์หนึ่งชิ้น: ค่าหลักตามช่อง และพลังเพิ่มเมื่อโจมตีหมู่ฟังก์ชันของชิ้นนั้น */
export function itemStats(item) {
  const q = RARITY[item.rar].q, main = BASE[item.slot](item.lv) * q;
  return { main: item.slot === 'coat' ? Math.round(main) : round(main), bane: round((2 + 0.6 * item.lv) * q) };
}
export const itemName = (item) => `${SLOTS[item.slot].name}ปราบ${CLASSES[item.cls].name}`;

/** สุ่มอุปกรณ์จากมอนสเตอร์ คืน null เมื่อไม่ดรอป */
export function rollItem(cls, lv, boss, rnd = Math.random) {
  if (!boss && rnd() >= 0.22) return null;
  const slots = Object.keys(SLOTS), r = rnd();
  const rar = boss ? (r < 0.6 ? 2 : 1) : r < 0.05 ? 2 : r < 0.3 ? 1 : 0;
  return { slot: slots[Math.min(slots.length - 1, Math.floor(rnd() * slots.length))], cls, rar, lv };
}

/** รวมค่าจากอุปกรณ์ที่สวมอยู่ */
export function gearTotals(gear) {
  const t = { power: 0, hp: 0, guard: 0, haste: 0, bane: {} };
  for (const item of Object.values(gear)) {
    if (!item) continue;
    const s = itemStats(item);
    t[SLOTS[item.slot].stat] += s.main;
    t.bane[item.cls] = round((t.bane[item.cls] || 0) + s.bane);
  }
  return t;
}

// ---------- ผลึกและการอัปเกรด ----------
export const MAX_RANK = 5;
export const RANK_POWER = 0.15, RANK_HASTE = 0.05;
const COST = [3, 6, 10, 15]; // ผลึกรวมต่อการอัปเกรดจากระดับ 1, 2, 3, 4

const reactants = (skill) => [...new Set(skill.recipes.flatMap(consumes))];

/** ผลึกที่ต้องใช้ มาจากหมู่ที่เป็นสารตั้งต้นของปฏิกิริยานั้นเท่านั้น */
export function upgradeCost(skill, rank) {
  const list = reactants(skill), each = Math.ceil(COST[rank - 1] / list.length);
  return Object.fromEntries(list.map((c) => [c, each]));
}
export const canPay = (crystals, cost) => Object.entries(cost).every(([c, n]) => (crystals[c] || 0) >= n);
export const rankOf = (ranks, id) => ranks[id] || 1;
export const crystalDrop = (boss, lv, rnd = Math.random) => (boss ? 5 : 1 + (rnd() < 0.15 * lv ? 1 : 0));

/** ตัวคูณดาเมจจากระดับสกิลและอุปกรณ์ (ยังไม่รวมแพ้ทาง) */
export const powerScale = (rank, totals, cls) => (1 + RANK_POWER * (rank - 1)) * (1 + (totals.power + (totals.bane[cls] || 0)) / 100);
export const cooldownScale = (rank, totals) => (1 - RANK_HASTE * (rank - 1)) * (1 - totals.haste / 100);

// ---------- คำถามก่อนอัปเกรด ----------
// ภาวะที่ในห้องแล็บจริงอาจเกิดปฏิกิริยาแบบอื่นได้ จึงไม่ใช้เป็นตัวลวง
const UNSURE = { substitution: ['heat'], baeyer: ['acid'], amidation: ['acid'], hydrogenation: ['heat'], combustion: ['acid'] };
const shuffle = (list, rnd) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (list, rnd) => list[Math.floor(rnd() * list.length)];
const side = (s) => s.map(([n, f]) => (n > 1 ? `${n} ` : '') + f).join(' + ');

function build(recipe, q, right, wrong, rnd) {
  const o = shuffle([right, ...shuffle([...new Set(wrong)].filter((x) => x !== right), rnd).slice(0, 3)], rnd);
  return { recipe, q, o, a: o.indexOf(right) };
}
const MAKERS = {
  condition(skill, rnd) {
    const recipe = pick(skill.recipes, rnd), skip = [...recipe.cond, ...(UNSURE[skill.id] || [])];
    return build(recipe, `${side(recipe.l)} → ${side(recipe.r)} ในสมุดปฏิกิริยาใช้ภาวะใด`, COND[recipe.cond[0]].name, CONDITIONS.filter((c) => !skip.includes(c.id)).map((c) => c.name), rnd);
  },
  product(skill, rnd) {
    const recipe = pick(skill.recipes, rnd), [[n, main], ...rest] = recipe.r;
    const inside = [...recipe.l, ...recipe.r].map(([, f]) => f);
    const others = SKILLS.flatMap((s) => s.recipes.map((r) => r.r[0][1])).filter((f) => !inside.includes(f));
    return build(recipe, `${side(recipe.l)} → ${n > 1 ? `${n} ` : ''}[ ? ]${rest.length ? ` + ${side(rest)}` : ''} สารในช่องว่างคือข้อใด`, main, others, rnd);
  },
  target(skill, rnd) {
    // ถามจากสมการ ไม่ถามจากชื่อปฏิกิริยา เพราะบางหมู่ เช่น แอลกอฮอล์กับ KMnO4 เกิดปฏิกิริยาแบบอื่นได้จริง
    const recipe = pick(skill.recipes, rnd), all = Object.values(MOLECULES), hit = (m) => multiplier(skill, recipe, m.cls) === 2;
    return build(recipe, `${side(recipe.l)} → ${side(recipe.r)} มอนสเตอร์โมเลกุลใดมีหมู่ฟังก์ชันเดียวกับสารตั้งต้นอินทรีย์ในสมการนี้ จึงแพ้ทางสกิลนี้`, pick(all.filter(hit), rnd).formula, all.filter((m) => !hit(m)).map((m) => m.formula), rnd);
  },
};

/** คำถามที่ใช้ได้กับปฏิกิริยานี้ การเผาไหม้ใช้ได้กับทุกหมู่จึงถามแพ้ทางไม่ได้ */
export const questionKinds = (skill) => Object.keys(MAKERS).filter((k) => k !== 'target' || reactants(skill).length < 3);

/** สร้างคำถามวัดปฏิกิริยาของสกิลที่จะอัปเกรด */
export function makeQuestion(id, rnd = Math.random, kind) {
  const skill = SKILL[id];
  const k = kind || pick(questionKinds(skill), rnd);
  return { kind: k, ...MAKERS[k](skill, rnd) };
}
