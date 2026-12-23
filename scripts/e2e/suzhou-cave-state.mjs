import assert from 'node:assert/strict'
import { continuousGrid } from './continuous-route.mjs'
import { dialogueCursorIssue } from './rendered-dialogue-comparison.mjs'
import { caveGains } from './suzhou-cave-gains.mjs'
import { CAVE_ROUTE } from './suzhou-cave-route.mjs'
import { checkSlotInk } from './suzhou-dialogue-ink.mjs'

const interact = { kind: 'use', value: { on: 'interact', range: 2 } }
const noPage = (row) => !row.slots.length && !row.marks.length && row.dialogueWait === null
const boss = { scene: 's041', entity: 'e671' }

// On the original disc the radius is 3 cells (weighted pixels <112).
// The first instruction *changes* the trigger before the first word.
function gate({ commands, scenes, definitions, locale, groups }) {
  const npc = scenes.s041.eventObjects.find((a) => a.id === 671)
  const actor = definitions.s041.entities.find((a) => a.id === 'e671')
  assert.deepEqual(
    [npc.x, npc.y, npc.spriteNum, npc.triggerMode, npc.sState, npc.triggerLabel],
    [816, 776, 251, 7, 1, 'L_9472'],
  )
  assert.deepEqual(
    [
      actor.pos,
      actor.sprite,
      actor.pages.find((p) => p.id === actor.initialPage).triggerActivation,
    ],
    [{ col: 74, row: 23, height: 0 }, 'sprite-251', { on: 'touch', range: 3 }],
  )
  assert.deepEqual([commands[9472].opcode, commands[9472].operands], [0x40, [65535, 2, 0]])
  const [change, page] = actor.behaviors.trigger.default.flow.stages[0].body
  assert.deepEqual(change, {
    kind: 'setEntityTriggerActivation',
    target: boss,
    selection: interact,
  })
  const { identity, rows, slot } = page.cue
  assert.equal(groups.length, 1)
  const group = groups[0]
  assert.deepEqual(
    [group.scene, group.slot, group.portrait, group.speaker, group.rows],
    [
      's041',
      'top',
      57,
      '蛇妖男',
      [{ id: 'dlg.3374', ip: 9475, text: '你们闯进我的洞府来做什么？' }],
    ],
  )
  assert.deepEqual(
    [page.kind, slot, identity.portrait, locale[identity.speaker], rows, locale[rows[0].text]],
    [
      'dialog',
      group.slot,
      { asset: 'portrait.pal.057', side: 'left' },
      group.speaker,
      [{ text: group.rows[0].id }],
      group.rows[0].text,
    ],
  )
  return group
}

function checkBoss({ actors, scene, control, routeReady, routeDialogue }, game, entered) {
  const a = actors.e671
  assert.deepEqual(
    [scene, control, routeReady, routeDialogue],
    ['s041', !entered, !entered, entered],
  )
  assert.deepEqual(
    [continuousGrid(actors.party.position, game ? 'game' : 'reforge'), actors.party.facing],
    [[entered ? 77 : 78, 23], 'left'],
  )
  assert.deepEqual(
    [
      continuousGrid(a.position, game ? 'game' : 'reforge'),
      a.visible,
      a.sprite,
      a.state,
      a.facing,
      a.frame,
    ],
    [[74, 23], true, 251, 1, 'down', 0],
  )
  if (game)
    assert.deepEqual([a.trigger, a.triggerMode, a.resume], ['L_9472', entered ? 2 : 7, null])
  else assert.deepEqual(a.behavior?.triggerActivation, entered ? interact : undefined)
}

// The readback is isolated. Verify every submitted glyph, but do not
// invent a confirmation or require a full page after recording stops.
export function verifyFreshDialogue(rows, fresh, marker, source, engine) {
  const game = engine === 'game'
  const group = gate(source)
  checkBoss(fresh.final, game, true)
  // verifyCaveWalk binds the run to the physical step. The recorded
  // operations themselves must reach only this first page.
  const ops = fresh.causes.filter(
    (c) =>
      c.phase === 'command' &&
      (game ? c.channel === 'trigger' : c.occurrence.timing === 'interactive'),
  )
  if (game) {
    assert.deepEqual(
      ops.map((c) => c.ip),
      [9472, 9473, 9474, 9475],
    )
    assert.deepEqual(
      ops.map((c) => c.command),
      source.commands.slice(9472, 9476),
    )
  } else {
    assert.deepEqual(
      ops.map(({ occurrence: o }) => [o.self, o.path, o.command.command]),
      [
        [
          boss,
          ['initial', 0],
          { kind: 'setEntityTriggerActivation', target: boss, selection: interact },
        ],
        [
          boss,
          ['initial', 1],
          {
            kind: 'dialog',
            cue: {
              speaker: `spk.${group.speaker}`,
              portrait: { asset: 'portrait.pal.057', side: 'left' },
              rows: [{ text: group.rows[0].id }],
              slot: group.slot,
            },
          },
        ],
      ],
    )
  }
  for (const event of [...fresh.saveCaptures, ...fresh.saveCompletions])
    assert(event.atMs < rows[0].atMs)
  const first = rows.find((row) => row.slots.length)
  const at = rows.find((row) => row.id === marker.frameId)
  assert(first && at && first.id <= at.id && at.atMs === marker.atMs)
  assert.deepEqual([marker.position, marker.facing], [[864, 800], 'left'])
  let prior = ''
  for (const row of rows) {
    assert(!row.effects.battle)
    if (row.id < first.id) {
      assert(noPage(row), 'text before restored contact')
      continue
    }
    const leader = row.cast.find((a) => a.id === 'party')
    assert.deepEqual(
      [row.world.scene, row.world.camera, leader.position, leader.facing],
      ['s041', [704, 688], [864, 800], 'left'],
    )
    assert.equal(dialogueCursorIssue(row, row.marks), null)
    checkSlotInk(row, [group], game)
    const text = row.slots[0].lines.join('')
    assert(text.startsWith(prior), 'dialogue regressed')
    if (row === at) assert(text.length, 'missing first words')
    if (row.dialogueWait) assert.equal(text, group.rows[0].text)
    prior = text
  }
}

function progress(start, save, game) {
  if (game) {
    const { gs: g } = save
    assert.deepEqual(
      [
        g.mode,
        g.wNumScene,
        g.wNumMusic,
        g.nightPalette,
        g.partyMembers,
        g.sceneLoading,
        g.wNumBattleField,
        g.wNumBattleMusic,
      ],
      ['explore', 42, 78, true, [0, 2], false, 27, 37],
    )
    assert.deepEqual(g.party, { x: 880, y: 808, facing: 'left' })
    assert.deepEqual(g.camera, { x: 720, y: 696 })
    assert.deepEqual(g.followerFrozenOffset, [null, { dir: 'left', dx: 48, dy: 24 }])
    assert.deepEqual(
      g.trail,
      Array.from({ length: 5 }, (_, i) => ({ x: 896 + 16 * i, y: 816 + 8 * i, dir: 'left' })),
    )
    const a = g.allEventObjects[671]
    assert.deepEqual(
      [
        a.sState,
        a.sVanishTime,
        a.triggerLabel,
        a.triggerMode,
        a.triggerResume,
        a.facing,
        a.scriptedFrame,
      ],
      [1, 0, 'L_9472', 7, undefined, 'down', 0],
    )
    for (const [id, mode, ip] of [
      [687, 5, 9176],
      [696, 2, 9313],
    ]) {
      const old = g.allEventObjects[id]
      assert.deepEqual([old.triggerMode, old.triggerResume.ip], [mode, ip])
      assert.deepEqual(old, start.gs.allEventObjects[id])
    }
    for (const key of Object.keys(g.Exp))
      if (key !== 'rgPrimaryExp') assert.deepEqual(g.Exp[key], start.gs.Exp[key])
    for (const key of ['rgPlayerStatus', 'rgPoisonStatus']) assert.deepEqual(g[key], start.gs[key])
    for (const i of g.Exp.rgPrimaryExp.keys())
      if (!g.partyMembers.includes(i)) {
        assert.deepEqual(g.Exp.rgPrimaryExp[i], start.gs.Exp.rgPrimaryExp[i])
        for (const [key, values] of Object.entries(g.PlayerRolesRuntime))
          if (Array.isArray(values[0]))
            assert.deepEqual(
              values.map((v) => v[i]),
              start.gs.PlayerRolesRuntime[key].map((v) => v[i]),
            )
          else assert.deepEqual(values[i], start.gs.PlayerRolesRuntime[key][i])
      }
    assert.deepEqual(g.PlayerRolesRuntime.rgwEquipment, start.gs.PlayerRolesRuntime.rgwEquipment)
  } else {
    const { world, sceneRuntime } = save
    const {
      entityPos,
      entityState,
      behaviors: { entities },
    } = world.script
    assert.deepEqual([world.ambience, world.audio.currentMusic], ['night', 'music.pal.078'])
    assert.deepEqual(save.position, {
      sceneId: 's041',
      pos: { col: 78, row: 23, height: 0 },
      facing: 'left',
    })
    assert.deepEqual(save.formation, {
      trail: Array.from({ length: 6 }, (_, i) => ({
        pos: { col: 78 + i, row: 23, height: 0 },
        dir: 'left',
      })),
      frozen: [null, { dcol: 3, drow: 0, dir: 'left' }],
    })
    assert.deepEqual(sceneRuntime.s041.entities.e671, { motion: {} })
    assert.deepEqual(entityPos.s041.e671, { col: 74, row: 23, height: 0 })
    assert.equal(entities.s041?.e671, undefined)
    assert.equal(world.entityLifecycles.s041?.e671, undefined)
    assert.equal(entityState.s041?.e671, undefined)
    assert.deepEqual(entities.s043.e696.triggerActivation, interact)
    for (const [name, id, stage] of [
      ['s042', 'e687', 'after-checkpoint'],
      ['s043', 'e696', 'legacy-003'],
    ]) {
      assert.deepEqual(entities[name][id].trigger.cursor, {
        behavior: 'default',
        at: { kind: 'stage', stage },
      })
      assert.deepEqual(entities[name][id], start.world.script.behaviors.entities[name][id])
      assert.deepEqual(entityState[name], start.world.script.entityState[name])
    }
    assert.deepEqual(world.reserve, start.world.reserve)
    assert.deepEqual(world.skillUseCounts, start.world.skillUseCounts)
    for (const [id, known] of Object.entries(start.world.learnedSkills))
      if (!world.party.some((p) => p.id === id)) assert.deepEqual(world.learnedSkills[id], known)
    assert.deepEqual(
      world.party.map((p) => p.hiddenExp),
      start.world.party.map((p) => p.hiddenExp),
    )
    assert.deepEqual(
      world.party.map((p) => [p.id, p.equipment]),
      start.world.party.map((p) => [p.id, p.equipment]),
    )
  }
}

// Retired encounters must remain dormant at the hand-off. Validate
// every changed object, including any unexpected open chest.
function defeated({ r, save }, start, scenes, game) {
  const visits = new Set(
    CAVE_ROUTE.filter((c) => c.scene !== c.completion.scene).map(
      (c) => `${c.scene}/${c.id.slice(3)}`,
    ),
  )
  const pending = new Set(r.encounters.map((e) => `${e.scene}/${e.id}`))
  assert.equal(pending.size, r.encounters.length)
  for (const [scene, definition] of Object.entries(scenes)) {
    for (const { id } of definition.eventObjects) {
      const actor = `e${id}`
      const fought = pending.delete(`${scene}/${actor}`)
      if (game) {
        const after = save.gs.allEventObjects[id],
          before = start.gs.allEventObjects[id]
        if (fought) {
          assert.equal(after.sState, -1)
          assert(after.sVanishTime > 0 && after.sVanishTime <= 800)
        } else {
          assert.equal(after.sState, before.sState)
          assert.deepEqual(after.triggerResume, before.triggerResume)
        }
      } else {
        const after = save.world.entityLifecycles[scene]?.[actor]
        if (fought) {
          assert.equal(after.phase, 'despawned')
          assert(after.remainingTicks > 0 && after.remainingTicks <= 800)
        } else {
          assert.deepEqual(after, start.world.entityLifecycles[scene]?.[actor])
          assert.equal(
            save.world.script.entityState[scene]?.[actor],
            start.world.script.entityState[scene]?.[actor],
          )
          const trigger = visits.has(`${scene}/${actor}`)
            ? { cursor: { behavior: 'default', at: { kind: 'stage', stage: 'initial' } } }
            : start.world.script.behaviors.entities[scene]?.[actor]?.trigger
          assert.deepEqual(save.world.script.behaviors.entities[scene]?.[actor]?.trigger, trigger)
        }
      }
    }
  }
  assert.equal(pending.size, 0)
}

// No world dialogue during the crossing. The only text allowed is the
// defeated-script narration, also visible on the outgoing held picture.
function textBoundary({ r, rows, story }, notes, game) {
  assert.deepEqual([r.pages, r.battlePages], [[], []])
  const words = story.causes.filter(
    (c) =>
      c.phase === 'command' &&
      (game ? c.command.op === 'showDialog' : c.occurrence?.command?.command?.kind === 'dialog'),
  )
  const expected = game ? [] : notes
  assert.deepEqual(
    words.map((c) => [
      c.scene,
      c.poseContext.battle,
      c.occurrence.scope,
      c.occurrence.command.command.cue,
    ]),
    expected.map(({ scene, text }) => [
      scene,
      true,
      'script',
      { rows: [{ text }], slot: 'narration' },
    ]),
  )
  assert.deepEqual(
    story.pages
      .filter((e) => e.page)
      .map(({ scene, page: p }) => [scene, p.slot, p.phase, p.pageTextIds, p.pageText]),
    expected.map(({ scene, text, body }) => [scene, 'narration', 'auto-advance', [text], body]),
  )
  assert(rows.length)
  let active = false,
    index = 0
  for (const row of rows) {
    if (noPage(row)) {
      active = false
      continue
    }
    assert(!row.world && !row.painted, `text on cave world frame ${row.id}`)
    if (!active) index++
    active = true
    assert(index <= notes.length, `unbound defeated-script narration at ${row.id}`)
    const { text, body } = notes[index - 1]
    assert.deepEqual(row.slots, [
      {
        slot: 'narration',
        speaker: null,
        portrait: null,
        portraitLayout: false,
        lines: [body],
        ...(!game && { ids: [text] }),
      },
    ])
    assert.equal(row.dialogueWait, null)
    assert.deepEqual(
      row.marks.map(([type, t]) => [type, t]),
      [['text', body]],
    )
  }
  assert.equal(index, notes.length)
}

export function checkCaveSave(ctx, source) {
  const { r, story, save, original } = ctx
  const game = r.engine === 'game'
  const start = JSON.parse(original)
  gate(source)
  checkBoss(story.final, game, false)
  progress(start, save, game)
  defeated(ctx, start, source.scenes, game)
  const { notes, ...gains } = caveGains(start, ctx, source)
  textBoundary(ctx, notes, game)
  return { ...gains, elder: 'interact-warning', entrance: 'return', serpentPending: true }
}
