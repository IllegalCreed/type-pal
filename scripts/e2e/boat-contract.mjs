import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { isDeepStrictEqual as same } from 'node:util'
import { boatRideSamples } from './boat-observations.mjs'
import { repoRoot, sha256 } from './browser-journey.mjs'
import { sourceDialogueText } from './causal-recording-contract.mjs'
import { canonicalPosition } from './coordinate-evidence.mjs'
import { assertConsecutiveRouteSteps } from './fixed-route-plan.mjs'
import { kitchenReady } from './kitchen-contract.mjs'

export function boatArguments(args) {
  const options = { headless: true },
    seen = new Set()
  for (let index = 0; index < args.length; index++) {
    const key = args[index]
    assert(['--headless', '--headed', '--from'].includes(key), `unknown 006 argument ${key}`)
    const identity = key === '--from' ? key : 'mode'
    assert(!seen.has(identity), `duplicate/conflicting 006 argument ${key}`)
    seen.add(identity)
    if (key === '--from') {
      assert(
        args[index + 1] && !args[index + 1].startsWith('--'),
        '006 --from requires a saves report',
      )
      options.from = resolve(args[++index])
    } else options.headless = key === '--headless'
  }
  assert(options.from, '006 requires --from 005 saves report')
  return options
}

export const ISLAND_ARRIVAL_ROWS = Object.freeze([1886, 1888, 1889, 1890])

/** Approach and touch each start from a committed point on the same native patrol. */
export function boatLeaderAtPatrolRow(state, targetRow) {
  const leader = state.actors.e59
  if (!leader?.visible) return false
  const [col, row] = canonicalPosition(leader.position)
  assert(col === 137 && row >= targetRow, '006 leader passed the shared patrol point')
  return row === targetRow
}

const villageDepartureActor = [139.5, 38.5]

/** Leave the landing after Xianglan moves ahead into the village, where there is room to pass. */
function boatVillageStart(page, engine) {
  const [col, row] = villageDepartureActor
  const position = engine === 'game' ? [16 * (col - row), 8 * (col + row)] : [col, row, 0]
  return async () => {
    const observed = await page.waitForFunction(
      (expected) => {
        const latest = window.__readErrandPaintedActor('s004', 'e83')
        const current = window.__routeReadActor('s004', 'e83')
        const onMark = (pose) =>
          pose?.visible &&
          pose.facing === 'down' &&
          expected.every((value, axis) => pose.position[axis] === value)
        if (!onMark(latest?.pose) || !onMark(current)) return false
        window.__chapterFrameParking?.armFirstInput('ArrowRight')
        return true
      },
      position,
      { timeout: 6500 },
    )
    await observed.dispose()
  }
}

/** Rebind the real first key to the actual actor paint and pose after each execution. */
export function assertBoatVillageDeparture(trace, report) {
  const leg = report.route.legs.find(({ inputPlan }) => inputPlan?.id === '006:s004/e94')
  const first = leg?.replay.steps[0]
  assert.equal(first?.key, 'ArrowRight', '006 lacks the shared village bypass input')
  assertConsecutiveRouteSteps(trace, leg.replay.steps)
  const party = trace.events.find(({ id, order }) => id === 'party' && order === first.order)
  assert(party?.scene === 's004', '006 lacks the first actual village step')
  const input = trace.inputs.findLast(
    ({ key, type, order }) =>
      key === first.key && type === 'keydown' && order > leg.startOrder && order < first.order,
  )
  assert(input, '006 lacks the native village keydown')
  const world = trace.worldRenders.findLast(
    ({ scene, sceneVisit, order }) =>
      scene === 's004' && sceneVisit === party.sceneVisit && order < input.order,
  )
  assert(world, '006 village keydown lacks the previous real world draw')
  const draw = trace.events.findLast(
    ({ kind, id, sceneVisit, renderId, throughRenderId }) =>
      kind === 'actor-render' &&
      id === 'e83' &&
      sceneVisit === world.sceneVisit &&
      renderId <= world.renderId &&
      world.renderId <= throughRenderId,
  )
  const live = trace.events.findLast(
    ({ kind, id, sceneVisit, order }) =>
      kind === 'actor' && id === 'e83' && sceneVisit === world.sceneVisit && order < input.order,
  )
  const witness = (row) =>
    row?.state.visible &&
    row.state.facing === 'down' &&
    same(canonicalPosition(row.state.position), villageDepartureActor)
  assert(
    witness(live) &&
      witness(draw) &&
      draw.state.drawStatus === 'drawn' &&
      draw.state.frameResourceId != null,
    '006 village keydown missed the rendered Xianglan cue',
  )
  const [left, top, width, height] = draw.state.geometry.worldRect
  const { x, y } = world.view.camera
  assert(
    left + width > x && top + height > y && left < x + 320 && top < y + 200,
    '006 village cue is outside the world draw',
  )
  return {
    input: input.order,
    party: party.order,
    render: world.renderId,
    actor: draw.order,
    position: villageDepartureActor,
  }
}

const leaderStartRows = {
  'miao-leader-approach': 75.75,
  'miao-leader-contact': 72.25,
  's003/e44': 71.75,
}

/** Observe the leading actor at the native route tap without exporting the scene each poll. */
export function boatPatrolStart(page, engine, planId) {
  if (planId === 's004/e94') return boatVillageStart(page, engine)
  const row = leaderStartRows[planId]
  if (row === undefined) return
  const col = 137
  const position = engine === 'game' ? [16 * (col - row), 8 * (col + row)] : [col, row, 0]
  // Resolve in the browser turn that observes the actor; disposing a remote result
  // before keyboard.down can cost the only available native movement beat.
  return () =>
    page.evaluate(
      (expected) =>
        new Promise((resolve, reject) => {
          const deadline = performance.now() + 3000
          function check() {
            const leader = window.__routeReadActor('s003', 'e59')
            if (leader?.visible && expected.every((value, axis) => leader.position[axis] === value))
              resolve()
            else if (performance.now() >= deadline)
              reject(new Error('006 missed the native leader patrol cue'))
            else requestAnimationFrame(check)
          }
          check()
        }),
      position,
    )
}

export function assertBoatLeaderApproach(trace, report) {
  const leg = report.route.legs.find(
    ({ inputPlan }) => inputPlan?.id === '006:miao-leader-approach',
  )
  assert(leg, '006 lacks the recorded leader approach')
  const movement = trace.events.filter(
    (event) =>
      event.kind === 'actor' &&
      event.scene === 's003' &&
      event.before?.position &&
      !same(canonicalPosition(event.before.position), canonicalPosition(event.state.position)),
  )
  const party = movement.filter(
    (move) => move.id === 'party' && move.order > leg.startOrder && move.order <= leg.endOrder,
  )
  assert.equal(party.length, 23, '006 leader approach misses a party step')
  const first = party[0]
  const patrol = movement.filter(
    (move) =>
      move.id === 'e59' &&
      move.sceneVisit === first.sceneVisit &&
      move.order < first.order &&
      same(canonicalPosition(move.before.position), [137, 76]) &&
      same(canonicalPosition(move.state.position), [137, 75.75]),
  )
  assert(
    patrol.length === 1 && Number.isSafeInteger(patrol[0].tick),
    '006 lacks the first real patrol commit',
  )
  assert(
    party.every(
      (move, index) =>
        move.sceneVisit === first.sceneVisit && move.tick === patrol[0].tick + 1 + index,
    ),
    '006 leader approach is out of phase with the first native patrol step',
  )
  return { patrol: patrol[0].order, firstParty: first.order, lastParty: party.at(-1).order }
}

export function assertBoatLeaderDeparture(trace, report) {
  const leg = report.route.legs.find(({ inputPlan }) => inputPlan?.id === '006:s003/e44')
  assert(leg, '006 lacks the recorded inn departure')
  const [right] = leg.replay.steps
  assert.equal(right?.key, 'ArrowRight', '006 inn departure first input changed')
  const party = trace.events.find(({ id, order }) => id === 'party' && order === right.order)
  assert(party, '006 lacks the actual first inn departure step')
  const input = trace.inputs.findLast(
    ({ key, type, order }) =>
      key === right.key && type === 'keydown' && order > leg.startOrder && order < party.order,
  )
  assert(input, '006 inn departure has no first native input')
  const pose = trace.events.findLast(
    (event) =>
      event.kind === 'actor' &&
      event.id === 'e59' &&
      event.scene === 's003' &&
      event.sceneVisit === party.sceneVisit &&
      event.order < input.order,
  )
  assert(
    pose && boatLeaderAtPatrolRow({ actors: { e59: pose.state } }, 71.75),
    '006 inn departure did not begin at the shared leader patrol pose',
  )
  return { input: input.order, leader: pose.order, party: party.order }
}

export const BOAT_DIALOGUE_ROWS = Object.freeze([
  342,
  343,
  345,
  346,
  347,
  349,
  350,
  352,
  353,
  354,
  356,
  357,
  359,
  360,
  362,
  363,
  364,
  307,
  308,
  310,
  311,
  312,
  314,
  316,
  318,
  319,
  321,
  322,
  323,
  325,
  327,
  328,
  330,
  331,
  332,
  334,
  336,
  337,
  339,
  340,
  366,
  367,
  368,
  369,
  371,
  372,
  374,
  375,
  376,
  378,
  380,
  381,
  382,
  384,
  386,
  387,
  388,
  389,
  390,
  391,
  392,
  394,
  396,
  397,
  398,
  399,
  400,
  401,
  403,
  405,
  406,
  408,
  409,
  410,
  412,
  414,
  415,
  417,
  418,
  419,
  533,
  534,
  535,
  536,
  538,
  539,
  540,
  542,
  543,
  544,
  546,
  ...ISLAND_ARRIVAL_ROWS,
])

export async function readBoatContract(root = repoRoot) {
  const scenes = {}
  const maps = {}
  const hashes = {}
  for (const sid of ['s002', 's003', 's004', 's005', 's014']) {
    const scenePath = `projects/pal/content/scenes/${sid}.json`
    scenes[sid] = JSON.parse(await readFile(resolve(root, scenePath), 'utf8'))
    hashes[scenePath] = sha256(await readFile(resolve(root, scenePath)))
    const mapPath = `projects/pal/content/maps/${scenes[sid].mapId}.json`
    if (!maps[scenes[sid].mapId]) {
      maps[scenes[sid].mapId] = JSON.parse(await readFile(resolve(root, mapPath), 'utf8'))
      hashes[mapPath] = sha256(await readFile(resolve(root, mapPath)))
    }
  }
  const read = async (path) => {
    const bytes = await readFile(resolve(root, path))
    hashes[path] = sha256(bytes)
    return JSON.parse(bytes)
  }
  const locale = await read('projects/pal/content/locale.json'),
    original = await read('data/extracted/events/all.json'),
    sourceRows = new Map()
  let speaker = null
  for (const command of original.segments.flatMap((segment) => segment.commands)) {
    if (command.op.startsWith('setDialogStyle')) speaker = null
    if (command.op !== 'showDialog') continue
    if (command.text.endsWith('∶')) {
      speaker = command.text.slice(0, -1)
      continue
    }
    if (!BOAT_DIALOGUE_ROWS.includes(command.messageIndex)) continue
    assert(!sourceRows.has(command.messageIndex), 'ambiguous boat dialogue source')
    sourceRows.set(command.messageIndex, { text: command.text, speaker })
  }
  const rows = BOAT_DIALOGUE_ROWS.map((id) => {
    const source = sourceRows.get(id),
      text = locale[`dlg.${id}`]
    assert(source && typeof text === 'string', `missing boat dialogue ${id}`)
    assert.equal(
      sourceDialogueText(source.text).replace(/\s/gu, ''),
      text.replace(/<\/?[a-z]+>|\s/gu, ''),
      `boat dialogue source differs ${id}`,
    )
    return { id: `dlg.${id}`, text, speaker: source.speaker }
  })
  return { hashes, scenes, maps, rows: rows.map((row) => row.id), dialogue: { rows, locale } }
}

export function assertBoatReport(report, nativeEndWorld = report.endWorld) {
  assert.equal(report.fragment, '006')
  assert(['game', 'reforge'].includes(report.engine))
  assert.equal(report.kind, 'verify')
  assert.equal(report.status, 'passed')
  assert.equal(report.core.status, 'passed')
  assert.equal(report.route.status, 'passed')
  assert.equal(report.checks.room, 'passed')
  assert.equal(report.checks.doctor, 'passed')
  assert.equal(report.checks.boat, 'passed')
  assert.equal(report.checks.island, 'passed')
  assert.equal(report.checks['island-arrival'], 'passed', '006 island-arrival was not completed')
  assert.deepEqual(
    report.core.rows,
    BOAT_DIALOGUE_ROWS.map((id) => `dlg.${id}`),
  )
  assert.equal(nativeEndWorld.position.sceneId, 's014')
  assert(nativeEndWorld.position.pos)
  assert.deepEqual(nativeEndWorld.arrivalDialogue, [], '006 arrival dialogue is still open')
  assert.equal(nativeEndWorld.controlReturned, true, '006 has not returned control')
  assert(report.boatMotion?.samples >= 3)
  assert.equal(report.boatMotion.partyBoatRelative, 'constant-through-ride')
  assert(Array.isArray(report.boatMotion.relativeOffset))
  assert(Array.isArray(report.boatMotion.companionOffset))
  assert(Array.isArray(report.boatMotion.rideFacings) && report.boatMotion.rideFacings.length > 0)
}

/** Scene arrival alone is not an endpoint: the mandatory closing dialogue must release control. */
export function assertBoatStoryEnd(state, engine) {
  assert(['game', 'reforge'].includes(engine))
  assert.equal(state.scene, engine === 'game' ? 15 : 's014', '006 has not reached the island')
  assert(kitchenReady(state, engine), '006 arrival dialogue/script has not returned control')
}

export function assertBoatMotion(samples) {
  const ride = boatRideSamples(samples)
  assert(ride[0].position && ride[0].e117, 'ride sample missing party/rower position')
  const relativeOffset = ride[0].position.map((value, index) => value - ride[0].e116[index])
  const companionOffset = ride[0].e117.map((value, index) => value - ride[0].e116[index])
  for (const sample of ride) {
    assert(
      sample.position && sample.e116 && sample.e117,
      'ride sample missing party/boat/rower position',
    )
    assert.deepEqual(
      sample.position.map((value, index) => value - sample.e116[index]),
      relativeOffset,
      'party detached from boat during ride',
    )
    assert.deepEqual(
      sample.e117.map((value, index) => value - sample.e116[index]),
      companionOffset,
      'rower detached from boat during ride',
    )
  }
  return {
    samples: ride.length,
    relativeOffset,
    companionOffset,
    rideFacings: [...new Set(ride.map((sample) => sample.facing))],
    partyBoatRelative: 'constant-through-ride',
  }
}
