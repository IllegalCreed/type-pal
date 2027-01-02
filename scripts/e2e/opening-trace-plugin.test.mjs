import assert from 'node:assert/strict'
import test from 'node:test'
import ts from 'typescript'
import {
  instrumentOpeningTrace,
  openingTracePlugin,
  TRACE_TARGETS,
} from './opening-trace-plugin.mjs'
import { actualFunction, gameFile, source } from './trace-source-fixture.mjs'

test('all real source modules match exact trace anchors, source drift fails closed', () => {
  for (const file of TRACE_TARGETS) {
    const code = source(file)
    const result = instrumentOpeningTrace(code, file)
    assert.notEqual(result.code, code, file)
    assert(Object.keys(result.anchors).length > 0, file)
    assert.equal(
      ts.createSourceFile(file, result.code, ts.ScriptTarget.Latest).parseDiagnostics.length,
      0,
      file,
    )
  }
  assert.throws(
    () =>
      instrumentOpeningTrace(
        source(gameFile).replace('function npcWalkTo(', 'function renamedWalk('),
        gameFile,
      ),
    /NPC write census changed/,
  )
  assert.throws(() => instrumentOpeningTrace('', 'unknown.ts'), /unexpected trace source/)
  assert.equal(openingTracePlugin().transform('', '/other/main.ts'), null)
})

test('a dialogue clear guard must still own the close call after tracing', () => {
  const file = 'packages/reforge/src/main.ts'
  const body = source(file)
  // An equivalent unbraced if would guard only the inserted hook, leaving close unconditional.
  const condition = 'if (scripted && !dialogBox.active && dialogBox.visible && !releasePage)'
  const unbraced = body.replace(
    `${condition} {\n          dialogBox.close()\n        }`,
    `${condition} dialogBox.close()`,
  )
  assert.notEqual(unbraced, body)
  assert.throws(() => instrumentOpeningTrace(unbraced, file), /dialogue clear requires a block/)
})

// Keep the reviewed sites intact. An additional writer must not slip past the census.
for (const [file, site, extra] of [
  [gameFile, 'npc.x = tx', 'npc.x++'],
  ['packages/reforge/src/main.ts', 'player.pos = plan.spawn.pos', 'player.pos ??= plan.spawn.pos'],
  [
    'packages/reforge/src/main.ts',
    'player.pos = plan.spawn.pos',
    "void (player['pos'] = plan.spawn.pos)",
  ],
]) {
  test(`opening trace refuses a new position write: ${extra}`, () => {
    const raw = source(file)
    assert.equal(raw.split(site).length, 2)
    assert.throws(
      () => instrumentOpeningTrace(raw.replace(site, `${site}; ${extra}`), file),
      /unreviewed position writer/,
    )
  })
}

test('Game automatic observation stays inside the actual scheduler branch', () => {
  const file = 'packages/game/src/core/mode.ts'
  const raw = source(file)
  const ast = ts.createSourceFile(file, raw, ts.ScriptTarget.Latest, true)
  const caller = ast.statements.find(
    (node) => ts.isFunctionDeclaration(node) && node.name?.text === 'tickByMode',
  )
  const branch = caller?.body?.statements.find(
    (node) => ts.isIfStatement(node) && node.expression.getText(ast) === 'shouldRunAutoScripts',
  )
  assert(branch && ts.isBlock(branch.thenStatement))
  const statements = branch.thenStatement.statements.map((node) => node.getText(ast))
  const update = statements.indexOf('tickAutoScripts(gs)')
  assert(update >= 0)
  assert.equal(statements[update + 1], 'tickChaseTimer(gs)')
  const naked = raw.replace(branch.thenStatement.getText(ast), 'tickAutoScripts(gs)')
  assert.throws(
    () => instrumentOpeningTrace(naked, file),
    /automatic caller must stay in its block/,
  )
  const unrelated = `${raw.replace('tickAutoScripts(gs)', '')}\nfunction unrelated(gs) {tickAutoScripts(gs)}`
  assert.throws(() => instrumentOpeningTrace(unrelated, file), /Game automatic caller changed/)
})

test('a comment cannot turn a successful party move into a cancellation', () => {
  const file = 'packages/reforge/src/world-motion-runtime.ts'
  const raw = source(file)
  const finish = 'this.partySlot = null\n          resolve()'
  const changed = raw.replace(
    finish,
    'this.partySlot = null\n          // reject( is not a call\n          resolve()',
  )
  assert.notEqual(changed, raw)
  const { code } = instrumentOpeningTrace(changed, file)
  const phases = Array.from(
    code.matchAll(/__openingCausePartyMotion\?\.\("([a-z]+)"/g),
    (m) => m[1],
  )
  assert.deepEqual(phases.sort(), ['cancelled', 'registered', 'settled'])
})

for (const [file, reason] of [
  ['packages/game/src/core/scene-system.ts', /automatic scheduling already traced/],
  ['packages/reforge/src/script-work-queue.ts', /async work already traced/],
]) {
  test(`opening trace rejects repeated observation in ${file}`, () => {
    const first = instrumentOpeningTrace(source(file), file)
    assert.throws(() => instrumentOpeningTrace(first.code, file), reason)
  })
}

test('running the recorder twice cannot emit two observations per queue change', () => {
  const file = 'packages/reforge/src/world-motion-runtime.ts'
  const observed = instrumentOpeningTrace(source(file), file)
  assert.equal(observed.anchors['move-slot-register'], 1)
  assert.throws(() => instrumentOpeningTrace(observed.code, file), /motion slots already traced/)
})

// A statement terminator does not change the number of writes. A second
// write with the same expression must not hide behind that terminator.
for (const [name, file, owner, write, anchor, reason] of [
  [
    'party registration',
    'packages/reforge/src/world-motion-runtime.ts',
    'schedulePartyMove',
    'this.partySlot = entry',
    // This hook is checked by the work observer; its private counters
    // are not part of the outer plugin's anchor map.
    /__openingCausePartyMotion\?\.\("registered"/g,
    /async work anchors changed/,
  ],
  [
    'queue registration',
    'packages/reforge/src/world-motion-runtime.ts',
    'registerMove',
    'registry.set(id, entry)',
    'move-slot-register',
    /motion slot anchors changed/,
  ],
  [
    'scene cache load',
    'packages/reforge/src/main.ts',
    'restorePayload',
    'sceneRuntimeStates = structuredClone(payload.sceneRuntime)',
    'load-store',
    /runtime handoff anchors changed/,
  ],
]) {
  const changedSource = (replacement) => {
    // The chase queue also uses registry.set. Mutate only the named owner.
    const raw = source(file)
    const ast = ts.createSourceFile(file, raw, ts.ScriptTarget.Latest, true)
    const owners = []
    function visit(node) {
      if (
        (ts.isMethodDeclaration(node) || ts.isFunctionDeclaration(node)) &&
        node.name?.getText(ast) === owner
      )
        owners.push(node)
      ts.forEachChild(node, visit)
    }
    visit(ast)
    assert.equal(owners.length, 1)
    const body = owners[0].body
    const text = body.getText(ast)
    assert.equal(text.split(write).length, 2)
    return raw.slice(0, body.getStart(ast)) + text.replace(write, replacement) + raw.slice(body.end)
  }
  test(`opening trace accepts one terminated ${name}`, () => {
    const single = instrumentOpeningTrace(changedSource(`${write};`), file)
    const count =
      anchor instanceof RegExp ? single.code.match(anchor)?.length : single.anchors[anchor]
    assert.equal(count, 1)
  })
  test(`opening trace rejects duplicate ${name}`, () => {
    const twice = changedSource(`${write};${write}`)
    assert.throws(() => instrumentOpeningTrace(twice, file), reason)
  })
}

test('real render early returns and failed draws never claim a freshly rendered world', () => {
  const file = 'packages/reforge/src/main.ts'
  const code = instrumentOpeningTrace(source(file), file).code
  const points = []
  const completed = []
  const emptyPages = []
  const victoryComposites = []
  let continueAfterWorld = false
  let showingDefeat = false
  let presentedPartyFacing
  const stop = new Error('stop after world pass')
  const scope = {
    globalThis: { __openingMatrixRendered: (page) => emptyPages.push(page) },
    __openingPoint: (point, evidence) => {
      points.push(point)
      if (evidence) completed.push(evidence)
    },
    scriptConfirmModal: { view: null },
    gameOverPresentation: { draw: () => showingDefeat },
    screenHold: { active: null },
    worldOutputComposed: false,
    preserveClosedDialogFrame: false,
    sceneEntrySession: { heldFrame: null },
    fadingSourceFrame: undefined,
    presentedBattleFrame: true,
    victoryFrame: undefined,
    canvas: { width: 1280, height: 800 },
    compositeAmbienceTint(ctx, tint, width, height) {
      assert.equal(ctx, scope.ctx)
      victoryComposites.push({ tint, width, height, dialoguePending: scope.dialogBox.active })
    },
    ctx: { putImageData() {}, save() {}, scale() {}, restore() {} },
    drawFadeCurtain() {},
    syncDitherDebugDataset() {},
    updateCamera() {},
    deriveFollowers() {},
    worldPresentation: {
      sprites: ({ player }) => {
        presentedPartyFacing = player.facing
        return []
      },
      renderWorld() {},
    },
    activeScene: { scene: { entities: [] } },
    runtimeScript: {},
    canonicalScript: { vars: {} },
    world: { party: [] },
    partyVisual() {},
    player: { pos: { col: 3, row: 2, height: 0 } },
    authority: new Map(),
    authoredPartyFacing: null,
    visibleTouchTurn: undefined,
    runner: null,
    facing: 'down',
    walking: false,
    stepFrame: 0,
    followerPos: [],
    cameraSession: { partyPan: { active: false, project: (position) => position } },
    camera: {},
    frames: { now: 1000 },
    WORLD_SCALE: 4,
    shop: null,
    drawCinematicLayer: () => false,
    dialogBox: {
      active: false,
      get visible() {
        return this.active
      },
      get needsRender() {
        return this.visible
      },
      render() {
        this.active = false
      },
    },
    motion: { worldTicksThisFrame: 0, worldTick: 31 },
    get debugLayers() {
      if (continueAfterWorld) return {}
      throw stop
    },
    get menus() {
      throw stop
    },
  }
  const renderSource = actualFunction(code, 'render')
  const drawDialogueSource = actualFunction(code, 'drawDialogue')
  const blackMatteSource = actualFunction(code, 'ownedBlackMatte')
  scope.drawDialogue = new Function(
    'scope',
    `with(scope) { ${drawDialogueSource}; return drawDialogue; }`,
  )(scope)
  const render = new Function(
    'scope',
    `with(scope) { ${blackMatteSource}; ${renderSource}; return render; }`,
  )(scope)
  scope.sceneEntrySession.heldFrame = {}
  render()
  assert.deepEqual(points, ['before:render'])
  points.length = 0
  scope.sceneEntrySession.heldFrame = null
  scope.fadingSourceFrame = {}
  render()
  assert.deepEqual(points, ['before:render'], 'the composited farewell is held during fade')
  points.length = 0
  scope.fadingSourceFrame = undefined
  showingDefeat = true
  scope.dialogBox.active = true
  continueAfterWorld = true
  render()
  assert.deepEqual(points, ['before:render'], 'the held defeat frame produces no world receipt')
  assert.equal(scope.dialogBox.active, false, 'the defeat frame still draws its dialogue')
  points.length = 0
  continueAfterWorld = false
  showingDefeat = false
  const tint = [117, 229, 255]
  scope.victoryFrame = { frame: {}, tint, signal: new AbortController().signal }
  scope.dialogBox.active = true
  render()
  assert.deepEqual(points, ['before:render'], 'the held victory frame produces no world receipt')
  assert.equal(scope.dialogBox.active, false, 'the victory frame still draws its dialogue')
  assert.deepEqual(victoryComposites, [{ tint, width: 1280, height: 800, dialoguePending: false }])
  assert.equal(scope.presentedBattleFrame, true)
  points.length = 0
  scope.victoryFrame = undefined
  scope.worldPresentation.renderWorld = () => {
    throw stop
  }
  assert.throws(render, (error) => error === stop)
  assert.deepEqual(points, ['before:render'])
  points.length = 0
  scope.worldPresentation.renderWorld = () => {}
  assert.throws(render, (error) => error === stop)
  assert.deepEqual(points, ['before:render', 'render:world'])
  assert.equal(scope.presentedBattleFrame, false)
  assert.equal(completed.length, 1)
  assert.equal(presentedPartyFacing, 'down')
  assert.equal(completed[0].tick, 31)
  assert(Number.isFinite(completed[0].atMs))
  assert.deepEqual(emptyPages, [], 'early returns and failed world paths cannot clear dialogue')
  continueAfterWorld = true
  scope.preserveClosedDialogFrame = true
  assert.throws(render, (error) => error === stop)
  assert.equal(scope.preserveClosedDialogFrame, false, 'a new draw supersedes the confirmed box')
  assert.deepEqual(emptyPages, [null], 'successful world pass with inactive dialogue clears it')
  emptyPages.length = 0
  scope.dialogBox.active = true
  assert.throws(render, (error) => error === stop)
  assert.equal(scope.dialogBox.active, false)
  assert.deepEqual(emptyPages, [], 'auto-advance closure retains the page already drawn this frame')
  assert.throws(render, (error) => error === stop)
  assert.deepEqual(emptyPages, [null], 'only the following successful world pass clears that page')

  scope.activeScene.scene.entities.push({ id: 'carrier', pos: scope.player.pos, facing: 'down' })
  scope.authority.set('party', { kind: 'mount', parent: 'carrier', dx: 0, dy: 0 })
  scope.runner = { running: true }
  scope.authoredPartyFacing = { owner: scope.runner, facing: 'left' }
  scope.facing = 'up'
  assert.throws(render, (error) => error === stop)
  assert.equal(presentedPartyFacing, 'left')
})

test('opening matrix observes bootstrap placement before the story runner is initialized', () => {
  const file = 'packages/reforge/src/main.ts',
    hook = actualFunction(instrumentOpeningTrace(source(file), file).code, '__openingPoint'),
    errors = [],
    points = [],
    worlds = []
  const host = {
    __openingMatrixPoint: (_source, state) => points.push(state),
    __openingTraceError: (error) => errors.push(error),
    __openingCauseWorld: (world) => worlds.push(structuredClone(world)),
  }
  new Function(
    'globalThis',
    `
    const activeScene = {scene:{id:'s000'}}, player = {pos:{col:0,row:0,height:0}},
      facing = 'down', world = {party:[]}, worldPresentation = {partyGesture:null};
    ${hook}
    __openingPoint('commit:player.pos');
    __openingPoint('observe:causal');
    world.party.push('changed-after-snapshot');
    let runner = null;
  `,
  )(host)
  assert.deepEqual(errors, [])
  assert.equal(points.length, 2)
  assert.equal(points[0].control, false)
  assert.deepEqual(worlds, [{ party: [] }])
})
