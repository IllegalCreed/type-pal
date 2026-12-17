import assert from 'node:assert/strict'
import {
  beePostWin,
  beeWorldInput,
  beePartyMember as party,
  honeycombText as prompt,
} from './battle-world-bee-scenario.mjs'

const { start, stop } = beeWorldInput
export const hpMp = ({ party: [member] }) => [member.hp, member.mp]
const sweepDamage = new Map([
  [4, [747, 373, 249, 124]],
  [99, [249, 124, 747, 373]],
  [138, [249, 124, 249, 124]],
])

function verifyHandoff({ handoff, inputs, music, timeOrigin }, milestones, hasLoot, postWin) {
  const event = (stage) => {
    const found = handoff.find((row) => row.stage === stage)
    assert(found, `missing ${stage} observation`)
    return found
  }
  const contact = event('contact')
  const startBattle = event('battle-start')
  const initialWorld = event('contact-world')
  const entry = event('battle-entry')
  const command = event('battle-command-ready')
  const source = event('battle-source')
  const fadeOut = event('fade-out')
  const black = event('black')
  const fadeIn = event('world-fade-in')
  const worldReady = event('world-ready')
  const intro = handoff.filter(({ stage }) => stage === 'battle-intro')
  const drawEvents = handoff.filter(({ pixels }) => pixels)
  const drawOrder = drawEvents.map(({ draw }) => draw)
  assert.deepEqual(
    drawOrder,
    [...new Set(drawOrder)].sort((a, b) => a - b),
  )
  assert(
    drawEvents.every(
      ({ pixels }) => pixels.opaque === 320 * 200 && pixels.width === 320 && pixels.height === 200,
    ),
  )
  assert.deepEqual([contact.entityId, contact.entry, contact.grid], ['e154', 41142, stop])
  assert.deepEqual([startBattle.teamId, startBattle.battleFieldId], [4, 12])
  assert(
    contact.atMs < initialWorld.atMs &&
      initialWorld.atMs < startBattle.atMs &&
      startBattle.atMs < entry.atMs,
  )
  assert.deepEqual(
    [entry.completedRounds, entry.pixels.indexHash, entry.pixels.rgbaHash],
    [0, initialWorld.pixels.indexHash, initialWorld.pixels.rgbaHash],
  )
  assert.deepEqual(
    intro.map(({ completedRounds }) => completedRounds),
    [1, 2, 3, 4, 5, 6],
  )
  assert(intro[0].pixels.indexHash !== entry.pixels.indexHash)
  assert(intro.at(-1).atMs < command.atMs)
  assert.equal(command.draw, milestones.firstCommand.draw)

  assert.equal(handoff.filter(({ stage }) => stage === 'battle-source').length, 1)
  assert.deepEqual(source.dialog, hasLoot ? { text: prompt, style: 'narration' } : null)
  assert(source.draw === fadeOut.draw - 1 && source.renderer === 'battle')
  assert.equal(fadeOut.draw, milestones.firstHidden.draw)
  const frozen = drawEvents.filter(({ layer }) => layer === 'frozen')
  assert(
    frozen.length > 2 &&
      frozen.every(
        ({ frozenFromDraw, pixels }) =>
          frozenFromDraw === source.draw && pixels.sameIndicesAsBattleSource === true,
      ),
  )
  assert(fadeOut.pixels.rgbMean < source.pixels.rgbMean)
  assert.equal(fadeOut.paletteFade.durationMs, 600)
  assert.equal(fadeIn.paletteFade.durationMs, 600)
  assert(fadeOut.atMs < black.atMs && black.atMs < fadeIn.atMs && fadeIn.atMs < worldReady.atMs)
  assert.deepEqual(
    [black.pixels.maxChannel, black.pixels.nonBlack, fadeIn.pixels.nonBlack],
    [0, 0, 0],
  )
  assert.equal(fadeIn.layer, 'world')
  assert.equal(worldReady.paletteFade, null)
  assert.deepEqual([worldReady.ready, worldReady.layer, worldReady.grid], [true, 'world', stop])
  assert(worldReady.pixels.rgbMean > 0 && worldReady.draw < milestones.menu.draw)

  assert(Number.isFinite(timeOrigin) && timeOrigin > 0)
  assert.deepEqual(
    inputs.map(({ kind, code }) => [kind, code]),
    [
      'ArrowRight',
      'Space',
      'Space',
      ...(postWin ? ['Space', 'Space'] : []),
      'Escape',
      'Escape',
    ].flatMap((code) => [
      ['down', code],
      ['up', code],
    ]),
  )
  assert(
    inputs.every(
      ({ atMs, eventTimeStamp }) => Number.isFinite(eventTimeStamp) && eventTimeStamp <= atMs,
    ),
  )
  const down = inputs.filter(({ kind }) => kind === 'down')
  const [approach, attack, confirm] = down
  const [openMenu, closeMenu] = down.slice(-2)
  assert(
    approach.atMs < contact.atMs &&
      command.atMs < attack.atMs &&
      attack.atMs < milestones.attack.atMs,
  )
  assert(confirm.battlePhase === 'won' && confirm.atMs < source.atMs)
  assert(worldReady.atMs < openMenu.atMs && openMenu.atMs < milestones.menu.atMs)
  assert(milestones.menu.atMs < closeMenu.atMs && closeMenu.atMs < milestones.end.atMs)

  const battleMusic = music.find(({ stage, track }) => stage === 'play' && track === 37)
  const victoryMusicStop = music.find(({ stage, track }) => stage === 'stop' && track === 3)
  assert(
    battleMusic &&
      battleMusic.audioContextState === 'running' &&
      battleMusic.atMs > intro.at(-1).atMs,
  )
  assert(
    victoryMusicStop &&
      victoryMusicStop.atMs > source.atMs &&
      victoryMusicStop.atMs <= fadeOut.atMs,
  )
  assert.deepEqual([source.sceneMusic, fadeOut.sceneMusic, worldReady.sceneMusic], [0, 0, 0])
  return Object.fromEntries(
    [
      contact,
      startBattle,
      entry,
      intro[0],
      command,
      source,
      fadeOut,
      black,
      fadeIn,
      worldReady,
    ].map(({ stage, order }) => [stage, order]),
  )
}

export function verifyGameVictory(trace, result, plan, { postWin, startingHpMp, recoveredHpMp }) {
  const { seed, rolls, grants, returned } = result
  assert.equal(trace.seed, seed)
  assert.equal(trace.overflow, false)
  assert.deepEqual(trace.errors, [])
  assert.equal(trace.restores.length, 1)
  const [restored] = trace.restores
  assert.deepEqual(restored.grid, start)
  assert.deepEqual(hpMp(restored), startingHpMp)
  assert.equal(restored.party[0].id, party.role)
  assert.equal(restored.party[0].weapon, party.weapon)
  assert.equal(restored.npc.state, 1)
  assert.deepEqual(
    trace.moves.map(({ from, to, source }) => ({ from, to, source })),
    plan.steps.map(({ from, to, source }) => ({ from, to, source })),
  )

  const { rng, slots, frames, commands } = trace.native
  const growthDraws = postWin ? beePostWin.growthRolls.length : 0
  const dropStart = 6 + growthDraws
  const rewardHpMp = postWin ? recoveredHpMp : startingHpMp
  assert.deepEqual(
    rng.map(({ kind, args }) => [kind, args]),
    [
      ...Array.from({ length: 3 }, () => ['rangeFloat', [0.9, 1.1]]),
      ...Array.from({ length: 2 }, () => ['rangeInclusive', [0, 5]]),
      ['rangeInclusive', [2, 3]],
      ...(postWin ? [7, 5, 1, 1, 1, 1].map((max) => ['rangeInclusive', [0, max]]) : []),
      ['rangeInclusive', [1, 100]],
      ['rangeInclusive', [1, 100]],
    ],
  )
  assert.deepEqual(
    rng.slice(dropStart).map(({ value }) => value),
    rolls,
  )
  if (postWin)
    assert.deepEqual(
      rng.slice(6, dropStart).map(({ value }) => value),
      beePostWin.growthRolls,
    )
  assert.equal(slots.length, 4, 'expected before and after evidence for both enemy slots')
  let count = 0
  for (const [slot, grant] of grants.entries()) {
    const [before, after] = slots.slice(slot * 2, slot * 2 + 2)
    assert.deepEqual(
      [before.stage, before.slot, before.entry, before.draws, before.loot, before.messages],
      ['before', slot, 41027, dropStart + slot, count, []],
    )
    count += grant
    assert.deepEqual(
      [after.stage, after.slot, after.entry, after.draws, after.loot, after.messages],
      ['after', slot, 41027, dropStart + 1 + slot, count, grant ? [prompt] : []],
    )
    assert.deepEqual([before.hp, before.mp, after.hp, after.mp], [...rewardHpMp, ...rewardHpMp])
  }
  const attack = frames.find((frame) => frame.battle?.pending.length)
  assert(attack, 'missing native attack commit')
  const [[player, command]] = attack.battle.pending
  assert.deepEqual(
    [
      attack.battle.pending.length,
      player,
      command.type,
      command.target,
      command.targetSide,
      attack.battle.auto,
    ],
    [1, 0, 'attack', -1, 'enemy', false],
  )
  const sweepPositions = [
    [232, 166],
    [220, 158],
  ]
  const sweeps = sweepPositions.map(([x, y]) =>
    frames.find((frame) => {
      const player = frame.battle?.players[0]
      return (
        frame.renderer === 'battle' &&
        player?.frame === 9 &&
        player.position?.x === x &&
        player.position.y === y
      )
    }),
  )
  assert(
    sweeps[0] && sweeps[1] && sweeps[0].order < sweeps[1].order,
    'missing native group strike frames',
  )
  const observed = commands.flatMap(({ commands: entries }) => entries)
  assert.equal(observed.filter((cmd) => cmd.op === 'playSound' && cmd.soundId === 4).length, 2)
  const damage = observed.filter((cmd) => cmd.op === 'showDamageNum')
  assert.deepEqual(
    damage.map(({ target, color }) => [target.kind, target.idx, color]),
    [1, 0, 1, 0].map((idx) => ['enemy', idx, 'blue']),
  )
  if (postWin) assert(damage.every(({ value }) => value > 32))
  else
    assert.deepEqual(
      damage.map(({ value }) => value),
      sweepDamage.get(seed),
    )
  const deaths = observed.filter((cmd) => cmd.op === 'playEnemyDeath')
  assert.deepEqual(
    deaths.map(({ enemyIdx }) => enemyIdx),
    [0, 1],
  )
  const rewardDraws = frames.filter(({ dialog }) => dialog?.text === prompt)
  assert.deepEqual(
    rewardDraws.map((frame) => [frame.renderer, frame.loot, frame.npc.state, ...hpMp(frame)]),
    Array.from({ length: count }, (_, i) => ['battle', i + 1, 1, ...rewardHpMp]),
  )
  const grantsWithPrompts = slots.filter(({ messages }) => messages.length)
  assert(rewardDraws.every(({ order }, i) => order > grantsWithPrompts[i].order))
  const firstRecovery = frames.find((frame) => hpMp(frame).join() === recoveredHpMp.join())
  const firstHidden = frames.find(({ npc }) => npc?.state === -1)
  assert(firstRecovery && firstHidden, 'missing actual world recovery or enemy hide frame')
  if (postWin) {
    assert(firstRecovery.order < slots[0].order, 'normal level up fills HP and MP before drops')
    assert(rewardDraws.every(({ order }) => order > firstRecovery.order))
  } else {
    assert(firstRecovery.order > slots.at(-1).order)
    assert(rewardDraws.every(({ order }) => order < firstRecovery.order))
    assert.equal(firstHidden.order, firstRecovery.order)
  }
  assert.deepEqual(
    [firstHidden.renderer, firstHidden.npc.vanishTime, firstHidden.event?.owner],
    ['world', 800, 154],
  )
  assert.equal(returned.loot, count)
  const menu = frames.find(
    ({ menu, order }) => menu?.kind === 'in-game' && order > firstHidden.order,
  )
  assert(menu, 'world menu input was not accepted after victory')
  assert.deepEqual([result.end.grid, result.end.renderer, result.end.ready], [stop, 'world', true])
  assert(result.end.order > menu.order)
  const firstCommand = frames.find(
    ({ battle }) => battle?.phase === 'selectAction' && battle.ui === 'selectMove',
  )
  const handoff = verifyHandoff(
    trace.native,
    { firstCommand, attack, firstHidden, menu, end: result.end },
    count > 0,
    postWin,
  )
  return {
    handoff,
    attack: attack.order,
    sweeps: sweeps.map(({ order }) => order),
    rewardDraws: rewardDraws.map(({ order }) => order),
    recovery: firstRecovery.order,
    hidden: firstHidden.order,
  }
}
