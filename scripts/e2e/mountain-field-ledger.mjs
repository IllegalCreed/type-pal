import assert from 'node:assert/strict'
import { passageSource } from './baihe-passage-compare.mjs'
import { continuousGrid } from './continuous-route.mjs'
import { admitHike, hikeRetirements } from './guiyin-hike-admission.mjs'
import { compareHike } from './guiyin-hike-compare.mjs'
import { mountainAudio } from './mountain-audio.mjs'
import { confirm, runOrder, travel } from './mountain-dialogue.mjs'
import { mountainFights } from './mountain-fights.mjs'
import { requiredContacts, retainedEnemies } from './mountain-meetings.mjs'
import { verifyPassDeparture } from './mountain-patrol.mjs'
import { verifyCaveBattles } from './suzhou-cave-battle.mjs'
import { caveGains } from './suzhou-cave-gains.mjs'
import { caveBattles } from './suzhou-cave-returns.mjs'
import { fieldBoundary, verifySuzhouWalk } from './suzhou-fixed-walk.mjs'
import { readSuzhouRecording, restoreMusicEvents } from './suzhou-recording.mjs'
import { sceneActors } from './suzhou-world-draws.mjs'
import { askKey } from './yangzhou-visits.mjs'

export function validateMeetings(spec, contacts, fights) {
  const seen = new Set(fights.alreadyDefeated)
  assert.equal(contacts.length, spec.walks.length)
  for (const [i, rows] of contacts.entries()) {
    const leg = spec.walks[i]
    const n = leg.holds.reduce((a, b) => a + b[1], 0)
    let prev = 0
    for (const [id, index] of rows) {
      assert(
        !seen.has(id) &&
          fights.encounters.some(([s, k]) => s === Number(leg.scene.slice(1)) && id === k),
      )
      assert(
        Number.isInteger(index) && index > prev && index < n,
        'contact outside a walk interval',
      )
      seen.add(id)
      prev = index
    }
  }
}
// The driver registers every legal enemy up front. Only the comparison
// depends on the exact steps observed, including defeats on the previous map.
export function compareMountainCrossing(spec) {
  return (game, reforge) => {
    const contacts = requiredContacts(spec)
    const fights = mountainFights(
      Number(spec.start.scene.slice(1)),
      retainedEnemies(spec.priorFields ?? []),
    )
    validateMeetings(spec, contacts, fights)
    return compareHike({ ...spec, fights, crossing: { ...spec.crossing, contacts } }, game, reforge)
  }
}

// L15780 opens yellow and L15781 closes it. Reforge localizes the
// second half as a colored variant. Bind it before reading either log.
function bindMerchantText({ commands, groups, definitions, locale }) {
  const [intro] = groups
  const names = ['dlg.5416', 'dlg.5417.v-3c6be9dd']
  const actor = definitions.s101.entities.find((q) => q.id === 'e1844')
  const first = actor.behaviors.trigger.default.flow.stages[0].body[0]
  assert.deepEqual(first, {
    kind: 'dialog',
    cue: { identity: { kind: 'narration' }, slot: 'top', rows: names.map((text) => ({ text })) },
  })
  assert.deepEqual(
    intro.rows.map((q) => [q.ip, q.id]),
    [
      [15780, 'dlg.5416'],
      [15781, 'dlg.5417'],
    ],
  )
  for (const [i, row] of intro.rows.entries()) {
    assert.equal(commands[row.ip].text, i === 0 ? `"${row.text}` : `${row.text}"`)
    assert.equal(locale[names[i]], `<yellow>${row.text}</yellow>`)
    row.id = names[i]
  }
}

export async function readMountainField(spec) {
  const scenes = Object.keys(spec.maps)
  const source = await passageSource(
    scenes,
    spec.visits.map(({ first, last, scene }) => ({ first, last, scene, initialSlot: 'top' })),
  )
  // Adjacent IPs may still be separate player interactions. Check each
  // window before passing the call boundary to the retained-slot oracle.
  const visits = spec.visits.flatMap((v) => Array(v.pages).fill(v))
  assert.equal(source.groups.length, visits.length)
  source.groups = source.groups.map((group, index) => {
    const { id, scene, first, last } = visits[index]
    assert.equal(group.scene, scene)
    assert(
      group.rows.every((row) => row.ip >= first && row.ip <= last),
      id,
    )
    return { ...group, visit: id }
  })
  if (spec.fragment === '086') bindMerchantText(source)
  const contacts = requiredContacts(spec)
  const fights = mountainFights(
    Number(spec.start.scene.slice(1)),
    retainedEnemies(spec.priorFields),
  )
  validateMeetings(spec, contacts, fights)
  return { ...source, spec, plan: { scenes, contacts, fights } }
}

function fieldWalk(r, story, fresh, { spec, plan }) {
  const { fights, contacts } = plan
  const game = r.engine === 'game'
  const { walks, delivered } = verifySuzhouWalk(
    r,
    story,
    fresh,
    spec.walks,
    spec.freshStep,
    fieldBoundary(spec.freshStep, spec.freshFacing),
  )
  const actions = [...delivered].filter(([a]) => a.phase !== 'terminal-save')
  const calls = [],
    battles = [],
    presses = [],
    runs = []
  const settledSteps = new Set(),
    settlementEdges = new Set()
  const key = askKey(r.engine)
  let cursor = 0
  const take = (k, reason) => {
    const [a, edge] = actions[cursor++]
    assert.deepEqual([a.key, a.reason, edge.key], [k, reason, k])
    return [a, edge]
  }
  for (const [i, leg] of spec.walks.entries()) {
    const scene = leg.scene
    const walk = walks[i]
    const call = (n, ip, step) =>
      calls.push([scene, `e${n}`, ip, ...continuousGrid(step.to, r.engine)])
    for (const [n, index] of contacts[i]) {
      const [, , ip, team, roster] = fights.encounters.find(([, who]) => n === who)
      const at = walk[index - 1],
        next = walk[index],
        id = `e${n}`
      const seen = r.encounters[battles.length]
      call(n, ip, at)
      const expected = {
        scene,
        id,
        team,
        roster,
        leg: leg.id,
        position: continuousGrid(at.to, r.engine),
        field: fights.field[Number(scene.slice(1))],
      }
      for (const prop of Object.keys(expected)) assert.deepEqual(seen[prop], expected[prop])
      assert(seen.screens.length > 0)
      for (const [j, screen] of seen.screens.entries()) {
        const [action, down] = take('Enter', 'confirm the displayed cave victory settlement')
        const up = story.inputs[story.inputs.indexOf(down) + 1]
        assert.deepEqual(
          [action.phase, action.scene, up.type, up.key, screen.id, screen.index],
          [leg.id, scene, 'keyup', 'Enter', id, j],
        )
        assert(at.order < down.order && down.atMs >= screen.atMs && up.order < next.order)
        settlementEdges.add(down)
        settlementEdges.add(up)
        presses.push(down)
      }
      settledSteps.add(next.order)
      battles.push(expected)
      if (game) runs.push([scene, n, ip], [scene, n, ip + 1])
      else if (fights.triggerOwners.includes(n)) runs.push([scene, n, ip])
    }
    for (const v of spec.visits.filter((v) => v.leg === i)) {
      call(v.owner, v.first, walk.at(-1))
      runs.push([scene, v.owner, v.first, 'default', v.stage ?? 'initial'])
      if (!v.touch) take(key, `ask e${v.owner}`)
      for (let j = 0; j < v.pages; j++) {
        if (v.first === 15780 && j === 3) continue
        const [a] = take(key, confirm)
        assert.deepEqual(
          [a.phase, a.scene],
          [v.first === 15780 && j >= 4 ? 'after-search' : v.id, scene],
        )
      }
    }
    for (const gate of spec.gates.filter((v) => v.leg === i)) {
      call(gate.id, gate.entry, walk.at(-1))
      runs.push([scene, gate.id, gate.entry], [leg.completion.scene, null, gate.onEnter])
    }
  }
  assert.equal(cursor, actions.length)
  assert.equal(r.encounters.length, battles.length)
  runOrder({ r, story, fresh }, runs)
  return { walks, delivered, calls, battles, presses, stride: { settledSteps, settlementEdges } }
}

export function fieldRecording(path, engine, source, findings) {
  return readSuzhouRecording(path, engine, source, findings, {
    ...source.spec,
    verifyWalk: (...args) => fieldWalk(...args, source),
  })
}

export function auditField(ctx, source) {
  const {
    spec,
    plan: { fights },
  } = source
  const { r, save, story, rows, recording } = ctx
  const first = JSON.parse(ctx.original)
  const game = r.engine === 'game'
  assert.deepEqual([recording.seed, r.battlePlan, r.battlePages, r.settlement], [4, [], [], []])
  if (spec.start.scene === 's101') verifyPassDeparture(r, story, spec.fragment)
  admitHike(source, first, save, fights)
  const { ambient, emitted } = mountainAudio(ctx, source)
  const battle = verifyCaveBattles(ctx, source, {
    ambient,
    ...fights,
    music: fights.fightTrack,
    nextFieldSpeaker: `e${spec.visits[0].owner}`,
    allies: [
      [0, 200, 176, 57, 66],
      [6, 256, 152, 61, 61],
    ],
  })
  assert(battle.encounters.every((b) => b.notes.length === 0))
  const { fights: duels, hidden } = caveBattles(
    { game, story, report: r, commands: source.commands },
    rows,
    recording.events,
    sceneActors(source.scenes),
  )
  assert.deepEqual(
    duels.map((f) => f.id),
    battle.encounters.map((f) => f.id),
  )
  const merchantSearch = spec.fragment === '086'
  const gains = duels.length
    ? caveGains(first, ctx, source, { ...fights, merchantSearch })
    : travel(ctx, 0, merchantSearch ? '271' : undefined)
  const retirements = hikeRetirements(ctx, first, fights)
  const expected = restoreMusicEvents(r, spec.track)
  for (const d of duels) {
    expected.push(
      ['music-stop', spec.track],
      ['music-start', fights.fightTrack],
      ['music-start', 3],
      ['music-start', spec.track],
    )
    assert(d.before < d.entry && d.closing < d.firstLight)
  }
  for (const gate of spec.gates) expected.push(['music-start', gate.music])
  const songs = recording.events.filter((q) => q.kind.startsWith('music-'))
  assert.deepEqual(
    songs.map((q) => [q.kind, q.track, q.context]),
    expected.map((pair) => [...pair, 'running']),
  )
  assert.deepEqual(
    recording.events.filter((q) => q.kind === 'cave-audio-gesture').map((q) => q.trusted),
    game || r.mode === 'continuous' ? [] : [true],
  )
  const witnesses = [
    ...battle.witnesses,
    ...duels.flatMap((f) => [
      { id: `contact-${f.id}`, frame: f.before },
      { id: `return-${f.id}`, frame: f.firstLight },
    ]),
  ]
  return {
    gains,
    music: expected.slice(restoreMusicEvents(r, spec.track).length),
    hidden,
    duels,
    witnesses,
    encounters: battle.encounters,
    battle: { pages: [], receipts: battle.receipts, retirements, ambient: emitted },
  }
}
