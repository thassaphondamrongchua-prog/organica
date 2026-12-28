// แกนเคมีของเกม: สาร ภาวะ ปฏิกิริยา และกติกาแพ้ทาง
// ไฟล์นี้ไม่ยุ่งกับภาพหรือ UI จึงตรวจด้วย tests/chem.test.js ได้โดยตรง

export const CLASSES = {
  alkane: { name: 'แอลเคน', group: 'พันธะเดี่ยว C–C', color: '#9aa7b8' },
  alkene: { name: 'แอลคีน', group: 'พันธะคู่ C=C', color: '#7fc8a9' },
  alcohol: { name: 'แอลกอฮอล์', group: 'หมู่ไฮดรอกซิล –OH', color: '#6fb6e8' },
  acid: { name: 'กรดคาร์บอกซิลิก', group: 'หมู่คาร์บอกซิล –COOH', color: '#e8796a' },
  ester: { name: 'เอสเทอร์', group: 'หมู่แอลคอกซีคาร์บอนิล –COO–', color: '#f0a35e' },
  amine: { name: 'เอมีน', group: 'หมู่อะมิโน –NH2', color: '#8f8ff0' },
};

// level = เลเวลผู้เล่นที่ปลดล็อกสาร
export const SUBSTANCES = [
  { id: 'methane', name: 'มีเทน', formula: 'CH4', cls: 'alkane', key: '1', level: 1, color: '#9aa7b8' },
  { id: 'ethene', name: 'เอทีน', formula: 'CH2=CH2', cls: 'alkene', key: '2', level: 1, color: '#7fc8a9' },
  { id: 'ethanol', name: 'เอทานอล', formula: 'C2H5OH', cls: 'alcohol', key: '3', level: 2, color: '#6fb6e8' },
  { id: 'acetic', name: 'กรดเอทาโนอิก', formula: 'CH3COOH', cls: 'acid', key: '4', level: 3, color: '#e8796a' },
  { id: 'ester', name: 'เอทิลเอทาโนเอต', formula: 'CH3COOC2H5', cls: 'ester', key: '5', level: 4, color: '#f0a35e' },
  { id: 'amine', name: 'เมทิลเอมีน', formula: 'CH3NH2', cls: 'amine', key: '6', level: 4, color: '#8f8ff0' },
  { id: 'o2', name: 'ออกซิเจน', formula: 'O2', key: 'q', level: 1, color: '#d9ecf5' },
  { id: 'br2', name: 'โบรมีน', formula: 'Br2', key: 'e', level: 1, color: '#b4502c' },
  { id: 'h2o', name: 'น้ำ', formula: 'H2O', key: 'r', level: 1, color: '#58a6d6' },
  { id: 'h2', name: 'ไฮโดรเจน', formula: 'H2', key: 't', level: 2, color: '#f3f0e4' },
  { id: 'na', name: 'โซเดียม', formula: 'Na', key: 'f', level: 2, color: '#c9ccd2' },
  { id: 'nahco3', name: 'โซเดียมไฮโดรเจนคาร์บอเนต', short: 'โซดา', formula: 'NaHCO3', key: 'g', level: 3, color: '#efe6cf' },
  { id: 'kmno4', name: 'โพแทสเซียมเปอร์แมงกาเนต', short: 'ด่างทับทิม', formula: 'KMnO4', key: 'c', level: 3, color: '#8d3f9c' },
  { id: 'naoh', name: 'โซเดียมไฮดรอกไซด์', short: 'โซดาไฟ', formula: 'NaOH', key: 'v', level: 4, color: '#dfe4ea' },
];

export const CONDITIONS = [
  { id: 'rt', name: 'อุณหภูมิห้อง', short: 'ห้อง', key: '7', color: '#9fb8a0' },
  { id: 'light', name: 'แสง (UV)', short: 'แสง', key: '8', color: '#ffe27a' },
  { id: 'heat', name: 'ความร้อน', short: 'ร้อน', key: '9', color: '#ff8a4c' },
  { id: 'acid', name: 'กรด H2SO4 + ความร้อน', short: 'H2SO4', key: '0', color: '#e2574c' },
  { id: 'ni', name: 'ตัวเร่ง Ni', short: 'Ni', key: '-', color: '#a9b7c6' },
];

const byId = (list) => Object.fromEntries(list.map((x) => [x.id, x]));
export const SUB = byId(SUBSTANCES);
export const COND = byId(CONDITIONS);

const burn = (fuel, l, r) => ({ in: [fuel, 'o2'], cond: ['heat'], l, r });

// สูตรแต่ละแบบ: in = สารสองชนิด, cond[0] = ภาวะหลัก, l/r = สมการ [สัมประสิทธิ์, สูตร]
export const SKILLS = [
  {
    id: 'combustion', name: 'เปลวเผาไหม้', rxn: 'ปฏิกิริยาการเผาไหม้', power: 17, cd: 3, effect: 'burn', color: '#ff8a3c',
    lesson: 'สารอินทรีย์เผาไหม้สมบูรณ์กับออกซิเจน ได้คาร์บอนไดออกไซด์และน้ำ ต้องให้ความร้อนเริ่มต้นก่อน',
    hint: 'สารอินทรีย์เกือบทุกตัวติดไฟได้ ถ้ามีแก๊สที่ช่วยให้ไฟติด',
    recipes: [
      burn('methane', [[1, 'CH4'], [2, 'O2']], [[1, 'CO2'], [2, 'H2O']]),
      burn('ethene', [[1, 'CH2=CH2'], [3, 'O2']], [[2, 'CO2'], [2, 'H2O']]),
      burn('ethanol', [[1, 'C2H5OH'], [3, 'O2']], [[2, 'CO2'], [3, 'H2O']]),
      burn('acetic', [[1, 'CH3COOH'], [2, 'O2']], [[2, 'CO2'], [2, 'H2O']]),
      burn('ester', [[1, 'CH3COOC2H5'], [5, 'O2']], [[4, 'CO2'], [4, 'H2O']]),
      burn('amine', [[4, 'CH3NH2'], [9, 'O2']], [[4, 'CO2'], [10, 'H2O'], [2, 'N2']]),
    ],
  },
  {
    id: 'substitution', name: 'ลำแสงแทนที่', rxn: 'ปฏิกิริยาการแทนที่', power: 30, cd: 5, effect: 'hit', color: '#ffd35c',
    lesson: 'แอลเคนมีแต่พันธะเดี่ยว จึงเกิดการแทนที่ H ด้วย Br เมื่อมีแสง และได้แก๊ส HBr เป็นผลพลอยได้',
    hint: 'แอลเคนเฉื่อยในที่มืด แต่ฮาโลเจนจะเข้าแทนที่ H ได้เมื่อมีพลังงานบางอย่าง',
    recipes: [{ in: ['methane', 'br2'], cond: ['light'], l: [[1, 'CH4'], [1, 'Br2']], r: [[1, 'CH3Br'], [1, 'HBr']] }],
    miss: 'มีเทนกับโบรมีนไม่ทำปฏิกิริยาในที่มืด ต้องมีแสงช่วยแยก Br2 ก่อน',
  },
  {
    id: 'bromination', name: 'พายุโบรมีน', rxn: 'ปฏิกิริยาการเติมโบรมีน', power: 30, cd: 5, effect: 'slow', color: '#c65a30',
    lesson: 'พันธะคู่ของแอลคีนเปิดออกรับ Br2 ได้ทันทีแม้ไม่มีแสง สีน้ำตาลแดงของโบรมีนจึงจางหายไป',
    hint: 'พันธะคู่ทำให้สีน้ำตาลแดงหายไปได้ โดยไม่ต้องใช้แสง',
    recipes: [{ in: ['ethene', 'br2'], cond: ['rt', 'light'], l: [[1, 'CH2=CH2'], [1, 'Br2']], r: [[1, 'CH2BrCH2Br']] }],
    miss: 'เอทีนเติมโบรมีนได้เองที่อุณหภูมิห้อง ไม่ต้องใช้ตัวเร่งหรือความร้อน',
  },
  {
    id: 'hydrogenation', name: 'เกราะอิ่มตัว', rxn: 'ปฏิกิริยาการเติมไฮโดรเจน', power: 26, cd: 7, effect: 'shield', color: '#dfe9f2', produces: ['alkane'],
    lesson: 'แอลคีนรับ H2 โดยมีโลหะ เช่น Ni เป็นตัวเร่ง กลายเป็นแอลเคนซึ่งเป็นสารอิ่มตัว',
    hint: 'เปลี่ยนสารไม่อิ่มตัวให้อิ่มตัว ต้องมีผิวโลหะช่วย',
    recipes: [{ in: ['ethene', 'h2'], cond: ['ni'], l: [[1, 'CH2=CH2'], [1, 'H2']], r: [[1, 'CH3CH3']] }],
    miss: 'การเติม H2 ให้พันธะคู่ต้องมีโลหะเป็นตัวเร่ง',
  },
  {
    id: 'hydration', name: 'คลื่นไฮเดรชัน', rxn: 'ปฏิกิริยาการเติมน้ำ', power: 28, cd: 6, effect: 'push', color: '#4fb0e6', produces: ['alcohol'],
    lesson: 'แอลคีนรับน้ำโดยมีกรดเป็นตัวเร่ง H และ OH เข้าไปคนละฝั่งของพันธะคู่ ได้แอลกอฮอล์',
    hint: 'สร้างแอลกอฮอล์จากแอลคีน โดยมีกรดเป็นตัวเร่ง',
    recipes: [{ in: ['ethene', 'h2o'], cond: ['acid'], l: [[1, 'CH2=CH2'], [1, 'H2O']], r: [[1, 'C2H5OH']] }],
    miss: 'การเติมน้ำให้แอลคีนต้องมีกรดเป็นตัวเร่ง',
  },
  {
    id: 'baeyer', name: 'ม่วงสลายสี', rxn: 'ปฏิกิริยากับ KMnO4', power: 28, cd: 7, effect: 'weaken', color: '#a04fc0', produces: ['alcohol'],
    lesson: 'แอลคีนฟอกจางสีม่วงของ KMnO4 ได้ไดออล และเกิดตะกอนน้ำตาลของ MnO2 ใช้แยกแอลคีนออกจากแอลเคน',
    hint: 'สารละลายสีม่วงใช้ทดสอบหาพันธะคู่',
    recipes: [{ in: ['ethene', 'kmno4'], cond: ['rt'], l: [[3, 'CH2=CH2'], [2, 'KMnO4'], [4, 'H2O']], r: [[3, 'CH2(OH)CH2OH'], [2, 'MnO2'], [2, 'KOH']] }],
    miss: 'แอลคีนฟอกจางสี KMnO4 ได้เองที่อุณหภูมิห้อง',
  },
  {
    id: 'alkoxide', name: 'ประกายโซเดียม', rxn: 'ปฏิกิริยาของแอลกอฮอล์กับโซเดียม', power: 34, cd: 6, effect: 'hit', color: '#ffe9a8',
    lesson: 'โซเดียมเข้าแทนที่ H ของหมู่ –OH ได้โซเดียมเอทอกไซด์และฟองแก๊สไฮโดรเจน',
    hint: 'โลหะว่องไวดึง H ออกจากหมู่ –OH จนเกิดฟองแก๊ส',
    recipes: [{ in: ['ethanol', 'na'], cond: ['rt'], l: [[2, 'C2H5OH'], [2, 'Na']], r: [[2, 'C2H5ONa'], [1, 'H2']] }],
    miss: 'เอทานอลทำปฏิกิริยากับโซเดียมได้เองที่อุณหภูมิห้อง ไม่ควรให้ความร้อน',
  },
  {
    id: 'esterification', name: 'หมอกหอมเอสเทอร์', rxn: 'ปฏิกิริยาเอสเทอริฟิเคชัน', power: 28, cd: 8, effect: 'stun', color: '#f4b45f', produces: ['ester'], rev: true,
    lesson: 'กรดคาร์บอกซิลิกกับแอลกอฮอล์รวมกันโดยมีกรดเป็นตัวเร่ง ได้เอสเทอร์ที่มีกลิ่นหอมและน้ำ เป็นปฏิกิริยาผันกลับได้',
    hint: 'กรดกับแอลกอฮอล์รวมกันเป็นสารกลิ่นหอม โดยมีกรดแก่ช่วยเร่ง',
    recipes: [{ in: ['acetic', 'ethanol'], cond: ['acid'], l: [[1, 'CH3COOH'], [1, 'C2H5OH']], r: [[1, 'CH3COOC2H5'], [1, 'H2O']] }],
    miss: 'กรดกับแอลกอฮอล์รวมกันช้ามาก ต้องมี H2SO4 เป็นตัวเร่งและให้ความร้อน',
  },
  {
    id: 'bicarbonate', name: 'ระเบิดฟองคาร์บอน', rxn: 'ปฏิกิริยาของกรดกับ NaHCO3', power: 26, cd: 6, effect: 'aoe', color: '#e9f3f5',
    lesson: 'กรดคาร์บอกซิลิกทำปฏิกิริยากับ NaHCO3 เกิดฟองแก๊ส CO2 ใช้แยกกรดออกจากแอลกอฮอล์',
    hint: 'หาฟองแก๊ส CO2 จากกรดกับผงที่ใช้ทำขนม',
    recipes: [{ in: ['acetic', 'nahco3'], cond: ['rt', 'heat'], l: [[1, 'CH3COOH'], [1, 'NaHCO3']], r: [[1, 'CH3COONa'], [1, 'H2O'], [1, 'CO2']] }],
    miss: 'กรดกับ NaHCO3 เกิดฟอง CO2 ได้เองที่อุณหภูมิห้อง',
  },
  {
    id: 'hydrolysis', name: 'คมแยกพันธะ', rxn: 'ปฏิกิริยาไฮโดรลิซิสของเอสเทอร์', power: 30, cd: 6, effect: 'chain', color: '#7fd0e0', produces: ['acid', 'alcohol'], rev: true,
    lesson: 'น้ำและกรดแยกเอสเทอร์กลับเป็นกรดคาร์บอกซิลิกกับแอลกอฮอล์ เป็นทิศทางย้อนของเอสเทอริฟิเคชัน',
    hint: 'ทำเอสเทอริฟิเคชันย้อนกลับ โดยเติมสารที่เคยเป็นผลพลอยได้',
    recipes: [{ in: ['ester', 'h2o'], cond: ['acid'], l: [[1, 'CH3COOC2H5'], [1, 'H2O']], r: [[1, 'CH3COOH'], [1, 'C2H5OH']] }],
    miss: 'น้ำแยกเอสเทอร์ได้ช้ามาก ต้องมีกรดเป็นตัวเร่งและให้ความร้อน',
  },
  {
    id: 'saponification', name: 'ฟองสบู่ฟื้นพลัง', rxn: 'ปฏิกิริยาสะพอนิฟิเคชัน', power: 28, cd: 8, effect: 'heal', color: '#f7c6d9', produces: ['alcohol'],
    lesson: 'เอสเทอร์ต้มกับเบส NaOH ได้เกลือของกรดคาร์บอกซิลิกกับแอลกอฮอล์ ถ้าใช้ไขมันหรือน้ำมันจะได้สบู่',
    hint: 'หลักการทำสบู่ คือต้มเอสเทอร์กับเบส',
    recipes: [{ in: ['ester', 'naoh'], cond: ['heat'], l: [[1, 'CH3COOC2H5'], [1, 'NaOH']], r: [[1, 'CH3COONa'], [1, 'C2H5OH']] }],
    miss: 'เอสเทอร์กับ NaOH ต้องให้ความร้อนจึงเกิดได้เร็วพอ และไม่ใช้กรดเป็นตัวเร่ง เพราะกรดจะสะเทินเบส',
  },
  {
    id: 'amidation', name: 'โซ่เอไมด์', rxn: 'ปฏิกิริยาการเกิดเอไมด์', power: 32, cd: 8, effect: 'root', color: '#9d93f5',
    lesson: 'กรดคาร์บอกซิลิกกับเอมีนเมื่อให้ความร้อน เสียน้ำหนึ่งโมเลกุลและเชื่อมกันด้วยพันธะเอไมด์ –CONH– แบบเดียวกับในโปรตีน',
    hint: 'เชื่อมกรดกับเอมีนแบบเดียวกับพันธะในโปรตีน',
    recipes: [{ in: ['acetic', 'amine'], cond: ['heat'], l: [[1, 'CH3COOH'], [1, 'CH3NH2']], r: [[1, 'CH3CONHCH3'], [1, 'H2O']] }],
    miss: 'ที่อุณหภูมิห้องกรดกับเอมีนให้เพียงเกลือ ต้องให้ความร้อนเพื่อไล่น้ำจึงได้เอไมด์',
  },
];
export const SKILL = byId(SKILLS);

// คู่ที่มีคำอธิบายเฉพาะ แต่ไม่ใช่สกิล
const NOTES = [
  [['acetic', 'naoh'], 'กรดกับ NaOH เกิดการสะเทินจริง ได้ CH3COONa กับน้ำ แต่ไม่ใช่สกิลในสมุด'],
  [['acetic', 'na'], 'กรดกับ Na ให้แก๊ส H2 ได้จริง แต่สกิลประกายโซเดียมใช้หมู่ –OH ของแอลกอฮอล์'],
  [['na', 'h2o'], 'Na กับน้ำให้ NaOH และ H2 จริง แต่ไม่มีสารอินทรีย์ในขวด'],
  [['h2', 'o2'], 'H2 กับ O2 ได้น้ำ แต่ไม่มีสารอินทรีย์ในขวด'],
  [['methane', 'kmno4'], 'แอลเคนไม่ฟอกจางสี KMnO4 จึงใช้ทดสอบแยกจากแอลคีนได้'],
  [['ethanol', 'nahco3'], 'แอลกอฮอล์เป็นกรดอ่อนเกินไป จึงไม่เกิดฟองกับ NaHCO3 ใช้ทดสอบแยกจากกรดคาร์บอกซิลิกได้'],
  [['ethanol', 'kmno4'], 'KMnO4 ออกซิไดส์เอทานอลได้จริง แต่ไม่ใช่สกิลในสมุดเล่มนี้'],
  [['methane', 'h2'], 'แอลเคนอิ่มตัวแล้ว ไม่มีพันธะคู่ให้เติม H2'],
  [['methane', 'h2o'], 'แอลเคนไม่มีพันธะคู่ให้เติมน้ำ'],
];

const samePair = (p, a, b) => (p[0] === a && p[1] === b) || (p[0] === b && p[1] === a);

/** ผสมสารสองชนิดภายใต้ภาวะหนึ่ง คืน { ok, skill, recipe } หรือ { ok:false, kind, message } */
export function mix(a, b, cond) {
  if (!a || !b || !cond) return { ok: false, kind: 'incomplete', message: 'เลือกสาร 2 ชนิด และภาวะ 1 อย่าง' };
  let wrongCond = null;
  for (const skill of SKILLS) {
    for (const recipe of skill.recipes) {
      if (!samePair(recipe.in, a, b)) continue;
      if (recipe.cond.includes(cond)) return { ok: true, skill, recipe };
      wrongCond = skill;
    }
  }
  if (wrongCond) {
    const message = wrongCond.miss || 'การเผาไหม้ต้องให้ความร้อนเริ่มต้นก่อน';
    return { ok: false, kind: 'condition', message };
  }
  const note = NOTES.find(([p]) => samePair(p, a, b));
  return { ok: false, kind: 'pair', message: note ? note[1] : 'คู่นี้ไม่อยู่ในสมุดปฏิกิริยา ลองดูหมู่ฟังก์ชันของมอนสเตอร์แล้วเลือกสารใหม่' };
}

/** หมู่ฟังก์ชันที่ปฏิกิริยานี้ใช้เป็นสารตั้งต้น */
export const consumes = (recipe) => recipe.in.map((id) => SUB[id].cls).filter(Boolean);

/** แพ้ทาง: เป็นสารตั้งต้น x2, เป็นผลิตภัณฑ์ x0.5, นอกนั้น x1 */
export function multiplier(skill, recipe, cls) {
  if (consumes(recipe).includes(cls)) return 2;
  if ((skill.produces || []).includes(cls)) return 0.5;
  return 1;
}

/** นับอะตอมจากสูตร เช่น CH2(OH)CH2OH */
export function atoms(formula) {
  const read = (s) => {
    const out = {};
    const re = /([A-Z][a-z]?)(\d*)|\(([^()]*)\)(\d*)/g;
    for (let m; (m = re.exec(s)); ) {
      if (m[1]) out[m[1]] = (out[m[1]] || 0) + Number(m[2] || 1);
      else for (const [k, v] of Object.entries(read(m[3]))) out[k] = (out[k] || 0) + v * Number(m[4] || 1);
    }
    return out;
  };
  return read(formula);
}

export function sideAtoms(side) {
  const out = {};
  for (const [n, f] of side) for (const [k, v] of Object.entries(atoms(f))) out[k] = (out[k] || 0) + n * v;
  return out;
}

/** ใส่ตัวห้อยให้สูตรในข้อความ HTML เช่น CH3COOH, H2SO4 */
export const sub = (text) => text.replace(/([A-Za-z)])(\d+)/g, '$1<sub>$2</sub>');

export function equationHTML(skill, recipe) {
  const side = (s) => s.map(([n, f]) => (n > 1 ? n + ' ' : '') + sub(f)).join(' + ');
  const cond = COND[recipe.cond[0]];
  const over = { rt: '', light: 'แสง', heat: 'ความร้อน', acid: sub('H2SO4') + ', ความร้อน', ni: 'Ni' }[cond.id];
  return `<span class="eq">${side(recipe.l)} <span class="arrow"><i>${over}</i>${skill.rev ? '⇌' : '⟶'}</span> ${side(recipe.r)}</span>`;
}

// มอนสเตอร์แต่ละชนิดใช้โมเลกุลที่ต่างจากสารในมือ นักเรียนจึงต้องอ่านหมู่ฟังก์ชัน ไม่ใช่จำสูตร
export const MOLECULES = {
  propane: { cls: 'alkane', formula: 'CH3CH2CH3', name: 'โพรเพน' },
  propene: { cls: 'alkene', formula: 'CH3CH=CH2', name: 'โพรพีน' },
  propanol: { cls: 'alcohol', formula: 'CH3CH2CH2OH', name: 'โพรแพน-1-ออล' },
  propanoic: { cls: 'acid', formula: 'CH3CH2COOH', name: 'กรดโพรพาโนอิก' },
  methylethanoate: { cls: 'ester', formula: 'CH3COOCH3', name: 'เมทิลเอทาโนเอต' },
  ethylamine: { cls: 'amine', formula: 'CH3CH2NH2', name: 'เอทิลเอมีน' },
};
