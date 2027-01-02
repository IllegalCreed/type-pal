import {
  type AuthorSceneDef,
  type AuthorStagesFlow,
  emptyWorldScriptState,
  type FadeColor,
  resolveAuthorDialogueTree,
  validateActors,
  validateAuthorScenes,
  validateSceneIndex,
} from '@type-pal/content'
import { runtimeSceneView } from '@type-pal/reforge'
import { afterEach, expect, test } from 'vitest'
import actorsJson from '../../../../projects/pal/content/actors.json' with { type: 'json' }
import departureJson from '../../../../projects/pal/content/scenes/s005.json' with { type: 'json' }
import islandJson from '../../../../projects/pal/content/scenes/s014.json' with { type: 'json' }
import previewJson from '../../../../projects/pal/editor/script-preview.json' with { type: 'json' }
import { flowOf, settle } from './__tests__/playback-canonical-fixtures.js'
import { Playback } from './playback.js'
import {
  applyScriptPreviewState,
  type PreviewPlayerStart,
  parseScriptPreviewLibrary,
  type ScriptPreviewState,
} from './script-preview-library.js'

const live: Playback[] = []
afterEach(() => {
  for (const p of live.splice(0)) p.stop()
})
function room(id: string): AuthorSceneDef {
  return {
    id,
    mapId: `map-${id}`,
    entry: { pos: { col: 1, row: 2, height: 0 }, facing: 'down' },
    entities: [{ id: 'npc', zone: true, pos: { col: 3, row: 4, height: 0 } }],
  }
}
function playback(scene: AuthorSceneDef, player?: PreviewPlayerStart) {
  const p = new Playback(
    runtimeSceneView(resolveAuthorDialogueTree(scene, {}, 'test.scene'), emptyWorldScriptState()),
    { initialPlayer: player },
  )
  live.push(p)
  return p
}

test('scene transfer continues into the target onEnter rather than ending the preview', async () => {
  const source = room('source'),
    target = room('target'),
    p = playback(source)
  target.hooks = {
    onEnter: {
      initial: 'arrival',
      variants: {
        arrival: {
          label: 'Arrival',
          order: 0,
          flow: flowOf([
            {
              kind: 'dialog',
              cue: { identity: { kind: 'narration' }, rows: [{ text: 'arrived' }] },
            },
          ]),
        },
      },
    },
  }
  p.playCanonical('departure', flowOf([{ kind: 'loadScene', scene: target.id }]), {
    scene: source,
    scenes: [source, target],
    sharedScripts: {},
    actorsById: {},
    paused: true,
  })
  await settle()
  p.step()
  await settle()
  expect(p.mode).toBe('paused')
  await advanceTo(p, () => p.presentation.scene.id === 'target' && p.view.fadeBlack === 0)
  expect(p.view.dialog).toBeNull()
  p.step()
  await settle()
  expect(p.view.dialog?.cue.rows[0]).toMatchObject({ text: 'arrived' })
  p.step()
  await settle()
  expect(p.mode).toBe('done')
  expect(p.presentation.scene.id).toBe('source')
})

test('in-place transfer composes the target at the live preview footpoint', async () => {
  const source = room('source')
  const target = room('target')
  const p = playback(source)
  const pos = { col: 7, row: 8, height: 0 }
  start(
    p,
    source,
    [source, target],
    [
      { kind: 'teleportParty', pos, facing: 'up' },
      { kind: 'loadScene', scene: target.id, pos: 'current' },
      say('target ready'),
    ],
  )
  await advanceTo(p, () => p.presentation.scene.id === target.id && p.view.dialog !== null)
  expect(p.view.player).toMatchObject({ pos, facing: 'up' })
  expect(p.view.followPartyCamera).toBeUndefined()
})

test('a transferred scene keeps its landing camera through an actor-only reveal', async () => {
  const source = room('source')
  const target = room('target')
  const p = playback(source)
  const flow = flowOf([say('arrived')])
  flow.stages[0]!.entry = {
    prepare: [
      { kind: 'setEntityFacing', target: { scene: target.id, entity: 'npc' }, facing: 'left' },
    ],
    reveal: { kind: 'fade', outMs: 0, inMs: 400 },
  }
  target.hooks = {
    onEnter: { initial: 'arrival', variants: { arrival: { label: 'Arrival', order: 0, flow } } },
  }
  start(p, source, [source, target], [{ kind: 'loadScene', scene: target.id }])
  await advanceTo(p, () => p.view.entity.get('npc')?.facing === 'left')
  expect(p.presentation.scene.id).toBe(target.id)
  expect(p.poi).toEqual({ kind: 'entity', id: 'npc' })

  p.tick(100)
  expect(p.view.fadeBlack).toBe(0.75)
  expect(p.view.player.pos).toEqual(target.entry.pos)
  expect(p.presentation.view.followPartyCamera).toBe(true)
  expect(p.view.dialog).toBeNull()
})

test('standalone scene entry covers preparation and keeps the landing camera through the reveal', async () => {
  const source = room('source')
  const initial = { pos: { col: 5, row: 6, height: 0 }, facing: 'left' } as const
  const landing = { col: 31, row: 22, height: 0 }
  const p = playback(source, initial)
  const flow = flowOf([say('different step')])
  flow.stages.push({
    id: 'arrival',
    entry: {
      prepare: [
        { kind: 'teleportParty', pos: landing, facing: 'right' },
        { kind: 'setEntityFacing', target: { scene: source.id, entity: 'npc' }, facing: 'left' },
      ],
      reveal: { kind: 'fade', outMs: 200, inMs: 400 },
    },
    body: [say('after the arrival reveal'), { kind: 'cameraSnap' }],
  })
  p.playCanonical('arrival', flow, {
    scene: source,
    sharedScripts: {},
    actorsById: {},
    cursor: { kind: 'stage', stage: 'arrival' },
    allowSceneEntry: true,
    runSceneEntry: true,
    paused: true,
  })
  expect(p.view.fadeBlack).toBe(1)
  await settle()
  expect(p.stepNumber).toBe(0)
  expect(p.view.player).toMatchObject(initial)

  p.step()
  await settle()
  expect(p.stepNumber).toBe(1)
  expect(p.view.fadeBlack).toBe(1)
  expect(p.view.player).toMatchObject({ pos: landing, facing: 'right' })
  expect(p.presentation.view.followPartyCamera).toBe(true)

  p.step()
  await settle()
  expect(p.view.entity.get('npc')?.facing).toBe('left')
  expect(p.poi).toEqual({ kind: 'entity', id: 'npc' })
  p.tick(100)
  expect(p.view.fadeBlack).toBe(0.75)
  expect(p.presentation.view.followPartyCamera).toBe(true)
  expect(p.view.dialog).toBeNull()

  await advanceTo(p, () => p.view.fadeBlack === 0)
  p.step()
  await settle()
  expect(p.view.dialog?.cue.rows).toEqual([{ text: 'after the arrival reveal' }])
  expect(p.presentation.view.followPartyCamera).toBe(true)
  p.step()
  await settle()
  expect(p.presentation.view.followPartyCamera).toBeUndefined()
  p.stop()
  expect(p.presentation.view.player).toMatchObject(initial)
  expect(p.presentation.view.followPartyCamera).toBeUndefined()
  expect(p.view.fadeBlack).toBe(0)
})

test.each([
  { label: 'fade with empty preparation', kind: 'fade', withPreparation: false, covered: true },
  { label: 'fade with actor preparation', kind: 'fade', withPreparation: true, covered: true },
  { label: 'cut with party preparation', kind: 'cut', withPreparation: true, covered: false },
  { label: 'dither with actor preparation', kind: 'dither', withPreparation: true, covered: false },
  {
    label: 'body without entry presentation',
    kind: 'body',
    withPreparation: false,
    covered: false,
  },
] as const)('$label uses the corresponding reveal camera', async ({
  kind,
  withPreparation,
  covered,
}) => {
  const source = room('source')
  const p = playback(source)
  const flow = flowOf([say('preview ready')])
  if (kind !== 'body') {
    const faceActor = {
      kind: 'setEntityFacing',
      target: { scene: source.id, entity: 'npc' },
      facing: 'left',
    } as const
    const landParty = { kind: 'teleportParty', pos: { col: 31, row: 22, height: 0 } } as const
    const reveals = {
      fade: { kind: 'fade', outMs: 200, inMs: 400 },
      cut: { kind: 'cut' },
      dither: { kind: 'dither', ms: 400, source: 'previousPresentedFrame' },
    } as const
    flow.stages[0]!.entry = {
      prepare: withPreparation ? [kind === 'cut' ? landParty : faceActor] : [],
      reveal: reveals[kind],
    }
  }
  p.playCanonical('arrival', flow, {
    scene: source,
    sharedScripts: {},
    actorsById: {},
    allowSceneEntry: true,
    runSceneEntry: true,
  })
  expect(p.view.fadeBlack).toBe(covered ? 1 : 0)
  await advanceTo(p, () => p.view.dialog !== null)
  expect(p.presentation.view.followPartyCamera).toBe(covered ? true : undefined)
  expect(p.view.dialog?.cue.rows).toEqual([{ text: 'preview ready' }])
})

test.each([
  { label: 'named black', color: 'black', follow: true },
  { label: 'RGB black', color: [0, 0, 0], follow: true },
  { label: 'red', color: 'red', follow: undefined },
] satisfies {
  label: string
  color: FadeColor
  follow: true | undefined
}[])('in-place teleport under $label commits the expected camera through the reveal', async ({
  color,
  follow,
}) => {
  const source = room('source')
  const p = playback(source)
  const landing = { col: 31, row: 22, height: 0 }
  start(
    p,
    source,
    [source],
    [
      { kind: 'fade', dir: 'out', ms: 0, color },
      { kind: 'teleportParty', pos: landing },
      { kind: 'setEntityFacing', target: { scene: source.id, entity: 'npc' }, facing: 'up' },
      { kind: 'fade', dir: 'in', ms: 400 },
      say('after reveal'),
      { kind: 'cameraSnap' },
      say('after camera instruction'),
    ],
  )
  await settle()
  expect(p.view.fadeBlack).toBe(1)
  expect(p.poi).toEqual({ kind: 'entity', id: 'npc' })
  p.tick(100)
  expect(p.view.fadeBlack).toBe(0.75)
  expect(p.presentation.view.followPartyCamera).toBe(follow)
  expect(p.presentation.view.player.pos).toEqual(landing)
  await advanceTo(p, () => p.view.dialog !== null)
  expect(p.presentation.view.followPartyCamera).toBe(follow)
  p.confirmDialog()
  await advanceTo(p, () => p.view.dialog !== null)
  expect(p.view.dialog?.cue.rows).toEqual([{ text: 'after camera instruction' }])
  expect(p.presentation.view.followPartyCamera).toBeUndefined()
  p.stop()
  expect(p.presentation.view.followPartyCamera).toBeUndefined()
})

test('a custom preview start survives reset while both scene loads use authored entries', async () => {
  const source = room('source')
  const target = room('target')
  target.entry = { pos: { col: 20, row: 30, height: 0 }, facing: 'left' }
  const player = {
    pos: { col: 58, row: -16, height: 0 },
    facing: 'right',
    spriteId: 'sprite-193',
  } as const
  const p = playback(source, player)
  expect(p.presentation.view.player).toMatchObject(player)
  start(
    p,
    source,
    [source, target],
    [
      say('source ready'),
      { kind: 'loadScene', scene: target.id },
      say('target loaded'),
      { kind: 'setActorAppearance', actor: 'li-xiaoyao', spriteId: 'sprite-208' },
      { kind: 'loadScene', scene: source.id, facing: 'up' },
      say('source reloaded'),
    ],
  )
  await advanceTo(p, () => p.view.dialog !== null)
  expect(p.view.dialog?.cue.rows).toEqual([{ text: 'source ready' }])
  expect(p.presentation.view.player).toMatchObject(player)
  expect(p.poiPos()).toEqual(player.pos)
  p.confirmDialog()
  await advanceTo(p, () => p.view.dialog !== null)
  expect(p.view.dialog?.cue.rows).toEqual([{ text: 'target loaded' }])
  expect(p.presentation.view.player).toMatchObject({
    pos: target.entry.pos,
    facing: 'right',
    spriteId: 'sprite-193',
  })
  p.confirmDialog()
  await advanceTo(p, () => p.view.dialog !== null)
  expect(p.view.dialog?.cue.rows).toEqual([{ text: 'source reloaded' }])
  expect(p.presentation.view.player).toMatchObject({
    pos: source.entry.pos,
    facing: 'up',
    spriteId: 'sprite-208',
  })
  p.stop()
  expect(p.view.player).toMatchObject(player)
  expect(p.presentation.view.player).toMatchObject(player)
})

test('a current-scene map override is used on re-entry without changing the authored map', async () => {
  const source = room('source')
  const p = playback(source)
  const before = structuredClone(source)
  const preparedMaps: string[] = []
  p.prepareScene = async (target) => {
    preparedMaps.push(target.mapId)
    return () => {}
  }
  start(
    p,
    source,
    [source],
    [
      { kind: 'setSceneMapOverride', mapId: 'map-preview-only' },
      { kind: 'loadScene', scene: source.id },
      say('ready'),
    ],
  )

  await advanceTo(p, () => p.view.dialog !== null)
  expect(preparedMaps).toEqual(['map-preview-only'])
  expect(p.presentation.scene.mapId).toBe('map-preview-only')
  expect(source).toEqual(before)
})

test.each([
  { overriddenScene: 'source', mapId: 'map-constructor' },
  { overriddenScene: 'constructor', mapId: 'map-replacement' },
])('named scene preview chooses $mapId after setting an override for $overriddenScene', async ({
  overriddenScene,
  mapId,
}) => {
  const index = validateSceneIndex({
    version: 1,
    scenes: [
      { id: 'source', name: 'Source', path: 'content/scenes/source.json' },
      { id: 'constructor', name: 'Arrival', path: 'content/scenes/arrival.json' },
    ],
  })
  const scenes = validateAuthorScenes(index.scenes.map(({ id }) => room(id)))
  const source = room('source')
  const p = playback(source)
  start(p, source, scenes, [
    { kind: 'setSceneMapOverride', scene: overriddenScene, mapId: 'map-replacement' },
    { kind: 'loadScene', scene: 'constructor' },
    say('target ready'),
  ])

  await advanceTo(p, () => p.presentation.scene.id === 'constructor' && p.view.dialog !== null)
  expect(p.presentation.scene.mapId).toBe(mapId)
})

async function advanceTo(p: Playback, ready: () => boolean) {
  for (let frame = 0; frame < 40 && !ready(); frame++) {
    p.tick(1000)
    await settle()
  }
  expect(p.error).toBeNull()
  expect(ready()).toBe(true)
}
function arrival(scene: AuthorSceneDef, body: Parameters<typeof flowOf>[0], id = 'arrival') {
  scene.hooks = {
    onEnter: {
      initial: id,
      variants: {
        [id]: {
          label: id,
          order: 0,
          flow: { ...flowOf(body), stages: [{ id: 'main', body, next: { kind: 'complete' } }] },
        },
      },
    },
  }
}
const say = (text: string): Parameters<typeof flowOf>[0][number] => ({
  kind: 'dialog',
  cue: { identity: { kind: 'narration' }, rows: [{ text }] },
})
function start(
  p: Playback,
  source: AuthorSceneDef,
  scenes: AuthorSceneDef[],
  body: Parameters<typeof flowOf>[0],
) {
  p.playCanonical('departure', flowOf(body), {
    scene: source,
    scenes,
    sharedScripts: {},
    actorsById: {},
  })
}

test('remote writes and same-id entities survive A-B-A revisits while spawn and completed hook cursors stay independent', async () => {
  const a = room('a'),
    b = room('b'),
    p = playback(a)
  b.entries = { pier: { pos: { col: 9, row: 8, height: 1 }, facing: 'left' } }
  arrival(
    b,
    [
      say('first b'),
      {
        kind: 'setEntityPos',
        target: { scene: 'b', entity: 'npc' },
        pos: { col: 8, row: 8, height: 0 },
      },
      { kind: 'loadScene', scene: 'a', pos: { col: 6, row: 5, height: 0 }, facing: 'up' },
    ],
    'chosen',
  )
  b.hooks!.onEnter!.initial = 'wrong'
  b.hooks!.onEnter!.variants.wrong = { label: 'wrong', order: 1, flow: flowOf([say('wrong hook')]) }
  arrival(a, [say('returned a'), { kind: 'loadScene', scene: 'b' }])
  const before = structuredClone([a, b])
  start(
    p,
    a,
    [a, b],
    [
      {
        kind: 'setEntityPos',
        target: { scene: 'a', entity: 'npc' },
        pos: { col: 4, row: 4, height: 0 },
      },
      {
        kind: 'setEntityPos',
        target: { scene: 'b', entity: 'npc' },
        pos: { col: 7, row: 7, height: 0 },
      },
      { kind: 'setEntityFacing', target: { scene: 'b', entity: 'npc' }, facing: 'right' },
      {
        kind: 'selectSceneHooks',
        scene: 'b',
        selection: { onEnter: { kind: 'use', value: 'chosen' } },
      },
      { kind: 'loadScene', scene: 'b', entryId: 'pier' },
    ],
  )
  await advanceTo(p, () => p.view.dialog !== null)
  expect(p.presentation.scene.id).toBe('b')
  expect(p.view.dialog?.cue.rows[0]).toMatchObject({ text: 'first b' })
  expect(p.view.player).toMatchObject({ pos: { col: 9, row: 8, height: 1 }, facing: 'left' })
  expect(p.view.entity.get('npc')).toMatchObject({
    pos: { col: 7, row: 7, height: 0 },
    facing: 'right',
  })
  const firstSession = p.sceneSession
  p.confirmDialog()
  await settle()
  await advanceTo(p, () => p.view.dialog !== null)
  expect(p.presentation.scene.id).toBe('a')
  expect(p.sceneSession).toBeGreaterThan(firstSession)
  expect(p.view.player).toMatchObject({ pos: { col: 6, row: 5, height: 0 }, facing: 'up' })
  expect(p.view.entity.get('npc')?.pos).toEqual({ col: 4, row: 4, height: 0 })
  p.confirmDialog()
  await settle()
  await advanceTo(p, () => p.mode === 'done')
  expect(p.view.dialog).toBeNull()
  expect(p.view.player).toMatchObject({ pos: b.entry.pos, facing: 'up' })
  expect(p.view.entity.get('npc')?.pos).toEqual({ col: 8, row: 8, height: 0 })
  expect(p.presentation.scene.id).toBe('a')
  expect(p.presentation.view.entity.size).toBe(0)
  expect([a, b]).toEqual(before)
})

test('pause during preparation holds the source canvas; one step grants the whole transfer, then stops before target commands', async () => {
  const a = room('a'),
    b = room('b'),
    p = playback(a)
  arrival(b, [say('arrival')])
  let prepared: (() => void) | undefined
  let committed = false
  p.prepareScene = () =>
    new Promise((resolve) => {
      prepared = () =>
        resolve(() => {
          committed = true
        })
    })
  start(p, a, [a, b], [{ kind: 'loadScene', scene: 'b' }])
  await settle()
  p.pause()
  prepared!()
  await settle()
  p.tick(1000)
  await settle()
  expect(p.presentation.scene.id).toBe('a')
  expect(committed).toBe(false)
  p.step()
  await settle()
  await advanceTo(p, () => committed && p.view.fadeBlack === 0)
  expect(p.presentation.scene.id).toBe('b')
  expect(p.mode).toBe('paused')
  expect(p.view.dialog).toBeNull()
  p.step()
  await settle()
  expect(p.view.dialog?.cue.rows[0]).toMatchObject({ text: 'arrival' })
  p.stop()
  expect(p.presentation.scene.id).toBe('a')
})

test.each([
  'resolve',
  'reject',
] as const)('reset and replay reject a late resource %s without touching the new session', async (outcome) => {
  const a = room('a'),
    b = room('b'),
    p = playback(a)
  let complete: (() => void) | undefined
  let staleCommit = false
  p.prepareScene = () =>
    new Promise((resolve, reject) => {
      complete = () =>
        outcome === 'resolve'
          ? resolve(() => {
              staleCommit = true
            })
          : reject(new Error('stale asset failure'))
    })
  start(p, a, [a, b], [{ kind: 'loadScene', scene: 'b' }])
  await settle()
  p.stop()
  start(p, a, [a, b], [say('new run')])
  await settle()
  p.pause()
  complete!()
  for (let frame = 0; frame < 4; frame++) {
    await settle()
    p.tick(1000)
  }
  await settle()
  expect(staleCommit).toBe(false)
  expect(p.error).toBeNull()
  expect(p.mode).toBe('paused')
  expect(p.presentation.scene.id).toBe('a')
  expect(p.view.dialog?.cue.rows[0]).toMatchObject({ text: 'new run' })
})

test.each([
  new Error('map-b: tileset missing'),
  new DOMException('map-b: file read interrupted', 'AbortError'),
])('a failed read without cancelling playback reports $message and suppresses the source tail', async (failure) => {
  const a = room('a'),
    b = room('b'),
    p = playback(a)
  p.prepareScene = async (_, __, signal) => {
    expect(signal.aborted).toBe(false)
    throw failure
  }
  start(
    p,
    a,
    [a, b],
    [
      { kind: 'loadScene', scene: 'b' },
      { kind: 'giveMoney', delta: 9 },
    ],
  )
  await settle()
  expect(p.mode).toBe('done')
  expect(p.error).toBe(failure.message)
  expect(p.loadingScene).toBeNull()
  expect(p.presentation.scene.id).toBe('a')
  expect(p.view.logs.join(' ')).not.toContain('+9')
})

test('PAL 006 boat departure reveals s014, runs its arrival dialogue, and returns to the projected source', async () => {
  const authors = validateAuthorScenes([departureJson, islandJson])
  const actors = Object.fromEntries(validateActors(actorsJson).map((actor) => [actor.id, actor]))
  const state = parseScriptPreviewLibrary(previewJson).states.find(
    (state) => state.id === 'e2e006-s005-e116-trigger-initial',
  )!
  const scenes = applyScriptPreviewState(authors, state)
  const source = scenes[0]!
  const flow = source.entities.find((entity) => entity.id === 'e116')!.behaviors!.trigger![
    'legacy-001'
  ]!.flow
  const p = new Playback(
    runtimeSceneView(
      resolveAuthorDialogueTree(source, actors, 'test.pal006'),
      emptyWorldScriptState(),
    ),
  )
  live.push(p)
  const before = structuredClone({ authors, scenes, flow })
  p.playCanonical('boat', flow, {
    scene: source,
    scenes,
    actorsById: actors,
    sharedScripts: {},
    self: { scene: 's005', entity: 'e116' },
  })
  await settle()
  for (
    let frame = 0;
    frame < 100 && !(p.presentation.scene.id === 's014' && p.view.dialog);
    frame++
  ) {
    if (p.view.dialog) p.confirmDialog()
    else p.tick(1000)
    await settle()
  }
  expect(p.error).toBeNull()
  expect(p.presentation.scene).toMatchObject({ id: 's014', mapId: 'map-003' })
  expect(p.view.fadeBlack).toBe(0)
  expect(p.view.player.pos).toEqual({ col: 74, row: 27, height: 0 })
  expect(p.view.dialog?.cue.rows).toEqual([{ text: 'dlg.1886' }])
  p.pause()
  p.tick(20_000)
  expect(p.presentation.scene.id).toBe('s014')
  p.step()
  await settle()
  expect(p.view.dialog?.cue.rows).toEqual([
    { text: 'dlg.1888' },
    { text: 'dlg.1889' },
    { text: 'dlg.1890' },
  ])
  p.step()
  await settle()
  expect(p.mode).toBe('done')
  expect(p.presentation.scene.id).toBe('s005')
  expect(p.presentation.scene.entities.find((entity) => entity.id === 'e117')?.hidden).toBe(false)
  expect(p.presentation.scene.entities.find((entity) => entity.id === 'e123')?.hidden).toBe(true)
  expect({ authors, scenes, flow }).toEqual(before)
})

test.each([
  1,
  0,
  undefined,
])('a source curtain preserves the landing camera and consumes an exact preview state %s', async (entityState) => {
  const source = room('source')
  const target = room('target')
  const address = { scene: target.id, entity: 'npc' }
  const state: ScriptPreviewState = {
    id: 'approach',
    name: 'Gallery departure',
    scenes: [{ sceneId: target.id, entities: [{ entityId: 'npc', entityState }] }],
  }
  const projected = applyScriptPreviewState([source, target], state)
  const originalTarget = structuredClone(target)
  const p = new Playback(
    runtimeSceneView(resolveAuthorDialogueTree(source, {}, 'test.source'), emptyWorldScriptState()),
    { initialState: state },
  )
  live.push(p)
  const flow = flowOf([
    {
      kind: 'loadScene',
      scene: target.id,
      transition: {
        kind: 'source',
        outMs: 600,
        inMs: 600,
        color: 'black',
        evidenceId: 'gallery-exit',
      },
    },
    {
      kind: 'branch',
      cond: { kind: 'entityState', target: address, is: 1 },
      then: [{ kind: 'setEntityFrame', target: address, frame: 2 }],
    },
  ])
  const play = () =>
    p.playCanonical('exit', flow, {
      scene: projected[0]!,
      scenes: projected,
      sharedScripts: {},
      actorsById: {},
    })
  play()
  await advanceTo(p, () => p.presentation.scene.id === target.id && p.view.fadeBlack > 0)
  expect(p.presentation.view.followPartyCamera).toBe(true)
  expect(p.presentation.view.player).toMatchObject(target.entry)
  await advanceTo(p, () => p.mode === 'done')
  expect(p.view.entity.get('npc')?.frame).toBe(entityState === 1 ? 2 : undefined)
  p.stop()
  expect(p.view.entity.has('npc')).toBe(false)
  expect(target).toEqual(originalTarget)
})

test('preview entry progress seeds a transfer once, without replacing the selected starting flow', async () => {
  const source = room('outside'),
    target = room('inside')
  arrival(target, [say('first')])
  const channel = target.hooks!.onEnter!
  channel.variants.rain = {
    label: '下雨',
    order: 1,
    flow: {
      kind: 'stages',
      initial: 'rain',
      stages: [
        { id: 'rain', body: [say('rain')], next: 'wet' },
        { id: 'wet', body: [say('coat')], next: { kind: 'complete' } },
      ],
    },
  }
  const state: ScriptPreviewState = {
    id: 'arrival',
    name: '门前',
    scenes: [{ sceneId: target.id, entities: [] }],
  }
  const launch = () => {
    const p = new Playback(
      runtimeSceneView(
        resolveAuthorDialogueTree(source, {}, 'test.scene'),
        emptyWorldScriptState(),
      ),
      { initialState: state },
    )
    live.push(p)
    start(p, source, [source, target], [{ kind: 'loadScene', scene: target.id }])
    return p
  }
  const slice = state.scenes[0]!
  slice.onEnter = { hook: 'arrival', at: { kind: 'completed' } }
  const returned = launch()
  await advanceTo(returned, () => returned.mode === 'done')
  expect(returned.view.dialog).toBeNull()
  slice.onEnter = { hook: 'rain', at: { kind: 'stage', stage: 'wet' } }
  const later = launch()
  await advanceTo(later, () => !!later.view.dialog)
  expect(later.view.dialog?.cue.rows[0]).toMatchObject({ text: 'coat' })
  expect(slice.onEnter).toEqual({ hook: 'rain', at: { kind: 'stage', stage: 'wet' } })
  slice.onEnter = { hook: 'rain', at: { kind: 'stage', stage: 'missing' } }
  const broken = launch()
  await settle()
  expect(broken.error).toContain('inside / rain / missing')
})

test('a selected entry advances its own stage before a return trip within the preview', async () => {
  const clearing = room('clearing')
  const memory = room('memory')
  arrival(clearing, [say('ordinary visit')])
  arrival(memory, [{ kind: 'loadScene', scene: clearing.id }])
  const flow: AuthorStagesFlow = {
    kind: 'stages',
    initial: 'before',
    stages: [
      { id: 'before', body: [say('earlier')], next: 'leave' },
      { id: 'leave', body: [{ kind: 'loadScene', scene: memory.id }], next: 'return' },
      { id: 'return', body: [say('returned')], next: { kind: 'complete' } },
    ],
  }
  clearing.hooks!.onEnter!.variants.recall = { label: 'Recollection', order: 1, flow }
  const p = new Playback(
    runtimeSceneView(
      resolveAuthorDialogueTree(clearing, {}, 'test.scene'),
      emptyWorldScriptState(),
    ),
  )
  live.push(p)
  p.playCanonical('leave', flow, {
    scene: clearing,
    scenes: [clearing, memory],
    sharedScripts: {},
    actorsById: {},
    cursor: { kind: 'stage', stage: 'leave' },
    onEnterHook: 'recall',
    allowSceneEntry: true,
    runSceneEntry: true,
  })
  await advanceTo(p, () => !!p.view.dialog)
  expect(p.view.dialog?.cue.rows[0]).toMatchObject({ text: 'returned' })
  expect(p.activePath).toContain('scene:clearing/return/')
  expect(clearing.hooks!.onEnter!.initial).toBe('arrival')
  expect(flow.initial).toBe('before')
})

test('the preview carries the drawn leader through a bend while the script retains the boarding cell', async () => {
  const scene = room('lift')
  const p = playback(scene)
  const exit = { col: 1, row: 1, height: 0 }
  start(
    p,
    scene,
    [scene],
    [
      { kind: 'cameraPan', dx: 0, dy: -4, frames: 2, startImmediately: true, carryParty: true },
      { kind: 'cameraPan', dx: 16, dy: 0, frames: 1, carryParty: true },
      say('still on board'),
      { kind: 'teleportParty', pos: exit },
      { kind: 'cameraSnap' },
      say('landed'),
    ],
  )
  await settle()
  expect(p.presentation.view.player.pos).toEqual({ col: 0.75, row: 1.75, height: 0 })
  p.tick(100)
  await settle()
  expect(p.presentation.view.player.pos).toEqual({ col: 0.5, row: 1.5, height: 0 })
  await advanceTo(p, () => !!p.view.dialog)
  expect(p.presentation.view.player.pos).toEqual(exit)
  expect(p.view.player.pos).toEqual(scene.entry.pos)
  p.confirmDialog()
  await advanceTo(p, () => !!p.view.dialog)
  expect(p.view.player.pos).toEqual(exit)
  expect(p.presentation.view.player.pos).toEqual(exit)
  expect(p.presentation.view.followPartyCamera).toBeUndefined()
})

test('a pan returning to the party keeps the dialogue framed while an actor departs', async () => {
  const scene = room('gate')
  const p = playback(scene)
  const target = { scene: scene.id, entity: 'npc' }
  start(
    p,
    scene,
    [scene],
    [
      { kind: 'cameraPan', dx: 4, dy: 2, frames: 10, startImmediately: true },
      { kind: 'cameraPan', dx: -2, dy: 0, frames: 20 },
      say('still panned vertically'),
      { kind: 'cameraPan', dx: 0, dy: -1, frames: 20 },
      { kind: 'nudgeEntity', target, dx: 6, dy: 3 },
      say('back at the party'),
      { kind: 'cameraSnap' },
      say('free preview'),
    ],
  )
  await advanceTo(p, () => !!p.view.dialog)
  expect(p.presentation.view.followPartyCamera).toBeUndefined()
  p.confirmDialog()
  await advanceTo(p, () => !!p.view.dialog)
  expect(p.poi).toEqual({ kind: 'entity', id: target.entity })
  expect(p.presentation.view.followPartyCamera).toBe(true)
  p.confirmDialog()
  await advanceTo(p, () => !!p.view.dialog)
  expect(p.presentation.view.followPartyCamera).toBeUndefined()
})
