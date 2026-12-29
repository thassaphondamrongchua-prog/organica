// ข้อมูลผู้เล่นเก็บในเครื่องเท่านั้น ไม่ส่งออกไปไหนจนกว่าจะกดส่งออกเอง
import { SUBSTANCES, CLASSES } from './chem.js';
import { SLOTS } from './gear.js';
import { TOPICS } from './quiz.js';

const KEY = 'organica.v1';
const fresh = () => ({
  student: null, level: 1, xp: 0, bossDown: false,
  stock: Object.fromEntries(SUBSTANCES.map((s) => [s.id, 8])),
  known: {}, kills: {}, pre: null, post: null, log: [],
  // ranks = ระดับสกิล, practice = สกิลที่ตอบผิดและต้องใช้สำเร็จอีกครั้งก่อนลองใหม่
  ranks: {}, practice: {}, bag: [], fresh: 0,
  crystals: Object.fromEntries(Object.keys(CLASSES).map((c) => [c, 0])),
  gear: Object.fromEntries(Object.keys(SLOTS).map((s) => [s, null])),
  quest: null, quests: {}, met: {}, look: 'f', // เควสที่ถืออยู่ เควสที่ส่งแล้ว และตัวละคร (f หญิง, m ชาย)
  daily: null, days: 0, // ภารกิจของวันนี้ และจำนวนวันที่ทำครบ
  settings: { sound: true, unlockAll: false },
});

export const save = fresh();

export function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (raw) Object.assign(save, raw, Object.fromEntries(['stock', 'settings', 'crystals', 'gear'].map((k) => [k, { ...save[k], ...raw[k] }])));
  } catch { /* ข้อมูลเสียหรือเบราว์เซอร์ปิดการเก็บ: เริ่มใหม่ */ }
}

export function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* เล่นต่อได้แม้บันทึกไม่ได้ */ }
}

export function reset() {
  Object.assign(save, fresh());
  persist();
}

export function record(entry) {
  save.log.push({ t: new Date().toISOString(), ...entry });
  if (save.log.length > 4000) save.log.splice(0, save.log.length - 4000);
}

const cell = (v) => {
  let s = String(v ?? '');
  if (/^[=+\-@]/.test(s)) s = "'" + s; // กันโปรแกรมตารางตีความเป็นสูตร
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};

export function toCSV() {
  const s = save.student || {};
  const room = /^\d+\/\d+$/.test(s.room) ? `ม.${s.room}` : s.room; // กัน Excel แปลง 6/1 เป็นวันที่
  const who = [room, s.no, s.nick], when = (t) => new Date(t).toLocaleString('sv-SE');
  const rows = [['ห้อง', 'เลขที่', 'ชื่อเล่น', 'ประเภท', 'เวลา', 'รายการ', 'ถูก(1)/ผิด(0)', 'รายละเอียด']];
  for (const [label, set] of [['ก่อนเรียน', save.pre], ['หลังเรียน', save.post]]) {
    if (!set) continue;
    set.right.forEach((r, i) => rows.push([...who, label, when(set.t), `${i + 1}. ${TOPICS[i]}`, r ? 1 : 0, `ตอบ ${'กขคง'[set.picks[i]]}`]));
  }
  for (const e of save.log) rows.push(e.quest ? [...who, 'เควส', when(e.t), e.quest, 1, e.step] : e.mission ? [...who, 'ภารกิจรายวัน', when(e.t), e.mission, 1, 'สำเร็จ']
    : e.quiz ? [...who, e.review ? 'คำถามทบทวน' : 'คำถามอัปเกรด', when(e.t), `${e.skill}${e.review ? '' : ` ระดับ ${e.rank}`}: ${e.quiz}`, e.ok ? 1 : 0, `ตอบ ${e.chose}`] : [...who, 'ผสมสาร', when(e.t), `${e.mix.join(' + ')}`, e.ok ? 1 : 0, e.ok ? `${e.skill} ใส่ ${e.target || 'ไม่มีเป้า'} x${e.mult ?? '-'}` : e.kind]);
  return '\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n');
}
