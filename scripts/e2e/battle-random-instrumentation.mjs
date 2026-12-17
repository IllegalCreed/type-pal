import assert from 'node:assert/strict'
import ts from 'typescript'

const gameStrike = {
  'rng.rangeInclusive(1, 2)': 'strike-bonus',
  'rng.rangeInclusive(0, 5)': 'strike-critical',
  'rng.rangeInclusive(0, 11)': 'strike-hero-critical',
  'rng.rangeFloat(1, 1.125)': 'strike-variance',
  'state.rng.rangeInclusive(0, 16)': 'enemy-block',
  'state.rng.rangeInclusive(0, 2)': 'enemy-attack-bonus',
  'state.rng.rangeInclusive(0, 1)': 'enemy-damage-bonus',
  'state.rng.rangeInclusive(1, 10)': 'enemy-equivalent-item',
  'state.rng.rangeInclusive(1, 100)': 'enemy-equivalent-poison-resist',
}
const reforgeStrike = {
  2: 'strike-bonus',
  6: 'strike-critical',
  12: 'strike-hero-critical',
  0.125: 'strike-variance',
}
const reforgeEnemy = {
  17: 'enemy-block',
  3: 'enemy-attack-bonus',
  2: 'enemy-damage-bonus',
}

function observeGameSettlement({ ast, mark, node, owner, expression }) {
  if (owner === 'applyHiddenExpGrowth' && expression === 'rng.rangeInclusive(1, 2)') {
    const loop = ts.findAncestor(node, ts.isForOfStatement)
    assert.equal(loop?.initializer.getText(ast), 'const p', 'Game hidden growth pool')
    // Use the actor stat name shared with Reforge. The original label differs for three pools.
    mark(node, 'hidden-growth', {
      pool: "({ magic: 'magicAttack', dexterity: 'speed', fleeRate: 'luck' }[p.label] ?? p.label)",
    })
  }
}

function observeReforgeSettlement({ ast, mark, node, owner, expression }) {
  if (owner === 'applyHiddenExp' && expression === 'rollGrowth(rng, 1, 2)') {
    const loop = ts.findAncestor(node, ts.isForOfStatement)
    assert.equal(loop?.initializer.getText(ast), 'const k', 'Reforge hidden growth pool')
    mark(node, 'hidden-growth', { pool: 'k' })
  }
}

function observeGameTurn({ ast, mark, node, owner, expression }) {
  if (owner === 'tickSelectAction' && expression === 'jitter(baseDex)') {
    const extra = ts.isConditionalExpression(node.parent)
    mark(node, 'queue-dexterity', {
      queue: `{ turn: state.turn + 1, side: 'enemy', slot: i, speed: baseDex, extra: ${extra} }`,
    })
  }
  if (owner === 'tickSelectAction' && expression === 'jitter(dex)')
    mark(node, 'queue-dexterity', {
      queue: "{ turn: state.turn + 1, side: 'player', slot: i, speed: dex, extra: false }",
    })
  if (owner === 'resolveConfusedAttack' && expression === 'state.rng.range(0, pool.length)')
    mark(node, 'player-confusion-target')
  if (owner === 'performBattleAction' && expression === 'state.rng.rangeInclusive(2, 3)') {
    const pool = node.parent.arguments?.[0]?.getText(ast)
    if (pool === "'rgHealthExp'") mark(node, 'attack-growth')
    if (pool === "'rgMagicExp'") mark(node, 'cast-growth')
  }
}

function observeGameStrike({ mark, node, owner, expression }) {
  if (Object.hasOwn(gameStrike, expression)) mark(node, gameStrike[expression])
  if (owner === 'performAttack' && expression === 'state.rng.rangeInclusive(0, 5)')
    mark(node, 'group-strike-critical')
}

function observeGameCooperation({ ast, mark, node, owner, expression }) {
  if (
    owner === 'performCoopMagic' &&
    expression === 'state.rng.rangeInclusive(2, 3)' &&
    ts.findAncestor(node, ts.isIfStatement)?.expression.getText(ast) === 'gs'
  ) {
    mark(node, 'attack-growth')
  }
}

function observeGameEnemyChoice({ mark, node, owner, expression }) {
  if (owner !== 'decideEnemyAction') return
  if (expression === 'rng.rangeInclusive(0, party.length - 1)')
    mark(node, 'enemy-target', { when: 'party.length > 1 && ' })
  if (expression === 'rng.rangeInclusive(0, slots.length - 1)')
    mark(node, 'enemy-confusion-target', { when: 'slots.length > 1 && ' })
  if (expression === 'rng.range(0, 10)') mark(node, 'enemy-magic-choice')
}

function observeGameMagic({ mark, node, owner, expression }) {
  if (owner === 'applyMagicDamage' && expression === 'state.rng.next()')
    mark(node, 'spell-damage-variance', {
      target: "{ turn: state.turn + 1, side: 'enemy', slot: idx }",
    })
  if (owner === 'rollAutoDefend' && expression === 'state.rng.range(0, 3)')
    mark(node, 'enemy-magic-block')
  if (owner === 'applyEnemyMagicDamage' && expression === 'state.rng.next()')
    mark(node, 'enemy-magic-damage-float')
}

function observeGameBattleEffect({ ast, mark, node, owner, expression }) {
  if (owner !== 'dispatchBattleOpcode') return
  const opcode = ts.findAncestor(node, ts.isCaseClause)?.expression.getText(ast)
  if (opcode === 'OP_POISON_PLAYER' && expression === 'state.rng.rangeInclusive(1, 100)')
    mark(node, 'player-poison-resistance')
  if (opcode === 'OP_APPLY_POISON' && expression === 'state.rng.rangeInclusive(0, 9)')
    mark(node, 'poison-resistance', {
      target: "{ turn: state.turn + 1, side: 'enemy', slot: enemyIdx }",
    })
  if (opcode === 'OP_SET_ENEMY_STATUS' && expression === 'state.rng.rangeInclusive(0, 9)')
    mark(node, 'status-resistance', {
      target: "{ turn: state.turn + 1, side: 'enemy', slot: sel.idx }",
    })
  if (opcode === 'OP_THROW_WEAPON' && expression === 'state.rng.rangeInclusive(0, 3)')
    mark(node, 'throw-weapon-strength')
}

function observeGameJump({ ast, mark, legacy, node, owner, expression }) {
  if (owner !== 'applyRawOpcode') return
  const opcode = ts.findAncestor(node, ts.isCaseClause)?.expression.getText(ast)
  if (opcode === 'OP_JUMP_BY_RATE') {
    if (expression === 'battleRng.rangeInclusive(1, 100)') mark(node, 'battle-script-chance')
    if (
      expression === 'Math.random()' &&
      ts.findAncestor(node, ts.isIfStatement)?.expression.getText(ast) ===
        'Math.floor(Math.random() * 100) + 1 >= rate'
    )
      legacy.chance = true
  }
}

function observeReforgeQueue(ast, mark, node) {
  let entry = node.parent
  while (entry && !ts.isPropertyAssignment(entry)) entry = entry.parent
  const name = entry?.name.getText(ast)
  if (name === 'dex' || name === 'dex2') {
    const isPlayer = entry.initializer.getText(ast).startsWith('Math.trunc(dex *')
    mark(node, 'queue-dexterity', {
      queue: `{ turn: s.turn, side: '${isPlayer ? 'player' : 'enemy'}', slot: i, speed: ${isPlayer ? 'dex' : 'base'}, extra: ${name === 'dex2'} }`,
    })
  }
}

function observeReforgeAttack({ mark, node, owner }, multiplier) {
  if (owner === 'resolvePlayerAttackHit' && Object.hasOwn(reforgeStrike, multiplier))
    mark(node, reforgeStrike[multiplier])
  if (owner === 'performAttackAll' && multiplier === '6') mark(node, 'group-strike-critical')
  if (owner === 'performPlayerAction' && multiplier === 'pool.length')
    mark(node, 'player-confusion-target')
  if (owner === 'performEnemyAction' && Object.hasOwn(reforgeEnemy, multiplier))
    mark(node, reforgeEnemy[multiplier])
  if (owner === 'recordPlayerSpellGrowth' && multiplier === '2') mark(node, 'cast-growth')
  if (
    (owner === 'recordPlayerAttackGrowth' || owner === 'performPlayerAction') &&
    multiplier === '2'
  )
    mark(node, 'attack-growth')
}

function observeReforgeChoice({ ast, mark, node, owner }, multiplier) {
  if (
    owner === 'decideEnemyAction' &&
    node.parent.getText(ast).startsWith('Math.min(0.999999999, rng()')
  )
    mark(node, 'enemy-confusion-target', { when: 'upper > 0 && ' })
  if (owner === 'sampleLivePlayerSlot') mark(node, 'enemy-target')
  if (owner === 'decideEnemyAction' && multiplier === '100') mark(node, 'enemy-magic-choice')
  if (
    owner === 'executeCasualtyScript' &&
    multiplier === '100' &&
    ts.findAncestor(node, ts.isIfStatement)?.expression.getText(ast) ===
      '1 + Math.floor(rng() * 100) >= gate.chance'
  )
    mark(node, 'battle-script-chance')
}

function observeEnemyEffect({ ast, mark, node, owner }, multiplier) {
  if (owner === 'applyEnemySkill') {
    if (multiplier === '3') mark(node, 'enemy-magic-block')
    if (multiplier === '0.1') mark(node, 'enemy-magic-damage-float')
    if (
      multiplier === '100' &&
      ts.findAncestor(node, ts.isCaseClause)?.expression.getText(ast) === "'gate'"
    )
      mark(node, 'battle-script-chance')
  }
  if (owner === 'applyEnemyEquivItem' && multiplier === '10') mark(node, 'enemy-equivalent-item')
  if (owner === 'applyEnemyEquivItem' && multiplier === '100') {
    const guard = ts.findAncestor(node, ts.isIfStatement)
    if (guard && ts.isReturnStatement(guard.thenStatement))
      mark(node, 'enemy-equivalent-poison-resist')
    if (guard && ts.isContinueStatement(guard.thenStatement)) mark(node, 'player-poison-resistance')
  }
  if (owner === 'passesPlayerPoisonResistance' && multiplier === '100')
    mark(node, 'player-poison-resistance')
}

function observePlayerEffect({ ast, mark, node, owner }, multiplier) {
  if ((owner === 'dealSkillDamage' || owner === 'performCoopMagic') && multiplier === '0.1')
    mark(node, 'spell-damage-variance', {
      target: "{ turn: s.turn, side: 'enemy', slot: ti }",
    })
  if (owner === 'applyPlayerSkillEffects') {
    const effect = ts.findAncestor(node, ts.isCaseClause)?.expression.getText(ast)
    if (effect === "'gate'" && multiplier === '100') mark(node, 'battle-script-chance')
    if (effect === "'applyStatus'" && multiplier === '10')
      mark(node, 'status-resistance', {
        target: "{ turn: s.turn, side: 'enemy', slot: ti }",
      })
  }
}

function observeThrow({ ast, mark, node }, multiplier) {
  const effect = ts.findAncestor(node, ts.isCaseClause)?.expression.getText(ast)
  if (effect === "'applyStatus'" && multiplier === '10')
    mark(node, 'status-resistance', {
      target: "{ turn: s.turn, side: 'enemy', slot: enemyIdx }",
    })
  if (multiplier === '0.1')
    mark(node, 'spell-damage-variance', {
      target: "{ turn: s.turn, side: 'enemy', slot: enemyIdx }",
    })
  const declaration = ts.findAncestor(node, ts.isVariableDeclaration)
  if (
    declaration?.name.getText(ast) === 'value' &&
    declaration.initializer?.getText(ast).includes('effect.strength.multiplier.min')
  )
    mark(node, 'throw-weapon-strength')
}

function observePoisonSource({ ast, mark, legacy, node, owner, expression }) {
  if (
    ['performThrow', 'applyPlayerSkillEffects'].includes(owner) &&
    node.expression.getText(ast) === 'applyEnemyPoisonEffect' &&
    node.arguments[3]?.getText(ast) === 'rng'
  ) {
    // Preserve the shared poison rule's actual sample and attach the calling slot.
    const slot = owner === 'performThrow' ? 'enemyIdx' : 'ti'
    mark(node.arguments[3], 'poison-resistance', {
      target: `{ turn: s.turn, side: 'enemy', slot: ${slot} }`,
      wrapRng: true,
    })
  }
  if (
    owner === 'applyEnemyEquivItem' &&
    expression === 'applyPoisonToPlayer(p, Number(eff.poisonId), s.poisonDefs)' &&
    ts.findAncestor(node, ts.isIfStatement)?.expression.getText(ast) ===
      "eff.kind === 'applyPoison'"
  )
    legacy.equivalent = true
}

function observeReforgeBattle(call) {
  const { ast, node, owner, expression, mark } = call
  if (expression !== 'rng()' && expression !== '_rng()') return observePoisonSource(call)
  const parent = node.parent
  const multiplier =
    ts.isBinaryExpression(parent) &&
    parent.left === node &&
    parent.operatorToken.kind === ts.SyntaxKind.AsteriskToken
      ? parent.right.getText(ast)
      : undefined

  if (owner === 'stepBattle') return observeReforgeQueue(ast, mark, node)
  if (owner === 'performThrow') return observeThrow(call, multiplier)
  observeReforgeAttack(call, multiplier)
  observeReforgeChoice(call, multiplier)
  observeEnemyEffect(call, multiplier)
  observePlayerEffect(call, multiplier)
}

function reforgeAnchors(ast, legacy) {
  return {
    ...Object.fromEntries(
      [...Object.values(reforgeStrike), ...Object.values(reforgeEnemy)].map((name) => [name, 1]),
    ),
    'queue-dexterity': 3,
    'group-strike-critical': 1,
    'player-confusion-target': 1,
    'enemy-confusion-target': 2,
    'enemy-target': 2,
    'enemy-magic-choice': 1,
    'enemy-magic-block': 1,
    'enemy-magic-damage-float': 1,
    'enemy-equivalent-item': 1,
    'enemy-equivalent-poison-resist': 1,
    ...(legacy.equivalent ? {} : { 'player-poison-resistance': 1 }),
    'battle-script-chance': 3,
    'status-resistance': 2,
    'poison-resistance': 2,
    'spell-damage-variance': 3,
    'throw-weapon-strength': 1,
    'cast-growth': 1,
    // Old runtime captured for comparison had separate group and single attack growth callers.
    'attack-growth': ast.statements.some(
      (node) => ts.isFunctionDeclaration(node) && node.name?.text === 'recordPlayerAttackGrowth',
    )
      ? 1
      : 2,
  }
}

function randomProducer(file, ast, legacy) {
  // A replay of an old source can lack a poison or script draw. The
  // matching producer must see that exact old branch to change its expected count.
  if (file.endsWith('/battle-progression.ts'))
    return { observe: observeGameSettlement, expected: () => ({ 'hidden-growth': 1 }) }
  if (file.endsWith('/rewards.ts'))
    return { observe: observeReforgeSettlement, expected: () => ({ 'hidden-growth': 1 }) }
  if (file.endsWith('/battle-system.ts'))
    return {
      observe: observeGameTurn,
      expected: () => ({
        'queue-dexterity': 3,
        'attack-growth': 1,
        'cast-growth': 1,
        'player-confusion-target': 1,
      }),
    }
  if (file.endsWith('/actions/attack.ts'))
    return {
      observe: observeGameStrike,
      expected: () => ({
        ...Object.fromEntries(Object.values(gameStrike).map((name) => [name, 1])),
        'group-strike-critical': 1,
      }),
    }
  if (file.endsWith('/actions/coop-magic.ts'))
    return { observe: observeGameCooperation, expected: () => ({ 'attack-growth': 1 }) }
  if (file.endsWith('/enemy-ai.ts'))
    return {
      observe: observeGameEnemyChoice,
      expected: () => ({
        'enemy-target': 2,
        'enemy-magic-choice': 1,
        'enemy-confusion-target': 2,
      }),
    }
  if (file.endsWith('/magic-damage.ts'))
    return {
      observe: observeGameMagic,
      expected: () => ({
        'spell-damage-variance': 1,
        'enemy-magic-block': 2,
        'enemy-magic-damage-float': 1,
      }),
    }
  if (file.endsWith('/battle-opcodes.ts'))
    return {
      observe: observeGameBattleEffect,
      expected: () => ({
        'player-poison-resistance': 1,
        'poison-resistance': 1,
        'status-resistance': 1,
        'throw-weapon-strength': 1,
      }),
    }
  if (file.endsWith('/event-system.ts'))
    return {
      observe: observeGameJump,
      expected: () => (legacy.chance ? {} : { 'battle-script-chance': 1 }),
    }
  if (file.endsWith('/battle-core.ts'))
    return { observe: observeReforgeBattle, expected: () => reforgeAnchors(ast, legacy) }
  throw new Error(`unrecognized battle RNG source: ${file}`)
}

/** Annotate the actual RNG call, retaining native short circuits and evaluation order. */
export function instrumentBattleRandomDraws(source, file) {
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)
  const edits = [],
    anchors = {}

  const legacy = { chance: false, equivalent: false }
  const producer = randomProducer(file, ast, legacy)
  const mark = (node, purpose, { queue, target, when = '', wrapRng = false, pool } = {}) => {
    const tag = pool ? `'${purpose}-' + ${pool}` : `'${purpose}'`
    anchors[purpose] = (anchors[purpose] ?? 0) + 1
    const metadata = target ? `, undefined, ${target}` : queue ? `, ${queue}` : ''
    edits.push(
      {
        at: node.getStart(ast),
        text: `${wrapRng ? '() => ' : ''}(${when}globalThis.__battleEvidence?.markRandom(${tag}${metadata}), `,
      },
      { at: node.end, text: wrapRng ? '())' : ')' },
    )
  }
  const visit = (node, owner = '') => {
    if (ts.isFunctionDeclaration(node)) owner = node.name?.text
    if (ts.isCallExpression(node))
      producer.observe({ ast, mark, legacy, node, owner, expression: node.getText(ast) })
    ts.forEachChild(node, (child) => visit(child, owner))
  }
  visit(ast)
  const expected = producer.expected()
  assert.deepEqual(anchors, expected, `battle RNG boundaries changed: ${file}`)
  let code = source
  for (const edit of edits.sort((a, b) => b.at - a.at))
    code = code.slice(0, edit.at) + edit.text + code.slice(edit.at)
  assert.equal(
    ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true).parseDiagnostics.length,
    0,
  )
  return { code, anchors }
}
