import { SUBSTANCES, CONDITIONS, SKILLS, SKILL, SUB, COND, CLASSES, sub, equationHTML } from './chem.js';
import { SLOTS, RARITY, BAG_MAX, MAX_RANK, RANK_POWER, RANK_HASTE, itemStats, itemName, gearTotals, upgradeCost, canPay, rankOf, makeQuestion } from './gear.js';
import { isDone, allDone, missionTitle, missionDetail, reward, pickReview } from './missions.js';
import { NPCS, QUESTS, questState, questReward, rewardText, goalText, goalHint } from './quests.js';
import { ZONES } from './zones.js';
import { PRE, POST, TOPICS } from './quiz.js';
import { save, persist, reset, record, toCSV } from './store.js';
import { sfx } from './audio.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const TITLE = 'Organica';

const flaskSVG = `<svg viewBox="0 0 48 60" aria-hidden="true"><path class="liq" d="M7 36a17 17 0 1 0 34 0z"/><path class="gl" d="M18 3h12M20 4v16a17 17 0 1 0 8 0V4"/></svg>`;
const burnerSVG = `<svg viewBox="0 0 48 60" aria-hidden="true"><path class="liq" d="M24 4c8 9 11 14 11 20a11 11 0 0 1-22 0c0-6 5-9 6-14 2 2 3 4 3 7 2-3 3-7 2-13z"/><path class="gl" d="M19 38h10v12h-10zM12 56h24M24 50v6"/></svg>`;

export function buildHUD(on) {
  const chem = (s) => `<button class="chem" data-id="${s.id}" style="--c:${s.color}" title="${s.name}"><kbd>${s.key.toUpperCase()}</kbd><b>${sub(s.formula)}</b><small>${s.short || s.name}</small><i></i></button>`;
  const cond = (s) => `<button class="chem cond" data-cond="${s.id}" style="--c:${s.color}" title="${s.name}"><kbd>${s.key}</kbd><b>${sub(s.short)}</b></button>`;
  $('#hud').innerHTML = `
    <section class="who"><div class="lv"></div><div class="bars"><div class="bar hp"><span></span><em></em></div><div class="bar xp"><span></span></div></div></section>
    <section class="goal"><svg class="needle" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l6 18-6-4-6 4z"/></svg><p></p></section>
    <nav><button id="b-home" title="กลับโรงเตี๊ยม (H)">โรงเตี๊ยม</button><button id="b-quest" title="ภารกิจรายวัน (M)">ภารกิจ</button><button id="b-book" title="สมุดปฏิกิริยาและอัปเกรดสกิล (J)">สมุด</button><button id="b-bag" title="กระเป๋าและอุปกรณ์ (B)">กระเป๋า</button><button id="b-menu">เมนู</button></nav>
    <div class="toast" role="status"></div>
    <section class="bench">
      <div class="rack">
        <button class="slot" data-slot="0">${flaskSVG}<span></span></button>
        <button class="slot" data-slot="1">${flaskSVG}<span></span></button>
        <button class="slot burner" data-slot="2">${burnerSVG}<span></span></button>
        <button class="mix"><b>ผสม</b><small></small></button>
      </div>
      <div class="shelf organics">${SUBSTANCES.filter((s) => s.cls).map(chem).join('')}</div>
      <div class="shelf reagents">${SUBSTANCES.filter((s) => !s.cls).map(chem).join('')}</div>
      <div class="shelf conds">${CONDITIONS.map(cond).join('')}</div>
    </section>
    <button class="act" hidden><kbd>E</kbd><span></span></button>
    <div class="stick"><i></i></div>`;
  $('.act').onclick = () => on.act(); $('#b-home').onclick = () => on.home();
  $('.bench').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    b.blur();
    if (b.dataset.id) on.pick(b.dataset.id);
    else if (b.dataset.cond) on.cond(b.dataset.cond);
    else if (b.dataset.slot) on.clear(Number(b.dataset.slot));
    else on.cast();
  });
  $('#b-book').onclick = () => on.book();
  $('#b-bag').onclick = () => on.bag();
  $('#b-quest').onclick = () => on.quest();
  $('#b-menu').onclick = () => on.menu();
}

const unlocked = (s) => save.settings.unlockAll || save.level >= s.level;
export const isUnlocked = (id) => unlocked(SUB[id]);

export function drawBench(sel, preview, cdLeft) {
  for (const b of document.querySelectorAll('.chem[data-id]')) {
    const s = SUB[b.dataset.id], ok = unlocked(s), n = save.stock[s.id];
    b.disabled = !ok || n <= 0;
    b.classList.toggle('locked', !ok);
    b.classList.toggle('on', sel.subs.includes(s.id));
    b.lastElementChild.textContent = ok ? n : `Lv${s.level}`;
  }
  for (const b of document.querySelectorAll('.chem[data-cond]')) b.classList.toggle('on', sel.cond === b.dataset.cond);
  document.querySelectorAll('.slot').forEach((b, i) => {
    const x = i < 2 ? SUB[sel.subs[i]] : COND[sel.cond];
    b.classList.toggle('full', !!x);
    b.style.setProperty('--c', x ? x.color : 'transparent');
    b.lastElementChild.innerHTML = x ? sub(i < 2 ? x.formula : x.short) : i < 2 ? 'สาร' : 'ภาวะ';
    b.setAttribute('aria-label', x ? `เอา ${x.name} ออก` : i < 2 ? 'ช่องใส่สาร' : 'ช่องใส่ภาวะ');
  });
  const mix = $('.mix');
  mix.classList.toggle('ready', sel.subs.length === 2 && !!sel.cond && cdLeft <= 0);
  mix.lastElementChild.textContent = cdLeft > 0 ? `รอ ${cdLeft.toFixed(1)} วิ` : preview || '';
}

export function drawStatus(p) {
  $('.lv').textContent = `Lv ${save.level}`;
  $('.hp span').style.width = `${(p.hp / p.max) * 100}%`;
  $('.hp em').textContent = `${Math.ceil(p.hp)} / ${p.max}`;
  $('.xp span').style.width = `${Math.min(100, (save.xp / p.need) * 100)}%`;
}
export function setGoal(html, angle) {
  const p = $('.goal p'); if (p.innerHTML !== html) p.innerHTML = html;
  const n = $('.needle'); n.style.display = angle == null ? 'none' : ''; if (angle != null) n.style.transform = `rotate(${angle}rad)`;
}
let toastT;
// เบราว์เซอร์ตัดบรรทัดกลางศัพท์เคมี (แอล/คีน, เอส/เทอร์) จึงคั่นด้วยอักขระห้ามตัด U+2060 ระหว่างพยางค์
const TERMS = ['โซเดียมไฮโดรเจนคาร์บอเนต', 'โพแทสเซียมเปอร์แมงกาเนต', 'โซเดียมไฮดรอกไซด์', 'กรดคาร์บอกซิลิก', 'เอทิลเอทาโนเอต', 'เมทิลเอทาโนเอต', 'แอลกอฮอล์', 'แอลคอกซี', 'แอลคีน', 'แอลเคน', 'เอสเทอร์', 'เอทานอล', 'เอทิลเอมีน', 'เมทิลเอมีน', 'เอมีน', 'เอไมด์', 'เอทีน', 'มีเทน', 'โพรพีน', 'โพรเพน', 'โบรมีน', 'โซเดียม', 'ไฮโดรเจน', 'ไฮเดรชัน', 'ออกซิเจน', 'ไฮโดรลิซิส', 'คาร์บอกซิล', 'คาร์บอนิล', 'ไฮดรอกซิล', 'คาร์บอน', 'มอนสเตอร์', 'ไคเมรา', 'เมทัส', 'เอทิลา', 'โพรพา', 'บิวทัน', 'เพราะ'];
const TERM = new RegExp(TERMS.join('|'), 'g'), whole = (html) => String(html).replace(TERM, (w) => w.match(/[เแโใไ]?[ก-ฮ][ะ-ฺ็-๎]*/g).join('\u2060'));

export function toast(html, kind = '') {
  const t = $('.toast'); t.innerHTML = whole(html); t.className = `toast show ${kind}`;
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), kind === 'bad' ? 4800 : 3400);
}

export function floatText(x, y, text, kind) {
  const el = document.createElement('div'); el.className = `float ${kind}`; el.textContent = text;
  el.style.left = `${x}px`; el.style.top = `${y}px`;
  $('#labels').append(el); setTimeout(() => el.remove(), 1100);
}

// ---------- หน้าต่าง ----------
const modal = $('#modal'), talkEl = $('#talk');
let onClose = null;
export const isOpen = () => modal.classList.contains('open') || talkEl.classList.contains('open') || document.body.classList.contains('away') || document.body.classList.contains('title');
function open(html, { close = true, wide = false, after } = {}) {
  modal.innerHTML = `<div class="sheet ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" tabindex="-1">${close ? '<button class="x" aria-label="ปิด">✕</button>' : ''}${whole(html)}</div>`;
  modal.classList.add('open'); onClose = after || null;
  modal.dataset.close = close ? '1' : '';
  if (close) $('.x', modal).onclick = closeModal;
  $('.sheet', modal).focus({ preventScroll: true });
}
export function closeModal() {
  modal.classList.remove('open'); modal.innerHTML = '';
  const f = onClose; onClose = null; f && f();
}
addEventListener('keydown', (e) => {
  if (modal.classList.contains('open')) { if (e.key === 'Escape' && modal.dataset.close) closeModal(); return; }
  if (!talkEl.classList.contains('open')) return;
  if (e.key === 'Escape') return hush(true);
  const b = /^Digit[1-9]$/.test(e.code) && talkEl.querySelectorAll('[data-c]')[Number(e.code[5]) - 1]; if (b) b.click();
});

// ---------- โรงเตี๊ยม: ป้ายโต้ตอบ บทสนทนา และเควส ----------
export function setAct(text) { const b = $('.act'); b.hidden = !text; if (text && b.lastElementChild.textContent !== text) b.lastElementChild.textContent = text; }
let onHush = null;
export function hush(tell) { talkEl.classList.remove('open'); talkEl.innerHTML = ''; document.body.classList.remove('talking'); const f = onHush; if (tell) { onHush = null; f && f(); } }
/** choices: [{ label, kind, act }] ปุ่มสุดท้ายคือลาก่อนเสมอ */
export function talk(npc, text, choices, left) {
  onHush = left; document.body.classList.add('talking');
  const all = [...choices, { label: 'ลาก่อน', act: () => hush(true) }];
  talkEl.innerHTML = `<div class="speech" role="dialog" aria-label="คุยกับ${npc.name}"><header><b>${npc.name}</b><small>${npc.role}</small></header><p>${whole(text)}</p>
    <div class="choices">${all.map((c, i) => `<button data-c="${i}" class="${c.kind || ''}"><kbd>${i + 1}</kbd><span>${whole(c.label)}</span></button>`).join('')}</div></div>`;
  talkEl.classList.add('open');
  talkEl.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => { sfx.pick(); all[Number(b.dataset.c)].act(); }));
  $('[data-c]', talkEl).focus({ preventScroll: true });
}

const zoneOf = (x) => ZONES.find((z) => z.id === x.zone);
const SEAL = `<svg class="seal" viewBox="0 0 64 64" role="img" aria-label="ผ่านแล้ว"><path d="M32 3c5 0 7 4 11 5s9 0 12 4 1 8 3 12 5 6 4 11-5 6-6 10 0 9-4 12-8 1-12 3-6 4-11 3-6-5-10-6-9 1-11-3-1-8-3-12-4-7-3-11 5-6 6-10 1-9 5-11 8 0 11-2 5-5 8-5z"/><path d="M27 17h10M29 18v11L19 44a3 3 0 0 0 3 4h20a3 3 0 0 0 3-4L35 29V18M24 38h16"/></svg>`;
const paper = (x) => {
  const st = questState(save, x), again = !!save.quests[x.id], r = questReward(x, again), z = zoneOf(x);
  const label = { locked: `เปิดที่เลเวล ${x.level}`, open: 'รับเควสและออกเดินทาง', active: 'เดินทางไปทำต่อ', ready: `กลับไปส่งที่${NPCS[x.npc].name}`, done: 'ฝึกซ้ำอีกครั้ง' }[st];
  const busy = save.quest && save.quest.id !== x.id, item = r.item && `${SLOTS[r.item.slot].name}ปราบ${CLASSES[r.item.cls].name} (${RARITY[r.item.rar].name})`;
  return `<div class="deed">${again ? SEAL : ''}<h3>${x.title}</h3><p class="from">จาก${NPCS[x.npc].name} ${NPCS[x.npc].role}</p>
    <p class="story">${sub(x.story)}</p>
    <dl><dt>ต้องทำ</dt><dd>${goalText(x)}${st === 'active' || st === 'ready' ? ` <b>(${save.quest.have}/${x.goal.n})</b>` : ''}</dd><dt>สถานที่</dt><dd>${z.name}</dd><dt>ร่องรอย</dt><dd>${sub(goalHint(x, save.known))}</dd><dt>ได้เรียนรู้</dt><dd>${sub(x.aim)}</dd><dt>รางวัล</dt><dd>${[...rewardText(r), item].filter(Boolean).join(', ')}</dd></dl>
    ${busy && st !== 'locked' ? '<p class="note">รับได้ทีละหนึ่งเควส ส่งหรือวางเควสที่ถืออยู่ก่อน</p>' : `<button class="go" data-take="${x.id}" ${st === 'locked' || st === 'ready' ? 'disabled' : ''}>${label}</button>`}
    ${st === 'active' ? '<button class="drop" data-drop>วางเควสนี้</button>' : ''}</div>`;
};
const deedButtons = (on, redo) => {
  const b = $('[data-take]', modal), d = $('[data-drop]', modal);
  if (b) b.onclick = () => { onClose = null; closeModal(); on.take(b.dataset.take); };
  if (d) d.onclick = () => { save.quest = null; persist(); on.refresh(); redo(); };
};
/** เควสเดียวจากการคุยกับ NPC */
export function showQuest(x, on, after) { open(paper(x), { after }); $('.sheet', modal).classList.add('parchment'); deedButtons(on, () => showQuest(x, on, after)); }
/** กระดานเควส: รายการซ้าย รายละเอียดขวา */
export function showBoard(on, id = save.quest?.id || QUESTS.find((x) => questState(save, x) === 'open')?.id || QUESTS[0].id, top = 0) {
  const x = QUESTS.find((y) => y.id === id), done = QUESTS.filter((y) => save.quests[y.id]).length;
  const word = { locked: (y) => `เลเวล ${y.level}`, open: () => 'รับได้', active: (y) => `${save.quest.have}/${y.goal.n}`, ready: () => 'รอส่ง', done: () => 'ผ่านแล้ว' };
  open(`<div class="ledger"><section><h2>กระดานเควส</h2><p class="from">ผ่านแล้ว ${done} จาก ${QUESTS.length}</p><ul>${QUESTS.map((y) => { const st = questState(save, y); return `<li><button data-q="${y.id}" class="${st} ${y === x ? 'on' : ''}"><span>${y.title}<small>${NPCS[y.npc].name}, ${zoneOf(y).name}</small></span><em>${word[st](y)}</em></button></li>`; }).join('')}</ul></section>${paper(x)}</div>`, { wide: true });
  $('.sheet', modal).classList.add('parchment'); $('ul', modal).scrollTop = top;
  modal.querySelectorAll('[data-q]').forEach((b) => (b.onclick = () => { sfx.pick(); showBoard(on, b.dataset.q, $('ul', modal).scrollTop); if (innerWidth < 760) $('.deed', modal).scrollIntoView({ block: 'start' }); }));
  deedButtons(on, () => showBoard(on, id));
}
/** รางวัลเมื่อส่งเควส พร้อมสรุปเคมีที่ได้ฝึก */
export function showTurnIn(r, itemText, after) {
  const s = SKILL[r.quest.goal.skill]; sfx.found();
  open(`<div class="deed">${SEAL}<h3>${r.quest.title}</h3><p class="from">${r.again ? 'ฝึกซ้ำสำเร็จ' : 'เควสสำเร็จ'}</p>
    ${s ? `<div class="board">${equationHTML(s, s.recipes[0])}</div><p class="story">${sub(s.lesson)}</p>` : `<p class="story">${sub(r.quest.aim)}</p>`}
    <dl><dt>ได้รับ</dt><dd>${rewardText(r).join(', ')}${itemText ? `<br>${itemText}` : ''}</dd></dl><button class="go">รับรางวัล</button></div>`, { after });
  $('.sheet', modal).classList.add('parchment'); $('.go', modal).onclick = closeModal; $('.go', modal).focus({ preventScroll: true });
}
/** ฉากคั่นตอนเดินทาง: swap ทำงานตอนจอมืด */
export function journey(title, text, swap, done) {
  const el = $('#away'); el.innerHTML = `<div><h2>${whole(title)}</h2><p>${whole(text)}</p></div>`; document.body.classList.add('away');
  setTimeout(() => { swap(); setTimeout(() => { document.body.classList.remove('away'); done && done(); }, 1500); }, 520);
}

export function showDiscovery(skill, recipe, after) {
  sfx.found();
  open(`<div class="found" style="--c:${skill.color}">
      <p class="new">ค้นพบปฏิกิริยาใหม่</p><h2>${skill.name}</h2><p class="rxn">${skill.rxn}</p>
      <div class="board">${equationHTML(skill, recipe)}</div>
      <p>${sub(skill.lesson)}</p>
      <button class="go">บันทึกลงสมุดแล้วสู้ต่อ</button></div>`, { after });
  $('.go', modal).onclick = closeModal; $('.go', modal).focus({ preventScroll: true });
}

// ---------- ผลึกและการอัปเกรดสกิล ----------
const gem = (c) => `<svg class="gem" viewBox="0 0 20 22" style="--c:${CLASSES[c].color}" aria-hidden="true"><path d="M10 1l8 5v10l-8 5-8-5V6z"/><path d="M10 1v20M2 6l8 5 8-5" /></svg>`;
const canUpgrade = (s) => { const r = rankOf(save.ranks, s.id); return !!save.known[s.id] && r < MAX_RANK && !save.practice[s.id] && canPay(save.crystals, upgradeCost(s, r)); };
export const upgradeReady = () => SKILLS.some(canUpgrade);

function upgradeBox(s) {
  const r = rankOf(save.ranks, s.id), pips = `<span class="pips" aria-label="ระดับ ${r} จาก ${MAX_RANK}">${Array.from({ length: MAX_RANK }, (_, i) => `<i class="${i < r ? 'on' : ''}"></i>`).join('')}</span>`;
  if (r >= MAX_RANK) return `<div class="up"><span>ระดับ ${r} ${pips}</span><b>สูงสุดแล้ว</b></div>`;
  const cost = Object.entries(upgradeCost(s, r)).map(([c, n]) => `<span class="cost ${save.crystals[c] >= n ? '' : 'short'}" title="ผลึก${CLASSES[c].name}">${gem(c)}${save.crystals[c]}/${n}</span>`).join('');
  return `<div class="up"><span>ระดับ ${r} ${pips}</span><span class="costs">${cost}</span>
    ${save.practice[s.id] ? '<small>ใช้ปฏิกิริยานี้ให้สำเร็จอีก 1 ครั้ง แล้วกลับมาตอบใหม่</small>' : `<button data-up="${s.id}" ${canUpgrade(s) ? '' : 'disabled'}>อัปเกรด</button>`}</div>`;
}

export function showBook(on, top = 0) {
  const n = SKILLS.filter((s) => save.known[s.id]).length;
  open(`<h2>สมุดปฏิกิริยา</h2><p class="muted">ค้นพบแล้ว ${n} จาก ${SKILLS.length} ปฏิกิริยา สกิลแรงเป็น 2 เท่าเมื่อหมู่ฟังก์ชันของมอนสเตอร์เป็นสารตั้งต้น และแรงครึ่งเดียวเมื่อเป็นผลิตภัณฑ์</p>
    <div class="gems">${Object.entries(CLASSES).map(([c, x]) => `<span>${gem(c)}<b>${save.crystals[c]}</b> ${x.name}</span>`).join('')}</div>
    <p class="muted">ผลึกได้จากมอนสเตอร์หมู่เดียวกัน อัปเกรดหนึ่งระดับ แรงขึ้น ${RANK_POWER * 100}% และคูลดาวน์สั้นลง ${RANK_HASTE * 100}% ต้องตอบคำถามเรื่องปฏิกิริยานั้นให้ถูกก่อน</p>
    <div class="book">${SKILLS.map((s) => save.known[s.id]
      ? `<article style="--c:${s.color}"><h3>${s.name}<small>${s.rxn}</small></h3><div class="board">${equationHTML(s, s.recipes[0])}</div><p>${sub(s.lesson)}</p>
         <p class="muted">แพ้ทาง: ${[...new Set(s.recipes.flatMap((r) => r.in.map((i) => SUB[i].cls)).filter(Boolean))].map((c) => CLASSES[c].name).join(', ')} | ใช้สำเร็จ ${save.known[s.id]} ครั้ง</p>${upgradeBox(s)}</article>`
      : `<article class="unknown"><h3>ยังไม่ค้นพบ</h3><p>${sub(s.hint)}</p></article>`).join('')}</div>`, { wide: true });
  modal.scrollTop = top;
  modal.querySelectorAll('[data-up]').forEach((b) => (b.onclick = () => askUpgrade(SKILL[b.dataset.up], on, modal.scrollTop)));
}

function askUpgrade(skill, on, top) {
  const rank = rankOf(save.ranks, skill.id), q = makeQuestion(skill.id);
  open(`<div class="quiz"><h2>อัปเกรด${skill.name} เป็นระดับ ${rank + 1}</h2><p class="q">${sub(q.q)}</p>
    <div class="opts">${q.o.map((o, k) => `<button data-k="${k}"><b>${'กขคง'[k]}</b><span>${sub(o)}</span></button>`).join('')}</div></div>`);
  modal.querySelectorAll('.opts button').forEach((b) => (b.onclick = () => {
    const chose = Number(b.dataset.k), ok = chose === q.a;
    record({ quiz: q.q, skill: skill.rxn, rank: rank + 1, ok, chose: q.o[chose] });
    if (ok) {
      for (const [c, n] of Object.entries(upgradeCost(skill, rank))) save.crystals[c] -= n;
      save.ranks[skill.id] = rank + 1; sfx.found();
    } else { save.practice[skill.id] = true; sfx.miss(); }
    persist(); on.refresh();
    open(`<div class="found" style="--c:${skill.color}"><p class="new">${ok ? 'ตอบถูก' : 'ยังไม่ถูก ผลึกยังอยู่ครบ'}</p><h2>${skill.name}</h2>
      <p class="rxn">${ok ? `ระดับ ${rank + 1} แรงขึ้นและพร้อมใช้เร็วขึ้น` : `คำตอบคือ ${sub(q.o[q.a])}`}</p>
      <div class="board">${equationHTML(skill, q.recipe)}</div><p>${sub(skill.lesson)}</p>
      ${ok ? '' : '<p class="muted">ใช้ปฏิกิริยานี้ให้สำเร็จอีก 1 ครั้ง แล้วกลับมาตอบคำถามใหม่ได้</p>'}
      <button class="go">กลับไปที่สมุด</button></div>`);
    $('.go', modal).onclick = () => showBook(on, top); $('.go', modal).focus({ preventScroll: true });
  }));
}

// ---------- กระเป๋าและอุปกรณ์ ----------
const ICON = {
  wand: '<path d="M14 42L34 10"/><circle cx="36" cy="7" r="4"/><path d="M8 44h12"/>',
  coat: '<path d="M16 6l-9 6 3 10 5-2v24h18V20l5 2 3-10-9-6-8 7z"/><path d="M24 13v31M28 24h1M28 32h1"/>',
  goggles: '<rect x="5" y="17" width="16" height="14" rx="6"/><rect x="27" y="17" width="16" height="14" rx="6"/><path d="M21 23h6M5 22l-3-2M43 22l3-2"/>',
  gloves: '<path d="M14 44V28l-5-7 4-3 5 6V8h4v12h2V5h4v15h2V9h4v14l-2 8v13z"/>',
};
const itemIcon = (slot, item) => `<svg class="icon" viewBox="0 0 48 48" style="--c:${item ? CLASSES[item.cls].color : 'transparent'}" aria-hidden="true">${ICON[slot]}</svg>`;
const better = (item, now) => { const a = itemStats(item).main, b = now ? itemStats(now).main : 0, d = Math.round((a - b) * 10) / 10; return d > 0 ? `<em class="yes">+${d}</em>` : d < 0 ? `<em class="no">${d}</em>` : ''; };
const lines = (item, now) => { const s = itemStats(item); return `<span>${SLOTS[item.slot].label(s.main)} ${now === undefined ? '' : better(item, now)}</span><span>แรงขึ้น ${s.bane}% ต่อ${CLASSES[item.cls].name}</span>`; };

export function showBag(on, top = 0) {
  save.fresh = 0; on.refresh();
  const t = gearTotals(save.gear), bane = Object.entries(t.bane).map(([c, v]) => `ต่อ${CLASSES[c].name} +${v}%`);
  const total = [t.power && `พลังสกิล +${t.power}%`, t.hp && `พลังชีวิต +${t.hp}`, t.guard && `รับดาเมจน้อยลง ${t.guard}%`, t.haste && `คูลดาวน์ลดลง ${t.haste}%`, ...bane].filter(Boolean);
  open(`<h2>กระเป๋าและอุปกรณ์</h2>
    <div class="worn">${Object.entries(SLOTS).map(([k, x]) => { const i = save.gear[k]; return `<article class="${i ? '' : 'none'}" style="--q:${i ? RARITY[i.rar].color : '#39426b'}">${itemIcon(k, i)}<div><h3>${i ? itemName(i) : x.name}</h3>${i ? `<small>${RARITY[i.rar].name} เลเวล ${i.lv}</small>${lines(i)}` : '<small>ยังไม่ได้สวม</small>'}</div></article>`; }).join('')}</div>
    <p class="muted">${total.length ? `รวมตอนนี้: ${total.join(', ')}` : 'มอนสเตอร์มีโอกาสทำอุปกรณ์ตก เดินไปเก็บกล่องที่เรืองแสงได้เลย'}</p>
    <h3>ในกระเป๋า ${save.bag.length} / ${BAG_MAX}</h3>
    <div class="items">${save.bag.map((i, k) => `<article style="--q:${RARITY[i.rar].color}">${itemIcon(i.slot, i)}<div><h3>${itemName(i)}</h3><small>${RARITY[i.rar].name} เลเวล ${i.lv}</small>${lines(i, save.gear[i.slot])}
      <p><button data-wear="${k}">สวม</button><button data-melt="${k}">แยกเป็นผลึก ${gem(i.cls)}${RARITY[i.rar].salvage}</button></p></div></article>`).join('') || '<p class="muted">ยังไม่มีของ</p>'}</div>
    ${save.bag.some((i) => i.rar === 0) ? '<button class="danger" data-meltall>แยกของเกรดมาตรฐานทั้งหมดเป็นผลึก</button>' : ''}`, { wide: true });
  modal.scrollTop = top;
  const redo = () => { persist(); on.gear(); sfx.pick(); showBag(on, modal.scrollTop); };
  modal.querySelectorAll('[data-wear]').forEach((b) => (b.onclick = () => {
    const k = Number(b.dataset.wear), item = save.bag[k], old = save.gear[item.slot];
    save.gear[item.slot] = item; if (old) save.bag[k] = old; else save.bag.splice(k, 1); redo();
  }));
  modal.querySelectorAll('[data-melt]').forEach((b) => (b.onclick = () => { salvage(save.bag.splice(Number(b.dataset.melt), 1)[0]); redo(); }));
  const all = $('[data-meltall]', modal);
  if (all) all.onclick = () => { save.bag.filter((i) => i.rar === 0).forEach(salvage); save.bag = save.bag.filter((i) => i.rar > 0); redo(); };
}
export const salvage = (item) => { save.crystals[item.cls] += RARITY[item.rar].salvage; };

// ---------- ภารกิจรายวัน ----------
export function showMissions(on) {
  const d = save.daily, end = allDone(d); d.seen = true; persist(); on.refresh();
  const prize = (m) => { const r = reward(m); return r.xp ? `EXP ${r.xp}` : Object.entries(r.crystals).map(([c, n]) => `${gem(c)}${n} ผลึก${CLASSES[c].name}`).join(' '); };
  const action = (m, i) => isDone(m) ? '<b class="yes">สำเร็จแล้ว</b>'
    : m.kind === 'review' ? (Object.keys(save.known).length ? '<button data-review>เริ่มทบทวน</button>' : '<small>ค้นพบปฏิกิริยาแรกก่อน แล้วกลับมาทบทวน</small>')
      : `<button data-track="${i}">${d.track === i ? 'เลิกนำทาง' : 'นำทาง'}</button>`;
  open(`<h2>ภารกิจวันนี้</h2><p class="muted">เลือกจากหมู่ฟังก์ชันที่ยังฝึกน้อยหรือพลาดบ่อย ทำครบ 3 ข้อได้อุปกรณ์คุณภาพสูงขึ้นไป 1 ชิ้น${save.days ? ` ทำครบมาแล้ว ${save.days} วัน` : ''}</p>
    <div class="quests">${d.list.map((m, i) => `<article class="${isDone(m) ? 'done' : ''}"><h3>${missionTitle(m)}</h3><p>${sub(missionDetail(m))}</p>
      <div class="track" role="progressbar" aria-valuenow="${m.have}" aria-valuemax="${m.n}" aria-label="${missionTitle(m)}">${Array.from({ length: m.n }, (_, k) => `<i class="${k < m.have ? 'on' : ''}"></i>`).join('')}</div>
      <div class="up"><span>${m.have} / ${m.n}</span><span>${prize(m)}</span>${action(m, i)}</div></article>`).join('')}</div>
    ${end ? '<p>ครบทุกข้อแล้ว พรุ่งนี้มีภารกิจชุดใหม่</p>' : ''}`);
  modal.querySelectorAll('[data-track]').forEach((b) => (b.onclick = () => { const i = Number(b.dataset.track); d.track = d.track === i ? -1 : i; persist(); on.refresh(); closeModal(); }));
  const r = $('[data-review]', modal); if (r) r.onclick = () => askReview(on);
}

export function askReview(on, last, free) {
  const id = pickReview(save, last), skill = SKILL[id], q = makeQuestion(id), m = save.daily.list.find((x) => x.kind === 'review');
  open(`<div class="quiz"><h2>${free ? 'เอทิลาถามว่า' : `ทบทวน ถูกแล้ว ${m.have} จาก ${m.n} ข้อ`}</h2><p class="q">${sub(q.q)}</p>
    <div class="opts">${q.o.map((o, k) => `<button data-k="${k}"><b>${'กขคง'[k]}</b><span>${sub(o)}</span></button>`).join('')}</div></div>`);
  modal.querySelectorAll('.opts button').forEach((b) => (b.onclick = () => {
    const chose = Number(b.dataset.k), ok = chose === q.a;
    record({ quiz: q.q, skill: skill.rxn, review: true, ok, chose: q.o[chose] });
    if (ok) { sfx.gain(); on.mission({ type: 'review' }); } else sfx.miss();
    persist(); on.refresh();
    open(`<div class="found" style="--c:${skill.color}"><p class="new">${ok ? (free ? 'ตอบถูก' : `ตอบถูก ${m.have} จาก ${m.n} ข้อ`) : 'ยังไม่ถูก อ่านสมการนี้ก่อนไปข้อถัดไป'}</p><h2>${skill.name}</h2>
      <p class="rxn">${ok ? skill.rxn : `คำตอบคือ ${sub(q.o[q.a])}`}</p><div class="board">${equationHTML(skill, q.recipe)}</div><p>${sub(skill.lesson)}</p>
      <button class="go">${!free && isDone(m) ? 'กลับไปที่ภารกิจ' : 'ข้อถัดไป'}</button></div>`);
    $('.go', modal).onclick = () => (!free && isDone(m) ? showMissions(on) : askReview(on, id, free)); $('.go', modal).focus({ preventScroll: true });
  }));
}

export function drawBadges() {
  $('#b-quest').classList.toggle('dot', !!save.daily && !save.daily.seen);
  $('#b-book').classList.toggle('dot', upgradeReady());
  $('#b-bag').classList.toggle('dot', save.fresh > 0);
}

export function showMenu(on) {
  const s = save.student, score = (x) => (x ? `${x.score} / ${TOPICS.length}` : 'ยังไม่ได้ทำ');
  open(`<h2>เมนู</h2>
    <dl class="info"><dt>ผู้เล่น</dt><dd>${s ? `${esc(s.nick)} ห้อง ${esc(s.room)} เลขที่ ${esc(s.no)}` : 'ยังไม่ระบุ'}</dd>
      <dt>แบบทดสอบก่อนเรียน</dt><dd>${score(save.pre)}</dd><dt>แบบทดสอบหลังเรียน</dt><dd>${score(save.post)}</dd></dl>
    <div class="stack">
      ${save.pre ? '' : '<button data-a="pre">ทำแบบทดสอบก่อนเรียน</button>'}
      ${save.post ? '<button data-a="result">ดูผลก่อน–หลังเรียน</button>' : '<button data-a="post">ทำแบบทดสอบหลังเรียน</button>'}
      <button data-a="csv">ส่งออกผลเป็นไฟล์ CSV</button>
      <button data-a="look">เปลี่ยนตัวละครเป็น${save.look === 'm' ? 'หญิง' : 'ชาย'}</button></div>
    <h3>สำหรับครู</h3>
    <label class="check"><input type="checkbox" id="o-all" ${save.settings.unlockAll ? 'checked' : ''}> ปลดล็อกสารทุกตัว (ใช้สาธิต)</label>
    <label class="check"><input type="checkbox" id="o-snd" ${save.settings.sound ? 'checked' : ''}> เปิดเสียง</label>
    <button class="danger" data-a="reset">ล้างข้อมูลผู้เล่นในเครื่องนี้</button>`);
  $('#o-all').onchange = (e) => { save.settings.unlockAll = e.target.checked; persist(); on.refresh(); };
  $('#o-snd').onchange = (e) => { save.settings.sound = e.target.checked; persist(); };
  modal.querySelectorAll('[data-a]').forEach((b) => (b.onclick = () => {
    const a = b.dataset.a;
    if (a === 'pre' || a === 'post') { onClose = null; runQuiz(a, () => {}); }
    if (a === 'result') showResult();
    if (a === 'csv') exportCSV();
    if (a === 'look') { on.look(); closeModal(); }
    if (a === 'reset') {
      if (b.dataset.sure) { reset(); location.reload(); } else { b.dataset.sure = '1'; b.textContent = 'กดอีกครั้งเพื่อล้างคะแนนและความคืบหน้าทั้งหมด'; }
    }
  }));
}

async function exportCSV() {
  const s = save.student || {}, name = `organica_${[s.room, s.no].filter(Boolean).join('-').replace(/[^\wก-๙.-]/g, '-') || 'player'}.csv`;
  const file = new File([toCSV()], name, { type: 'text/csv' });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// ---------- แบบทดสอบ ----------
export function runQuiz(kind, done) {
  const set = kind === 'pre' ? PRE : POST, picks = [];
  const step = () => {
    const i = picks.length, it = set[i];
    open(`<div class="quiz"><div class="dots" aria-label="ข้อ ${i + 1} จาก ${set.length}">${set.map((_, k) => `<i class="${k < i ? 'done' : k === i ? 'now' : ''}"></i>`).join('')}</div>
      <h2>${kind === 'pre' ? 'แบบทดสอบก่อนเรียน' : 'แบบทดสอบหลังเรียน'}</h2>
      <p class="q">${i + 1}. ${sub(it.q)}</p>
      <div class="opts">${it.o.map((o, k) => `<button data-k="${k}"><b>${'กขคง'[k]}</b><span>${sub(o)}</span></button>`).join('')}</div>
      ${kind === 'pre' && i === 0 ? '<p class="muted">ยังไม่เคยเรียนก็ไม่เป็นไร เลือกข้อที่คิดว่าใช่ ผลนี้ใช้เทียบกับหลังเล่นเท่านั้น</p>' : ''}</div>`, { close: false });
    modal.querySelectorAll('.opts button').forEach((b) => (b.onclick = () => {
      picks.push(Number(b.dataset.k)); sfx.pick();
      if (picks.length < set.length) return step();
      const right = set.map((x, k) => x.a === picks[k]);
      save[kind] = { t: new Date().toISOString(), picks, right, score: right.filter(Boolean).length };
      persist();
      if (kind === 'post') return showResult(done);
      open(`<h2>บันทึกคำตอบแล้ว</h2><p>ได้ ${save.pre.score} จาก ${set.length} คะแนน หลังเล่นแล้วจะมีข้อสอบอีกชุดที่วัดเรื่องเดียวกัน เพื่อดูว่าเก่งขึ้นตรงไหน</p><button class="go">เข้าโรงเตี๊ยม</button>`, { close: false, after: done });
      $('.go', modal).onclick = closeModal;
    }));
  };
  step();
}

export function showResult(after) {
  const { pre, post } = save, max = TOPICS.length, mark = (s, i) => (s ? `<td class="${s.right[i] ? 'yes' : 'no'}">${s.right[i] ? 'ถูก' : 'ผิด'}</td>` : '<td>–</td>');
  open(`<h2>ผลก่อนและหลังเรียน</h2>
    <p class="score">${pre ? pre.score : '–'} <small>ก่อน</small> <b>${post.score}</b> <small>หลัง จาก ${max}</small></p>
    <table><thead><tr><th>เรื่อง</th><th>ก่อน</th><th>หลัง</th></tr></thead><tbody>${TOPICS.map((t, i) => `<tr><td>${t}</td>${mark(pre, i)}${mark(post, i)}</tr>`).join('')}</tbody></table>
    <button class="go">ส่งออกผลเป็นไฟล์ CSV</button>`, { after });
  $('.go', modal).onclick = exportCSV;
}

// ---------- หน้าแรก ----------
export function showTitle() {
  document.body.classList.add('title');
  const s = save.student, el = $('#title'); let go = null;
  el.innerHTML = `<h1>${TITLE}</h1><p class="tag">สถาบันเวทเคมีอินทรีย์</p>
    <form>${s ? `<p>ยินดีต้อนรับกลับ ${esc(s.nick)}</p>` : `
      <div class="row"><label>ห้อง<input name="room" required maxlength="10" placeholder="6/1"></label><label>เลขที่<input name="no" required maxlength="4" inputmode="numeric" placeholder="12"></label></div>
      <label>ชื่อเล่น<input name="nick" required maxlength="20" autocomplete="off"></label>
      <fieldset class="who-am"><legend>ตัวละคร</legend><label><input type="radio" name="look" value="f" checked><span>หญิง</span></label><label><input type="radio" name="look" value="m"><span>ชาย</span></label></fieldset>`}
      <button class="go" disabled>กำลังจุดตะเกียงในโรงเตี๊ยม</button></form>`;
  const b = $('.go', el);
  $('form', el).onsubmit = (e) => {
    e.preventDefault(); if (!go) return;
    if (!s) { const { look, ...who } = Object.fromEntries(new FormData(e.target)); save.look = look; save.student = Object.fromEntries(Object.entries(who).map(([k, v]) => [k, v.trim()])); persist(); }
    document.body.classList.remove('title'); el.innerHTML = '';
    if (save.pre) go(); else runQuiz('pre', go);
  };
  return {
    ready(start) { go = start; b.disabled = false; b.textContent = s ? 'เล่นต่อ' : 'เริ่มเรียน'; },
    fail() { b.type = 'button'; b.disabled = false; b.textContent = 'โหลดฉากไม่สำเร็จ แตะเพื่อลองใหม่'; b.onclick = () => location.reload(); },
  };
}
