import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'
import { errandCausalObserverScript } from './errand-observer.mjs'
import { instrumentErrandTrace } from './errand-trace-plugin.mjs'
import { fairyIslandMazeObserverScript } from './fairy-island-maze-reforge-trace.mjs'
import { decodeLongEvidence, encodeLongEvidence } from './long-evidence.mjs'

function projectionHost(script = errandCausalObserverScript()) {
  const host = vm.createContext({
    structuredClone,
    TextEncoder,
    performance,
    addEventListener() {},
  })
  vm.runInContext(script, host)
  return host
}

test('repeated world projections retain detached cursors, transient changes and the current roster', () => {
  const host = projectionHost()
  const cursor = { ip: 12 }
  const actor = { position: [1, 2, 0], behavior: { auto: { cursor } } }
  const state = { scene: 's005', tick: 1, actors: { e116: actor }, control: true }
  host.__errandPoint('commit:scene-ready', state)
  host.__errandPoint('observe:causal', state)
  const cut = host.__readErrandArchiveCut()
  cursor.ip++
  host.__errandPoint('commit:refreshRuntimeProjection', state)
  cursor.ip--
  host.__errandPoint('commit:refreshRuntimeProjection', state)
  delete state.actors.e116
  host.__errandPoint('observe:causal', state)
  const trace = host.__readErrandEvidence()
  assert.deepEqual(trace.errors, [])
  assert.equal(cut.final.actors.e116.behavior.auto.cursor.ip, 12)
  assert.deepEqual(trace.final.actors, {})
  assert.deepEqual(
    trace.events
      .filter((row) => row.id === 'e116')
      .map((row) => [row.before?.behavior.auto.cursor.ip, row.state.behavior.auto.cursor.ip]),
    [
      [undefined, 12],
      [12, 13],
      [13, 12],
    ],
  )
})

test('NPC animation across an archive cut retains every predecessor in live views and on disk', () => {
  const host = projectionHost()
  const actor = { position: [1, 2, 0], frame: 0, behavior: { cursor: 1 } }
  const state = { scene: 's005', actors: { e116: actor, e117: structuredClone(actor) } }
  const commit = () => host.__errandPoint('commit:refreshRuntimeProjection', state)
  commit()
  const cut = host.__readErrandArchiveCut()
  for (const frame of [1, 2, 0]) {
    actor.frame = frame
    actor.behavior.cursor++
    commit()
  }
  const wire = JSON.parse(JSON.stringify(host.__readErrandArchiveCut()))
  const decoded = decodeLongEvidence(structuredClone(wire))
  const animations = (rows) =>
    rows
      .filter((row) => row.id === 'e116' && row.before)
      .map(({ before, state }) => [
        before.frame,
        state.frame,
        before.behavior.cursor,
        state.behavior.cursor,
      ])
  for (const rows of [
    decoded.events,
    host.__readErrandNpcTrace(['e116']).events,
    host.__readErrandWorldTail(cut.order).events,
  ])
    assert.deepEqual(animations(rows), [
      [0, 1, 1, 2],
      [1, 2, 2, 3],
      [2, 0, 3, 4],
    ])
  assert.deepEqual(encodeLongEvidence(decoded), wire)
  const commits = wire.events.filter((event) => event.id === 'e116')
  const last = commits.at(-1)
  assert.equal(last.beforeSeq, commits.at(-2).seq)
  assert(!Object.hasOwn(last, 'before'))
  for (const beforeSeq of [
    commits[0].seq,
    wire.events.find((event) => event.id === 'e117').seq,
    last.seq,
  ]) {
    const corrupt = structuredClone(wire)
    corrupt.events[last.seq].beforeSeq = beforeSeq
    assert.throws(() => decodeLongEvidence(corrupt), /actor predecessor/)
  }
})

test('the maze keeps a raft’s current pose even between sparse movement commits', () => {
  const host = projectionHost(fairyIslandMazeObserverScript())
  const raft = { position: [61, 42, 0], frame: 0, facing: 'up', visible: true }
  const state = { scene: 's017', tick: 1, actors: { e243: raft }, control: true }
  host.__errandPoint('commit:scene-ready', state)
  raft.frame = 1
  host.__errandPoint('observe:causal', state)
  raft.frame = 2
  const trace = host.__readErrandEvidence()
  assert.deepEqual(trace.errors, [])
  assert.deepEqual(
    trace.events.filter((row) => row.id === 'e243').map((row) => row.state.frame),
    [0],
  )
  assert.equal(trace.final.actors.e243.frame, 1)
})

test('actual projection completion retains a repeated party pose after its redundant setter', () => {
  const file = 'packages/reforge/src/main.ts'
  const raw = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')
  const code = instrumentErrandTrace(raw, file).code
  const ast = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true)
  const projections = []
  const visit = (node) => {
    if (ts.isVariableDeclaration(node) && node.name.getText(ast) === 'refreshRuntimeProjection')
      projections.push(node)
    ts.forEachChild(node, visit)
  }
  visit(ast)
  assert.equal(projections.length, 1)
  const source = ts.transpile(`const ${projections[0].getText(ast)};`, {
    target: ts.ScriptTarget.ES2022,
  })
  const run = (projectionSource) => {
    const context = projectionHost()
    const state = {
      scene: 's005',
      tick: 1,
      control: false,
      money: 0,
      persistent: {},
      hooks: {},
      actors: {
        party: { position: [124, 48, 0], facing: 'down', walking: false, sprite: 'li-xiaoyao' },
        e116: { position: [126, 51.75, 0], facing: 'up', sprite: 'sprite.pal.124' },
      },
    }
    context.__errandPoint('commit:scene-ready', state)
    const projection = new Function(
      'syncRuntimeScriptScratch',
      'activeScene',
      'isLifecycleRuntimeCommand',
      '__openingPoint',
      `${projectionSource}\nreturn refreshRuntimeProjection;`,
    )(
      () => {},
      { scene: { id: 's005' } },
      () => false,
      (source) => context.__errandPoint(source, state),
    )
    const { signal } = new AbortController()
    projection({ kind: 'setPartyFacing', facing: 'down', member: 1 }, undefined, signal)
    const afterMember = context.__readErrandEvidence().events.at(-1).order
    projection({ kind: 'setPartyFacing', facing: 'down' }, undefined, signal)
    const trace = context.__readErrandEvidence()
    assert.deepEqual(trace.errors, [])
    const party = trace.events.filter((event) => event.kind === 'actor' && event.id === 'party')
    assert.equal(party.length, 3, 'a redundant real setter still requires a fresh observation')
    assert(party.at(-1).order > afterMember)
    assert.equal(party.at(-1).source, 'commit:refreshRuntimeProjection')
    assert.deepEqual(party.at(-1).state, party.at(-2).state)
    assert.equal(
      trace.events.filter((event) => event.kind === 'actor' && event.id === 'e116').length,
      1,
      'unchanged NPC commits remain sparse',
    )
  }
  run(source)
  // Removing the real completion hook recreates the missing post-setter receipt.
  assert.throws(
    run.bind(null, source.replace('__openingPoint("commit:refreshRuntimeProjection");', '')),
    /fresh observation/,
  )
})
