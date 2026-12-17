import { createSeedableRng } from '../../packages/game/src/core/rng.ts'
import { runBattleTrial } from '../../packages/reforge/src/battle-trial-host.ts'
import { battleTrialRevision } from '../../packages/reforge/src/battle-trial-prepare.ts'
import { httpSource } from '../../packages/reforge/src/file-source.ts'
import { loadCurrentProjectFrom } from '../../packages/reforge/src/project-loader.ts'
import { assertProjectSaveReadable } from '../../packages/reforge/src/project-save-state.ts'

const invariant = (condition, message) => {
  if (!condition) throw new Error(message)
}
const activeStatuses = (status) =>
  Object.fromEntries(Object.entries(status).filter(([, rounds]) => rounds > 0))
const poisonFields = (entries) => {
  // Sort a copy for comparison. Duplicate slots must remain visible to the trace validator.
  const poisons = entries.map(({ poisonId }) => poisonId).sort((a, b) => a - b)
  return poisons.length ? { poisons } : {}
}
const clone = (value) => structuredClone(value)

let scenario
let project
let nativeState
let world
let selection
let selectingSlot
let usableMenu
let throwableMenu
// The stepBattle callbacks bracket a single synchronous core call. Publication consumes
// its inputs before BattleSession clears lastAction and starts the animation.
let pendingStep
let visualAction
let activeDialogue
let terminal
let sessionReady = false
let settlementCount = 0
let settlementReady = false
let commandCount = 0
let targetCancels = 0
let seeded
let failure
const controller = new AbortController()

function partyLabel(player) {
  const declared = scenario.party.find((member) => member.actorId === player.actorTemplateId)
  invariant(declared, `undeclared battle player ${player.actorTemplateId}`)
  return declared.id
}
function enemyLabel(slot) {
  const declared = scenario.enemies.find((enemy) => enemy.slot === slot)
  invariant(declared, `undeclared battle enemy slot ${slot}`)
  return declared.id
}

function snapshot(persistent = false) {
  invariant(nativeState && world, 'battle snapshot precedes prepared state')
  return {
    players: nativeState.players.map((player, slot) => {
      const character = world.party.find((member) => member.id === player.roleId)
      invariant(character, `battle player ${player.roleId} lost its world identity`)
      const statuses = persistent
        ? Object.fromEntries(
            (character.extraStatuses ?? [])
              .filter((entry) => entry.turns > 0)
              .map((entry) => [entry.status, entry.turns]),
          )
        : activeStatuses(player.status)
      // Trial completion retains the same equipment; native grants are separate from durations.
      for (const name of player.grantedStatuses) statuses[name] = 32760
      return {
        id: partyLabel(player),
        slot,
        hp: persistent ? character.hp : player.hp,
        maxHP: persistent ? character.maxHP : player.maxHp,
        mp: persistent ? character.mp : player.mp,
        maxMP: persistent ? character.maxMP : player.maxMp,
        level: character.level,
        exp: character.exp,
        statuses,
        ...poisonFields(persistent ? (character.poisons ?? []) : player.poisons),
      }
    }),
    enemies: Array.from({ length: 5 }, (_, slot) => {
      const enemy = nativeState.enemies[slot]
      if (!enemy) return null
      return {
        id: enemyLabel(slot),
        slot,
        templateId: enemy.def.id,
        hp: enemy.hp,
        maxHP: enemy.def.stats.health,
        alive: enemy.hp > 0,
        statuses: activeStatuses(enemy.status),
        ...poisonFields(enemy.poisons),
      }
    }),
    inventory: (persistent ? world.inventory : nativeState.inventory)
      .filter((entry) => entry.count > 0)
      .map(({ itemId, count }) => ({ itemId, count })),
    money: persistent ? world.money : Math.max(0, nativeState.money + nativeState.moneyDelta),
  }
}

function nativePoisons(state) {
  return [
    ...state.players.flatMap((unit, partySlot) =>
      unit.poisons.map(({ poisonId, tickIndex }) => ({ partySlot, poisonId, tickIndex })),
    ),
    ...state.enemies.flatMap((unit, enemySlot) =>
      (unit?.poisons ?? []).map(({ poisonId, tickIndex }) => ({ enemySlot, poisonId, tickIndex })),
    ),
  ]
}

function actionTarget(index, action, skillId) {
  if (action.kind === 'pass' || action.kind === 'defend') return { targetId: null }
  const enemy = action.side === 'enemy'
  const target =
    action.kind === 'item'
      ? nativeState.items[action.itemId]?.use?.target
      : action.kind === 'throw'
        ? nativeState.items[action.itemId]?.throw?.target
        : skillId === undefined
          ? undefined
          : nativeState.skills[skillId]?.target
  const sweep = action.kind === 'attack' && !enemy && nativeState.players[index].attackAll
  if (target === 'allAllies' || target === 'allEnemies' || sweep) {
    // The skill's allies are relative to its caster, not to the party.
    const affectsPlayers = (target === 'allAllies') !== enemy
    return { targetId: null, targetSide: affectsPlayers ? 'player' : 'enemy' }
  }
  // The menu omits the ally slot for self-casts and solo one-ally commands.
  const implicit = target === 'self' || (target === 'oneAlly' && nativeState.players.length === 1)
  const allySlot = enemy
    ? action.targetPlayerIdx
    : (action.targetAllyIdx ?? (implicit ? index : undefined))
  const targetId =
    allySlot === undefined
      ? enemyLabel(action.targetEnemyIdx)
      : partyLabel(nativeState.players[allySlot])
  return { targetId }
}

function semanticAction(index, action) {
  const isEnemy = action.side === 'enemy'
  const player = !isEnemy && nativeState.players[index]
  const kind = action.kind === 'attackMate' ? 'attack-mate' : action.kind
  invariant(
    ['attack', 'attack-mate', 'item', 'defend', 'cast', 'coop', 'throw', 'pass'].includes(kind),
    `unsupported Reforge action ${kind}`,
  )
  const skillId = action.skillId ?? (kind === 'coop' ? player.cooperativeMagicSkillId : undefined)
  invariant(kind !== 'coop' || skillId, 'Reforge co-op action lacks its native skill ID')
  const target = actionTarget(index, action, skillId)
  return {
    turn: nativeState.turn,
    actorId: isEnemy ? enemyLabel(index) : partyLabel(player),
    ...(isEnemy ? { actorSide: 'enemy' } : {}),
    kind,
    ...target,
    ...(kind === 'item' || kind === 'throw' ? { itemId: action.itemId } : {}),
    ...(kind === 'cast' || kind === 'coop' ? { skillId } : {}),
  }
}

const evidence = () => {
  invariant(globalThis.__battleEvidence, 'factual battle observer was not installed')
  return globalThis.__battleEvidence
}

function passReason(state, slot, action, playersBefore) {
  if (!action) return { inaction: 'incapacitated' }
  if (action.kind !== 'pass') return {}
  const isEnemy = action.side === 'enemy'
  const unit = (isEnemy ? state.enemies : state.players)[slot]
  invariant(unit.hp > 0, 'Q2 Reforge pass lacks a native reason')
  if (unit.status.sleep > 0 || unit.status.paralyzed > 0) return { inaction: 'incapacitated' }
  if (!isEnemy && state.coopThisTurn) return { inaction: 'cooperative-action' }
  if (unit.status.confused > 0) return { inaction: 'confusion' }
  invariant(
    isEnemy &&
      !unit.def.ai.rules?.length &&
      unit.fallback?.action.kind === 'pass' &&
      unit.fallback.chancePercent === 100 &&
      playersBefore.some(({ hp }) => hp > 0),
    'Q2 Reforge pass lacks a native reason',
  )
  return { inaction: 'scripted-pass', scriptedPass: { fallback: clone(unit.fallback) } }
}

function recordAction(state, before) {
  const action = state.lastAction
  const { incapacitatedSlot } = before
  if (!action && incapacitatedSlot === undefined) return
  const isEnemy = action?.side === 'enemy'
  const slot = action?.idx ?? incapacitatedSlot
  const guardSlot = isEnemy
    ? action.targetPlayerIdx
    : action?.kind === 'attackMate'
      ? action.targetAllyIdx
      : slot
  const pass = passReason(state, slot, action, before.snapshot.players)
  const executed = action
    ? semanticAction(slot, action)
    : {
        turn: state.turn,
        actorId: partyLabel(state.players[slot]),
        kind: 'pass',
        targetId: null,
      }
  if (action) visualAction = executed
  evidence().action({
    ...executed,
    before: before.snapshot,
    after: snapshot(),
    guard: {
      before: before.guards[guardSlot] ?? false,
      after: state.players[guardSlot]?.defending ?? false,
    },
    native: {
      lastAction: action ? JSON.parse(JSON.stringify(action)) : null,
      actionLog: state.log.slice(before.logStart),
      ...pass,
      ...(!isEnemy
        ? {
            growthBefore: before.growth[slot],
            growthAfter: { ...state.players[slot].hiddenCounts },
          }
        : {}),
    },
    source: action
      ? 'BattleSession:stepBattle:before-lastAction-consumption'
      : 'performPlayerAction:incapacitated-return',
  })
}

const harness = {
  engine: 'reforge',
  ready: false,
  async launch(input) {
    invariant(harness.ready && !scenario, 'one configured battle per fresh browser page')
    invariant(input && Array.isArray(input.party) && Array.isArray(input.enemies), 'missing setup')
    scenario = clone(input)
    seeded = createSeedableRng(scenario.seed)
    const sourceToken = await assertProjectSaveReadable(project.source)
    const revision = await battleTrialRevision(project)
    // The trial host owns the resource preparation. The driver polls read() for failures.
    void runBattleTrial(project, scenario.reforge.config, {
      signal: controller.signal,
      sourceToken,
      revision,
      onRestart: () => {
        throw new Error('foundation runs require a fresh page')
      },
    })
      .then(() => {
        invariant(
          terminal,
          `trial host ended without a battle result: ${document.querySelector('[role="alert"]')?.textContent ?? document.querySelector('[role="status"]')?.textContent}`,
        )
      })
      .catch((error) => {
        failure = String(error)
        evidence().fail(error)
      })
  },
  random() {
    invariant(seeded, 'battle RNG used before the declared fixture was launched')
    const value = seeded.next()
    evidence().random(value, 'createBattleTrialSession:rng:mulberry32.next')
    return value
  },
  prepared(prepared) {
    invariant(scenario && !world, 'duplicate or unconfigured trial preparation')
    world = prepared.world
  },
  constructed(state, view) {
    nativeState = state
    selection = view
    sessionReady = true
    evidence().start(snapshot(), 'BattleSession:constructor:committed')
  },
  observe(state, view, currentSelectingSlot, dialogue) {
    nativeState = state
    selection = view
    selectingSlot = currentSelectingSlot
    activeDialogue = dialogue
  },
  selectionContext(context) {
    usableMenu = context.usableItems.map(({ itemId }) => ({ itemId }))
    throwableMenu = context.throwableItems.map(({ itemId }) => ({ itemId }))
  },
  beginFrame(state, clockMs, animating, selecting) {
    if (!sessionReady || terminal) return
    evidence().beginFrame('reforge:BattleSession.render', {
      clockMs,
      phase: state.phase,
      turn: state.turn,
      selecting,
      animation:
        animating && visualAction
          ? {
              actorId: visualAction.actorId,
              kind: visualAction.kind,
              targetId: visualAction.targetId,
            }
          : null,
    })
  },
  command(playerIndex, action) {
    commandCount++
    evidence().command({
      ...semanticAction(playerIndex, action),
      source: 'BattleCommandSelection:submit:pendingActions.set',
    })
  },
  dialogueConfirm(before, after) {
    if (!before || !sessionReady || terminal) return
    evidence().presentation({
      kind: 'battle-dialogue-confirm',
      source: 'reforge:DialogBox.advance',
      payload: {
        turn: nativeState.turn,
        slot: before.slot,
        before: before.phase,
        after: after?.phase ?? null,
        cue: before.cueIndex,
        page: before.pageIndex,
        nextCue: after?.cueIndex ?? null,
        nextPage: after?.pageIndex ?? null,
      },
    })
  },
  casualtyEffect(state, target, before) {
    if (state !== nativeState || !sessionReady || terminal) return
    const current = { hp: target.hp, attack: target.attackStrength }
    if (!before) return current
    evidence().presentation({
      kind: 'battle-casualty-effect',
      source: 'reforge:completeCasualtyEffects:apply',
      payload: { turn: state.turn, targetId: partyLabel(target), before, after: current },
    })
  },
  targetCancel(playerIndex, side, targetIndex, skillId) {
    if (!sessionReady || terminal) return
    targetCancels++
    evidence().presentation({
      kind: 'target-cancel',
      source:
        side === 'enemy'
          ? 'reforge:BattleCommandSelection.advance:target-to-menu'
          : 'reforge:BattleCommandSelection.advance:target-to-skill',
      payload: {
        turn: nativeState.turn,
        actorId: partyLabel(nativeState.players[playerIndex]),
        targetId:
          side === 'enemy' ? enemyLabel(targetIndex) : partyLabel(nativeState.players[targetIndex]),
        skillId,
        commandCount,
        pending: nativeState.pendingActions.has(playerIndex),
        state: snapshot(),
      },
    })
  },
  beforeStep(state, clockMs) {
    nativeState = state
    pendingStep = {
      turn: state.turn,
      clockMs,
      snapshot: snapshot(),
      guards: state.players.map(({ defending }) => defending),
      growth: state.players.map(({ hiddenCounts }) => ({ ...hiddenCounts })),
      logStart: state.log.length,
      poisons: state.actionQueue.length ? undefined : nativePoisons(state),
    }
  },
  incapacitated(slot) {
    invariant(
      pendingStep.incapacitatedSlot === undefined,
      'two incapacitated actors in one core step',
    )
    pendingStep.incapacitatedSlot = slot
  },
  afterStep(state) {
    nativeState = state
    const before = pendingStep
    pendingStep = undefined
    if (state.turn === before.turn + 1) {
      evidence().round({
        turn: before.turn,
        clockMs: before.clockMs,
        before: before.snapshot,
        after: snapshot(),
        native: { poisonsBefore: before.poisons, poisonsAfter: nativePoisons(state) },
        source: 'BattleSession:stepBattle:round-ended',
      })
      return
    }
    recordAction(state, before)
  },
  settlementInput(allowed) {
    settlementReady = allowed
  },
  settled() {
    settlementCount++
  },
  finish(result, committedWorld) {
    invariant(committedWorld === world && !terminal, 'unexpected or repeated trial world commit')
    terminal = { result, settlementCount, after: snapshot(true) }
    evidence().terminal({ ...terminal, source: 'finishBattleWorldState:trial:committed' })
  },
  read() {
    const selecting = nativeState?.players[selectingSlot]
    const nativeEquipmentStatuses = nativeState?.players.flatMap((player) =>
      player.grantedStatuses.map((name) => ({
        playerId: partyLabel(player),
        name,
        source: 'reforge:BattlePlayerState.grantedStatuses',
      })),
    )
    return {
      engine: 'reforge',
      ready: harness.ready,
      busy: !sessionReady || Boolean(terminal),
      phase: nativeState?.phase,
      turn: nativeState?.turn,
      selection: clone(selection),
      selectingPlayerId: selecting ? partyLabel(selecting) : undefined,
      skillMenu:
        selection?.phase === 'skill' && selecting
          ? {
              cursor: selection.skillIndex,
              items: selecting.skills.map((skillId) => {
                const skill = nativeState.skills[skillId]
                return {
                  skillId,
                  disabled: !skill || selecting.mp < (skill.cost.mp ?? 0),
                }
              }),
            }
          : null,
      ...(selection?.phase === 'item' && selecting
        ? { itemMenu: { cursor: selection.itemIndex, items: usableMenu } }
        : {}),
      ...(selection?.phase === 'throwItem' && selecting
        ? { throwMenu: { cursor: selection.itemIndex, items: throwableMenu } }
        : {}),
      targetCancels,
      ...(nativeEquipmentStatuses?.length ? { nativeEquipmentStatuses } : {}),
      commands: commandCount,
      nativePlayers: nativeState
        ? nativeState.players.map((player, slot) => {
            const character = world.party.find((member) => member.id === player.roleId)
            return {
              id: partyLabel(player),
              slot,
              equipment: ['head', 'cloak', 'body', 'weapon', 'feet', 'accessory'].map((key) =>
                Number(character.equipment[key] ?? 0),
              ),
              attackStrength: player.attackStrength,
              defense: player.defense,
              magicStrength: player.magicStrength,
              dexterity: player.baseDexterity,
              fleeRate: player.fleeRate,
              attackAll: Number(Boolean(player.attackAll)),
            }
          })
        : [],
      // Re-read the committed party after finishBattleWorldState. The battle state still
      // holds the pre-recovery pools and does not include victory rewards.
      snapshot: nativeState ? snapshot(Boolean(terminal)) : undefined,
      terminal: clone(terminal),
      failure,
      canConfirmDialogue: activeDialogue?.phase === 'waiting-input' && !terminal,
      canConfirmSettlement: settlementReady && !activeDialogue && !terminal,
    }
  },
}
globalThis.__battleHarness = harness

try {
  const source = httpSource('/projects/pal')
  await assertProjectSaveReadable(source)
  project = await loadCurrentProjectFrom(source)
  invariant(project.manifest.id === 'pal', 'foundation loader returned another project')
  harness.ready = true
} catch (error) {
  failure = String(error)
  evidence().fail(error)
  throw error
}

window.addEventListener('pagehide', () => controller.abort(), { once: true })
