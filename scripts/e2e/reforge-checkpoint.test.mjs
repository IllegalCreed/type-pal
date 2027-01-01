import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { tsImport } from 'tsx/esm/api'
import { sha256 } from './browser-journey.mjs'
import { writeEvidenceArtifact } from './evidence-artifact.mjs'
import {
  checkpointSource,
  rememberItems,
  rememberLibrary,
  rememberScenes,
} from './reforge-checkpoint.mjs'
import { checkReleasedInput, verifyProducerChange } from './suzhou-releases.mjs'

// Each tsImport installs a resolver. Reuse the same runtime for all of these proofs.
const { projectProgramDigest, verifyCheckpointSource, loadCurrentProjectFrom, loadAllScenes } =
  await tsImport('./reforge-checkpoint-runtime.mts', import.meta.url)

async function scratch(t) {
  const dir = await mkdtemp(resolve(tmpdir(), 'reforge-source-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  return dir
}

test('sparse scene proof reconstructs the old program and refuses a changed shared input, altered owner or missing archive', async (t) => {
  const dir = await scratch(t)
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

test('guarded item pairs isolate each unvisited addressee, including multi-stage deliveries', async () => {
  const items = JSON.parse(await readFile('projects/pal/content/items.json', 'utf8'))
  for (const [id, room, actors] of [
    ['288', 's100', ['e1817', 'e1814']],
    ['287', 's118', ['e2165', 'e2167']],
    ['271', 's137', ['e2332']],
    ['271', 's097', ['e1782']],
  ]) {
    const item = items.find((v) => v.id === id)
    const prior = JSON.parse(await readFile(`projects/pal/content/scenes/${room}.json`, 'utf8'))
    const check = async (mutate) => {
      const scene = structuredClone(prior)
      const targets = actors.map((key) => scene.entities.find((e) => e.id === key))
      for (const actor of targets) actor.label = `Recipient ${actor.id}`
      const project = {
        manifest: { id: 'test' },
        items: { [id]: structuredClone(item) },
        sharedScripts: {},
      }
      const cursor = { resume: { frames: [{ index: 0 }] } }
      const save = {
        world: { script: { behaviors: { entities: { home: { npc: { auto: { cursor } } } } } } },
        sceneRuntime: {},
      }
      const body = project.items[id].use.effects[0].script.body
      mutate?.({ body, targets, project, save })
      cursor.resume.digest = await projectProgramDigest(project, [prior])
      return verifyCheckpointSource(project, [scene], save, [prior])
    }
    assert.ok((await check()).preflight)
    const reject = (mutate) =>
      assert.rejects(check(mutate), { message: `checkpoint dependency changed: ${room}` })
    await reject(({ save }) => {
      save.sceneRuntime[room] = {}
    })
    for (const key of actors) {
      await reject(({ targets }) => {
        const actor = targets.find((e) => e.id === key)
        actor.pos.col++
      })
    }
    if (room === 's137') {
      await reject(({ body, targets }) => {
        const action = targets[0].behaviors.trigger[body[0].then[1].selection.value]
        action.flow.stages[0].body.find((cmd) => cmd.kind === 'wait').ms += 100
      })
    }
    if (id !== '288') continue
    await reject(({ save }) => {
      save.world.script.entityState = { [room]: { e1814: 2 } }
    })
    await reject(({ project }) => {
      project.sharedScripts.remote = {
        self: 'none',
        body: [{ kind: 'runEntityTrigger', target: { scene: room, entity: 'e1814' } }],
      }
    })
    await reject(({ body }) => {
      body[0].then.pop()
    })
    await reject(({ body }) => {
      body[0].then[2].count = 2
    })
    await reject(({ body }) => {
      body[0].then[3].target.entity = 'e1817'
    })
    await reject(({ body }) => {
      body[0].then[0].then.unshift({ kind: 'giveMoney', delta: 100 })
    })
    await reject(({ body }) => {
      const first = body[0].cond.cond.target
      body[0].then[0].cond.cond.target = structuredClone(first)
      body[0].then[1] = structuredClone(body[1])
      body[0].then[3] = structuredClone(body[2])
    })
    await reject(({ body, targets }) => {
      const action = targets[0].behaviors.trigger[body[1].selection.value]
      action.flow.stages[1].body.find((cmd) => cmd.kind === 'dialog').cue.rows[0].text = 'dlg.3360'
    })
  }
})

test('guarded recipients restore only self-facing greetings, the request and the paired reward notices', async () => {
  const read = (path) =>
    readFile(resolve('projects/pal', path)).catch((error) => {
      if (error.code === 'ENOENT') throw new DOMException(path, 'NotFoundError')
      throw error
    })
  const pal = await loadCurrentProjectFrom({
    readText: async (path) => (await read(path)).toString(),
    readJson: async (path) => JSON.parse(await read(path)),
    readBytes: async (path) => Uint8Array.from(await read(path)).buffer,
    urlFor: async (path) => pathToFileURL(resolve('projects/pal', path)).href,
  })
  const [gate, house, home] = await loadAllScenes({ ...pal, sceneIds: ['s100', 's118', 's137'] })
  // Use runtime commands, not the authoring representation with nested speaker identities.
  async function check(scene, id, key, restore) {
    const item = pal.items[id]
    const body = item.use.effects[0].script.body
    const select = body[1].target.entity === key ? body[1] : body[0].then[1]
    const project = { manifest: { id: 'test' }, items: { [id]: item }, sharedScripts: {} }
    function parts(room) {
      const actor = room.entities.find((e) => e.id === key)
      const primary = actor.behaviors.trigger.default.flow.stages
      const chosen = actor.behaviors.trigger[select.selection.value].flow.stages
      return {
        actor,
        ask: primary[0].body,
        repeat: primary[1]?.body,
        give: chosen[0].body,
        after: chosen[1].body,
      }
    }
    const prior = structuredClone(scene)
    restore(parts(prior))
    const digest = await projectProgramDigest(project, [prior])
    const cursor = { resume: { digest, frames: [{ index: 0 }] } }
    const save = {
      world: { script: { behaviors: { entities: { home: { npc: { auto: { cursor } } } } } } },
      sceneRuntime: {},
    }
    const verify = (room) => verifyCheckpointSource(project, [room], save, [prior])
    const snapshot = structuredClone(scene)
    assert.ok((await verify(scene)).preflight)
    assert.deepEqual(scene, snapshot)
    return async (change) => {
      const room = structuredClone(scene)
      change(parts(room))
      await assert.rejects(verify(room), { message: `checkpoint dependency changed: ${scene.id}` })
    }
  }
  function originalGreeting(body) {
    body.shift()
    for (const command of body) if (command.kind === 'dialog') delete command.cue.slot
  }
  const rejectMaid = await check(house, '287', 'e2165', ({ ask, give }) => {
    originalGreeting(ask)
    delete give[4].cue.autoAdvance
  })
  await rejectMaid(({ give }) => {
    give[4].cue.autoAdvance = 10
  })
  await rejectMaid(({ ask }) => {
    ask[0].target.entity = 'e2167'
  })
  await rejectMaid(({ ask }) => {
    ask.shift()
  })
  const rejectGuard = await check(gate, '288', 'e1817', ({ ask, repeat, after }) => {
    originalGreeting(repeat)
    originalGreeting(after)
    delete ask[1].cue.autoAdvance
    delete ask[1].cue.slot
    delete ask[2].onNo[1].cue.slot
    delete ask[4].cue.slot
    delete ask[8].cue.autoAdvance
    ask.splice(6, 1)
    ask.shift()
  })
  await rejectGuard(({ ask }) => {
    ask[2].onNo[1].cue.rows[0].text = ask[1].cue.rows[0].text
  })
  await rejectGuard(({ ask }) => {
    ask[6].ms = 200
  })
  await rejectGuard(({ ask }) => {
    ask[8].cue.autoAdvance = 1300
  })
  await rejectGuard(({ after }) => {
    after[0].target.scene = 's118'
  })
  await rejectGuard(({ repeat }) => {
    repeat[1].cue.slot = 'bottom'
  })
  const rejectParcel = await check(home, '271', 'e2332', ({ ask, give, after }) => {
    originalGreeting(ask)
    originalGreeting(after)
    give[10].ms = 80
    delete give[43].cue.autoAdvance
    delete give[36].cue.autoAdvance
    for (const i of [42, 35, 15, 9, 0]) give.splice(i, 1)
  })
  await rejectParcel(({ give }) => {
    give[10].ms = 300
  })
  await rejectParcel(({ give }) => {
    give[35].ms = 200
  })
  await rejectParcel(({ give }) => {
    give[43].cue.autoAdvance = 1200
  })
  await rejectParcel(({ give }) => {
    give.splice(14, 0, ...give.splice(15, 1))
  })
  await rejectParcel(({ give }) => {
    give[37].itemId = '271'
  })
  await rejectParcel(({ give }) => {
    give.shift()
  })
  await rejectParcel(({ actor }) => {
    actor.pages[0].trigger = Object.keys(actor.behaviors.trigger).find((key) => key !== 'default')
  })
})

test('a reusable script menu can resume a detached checkpoint only with both historical catalogues', async (t) => {
  const directory = await scratch(t)
  const title = 'book'
  const use = {
    target: 'scene',
    consuming: false,
    effects: [
      {
        kind: 'itemPrivateScript',
        script: { id: 'read', label: 'Read', body: [{ kind: 'clearDialog' }] },
      },
    ],
  }
  const book = { id: title, name: 'Book', use }
  const weather = (ms) => ({ name: 'Wind', self: 'none', body: [{ kind: 'wait', ms }] })
  const project = {
    manifest: { id: 'test' },
    items: { [title]: { ...book, use: { ...use, menuAfterUse: 'close' } } },
    sharedScripts: { wind: weather(300) },
  }
  const old = { ...project, items: { [title]: book }, sharedScripts: { wind: weather(200) } }
  const stage = { id: 'idle', body: [{ kind: 'wait', ms: 1000 }], next: { kind: 'complete' } }
  const idle = {
    order: 0,
    label: 'Rest',
    flow: { kind: 'stages', initial: 'idle', stages: [stage] },
  }
  const actor = {
    id: 'npc',
    pages: [{ id: 'present', label: 'Present', auto: 'rest' }],
    initialPage: 'present',
    behaviors: { trigger: {}, auto: { rest: idle } },
  }
  const scenes = [{ id: 'yard', entities: [actor] }]
  const digest = await projectProgramDigest(old, scenes)
  const cursor = {
    behavior: 'rest',
    at: { kind: 'stage', stage: 'idle' },
    resume: { digest, frames: [{ index: 1 }] },
  }
  const input = {
    position: { sceneId: 'yard' },
    world: {
      inventory: [],
      script: { behaviors: { entities: { yard: { npc: { auto: { cursor } } } } } },
    },
    sceneRuntime: {
      yard: { entities: {}, actions: [], automatic: { npc: { cursor } }, chaseClaims: [] },
    },
  }
  const current = {
    project,
    scenes,
    normalize: structuredClone,
    digest: await projectProgramDigest(project, scenes),
    verifyCheckpointSource,
    projectProgramDigest,
  }
  const check = () => checkpointSource(input, current, directory)
  await rememberScenes(directory, digest, scenes)
  await rememberLibrary(directory, old.sharedScripts)
  await assert.rejects(check, /shared dependencies/u)
  await rememberItems(directory, old.items)
  const proof = await check()
  assert.deepEqual(
    [proof.receipt.items, proof.receipt.shared, proof.receipt.origin],
    [[title], ['wind'], digest],
  )
  assert.equal(cursor.resume.digest, digest)
  const bag = structuredClone(input)
  bag.world.inventory.push({ itemId: title, count: 1 })
  await assert.rejects(() => checkpointSource(bag, current, directory), /item dependency changed/u)
  const referenced = structuredClone(scenes)
  referenced[0].entities[0].behaviors.auto.rest.flow.stages[0].body.push({
    kind: 'giveItem',
    itemId: title,
    count: 1,
  })
  await assert.rejects(
    () => verifyCheckpointSource(project, referenced, input, proof.evidence),
    /item dependency changed/u,
  )
  const tampered = structuredClone(proof.evidence)
  tampered.items[title].use.effects[0].script.body = [{ kind: 'wait', ms: 200 }]
  await assert.rejects(
    () => verifyCheckpointSource(project, scenes, input, tampered),
    /beyond its menu/u,
  )
})

test('a room-gated item can select an unchanged future exit but cannot bless a moved or rewritten exit', async () => {
  const load = async (path) =>
    JSON.parse(await readFile(`projects/pal/content/${path}.json`, 'utf8'))
  const item = (await load('items')).find((i) => i.id === '263')
  const scene = await load('scenes/s186')
  const [exit, plant] = ['e3133', 'e3135'].map((id) => scene.entities.find((e) => e.id === id))
  const before = { id: scene.id, entities: [exit, plant] }
  const fog = { id: 's178', entities: [] }
  const check = async (actors, guard = item, seen = {}) => {
    const program = { manifest: { id: 'probe' }, items: { [guard.id]: guard }, sharedScripts: {} }
    const originals = [before, fog]
    const digest = await projectProgramDigest(program, originals)
    const cursor = { resume: { digest, frames: [{ index: 0 }] } }
    return verifyCheckpointSource(
      program,
      [
        { ...before, entities: actors },
        { ...fog, label: 'Fog' },
      ],
      {
        world: { script: { behaviors: { entities: { home: { walker: { auto: { cursor } } } } } } },
        sceneRuntime: seen,
      },
      originals,
    )
  }
  const other = structuredClone(plant)
  delete other.behaviors.trigger.default.flow.stages[0].body.find((c) => c.kind === 'dialog').cue
    .autoAdvance
  const next = [exit, other]
  assert.ok((await check(next)).preflight)
  for (const scene of ['s178', 's186'])
    await assert.rejects(() => check(next, item, { [scene]: {} }), /dependency changed/u)
  const changed = structuredClone(exit)
  const alt = structuredClone(item)
  const path = alt.use.effects[0].script.body[0].then[0].then
  changed.behaviors.trigger[path[1].selection.value].flow.stages[0].body.push({
    kind: 'wait',
    ms: 100,
  })
  for (const actors of [
    [other, exit],
    [{ ...exit, pos: { ...exit.pos, row: exit.pos.row + 1 } }, other],
    [changed, other],
  ]) {
    await assert.rejects(() => check(actors), /dependency changed: s186/u)
  }
  path.pop()
  await assert.rejects(() => check(next, alt), /dependency changed/u)
})
