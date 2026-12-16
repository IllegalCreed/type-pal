import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'
import { sha256 } from './browser-journey.mjs'
import {
  assertMealDialogue,
  assertMealPhase,
  mealArguments,
  mealAuthorTextIds,
  mealInventoryCount,
  mealPhaseWindow,
  mealTraceArtifact,
  readMealContract,
} from './meal-contract.mjs'

test('004 artifact receipt hashes the exact serialized bytes and is detached', () => {
  const trace = { events: [{ id: 'party', order: 0 }], pages: [] }
  const result = mealTraceArtifact(trace)
  assert.equal(result.bytes, `${JSON.stringify(trace)}\n`)
  assert.equal(result.byteLength, Buffer.byteLength(result.bytes))
  assert.equal(result.sha256, sha256(result.bytes))
  assert.notEqual(result.sha256, sha256(JSON.stringify(trace)))
  trace.events[0].order = 1
  assert.equal(JSON.parse(result.bytes).events[0].order, 0)
})

test('004 inventory counts wine in the two engine formats and rejects map-shaped inventory', () => {
  const file = 'packages/content/src/character.ts'
  const source = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)
  const world = ast.statements.find(
    (node) => ts.isInterfaceDeclaration(node) && node.name.text === 'WorldState',
  )
  const inventory = world.members.find((node) => node.name?.getText(ast) === 'inventory')
  assert(ts.isArrayTypeNode(inventory.type), 'current WorldState inventory is not an array')
  const entry = inventory.type.elementType
  assert(ts.isTypeLiteralNode(entry))
  assert.equal(
    entry.members.find((node) => node.name.getText(ast) === 'itemId').type.kind,
    ts.SyntaxKind.StringKeyword,
  )
  assert.equal(
    entry.members.find((node) => node.name.getText(ast) === 'count').type.kind,
    ts.SyntaxKind.NumberKeyword,
  )
  const manifest = JSON.parse(
    readFileSync(new URL('../../projects/pal/manifest.json', import.meta.url), 'utf8'),
  )
  const clean = manifest.entryPoints.find((entry) => entry.id === 'new-game').startWorld.inventory
  assert(Array.isArray(clean))
  assert.equal(mealInventoryCount(clean, 'reforge'), 0)
  assert.equal(mealInventoryCount([{ itemId: '272', count: 1 }], 'reforge'), 1)
  assert.equal(mealInventoryCount([{ itemId: 272, count: 1 }], 'game'), 1)
  for (const engine of ['game', 'reforge'])
    for (const invalid of [{}, { 272: 1 }, null, undefined])
      assert.throws(() => mealInventoryCount(invalid, engine), /array/)
})

test('004 CLI rejects missing donor, arbitrary scene/position and conflicting mode', () => {
  assert.throws(() => mealArguments([]), /required/)
  for (const [args, reason] of [
    [['--from', 'a', '--scene', 's003'], /unknown argument --scene/],
    [['--from', 'a', '--pos', '1,2'], /unknown argument --pos/],
    [['--from', 'a', '--headless', '--headed'], /choose one browser mode/],
    [['--from', 'a', '--from', 'b'], /duplicate --from/],
  ])
    assert.throws(() => mealArguments(args), reason)
  assert.throws(
    () =>
      mealArguments(
        ['--game-report', 'a', '--reforge-report', 'b', '--expect-stationary-no-gift'],
        true,
      ),
    /unknown argument --expect-stationary-no-gift/,
  )
})

test('004 ordered original/current rendered dialogue rejects missing, replayed and misattributed lines', async () => {
  const c = await readMealContract(),
    pages = c.rows.map((r, i) => ({
      engine: 'game',
      order: i,
      page: { instance: i, lines: [r.text], title: r.speaker },
    })),
    t = { pages }
  assert.equal(assertMealDialogue(t, 'game', c).size, 40)
  for (const [reason, corrupt] of [
    [/missing\/reordered 004 cue/, (t) => t.pages.splice(2, 1)],
    [
      /replayed 004 cue/,
      (t) => t.pages.push({ ...t.pages[0], page: { ...t.pages[0].page, instance: 100 } }),
    ],
    [
      /wrong speaker/,
      (t) => {
        t.pages[0].page.title = 'not-aunt'
      },
    ],
  ]) {
    const wrong = structuredClone(t)
    corrupt(wrong)
    assert.throws(() => assertMealDialogue(wrong, 'game', c), reason)
  }
})

test('004 author source keeps the complete unique gift body on e62, never on the wine private script', async () => {
  const actual = await readMealContract()
  assert.equal(mealAuthorTextIds(actual.scenes, actual.item).size, 40)
  const mutant = () => {
    const scenes = structuredClone(actual.scenes),
      item = structuredClone(actual.item)
    const taoist = scenes.s003.entities.find((e) => e.id === 'e62')
    const gift = taoist.behaviors.trigger['c8-321c0a7d7de1'].flow
    const privateBody = item.use.effects.find((e) => e.kind === 'itemPrivateScript').script.body
    return { scenes, item, taoist, gift, privateBody }
  }
  const copied = mutant()
  copied.privateBody.push(...structuredClone(copied.gift.stages[0].body))
  assert.throws(() => mealAuthorTextIds(copied.scenes, copied.item), /private|NPC/)
  const moved = mutant()
  moved.privateBody.push(...structuredClone(moved.gift.stages[0].body))
  delete moved.taoist.behaviors.trigger['c8-321c0a7d7de1']
  assert.throws(() => mealAuthorTextIds(moved.scenes, moved.item), /private|NPC/)
  const missing = mutant()
  delete missing.taoist.behaviors.trigger['c8-321c0a7d7de1']
  assert.throws(() => mealAuthorTextIds(missing.scenes, missing.item), /NPC/)
  const lost = mutant()
  lost.privateBody.push({ kind: 'loseItem', itemId: '272' })
  assert.throws(() => mealAuthorTextIds(lost.scenes, lost.item), /private/)
  const extraDialog = mutant()
  extraDialog.privateBody.push({ kind: 'dialog', cue: { rows: [{ text: 'dlg.141' }] } })
  assert.throws(() => mealAuthorTextIds(extraDialog.scenes, extraDialog.item), /private/)
  const unrelatedDialog = mutant()
  unrelatedDialog.privateBody.push({ kind: 'dialog', cue: { rows: [{ text: 'dlg.99999' }] } })
  assert.throws(() => mealAuthorTextIds(unrelatedDialog.scenes, unrelatedDialog.item), /private/)
})

test('004 freezes its actual compiler, validation guard, runtime runner and activity-lineage sources', async () => {
  const contract = await readMealContract()
  for (const file of [
    'packages/reforge/src/script-compiler-core.ts',
    'packages/reforge/src/runtime-script-compiler.ts',
    'packages/reforge/src/runtime-script-runner.ts',
    'packages/reforge/src/script-activity-lineage.ts',
    'packages/reforge/src/script-host-adapter.ts',
    'packages/reforge/src/active-scene.ts',
    'packages/content/src/command-validation-options.ts',
    'packages/content/src/runtime-script.ts',
    'packages/content/src/author-script.ts',
  ])
    assert.equal(
      contract.hashes[file],
      sha256(readFileSync(new URL(`../../${file}`, import.meta.url))),
    )
})

test('004 serving grants wine from a Reforge inventory array and rejects map-shaped inventory', () => {
  const serve = {
    events: [
      { kind: 'actor', id: 'e15', order: 1, before: { visible: true }, state: { visible: false } },
      {
        kind: 'actor',
        id: 'e26',
        order: 4,
        source: 'commit:meta.entity.pos',
        before: { position: [1, 1] },
        state: { position: [2, 1] },
      },
      {
        kind: 'progress',
        order: 7,
        before: { inventory: [] },
        state: { inventory: [{ itemId: '272', count: 1 }] },
      },
    ],
    frames: [],
  }
  const shown = new Map([
    ['dlg.95', 2],
    ['dlg.96', 3],
    ['dlg.98', 5],
    ['dlg.112', 6],
  ])
  assertMealPhase(serve, 'reforge', shown, 'serve', -1)
  const bad = structuredClone(serve)
  bad.events[2].state.inventory = { 272: 1 }
  assert.throws(() => assertMealPhase(bad, 'reforge', shown, 'serve', -1), /array/)
})

test('meal phase windows preserve Game entry-triggered serving and isolate later inventory changes', () => {
  const raw = {
    phases: [
      { phase: 'pickup', edge: 'start', order: 0 },
      { phase: 'pickup', edge: 'end', order: 5, startOrder: 0 },
      { phase: 'guest-room', edge: 'start', order: 6 },
      { phase: 'serve', edge: 'start', order: 9 },
      { phase: 'serve', edge: 'end', order: 13, startOrder: 6 },
    ],
    events: [
      { kind: 'actor', id: 'e20', order: 2, before: { visible: true }, state: { visible: false } },
      { kind: 'progress', order: 4, state: { inventory: [] } },
      { kind: 'actor', id: 'e15', order: 7, before: { visible: true }, state: { visible: false } },
      { kind: 'progress', order: 12, state: { inventory: [{ itemId: '272', count: 1 }] } },
    ],
    pages: [{ order: 1 }, { order: 8 }, { order: 11 }],
    frames: [{ order: 3, frame: { sprite: 'sprite-208' } }],
  }
  const pickup = mealPhaseWindow(raw, 'reforge', 'pickup')
  assertMealPhase(pickup.trace, 'reforge', new Map([['dlg.142', 1]]), 'pickup', pickup.startOrder)
  assert.throws(
    () => assertMealPhase(raw, 'reforge', new Map([['dlg.142', 1]]), 'pickup', 0),
    /prematurely gave wine/,
  )
  assert.deepEqual(
    mealPhaseWindow(raw, 'game', 'serve').trace.events.map((e) => e.order),
    [7, 12],
  )
  assert.throws(() => mealPhaseWindow(raw, 'reforge', 'serve'), /wrong starting boundary/)
  const missing = structuredClone(raw)
  missing.phases.splice(1, 1)
  assert.throws(() => mealPhaseWindow(missing, 'reforge', 'pickup'), /close boundary/)
  const wrong = structuredClone(raw)
  wrong.phases[1].startOrder = 9
  assert.throws(() => mealPhaseWindow(wrong, 'reforge', 'pickup'), /wrong starting boundary/)
})

test('004 gift dependencies reject early disappearance or double consumption even with final zero inventory', () => {
  const shown = new Map([
    ['dlg.202', 2],
    ['dlg.203', 4],
    ['dlg.205', 5],
    ['dlg.207', 8],
  ])
  const trace = {
    events: [
      { kind: 'actor', id: 'e62', order: 3, before: { visible: true }, state: { visible: false } },
      {
        kind: 'progress',
        order: 6,
        before: { inventory: [{ itemId: '272', count: 1 }] },
        state: { inventory: [] },
      },
    ],
    frames: [],
  }
  assertMealPhase(trace, 'reforge', shown, 'wine-gift', -1)
  const wrong = structuredClone(trace)
  wrong.events[0].order = 1
  assert.throws(() => assertMealPhase(wrong, 'reforge', shown, 'wine-gift', -1), /disappeared/)
  const doubled = structuredClone(trace)
  doubled.events.push({ ...doubled.events[1], order: 7 })
  assert.throws(() => assertMealPhase(doubled, 'reforge', shown, 'wine-gift', -1), /exactly once/)
})

test('004 first-stage serving evidence begins before room entry so an early first cue cannot be filtered away', async () => {
  const actual = await readMealContract(),
    contract = { ...actual, rows: actual.rows.slice(2, 15) }
  const beforeRoom = 10,
    afterRoomReady = 12
  const pages = contract.rows.map((row, index) => ({
    engine: 'game',
    order: index === 0 ? 11 : 13 + index,
    page: { instance: index, lines: [row.text], title: row.speaker },
  }))
  assert.equal(
    assertMealDialogue({ pages: pages.filter((page) => page.order > beforeRoom) }, 'game', contract)
      .size,
    13,
  )
  assert.throws(
    () =>
      assertMealDialogue(
        { pages: pages.filter((page) => page.order > afterRoomReady) },
        'game',
        contract,
      ),
    /missing\/reordered/,
  )
})
