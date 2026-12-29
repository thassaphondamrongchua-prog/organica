// เควสจาก NPC ในโรงเตี๊ยม: 11 ปฏิกิริยา ปฏิกิริยาละเควส และบอสปิดท้าย ไฟล์นี้ไม่ยุ่งกับภาพหรือ UI ตรวจด้วย tests/quests.test.js
import { SKILL, CLASSES, SUB, consumes } from './chem.js';
import { CLASS_ZONE } from './missions.js';

/** ชื่อ NPC มาจากคำนำหน้าที่บอกจำนวนคาร์บอนใน IUPAC: เมท 1, เอท 2, โพรพ 3, บิวท 4 */
export const NPCS = {
  meth: { name: 'เมทัส', role: 'เจ้าของโรงเตี๊ยม', carbon: 1, hello: 'ยินดีต้อนรับสู่โรงเตี๊ยมขวดก้นกลม ข้าชื่อเมทัส ขึ้นต้นด้วย “เมท” เพราะมีคาร์บอนแค่หนึ่งเดียว เหมือนมีเทน' },
  eth: { name: 'เอทิลา', role: 'บรรณารักษ์', carbon: 2, hello: 'ชื่อข้าขึ้นต้นด้วย “เอท” แปลว่าคาร์บอนสองอะตอม อย่างเอทานอลหรือเอทีน อยากทบทวนก่อนออกเดินทางไหม' },
  prop: { name: 'โพรพา', role: 'ช่างอุปกรณ์', carbon: 3, hello: '“โพรพ” คือคาร์บอนสามอะตอม จำง่ายเพราะมอนสเตอร์ในทุ่งแรกก็ขึ้นต้นด้วยโพรพทั้งนั้น ให้ข้าดูอุปกรณ์ไหม' },
  but: { name: 'บิวทัน', role: 'นายพราน', carbon: 4, hello: 'ข้าบิวทัน คาร์บอนสี่อะตอมตามชื่อ ข้าเดินมาแล้วทุกเขต ถ้าติดปฏิกิริยาไหนมาถามร่องรอยได้' },
};

const q = (id, npc, zone, level, skill, n, gift, title, story, aim) => ({ id, npc, zone, level, goal: { kind: 'use', skill, n }, gift, title, story, aim });
export const QUESTS = [
  q('q1', 'meth', 'hydro', 1, 'bromination', 3, 'wand', 'สีน้ำตาลแดงที่หายไป', 'ขวดโบรมีนในห้องใต้ดินซีดลงทุกคืน ข้าว่ามีสารที่มีพันธะคู่ลอยมาจากทุ่ง ลองใช้โบรมีนกับมันดู ถ้าสีจางหายก็แปลว่าใช่', 'แยกแอลคีนออกจากแอลเคนด้วยการฟอกจางสีโบรมีน'),
  q('q2', 'prop', 'hydro', 1, 'substitution', 3, 'goggles', 'แสงปลุกสารเฉื่อย', 'แอลเคนในทุ่งไม่ยอมทำปฏิกิริยากับอะไรเลยในที่มืด ลองพกแสง UV ไปด้วย จากนั้นกลับมาเล่าว่าได้แก๊สอะไรออกมา', 'เห็นว่าแอลเคนเกิดการแทนที่ได้เมื่อมีแสง'),
  q('q3', 'eth', 'hydro', 1, 'hydration', 3, 'coat', 'น้ำหนึ่งโมเลกุล', 'ตำราหน้านี้ขาดไป เหลือแค่ว่าแอลคีนรวมกับน้ำแล้วได้แอลกอฮอล์ แต่ไม่บอกว่าต้องใช้ตัวเร่งอะไร ช่วยไปหาคำตอบให้ที', 'เตรียมแอลกอฮอล์จากแอลคีนโดยมีกรดเป็นตัวเร่ง'),
  q('q4', 'but', 'alcohol', 2, 'alkoxide', 3, 'gloves', 'ฟองแรกจากบึง', 'ที่บึงไฮดรอกซิลมีโมเลกุลหน้าตาคล้ายน้ำ แต่มีสายคาร์บอนติดมาด้วย โยนโซเดียมชิ้นเล็กเข้าไป แล้วดูฟองให้ดี', 'ทดสอบหมู่ –OH ด้วยโซเดียมและระบุแก๊สที่เกิด'),
  q('q5', 'prop', 'hydro', 2, 'hydrogenation', 3, 'coat', 'เติมให้อิ่มตัว', 'โล่ของข้าต้องใช้โครงคาร์บอนที่มีแต่พันธะเดี่ยว ช่วยเปลี่ยนพันธะคู่ในทุ่งให้เป็นพันธะเดี่ยว อย่าลืมว่าต้องมีผิวโลหะช่วย', 'เปลี่ยนแอลคีนเป็นแอลเคนด้วย H2 และ Ni'),
  q('q6', 'eth', 'hydro', 3, 'baeyer', 3, 'goggles', 'หมึกม่วงของบรรณารักษ์', 'หมึกม่วงของข้าทำจากด่างทับทิม แต่พอเจอแอลคีนก็กลายเป็นตะกอนสีน้ำตาล ไปทำให้เห็นกับตาแล้วกลับมาอธิบายที', 'ใช้ KMnO4 ทดสอบพันธะคู่ และบอกได้ว่าตะกอนคืออะไร'),
  q('q7', 'but', 'acid', 3, 'bicarbonate', 3, 'wand', 'ฟองจากผงขนมปัง', 'หุบเขาคาร์บอกซิลมีแต่กลิ่นเปรี้ยว ข้าโรยผงโซดาลงไปแล้วฟองพุ่งขึ้นมา ฟองนั้นคืออะไรกันแน่', 'แยกกรดคาร์บอกซิลิกจากแอลกอฮอล์ด้วย NaHCO3'),
  q('q8', 'meth', 'acid', 3, 'esterification', 3, 'gloves', 'กลิ่นหอมจากของเปรี้ยว', 'แขกถามหาน้ำหอมกลิ่นผลไม้ ข้ามีแต่กรดกับแอลกอฮอล์ในห้องเก็บของ เจ้าทำให้มันหอมได้ใช่ไหม', 'เตรียมเอสเทอร์จากกรดกับแอลกอฮอล์'),
  q('q9', 'prop', 'ester', 4, 'saponification', 3, 'wand', 'สบู่ก้อนแรก', 'มือข้าเปื้อนน้ำมันทั้งวัน ถ้าเอาเอสเทอร์ไปต้มกับเบสได้สำเร็จ ข้าจะมีสบู่ใช้ไปทั้งปี', 'อธิบายหลักการทำสบู่จากเอสเทอร์กับ NaOH'),
  q('q10', 'eth', 'ester', 4, 'hydrolysis', 3, 'goggles', 'อ่านสมการย้อนกลับ', 'ลูกศรในสมการเอสเทอร์มีสองทิศ เจ้าเดินไปทางขวามาแล้ว คราวนี้ลองเดินกลับทางซ้ายดูบ้าง', 'แยกเอสเทอร์กลับเป็นกรดกับแอลกอฮอล์'),
  q('q11', 'but', 'ester', 4, 'amidation', 3, 'gloves', 'โซ่ที่เหมือนโปรตีน', 'ในสวนมีโมเลกุลที่มีไนโตรเจนซ่อนอยู่ จับมันเชื่อมกับกรดให้ได้ แล้วเจ้าจะเห็นพันธะแบบเดียวกับในกล้ามเนื้อของเราเอง', 'เชื่อมกรดกับเอมีนเป็นพันธะเอไมด์'),
  { id: 'q12', npc: 'meth', zone: 'boss', level: 6, goal: { kind: 'boss', n: 1 }, gift: 'coat', title: 'ไคเมราสี่หมู่ฟังก์ชัน', story: 'มันมีสี่ร่าง แต่ละร่างมีหมู่ฟังก์ชันคนละแบบ ไม่มีสูตรเดียวที่ชนะมันได้ เจ้าต้องอ่านโครงสร้างใหม่ทุกครั้งที่มันเปลี่ยนร่าง', aim: 'เลือกปฏิกิริยาให้ตรงกับหมู่ฟังก์ชันที่เปลี่ยนไป' },
];
export const QUEST = Object.fromEntries(QUESTS.map((x) => [x.id, x]));

/** สถานะ: locked เลเวลไม่ถึง, open รับได้, active กำลังทำ, ready ทำครบรอส่ง, done ส่งแล้ว */
export function questState(save, x) {
  if (save.quest?.id === x.id) return save.quest.have >= x.goal.n ? 'ready' : 'active';
  if (save.quests[x.id]) return 'done';
  return save.settings.unlockAll || save.level >= x.level ? 'open' : 'locked';
}
export const current = (save) => (save.quest && QUEST[save.quest.id]) || null;
export const nextQuest = (save) => QUESTS.find((x) => questState(save, x) === 'open') || null;

/** รับเควสได้ทีละหนึ่ง รวมเควสที่เคยส่งแล้ว (ฝึกซ้ำ) */
export function accept(save, id) {
  if (!QUEST[id] || questState(save, QUEST[id]) === 'locked' || save.quest) return false;
  save.quest = { id, have: 0 }; return true;
}
const counts = { use: (g, e) => e.type === 'cast' && e.skill === g.skill && e.mult === 2, boss: (g, e) => e.type === 'boss' };
/** บันทึกเหตุการณ์ คืน 'step' เมื่อคืบหน้า 'ready' เมื่อครบพอดี */
export function advance(save, event) {
  const x = current(save); if (!x || save.quest.have >= x.goal.n || !counts[x.goal.kind](x.goal, event)) return null;
  save.quest.have++; return save.quest.have >= x.goal.n ? 'ready' : 'step';
}

export const goalText = (x) => (x.goal.kind === 'boss' ? 'ล้มไคเมรา 1 ครั้ง' : `ใช้${SKILL[x.goal.skill].rxn}กับมอนสเตอร์ที่แพ้ทาง ${x.goal.n} ครั้ง`);
/** คำใบ้คู่สารและภาวะ ไม่บอกคำตอบตรง ๆ จนกว่าจะค้นพบเอง */
export const goalHint = (x, known) => (x.goal.kind === 'boss' ? 'อ่านสูตรเหนือหัวมันใหม่ทุกครั้งที่เปลี่ยนร่าง' : known[x.goal.skill] ? `ใช้ ${SKILL[x.goal.skill].recipes[0].in.map((i) => SUB[i].name).join(' กับ ')}` : SKILL[x.goal.skill].hint);

const classesOf = (x) => (x.goal.kind === 'boss' ? ['alkene', 'alcohol', 'acid', 'ester'] : [...new Set(SKILL[x.goal.skill].recipes.flatMap(consumes))]);
/** หมู่ที่ต้องตามหาในเขตของเควส (บางปฏิกิริยามีสารตั้งต้นสองหมู่ อยู่คนละเขต) */
export const questClass = (x) => (x.goal.kind === 'boss' ? null : classesOf(x).find((c) => CLASS_ZONE[c] === x.zone));
/** รางวัลครั้งแรกได้อุปกรณ์ ทำซ้ำได้ครึ่งหนึ่งและไม่มีอุปกรณ์ */
export function questReward(x, again) {
  const list = classesOf(x), n = again ? 1 : list.length > 1 ? 2 : 4;
  return { xp: Math.round((70 + 30 * x.level) / (again ? 2 : 1)), crystals: Object.fromEntries(list.map((c) => [c, n])), item: again ? null : { slot: x.gift, cls: list[0], rar: x.goal.kind === 'boss' ? 2 : 1, lv: x.level } };
}
/** ส่งเควส คืนรางวัลที่ได้ (ผู้เรียกเป็นคนใส่ EXP และอุปกรณ์) */
export function turnIn(save, at = new Date().toISOString()) {
  const x = current(save); if (!x || questState(save, x) !== 'ready') return null;
  const again = !!save.quests[x.id], r = questReward(x, again);
  for (const [c, n] of Object.entries(r.crystals)) save.crystals[c] += n;
  if (!again) save.quests[x.id] = at;
  save.quest = null; return { ...r, quest: x, again };
}
export const rewardText = (r) => [`EXP ${r.xp}`, ...Object.entries(r.crystals).map(([c, n]) => `ผลึก${CLASSES[c].name} ${n}`)];
