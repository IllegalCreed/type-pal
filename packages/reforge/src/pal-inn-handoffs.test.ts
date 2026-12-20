import { expect, test } from 'vitest'
import { envoyDepartures, miaoDepartures } from './__tests__/pal-auto-cases.js'
import { autos, library, observe } from './__tests__/pal-auto-trace.js'
import { palAuthorScenes as scenes } from './pal-scene-fixture.js'
import oracle from './pal-unified-steps-auto-oracle.json' with { type: 'json' }

const innDepartureArrivals = [
  { scene: 's001', hook: 'inn-departure-morning' },
  { scene: 's002', hook: 'inn-departure-aunt-room' },
]

test('the inn arrivals prepare the music and the aunt’s room pose before reveal', () => {
  const preparations = innDepartureArrivals.map(
    ({ scene, hook }) =>
      scenes.find(({ id }) => id === scene)?.hooks?.onEnter?.variants[hook]?.flow.stages[0]?.entry
        ?.prepare,
  )
  expect(preparations).toEqual([
    [{ kind: 'playMusic', asset: 'music.pal.008' }],
    [{ kind: 'setEntityFrame', target: { scene: 's002', entity: 'e37' }, frame: 1 }],
  ])
})
test('the two ferry triggers hand off at departure and prepare music and fade on arrival', () => {
  const ferryReturn = scenes.find((scene) => scene.id === 's005')?.hooks?.onEnter?.variants[
    'return-with-linger'
  ]
  expect(ferryReturn?.flow.stages[0]?.entry?.prepare).toEqual([
    { kind: 'playMusic', asset: 'music.pal.049' },
  ])
  const wharf = scenes.find(({ id }) => id === 's005')
  const islandFerry = wharf?.entities.find(({ id }) => id === 'e116')
  const islandTrip = islandFerry?.behaviors?.trigger?.['legacy-001']?.flow
  if (islandTrip?.kind !== 'stages') throw new Error('missing island ferry boarding trigger')
  expect(islandTrip.stages[0]?.body.at(-1)).toEqual({
    kind: 'selectEntityBehavior',
    target: { scene: 's005', entity: 'e117' },
    channel: 'auto',
    selection: { kind: 'use', value: 'row-away' },
  })
  const yuhangFerry = wharf?.entities.find(({ id }) => id === 'e126')
  const voyage = yuhangFerry?.behaviors?.trigger?.default?.flow
  if (voyage?.kind !== 'stages') throw new Error('missing foreground ferry voyage')
  const trip = voyage.stages[0]
  expect(trip?.body[0]?.kind).toBe('ride')
  expect(trip?.next).toEqual({ kind: 'complete' })
  expect(yuhangFerry?.behaviors?.auto).toBeUndefined()
  const suzhou = scenes.find(({ id }) => id === 's021')?.hooks?.onEnter?.variants[
    'from-yuhang-ferry'
  ]
  expect(suzhou?.flow.stages[0]?.entry?.reveal).toEqual({ kind: 'fade', outMs: 0, inMs: 600 })
})
test('Xianglan resumes the invitation after the missing-sack conversation', () => {
  // L_1301 selects L_1256. Its reset at L_1261 returns to the L_1252 invitation.
  const village = scenes.find(({ id }) => id === 's004')
  const xianglan = village?.entities.find(({ id }) => id === 'e83')
  const xiulan = village?.entities.find(({ id }) => id === 'e84')
  const missingSack = xianglan?.behaviors?.trigger?.['missing-sack']?.flow
  const invitation = xianglan?.behaviors?.trigger?.['legacy-001']?.flow
  const boots = xiulan?.behaviors?.trigger?.['legacy-001']?.flow
  if (missingSack?.kind !== 'stages' || invitation?.kind !== 'stages' || boots?.kind !== 'stages')
    throw new Error('missing Ding sisters follow-up')
  const [notice, reminder] = missingSack.stages
  const target = { scene: 's004', entity: 'e83' }
  const talkPose = [
    { kind: 'takeEntity', target },
    { kind: 'faceEntityToParty', target },
    { kind: 'setEntityFrame', target, frame: 0 },
  ]
  expect(notice?.body.slice(0, 3)).toEqual(talkPose)
  expect(reminder?.body.slice(0, 3)).toEqual(talkPose)
  const message = notice?.body[3]
  if (message?.kind !== 'dialog') throw new Error('missing sack notice')
  expect(message.cue.rows).toEqual([{ text: 'dlg.466' }, { text: 'dlg.467' }, { text: 'dlg.468' }])
  expect(notice?.next).toBe('laba-reminder')
  expect(reminder?.id).toBe('laba-reminder')
  expect(reminder?.body.slice(3)).toEqual(
    invitation.stages.find(({ id }) => id === 'laba-reminder')?.body,
  )
  expect(reminder?.next).toBeUndefined()
  expect(boots.stages.find(({ id }) => id === 'keep-the-gift-private')?.body.at(-1)).toEqual({
    kind: 'selectEntityBehavior',
    target: { scene: 's004', entity: 'e83' },
    channel: 'trigger',
    selection: { kind: 'use', value: 'missing-sack' },
  })
})
test.each(
  miaoDepartures,
)('stages the departure of $entity in the inn conversation', (departure) => {
  const { entity, auto, firstMoveMs, steps } = departure
  const key = `s003/${entity}/auto/${auto}`
  expect(oracle.cases.find((row) => row.key === key)?.hashes).toHaveLength(4)
  expect(autos.has(key)).toBe(false)
  const owner = scenes.find(({ id }) => id === 's003')?.entities.find(({ id }) => id === 'e59')
  const flow = owner?.behaviors?.trigger?.['c8-ed1d621e396b']?.flow
  const body = flow?.kind === 'stages' ? flow.stages[0]?.body : undefined
  if (!body) throw new Error('missing nighttime inn trigger L_1838')
  expect(body.slice(0, 3)).toContainEqual({ kind: 'takeEntity', target: { scene: 's003', entity } })
  const movement = body.flatMap((command) =>
    command.kind === 'sceneTimeline'
      ? command.tracks
          .filter((track) => track.target?.scene === 's003' && track.target.entity === entity)
          .map((track) =>
            track.cues.filter((cue) => cue.body.some((effect) => effect.kind === 'nudgeEntity')),
          )
      : [],
  )
  expect(movement.map((section) => section.length)).toEqual(steps)
  expect(movement[0]?.[0]?.atMs).toBe(firstMoveMs)
  expect(
    body.flatMap((command) =>
      command.kind === 'setEntityState' && command.state === 0 && command.target.scene === 's003'
        ? [command.target.entity]
        : [],
    ),
  ).toEqual(['e60', 'e59', 'e61'])
})

test('continues both envoys after their own handoff during the four-beat wait and retains the saved legacy entries', async () => {
  const owner = scenes.find(({ id }) => id === 's007')?.entities.find(({ id }) => id === 'e171')
  const foreground = owner?.behaviors?.trigger?.default?.flow
  if (foreground?.kind !== 'stages') throw new Error('missing envoy question trigger L_3930')
  const selections = foreground.stages.flatMap((stage) =>
    stage.body.flatMap((command) =>
      command.kind === 'selectEntityBehavior' &&
      command.channel === 'auto' &&
      command.selection.kind === 'use' &&
      command.selection.value === 'after-inn-question'
        ? [command.target]
        : [],
    ),
  )
  expect(selections).toEqual([
    { scene: 's007', entity: 'e172' },
    { scene: 's007', entity: 'e171' },
  ])
  for (const entity of envoyDepartures) {
    const target = { scene: 's007', entity }
    const prefix = `s007/${entity}/auto/`
    // Old saves select legacy-001 at "initial"; the original bounded cases still execute that flow.
    expect(autos.get(`${prefix}legacy-001`)?.initial).toBe('initial')
    const flow = autos.get(`${prefix}after-inn-question`)
    if (!flow) throw new Error(`missing new envoy departure for ${entity}`)
    const actual = await observe(flow, { seed: 1, environment: false })
    // This recording host models a move as one scheduling request. The shell integration
    // verifies the live quarter strides, one rest after handoff and the continuing gait.
    expect(actual.trace).toEqual([
      {
        at: 0,
        command: {
          kind: 'moveEntity',
          target,
          to: { col: 112, row: 12, height: 0 },
          speed: 'slow',
        },
      },
      { at: 100, command: { kind: 'setEntityFrame', target, frame: 0 } },
      { at: 200, command: { kind: 'setEntityState', target, state: 0 } },
    ])
    expect(actual.cursor?.kind).toBe('completed')
  }
})

test('the inn ambush owns both of the aunt’s retired automatic walks', () => {
  const inn = scenes.find(({ id }) => id === 's003')
  const references = ['e59', 'e60', 'e61'].map((id) => {
    const actor = inn?.entities.find((entity) => entity.id === id)
    const flow = actor?.behaviors?.trigger?.['legacy-002']?.flow
    if (flow?.kind !== 'stages') throw new Error(`missing ambush trigger for ${id}`)
    const [call] = flow.stages[0]?.body ?? []
    if (call?.kind !== 'callScript') throw new Error(`missing shared ambush caller for ${id}`)
    return call.script
  })
  expect(new Set(references).size).toBe(1)
  const program = library[references[0] ?? '']
  if (!program) throw new Error('missing shared inn ambush')
  const target = { scene: 's003', entity: 'e56' }
  const motions = program.body
    .flatMap((command) =>
      command.kind === 'repeat'
        ? Array.from({ length: command.count }, () => command.body).flat()
        : [command],
    )
    .filter(
      (command) =>
        (command.kind === 'moveEntity' || command.kind === 'nudgeEntity') &&
        command.target.scene === target.scene &&
        command.target.entity === target.entity,
    )
  const step = (dx: number, dy: number) => ({ kind: 'nudgeEntity', target, dx, dy })
  expect(motions).toEqual([
    ...Array.from({ length: 12 }, () => step(6, -3)),
    step(8, -4),
    step(6, -3),
    step(10, -5),
    ...Array.from({ length: 4 }, () => step(-6, -3)),
    step(-8, -4),
    step(0, 16),
  ])
})
