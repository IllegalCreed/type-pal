import assert from 'node:assert/strict'
import ts from 'typescript'
import { instrumentBattleRandomDraws } from './battle-random-instrumentation.mjs'

export const REFORGE_BATTLE_TARGETS = [
  'packages/reforge/src/battle-trial-session.ts',
  'packages/reforge/src/battle-trial-host.ts',
  'packages/reforge/src/battle/battle-session.ts',
  'packages/reforge/src/battle/battle-ui.ts',
  'packages/reforge/src/audio/sfx.ts',
  'packages/reforge/src/battle/present-battle.ts',
  'packages/reforge/src/battle/battle-core.ts',
  'packages/reforge/src/battle/enemy-hook-runtime.ts',
  'packages/reforge/src/dialog/dialog-box.ts',
  'packages/reforge/src/battle/battle-command-selection.ts',
  'packages/reforge/src/battle/battle-settlement-presentation.ts',
]

function observeSfx(node, ast, source, add, evidenceCall) {
  if (ts.isFunctionDeclaration(node) && node.name?.text === 'browserAdapter')
    add('audio-cue-map', node.getStart(ast), 'const __battleAudioCues = new WeakMap();\n')
  if (
    ts.isMethodDeclaration(node) &&
    node.name.getText(ast) === 'play' &&
    node.parameters[0]?.name.getText(ast) === 'asset'
  ) {
    assert(node.body, 'SfxPlayer.play has no body')
    add(
      'audio-request',
      node.body.getStart(ast) + 1,
      "\nconst __battleAudioCueId = globalThis.__battleEvidence?.audioRequested(asset, 'reforge:SfxPlayer.play');\n",
    )
  }
  if (ts.isExpressionStatement(node) && source === 'source = this.adapter.play(buffer, ended)')
    // The original onended callback identifies this native play call across the adapter boundary.
    add(
      'audio-cue-link',
      node.getStart(ast),
      'if (__battleAudioCueId !== undefined) __battleAudioCues.set(ended, { cueId: __battleAudioCueId, assetId: asset });\n',
    )
  if (
    ts.isExpressionStatement(node) &&
    source === 'source.start()' &&
    ts.findAncestor(node, ts.isMethodDeclaration)?.parameters[1]?.name.getText(ast) === 'onended'
  )
    add(
      'audio-start',
      node.end,
      `\nconst __battleAudioCue = __battleAudioCues.get(onended);
if (__battleAudioCue) ${evidenceCall('audioStarted', "__battleAudioCue.cueId, __battleAudioCue.assetId, source.buffer, context, 'reforge:browserAdapter.play:AudioBufferSourceNode.start'")}`,
    )
  if (
    ts.isReturnStatement(node) &&
    source === 'return decoded' &&
    ts.findAncestor(node, ts.isMethodDeclaration)?.name.getText(ast) === 'ensureDecoded'
  )
    add(
      'audio-decoded',
      node.getStart(ast),
      evidenceCall(
        'audioDecoded',
        "asset, decoded, record.path, 'reforge:SfxPlayer.ensureDecoded:decode'",
      ),
    )
}

function observeTargetCancel(node, ast, add, call) {
  if (
    !ts.isIfStatement(node) ||
    node.expression.getText(ast) !== "pressed.has('Escape')" ||
    !ts.isBlock(node.thenStatement)
  )
    return
  const method = ts.findAncestor(node, ts.isMethodDeclaration)?.name.getText(ast)
  if (method !== 'advanceAllyTarget' && method !== 'advanceEnemyTarget') return
  const ally = method === 'advanceAllyTarget'
  const side = ally ? 'ally' : 'enemy'
  const { statements } = node.thenStatement
  const first = statements[0]
  const exit = statements.at(-1)
  const hasCancelStart =
    first &&
    (ally
      ? ts.isExpressionStatement(first) && first.getText(ast) === "this.targetSide = 'enemy'"
      : ts.isIfStatement(first) && first.expression.getText(ast) === 'this.pendingThrowItem')
  assert(hasCancelStart, `${side} target cancel producer changed`)
  assert(
    exit && ts.isReturnStatement(exit) && !exit.expression,
    `${side} target cancel must return before confirmation`,
  )
  const otherAction = ally ? 'this.pendingItemId' : 'this.pendingCoop || this.pendingThrowItem'
  const nextPhase = ally ? 'skill' : 'menu'
  const target = ally ? 'this.targetIndex % count' : 'alive[this.targetIndex % alive.length]'
  add(
    `${side}-target-draft`,
    node.thenStatement.getStart(ast) + 1,
    `\nconst __battleCancelledSkill = (${otherAction}) ? null : this.pendingSkillId;\n`,
  )
  add(
    `${side}-target-cancel`,
    exit.getStart(ast),
    `\nif (__battleCancelledSkill && this.currentPhase === '${nextPhase}') {\n${call('targetCancel', `sel, '${side}', ${target}, __battleCancelledSkill`)} }\n`,
  )
}

function observeTrialSettlement(node, ast, add, call) {
  if (ts.isExpressionStatement(node) && node.getText(ast) === 'this.pageDrawn = false') {
    add('settlement-consumed', node.end, `\n${call('settlementInput', 'false')}`)
    return
  }
  if (
    !ts.isReturnStatement(node) ||
    !node.expression ||
    !ts.isBinaryExpression(node.expression) ||
    node.expression.operatorToken.kind !== ts.SyntaxKind.AmpersandAmpersandToken ||
    ts.findAncestor(node, ts.isMethodDeclaration)?.name.getText(ast) !== 'acceptPageInput'
  )
    return
  const { left, right } = node.expression
  assert.equal(left.getText(ast), 'this.elapsedMs >= SETTLEMENT_CONFIRM_MIN_MS')
  assert.equal(right.getText(ast), "(pressed.has(' ') || pressed.has('Enter'))")
  // Only the trial branch reaches the key check, after its own clock permits input.
  add(
    'settlement-key-begin',
    right.getStart(ast),
    '(globalThis.__battleHarness.settlementInput(this.pageDrawn), ',
  )
  add('settlement-key-end', right.end, ')')
}

/** Serve-only hooks at existing producers. Normal mode never replaces a native expression. */
export function instrumentReforgeBattle(code, file, counter = 'none') {
  assert(['none', 'double-herb'].includes(counter), `unknown battle counter: ${counter}`)
  if (!REFORGE_BATTLE_TARGETS.includes(file)) return { code, anchors: {} }
  assert(
    !/globalThis\.__battle(?:Harness|Evidence)\b/.test(code),
    'Reforge source was instrumented twice',
  )
  const isCore = file.endsWith('/battle/battle-core.ts')
  const isBattleUi = file.endsWith('/battle/battle-ui.ts')
  const isSfx = file.endsWith('/audio/sfx.ts')
  const isBattleScene = file.endsWith('/battle/present-battle.ts')
  const isDialogBox = file.endsWith('/dialog/dialog-box.ts')
  const isCommandSelection = file.endsWith('/battle/battle-command-selection.ts')
  const isSettlement = file.endsWith('/battle/battle-settlement-presentation.ts')
  const isEnemyHookRuntime = file.endsWith('/battle/enemy-hook-runtime.ts')
  const ast = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true)
  assert.equal(ast.parseDiagnostics.length, 0, `unparseable source: ${file}`)
  const edits = []
  const anchors = {}
  const add = (name, at, text) => {
    anchors[name] = (anchors[name] ?? 0) + 1
    edits.push({ at, text })
  }
  const call = (method, args) => `globalThis.__battleHarness.${method}(${args});\n`
  const evidenceCall = (method, args = '') => `globalThis.__battleEvidence?.${method}(${args});\n`
  const visit = (node) => {
    const source = node.getText(ast)
    if (isSettlement) observeTrialSettlement(node, ast, add, call)
    if (isCommandSelection) observeTargetCancel(node, ast, add, call)
    if (
      isEnemyHookRuntime &&
      ts.isCallExpression(node) &&
      node.expression.getText(ast) === 'evalAiCond'
    ) {
      assert.equal(node.arguments.length, 3, 'enemy hook condition arguments changed')
      const [condition, view, rng] = node.arguments
      assert.deepEqual(
        [condition.getText(ast), view.getText(ast), rng.getText(ast)],
        ['transition.cond', 'buildAiView(state, enemy)', 'rng'],
      )
      // evalAiCond calls this port only for a live chance condition, including nested conditions.
      add(
        'enemy-hook-chance-before',
        rng.getStart(ast),
        "() => { globalThis.__battleEvidence?.markRandom('battle-script-chance'); return ",
      )
      add('enemy-hook-chance-after', rng.end, '(); }')
    }
    if (isDialogBox) {
      const method = ts.findAncestor(node, ts.isMethodDeclaration)?.name.getText(ast)
      if (ts.isMethodDeclaration(node) && node.name.getText(ast) === 'advance') {
        add(
          'dialogue-confirm-before',
          node.body.getStart(ast) + 1,
          '\nconst __battleDialogBefore = this.observe(); try {\n',
        )
        add(
          'dialogue-confirm-after',
          node.body.end - 1,
          `\n} finally { ${call('dialogueConfirm', '__battleDialogBefore, this.observe()')} }\n`,
        )
      }
      if (ts.isExpressionStatement(node) && method === 'render') {
        if (source === 'this.renderSlot(slotId, r, isActive, nowMs)')
          add(
            'dialogue-slot',
            node.end,
            `\n${evidenceCall('dialogueDrawn', "r, slotId, isActive ? this.observeSlot(slotId, r).phase : 'retained', isActive, 'reforge:DialogBox.renderSlot', r.visibleText")}\n`,
          )
      }
      if (
        ts.isExpressionStatement(node) &&
        method === 'renderSlot' &&
        source === 'this.ctx.drawImage(portraitImg, px, py)'
      )
        add(
          'dialogue-portrait',
          node.end,
          `\n${evidenceCall('dialoguePortrait', 'r, cue.portrait.asset, px, py, portraitImg.width, portraitImg.height')}\n`,
        )
    }
    if (
      isBattleUi &&
      ts.isExpressionStatement(node) &&
      ts.isCallExpression(node.expression) &&
      node.expression.expression.getText(ast) === 'ctx.drawImage' &&
      ts.findAncestor(node, ts.isFunctionDeclaration)?.name?.text === 'drawPlayerInfoBox' &&
      node.expression.arguments[1]?.getText(ast) === 'x - 2' &&
      node.expression.arguments[2]?.getText(ast) === 'y - 4'
    ) {
      add(
        'portrait-before',
        node.getStart(ast),
        'const __battleReadFace = globalThis.__battleEvidence?.captureCanvasPortrait(slot, p.hp, ctx, face, x - 2, y - 4);\n',
      )
      add('portrait-after', node.end, '\n__battleReadFace?.();\n')
    }
    if (
      isCore &&
      ts.isIfStatement(node) &&
      ['!canAct(p.status)', 'dead ? p.status.puppet <= 0 : !canAct(p.status)'].includes(
        node.expression.getText(ast),
      ) &&
      ts.isBlock(node.parent) &&
      ts.isFunctionDeclaration(node.parent.parent) &&
      node.parent.parent.name?.text === 'performPlayerAction'
    ) {
      assert(ts.isBlock(node.thenStatement), 'incapacitated action guard lost its block')
      const exit = node.thenStatement.statements.at(-1)
      assert(exit && ts.isReturnStatement(exit), 'incapacitated action no longer returns')
      const observation = call('incapacitated', 'idx')
      add(
        'incapacitated',
        exit.getStart(ast),
        node.expression.getText(ast) === '!canAct(p.status)'
          ? observation
          : `if (!dead) {${observation}}`,
      )
    }
    if (
      isCore &&
      ts.isExpressionStatement(node) &&
      source === 'applyCasualtyBranchEffects(target, effects)' &&
      ts.findAncestor(node, ts.isFunctionDeclaration)?.name?.text === 'completeCasualtyEffects'
    ) {
      add(
        'casualty-effect-before',
        node.getStart(ast),
        'const __battleCasualtyBefore = globalThis.__battleHarness.casualtyEffect(s, target);\n',
      )
      add(
        'casualty-effect-after',
        node.end,
        `\n${call('casualtyEffect', 's, target, __battleCasualtyBefore')}`,
      )
    }
    if (file.endsWith('/battle-trial-session.ts')) {
      if (ts.isVariableStatement(node) && source.includes('const { world, players, items,'))
        add('prepared', node.end, `\n${call('prepared', 'prepared')}`)
      if (ts.isReturnStatement(node) && source.startsWith('return settleBattleVictory('))
        add('settled', node.getStart(ast), call('settled', ''))
    }
    if (file.endsWith('/battle-trial-host.ts') && ts.isCallExpression(node)) {
      if (node.expression.getText(ast) === 'createBattleTrialSession') {
        const hooks = node.arguments[3]
        assert(ts.isObjectLiteralExpression(hooks), 'trial hooks are no longer an object')
        add(
          'seeded-input',
          hooks.getStart(ast) + 1,
          '\nrng: () => globalThis.__battleHarness.random(),',
        )
      }
      if (node.expression.getText(ast) === 'finishBattleWorldState') {
        assert(ts.isExpressionStatement(node.parent), 'world commit is no longer a statement')
        add('finished', node.parent.end, `\n${call('finish', 'result, world')}`)
      }
    }
    if (file.endsWith('/battle/battle-session.ts')) {
      if (ts.isConstructorDeclaration(node))
        add(
          'constructed',
          node.body.end - 1,
          call('constructed', 'this.state, this.selection.view'),
        )
      if (ts.isMethodDeclaration(node) && node.name.getText(ast) === 'tick') {
        add('tick-begin', node.body.getStart(ast) + 1, '\ntry {\n')
        add(
          'tick-end',
          node.body.end - 1,
          `\n} finally { ${call('observe', "this.state, this.selection.view, this.state.phase === 'selectAction' && this.sessionUi !== 'acting' ? this.nextSelecting() : undefined, this.assets.dialogBox?.observe()")} }\n`,
        )
      }
      if (ts.isMethodDeclaration(node) && node.name.getText(ast) === 'render') {
        add(
          'frame-begin',
          node.body.getStart(ast) + 1,
          `\n${call('beginFrame', "this.state, this.nowMs, this.actionPresentation.active, this.state.phase === 'selectAction' && this.sessionUi !== 'acting' && this.nextSelecting() !== undefined && !this.assets.dialogBox?.active")}`,
        )
        add('frame-end', node.body.end - 1, `\n${evidenceCall('endFrame')}\n`)
      }
      if (
        ts.isIfStatement(node) &&
        node.expression.getText(ast) === 'transition' &&
        source.includes('enemies.push(')
      )
        add(
          'enemy-draw-identity',
          node.end,
          `\n${evidenceCall('labelFighter', "enemies.at(-1), 'enemy', i, e.hp <= 0 && !dyingNow")}\n`,
        )
      if (ts.isExpressionStatement(node) && ts.isCallExpression(node.expression)) {
        const name = node.expression.expression.getText(ast)
        if (source === 'players.push(draw)')
          add(
            'player-draw-identity',
            node.end,
            `\n${evidenceCall('labelFighter', "draw, 'player', i, false, undefined, appearance.definition.id")}`,
          )
        if (source === 'this.sceneFade.render(ctx, source, scene, worldScale, trance.fade.step)') {
          add(
            'trance-fade-composited',
            node.end,
            `\n${evidenceCall('appearanceTransitionDrawn', 'trance.fade.step, trance.fade.total, trance.idx, sourcePlayer, trance.oldDefinitionId')}`,
          )
        }
        if (name === 'this.selection.advance')
          add('selection-context', node.getStart(ast), call('selectionContext', 'context'))
        if (
          source === 'ctx.drawImage(img, dx, dy)' &&
          ts.isForOfStatement(node.parent.parent) &&
          node.parent.parent.expression.getText(ast) === 'this.overlays'
        )
          add(
            'physical-overlay-draw',
            node.end,
            `\nif (o.sheet === 'effect') ${evidenceCall('physicalOverlayDrawn', 'dx + Math.floor(f.width / 2), dy + f.height, o.frameIdx')}\n`,
          )
        if (
          source === 'renderBattleScene(ctx, scene, worldScale)' &&
          ts.findAncestor(node, ts.isMethodDeclaration)?.name.getText(ast) === 'renderInner'
        ) {
          // Inserting between "else" and "if" would detach the fallback painter.
          let sceneBranch = node
          while (
            ts.isIfStatement(sceneBranch.parent) &&
            sceneBranch.parent.elseStatement === sceneBranch
          )
            sceneBranch = sceneBranch.parent
          add(
            'magic-overlay-resources',
            sceneBranch.getStart(ast),
            evidenceCall('labelMagicOverlays', 'scene.depthOverlays, this.assets.fireSprites'),
          )
        }
        if (name === 'this.floats.push' && source.includes('num: value'))
          add(
            'number-identity',
            node.end,
            `\n${evidenceCall('labelNumber', 'this.floats.at(-1), t.side, t.idx')}\n`,
          )
        if (name === 'drawNumber' && source === 'drawNumber(ctx, f.num, f.x, f.y - age, nums)')
          add(
            'number-draw',
            node.end,
            `\n${evidenceCall('numberDrawn', 'f, f.num, f.tone, f.x, f.y - age, age')}\n`,
          )
        if (source === 'ctx.drawImage(img, dx, dy)') {
          const enclosing = node.parent.parent
          const fades =
            ts.isIfStatement(enclosing) && enclosing.expression.getText(ast) === 'summonShow > 0'
          add(
            fades ? 'summon-fade-draw' : 'summon-full-draw',
            node.end,
            `\nif (o.sheet === 'summon') { ${evidenceCall('summonDrawn', 'o.x, o.y, o.frameIdx')} }\n`,
          )
        }
        if (name === 'drawPlayerInfoBox')
          add('panel-draw', node.end, `\n${evidenceCall('panelDrawn', 'i')}\n`)
        if (name === 'drawSettlementScreen') {
          add('settlement-draw-begin', node.getStart(ast), '{\n')
          add(
            'settlement-draw-end',
            node.end,
            `\n${evidenceCall('settlementDrawn', 'settlementScreen.kind')}\n}\n`,
          )
        }
      }
      if (ts.isPropertyAssignment(node) && node.name.getText(ast) === 'submit') {
        const fn = node.initializer
        assert(ts.isArrowFunction(fn) && ts.isCallExpression(fn.body), 'selection submit drift')
        assert.equal(fn.body.getText(ast), 'this.state.pendingActions.set(playerIndex, action)')
        add('command-begin', fn.body.getStart(ast), '{ const result = ')
        add(
          'command-end',
          fn.body.end,
          `; ${call('command', 'playerIndex, action')} return result; }`,
        )
      }
      if (ts.isExpressionStatement(node) && source === 'stepBattle(s, this.rng)') {
        add('action-before', node.getStart(ast), call('beforeStep', 's, this.nowMs'))
        const mutation =
          counter === 'double-herb'
            ? "if (s.lastAction?.side === 'player' && s.lastAction.kind === 'item' && s.lastAction.itemId === '99') { const extra = s.inventory.find(entry => entry.itemId === '99'); if (extra && extra.count > 0) extra.count--; }\n"
            : ''
        add('action-after', node.end, `\n${mutation}${call('afterStep', 's')}`)
      }
    }
    if (
      isBattleScene &&
      ts.isVariableStatement(node) &&
      source === 'const f = draw.sprite.frames[draw.frame] ?? draw.sprite.frames[0]'
    ) {
      // Use the real selected sprite frame, including the renderer's slot-zero fallback.
      add(
        'fighter-frame-choice',
        node.end,
        '\nconst __battleFrameIndex = f === draw.sprite.frames[draw.frame] ? draw.frame : 0;\n',
      )
    }
    if (
      isBattleScene &&
      ts.isExpressionStatement(node) &&
      source ===
        'ctx.drawImage(img, Math.round(d.draw.x - f.width / 2), Math.round(d.draw.y - f.height))'
    ) {
      const [, dx, dy] = node.expression.arguments
      add(
        'magic-overlay-draw',
        node.end,
        `\n${evidenceCall('magicOverlayDrawn', `${dx.getText(ast)} + Math.floor(f.width / 2), ${dy.getText(ast)} + f.height, f === d.draw.sprite.frames[d.draw.frame] ? d.draw.frame : 0, d.draw`)}`,
      )
    }
    if (
      isBattleScene &&
      ts.isIfStatement(node) &&
      node.expression.getText(ast) === 'alpha < 1' &&
      source.includes('ctx.drawImage(img, dx, dy)')
    )
      add(
        'fighter-draw',
        node.end,
        `\n${evidenceCall('fighterDrawn', 'draw, __battleFrameIndex')}\n`,
      )
    if (isSfx) observeSfx(node, ast, source, add, evidenceCall)
    ts.forEachChild(node, visit)
  }
  visit(ast)
  const hasCasualtyEffects =
    isCore &&
    ast.statements.some(
      (node) => ts.isFunctionDeclaration(node) && node.name?.text === 'completeCasualtyEffects',
    )
  const expected = file.endsWith('/battle-trial-session.ts')
    ? ['prepared', 'settled']
    : file.endsWith('/battle-trial-host.ts')
      ? ['seeded-input', 'finished']
      : isSfx
        ? ['audio-cue-map', 'audio-request', 'audio-cue-link', 'audio-start', 'audio-decoded']
        : isBattleScene
          ? ['fighter-frame-choice', 'fighter-draw', 'magic-overlay-draw']
          : isBattleUi
            ? ['portrait-before', 'portrait-after']
            : isDialogBox
              ? [
                  'dialogue-confirm-before',
                  'dialogue-confirm-after',
                  'dialogue-slot',
                  'dialogue-portrait',
                ]
              : isCore
                ? [
                    'incapacitated',
                    ...(hasCasualtyEffects
                      ? ['casualty-effect-before', 'casualty-effect-after']
                      : []),
                  ]
                : isCommandSelection
                  ? [
                      'ally-target-draft',
                      'ally-target-cancel',
                      'enemy-target-draft',
                      'enemy-target-cancel',
                    ]
                  : [
                      'constructed',
                      'tick-begin',
                      'tick-end',
                      'frame-begin',
                      'frame-end',
                      'enemy-draw-identity',
                      'player-draw-identity',
                      'trance-fade-composited',
                      'magic-overlay-resources',
                      'physical-overlay-draw',
                      'number-identity',
                      'number-draw',
                      'summon-fade-draw',
                      'summon-full-draw',
                      'panel-draw',
                      'settlement-draw-begin',
                      'settlement-draw-end',
                      'command-begin',
                      'command-end',
                      'selection-context',
                      'action-before',
                      'action-after',
                    ]
  const expectedForSource = isEnemyHookRuntime
    ? ['enemy-hook-chance-before', 'enemy-hook-chance-after']
    : isSettlement
      ? ['settlement-key-begin', 'settlement-key-end', 'settlement-consumed']
      : expected
  assert.deepEqual(
    Object.keys(anchors).sort(),
    expectedForSource.sort(),
    `battle producer drift: ${file}`,
  )
  for (const count of Object.values(anchors))
    assert.equal(count, 1, `unexpected battle producer count: ${file}`)
  for (const edit of edits.sort((a, b) => b.at - a.at))
    code = code.slice(0, edit.at) + edit.text + code.slice(edit.at)
  const output = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true)
  assert.equal(output.parseDiagnostics.length, 0, `invalid instrumented source: ${file}`)
  if (isCore) {
    const random = instrumentBattleRandomDraws(code, file)
    return { code: random.code, anchors: { ...anchors, ...random.anchors } }
  }
  return { code, anchors }
}
