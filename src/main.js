import * as THREE from 'three';
import '@fontsource/charm/thai-700.css';
import '@fontsource/charm/latin-700.css';
import '@fontsource/ibm-plex-sans-thai/thai-400.css';
import '@fontsource/ibm-plex-sans-thai/latin-400.css';
import '@fontsource/ibm-plex-sans-thai/thai-600.css';
import '@fontsource/ibm-plex-sans-thai/latin-600.css';
import './style.css';
import { SUBSTANCES, CONDITIONS, SKILLS, SUB, COND, CLASSES, MOLECULES, SKILL, mix, multiplier, sub, equationHTML } from './chem.js';
import { buildWorld, flaskGeometry, height, ZONES, WORLD_R } from './world.js';
import { makeMonster, makePlayer, animatePlayer } from './actors.js';
import { makeFX } from './fx.js';
import { save, load, persist, record } from './store.js';
import { BAG_MAX, RARITY, RANK_POWER, gearTotals, powerScale, cooldownScale, rankOf, rollItem, crystalDrop, itemName } from './gear.js';
import { CLASS_ZONE, today, makeDaily, progress, allDone, isDone, missionTitle, missionClass, reward } from './missions.js';
import { NPCS, QUESTS, QUEST, questState, current, nextQuest, accept, advance, turnIn, goalText, goalHint } from './quests.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadPeople } from './people.js';
import { buildTavern, blob } from './tavern.js';
import { sfx, unlockAudio } from './audio.js';
import * as ui from './ui.js';

load();
const title = ui.showTitle();
const touch = matchMedia('(pointer:coarse)').matches;
const canvas = document.querySelector('#view'), labels = document.querySelector('#labels');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !touch, powerPreference: 'high-performance' });
let ratio = Math.min(devicePixelRatio, touch ? 1.5 : 1.25);
renderer.setPixelRatio(ratio);
renderer.shadowMap.enabled = !touch;
const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 700);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
let tavern;
const broke = () => title.fail(); // โหลดไม่ครบให้ลองใหม่ได้ ไม่ค้างที่หน้าแรก
try {
  addEventListener('error', broke); addEventListener('unhandledrejection', broke);
  await Promise.all([loadPeople(), document.fonts.load('600 40px "IBM Plex Sans Thai"', 'แอลเคน C').catch(() => {})]);
  tavern = await buildTavern();
} catch (e) { title.fail(); throw e; }
const world = buildWorld(touch), { scene, colliders } = world, fx = makeFX(scene);
{
  const env = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = tavern.scene.environment = env; scene.environmentIntensity = 0.5; tavern.scene.environmentIntensity = 0.22;
}
let here = 'tavern'; // ฉากที่ผู้เล่นอยู่: tavern โรงเตี๊ยม หรือ field ทุ่งรอบสถาบัน
const indoors = () => here === 'tavern';

// ---------- ผู้เล่น ----------
let avatar = makePlayer(save.look); tavern.scene.add(avatar);
const shade = blob(); tavern.scene.add(shade);
const P = { pos: new THREE.Vector3(tavern.start.x, 0, tavern.start.z), hp: 100, max: 100, need: 75, face: Math.PI, speed: 0, shield: 0, hurtAt: -99, lock: 0, dead: 0 };
const cooldown = {};
const sel = { subs: [], cond: null };
let target = null, time = 0, playing = false, dirty = true;
const needFor = (l) => 100 + 75 * l; // ราว 6 ตัวต่อเลเวล ให้ได้ฝึกแต่ละหมู่ซ้ำพอ
let worn = gearTotals(save.gear);
function refreshStats(full) {
  worn = gearTotals(save.gear); avatar.userData.dress(save.gear, (i) => CLASSES[i.cls].color);
  P.max = 100 + 15 * (save.level - 1) + worn.hp; P.hp = Math.min(P.hp, P.max); P.need = needFor(save.level); if (full) P.hp = P.max;
}
refreshStats(true);

// ---------- มอนสเตอร์ ----------
const monsters = [];
const SPAWN = [['propane', 'hydro', 3], ['propene', 'hydro', 4], ['propanol', 'alcohol', 5], ['propanoic', 'acid', 5], ['methylethanoate', 'ester', 4], ['ethylamine', 'ester', 3]];
const BOSS_FORMS = ['propene', 'propanol', 'propanoic', 'methylethanoate'];
function addMonster(type, zone, i, n, boss = false) {
  const a = (i / n) * 6.283 + zone.x, r = boss ? 0 : zone.r * (0.3 + 0.4 * ((i * 7) % 5) / 4);
  const home = new THREE.Vector3(zone.x + Math.sin(a) * r, 0, zone.z + Math.cos(a) * r);
  const lv = zone.level, scale = boss ? 2.6 : 0.85, el = document.createElement('div');
  el.className = 'tag'; labels.append(el);
  const g = makeMonster(type, scale); scene.add(g);
  const m = { type, cls: MOLECULES[type].cls, zone, home, pos: home.clone(), g, el, lv, boss, scale, max: boss ? 2400 : 60 + 30 * lv, hp: 0, dmg: boss ? 20 : 5 + 2 * lv, cd: 1, yaw: 0, punch: 0, burn: 0, slow: 0, root: 0, stun: 0, weak: 0, dead: 0, wander: Math.random() * 6, form: 0 };
  m.hp = m.max; monsters.push(m); drawTag(m);
}
let off = 0;
for (const [type, z, n] of SPAWN) { const zone = ZONES.find((x) => x.id === z), total = SPAWN.filter((s) => s[1] === z).reduce((t, s) => t + s[2], 0); if (z !== SPAWN[off - 1]?.[1]) addMonster.k = 0; for (let i = 0; i < n; i++) addMonster(type, zone, addMonster.k++, total); off++; }
addMonster('propene', ZONES.find((z) => z.id === 'boss'), 0, 1, true);

// 3 ตัวแรกของแต่ละหมู่บอกชื่อหมู่ให้ หลังจากนั้นเหลือแต่สูตร นักเรียนต้องอ่านเอง
function drawTag(m) {
  const mol = MOLECULES[m.type], help = (save.kills[m.cls] || 0) < 3;
  m.el.innerHTML = `<b>${sub(mol.formula)}</b>${help ? `<small>${CLASSES[m.cls].name}</small>` : ''}<span class="life"><i></i></span>`;
  m.bar = m.el.querySelector('i'); m.bar.style.width = `${(m.hp / m.max) * 100}%`;
}
function setForm(m, type) {
  m.type = type; m.cls = MOLECULES[type].cls;
  const g = makeMonster(type, m.scale); scene.remove(m.g); g.position.copy(m.g.position); scene.add(g); m.g = g; drawTag(m);
}
const centre = (m) => m.g.position.clone().add(new THREE.Vector3(0, 0.2, 0));

// ---------- ขวดสารให้เก็บ ----------
const pickups = [], pickGeo = flaskGeometry().translate(0, -1.2, 0).scale(0.27, 0.27, 0.27);
function addPickup(x, z, id, n, home) {
  const s = SUB[id], m = new THREE.Mesh(pickGeo, new THREE.MeshStandardMaterial({ color: s.color, emissive: s.color, emissiveIntensity: 0.35, roughness: 0.12, side: THREE.DoubleSide }));
  m.position.set(x, height(x, z) + 1, z); scene.add(m); pickups.push({ m, id, n, home, off: 0 });
}
const usable = () => SUBSTANCES.filter((s) => ui.isUnlocked(s.id));
const randomSub = () => { const l = usable().sort((a, b) => save.stock[a.id] - save.stock[b.id]).slice(0, 6); return l[Math.floor(Math.random() * l.length)].id; };
for (const z of ZONES) for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.4, r = z.r * 0.85; addPickup(z.x + Math.sin(a) * r, z.z + Math.cos(a) * r, SUBSTANCES[(i * 3) % 5].id, 3, true); }

// กล่องอุปกรณ์ สีลำแสงบอกความหายาก
const boxGeo = new THREE.BoxGeometry(0.7, 0.55, 0.55), beamGeo = new THREE.CylinderGeometry(0.16, 0.34, 6, 8, 1, true).translate(0, 3, 0);
function addLoot(x, z, item) {
  const color = RARITY[item.rar].color, m = new THREE.Mesh(boxGeo, new THREE.MeshPhongMaterial({ color, emissive: color, emissiveIntensity: 0.35, flatShading: true }));
  m.add(new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false })));
  m.position.set(x, height(x, z) + 1, z); scene.add(m); pickups.push({ m, item, off: 0 });
}
function takeItem(item, tell = (text, kind) => { sfx.found(); ui.toast(text, kind); }) {
  dirty = true;
  if (!save.gear[item.slot]) { save.gear[item.slot] = item; refreshStats(); tell(`ได้และสวม <b>${itemName(item)}</b> (${RARITY[item.rar].name})`, 'good'); }
  else if (save.bag.length < BAG_MAX) { save.bag.push(item); save.fresh++; tell(`ได้ <b>${itemName(item)}</b> (${RARITY[item.rar].name}) เปิดกระเป๋าเพื่อเทียบกับที่สวมอยู่`, 'good'); }
  else { ui.salvage(item); tell(`กระเป๋าเต็ม แยก ${itemName(item)} เป็นผลึก${CLASSES[item.cls].name}แล้ว`); }
  persist();
}

// ---------- ผสมสาร ----------
const on = {
  pick(id) {
    if (!ui.isUnlocked(id) || save.stock[id] <= 0) return;
    const i = sel.subs.indexOf(id);
    if (i >= 0) sel.subs.splice(i, 1); else { sel.subs.push(id); if (sel.subs.length > 2) sel.subs.shift(); }
    sfx.pick(); dirty = true;
  },
  cond(id) { sel.cond = sel.cond === id ? null : id; sfx.pick(); dirty = true; },
  clear(i) { if (i < 2) sel.subs.splice(i, 1); else sel.cond = null; dirty = true; },
  cast, book: () => ui.showBook(panel), bag: () => ui.showBag(panel), quest: () => { checkDay(); ui.showMissions(panel); }, menu: () => ui.showMenu({ refresh() { dirty = true; }, look: changeLook }), act, home, take,
};
function changeLook() {
  save.look = save.look === 'm' ? 'f' : 'm'; persist(); wearLook();
}
function wearLook() {
  const next = makePlayer(save.look); next.scale.copy(avatar.scale); avatar.parent.add(next); avatar.removeFromParent(); avatar = next; refreshStats();
}

// ---------- เดินทาง: โรงเตี๊ยม <-> ทุ่ง ----------
function enter(place, pos, face) {
  here = place; P.pos.set(pos.x, 0, pos.z); P.face = face; P.speed = 0; cam.yaw = face + Math.PI; cam.pitch = place === 'tavern' ? 0.2 : 0.3; cam.now = 3; target = null; stick.id = null; stick.x = stick.y = 0; keys.clear();
  (place === 'tavern' ? tavern.scene : scene).add(avatar); avatar.scale.setScalar(place === 'tavern' ? 1 : 1.2);
  P.pos.y = place === 'tavern' ? 0 : height(P.pos.x, P.pos.z);
  document.body.classList.toggle('indoors', place === 'tavern'); monsters.forEach((m) => { m.angry = 0; m.el.style.display = 'none'; }); dirty = true;
}
const toTavern = (head = 'โรงเตี๊ยมขวดก้นกลม', text = 'ชั้นล่างของปราสาทสถาบัน', done) => ui.journey(head, text, () => enter('tavern', tavern.start, tavern.start.face), done);
const toCampus = () => ui.journey('ลานสถาบัน', 'เดินไปยังเขตต่าง ๆ รอบปราสาทได้เอง', () => enter('field', { x: 0, z: -20.5 }, 0));
function toZone(x) {
  const z = ZONES.find((k) => k.id === x.zone), l = Math.hypot(z.x, z.z), k = (l - z.r * 0.92) / l;
  ui.journey(z.name, `${x.title}: ${goalText(x)}`, () => enter('field', { x: z.x * k, z: z.z * k }, Math.atan2(z.x, z.z)));
}
function home() {
  if (indoors() || ui.isOpen() || P.dead) return;
  if (time - P.hurtAt < 4) return ui.toast('ยังมีมอนสเตอร์ไล่อยู่ ถอยออกมาสักครู่แล้วค่อยกลับ', 'bad');
  toTavern();
}
const atGate = () => !indoors() && Math.abs(P.pos.x) < 3 && P.pos.z < -21.8;

// ---------- เควสและ NPC ----------
function take(id) {
  const x = QUEST[id];
  if (accept(save, id)) { record({ quest: x.title, step: 'รับเควส' }); persist(); sfx.found(); }
  if (save.quest?.id === id) { ui.hush(); tavern.talk(null); speaker = null; toZone(x); }
}
function questEvent(e) {
  const step = advance(save, e), x = current(save); if (!step) return;
  dirty = true; if (step === 'ready') { record({ quest: x.title, step: 'ทำครบ' }); setTimeout(() => { sfx.found(); ui.toast(`<b>${x.title}</b> ครบแล้ว กลับโรงเตี๊ยมไปหา${NPCS[x.npc].name}`, 'good'); }, 3600); }
}
let speaker = null;
const leave = () => { tavern.talk(null); speaker = null; dirty = true; };
function act() {
  if (ui.isOpen()) return;
  if (atGate()) return toTavern();
  const s = indoors() && tavern.near(P.pos); if (!s) return;
  if (s.id === 'board') return ui.showBoard(panel);
  if (s.id === 'door') return toCampus();
  P.face = Math.atan2(s.x - P.pos.x, s.z - P.pos.z); speaker = s; tavern.talk(s); chat(s, save.met[s.id] ? null : s.hello); save.met[s.id] = true; persist();
}
function chat(npc, text) {
  const x = current(save), st = x && questState(save, x), mine = x?.npc === npc.id, list = [], back = () => chat(npc);
  if (mine && st === 'ready') list.push({ label: `ส่งเควส: ${x.title}`, kind: 'gold', act: () => deliver(npc) });
  if (mine && st === 'active') list.push({ label: `เดินทางไปทำต่อ: ${x.title}`, kind: 'gold', act: () => take(x.id) });
  if (!x) for (const y of QUESTS) if (y.npc === npc.id && questState(save, y) === 'open') list.push({ label: `รับเควส: ${y.title}`, kind: 'gold', act: () => ui.showQuest(y, panel) });
  if (npc.id === 'meth') list.push({ label: 'ดูกระดานเควสทั้งหมด', act: () => ui.showBoard(panel) });
  if (npc.id === 'eth') list.push(Object.keys(save.known).length ? { label: 'ช่วยถามทบทวนหน่อย', act: () => { checkDay(); ui.askReview(panel, null, true); } } : { label: 'หมู่ฟังก์ชันคืออะไร', act: () => chat(npc, 'คือกลุ่มอะตอมในโมเลกุลที่กำหนดว่าสารนั้นทำปฏิกิริยาแบบไหน สารที่มีหมู่ฟังก์ชันเดียวกันจึงมีสมบัติทางเคมีคล้ายกัน ผ้าแขวนหกผืนในห้องนี้คือหกหมู่ที่เจ้าจะได้เจอ') });
  if (npc.id === 'prop') list.push({ label: 'ดูอุปกรณ์ในกระเป๋า', act: () => ui.showBag(panel) }, { label: 'อัปเกรดสกิล', act: () => ui.showBook(panel) });
  if (npc.id === 'but') list.push({ label: 'มีร่องรอยปฏิกิริยาใหม่ไหม', act: () => {
    const l = SKILLS.filter((s) => !save.known[s.id] && s.recipes.some((k) => k.in.every(ui.isUnlocked))), s = l[Math.floor(Math.random() * l.length)];
    chat(npc, s ? sub(s.hint) : 'ปฏิกิริยาที่เจ้าทำได้ตอนนี้ เจ้าพบครบแล้ว เลเวลสูงขึ้นเมื่อไรค่อยมาถามใหม่');
  } });
  const later = !x && QUESTS.find((y) => y.npc === npc.id && questState(save, y) === 'locked');
  text ||= mine && st === 'ready' ? 'กลับมาแล้วหรือ เล่าให้ฟังหน่อยว่าเจอปฏิกิริยาอะไรมาบ้าง' : mine ? `ยังเหลืออีก ${x.goal.n - save.quest.have} ครั้ง ${sub(goalHint(x, save.known))}`
    : x ? `เจ้ายังถือเควสของ${NPCS[x.npc].name}อยู่ ทำให้เสร็จก่อนแล้วค่อยมารับของข้า` : list.some((c) => c.kind) ? 'มีงานให้เจ้าทำพอดี สนใจเรื่องไหนเลือกได้เลย' : later ? `งานต่อไปของข้าต้องใช้คนเลเวล ${later.level} ไปฝึกในทุ่งก่อนนะ` : 'งานของข้าเจ้าทำครบแล้ว จะกลับไปฝึกซ้ำที่กระดานเควสก็ได้';
  ui.talk(npc, text, list, leave);
}
function deliver(npc) {
  const got = turnIn(save); if (!got) return;
  let item = ''; if (got.item) takeItem(got.item, (text) => { item = text; });
  record({ quest: got.quest.title, step: got.again ? 'ส่งเควส (ฝึกซ้ำ)' : 'ส่งเควส' }); tavern.nod(npc.id); dirty = true;
  ui.showTurnIn(got, item, () => { gainXP(got.xp); persist(); chat(npc, 'ขอบใจมาก เก็บรางวัลไว้ให้ดี'); });
}
const npcTags = tavern.npcs.map((n) => { const el = document.createElement('div'); el.className = 'tag npc'; el.innerHTML = `<i></i><b>${n.name}</b><small>${n.role}</small>`; labels.append(el); return { n, el, mark: el.firstElementChild }; });
function drawMarks() {
  const x = current(save), st = x && questState(save, x);
  for (const { n, mark } of npcTags) {
    const m = x?.npc === n.id ? (st === 'ready' ? '?' : '…') : !x && QUESTS.some((y) => y.npc === n.id && questState(save, y) === 'open') ? '!' : '';
    if (mark.textContent !== m) { mark.textContent = m; mark.className = m === '…' ? 'wait' : ''; }
  }
}

// ---------- ภารกิจรายวัน ----------
function checkDay() {
  if (save.daily?.date === today()) return;
  save.daily = makeDaily(save, today()); persist(); dirty = true;
  if (playing) ui.toast('ภารกิจวันนี้มาแล้ว 3 ข้อ เปิดปุ่ม <b>ภารกิจ</b> ดูได้เลย');
}
function mission(event) {
  if (!save.daily) return;
  const done = progress(save.daily, event); dirty = true;
  for (const m of done) {
    const r = reward(m); for (const [c, n] of Object.entries(r.crystals)) save.crystals[c] += n;
    if (save.daily.list[save.daily.track] === m) save.daily.track = -1;
    record({ mission: missionTitle(m), ok: true });
    // รอให้ผู้เล่นอ่านสมการก่อน แล้วค่อยแจ้งรางวัล
    setTimeout(() => { sfx.found(); ui.toast(`ภารกิจสำเร็จ: ${missionTitle(m)} ได้ ${r.xp ? `EXP ${r.xp}` : Object.entries(r.crystals).map(([c, n]) => `ผลึก${CLASSES[c].name} ${n}`).join(', ')}`, 'good'); }, 1500);
    if (r.xp) gainXP(r.xp);
  }
  if (done.length && allDone(save.daily)) {
    save.days++;
    const lv = Math.max(...ZONES.filter((z) => z.level <= save.level).map((z) => z.level)), slots = Object.keys(save.gear);
    const item = { slot: slots[Math.floor(Math.random() * slots.length)], cls: save.daily.list[0].cls, rar: Math.random() < 0.3 ? 2 : 1, lv };
    takeItem(item, (text) => setTimeout(() => { sfx.found(); ui.toast(`ครบทุกภารกิจวันนี้! ${text}`, 'good'); }, 5200)); // ได้ของทันที แจ้งทีหลัง
  }
  if (done.length) persist();
}
const panel = { mission, take, refresh() { dirty = true; }, gear() { refreshStats(); dirty = true; } };
ui.buildHUD(on);

function nearest(range, from = P.pos, not) {
  let best = null, d = range;
  for (const m of monsters) { if (m.dead || m === not) continue; const k = m.pos.distanceTo(from) - (m.boss ? 2 : 0); if (k < d) { d = k; best = m; } }
  return best;
}
const inRange = (m) => m && !m.dead && m.pos.distanceTo(P.pos) < 20;

function cast() {
  if (!playing || indoors() || ui.isOpen() || P.dead) return;
  const [a, b] = sel.subs, r = mix(a, b, sel.cond);
  if (r.kind === 'incomplete') return ui.toast(r.message);
  if (P.lock > 0) return;
  if (r.ok && cooldown[r.skill.id] > time) return ui.toast(`${r.skill.name} ยังไม่พร้อม ลองปฏิกิริยาอื่นระหว่างรอ`);
  if (!inRange(target)) target = nearest(20);
  const t = target, label = [SUB[a].formula, SUB[b].formula, COND[sel.cond].short];
  if (t) P.face = Math.atan2(t.pos.x - P.pos.x, t.pos.z - P.pos.z);
  avatar.userData.cast = 1;
  if (!r.ok) {
    record({ mix: label, ok: false, kind: r.kind === 'condition' ? 'ภาวะไม่ถูก' : 'คู่สารไม่ถูก', target: t && CLASSES[t.cls].name });
    P.lock = 1; sfx.miss(); fx.burst(staff(), '#8d8a99', 18, 4, 4, -1);
    ui.toast(sub(r.message), 'bad'); persist(); return;
  }
  const { skill, recipe } = r, mult = t ? multiplier(skill, recipe, t.cls) : null, first = !save.known[skill.id];
  record({ mix: label, ok: true, skill: skill.rxn, target: t && CLASSES[t.cls].name, mult });
  save.known[skill.id] = (save.known[skill.id] || 0) + 1; delete save.practice[skill.id];
  mission({ type: 'cast', skill: skill.id, cls: t && t.cls, mult }); questEvent({ type: 'cast', skill: skill.id, mult });
  const rank = rankOf(save.ranks, skill.id), boost = 1 + RANK_POWER * (rank - 1);
  for (const id of recipe.in) { save.stock[id]--; if (save.stock[id] <= 0) sel.subs = sel.subs.filter((x) => x !== id); }
  cooldown[skill.id] = time + skill.cd * cooldownScale(rank, worn); P.lock = 0.45; dirty = true; sfx.cast();
  if (skill.effect === 'shield') { P.shield = (35 + save.level * 5) * boost; fx.ring(P.pos.clone().setY(P.pos.y + 0.3), skill.color, 3); }
  if (skill.effect === 'heal') { P.hp = Math.min(P.max, P.hp + (30 + save.level * 6) * boost); fx.bubbles(P.pos.clone().setY(P.pos.y + 1), skill.color); }
  const fire = () => {
    if (t) fx.shoot(staff(), () => centre(t), skill.color, () => land(t, skill, recipe)); else fx.burst(staff(), skill.color, 40);
  };
  if (first) ui.showDiscovery(skill, recipe, fire);
  else { ui.toast(`<b>${skill.name}</b> ${equationHTML(skill, recipe)}`, 'good'); fire(); }
  persist();
}
const staff = () => P.pos.clone().add(new THREE.Vector3(Math.sin(P.face) * 0.7 - Math.cos(P.face) * 0.25, 1.65, Math.cos(P.face) * 0.7 + Math.sin(P.face) * 0.25));

function land(t, skill, recipe, share = 1) {
  if (t.dead) return;
  const p = centre(t);
  fx.burst(p, skill.color); if (skill.effect === 'aoe' || skill.effect === 'heal') fx.bubbles(p, skill.color);
  hurt(t, skill.power * (1 + 0.12 * (save.level - 1)) * powerScale(rankOf(save.ranks, skill.id), worn, t.cls) * multiplier(skill, recipe, t.cls) * share, multiplier(skill, recipe, t.cls));
  const e = skill.effect, k = t.boss ? 0.4 : 1;
  if (e === 'burn') t.burn = 3;
  if (e === 'slow') t.slow = 4 * k;
  if (e === 'stun') t.stun = 2.5 * k;
  if (e === 'root') t.root = 3.5 * k;
  if (e === 'weaken') t.weak = 6;
  if (e === 'push' && !t.boss) t.pos.addScaledVector(t.pos.clone().sub(P.pos).setY(0).normalize(), 4);
  if (share === 1 && e === 'aoe') { fx.ring(p, skill.color, 6); for (const m of monsters) if (m !== t && !m.dead && m.pos.distanceTo(t.pos) < 6) land(m, skill, recipe, 0.6); }
  if (share === 1 && e === 'chain') { const m = nearest(10, t.pos, t); if (m) fx.shoot(p, () => centre(m), skill.color, () => land(m, skill, recipe, 0.7)); }
}

const v = new THREE.Vector3(), gaze = new THREE.Vector3(0, 1.5, 0), v2 = new THREE.Vector3(), NOWHERE = { x: 99, z: 99 };
function screen(pos) { v.copy(pos).project(camera); return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight, front: v.z < 1 }; }

function hurt(m, amount, mult = 1, quiet = false) {
  if (m.dead) return;
  if (m.weak > 0) amount *= 1.25;
  m.hp -= amount; m.angry = 8;
  const s = screen(centre(m).add(new THREE.Vector3(0, 1.2 * m.scale, 0)));
  if (!quiet) {
    m.punch = 1; mult > 1 ? sfx.crit() : sfx.hit();
    if (s.front) ui.floatText(s.x, s.y, `${Math.round(amount)}${mult > 1 ? ' แพ้ทาง!' : mult < 1 ? ' ต้านทาน' : ''}`, mult > 1 ? 'crit' : mult < 1 ? 'weak' : '');
  }
  m.bar.style.width = `${Math.max(0, (m.hp / m.max) * 100)}%`;
  if (m.boss && m.hp > 0) {
    const form = Math.min(3, Math.floor((1 - m.hp / m.max) * 4));
    if (form > m.form) { m.form = form; setForm(m, BOSS_FORMS[form]); fx.ring(centre(m), '#c39bff', 9); ui.toast('ไคเมราเปลี่ยนหมู่ฟังก์ชันแล้ว อ่านสูตรใหม่ก่อนโจมตี'); }
  }
  if (m.hp <= 0) die(m);
}

function die(m) {
  m.dead = m.boss ? 60 : 14; m.g.visible = false; m.el.style.display = 'none'; if (target === m) target = null;
  fx.burst(centre(m), CLASSES[m.cls].color, 50, 11);
  save.kills[m.cls] = (save.kills[m.cls] || 0) + 1;
  if (save.kills[m.cls] === 3) monsters.forEach((x) => x.cls === m.cls && drawTag(x));
  for (let i = 0; i < (m.boss ? 6 : 1); i++) addPickup(m.pos.x + (Math.random() - 0.5) * 2 * m.scale, m.pos.z + (Math.random() - 0.5) * 2 * m.scale, randomSub(), 4, false);
  // ผลึกบอกชื่อหมู่ เป็นการเฉลยว่าโมเลกุลที่เพิ่งล้มคือหมู่อะไร
  const none = Object.values(save.crystals).every((x) => !x), n = crystalDrop(m.boss, m.lv), s = screen(centre(m));
  for (const c of m.boss ? BOSS_FORMS.map((f) => MOLECULES[f].cls) : [m.cls]) save.crystals[c] += n;
  if (s.front) ui.floatText(s.x, s.y - 30, `+${n} ผลึก${m.boss ? 'ทุกหมู่ของไคเมรา' : CLASSES[m.cls].name}`, 'gain');
  if (none) ui.toast(`ได้ผลึก${CLASSES[m.cls].name} ใช้อัปเกรดปฏิกิริยาที่มี${CLASSES[m.cls].name}เป็นสารตั้งต้นในสมุด`, 'good');
  for (let i = 0; i < (m.boss ? 2 : 1); i++) { const item = rollItem(m.boss ? MOLECULES[BOSS_FORMS[Math.floor(Math.random() * 4)]].cls : m.cls, m.lv, m.boss); if (item) addLoot(m.pos.x + i * 2 - 0.5, m.pos.z + 1, item); }
  gainXP(m.boss ? 400 : 18 + 12 * m.lv);
  if (m.boss) { questEvent({ type: 'boss' }); save.bossDown = true; ui.toast('ล้มไคเมราได้แล้ว! เปิดเมนูเพื่อทำแบบทดสอบหลังเรียน', 'good'); }
  persist();
}
function gainXP(n) {
  save.xp += n;
  while (save.xp >= needFor(save.level) && save.level < 20) {
    save.xp -= needFor(save.level); save.level++; refreshStats(true); sfx.found();
    fx.ring(P.pos.clone().setY(P.pos.y + 0.3), '#ffd98a', 5);
    const got = SUBSTANCES.filter((s) => s.level === save.level);
    ui.toast(`เลเวล ${save.level}${got.length ? ` ปลดล็อก ${got.map((s) => `${s.name} (${sub(s.formula)})`).join(', ')}` : ' พลังเพิ่มขึ้น'}`, 'good');
  }
  dirty = true;
}
function wound(n) {
  if (P.dead) return;
  n *= 1 - worn.guard / 100;
  if (P.shield > 0) { const a = Math.min(P.shield, n); P.shield -= a; n -= a; }
  P.hp -= n; P.hurtAt = time; avatar.userData.hit = true; sfx.hurt(); document.body.classList.remove('ouch'); void document.body.offsetWidth; document.body.classList.add('ouch');
  if (P.hp <= 0) { P.hp = 0; P.dead = 2.5; ui.toast('หมดแรง กำลังกลับไปพักที่โรงเตี๊ยม ของที่เก็บไว้ยังอยู่ครบ', 'bad'); }
}

// ---------- การควบคุม ----------
const keys = new Set(), stick = { id: null, x: 0, y: 0 }, look = { id: null, x: 0, y: 0, moved: 0 };
const cam = { yaw: 0, pitch: 0.34, dist: 8.5, now: 8.5 };
const hot = Object.fromEntries([...SUBSTANCES.map((s) => [s.key, () => on.pick(s.id)]), ...CONDITIONS.map((c) => [c.key, () => on.cond(c.id)])]);
// ใช้ตำแหน่งปุ่มจริง จึงกดได้แม้คีย์บอร์ดอยู่ในภาษาไทย
const codeKey = (e) => e.code.startsWith('Key') ? e.code[3].toLowerCase() : e.code.startsWith('Digit') ? e.code[5] : e.code === 'Minus' ? '-' : e.key;
addEventListener('keydown', (e) => {
  if (!playing || ui.isOpen() || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = codeKey(e); unlockAudio();
  if (e.code === 'Enter' || (indoors() && (e.code === 'KeyE' || e.code === 'Space'))) { e.preventDefault(); if (!e.repeat) act(); }
  else if (e.code === 'KeyH') home();
  else if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) cast(); }
  else if (e.code === 'Tab') { e.preventDefault(); target = nearest(20, P.pos, target) || target; }
  else if (e.code === 'KeyB') on.bag();
  else if (e.code === 'KeyM') on.quest();
  else if (e.code === 'KeyJ') on.book();
  else if (e.code === 'Backspace') { sel.subs = []; sel.cond = null; dirty = true; }
  else if (!indoors() && hot[k]) { if (!e.repeat) hot[k](); }
  else keys.add(e.code);
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
const stickEl = document.querySelector('.stick');
canvas.addEventListener('pointerdown', (e) => {
  unlockAudio(); canvas.setPointerCapture(e.pointerId);
  if (e.pointerType !== 'mouse' && e.clientX < innerWidth * 0.42 && stick.id === null) {
    Object.assign(stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 });
    stickEl.style.cssText = `display:block;left:${e.clientX}px;top:${e.clientY}px`; stickEl.firstElementChild.style.transform = '';
  } else if (look.id === null) Object.assign(look, { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 });
});
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerId === stick.id) {
    const dx = e.clientX - stick.ox, dy = e.clientY - stick.oy, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 46);
    stick.x = (dx / d) * k; stick.y = (dy / d) * k; stickEl.firstElementChild.style.transform = `translate(${stick.x * 34}px,${stick.y * 34}px)`;
  } else if (e.pointerId === look.id) {
    const dx = e.clientX - look.x, dy = e.clientY - look.y; look.x = e.clientX; look.y = e.clientY; look.moved += Math.abs(dx) + Math.abs(dy);
    cam.yaw -= dx * 0.006; cam.pitch = Math.min(1.2, Math.max(0.08, cam.pitch + dy * 0.005));
  }
});
const lift = (e) => {
  if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; stickEl.style.display = 'none'; }
  if (e.pointerId === look.id) {
    look.id = null;
    if (look.moved < 8 && indoors()) { // แตะตัว NPC เพื่อคุย
      const s = tavern.near(P.pos), q = s && screen(new THREE.Vector3(s.x, 1.2, s.z)); if (q?.front && Math.hypot(q.x - e.clientX, q.y - e.clientY) < 130 && playing) act();
    } else if (look.moved < 8) { // แตะเพื่อเลือกเป้า
      let best = null, bd = 90;
      for (const m of monsters) { if (m.dead) continue; const s = screen(centre(m)), d = Math.hypot(s.x - e.clientX, s.y - e.clientY); if (s.front && d < bd) { bd = d; best = m; } }
      if (best) target = best;
    }
  }
};
canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('wheel', (e) => { cam.dist = Math.min(15, Math.max(5, cam.dist + e.deltaY * 0.008)); }, { passive: true });

// ---------- ลูปเกม ----------
const ring = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.35, 6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthTest: false }));
scene.add(ring);
const turn = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * Math.min(1, k);

function movePlayer(dt) {
  let ix = stick.x, iz = stick.y;
  if (keys.has('KeyW') || keys.has('ArrowUp')) iz -= 1; if (keys.has('KeyS') || keys.has('ArrowDown')) iz += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1; if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
  const l = Math.hypot(ix, iz), go = Math.min(1, l) * (P.dead ? 0 : 1), fast = indoors() ? 4 : 8.2;
  P.speed += (go - P.speed) * Math.min(1, dt * 12);
  if (l > 0.08 && !P.dead) {
    const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw), x = (ix * c + iz * s) / l, z = (iz * c - ix * s) / l;
    P.pos.x += x * go * fast * dt; P.pos.z += z * go * fast * dt;
    P.face = turn(P.face, Math.atan2(x, z), dt * 12);
  }
  if (indoors()) { tavern.collide(P.pos); P.pos.y = 0; return; }
  for (const c of colliders) { const dx = P.pos.x - c.x, dz = P.pos.z - c.z, d = Math.hypot(dx, dz); if (d < c.r && d > 0) { P.pos.x = c.x + (dx / d) * c.r; P.pos.z = c.z + (dz / d) * c.r; } }
  if (P.pos.z < -24.5 && Math.abs(P.pos.x) < 34 && P.pos.z > -52) { // ตัวปราสาท
    if (P.pos.z > -29) P.pos.z = -24.5; else if (P.pos.z < -50) P.pos.z = -52; else P.pos.x = Math.sign(P.pos.x) * 34;
  }
  const r = Math.hypot(P.pos.x, P.pos.z); if (r > WORLD_R) { P.pos.x *= WORLD_R / r; P.pos.z *= WORLD_R / r; }
  P.pos.y = height(P.pos.x, P.pos.z);
}

function tickMonster(m, dt) {
  if (m.dead) {
    m.dead -= dt;
    if (m.dead <= 0) { m.dead = 0; m.hp = m.max; m.pos.copy(m.home); m.burn = m.slow = m.root = m.stun = m.weak = m.angry = 0; m.g.visible = true; if (m.boss) { m.form = 0; setForm(m, BOSS_FORMS[0]); } drawTag(m); }
    return;
  }
  for (const k of ['burn', 'slow', 'root', 'stun', 'weak', 'angry']) if (m[k] > 0) { m[k] -= dt; if (k === 'burn') hurt(m, 4 * dt * (1 + 0.12 * save.level), 1, true); }
  if (m.dead) return;
  const d = m.pos.distanceTo(P.pos), leash = m.pos.distanceTo(m.home) > m.zone.r + 6, reach = m.boss ? 5 : 2.4;
  const chase = !P.dead && !leash && (m.angry > 0 || d < (m.boss ? 13 : 7)) && d < 26;
  let goal = null, speed = 1.3;
  if (chase) { goal = P.pos; speed = m.boss ? 3.4 : 3.9 + m.lv * 0.15; } else {
    if (leash) m.angry = 0;
    if (!m.angry && m.hp < m.max && d > 20) { m.hp = Math.min(m.max, m.hp + m.max * 0.2 * dt); m.bar.style.width = `${(m.hp / m.max) * 100}%`; }
    m.wander += dt * 0.35; goal = v.set(m.home.x + Math.sin(m.wander) * 3, 0, m.home.z + Math.cos(m.wander * 1.3) * 3).clone();
  }
  if (m.slow > 0) speed *= 0.45;
  const dx = goal.x - m.pos.x, dz = goal.z - m.pos.z, gd = Math.hypot(dx, dz);
  if (m.stun <= 0) {
    if (gd > 0.3) m.yaw = turn(m.yaw, Math.atan2(dx, dz), dt * 6);
    if (m.root <= 0 && gd > (chase ? reach * 0.8 : 0.3)) { m.pos.x += (dx / gd) * speed * dt; m.pos.z += (dz / gd) * speed * dt; }
    m.cd -= dt;
    if (chase && d < reach && m.cd <= 0) { m.cd = m.boss ? 1.9 : 1.7; m.lunge = 1; wound(m.dmg); }
  }
  for (const o of monsters) if (o !== m && !o.dead) { const x = m.pos.x - o.pos.x, z = m.pos.z - o.pos.z, k = Math.hypot(x, z); if (k < 2.6 && k > 0) { m.pos.x += (x / k) * dt * 2; m.pos.z += (z / k) * dt * 2; } }
  m.punch = Math.max(0, m.punch - dt * 5); m.lunge = Math.max(0, (m.lunge || 0) - dt * 4);
  const bob = Math.sin(time * (m.stun > 0 ? 9 : 2.6) + m.wander) * 0.14 * m.scale;
  m.g.position.set(m.pos.x + Math.sin(m.yaw) * m.lunge * 0.8, height(m.pos.x, m.pos.z) + 1.75 * m.scale + 0.25 + bob, m.pos.z + Math.cos(m.yaw) * m.lunge * 0.8);
  m.g.rotation.set(0, m.yaw, m.stun > 0 ? Math.sin(time * 20) * 0.08 : 0);
  const mesh = m.g.userData.mesh; mesh.material.emissiveIntensity = m.punch * 0.5;
  mesh.scale.set(m.scale * (1 + m.punch * 0.18), m.scale * (1 - m.punch * 0.16), m.scale * (1 + m.punch * 0.18));
}

const angle = (a) => Math.atan2(a.x - P.pos.x, a.z - P.pos.z);
function goalInside() {
  const x = current(save), who = (id) => tavern.npcs.find((n) => n.id === id);
  if (x) return questState(save, x) === 'ready' ? [`<b>ส่งเควส</b> คุยกับ${NPCS[x.npc].name}`, angle(who(x.npc))] : [`<b>${x.title}</b> (${save.quest.have}/${x.goal.n}) เปิดกระดานเควสเพื่อเดินทางต่อ`, angle(tavern.spots[0])];
  if (save.bossDown && !save.post) return ['เปิดเมนูแล้วทำแบบทดสอบหลังเรียน', null];
  const y = nextQuest(save); if (y) return [`คุยกับ<b>${NPCS[y.npc].name}</b> เพื่อรับเควส ${y.title}`, angle(who(y.npc))];
  const z = QUESTS.find((q) => questState(save, q) === 'locked');
  return z ? [`ออกไปฝึกในทุ่งให้ถึงเลเวล ${z.level} เพื่อรับเควสถัดไป`, angle(tavern.spots[1])] : ['ผ่านครบทุกเควสแล้ว เลือกฝึกซ้ำได้ที่กระดาน', null];
}
function goal() {
  if (indoors()) return goalInside();
  const q = save.daily?.list[save.daily.track];
  if (q && !isDone(q)) { // ภารกิจที่ผู้เล่นเลือกให้นำทาง
    const z = ZONES.find((x) => x.id === CLASS_ZONE[missionClass(q)]), d = Math.hypot(P.pos.x - z.x, P.pos.z - z.z), t = `<b>ภารกิจ</b> ${missionTitle(q)} (${q.have}/${q.n})`;
    return d < z.r + 2 ? [t, null] : [`${t} อีก ${Math.round(d - z.r)} ม.`, Math.atan2(z.x - P.pos.x, z.z - P.pos.z)];
  }
  const cq = current(save);
  if (cq) {
    if (questState(save, cq) === 'ready') return [`<b>${cq.title}</b> ครบแล้ว กลับโรงเตี๊ยมไปส่ง${NPCS[cq.npc].name}`, Math.atan2(-P.pos.x, -26 - P.pos.z)];
    const z = ZONES.find((k) => k.id === cq.zone), d = Math.hypot(P.pos.x - z.x, P.pos.z - z.z);
    if (d < z.r + 3) return [!Object.keys(save.known).length && cq.id === 'q1' ? `โพรพีนมีพันธะคู่ C=C ลองผสม ${sub('CH2=CH2')} + ${sub('Br2')} ที่อุณหภูมิห้อง` : `<b>${cq.title}</b> (${save.quest.have}/${cq.goal.n}) ${sub(goalHint(cq, save.known))}`, null];
    return [`<b>${cq.title}</b> ไปที่${z.name} อีก ${Math.round(d - z.r)} ม.`, angle(z)];
  }
  if (save.bossDown) return save.post ? ['ฝึกต่อได้ตามใจ หรือตามหาปฏิกิริยาที่ยังขาดในสมุด', null] : ['เปิดเมนูแล้วทำแบบทดสอบหลังเรียน', null];
  const z = [...ZONES].reverse().find((s) => s.level <= save.level), d = Math.hypot(P.pos.x - z.x, P.pos.z - z.z);
  if (!Object.keys(save.known).length && d < z.r + 4) return [`โพรพีนมีพันธะคู่ C=C ลองผสม ${sub('CH2=CH2')} + ${sub('Br2')} ที่อุณหภูมิห้อง`, null];
  if (!Object.keys(save.ranks).length && ui.upgradeReady()) return ['ผลึกพอแล้ว เปิด <b>สมุด</b> ตอบคำถามเพื่ออัปเกรดสกิลแรก', null];
  const task = { hydro: 'อ่านพันธะ C–C และ C=C แล้วเลือกปฏิกิริยา', alcohol: 'หาสารที่ดึง H ออกจากหมู่ –OH', acid: 'หาปฏิกิริยาที่ใช้หมู่ –COOH', ester: 'แยกหมู่ –COO– ออกจากกัน และจับเอมีนให้ได้', boss: 'สู้ไคเมราที่เปลี่ยนหมู่ฟังก์ชันได้ 4 ร่าง' }[z.id];
  if (d < z.r + 2) return [`<b>${z.name}</b> ${task}`, null];
  return [`ไปที่ <b>${z.name}</b> อีก ${Math.max(1, Math.round(d - z.r))} ม.`, Math.atan2(z.x - P.pos.x, z.z - P.pos.z)];
}

let last = performance.now(), slowT = 0, regen = 0, saveT = 0, benchT = 0;
function frame(now) { requestAnimationFrame(frame); tick(now); }
function tick(now) {
  const raw = Math.min(0.25, Math.max(0, (now - last) / 1000)), dt = Math.min(0.05, raw); last = now;
  const run = playing && !ui.isOpen();
  if (run) {
    time += dt; P.lock = Math.max(0, P.lock - dt); movePlayer(dt);
    if (P.dead) { P.dead -= dt; if (P.dead <= 0) { P.dead = 0; P.hp = P.max; toTavern('หมดแรงกลางทาง', 'มีคนพาเจ้ากลับมาพักที่โรงเตี๊ยม'); } }
    if (time - P.hurtAt > 5) P.hp = Math.min(P.max, P.hp + P.max * 0.06 * dt);
    if (!indoors()) { monsters.forEach((m) => tickMonster(m, dt)); if (!inRange(target)) target = nearest(16); }
    regen += dt; if (regen > 7) { regen = 0; for (const s of usable()) if (save.stock[s.id] < 5) { save.stock[s.id]++; dirty = true; } }
    if (!indoors()) for (let i = pickups.length - 1; i >= 0; i--) {
      const p = pickups[i];
      if (p.off > 0) { p.off -= dt; if (p.off <= 0) { p.id = randomSub(); p.m.material.color.set(SUB[p.id].color); p.m.material.emissive.set(SUB[p.id].color); p.m.visible = true; } continue; }
      p.m.rotation.y = time * 1.5; p.m.position.y = height(p.m.position.x, p.m.position.z) + 1 + Math.sin(time * 2 + i) * 0.18;
      if (Math.hypot(p.m.position.x - P.pos.x, p.m.position.z - P.pos.z) < 1.7) {
        if (p.item) { scene.remove(p.m); p.m.material.dispose(); p.m.children[0].material.dispose(); pickups.splice(i, 1); takeItem(p.item); continue; }
        save.stock[p.id] = Math.min(99, save.stock[p.id] + p.n); sfx.gain(); dirty = true;
        const s = screen(p.m.position); ui.floatText(s.x, s.y, `+${p.n} ${SUB[p.id].name}`, 'gain');
        if (p.home) { p.off = 25; p.m.visible = false; } else { scene.remove(p.m); p.m.material.dispose(); pickups.splice(i, 1); }
      }
    }
    saveT += dt; if (saveT > 15) { saveT = 0; persist(); checkDay(); }
    // ภาพช้าเกินไปให้ลดความละเอียดเอง
    slowT = raw > 0.034 ? slowT + raw : Math.max(0, slowT - raw * 0.5);
    if (slowT > 3 && ratio > 0.7) { slowT = 0; ratio = Math.max(0.7, ratio * 0.82); renderer.setPixelRatio(ratio); resize(); }
  } else { time += dt; P.speed = 0; }
  fx.update(dt);

  avatar.position.copy(P.pos); avatar.rotation.y = P.face; avatar.visible = playing; shade.visible = playing; shade.position.set(P.pos.x, 0.045, P.pos.z);
  animatePlayer(avatar, time, dt, { pace: P.speed * (indoors() ? 4 : 6.8), alert: !!target, dead: P.dead > 0 }); avatar.userData.cast = Math.max(0, avatar.userData.cast - dt * 3);
  const orbs = [SUB[sel.subs[0]], SUB[sel.subs[1]], COND[sel.cond]];
  avatar.userData.orbs.forEach((o, i) => { o.visible = !!orbs[i] && !indoors(); if (orbs[i]) { o.material.color.set(orbs[i].color); o.material.emissive.set(orbs[i].color); } });

  const inside = indoors(), stage = inside ? tavern.scene : scene, blocked = inside ? tavern.blocked : world.blocked;
  if (!playing) { // ภาพหลังหน้าแรก: มองเข้าไปในโรงเตี๊ยม
    camera.position.set(Math.sin(time * 0.11) * 1.6, 2.35, 7.7); camera.lookAt(Math.sin(time * 0.11) * -0.8, 2.1, -6);
  } else if (speaker) { // เข้าใกล้คนที่คุยด้วย
    const n = speaker.pos, f = Math.atan2(P.pos.x - n.x, P.pos.z - n.z), tall = innerHeight > innerWidth, d = tall ? 2.5 : 1.75, side = tall ? 0 : 0.5;
    v.set(n.x + Math.sin(f) * d + Math.cos(f) * side, 1.62, n.z + Math.cos(f) * d - Math.sin(f) * side); camera.position.lerp(v, Math.min(1, dt * 7));
    gaze.lerp(v.set(n.x + Math.cos(f) * side * 0.9, tall ? 1.12 : 1.42, n.z - Math.sin(f) * side * 0.9), Math.min(1, dt * 7)); camera.lookAt(gaze); avatar.visible = false;
  } else {
    const pitch = cam.pitch, hx = P.pos.x, hy = P.pos.y + (inside ? 1.45 : 1.95), hz = P.pos.z, cy = Math.cos(pitch); let dist = inside ? Math.min(cam.dist * 0.52, 5.2) : cam.dist;
    for (let d = inside ? 0.6 : 1.5; d < dist; d += inside ? 0.2 : 0.5) if (blocked(hx + Math.sin(cam.yaw) * cy * d, hy + Math.sin(pitch) * d, hz + Math.cos(cam.yaw) * cy * d)) dist = d - (inside ? 0.2 : 0.5);
    cam.now = cam.now + (dist - cam.now) * Math.min(1, dt * (dist < cam.now ? 14 : 3)); dist = cam.now;
    camera.position.set(hx + Math.sin(cam.yaw) * cy * dist, hy + Math.sin(pitch) * dist, hz + Math.cos(cam.yaw) * cy * dist);
    if (!inside) camera.position.y = Math.max(camera.position.y, height(camera.position.x, camera.position.z) + 0.6);
    camera.lookAt(gaze.set(hx, hy, hz)); if (inside && dist < 0.9) avatar.visible = false;
  }
  camera.updateMatrixWorld();
  if (inside) tavern.update(time, dt, playing ? P.pos : NOWHERE, camera); else world.update(time, P.pos, dt);
  ring.visible = playing && !!target;
  if (target) { ring.position.set(target.pos.x, height(target.pos.x, target.pos.z) + 0.15, target.pos.z); ring.rotation.y = time; ring.scale.setScalar(target.boss ? 2.6 : 1); }

  if (playing) {
    for (const { n, el } of npcTags) {
      const d = inside && !speaker && Math.hypot(n.x - P.pos.x, n.z - P.pos.z), s = d !== false && screen(v2.set(n.x, 2.05, n.z)), show = s && s.front && s.x > -60 && s.x < innerWidth + 60;
      el.style.display = show ? '' : 'none'; if (show) el.style.transform = `translate(${s.x}px,${Math.max(s.y, 120)}px) translate(-50%,-100%)`;
    }
    if (!inside) for (const m of monsters) {
      if (m.dead) continue;
      const near = m.pos.distanceTo(P.pos) < (m.boss ? 45 : 26), s = near && screen(centre(m).add(new THREE.Vector3(0, 1.35 * m.scale, 0)));
      const show = near && s.front && s.x > -80 && s.x < innerWidth + 80;
      m.el.style.display = show ? '' : 'none';
      if (show) { if (m === target) s.y = Math.max(s.y, innerHeight > innerWidth ? 240 : innerHeight < 520 ? 150 : 180); m.el.style.transform = `translate(${s.x}px,${s.y}px) translate(-50%,-100%)`; m.el.classList.toggle('aim', m === target); }
    }
    benchT -= dt;
    if (dirty || benchT <= 0) {
      benchT = 0.1; dirty = false;
      const r = mix(...[sel.subs[0], sel.subs[1], sel.cond]), known = r.ok && save.known[r.skill.id];
      ui.drawBench(sel, known ? r.skill.name : '', r.ok ? Math.max(0, (cooldown[r.skill.id] || 0) - time) : 0);
      ui.drawStatus(P); ui.drawBadges(); drawMarks();
      const s = !speaker && (atGate() ? { id: 'gate' } : inside && tavern.near(P.pos)); ui.setAct(!s ? '' : s.id === 'gate' ? 'เข้าโรงเตี๊ยม' : s.id === 'board' ? 'อ่านกระดานเควส' : s.id === 'door' ? 'ออกไปลานสถาบัน' : `คุยกับ${s.name}`);
      const [text, to] = goal(); ui.setGoal(text, to == null ? null : cam.yaw - to + Math.PI);
    }
  }
  renderer.render(stage, camera);
}
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.fov = innerWidth < innerHeight ? 74 : 58; camera.updateProjectionMatrix(); tavern.size(innerHeight * ratio); }
addEventListener('resize', resize); resize();
addEventListener('pagehide', persist);
requestAnimationFrame(frame);

removeEventListener('error', broke); removeEventListener('unhandledrejection', broke);
title.ready(() => { wearLook(); enter('tavern', tavern.start, tavern.start.face); playing = true; document.body.classList.add('playing'); checkDay(); });

// run(วินาที) เดินเวลาเกมเองทีละ 1/30 วินาที ใช้ทดสอบตอนหน้าต่างไม่ได้แสดงอยู่
if (import.meta.env.DEV) window.__game = { run(s) { for (let i = 0; i < s * 30; i++) tick(last + 33.3); last = performance.now(); }, P, monsters, tavern, enter, toZone, toTavern, act, take, avatar: () => avatar, here: () => here, scene, camera, chat, deliver, die, questEvent, save, sel, on, cam, cast, target: () => target, hurt, SKILL, renderer, takeItem, addLoot, pickups, worn: () => worn, cooldown, panel, checkDay, time: () => time };
if (import.meta.env.PROD && location.protocol === 'https:' && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');
