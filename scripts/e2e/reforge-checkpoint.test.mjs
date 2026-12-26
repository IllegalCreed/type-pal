import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { test } from 'node:test'
import { tsImport } from 'tsx/esm/api'
import { sha256 } from './browser-journey.mjs'
import { writeEvidenceArtifact } from './evidence-artifact.mjs'
import { checkpointSource, rememberLibrary, rememberScenes } from './reforge-checkpoint.mjs'
import { checkReleasedInput, verifyProducerChange } from './suzhou-releases.mjs'

async function scratch(t) {
  const dir = await mkdtemp(resolve(tmpdir(), 'reforge-source-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  return dir
}

test('sparse scene proof reconstructs the old program and refuses a changed shared input, altered owner or missing archive', async (t) => {
  const dir = await scratch(t)
  const { projectProgramDigest, verifyCheckpointSource } = await tsImport(
    './reforge-checkpoint-runtime.mts',
    import.meta.url,
  )
  const weather = (ms) => ({ name: 'Wind', self: 'none', body: [{ kind: 'wait', ms }] })
  const program = {
    manifest: { id: 'test' },
    items: {},
    sharedScripts: { wind: weather(900), rain: weather(400) },
  }
  const routine = {
    id: 'npc',
    pages: [{ id: 'normal', label: 'Normal', auto: 'walk' }],
    initialPage: 'normal',
    behaviors: {
      trigger: {
        ask: {
          label: 'Introduce',
          order: 0,
          flow: {
            kind: 'stages',
            initial: 'once',
            stages: [{ id: 'once', body: [{ kind: 'wait', ms: 100 }], next: { kind: 'complete' } }],
          },
        },
      },
      auto: {
        walk: {
          order: 0,
          label: 'Walk',
          flow: {
            kind: 'stages',
            initial: 'start',
            stages: [
              { id: 'start', body: [{ kind: 'wait', ms: 1000 }], next: { kind: 'complete' } },
            ],
          },
        },
      },
    },
  }
  const first = { id: 'home', entities: [routine] }
  const old = [first, { id: 'away', entities: [] }]
  const source = await projectProgramDigest(program, old)
  const cursor = {
    behavior: 'walk',
    at: { kind: 'stage', stage: 'start' },
    resume: { digest: source, frames: [{ index: 1 }] },
  }
  const save = {
    world: { script: { behaviors: { entities: { home: { npc: { auto: { cursor } } } } } } },
    sceneRuntime: {
      home: { automatic: { npc: { cursor } }, entities: {}, actions: [], chaseClaims: [] },
    },
  }
  // The codec is exercised by the shell test. Here the input starts at its
  // normalized boundary and still goes through the real compiler and preflight.
  const scenes = [first, { id: 'away', entities: [routine] }]
  const current = {
    project: program,
    scenes,
    normalize: structuredClone,
    projectProgramDigest,
    verifyCheckpointSource,
    digest: await projectProgramDigest(program, scenes),
  }
  const plan = () => checkpointSource(save, current, dir)
  await assert.rejects(plan, { code: 'ENOENT' })
  await rememberScenes(dir, source, old)
  const snapshot = structuredClone(save)
  const proof = await plan()
  assert.deepEqual(proof.originals, [old[1]])
  assert.equal(proof.receipt.origin, source)
  assert.deepEqual(save, snapshot)
  const shared = { ...program, sharedScripts: { f: { id: 'f' } } }
  await assert.rejects(
    () => checkpointSource(save, { ...current, project: shared }, dir),
    /shared dependencies/u,
  )
  await assert.rejects(
    () =>
      checkpointSource(save, { ...current, scenes: [{ ...first, entities: [] }, scenes[1]] }, dir),
    /dependency changed: home/u,
  )
  // Entered, ongoing automatic owner. Only its editor captions change.
  const renamed = structuredClone(scenes)
  const npc = renamed[0].entities[0]
  npc.label = 'Road monk'
  npc.behaviors.trigger.ask.label = 'Ask the way'
  const intro = npc.behaviors.trigger.ask.flow.stages[0]
  intro.label = 'Introduction'
  const recheck = async () =>
    checkpointSource(
      save,
      { ...current, scenes: renamed, digest: await projectProgramDigest(program, renamed) },
      dir,
    )
  const names = await recheck()
  assert.equal(names.receipt.origin, source)
  assert.deepEqual(names.originals, old)
  assert.deepEqual(save, snapshot)
  intro.body[0].ms = 200
  await assert.rejects(recheck, /dependency changed: home/u)
  intro.body[0].ms = 100
  intro.id = 'renumbered'
  await assert.rejects(recheck, /dependency changed: home/u)
  intro.id = 'once'
  npc.behaviors.auto.walk.flow.stages[0].body[0].ms = 500
  await assert.rejects(recheck, /dependency changed: home/u)
  const later = { ...program, sharedScripts: { ...program.sharedScripts, wind: weather(950) } }
  const changed = { ...current, project: later, digest: await projectProgramDigest(later, scenes) }
  await assert.rejects(() => checkpointSource(save, changed, dir), /shared dependencies/u)
  await rememberLibrary(dir, program.sharedScripts)
  const detached = await checkpointSource(save, changed, dir)
  assert.deepEqual(detached.receipt.shared, ['wind'])
  assert.deepEqual(detached.evidence, { scenes: [old[1]], sharedScripts: program.sharedScripts })
  assert.equal(detached.receipt.origin, source)
  assert.deepEqual(save, snapshot)
  const check = (project, rooms, input = save, proof = detached.evidence) =>
    verifyCheckpointSource(project, rooms, input, proof)
  const reference = { kind: 'call', script: 'wind' }
  await assert.rejects(
    () => check(later, [{ ...first, body: [reference] }, scenes[1]]),
    /dependency changed: wind/u,
  )
  await assert.rejects(
    () => check({ ...later, items: { harp: { use: [reference] } } }, scenes),
    /dependency changed: wind/u,
  )
  const running = structuredClone(save)
  running.world.script.behaviors.entities.home.npc.auto.cursor.resume.frames.push({
    script: 'wind',
    index: 0,
  })
  await assert.rejects(() => check(later, scenes, running), /dependency changed: wind/u)
  const linked = {
    ...program.sharedScripts,
    rain: { ...program.sharedScripts.rain, body: [reference] },
  }
  await assert.rejects(
    () =>
      check({ ...later, sharedScripts: { ...linked, wind: weather(950) } }, scenes, save, {
        ...detached.evidence,
        sharedScripts: linked,
      }),
    /dependency changed: wind/u,
  )
  await assert.rejects(() => check(shared, scenes), /catalogue changed/u)
  await assert.rejects(
    () => check({ ...later, manifest: { id: 'other' } }, scenes),
    /source digest mismatch/u,
  )
  await assert.rejects(
    () =>
      check(later, scenes, save, {
        ...detached.evidence,
        sharedScripts: { ...program.sharedScripts, wind: weather(901) },
      }),
    /source digest mismatch/u,
  )
  const bad = structuredClone(save)
  bad.world.script.behaviors.entities.home.npc.auto.cursor.resume.frames[0].index = 9999
  await assert.rejects(() => checkpointSource(bad, current, dir), /指令越界/u)
  const path = resolve(dir, `${source}.json.gz`)
  const bytes = await readFile(path)
  await writeFile(path, bytes.subarray(0, 12))
  await assert.rejects(plan)
})

test('an unpinned passed report cannot authorize a historical producer and a pinned one still binds the actual save', async (t) => {
  const dir = await scratch(t)
  const checkpoint = await writeEvidenceArtifact(dir, 'save.json', { world: { money: 50 } })
  const r = {
    engine: 'reforge',
    fragment: '028',
    status: 'passed',
    checkpoint,
    dependencies: { definition: { declared: [] }, groups: { inputs: [] } },
  }
  const file = { path: resolve(dir, 'report.json'), value: r, sha256: sha256(JSON.stringify(r)) }
  await writeFile(file.path, JSON.stringify(r))
  assert.equal(await checkReleasedInput(file, new Map()), undefined)
  const pins = new Map([[file.sha256, { fragment: '028' }]])
  const result = await checkReleasedInput(file, pins)
  assert.equal(result.saved.value.world.money, 50)
  await writeFile(resolve(dir, 'save.json'), JSON.stringify({ world: { money: 51 } }))
  await assert.rejects(() => checkReleasedInput(file, pins), /evidence bytes differ/u)
})

test('unreviewed producer edits, additions and removals cannot inherit a verdict', () => {
  const original = { 'engine.ts': sha256('before') }
  assert.equal(verifyProducerChange(original, { ...original }), undefined)
  for (const next of [
    { 'engine.ts': sha256('after') },
    { ...original, 'plugin.ts': sha256('abc') },
    {},
  ])
    assert.throws(
      () => verifyProducerChange(original, next),
      /unreviewed checkpoint producer changes/u,
    )
})

test('a facing guard isolates only inert captions and removal of an inactive interaction in an unvisited scene', async () => {
  const { projectProgramDigest, verifyCheckpointSource } = await tsImport(
    './reforge-checkpoint-runtime.mts',
    import.meta.url,
  )
  const item = JSON.parse(await readFile('projects/pal/content/items.json', 'utf8')).find(
    (v) => v.id === '289',
  )
  const { id, entities } = JSON.parse(
    await readFile('projects/pal/content/scenes/s047.json', 'utf8'),
  )
  const [door, maiden] = ['e757', 'e761'].map((key) => entities.find((e) => e.id === key))
  const old = { id, entities: [door, maiden] }
  const current = { ...old, entities: [door, { ...maiden, label: 'Updated maid' }] }
  const check = async ({
    definition = item,
    scene = current,
    visited = false,
    prior = old,
  } = {}) => {
    const project = {
      manifest: { id: 'test' },
      items: { [definition.id]: definition },
      sharedScripts: {},
    }
    const digest = await projectProgramDigest(project, [prior])
    const cursor = { resume: { digest, frames: [{ index: 0 }] } }
    const sceneRuntime = visited ? { [id]: {} } : {}
    const proof = await verifyCheckpointSource(
      project,
      [scene],
      {
        world: { script: { behaviors: { entities: { home: { npc: { auto: { cursor } } } } } } },
        sceneRuntime,
      },
      [prior],
    )
    assert.deepEqual(cursor.resume, { digest, frames: [{ index: 0 }] })
    return proof
  }
  assert.ok((await check()).preflight)
  const unguarded = structuredClone(item)
  unguarded.use.effects[0].script.body.shift()
  const other = structuredClone(item)
  other.use.effects[0].script.body.at(-1).target.entity = maiden.id
  const obsolete = structuredClone(old)
  const [original] = obsolete.entities
  delete original.label
  const read = original.behaviors.trigger.default
  read.label = 'Old editor caption'
  delete read.flow.stages[0].label
  const opened = original.pages.find((p) => p.id === 'open')
  opened.trigger = 'default'
  opened.triggerActivation = { on: 'interact', range: 1 }
  assert.ok((await check({ prior: obsolete })).preflight)
  const caption = structuredClone(old)
  caption.entities[0].label = '房门'
  assert.ok((await check({ prior: caption })).preflight)
  const changedPage = structuredClone(caption)
  changedPage.entities[0].pages[0].label = 'different page'
  const wrongDialogue = structuredClone(obsolete)
  wrongDialogue.entities[0].behaviors.trigger.default.flow.stages[0].body[0].cue.rows[0].text =
    'dlg.3360'
  const brokenEntry = structuredClone(current)
  delete brokenEntry.entities[0].pages[0].trigger
  delete brokenEntry.entities[0].pages[0].triggerActivation
  const remote = structuredClone(obsolete)
  remote.entities[0].pages[1].triggerActivation.on = 'touch'
  const changedDoor = { ...current, entities: [{ ...door, collide: false }, maiden] }
  for (const options of [
    { prior: obsolete, visited: true },
    { prior: wrongDialogue },
    { prior: changedPage },
    { prior: caption, visited: true },
    { prior: remote },
    { scene: obsolete },
    { scene: brokenEntry },
    { scene: { ...current, entities: [maiden, door] } },
    { definition: unguarded },
    { definition: other },
    { scene: changedDoor },
    { visited: true },
  ])
    await assert.rejects(() => check(options), /dependency changed: s047/u)
})

test('scene-local placement requires the original target at its original index and no prior visit', async () => {
  const { projectProgramDigest, verifyCheckpointSource } = await tsImport(
    './reforge-checkpoint-runtime.mts',
    import.meta.url,
  )
  const item = JSON.parse(await readFile('projects/pal/content/items.json', 'utf8')).find(
    (i) => i.id === '285',
  )
  const { id, entities } = JSON.parse(
    await readFile('projects/pal/content/scenes/s048.json', 'utf8'),
  )
  const [trap, farmer] = ['e797', 'e795'].map((k) => entities.find((e) => e.id === k))
  const original = { id, entities: [trap, farmer] }
  const project = { manifest: { id: 'probe' }, items: { [item.id]: item }, sharedScripts: {} }
  const digest = await projectProgramDigest(project, [original])
  const check = (actors, visited = false) => {
    const cursor = { resume: { digest, frames: [{ index: 0 }] } }
    return verifyCheckpointSource(
      project,
      [{ id, entities: actors }],
      {
        world: { script: { behaviors: { entities: { home: { npc: { auto: { cursor } } } } } } },
        sceneRuntime: visited ? { [id]: {} } : {},
      },
      [original],
    )
  }
  const updated = { ...farmer, label: 'Updated farmer' }
  assert.ok((await check([trap, updated])).preflight)
  await assert.rejects(() => check([trap, updated], true), /dependency changed: s048/u)
  for (const set of [[updated, trap], [updated], [{ ...trap, label: 'Updated trap' }, updated]])
    await assert.rejects(() => check(set), /dependency changed: s048/u)
})
