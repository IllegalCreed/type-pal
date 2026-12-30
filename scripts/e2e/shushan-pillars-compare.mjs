import assert from 'node:assert/strict'
import { compareSide } from './baihe-side-evidence.mjs'
import { comparePartyTurns } from './dragon-pillar/party-turns.mjs'
import { money, result } from './mountain-dialogue.mjs'
import { pillarCombat } from './shushan-pillar-combat.mjs'
import { pillarDialogue } from './shushan-pillar-dialogue.mjs'
import { mingScore } from './shushan-pillar-rewards.mjs'
import { pillarSource } from './shushan-pillar-source.mjs'
import { pillarStage } from './shushan-pillar-stage.mjs'
import { pillarFor } from './shushan-pillars.mjs'
import { asset, hasInk } from './story-world-frames.mjs'
import { bindBattleSounds } from './suzhou-battle-contract.mjs'
import { restoreMusicEvents } from './suzhou-recording.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

export { pillarSource }

const lengths = [111, 114, 21, 35, 140, 44, 67, 38, 59]
function chapterEdges(ctx, spec) {
  const { r, story, fresh, steps, save, recording, reloaded } = ctx
  const game = r.engine === 'game'
  const events = recording.events
  assert.deepEqual(
    steps.walks.map((w) => w.length),
    [lengths[Number(r.fragment) - 149], ...(fresh ? [1] : [])],
  )
  for (const trace of [story, fresh].filter(Boolean)) {
    if (!game) verifyWorldCadence(trace)
    const f = trace.final
    assert.deepEqual(
      [f.scene, f.control, f.routeReady, f.routeDialogue, f.money],
      [spec.end.scene, true, true, false, money(save)],
    )
  }
  assert.equal((game ? story.gameRestores : story.restoreCommits).length, fresh ? 1 : 0)
  assert.deepEqual(
    events.filter((e) => e.kind === 'cave-audio-gesture').map((e) => e.trusted),
    !game && fresh ? [true] : [],
  )
  assert.deepEqual(
    events
      .filter((e) => e.kind === 'scene-route-trigger')
      .map((e) => [e.scene, e.owner, e.position]),
    [[spec.start.scene, spec.actor, [...spec.foot.position, 0]]],
  )
  for (const q of reloaded ?? []) {
    assert(q.lit && !q.fading && !q.cinematic && !q.effects.battle && !hasInk(q))
    assert.equal(q.world.scene, spec.end.scene)
    assert.equal(asset(q.effects.music) ?? 0, spec.last ? 0 : 36)
  }
}

function score(ctx, spec) {
  const { r, recording } = ctx
  const { events } = recording
  const music = events.filter((e) => e.kind.startsWith('music-'))
  assert(music.every((e) => e.context === 'running'))
  const intro = restoreMusicEvents(r, spec.track)
  assert.deepEqual(
    music.slice(0, intro.length).map((e) => [e.kind, e.track]),
    intro,
  )
  const main = music.slice(intro.length)
  const starts = main.filter((e) => e.kind === 'music-start').map((e) => e.track)
  const expected =
    spec.actor === 'e2399'
      ? [22, 45, 18, 2, 36]
      : spec.dragon
        ? [42, 3, ...(spec.last ? [23, 15, 28, 27] : [36])]
        : []
  assert.deepEqual(starts, expected)
  if (spec.last) {
    // L24812 silences the victory cue on the battle-return tick. Only
    // the other six victories return to the pool score.
    const op = (ip, kind) =>
      events.find(
        (e) =>
          e.kind === 'script-op' &&
          e.scene === 's144' &&
          (r.engine === 'game' ? e.ip === ip : e.op === kind),
      )
    const finish = events.find((e) => e.kind === 'battle-finished')
    const cut = op(24812, 'stopMusic')
    const line = op(24816, 'dialog')
    const play = op(24817, 'playMusic')
    const turn = op(24820, 'setPartyFacing')
    assert.deepEqual(
      main.slice(0, 5).map((e) => [e.kind, e.track]),
      [
        ['music-stop', 36],
        ['music-start', 42],
        ['music-start', 3],
        ['music-stop', 3],
        ['music-start', 23],
      ],
      'last pillar score',
    )
    const cues = [main[2], finish, cut, main[3], line, play, main[4], turn]
    assert(
      cues.every((e, i) => e && (!i || cues[i - 1].order < e.order)),
      'L24812 victory cue handoff',
    )
  }
  const { requests, sounds } = bindBattleSounds(events)
  const entrance = events.find((e) => e.kind === 'prepared')
  const before = (rows) => rows.filter((e) => e.order < entrance.order).map((e) => e.asset)
  if (spec.actor === 'e2399') {
    // The extracted Game archive has no WAV for original L24092.
    // Require the two actual starts and retain the missing request separately.
    assert.deepEqual(before(requests), r.engine === 'game' ? [45, 92, 122] : [45, 92])
    assert.deepEqual(before(sounds), [45, 92])
  }
  if (spec.dragon) {
    const after = events.find((e) => e.kind === 'battle-finished')
    const broken = (rows) => rows.filter((e) => e.order > after.order && e.asset === 262)
    assert.equal(broken(requests).length, spec.last ? 0 : 1)
    assert.equal(broken(sounds).length, spec.last ? 0 : 1)
  }
  return {
    music: main.map((e) => [e.kind, e.track]),
    handoff: spec.actor === 'e2399' ? mingScore(ctx, main) : undefined,
    requested: requests.map((e) => e.asset),
    started: sounds.map((e) => e.asset),
  }
}

export function inspectPillar(ctx, source) {
  const { spec } = source
  chapterEdges(ctx, spec)
  const { music, handoff, requested, started } = score(ctx, spec)
  const dialogue = pillarDialogue(ctx, source)
  const combat = pillarCombat(ctx, source, dialogue)
  const stage = pillarStage(ctx, source)
  const { pages, battle } = dialogue
  return result(
    ctx,
    spec,
    pages,
    {
      ...stage.shared,
      ...combat.shared,
      music: handoff ?? music,
      sounds: started,
      battle: battle.map((p) => p.ids),
    },
    {
      ...stage.details,
      ...(combat.opening && { firstBattleCast: combat.opening }),
      music,
      requested,
      started,
      battle: { pages: battle, settlement: ctx.r.settlement.map((s) => s.kind) },
    },
    [
      ...stage.entries,
      ...combat.witnesses,
      ...battle.map((p, i) => ({ id: `ming-${i}-${p.ids[0]}`, frame: p.frame })),
    ],
  )
}

export async function comparePillar(spec, game, reforge) {
  const pair = await compareSide(game, reforge, await pillarSource(spec), inspectPillar)
  if (spec.last) {
    const [a, b] = pair.recordings
    const turns = comparePartyTurns(a.turns, b.turns)
    pair.comparison.explainedAssets = turns.explainedAssets
    pair.findings.push(...turns.findings.map((f) => ({ ...f, issue: f.type })))
    if (turns.findings.length) pair.status = 'needs-review'
  }
  return pair
}
export function comparePillars(name, game, reforge) {
  return comparePillar(pillarFor(name), game, reforge)
}
