import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { instrumentBattleRandomDraws } from './battle-random-instrumentation.mjs'

const gameRandomTargets = [
  '/packages/game/src/core/battle/battle-progression.ts',
  '/packages/game/src/core/battle/actions/attack.ts',
  '/packages/game/src/core/battle/enemy-ai.ts',
  '/packages/game/src/core/battle/magic-damage.ts',
  '/packages/game/src/core/battle/battle-opcodes.ts',
  '/packages/game/src/core/event-system.ts',
]

const gameSystemTarget = '/packages/game/src/core/battle/battle-system.ts'
const gameCoopTarget = '/packages/game/src/core/battle/actions/coop-magic.ts'

const commandPlaceholderOwners = new Set([
  'tickSelectAction',
  'applyCoopConsumesOthers',
  'autoFillIncapacitatedActions',
])

function battleSystemAnchors(ast) {
  // The follow-up split moved the casualty effects out of the two completion paths.
  const hasActionFollowup = ast.statements.some(
    (node) => ts.isFunctionDeclaration(node) && node.name?.text === 'tickActionFollowup',
  )
  return {
    start: 1,
    tick: 1,
    command: 7,
    placeholder: 3,
    'round-start': 1,
    'round-end': 1,
    'target-cancel': 1,
    'enemy-target-draft': 1,
    'enemy-target-cancel': 1,
    actionStart: 1,
    'action-produced': 1,
    actionComplete: hasActionFollowup ? 2 : 4,
    ...(hasActionFollowup ? { 'casualty-effect-before': 1, 'casualty-effect-after': 1 } : {}),
  }
}

const producers = new Map([
  [
    '/packages/game/src/shell/audio.ts',
    {
      observe: observeSfx,
      expected: {
        'audio-request': 1,
        'audio-cue-parameter': 1,
        'audio-decode': 1,
        'audio-cached-cue': 1,
        'audio-loaded-cue': 1,
        'audio-start': 1,
      },
    },
  ],
  ['/packages/game/src/dev/dev-panel.ts', { observe: observeFixture, expected: { register: 1 } }],
  ['/packages/game/src/core/rng.ts', { observe: observeRandom, expected: { random: 1 } }],
  [
    '/packages/game/src/core/battle/battle-dialog.ts',
    {
      observe: observeBattleDialogue,
      expected: { 'dialogue-confirm-before': 1, 'dialogue-confirm-after': 1 },
    },
  ],
  [gameSystemTarget, { observe: observeBattleSystem, expected: battleSystemAnchors }],
  [
    '/packages/game/src/core/battle/battle-settlement.ts',
    { observe: observeSettlement, expected: { settlement: 1 } },
  ],
  [
    '/packages/game/src/core/battle/battle-finalization.ts',
    { observe: observeCleanup, expected: { terminal: 1 } },
  ],
  [gameCoopTarget, { observe: observeCoopFallback, expected: { 'coop-fallback': 1 } }],
  [
    '/packages/game/src/present/player-info-box.ts',
    {
      observe: observePortrait,
      expected: { 'portrait-parameter': 1, 'portrait-before': 1, 'portrait-after': 1 },
    },
  ],
  [
    '/packages/game/src/present/dialog-draw.ts',
    {
      observe: observeDialogueDraw,
      expected: { 'dialogue-line': 3, 'dialogue-portrait': 1, 'dialogue-narration': 1 },
    },
  ],
  [
    '/packages/game/src/present/battle/present-battle.ts',
    {
      observe: observeBattleScene,
      expected: {
        'frame-begin': 1,
        'frame-end': 1,
        'number-target': 1,
        'settlement-draw': 1,
        'dialogue-slot': 2,
        'background-magic-draw': 1,
        'summon-draw-begin': 1,
        'summon-draw-end': 1,
        'trance-fade-composited': 1,
      },
    },
  ],
  [
    '/packages/game/src/present/battle/draw-battle-effect.ts',
    {
      observe: observeOverlay,
      expected: {
        'overlay-blit-parameter': 1,
        'physical-overlay-argument': 1,
        'magic-overlay-background-parameter': 1,
        'magic-overlay-resource': 1,
        'magic-overlay-argument': 1,
        'magic-overlay-draw': 1,
      },
    },
  ],
  [
    '/packages/game/src/present/battle/draw-battle-sprites.ts',
    {
      observe: observeFighters,
      expected: {
        'fighter-frame-selection': 2,
        'enemy-draw-identity': 1,
        'player-draw-identity': 1,
        'fighter-draw': 1,
      },
    },
  ],
  [
    '/packages/game/src/present/battle/draw-battle-ui.ts',
    { observe: observePlayerPanels, expected: { 'panel-draw': 1, 'portrait-arguments': 1 } },
  ],
  [
    '/packages/game/src/present/battle/draw-battle-num.ts',
    {
      observe: observeFloatingNumbers,
      expected: { 'number-parameter': 1, 'number-identity': 1, 'number-draw': 1 },
    },
  ],
])

export const GAME_BATTLE_TARGETS = [...producers.keys(), ...gameRandomTargets]

function owner(node) {
  while (node && !ts.isFunctionDeclaration(node)) node = node.parent
  return node?.name?.text
}

function observeSfx(node, { ast, add }) {
  const name = owner(node)
  if (ts.isFunctionDeclaration(node)) {
    if (name === 'playSfx')
      add(
        'audio-request',
        node.body.getStart(ast) + 1,
        '\nconst __battleGameCue = globalThis.__battleGameAudioRequested?.(soundId);\n',
      )
    if (name === 'play') add('audio-cue-parameter', node.parameters.end, ', __battleGameCue')
  }
  if (name === 'loadSfx' && ts.isVariableStatement(node)) {
    const [entry] = node.declarationList.declarations
    if (
      entry?.name.getText(ast) === 'buf' &&
      entry.initializer?.getText(ast) === 'await c.decodeAudioData(await res.arrayBuffer())'
    )
      add(
        'audio-decode',
        node.end,
        '\nglobalThis.__battleGameAudioDecoded?.(soundId, buf, res.url);\n',
      )
  }
  if (name === 'playSfx' && ts.isCallExpression(node) && node.expression.getText(ast) === 'play') {
    const args = node.arguments.map((arg) => arg.getText(ast))
    assert(
      args.length === 3 &&
        args[0] === 'c' &&
        ['buf', 'b'].includes(args[1]) &&
        args[2] === 'soundId',
      'Game SFX playback arguments changed',
    )
    const path = args[1] === 'buf' ? 'cached' : 'loaded'
    // Each asynchronous load retains the cue from its own native request.
    add(`audio-${path}-cue`, node.arguments.end, ', __battleGameCue')
  }
  if (
    name === 'play' &&
    ts.isExpressionStatement(node) &&
    node.expression.getText(ast) === 'src.start()'
  )
    add(
      'audio-start',
      node.end,
      '\nglobalThis.__battleGameAudioStarted?.(__battleGameCue, soundId, src.buffer, c);\n',
    )
}

function observeFixture(node, { ast, add }) {
  if (ts.isFunctionDeclaration(node) && node.name?.text === 'setupDevPanel')
    add(
      'register',
      node.body.getStart(ast) + 1,
      '\nglobalThis.__battleGameRegister?.(deps, applyFixture);\n',
    )
}

function observeRandom(node, { ast, add }) {
  if (
    ts.isReturnStatement(node) &&
    node.expression &&
    ts.isBlock(node.parent) &&
    ts.isArrowFunction(node.parent.parent) &&
    ts.isVariableDeclaration(node.parent.parent.parent) &&
    node.parent.parent.parent.name.getText(ast) === 'next'
  ) {
    add(
      'random',
      node.getStart(ast),
      `const __battleGameValue = ${node.expression.getText(ast)};\n` +
        'globalThis.__battleGameRandom?.(seed, state, __battleGameValue);\nreturn __battleGameValue;',
      node.end,
    )
  }
}

function observeBattleDialogue(node, { ast, add }) {
  if (!ts.isVariableStatement(node)) return
  const [result] = node.declarationList.declarations
  const call = result?.initializer
  if (
    result?.name.getText(ast) === 'result' &&
    call &&
    ts.isCallExpression(call) &&
    call.expression.getText(ast) === 'confirmDialog' &&
    call.arguments[0]?.getText(ast) === 'box' &&
    owner(node) === 'advanceBattleDialog'
  ) {
    add('dialogue-confirm-before', node.getStart(ast), 'const __battleDialogPhase = box.phase;\n')
    add(
      'dialogue-confirm-after',
      node.end,
      '\nglobalThis.__battleGameDialogueConfirm?.(state, box, __battleDialogPhase, result);\n',
    )
  }
}

function observeBattleLifecycle(node, { ast, add, wrapFinally }) {
  const name = node.name?.text
  if (name === 'startBattle')
    wrapFinally(
      node,
      'start',
      'globalThis.__battleGameStarted?.(input.gs, getBattleResources(input.gs)?.playerRoles);',
    )
  if (name === 'tickBattle')
    wrapFinally(
      node,
      'tick',
      'globalThis.__battleGameTick?.(gs, gs.battleState, getBattleResources(gs)?.playerRoles);',
    )
  if (name === 'tickPostAction') {
    add(
      'round-start',
      node.body.getStart(ast) + 1,
      '\nconst __battleRoundStart = globalThis.__battleGameRoundStart?.(state, gs, res.playerRoles);\n',
    )
    // Victory and defeat return before the controller advances its turn.
    add(
      'round-end',
      node.body.end - 1,
      '\nglobalThis.__battleGameRoundEnd?.(state, gs, res.playerRoles, __battleRoundStart);\n',
    )
  }
  if (name === 'performBattleAction') {
    wrapFinally(node, 'action-produced', 'globalThis.__battleGameActionProduced?.(state);')
    add(
      'actionStart',
      node.body.getStart(ast) + 1,
      '\nif (globalThis.__battleGameActionStart) {\n' +
        'const actionMagic = action.type === "magic" && action.actionId !== undefined\n' +
        '  ? resolveMagicObject(action.actionId, res.spells, res.magics, res.objectMagics)?.magic\n' +
        '  : undefined;\n' +
        'globalThis.__battleGameActionStart(state, gs, actor, action, res.playerRoles, actionMagic?.type);\n}\n',
    )
  }
}

function observeCommand(node, { ast, add, anchors }) {
  if (node.expression.getText(ast) !== 'state.pendingActions.set') return
  // Queue placeholders reserve a native slot without accepting a player input.
  if (commandPlaceholderOwners.has(owner(node))) {
    anchors.placeholder = (anchors.placeholder ?? 0) + 1
    return
  }
  const slot = node.arguments[0]
  assert(ts.isIdentifier(slot), 'Game command slot is no longer a simple native variable')
  // A leading parenthesis can continue the preceding semicolonless expression.
  // Discard the result only where the original standalone statement discarded it.
  const prefix = ts.isExpressionStatement(node.parent) ? 'void ' : ''
  add(
    'command',
    node.getStart(ast),
    `${prefix}(${node.getText(ast)}, globalThis.__battleGameCommand?.(state, ${slot.getText(ast)}), state.pendingActions)`,
    node.end,
  )
}

function observeTargetCancellation(node, { ast, add }) {
  if (node.expression.getText(ast) !== 'state.pendingActionDraft = undefined') return
  const name = owner(node)
  if (name === 'handlePlayerTargetSelect')
    add('target-cancel', node.end, '\nglobalThis.__battleGameTargetCancel?.(state, draft);\n')
  if (name === 'handleEnemyTargetSelect') {
    add(
      'enemy-target-draft',
      node.getStart(ast),
      'const __battleCancelledDraft = state.pendingActionDraft;\n',
    )
    add(
      'enemy-target-cancel',
      node.end,
      "\nglobalThis.__battleGameTargetCancel?.(state, __battleCancelledDraft, 'enemy');\n",
    )
  }
}

function observeBattleSystem(node, hooks) {
  if (ts.isFunctionDeclaration(node)) return observeBattleLifecycle(node, hooks)
  if (ts.isCallExpression(node)) return observeCommand(node, hooks)
  const { ast, add } = hooks
  if (ts.isExpressionStatement(node)) {
    observeTargetCancellation(node, hooks)
    if (
      ts.isPostfixUnaryExpression(node.expression) &&
      node.expression.operator === ts.SyntaxKind.PlusPlusToken &&
      node.expression.operand.getText(ast) === 'state.currentActionIndex' &&
      owner(node) === 'tickPerformAction'
    ) {
      add(
        'actionComplete',
        node.end,
        '\nglobalThis.__battleGameActionComplete?.(state, gs, res.playerRoles);\n',
      )
    }
  }
  if (
    ts.isForOfStatement(node) &&
    owner(node) === 'tickActionFollowup' &&
    node.expression.getText(ast) === 'friendDeathEffects.commands'
  ) {
    add(
      'casualty-effect-before',
      node.getStart(ast),
      'const __battleCasualtyBefore = globalThis.__battleGameCasualtyEffect?.(state, res.playerRoles, idx);\n',
    )
    add(
      'casualty-effect-after',
      node.end,
      '\nglobalThis.__battleGameCasualtyEffect?.(state, res.playerRoles, idx, __battleCasualtyBefore);\n',
    )
  }
}

function observeSettlement(node, { ast, add }) {
  if (ts.isFunctionDeclaration(node) && node.name?.text === 'buildBattleWonSettlement')
    add(
      'settlement',
      node.body.getStart(ast) + 1,
      '\nglobalThis.__battleGameSettlement?.(gs, state);\n',
    )
}

function observeCleanup(node, { add }) {
  if (ts.isFunctionDeclaration(node) && node.name?.text === 'finalizeBattleCleanup')
    add('terminal', node.body.end - 1, '\nglobalThis.__battleGameTerminal?.(gs, outcome);\n')
}

function observeCoopFallback(node, { ast, add }) {
  if (
    owner(node) === 'performCoopMagic' &&
    ts.isExpressionStatement(node) &&
    node.getText(ast) ===
      'performAttack(state, actor, target, bus, playerRoles, battleEffectIndex)' &&
    ts.isIfStatement(node.parent.parent) &&
    node.parent.parent.expression.getText(ast) === 'actor && !actor.isEnemy'
  )
    add(
      'coop-fallback',
      node.end,
      '\nglobalThis.__battleGameCoopFallback?.(state, actor, target);\n',
    )
}

function observePortrait(node, { ast, add }) {
  if (ts.isFunctionDeclaration(node) && node.name?.text === 'drawPlayerInfoBox')
    add('portrait-parameter', node.parameters.at(-1).end, ', __battlePortrait?')
  if (
    ts.isIfStatement(node) &&
    owner(node) === 'drawPlayerInfoBox' &&
    node.expression.getText(ast) === 'face' &&
    node.thenStatement.getText(ast) === 'blitPortrait(fb, face, x - 2, y - 4, view.faceColor)'
  ) {
    add(
      'portrait-before',
      node.thenStatement.getStart(ast),
      '{\nconst __battleReadFace = globalThis.__battleEvidence?.captureIndexedPortrait(__battlePortrait?.slot, view.hp, fb, face, x - 2, y - 4, __battlePortrait?.colors);\n',
    )
    add('portrait-after', node.thenStatement.end, '\n__battleReadFace?.();\n}\n')
  }
}

function observeDialogueDraw(node, { ast, add, visualCall }) {
  const name = owner(node)
  if (
    name === 'drawDialogBox' &&
    ts.isExpressionStatement(node) &&
    ts.isCallExpression(node.expression)
  ) {
    const call = node.expression
    if (call.expression.getText(ast) === 'drawTextLine') {
      const text = call.arguments[1].getText(ast)
      visualCall(
        'dialogue-line',
        node,
        'dialogueText',
        `state, ${text}, ${text === 'state.titleText'}`,
      )
    }
    if (call.getText(ast) === 'blitSprite(fb, portrait, pos.x, pos.y)')
      visualCall(
        'dialogue-portrait',
        node,
        'dialoguePortrait',
        'state, state.portraitIcon, pos.x, pos.y, portrait.width, portrait.height',
      )
  }
  if (name === 'drawNarrationDialog' && ts.isFunctionDeclaration(node))
    add(
      'dialogue-narration',
      node.body.end - 1,
      '\nglobalThis.__battleEvidence?.dialogueText(state, text);\n',
    )
}

function observeBattleScene(node, { ast, add, visualCall }) {
  if (ts.isMethodDeclaration(node) && node.name.getText(ast) === 'draw') {
    add(
      'frame-begin',
      node.body.getStart(ast) + 1,
      '\nglobalThis.__battleGameFrame?.(state, gs);\n',
    )
    add('frame-end', node.body.end - 1, '\nglobalThis.__battleEvidence?.endFrame();\n')
  }
  if (ts.isExpressionStatement(node) && ts.isCallExpression(node.expression)) {
    const call = node.expression
    if (call.expression.getText(ast) === 'this.floatingNums.emit')
      add('number-target', call.arguments.end, ', cmd.target')
    if (
      node.getText(ast) === 'current.set(buf)' &&
      ts.findAncestor(node, ts.isMethodDeclaration)?.name.getText(ast) === 'applySummonFade'
    )
      add(
        'trance-fade-composited',
        node.end,
        "\nif (summon?.spriteKey === '') globalThis.__battleEvidence?.appearanceTransitionDrawn(this.summonFadeApplied + 1, 72);\n",
      )
    if (call.expression.getText(ast) === 'drawBattleSettlement')
      visualCall(
        'settlement-draw',
        node,
        'settlementDrawn',
        'settlement.screens[settlement.index].kind',
      )
    if (call.expression.getText(ast) === 'drawDialogBox') {
      const box = call.arguments[1]?.getText(ast)
      assert(['gs.dialogBox', 'gs.dialogBoxKept'].includes(box), 'Game dialogue draw source drift')
      visualCall(
        'dialogue-slot',
        node,
        'dialogueDrawn',
        `${box}, ${box}.style, ${box}.phase, ${box === 'gs.dialogBox'}, 'game:drawDialogBox'`,
      )
    }
  }
  if (
    ts.isCallExpression(node) &&
    node.getText(ast) ===
      "drawBattleMagicOverlay(fb, { kind: 'magic', ...blit }, assets.magicSprites)"
  )
    add('background-magic-draw', node.arguments.end, ', true')
  if (
    ts.isIfStatement(node) &&
    node.expression.getText(ast) === 'frame' &&
    node.thenStatement.getText(ast) === 'blitFrame(fb, frame, summon.pos.x, summon.pos.y)'
  ) {
    const draw = node.thenStatement
    add('summon-draw-begin', draw.getStart(ast), '{\n')
    add(
      'summon-draw-end',
      draw.end,
      '\nglobalThis.__battleEvidence?.summonDrawn(summon.pos.x, summon.pos.y, god.frames[summon.frame] === frame ? summon.frame : 0);\n}',
    )
  }
}

function observeOverlay(node, { ast, add, anchors }) {
  if (ts.isFunctionDeclaration(node) && node.name?.text === 'blitFrame')
    add(
      'overlay-blit-parameter',
      node.parameters.at(-1).end,
      ', __battleMagicChunk?: number, __battleBackground = false, __battlePhysical = false',
    )
  if (ts.isFunctionDeclaration(node) && node.name?.text === 'drawBattleMagicOverlay')
    add(
      'magic-overlay-background-parameter',
      node.parameters.at(-1).end,
      ', __battleBackground = false',
    )
  if (
    ts.isVariableStatement(node) &&
    owner(node) === 'drawBattleMagicOverlay' &&
    node.getText(ast) === 'const sprite = magicSprites?.get(overlay.spriteChunk)'
  )
    anchors['magic-overlay-resource'] = (anchors['magic-overlay-resource'] ?? 0) + 1
  if (
    ts.isCallExpression(node) &&
    owner(node) === 'drawBattleEffectOverlay' &&
    node.getText(ast) === 'blitFrame(fb, sprite, overlay.frameIdx, overlay.x, overlay.y)'
  )
    add('physical-overlay-argument', node.arguments.end, ', undefined, false, true')
  if (
    ts.isCallExpression(node) &&
    owner(node) === 'drawBattleMagicOverlay' &&
    node.getText(ast) === 'blitFrame(fb, sprite, overlay.frameIdx, overlay.x, overlay.y)'
  )
    add('magic-overlay-argument', node.arguments.end, ', overlay.spriteChunk, __battleBackground')
  if (
    ts.isForStatement(node) &&
    ts.isFunctionDeclaration(node.parent.parent) &&
    owner(node) === 'blitFrame' &&
    node.statement.getText(ast).includes('fb.writePixel(baseX + px, baseY + py,')
  )
    add(
      'magic-overlay-draw',
      node.end,
      '\nif (__battleMagicChunk !== undefined && !__battleBackground) globalThis.__battleEvidence?.magicOverlayDrawn(baseX + (frame.width >> 1), baseY + frame.height, frameIdx, __battleMagicChunk);\n' +
        'if (__battlePhysical) globalThis.__battleEvidence?.physicalOverlayDrawn(baseX + (frame.width >> 1), baseY + frame.height, frameIdx);\n',
    )
}

function observeFighters(node, { ast, anchors, visualCall }) {
  if (owner(node) !== 'drawBattleSprites') return
  if (ts.isVariableDeclaration(node) && node.name.getText(ast) === 'frame') {
    assert.match(
      node.initializer?.getText(ast) ?? '',
      /^sprite\.frames\[frameIdx\]\s*\?\?\s*sprite\.frames\[0\]!?$/,
      'Game fighter frame selection changed',
    )
    anchors['fighter-frame-selection'] = (anchors['fighter-frame-selection'] ?? 0) + 1
  }
  if (ts.isExpressionStatement(node) && ts.isCallExpression(node.expression)) {
    const call = node.expression
    const item = call.arguments[0]
    if (
      call.expression.getText(ast) === 'items.push' &&
      item &&
      ts.isObjectLiteralExpression(item) &&
      item.properties.some(
        (prop) => ts.isShorthandPropertyAssignment(prop) && prop.name.text === 'frame',
      )
    ) {
      const itemText = item.getText(ast)
      // The selected frame object tells us whether the renderer used the resource fallback.
      const frameIndex = 'sprite.frames[frameIdx] === frame ? frameIdx : 0'
      if (itemText.includes('enemyShakeX'))
        visualCall(
          'enemy-draw-identity',
          node,
          'labelFighter',
          `items.at(-1), 'enemy', i, isFading, ${frameIndex}`,
        )
      if (itemText.includes('playerShakeY'))
        visualCall(
          'player-draw-identity',
          node,
          'labelFighter',
          `items.at(-1), 'player', i, false, ${frameIndex}, p.spriteNumOverride ?? role.spriteNumInBattle`,
        )
    }
  }
  if (ts.isIfStatement(node) && node.expression.getText(ast) === 'it.fadeStep >= 0')
    visualCall('fighter-draw', node, 'fighterDrawn', 'it')
}

function observePlayerPanels(node, { ast, add, visualCall }) {
  if (
    owner(node) === 'drawPlayerInfoBoxes' &&
    ts.isExpressionStatement(node) &&
    ts.isCallExpression(node.expression) &&
    node.expression.expression.getText(ast) === 'drawPlayerInfoBox'
  ) {
    visualCall('panel-draw', node, 'panelDrawn', 'i')
    add(
      'portrait-arguments',
      node.expression.arguments.at(-1).end,
      ', { slot: i, colors: gs.palette?.colors }',
    )
  }
}

function observeFloatingNumbers(node, { ast, add, visualCall }) {
  if (ts.isMethodDeclaration(node) && node.name.getText(ast) === 'emit')
    add('number-parameter', node.parameters.end, ', __battleTarget')
  if (ts.isExpressionStatement(node) && ts.isCallExpression(node.expression)) {
    const call = node.expression.expression.getText(ast)
    if (call === 'this.nums.push')
      visualCall(
        'number-identity',
        node,
        'labelNumber',
        'this.nums.at(-1), __battleTarget.kind, __battleTarget.idx',
      )
    if (call === 'drawNumber')
      visualCall(
        'number-draw',
        node,
        'numberDrawn',
        'n, n.value, n.color, n.x + NLENGTH * 6, n.y - age, age',
      )
  }
}

/** Guarded observation-only edits exist only in this test Vite server's module responses. */
export function instrumentGameBattle(source, file) {
  const producer = producers.get(file)
  assert(producer || gameRandomTargets.includes(file), `unexpected Q2 Game source ${file}`)
  assert(!/__battle(?:Game|Evidence)/.test(source), 'Game source was instrumented twice')
  if (!producer) return instrumentBattleRandomDraws(source, file)
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)
  const edits = [],
    anchors = {}
  const add = (name, at, text, end = at) => {
    anchors[name] = (anchors[name] ?? 0) + 1
    edits.push({ at, end, text })
  }
  const wrapFinally = (node, name, text) => {
    assert(node.body && ts.isBlock(node.body), `${name} body changed`)
    add(name, node.body.getStart(ast) + 1, '\ntry {\n')
    edits.push({ at: node.body.end - 1, end: node.body.end - 1, text: `\n} finally { ${text} }\n` })
  }
  const visualCall = (name, node, method, args = '') =>
    add(name, node.end, `\nglobalThis.__battleEvidence?.${method}(${args});\n`)

  const hooks = { ast, add, anchors, wrapFinally, visualCall }
  const visit = (node) => {
    producer.observe(node, hooks)
    ts.forEachChild(node, visit)
  }
  visit(ast)

  const { expected } = producer
  assert.deepEqual(
    anchors,
    typeof expected === 'function' ? expected(ast) : expected,
    'Q2 Game native observation boundary census changed',
  )
  let code = source
  for (const edit of edits.sort((a, b) => b.at - a.at))
    code = code.slice(0, edit.at) + edit.text + code.slice(edit.end)
  assert.equal(
    ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true).parseDiagnostics.length,
    0,
  )
  if (file === gameSystemTarget || file === gameCoopTarget) {
    const ruleDraws = instrumentBattleRandomDraws(code, file)
    return { code: ruleDraws.code, anchors: { ...anchors, ...ruleDraws.anchors } }
  }
  return { code, anchors }
}

export function gameBattlePlugin() {
  // Target IDs are repository-relative, with a leading slash. The Vite module
  // may also carry a cache query. A matching suffix alone can be another checkout.
  const targets = new Map(
    GAME_BATTLE_TARGETS.map((file) => [
      fileURLToPath(new URL(`../..${file}`, import.meta.url)).replaceAll('\\', '/'),
      file,
    ]),
  )
  return {
    apply: 'serve',
    name: 'isolated-q2-game-battle-observation',
    enforce: 'pre',
    transform(source, id) {
      const normalized = id.replaceAll('\\', '/').split('?')[0]
      const target = targets.get(normalized)
      if (!target) return null
      return { code: instrumentGameBattle(source, target).code, map: null }
    },
  }
}
