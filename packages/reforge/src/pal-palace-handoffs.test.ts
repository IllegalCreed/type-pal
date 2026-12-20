import { expect, test } from 'vitest'
import { retiredWeddingAutos } from './__tests__/pal-auto-cases.js'
import { autos, observe } from './__tests__/pal-auto-trace.js'
import { expectDefined } from './defined.js'
import { palAuthorScenes as scenes } from './pal-scene-fixture.js'
import oracle from './pal-unified-steps-auto-oracle.json' with { type: 'json' }

test('runs Xiaoyao’s wedding-room walk once in the palace-door trigger', () => {
  for (const key of retiredWeddingAutos) {
    expect(oracle.cases.find((row) => row.key === key)?.hashes).toHaveLength(
      oracle.scenarios.length,
    )
    expect(autos.has(key)).toBe(false)
  }
  const scene = scenes.find(({ id }) => id === 's020')
  const owner = scene?.entities.find(({ id }) => id === 'e348')
  const xiaoyao = scene?.entities.find(({ id }) => id === 'e344')
  if (!xiaoyao) throw new Error('missing Xiaoyao wedding-room actor L_5604')
  const page = owner?.pages?.find(({ id }) => id === owner.initialPage)
  expect(page?.triggerActivation).toEqual({ on: 'touch', range: 1 })
  expect(page?.trigger).toBe('default')
  expect(xiaoyao.pages?.find(({ id }) => id === xiaoyao.initialPage)?.auto).toBeUndefined()
  expect(xiaoyao.behaviors?.auto ?? {}).toEqual({})
  const flow = owner?.behaviors?.trigger?.default?.flow
  const body = flow?.kind === 'stages' ? flow.stages[0]?.body : undefined
  if (!body) throw new Error('missing palace gate trigger L_4415')
  const timelines = body.filter((command) => command.kind === 'sceneTimeline')
  expect(timelines).toHaveLength(1)
  const [timeline] = timelines
  if (!timeline) throw new Error('missing wedding-room timeline')
  const target = { scene: 's020', entity: 'e344' }
  const reveal = body.indexOf(timeline)
  expect(body.slice(reveal - 4, reveal)).toEqual([
    { kind: 'setEntityState', state: 1, target },
    { kind: 'setActorSprite', actor: 'li-xiaoyao', sprite: 'sprite-232' },
    { kind: 'setPartyFacing', facing: 'down' },
    { kind: 'teleportParty', pos: { col: 108, row: 34, height: 0 } },
  ])
  expect(body[reveal + 1]).toMatchObject({
    kind: 'dialog',
    cue: { rows: [{ text: 'dlg.1728' }, { text: 'dlg.1729' }] },
  })
  // PAL L_5604–L_5615: two eight-stride legs, then four strides and a final turn right.
  const up = [{ kind: 'nudgeEntity', dx: 4, dy: -2 }, { kind: 'animEntity' }]
  const down = [{ kind: 'nudgeEntity', dx: -4, dy: 2 }, { kind: 'animEntity' }]
  const rest = (facing: 'right' | 'up') => [
    { kind: 'setEntityFacing', facing },
    { kind: 'setEntityFrame', frame: 0 },
  ]
  expect(timeline.tracks.map(({ label: _label, ...track }) => track)).toEqual([
    {
      id: 'xiaoyao',
      target,
      cues: [
        { atMs: 100, body: [{ kind: 'setEntityFacing', facing: 'up' }, ...up] },
        { atMs: 300, repeat: { count: 7, intervalMs: 200 }, body: up },
        { atMs: 1900, body: rest('right') },
        { atMs: 2500, body: [{ kind: 'setEntityFacing', facing: 'down' }, ...down] },
        { atMs: 2700, repeat: { count: 7, intervalMs: 200 }, body: down },
        { atMs: 4000, body: rest('right') },
        { atMs: 4200, body: rest('up') },
        { atMs: 4700, repeat: { count: 4, intervalMs: 200 }, body: up },
        { atMs: 5500, body: rest('right') },
      ],
    },
    { id: 'reveal', cues: [{ atMs: 100, body: [{ kind: 'fade', dir: 'in', ms: 6300 }] }] },
  ])
})

test('hands Xiaoyao’s wedding-room pose from e344 to e345 after Ling’er cries', () => {
  const owner = scenes.find(({ id }) => id === 's020')?.entities.find(({ id }) => id === 'e348')
  const flow = owner?.behaviors?.trigger?.default?.flow
  const body = flow?.kind === 'stages' ? flow.stages[0]?.body : undefined
  if (!body) throw new Error('missing palace gate trigger L_4415')
  const crying = body.findIndex(
    (c) =>
      c.kind === 'dialog' && c.cue.rows.some((row) => 'text' in row && row.text === 'dlg.1764'),
  )
  expect(crying).toBeGreaterThanOrEqual(0)
  const target = { scene: 's020', entity: 'e344' }
  expect(body.slice(crying + 1, crying + 15)).toEqual([
    { kind: 'clearDialog' },
    { kind: 'setEntityFrame', target, frame: 0 },
    {
      kind: 'repeat',
      count: 4,
      body: [
        { kind: 'nudgeEntity', target, dx: -6, dy: -3 },
        { kind: 'animEntity', target },
        { kind: 'wait', ms: 100 },
      ],
    },
    { kind: 'nudgeEntity', target, dx: -8, dy: -4 },
    { kind: 'setEntityFrame', target, frame: 0 },
    { kind: 'wait', ms: 280 },
    { kind: 'nudgeEntity', target, dx: 4, dy: -2 },
    { kind: 'wait', ms: 100 },
    { kind: 'setEntityFacing', target, facing: 'down' },
    { kind: 'wait', ms: 100 },
    { kind: 'setEntityFrame', target, frame: 0 },
    { kind: 'wait', ms: 100 },
    { kind: 'setEntityState', target, state: 0 },
    { kind: 'setEntityState', target: { scene: 's020', entity: 'e345' }, state: 1 },
  ])
})

test('keeps the pool reveal and each slide pose in one foreground step', () => {
  const scene = scenes.find(({ id }) => id === 's016')
  if (!scene) throw new Error('missing peach grove')
  expect(scene.entities.some(({ id }) => id === 'e220')).toBe(false)
  const landing = scene.entities.find(({ id }) => id === 'e213')
  const flow = landing?.behaviors?.trigger?.default?.flow
  if (flow?.kind !== 'stages') throw new Error('missing the second pool encounter')
  const body = flow.stages[0]?.body ?? []
  const landingPoses = body.slice(0, 10).map((command) => {
    if (command.kind === 'wait') return command.ms
    if (command.kind === 'setPartyFacing') return command.facing
    return command.kind
  })
  expect(landingPoses).toEqual([
    'setEntityState',
    'down',
    600,
    'right',
    100,
    'up',
    800,
    'right',
    'clearDialog',
    100,
  ])

  const timelineIndex = body.findIndex(({ kind }) => kind === 'sceneTimeline')
  const timeline = body[timelineIndex]
  if (timeline?.kind !== 'sceneTimeline') throw new Error('missing Ling’er arrival timeline')
  const target = { scene: 's016', entity: 'e219' }
  expect(body.slice(timelineIndex - 5, timelineIndex)).toEqual([
    { kind: 'clearDialog' },
    { kind: 'wait', ms: 600 },
    { kind: 'takeEntity', target },
    { kind: 'setEntityState', target, state: 2 },
    { kind: 'playSound', asset: 'sound.pal.170' },
  ])
  expect(timeline.tracks).toHaveLength(1)
  const [arrival] = timeline.tracks
  expect(arrival).toMatchObject({ id: 'linger-arrival', target })
  // L_5572–L_5579: one unmoved frame, ten full steps, one stationary beat,
  // two half steps and four quarter steps. L_5582–L_5586 advances one pose per beat.
  const stride = [0, ...Array<number>(10).fill(8), 0, 4, 4, 2, 2, 2, 2]
  const cues = Array.from({ length: 33 }, (_, beat) => {
    const dx = stride[beat] ?? 0
    const frame = beat === 0 ? 0 : (beat - 1) % 4
    return {
      atMs: beat * 100,
      body: [
        ...(beat === 0 ? [{ kind: 'setEntityFacing', facing: 'down' }] : []),
        ...(dx ? [{ kind: 'nudgeEntity', dx, dy: dx / 2 }] : []),
        ...(beat !== 1 ? [{ kind: 'setEntityFrame', frame }] : []),
      ],
    }
  })
  expect(arrival?.cues).toEqual(cues)
  expect(body[timelineIndex + 1]).toMatchObject({
    kind: 'dialog',
    cue: { rows: [{ text: 'dlg.1941' }, { text: 'dlg.1942' }] },
  })
  const lastThunder = body
    .map((command) => command.kind === 'playSound' && command.asset === 'sound.pal.107')
    .lastIndexOf(true)
  expect(lastThunder).toBeGreaterThan(timelineIndex + 1)
  expect(
    body.filter((command) => command.kind === 'releaseEntity' && command.target?.entity === 'e219'),
  ).toEqual([{ kind: 'releaseEntity', target }])
  expect(body[lastThunder + 1]).toEqual({ kind: 'releaseEntity', target })
})

// The bounded host cannot infer visibility. Stop at the self-hide write.
test('the pool lightning displays exactly four frames before hiding', async () => {
  const target = { scene: 's016', entity: 'e218' }
  const actual = await observe(expectDefined(autos.get('s016/e218/auto/default')), {
    seed: 1,
    environment: false,
    effects: 6,
  })
  expect(actual.trace).toEqual([
    { at: 0, command: { kind: 'setEntityFacing', target, facing: 'down' } },
    ...[0, 1, 2, 3].map((frame) => ({
      at: frame * 100,
      command: { kind: 'setEntityFrame', target, frame },
    })),
    { at: 400, command: { kind: 'setEntityState', target, state: 0 } },
  ])
})
