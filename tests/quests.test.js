import test from 'node:test';
import assert from 'node:assert/strict';
import { SKILLS, SKILL, SUB, CLASSES, MOLECULES, multiplier } from '../src/chem.js';
import { CLASS_ZONE } from '../src/missions.js';
import { SLOTS } from '../src/gear.js';
import { NPCS, QUESTS, questState, accept, advance, turnIn, questReward, goalText, goalHint, nextQuest, questClass } from '../src/quests.js';

const fresh = (o = {}) => ({ level: 1, quest: null, quests: {}, crystals: Object.fromEntries(Object.keys(CLASSES).map((c) => [c, 0])), settings: {}, ...o });
const LEVEL = { hydro: 1, alcohol: 2, acid: 3, ester: 4, boss: 6 };

test('เควสครอบคลุมทุกปฏิกิริยาในสมุดยกเว้นการเผาไหม้ ปฏิกิริยาละหนึ่งเควส', () => {
  const used = QUESTS.filter((x) => x.goal.skill).map((x) => x.goal.skill).sort();
  assert.deepEqual(used, SKILLS.map((s) => s.id).filter((s) => s !== 'combustion').sort());
  assert.equal(QUESTS.at(-1).goal.kind, 'boss');
});

test('ทุกเควสทำได้จริง: สารปลดล็อกแล้ว และในเขตนั้นมีมอนสเตอร์ที่แพ้ทาง', () => {
  for (const x of QUESTS) {
    assert.ok(NPCS[x.npc] && SLOTS[x.gift] && LEVEL[x.zone] <= x.level, x.id);
    assert.ok(goalText(x).length > 8 && x.story.length > 40 && x.aim.length > 10);
    if (x.goal.kind === 'boss') continue;
    const s = SKILL[x.goal.skill], r = s.recipes[0];
    assert.ok(r.in.every((i) => SUB[i].level <= x.level), `${x.id} สารยังล็อก`);
    const here = Object.values(MOLECULES).map((m) => m.cls).filter((c) => CLASS_ZONE[c] === x.zone);
    assert.ok(here.some((c) => multiplier(s, r, c) === 2), `${x.id} ไม่มีเป้าในเขต`);
    assert.equal(CLASS_ZONE[questClass(x)], x.zone, `${x.id} นำทางผิดเขต`);
  }
});

test('คำใบ้ไม่เฉลยภาวะ และไม่บอกคู่สารก่อนค้นพบเอง', () => {
  for (const x of QUESTS.filter((y) => y.goal.skill)) {
    assert.equal(goalHint(x, {}), SKILL[x.goal.skill].hint);
    assert.ok(goalHint(x, { [x.goal.skill]: 1 }).startsWith('ใช้ '));
  }
});

test('วงจรเควส: รับ ทำ ส่ง และรับได้ทีละหนึ่ง', () => {
  const s = fresh(); assert.equal(nextQuest(s).id, 'q1');
  assert.equal(accept(s, 'q4'), false); // เลเวลไม่ถึง
  assert.ok(accept(s, 'q1')); assert.equal(accept(s, 'q2'), false);
  assert.equal(advance(s, { type: 'cast', skill: 'bromination', mult: 1 }), null);
  assert.equal(advance(s, { type: 'cast', skill: 'hydration', mult: 2 }), null);
  assert.equal(turnIn(s), null);
  const hit = { type: 'cast', skill: 'bromination', mult: 2 };
  assert.deepEqual([advance(s, hit), advance(s, hit), advance(s, hit), advance(s, hit)], ['step', 'step', 'ready', null]);
  const r = turnIn(s, 't'); assert.equal(r.quest.id, 'q1'); assert.equal(r.item.slot, 'wand'); assert.equal(s.crystals.alkene, 4);
  assert.equal(questState(s, r.quest), 'done'); assert.equal(s.quest, null); assert.equal(nextQuest(s).id, 'q2');
});

test('ทำซ้ำได้เพื่อฝึก แต่รางวัลลดลงและไม่ได้อุปกรณ์อีก', () => {
  const s = fresh({ quests: { q1: 't' } }); assert.ok(accept(s, 'q1'));
  for (let i = 0; i < 3; i++) advance(s, { type: 'cast', skill: 'bromination', mult: 2 });
  const r = turnIn(s, 'u'); assert.equal(r.again, true); assert.equal(r.item, null); assert.equal(r.xp, questReward(QUESTS[0], false).xp / 2); assert.equal(s.quests.q1, 't');
});

test('บอสนับเมื่อล้มไคเมราเท่านั้น', () => {
  const s = fresh({ level: 6 }); assert.ok(accept(s, 'q12'));
  assert.equal(advance(s, { type: 'cast', skill: 'bromination', mult: 2 }), null);
  assert.equal(advance(s, { type: 'boss' }), 'ready');
});
