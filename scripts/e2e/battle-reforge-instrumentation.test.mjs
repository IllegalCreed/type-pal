import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import vm from 'node:vm'
import { tsImport } from 'tsx/esm/api'
import ts from 'typescript'
import { instrumentBattleRandomDraws } from './battle-random-instrumentation.mjs'
import {
  instrumentReforgeBattle,
  REFORGE_BATTLE_TARGETS,
} from './battle-reforge-instrumentation.mjs'
import { battleObserverScript } from './battle-trace-observer.mjs'

test('chapter battle probes both observe the accepted native trigger owner', async () => {
  const engine = process.env.Q2_DEFEAT_ENGINE
  process.env.Q2_DEFEAT_ENGINE = 'reforge'
  try {
    const file = '/packages/reforge/src/main.ts'
    const source = await readFile(new URL(`../..${file}`, import.meta.url), 'utf8')
    const defeat = await tsImport('./battle-scripted-defeat.config.mts', import.meta.url)
    const escapeConfig = await tsImport('./battle-enemy-escape-reforge.config.mts', import.meta.url)
    const contact = defeat.default.plugins.find(
      (plugin) => plugin.name === 'scripted-defeat-observation',
    )
    const flee = escapeConfig.default.plugins.find(
      (plugin) => plugin.name === 'reforge-native-enemy-escape',
    )
    const observed = flee.transform(contact.transform(source, file).code, file)
    const start = observed.indexOf('function startScript(')
    const end = observed.indexOf('if (walking) deriveFollowers()', start)
    const entry = observed.slice(start, end)
    const owner = entry.indexOf('const triggerOwnerId =')
    const guard = entry.indexOf('if (runner) return')
    assert(start >= 0 && end > start && guard >= 0 && guard < owner)
    for (const tap of ['__defeat?.reforgeContact', '__enemyEscape?.entry']) {
      const call = `${tap}(activeScene.scene.id, triggerOwnerId, player.pos)`
      assert(entry.indexOf(call) > owner)
      assert.equal(observed.split(call).length, 2)
    }
  } finally {
    if (engine === undefined) delete process.env.Q2_DEFEAT_ENGINE
    else process.env.Q2_DEFEAT_ENGINE = engine
  }
})

test('current real battle producers instrument once; drift fails closed and normal source is preserved', async () => {
  for (const file of REFORGE_BATTLE_TARGETS) {
    const source = await readFile(new URL(`../../${file}`, import.meta.url), 'utf8')
    const instrumented = instrumentReforgeBattle(source, file)
    assert(Object.keys(instrumented.anchors).length >= 1)
    assert.throws(() => instrumentReforgeBattle(instrumented.code, file), /instrumented twice/)
    // Removing every inserted character must recover the original source as a subsequence.
    let cursor = 0
    for (const character of instrumented.code) if (character === source[cursor]) cursor++
    assert.equal(cursor, source.length)
    assert(!instrumented.code.includes('extra.count--'))
    if (file.endsWith('/battle/battle-session.ts'))
      assert.throws(
        () =>
          instrumentReforgeBattle(
            source.replace(
              'renderBattleScene(ctx, scene, worldScale)',
              'renderBattleScene(ctx, otherScene, worldScale)',
            ),
            file,
          ),
        /producer drift/,
      )
    if (file.endsWith('/battle/battle-command-selection.ts')) {
      const returnSite = '      return\n    }\n    if (confirm) {\n      const target = alive'
      assert(source.includes(returnSite))
      assert.throws(
        () =>
          instrumentReforgeBattle(
            source.replace(returnSite, returnSite.replace('      return\n', '')),
            file,
          ),
        /enemy target cancel must return before confirmation/,
      )
    }
    if (file.endsWith('/battle/battle-session.ts'))
      assert.throws(
        () =>
          instrumentReforgeBattle(
            source.replace(
              'this.sceneFade.render(ctx, source, scene, worldScale, trance.fade.step)',
              'this.sceneFade.render(ctx, source, scene, worldScale, differentFade)',
            ),
            file,
          ),
        /producer drift/,
      )
    if (file.endsWith('/battle/battle-core.ts')) {
      assert.match(
        instrumented.code,
        /markRandom\('spell-damage-variance', undefined, \{ turn: s.turn, side: 'enemy', slot: ti \}\), rng\(\)/,
      )
      assert.throws(
        () =>
          instrumentBattleRandomDraws(
            source.replace('function dealSkillDamage(', 'function movedSkillDamage('),
            file,
          ),
        /battle RNG boundaries changed/,
      )
    }
  }
  const file = REFORGE_BATTLE_TARGETS[1]
  const source = await readFile(new URL(`../../${file}`, import.meta.url), 'utf8')
  assert.throws(
    () =>
      instrumentReforgeBattle(
        source.replace('finishBattleWorldState(actual,', 'missingCommit(actual,'),
        file,
      ),
    /producer drift/,
  )
  assert.deepEqual(instrumentReforgeBattle('unchanged', 'outside.ts'), {
    code: 'unchanged',
    anchors: {},
  })
})

test('the scene observer preserves the native fade and fallback branches', async () => {
  const file = 'packages/reforge/src/battle/battle-session.ts'
  const source = await readFile(new URL(`../../${file}`, import.meta.url), 'utf8')

  function paintBranches(code) {
    const ast = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true)
    const session = ast.statements.find(
      (node) => ts.isClassDeclaration(node) && node.name?.text === 'BattleSession',
    )
    const painter = session.members.find(
      (member) => ts.isMethodDeclaration(member) && member.name.getText(ast) === 'renderInner',
    )
    let branch = painter.body.statements.find(
      (node) => ts.isIfStatement(node) && node.expression.getText(ast) === 'trance?.fade',
    )
    const result = []
    while (branch && ts.isIfStatement(branch)) {
      result.push(branch.expression.getText(ast))
      branch = branch.elseStatement
    }
    return [...result, branch?.getText(ast)]
  }

  const native = paintBranches(source)
  assert.equal(native.at(-1), 'renderBattleScene(ctx, scene, worldScale)')
  assert.deepEqual(paintBranches(instrumentReforgeBattle(source, file).code), native)
})

test('explicit counter changes real item state before the same factual completion hook', async () => {
  const file = REFORGE_BATTLE_TARGETS[2]
  const source = await readFile(new URL(`../../${file}`, import.meta.url), 'utf8')
  const counter = instrumentReforgeBattle(source, file, 'double-herb').code
  assert(counter.includes("s.lastAction.itemId === '99'"))
  assert(counter.indexOf('extra.count--') < counter.indexOf('__battleHarness.afterStep(s)'))
  assert.throws(() => instrumentReforgeBattle(source, file, 'unknown'), /unknown battle counter/)
})

test('Reforge records sorted magic overlay resources, actual frames and fighter paint order', async () => {
  const file = 'packages/reforge/src/battle/present-battle.ts'
  const source = await readFile(new URL(`../../${file}`, import.meta.url), 'utf8')
  const browser = vm.createContext({
    exports: {},
    performance,
    structuredClone,
    TextEncoder,
    require(specifier) {
      if (specifier === '../defined.js') return { expectDefined: (value) => value }
      if (specifier === '../dither-transition.js') return {}
      if (specifier === './battle-anim.js') return { ENEMY_SUMMON_COLOR_SHIFT: 8 }
      assert.equal(specifier, '../render.js')
      return { bakeFrame: (frame) => frame }
    },
  })
  const code = instrumentReforgeBattle(source, file).code
  vm.runInContext(
    ts.transpileModule(code, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText,
    browser,
  )
  const context = {
    engine: 'reforge',
    scenarioId: 'friendly-spell',
    runId: 'native-draw',
    random: { algorithm: 'mulberry32', seed: 3 },
  }
  const indexedFrame = (width, height, color) => ({
    width,
    height,
    pixels: new Uint8Array(width * height).fill(color),
    opaque: new Uint8Array(width * height).fill(1),
  })
  const sprite = { frames: [indexedFrame(3, 2, 7), indexedFrame(4, 5, 28)], anchorX: 1, anchorY: 2 }
  const alternateSprite = { ...sprite, frames: [indexedFrame(3, 2, 15), indexedFrame(4, 5, 37)] }
  const capture = (observeMagicOverlays) => {
    vm.runInContext(battleObserverScript({ ...context, observeMagicOverlays }), browser)
    const observer = browser.__battleEvidence
    observer.start({}, 'start')
    const drawCalls = []
    const canvas = {
      save() {},
      restore() {},
      scale() {},
      fillRect() {},
      drawImage: (...args) => drawCalls.push(args),
    }
    const player = { sprite, x: 256, y: 152, frame: 1 }
    const enemy = { sprite, x: 100, y: 145, frame: 0, alpha: 0.4 }
    const scene = {
      palette: { colors: Array.from({ length: 256 }, () => [0, 0, 0]), cycles: [] },
      enemies: [enemy],
      players: [player],
      depthOverlays: [
        { sprite: alternateSprite, x: 250, y: 134, frame: 1, layerOffset: 99 },
        { sprite, x: 248, y: 134, frame: 20, layerOffset: 0 },
        { sprite: { ...sprite, frames: [] }, x: 250, y: 134, frame: 0, layerOffset: 0 },
      ],
    }
    for (const clockMs of [0, 40]) {
      observer.beginFrame('reforge:BattleSession.render', { clockMs })
      observer.labelFighter(enemy, 'enemy', 0, true)
      observer.labelFighter(player, 'player', 1)
      observer.labelMagicOverlays(scene.depthOverlays, { 0: sprite, 28: alternateSprite })
      browser.exports.renderBattleScene(canvas, scene, 1)
      observer.endFrame()
    }
    observer.beginFrame('reforge:BattleSession.render', { clockMs: 80 })
    observer.labelFighter(enemy, 'enemy', 0, true)
    observer.labelFighter(player, 'player', 1)
    browser.exports.renderBattleScene(canvas, { ...scene, depthOverlays: [] }, 1)
    observer.endFrame()

    const { presentations, errors } = observer.read()
    assert.deepEqual(errors, [])
    assert.deepEqual(drawCalls, [
      [sprite.frames[0], 247, 132],
      [sprite.frames[0], 99, 143],
      [sprite.frames[1], 254, 147],
      [alternateSprite.frames[1], 248, 129],
      [sprite.frames[0], 247, 132],
      [sprite.frames[0], 99, 143],
      [sprite.frames[1], 254, 147],
      [alternateSprite.frames[1], 248, 129],
      [sprite.frames[0], 99, 143],
      [sprite.frames[1], 254, 147],
    ])
    return presentations.map(({ payload }) => ({
      overlays: payload.magicOverlays,
      enemy: payload.enemies[0],
      playerOrder: payload.players[0].paintOrder,
    }))
  }
  const enemy = { slot: 0, x: 100, y: 145, frameIndex: 0, fading: true }
  assert.deepEqual(capture(undefined), [{ overlays: undefined, enemy, playerOrder: undefined }])
  assert.deepEqual(capture(true), [
    {
      overlays: [
        { x: 248, y: 134, frameIndex: 0, spriteChunk: 0, paintOrder: 0 },
        { x: 250, y: 134, frameIndex: 1, spriteChunk: 28, paintOrder: 3 },
      ],
      enemy: { ...enemy, paintOrder: 1 },
      playerOrder: 2,
    },
    { overlays: undefined, enemy: { ...enemy, paintOrder: 0 }, playerOrder: 1 },
  ])
})

test('dream-snake compositing projects frozen target draws and the distinct source endpoint', () => {
  const context = {
    engine: 'reforge',
    scenarioId: 'dream-snake',
    runId: 'composited-draw',
    observePlayerAppearance: true,
    random: { algorithm: 'mulberry32', seed: 1 },
  }
  const browser = vm.createContext({ performance, structuredClone, TextEncoder })
  vm.runInContext(battleObserverScript(context), browser)
  const observer = browser.__battleEvidence
  observer.start({}, 'start')
  const old = { x: 190, y: 172, frame: 5, colorShift: 10, sprite: { frames: [{}] } }
  const target = { x: 200, y: 176, colorShift: 0 }
  const player = (draw, appearance, frameIndex) => {
    observer.labelFighter(draw, 'player', 0, false, undefined, appearance)
    observer.fighterDrawn(draw, frameIndex)
  }
  observer.beginFrame('reforge:BattleSession.render', { clockMs: 0 })
  player(old, 'player-fighter-1', 0)
  observer.endFrame()
  observer.beginFrame('reforge:BattleSession.render', { clockMs: 16 })
  player(target, 'player-fighter-5', 5)
  observer.appearanceTransitionDrawn(1, 72, 0, old, 'player-fighter-1')
  observer.endFrame()
  observer.beginFrame('reforge:BattleSession.render', { clockMs: 32 })
  observer.appearanceTransitionDrawn(2, 72, 0, old, 'player-fighter-1')
  observer.endFrame()
  observer.beginFrame('reforge:BattleSession.render', { clockMs: 48 })
  player(target, 'player-fighter-5', 1)
  observer.endFrame()
  const { presentations, errors } = observer.read()
  assert.deepEqual(errors, [])
  assert.deepEqual(
    presentations.map(({ payload }) => [
      payload.players[0].appearance,
      payload.players[0].frameIndex,
      payload.appearanceTransition?.step,
    ]),
    [
      ['player-fighter-1', 0, undefined],
      ['player-fighter-5', 5, 1],
      ['player-fighter-5', 5, 2],
      ['player-fighter-5', 1, undefined],
    ],
  )
  assert.deepEqual(presentations[2].payload.appearanceTransition.source, {
    slot: 0,
    x: 190,
    y: 172,
    appearance: 'player-fighter-1',
    frameIndex: 0,
    colorShift: 10,
  })
})

test('spell cancellation observes each actual target before a later commit, including when confirm is held', async () => {
  const file = 'packages/reforge/src/battle/battle-command-selection.ts'
  const source = await readFile(new URL(`../../${file}`, import.meta.url), 'utf8')
  const cancelled = []
  const committed = []
  const browser = vm.createContext({
    exports: {},
    __battleHarness: { targetCancel: (...args) => cancelled.push(args) },
  })
  const code = instrumentReforgeBattle(source, file).code
  vm.runInContext(
    ts.transpileModule(code, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText,
    browser,
  )
  const scenarios = [
    {
      side: 'enemy',
      target: 'oneEnemy',
      movedSlot: 2,
      phase: 'menu',
      enterSteps: 3,
      targetKey: 'targetEnemyIdx',
      effect: { kind: 'damage', power: 20, elemental: 0 },
    },
    {
      side: 'ally',
      target: 'oneAlly',
      movedSlot: 1,
      phase: 'skill',
      enterSteps: 2,
      targetKey: 'targetAllyIdx',
      effect: { kind: 'healHp', amount: 20 },
    },
  ]
  for (const { side, target, movedSlot, phase, enterSteps, targetKey, effect } of scenarios) {
    for (const keys of [['Escape'], ['Escape', 'Enter']]) {
      cancelled.length = 0
      committed.length = 0
      const selection = new browser.exports.BattleCommandSelection()
      const context = {
        playerIndex: 0,
        player: { skills: ['303'], mp: 100, silenced: false, healthy: true },
        playerCount: 2,
        healthyPlayerCount: 2,
        selectablePlayerIndices: [0, 1],
        aliveEnemyIndices: [0, 2],
        usableItems: [],
        throwableItems: [],
        skills: {
          303: {
            id: '303',
            name: 'name.303',
            desc: '',
            cost: { mp: 6 },
            target,
            usableOutsideBattle: false,
            effects: [effect],
            animation: { effectSprite: 0 },
          },
        },
        items: {},
      }
      const port = {
        submit: (slot, action) => committed.push([slot, structuredClone(action)]),
        retract: () => assert.fail('unexpected retract'),
        consumeOthersForCoop: () => assert.fail('unexpected cooperative action'),
      }
      const press = (...pressed) => selection.advance(context, new Set(pressed), port)
      for (const key of ['ArrowLeft', 'Enter', 'Enter', 'ArrowRight']) press(key)
      assert.equal(selection.phase, 'target')
      press(...keys)
      assert.deepEqual(cancelled, [[0, side, movedSlot, '303']])
      assert.deepEqual(committed, [])
      assert.equal(selection.phase, phase)
      for (let step = 0; step < enterSteps; step++) press('Enter')
      assert.deepEqual(committed, [[0, { kind: 'cast', skillId: '303', [targetKey]: 0 }]])
      assert.equal(cancelled.length, 1)
    }
  }
})

test('the trial driver waits for a drawn, input-ready reward page and releases it on advance', async () => {
  const file = 'packages/reforge/src/battle/battle-settlement-presentation.ts'
  const source = await readFile(new URL(`../../${file}`, import.meta.url), 'utf8')
  let ready = false
  const browser = vm.createContext({
    exports: {},
    __battleHarness: {
      settlementInput(allowed) {
        ready = allowed
      },
    },
  })
  const code = instrumentReforgeBattle(source, file).code
  vm.runInContext(
    ts.transpileModule(code, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText,
    browser,
  )
  const reward = { kind: 'exp-cash', exp: 1, cash: 3 }
  const learned = { kind: 'learn-magic', name: '李逍遥', magicName: '气疗术' }
  const pages = new browser.exports.BattleSettlementPresentation({
    buildSettlement: () => [reward, learned],
  })
  pages.observeCorePhase('won', false)
  assert.equal(ready, false)
  const idle = new Set()
  const enter = new Set(['Enter'])
  assert.equal(pages.advance(299, idle), null)
  assert.equal(pages.currentScreen, reward)
  pages.markPageDrawn()
  assert.equal(ready, false)
  assert.equal(pages.advance(1, idle), null)
  assert.equal(ready, true, 'the displayed reward now accepts Enter')
  assert.equal(pages.advance(0, enter), null)
  assert.equal(pages.currentScreen, learned)
  assert.equal(ready, false, 'the previous page cannot authorize another press')
  pages.markPageDrawn()
  assert.equal(pages.advance(299, idle), null)
  assert.equal(ready, false)
  assert.equal(pages.advance(1, idle), null)
  assert.equal(ready, true)
  assert.equal(pages.advance(0, enter), 'victory')
  assert.equal(ready, false)
})
