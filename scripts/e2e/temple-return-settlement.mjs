import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { continuousGrid } from './continuous-route.mjs'
import { hiveText } from './temple-return-reward.mjs'

const encounterScene = 's006'
const arrival = [18, 5]

/** Only the original entrance encounter can occupy the battle interval of this journey. */
export function verifyReturnEncounter(report, trace, commands, terminal, expected) {
  const game = report.engine === 'game'
  assert.deepEqual(
    [
      commands[41027].opcode,
      commands[41027].operands,
      commands[41028].op,
      commands[41028].itemId,
      commands[41029].op,
      commands[41030].messageIndex,
      commands[41030].text,
    ],
    [6, [12, 0, 0], 'giveItem', 115, 'setDialogStyleNarration', 13119, hiveText],
  )
  assert.equal(report.encounters.length, 1)
  const [battle] = report.encounters
  assert.deepEqual(
    [battle.status, battle.entityId, battle.teamId, continuousGrid(battle.position, report.engine)],
    ['passed', 'e165', 'team-6', arrival],
  )
  if (!game) assert.equal(battle.position[2], 0, 'battle entrance height differs')
  const { before, after, screens } = battle
  assert.deepEqual(before.party, game ? [0] : ['li-xiaoyao'])
  assert.deepEqual(after.party, before.party)
  const spent = expected.levelCosts.slice(before.level, after.level).reduce((sum, n) => sum + n, 0)
  assert(
    Number.isInteger(after.level) &&
      after.level >= before.level &&
      after.level < expected.levelCosts.length &&
      after.exp < expected.levelCosts[after.level],
  )
  assert.deepEqual(
    [before.hidden, after.hidden, after.exp + spent - before.exp, after.cash - before.cash],
    [false, true, expected.exp, expected.cash],
  )
  assert.deepEqual(battle.requests, [true, false])
  assert.equal(battle.field, expected.field)
  assert.deepEqual(
    battle.enemies,
    expected.slots.map((id) => ({ id, hp: expected.hp })),
  )
  const encounter = report.profile === 'continuous' ? screens[0]?.split(':')[0] : '1'
  assert.match(encounter, /^[1-9][0-9]*$/u, 'missing native encounter identity')
  assert.deepEqual(
    screens,
    game
      ? [`${encounter}:0:exp-cash`, `${encounter}:1:level-up`]
      : [`${encounter}:0`, `${encounter}:1`],
  )
  assert.deepEqual(
    battle.confirmations.map((p) => p.screen),
    screens,
  )
  const [confirmation] = battle.confirmations
  assert(
    battle.startedAtMs <= battle.readyAtMs &&
      battle.readyAtMs <= confirmation.atMs &&
      confirmation.atMs <= battle.endAtMs,
  )
  assert.equal(after.level, before.level + 1)
  assert(
    Number.isInteger(after.hive) &&
      after.hive >= before.hive &&
      after.hive <= before.hive + battle.enemies.length,
  )
  const firstStep = trace.events.find(
    (r) =>
      r.scene === encounterScene &&
      r.id === 'party' &&
      r.kind === 'actor' &&
      r.source === (game ? 'commit:tickSceneInput' : 'commit:player.input') &&
      !equal(r.before.position, r.state.position),
  )
  assert(
    firstStep && equal(continuousGrid(firstStep.before.position, report.engine), arrival),
    'movement before the entrance fight',
  )
  const hides = trace.events.filter(
    (r) =>
      r.scene === encounterScene &&
      r.kind === 'actor' &&
      r.id === 'e165' &&
      r.before?.visible &&
      !r.state.visible,
  )
  assert.equal(hides.length, 1, 'one native victory must remove the opponent from this scene visit')
  const [hide] = hides
  assert(hide.order < firstStep.order)
  const confirm = trace.inputs.filter(
    (r) =>
      r.atMs >= battle.startedAtMs &&
      r.key === 'Enter' &&
      r.type === 'keydown' &&
      r.order < hide.order,
  )
  assert.equal(confirm.length, screens.length)
  for (const [i, row] of confirm.entries())
    assert(
      row.atMs >= battle.confirmations[i].atMs &&
        row.atMs < (battle.confirmations[i + 1]?.atMs ?? battle.endAtMs),
    )
  const rewardWindows = []
  if (game) {
    const fights = trace.causes.filter((r) => r.phase === 'command' && r.command?.opcode === 7)
    assert.equal(fights.length, 1)
    const [fight] = fights
    assert.deepEqual([fight.actor, fight.ip, fight.command], [165, 41148, commands[41148]])
    assert.deepEqual(continuousGrid(fight.poses.party.state.position, report.engine), arrival)
    assert(fight.order < confirm[0].order)
    if (after.hive > before.hive) {
      const exits = trace.causes.filter(
        (r) => r.phase === 'command' && r.actor === 165 && r.ip === 41128,
      )
      assert.equal(exits.length, 1)
      assert.equal(commands[41128].opcode, 80)
      assert.deepEqual(exits[0].command, commands[41128])
      assert(exits[0].order > confirm.at(-1).order && exits[0].atMs <= battle.endAtMs)
    }
  } else {
    const defeats = trace.causes.filter(
      (r) =>
        r.phase === 'command' &&
        r.scene === encounterScene &&
        r.atMs >= battle.startedAtMs &&
        r.atMs <= battle.endAtMs &&
        r.occurrence?.command?.kind === 'branch' &&
        r.occurrence.command.cond?.kind === 'chance' &&
        r.occurrence.command.cond.percent === 11,
    )
    assert.equal(
      defeats.length,
      battle.enemies.length,
      'every defeated bee runs its native reward branch',
    )
    const grants = defeats.flatMap((r) => {
      const leaves = trace.causes
        .filter((c) => c.runId === r.runId && c.phase === 'leaf-completed')
        .map((c) => c.occurrence.command.command)
      if (!leaves.length) return []
      assert.deepEqual(
        leaves.map((c) => c.kind),
        ['giveItem', 'dialog'],
      )
      assert.equal(leaves[0].itemId, '115')
      assert.deepEqual(leaves[1].cue.rows, [{ text: 'dlg.13119' }])
      const activity = trace.causes.filter((c) => c.runId === r.runId && c.phase === 'dialogue')
      const opened = activity.find((c) => c.lifetime?.battleVictory?.aborted === false)
      const closed = activity.find((c) => c.source === 'close')
      assert(
        opened && closed && opened.atMs < closed.atMs,
        'reward narration must open and close on the battle-victory activity',
      )
      rewardWindows.push([opened.atMs, closed.atMs])
      return [leaves[0]]
    })
    assert.equal(grants.length, after.hive - before.hive)
  }
  const economy = game
    ? [terminal.gs.Exp.rgPrimaryExp[0].wExp, terminal.gs.dwCash]
    : [terminal.world.party.find((a) => a.id === 'li-xiaoyao').exp, terminal.world.money]
  assert.deepEqual(
    economy,
    [after.exp, after.cash],
    'battle rewards must persist in the terminal save',
  )
  return {
    engine: report.engine,
    readyAtMs: battle.readyAtMs,
    seenAtMs: battle.startedAtMs,
    screenAtMs: confirmation.atMs,
    endAtMs: battle.endAtMs,
    hive: after.hive - before.hive,
    rewardText: commands[41030].text,
    rewardWindows,
    field: battle.field,
    enemies: battle.enemies,
    scene: encounterScene,
    position: arrival,
    entityId: battle.entityId,
    team: battle.teamId,
    exp: expected.exp,
    cash: expected.cash,
    screens: screens.length,
    settledAtMs: hide.atMs,
    confirmAtMs: confirm[0].atMs,
    levels: [before.level, after.level],
    confirmationTimes: battle.confirmations.map((x) => x.atMs),
  }
}
