// บอตเล่นตั้งแต่เลเวล 1 จนล้มบอส ใช้ดูสมดุล เรียกในเบราว์เซอร์ตอนพัฒนา: (await import('/tests/bot.js')).play({ upgrade: true })
import { SKILLS, SUB, multiplier } from '../src/chem.js';
import { ZONES } from '../src/world.js';
import { MAX_RANK, canPay, upgradeCost, rankOf, itemStats } from '../src/gear.js';

export async function play({ upgrade, limit = 1500 }) {
  const g = window.__game, { save, P, monsters, sel, pickups } = g, draw = g.renderer.render;
  g.renderer.render = () => {};
  Object.assign(save, { level: 1, xp: 0, bossDown: false, known: {}, kills: {}, ranks: {}, practice: {}, bag: [], fresh: 0, log: [], post: null });
  for (const k in save.stock) save.stock[k] = 8; for (const k in save.crystals) save.crystals[k] = 0; for (const k in save.gear) save.gear[k] = null;
  save.settings.sound = false; g.panel.gear(); P.hp = P.max;
  let t = 0, casts = 0, deaths = 0, wasDead = false, dryT = 0, yieldAt = 0; const levelAt = {}, bossT = { from: 0, casts: 0 };
  const run = (s) => { g.run(s); t += s; if (P.dead && !wasDead) deaths++; wasDead = !!P.dead; };
  while (!save.bossDown && t < limit) {
    if (t > yieldAt) { yieldAt = t + 20; await new Promise((r) => setTimeout(r)); }
    const btn = document.querySelector('#modal.open .go'); if (btn) btn.click();
    levelAt[save.level] ??= Math.round(t);
    if (P.dead) { run(0.5); continue; }
    if (upgrade) {
      for (const s of SKILLS) { const r = rankOf(save.ranks, s.id); if (save.known[s.id] && r < MAX_RANK && canPay(save.crystals, upgradeCost(s, r))) { for (const [c, n] of Object.entries(upgradeCost(s, r))) save.crystals[c] -= n; save.ranks[s.id] = r + 1; t += 12; } }
      save.bag = save.bag.filter((i) => { const now = save.gear[i.slot]; if (!now || itemStats(i).main > itemStats(now).main) { save.gear[i.slot] = i; g.panel.gear(); t += 5; } return false; });
    } else if (Object.values(save.gear).some(Boolean)) { for (const k in save.gear) save.gear[k] = null; g.panel.gear(); }
    const zone = [...ZONES].reverse().find((z) => z.level <= save.level);
    const m = monsters.filter((x) => !x.dead && x.zone.id === zone.id).sort((a, b) => a.pos.distanceTo(P.pos) - b.pos.distanceTo(P.pos))[0];
    if (!m) { run(1); continue; }
    const loot = pickups.find((p) => !p.off && Math.hypot(p.m.position.x - P.pos.x, p.m.position.z - P.pos.z) < 14 && (!p.home || dryT > 0));
    const go = (x, z, near) => { const dx = x - P.pos.x, dz = z - P.pos.z, d = Math.hypot(dx, dz); if (d > near) { const k = Math.min(d - near, 8.2 * 0.3) / d; P.pos.x += dx * k; P.pos.z += dz * k; } return d; };
    if (loot) { go(loot.m.position.x, loot.m.position.z, 0.5); run(0.3); dryT -= 0.3; continue; }
    if (go(m.pos.x, m.pos.z, 11) > 18) { run(0.3); continue; }
    if (m.boss && !bossT.from) { bossT.from = t; bossT.casts = casts; }
    // ผู้เล่นที่อ่านหมู่ฟังก์ชันได้: เลือกแพ้ทางที่พร้อมใช้
    const best = SKILLS.flatMap((s) => s.recipes.map((r) => ({ s, r, v: s.power * multiplier(s, r, m.cls) + (P.hp < P.max * 0.5 && s.effect === 'heal' ? 200 : P.hp < P.max * 0.7 && s.effect === 'shield' ? 100 : 0) })))
      .filter(({ s, r }) => (g.cooldown[s.id] || 0) <= g.time() && r.in.every((i) => save.level >= SUB[i].level && save.stock[i] > 0)).sort((a, b) => b.v - a.v)[0];
    if (!best) { dryT = 4; run(0.5); continue; }
    sel.subs = [...best.r.in]; sel.cond = best.r.cond[0]; const before = save.log.length; g.cast(); if (save.log.length > before) casts++;
    for (let i = 0; i < 6; i++) { // เวลาที่นักเรียนใช้เลือกสาร ระหว่างนั้นเดินถอยถ้ามอนสเตอร์เข้าใกล้
      const c = monsters.filter((x) => !x.dead).sort((x, y) => x.pos.distanceTo(P.pos) - y.pos.distanceTo(P.pos))[0], d = c.pos.distanceTo(P.pos);
      if (d < 7 && t % 3 < 2) { P.pos.x -= ((c.pos.x - P.pos.x) / d) * 2; P.pos.z -= ((c.pos.z - P.pos.z) / d) * 2; }
      run(0.3);
    }
  }
  g.renderer.render = draw;
  return { upgrade, bossDown: save.bossDown, seconds: Math.round(t), casts, deaths, levelAt, boss: { seconds: Math.round(t - bossT.from), casts: casts - bossT.casts }, ranks: save.ranks, gear: Object.values(save.gear).filter(Boolean).map((i) => `${i.slot} ${i.rar} Lv${i.lv}`), power: g.worn().power, max: P.max };
}
