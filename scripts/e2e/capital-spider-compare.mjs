import assert from 'node:assert/strict'
import { passageSource } from './baihe-passage-compare.mjs'
import { compareSide } from './baihe-side-evidence.mjs'
import { spider } from './capital-spider.mjs'
import { ambush } from './capital-spider-stage.mjs'
import { fieldSounds } from './mountain-audio.mjs'
import { objectState, plainPages, releasedStride, result, runOrder } from './mountain-dialogue.mjs'
import { rewardEvidence } from './story-reward-compare.mjs'
import { asset } from './story-world-frames.mjs'
import { restoreMusicEvents } from './suzhou-recording.mjs'

const reward = {
  id: 'spider',
  roles: ['lin-yueru', 'li-xiaoyao'],
  indices: [2, 0],
  contact: ['s139', 'e2346', [69, 31, 0]],
  roster: [[498, 2450]],
  files: ['data/extracted/data/battle-sprite/enemy/99.rle'],
  script: 21672,
  team: 43,
  field: 11,
  music: 39,
  continuation: 21691,
  cash: 0,
  exp: 420,
  dropSlot: 0,
  pages: 2,
}

function admit({ commands, scenes, definitions, raw, teams, enemies, groups }) {
  const doc = definitions.s139
  const trap = scenes.s139.eventObjects.find((e) => e.id === 2346)
  const sprite = scenes.s139.eventObjects.find((e) => e.id === 2347)
  assert.deepEqual(
    [trap.x, trap.y, trap.triggerLabel, trap.triggerMode, trap.sState],
    [608, 784, 'L_21672', 5, 1],
  )
  assert.deepEqual(
    [sprite.x, sprite.y, sprite.spriteNum, sprite.autoLabel, sprite.sState],
    [576, 688, 481, 'L_21663', 0],
  )
  assert.deepEqual([doc.battleFieldId, doc.battleMusic], [11, 'music.pal.039'])
  for (const [i, op, n] of [
    [21647, 74, 11],
    [21648, 69, 39],
    [21649, 67, 36],
    [21676, 71, 182],
  ]) {
    assert.deepEqual([commands[i].opcode, ...commands[i].operands], [op, n, 0, 0])
  }
  assert.deepEqual(
    [commands[21690].opcode, commands[21690].operands, commands[21691].op],
    [7, [43, 41075, 0], 'end'],
  )
  const stage = doc.entities.find((e) => e.id === 'e2346').behaviors.trigger.default.flow.stages[0]
  const start = stage.body.at(-1)
  assert.deepEqual([start.kind, start.enemyTeamId, start.boss], ['startBattle', 'team-43', true])
  assert.deepEqual(raw.teams[43].enemyObjectIndexes, [498, 65535, 65535, 65535, 65535])
  assert.deepEqual(teams.find((e) => e.id === 'team-43').slots, ['enemy-498'])
  const { enemyId, scriptOnTurnStart, scriptOnReady, scriptOnBattleEnd } = raw.objects.find(
    (o) => o.objectIndex === 498,
  )
  assert.deepEqual(
    [enemyId, scriptOnTurnStart, scriptOnReady, scriptOnBattleEnd],
    [99, 0, 0, 42828],
  )
  const disk = raw.enemies.find((e) => e.id === enemyId)
  const enemy = enemies.find((e) => e.id === 'enemy-498')
  assert.deepEqual(
    [enemy.battleSprite, enemy.yPosOffset, enemy.ai.hooks, enemy.sounds.death],
    ['enemy-battle-99', 0, undefined, 'sound.pal.246'],
  )
  for (const data of [disk, enemy.stats])
    assert.deepEqual([data.health, data.exp, data.cash], [2450, 420, 0])
  assert.deepEqual([disk.idleFrames, disk.deathSound, disk.yPosOffset], [2, 246, 0])
  assert.deepEqual(
    commands.slice(42828, 42832).map((q) => q.op),
    ['giveItem', 'setDialogStyleNarration', 'showDialog', 'end'],
  )
  assert.deepEqual(
    [commands[42828].itemId, commands[42828].count, commands[42830].messageIndex],
    [152, 0, 13349],
  )
  assert.deepEqual(enemy.onDefeated, [
    { kind: 'giveItem', itemId: '152' },
    {
      kind: 'dialog',
      cue: { identity: { kind: 'narration' }, slot: 'narration', rows: [{ text: 'dlg.13349' }] },
    },
  ])
  assert.equal(groups.length, 2)
}
export async function spiderSource() {
  const source = await passageSource(
    ['s139'],
    [{ scene: 's139', first: 21672, last: 21689, initialSlot: 'bottom' }],
  )
  admit(source)
  return { ...source, spec: { ...spider, projectEntryFrames: releasedStride } }
}

export function inspectSpider(ctx, source) {
  const { r, rows, story, recording, original, save, steps } = ctx
  const game = r.engine === 'game'
  const runs = runOrder(ctx, [['s139', 2346, 21672], ...(game ? [['s139', 2346, 21691]] : [])])
  const events = recording.events
  assert.deepEqual(
    events
      .filter((e) => e.kind === 'scene-route-trigger')
      .map((e) => [e.scene, e.owner, e.position]),
    [reward.contact],
  )
  assert.deepEqual(
    [...steps.delivered.keys()].filter((a) => a.phase !== 'terminal-save').map((a) => a.phase),
    ['watch-out', 'watch-out', ...r.settlement.map(() => 'story-battle')],
  )
  const { state, cast, note, witnesses, entry } = rewardEvidence(ctx, source, reward)
  const before = rows.slice(
    0,
    rows.findIndex((q) => q.effects.battle),
  )
  const pages = plainPages(
    ctx,
    source,
    rows.filter((q) => q.world && !q.effects.battle),
  )
  const ambient = fieldSounds(ctx, source, [182, 246])
  const score = events.filter((e) => e.kind.startsWith('music-'))
  assert(score.every((q) => q.context === 'running'))
  const music = score.map((e) => [e.kind, e.track])
  const intro = restoreMusicEvents(r, 36)
  assert.deepEqual(music, [
    ...intro,
    ['music-stop', 36],
    ['music-start', 39],
    ['music-start', 2],
    ['music-start', 36],
  ])
  assert.equal(asset(rows.at(-1).effects.music), 36)
  const prior = JSON.parse(original)
  for (const [world, armed] of [
    [prior, 1],
    [save, 0],
  ]) {
    assert.deepEqual(
      [objectState(world, 's139', 2346, 1), objectState(world, 's139', 2347, 0)],
      [armed, 0],
    )
    if (game) assert.deepEqual([world.gs.wNumBattleMusic, world.gs.wNumBattleField], [39, 11])
  }
  const { formation, spiderPath, hunt, strides } = ambush(ctx, source, before, entry, runs[0], note)
  assert.deepEqual(
    [story.final.scene, story.final.routeReady, story.final.control, story.final.routeDialogue],
    ['s139', true, true, false],
  )
  return result(
    ctx,
    spider,
    pages,
    { formation, spiderPath, cast, state, music: music.slice(intro.length) },
    {
      state,
      music,
      ambient,
      cast: { hunt, strides },
      battle: { pages: [], cast, note: note.text },
    },
    witnesses,
  )
}
export const compareSpider = async (g, r) => compareSide(g, r, await spiderSource(), inspectSpider)
