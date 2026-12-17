import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { sha256 } from '../browser-journey.mjs'
import { inspectClearedDialogueFrames } from '../rendered-dialogue-comparison.mjs'
import { checkWorldDialoguePixels, decodeWorldDialoguePixels } from '../world-dialogue-pixels.mjs'
import { inspectBaiyuePresentation } from './baiyue-presentation.mjs'
import { inspectPhoenixPresentation } from './compare-phoenix-presentation.mjs'
import { inspectCourtyardPresentation } from './courtyard-presentation.mjs'
import { inspectDaliAltar } from './dali-altar-presentation.mjs'
import { checkDialogue, checkOutsideDialogue, subtitle } from './dialogue.mjs'
import { inspectFireQilin } from './fire-qilin-presentation.mjs'
import { inspectForestInnCoverage, readForestInnCoverage } from './forest-inn-coverage.mjs'
import { inspectGaiLuojiaoPresentation } from './gai-luojiao-presentation.mjs'
import { inspectGoldenToadPresentation } from './golden-toad-presentation.mjs'
import { checkInnPresentation } from './inn-presentation.mjs'
import {
  inspectLinTiannanPresentation,
  readLinTiannanPresentation,
} from './lin-tiannan-presentation.mjs'
import { inspectPoisonLadyPresentation } from './poison-lady-presentation.mjs'
import { compareRainRouteCast } from './rain-route-presentation.mjs'
import { checkBossSources, readBossRecording } from './recording.mjs'
import { checkRingPresentation } from './ring-battle-presentation.mjs'
import { inspectRingOpening } from './ring-opening-presentation.mjs'
import { checkThiefForeground } from './rooftop-presentation.mjs'
import {
  battleOperands,
  battlePartyFor,
  departingPosition,
  entranceSteps,
  gameScene,
  grid,
  initialTrack,
  isBossBattle,
  json,
  observesForeground,
  partyFor,
  readSources,
  returnedPosition,
  returnTrack,
  scenarios,
} from './scenarios.mjs'
import { difference } from './scene-comparison.mjs'
import { cameraAt, worldPosition } from './scene-geometry.mjs'
import { inspectSerialBattles } from './serial-battles.mjs'
import { checkSpiderForeground } from './spider-presentation.mjs'
import { inspectStoneElderAutoPresentation } from './stone-elder-auto-presentation.mjs'
import { inspectStoneElderPresentation } from './stone-elder-presentation.mjs'
import { checkTianPresentation } from './tian-ghost-presentation.mjs'
import { checkTombPresentation } from './tomb-presentation.mjs'
import { inspectTowerFoxPresentation } from './tower-fox-presentation.mjs'
import { inspectTowerMingPresentation } from './tower-ming-presentation.mjs'
import { verifyBossTrace } from './trace.mjs'
import { inspectWoodTaoist } from './wood-taoist-presentation.mjs'
import { compareWorldDialogueCast } from './world-dialogue-coverage.mjs'
import { inspectOutsidePresentation } from './yueru-outside-presentation.mjs'

const [scenario, gamePath, reforgePath] = process.argv.slice(2)
assert(
  Object.hasOwn(scenarios, scenario) && gamePath && reforgePath && process.argv.length === 5,
  'usage: node scripts/e2e/boss-entrances/compare.mjs SCENARIO GAME_REPORT REFORGE_REPORT',
)
const spec = scenarios[scenario]
const source = await readSources(spec)
const linTiannanFacts =
  spec.id === 'shangshu-lin-tiannan'
    ? readLinTiannanPresentation(
        (await json('data/extracted/events/all.json')).segments.flatMap(({ commands }) => commands),
        spec,
      )
    : undefined
const automatic = source.automatic
const forestInn =
  scenario === 'stone-elder-auto'
    ? readForestInnCoverage(
        (await json('data/extracted/events/all.json')).segments.flatMap(({ commands }) => commands),
        spec,
        await json('data/extracted/data/scene/110.json'),
      )
    : undefined
const scriptedStop = source.tian ?? source.scriptedStop ?? automatic
const scriptedDefeat = spec.world.outcome === 'lost'
const earnsRewards = !scriptedStop && !scriptedDefeat
const party = partyFor(spec)
const battleParty = battlePartyFor(spec)
const entrance = spec.entrance
const revisit = spec.revisit
const itemEntrance = spec.sceneRoute?.item
const contactScene = spec.sceneRoute?.checkpoint ?? spec.scene
const checkpointScene = entrance?.scene ?? contactScene
const handoff = spec.world.handoff
const scriptedReturn = spec.world.scriptedReturn
const finale = source.finale
const leavesByScript = Boolean(handoff || scriptedReturn || finale)
const fieldMusic = initialTrack(spec)
const returnMusic = finale ? fieldMusic : returnTrack(spec)
const returnedAt = returnedPosition(spec)
const departureAt = departingPosition(spec)
const approachKey = spec.approach ?? 'ArrowUp'
const exitKey = spec.world.exit ?? 'ArrowDown'
const facing = (key) => key.slice('Arrow'.length).toLowerCase()
const roles = battleParty.map(({ role }) => role)
const totalReward = () => [
  source.nativeEnemies.reduce((sum, enemy) => sum + enemy.exp, source.summonBonus.exp),
  source.nativeEnemies.reduce((sum, enemy) => sum + enemy.cash, source.summonBonus.cash),
]
const mainAction = (action, game) => {
  const kind = game ? (action.type === 'magic' ? 'cast' : action.type) : action.kind
  return {
    kind,
    spell: kind === 'cast' ? String(game ? action.actionId : action.skillId) : null,
    ...(kind === 'item' && { item: String(game ? action.actionId : action.itemId) }),
    target: ['defend', 'pass'].includes(kind)
      ? null
      : game
        ? action.target === -1
          ? null
          : action.target
        : (action.targetEnemyIdx ??
          action.targetAllyIdx ??
          action.targetPlayerIdx ??
          (spec.recovery && kind === 'cast' && action.skillId === spec.recovery.skill ? 0 : null)),
  }
}

async function inspectForegroundRecording(coverage, path, report, dali) {
  if (!coverage || report.profile !== 'capture') return
  const recording = resolve(dirname(path), 'story.webm')
  assert.equal(sha256(await readFile(recording)), report.media.native.sha256)
  const frames = await decodeWorldDialoguePixels(recording)
  const origin = report.media.browser.startedAt
  for (const phase of coverage.filter(({ backdrop }) => backdrop)) {
    phase.pixels = phase.backdrop.spans.map(({ startAtMs, endAtMs }) =>
      checkWorldDialoguePixels(frames, {
        start: (startAtMs - origin) / 1000,
        end: (endAtMs - origin) / 1000,
        minLitFraction: 0.2,
      }),
    )
    const bad = phase.pixels.find(({ status }) => status !== 'passed')
    if (bad)
      phase.issues.push({
        issue: 'recorded-dialogue-background-failed',
        phase: phase.phase,
        ...bad,
      })
  }
  if (dali) {
    dali.rainPixels = dali.rainPictures.map(({ id, startAtMs, endAtMs, ...sampling }) => ({
      id,
      ...sampling,
      ...checkWorldDialoguePixels(frames, {
        ...sampling,
        start: (startAtMs - origin) / 1000,
        end: (endAtMs - origin) / 1000,
      }),
    }))
    for (const failure of dali.rainPixels.filter(({ status }) => status !== 'passed'))
      dali.issues.push({ issue: 'recorded-rain-film-or-street-hidden', ...failure })
  }
}

function checkRouteInputs(report, game) {
  const steps = entranceSteps(spec)
  const revisitRoutes = source.toad
    ? [
        ['revisit-enter', spec.scene, source.toad.steps.into],
        ['revisit-leave', revisit.scene, source.toad.steps.out],
        ['revisit-cave', spec.scene, source.toad.steps.approach],
      ]
    : []
  const routeInputs = [
    ...(entrance
      ? [
          ['entrance', [entrance.key]],
          ['inn-walk', steps.map(({ key }) => key)],
        ]
      : []),
    ...revisitRoutes.map(([phase, , moves]) => [phase, moves.map(({ key }) => key)]),
    ['approach', [approachKey]],
    ...(leavesByScript ? [] : [['exit', [exitKey]]]),
  ]
  assert.deepEqual(
    report.actions.filter((a) => a.kind === 'down').map(({ phase, key }) => [phase, key]),
    routeInputs.flatMap(([phase, keys]) => keys.map((key) => [phase, key])),
    'boss movement order and physical keys',
  )
  if (!leavesByScript) assert.equal(report.actions.at(-1).phase, 'exit', 'final held departure')
  if (spec.interact)
    assert.deepEqual(
      report.actions
        .filter(({ phase }) => phase === 'interact')
        .map(({ kind, key }) => [kind, key]),
      [['press', game ? 'Space' : 'Enter']],
      'one physical interaction after the approach step',
    )
  if (itemEntrance) {
    assert.deepEqual(
      report.actions
        .filter(({ phase }) => phase === 'item-entrance-use')
        .map(({ kind, key }) => [kind, key]),
      [['press', 'Enter']],
      'exactly one physical scene item confirmation',
    )
  }
  if (source.tian) {
    const keys = {
      interact: game ? 'Space' : 'Enter',
      'open-jar-highlight': 'ArrowRight',
      'open-jar-confirm': game ? 'Space' : 'Enter',
    }
    for (const [phase, key] of Object.entries(keys))
      assert.deepEqual(
        report.actions.filter((action) => action.phase === phase).map((action) => action.key),
        [key],
        `one physical press for ${phase}`,
      )
  }
  if (revisit) {
    const confirm = game ? 'Space' : 'Enter'
    for (const [phase, scene] of [
      ['revisit-dialogue', revisit.scene],
      ['before-dialogue', spec.scene],
    ]) {
      const pages = source.toad.pages.filter((page) => page.scene === scene)
      assert.deepEqual(
        report.actions.filter((a) => a.phase === phase).map((a) => [a.kind, a.key]),
        pages.map(() => ['press', confirm]),
        `one physical confirmation per painted page for ${phase}`,
      )
    }
  }
  return { steps, revisitRoutes }
}

async function checkCheckpoint({ run, read, saved }, game, saveHash) {
  const start = entrance?.start ?? revisit?.checkpoint ?? spec.start
  const initialFacing = facing(entrance?.key ?? source.toad?.steps.into[0].key ?? approachKey)
  const {
    scene,
    position,
    facing: direction,
    cash: initialCash,
    inventory,
    party: initialParty,
  } = run.initial.state
  assert.deepEqual(
    [
      scene,
      position,
      direction,
      initialCash,
      inventory,
      initialParty.map(({ id, level, hp, mp }) => [id, level, hp, mp]),
    ],
    [
      checkpointScene,
      start,
      initialFacing,
      0,
      itemEntrance ? [{ itemId: itemEntrance.id, count: 1 }] : (spec.inventory ?? []),
      party.map(({ role, level, hp, mp }) => [role, level, hp, mp]),
    ],
    'initial world does not match the boss checkpoint',
  )
  assert.equal(game ? saved.gs.dwCash : saved.world.money, 0, 'save money')
  const readback = game ? saved : await read(run.slotReadback)
  if (finale) {
    for (const [id, state] of Object.entries(source.preludeStates)) {
      const actual = game
        ? readback.gs.allEventObjects.find(({ id: number }) => `e${number}` === id)?.sState
        : readback.world.script.entityState[spec.scene]?.[id]
      assert.equal(actual, state, `original predecessor ${id}`)
    }
  }
  if (game) {
    assert.equal(gameScene({ scene: checkpointScene }), saved.gs.wNumScene)
    const [x, y] = worldPosition(start)
    assert.deepEqual(saved.gs.party, { x, y, facing: initialFacing }, 'save position')
    assert.deepEqual(
      saved.gs.partyMembers,
      party.map(({ roleId }) => roleId),
    )
    assert.equal(run.slotReadback, saveHash)
    if (source.inn) assert.equal(saved.gs.allEventObjects.find(({ id }) => id === 62)?.sState, 0)
    if (spec.accessory)
      assert.equal(saved.gs.PlayerRolesRuntime.rgwEquipment[5][0], Number(spec.accessory))
    if (revisit) {
      assert.equal(saved.gs.sceneOnEnterIp[gameScene({ scene: revisit.scene })], revisit.hookIp)
      assert.equal(saved.gs.allEventObjects.find(({ id }) => id === 1846)?.sState, 0)
    }
  } else {
    assert.deepEqual(
      saved.position,
      { sceneId: checkpointScene, pos: grid(start), facing: initialFacing },
      'save position',
    )
    assert.deepEqual(readback.position, saved.position, 'loaded boss checkpoint')
    assert.equal(readback.version, saved.version)
    assert.equal(readback.contentVersion, saved.contentVersion)
    assert.deepEqual(readback.world.party, saved.world.party)
    if (source.inn) assert.equal(readback.world.script.entityState[spec.scene]?.e62, 0)
    if (spec.accessory) assert.equal(readback.world.party[0].equipment.accessory, spec.accessory)
    if (revisit) {
      assert.deepEqual(readback.world.script.behaviors.scenes[revisit.scene]?.onEnter, {
        selection: { kind: 'use', value: revisit.hook },
      })
      assert.equal(readback.world.script.entityState[revisit.scene]?.e1846, 0)
    }
  }
  if (spec.sceneRoute?.predecessor) {
    const [visit] = spec.sceneRoute.visits
    if (game) assert.equal(saved.gs.sceneOnEnterIp[gameScene(visit)], visit.start)
    else {
      assert.deepEqual(readback.world.script.behaviors.scenes[visit.scene]?.onEnter, {
        selection: { kind: 'use', value: visit.variant },
      })
    }
  }
  if (itemEntrance) {
    if (game) {
      for (const [id, state] of Object.entries(itemEntrance.states)) {
        const npc = saved.gs.allEventObjects.find(({ id: number }) => `e${number}` === id)
        assert.equal(npc?.sState, state, `original predecessor ${id}`)
        if (itemEntrance.frames[id] !== undefined)
          assert.deepEqual([npc.facing, npc.scriptedFrame], ['down', itemEntrance.frames[id]])
      }
    } else {
      assert.deepEqual(readback.world.script.entityState[checkpointScene], itemEntrance.states)
      for (const [id, frame] of Object.entries(itemEntrance.frames))
        assert.equal(readback.sceneRuntime[checkpointScene].entities[id].fixedFrame, frame)
    }
  }
}

async function inspect(path, engine) {
  const bytes = await readFile(path)
  const report = JSON.parse(bytes)
  const game = engine === 'game'
  const recording = await readBossRecording(path, report, engine, spec, source)
  const { run, read, raw } = recording
  const comparisonSourceChange = await checkBossSources(report, source.paths)
  const identity = {
    engine,
    report: resolve(path),
    reportSha256: sha256(bytes),
    revision: report.revision,
    profile: report.profile,
    raw: run.raw,
    sourceHashes: report.dependencies.hashes,
    warnings: report.warnings,
    ...(comparisonSourceChange && { comparisonSourceChange }),
  }
  const { steps, revisitRoutes } = checkRouteInputs(report, game)
  await checkCheckpoint(recording, game, report.save.sha256)
  const events = verifyBossTrace(raw, engine, spec)
  const find = (type) => events.filter(({ kind }) => kind === type)
  const once = (type) => {
    const hits = find(type)
    assert.equal(hits.length, 1, `${engine} ${type} event count`)
    return hits[0]
  }
  const trigger = once(itemEntrance ? 'item-trigger' : 'trigger')
  const entered = entrance ? once('entrance-trigger') : undefined
  if (entrance) {
    const doorStep = once('entrance-move')
    assert.deepEqual(
      [doorStep.from, doorStep.to, doorStep.facing],
      [entrance.start, entrance.contact, facing(entrance.key)],
    )
    assert.deepEqual(
      [entered.scene, entered.owner, entered.position],
      [entrance.scene, entrance.owner, entrance.contact],
    )
    if (game) assert.equal(entered.ip, entrance.ip)
    assert(doorStep.order < entered.order && entered.order < trigger.order)
  }
  assert.deepEqual(
    [trigger.scene, trigger.owner ?? trigger.itemId, trigger.position],
    [contactScene, itemEntrance?.id ?? spec.owner, spec.contact],
  )
  if (itemEntrance) {
    assert.deepEqual(trigger, run.itemEntrance, 'item entry bound to the actual dispatch')
    assert.equal(
      trigger.target,
      game ? 0xffff : party[0].role,
      'scene use dispatches with its native default actor',
    )
    if (!game)
      assert.equal(trigger.origin, 'pick-item', 'no party target picker for the scene item')
  }
  const moves = events.filter(({ kind }) => kind === 'move' || (revisit && kind === 'route-move'))
  const [approach, departure] = moves.slice(
    steps.length + revisitRoutes.reduce((count, [, , entries]) => count + entries.length, 0),
  )
  assert.deepEqual(
    moves.map(({ from, to, facing }) => [from, to, facing]),
    [
      ...steps.map(({ from, to, key }) => [from, to, facing(key)]),
      ...revisitRoutes.flatMap(([, , entries]) =>
        entries.map(({ from, to, key }) => [from, to, facing(key)]),
      ),
      [spec.start, spec.contact, facing(approachKey)],
      ...(leavesByScript ? [] : [[returnedAt, departureAt, facing(exitKey)]]),
    ],
  )
  if (revisit)
    assert.deepEqual(
      moves.map(({ scene }) => scene),
      [
        ...revisitRoutes.flatMap(([, scene, entries]) => entries.map(() => scene)),
        spec.scene,
        spec.scene,
      ],
      'revisit moves are bound to the actual visited scenes',
    )
  assert(approach.order < trigger.order)
  if (source.serial) {
    if (game) assert.equal(trigger.ip, spec.disk.entry)
    const control = once('world-control')
    assert(control.order < departure.order, 'actual control returned before the departure')
    const draws = await read(run.renderedDialogue)
    const serial = inspectSerialBattles({
      spec,
      source,
      party,
      events,
      draws,
      trigger,
      control,
      game,
      action: mainAction,
    })
    await inspectForegroundRecording(serial.coverage, path, report)
    assert.deepEqual(control.position, returnedAt)
    assert.deepEqual(
      control.party.map(({ id }) => id),
      spec.world.members,
    )
    assert.deepEqual(control.inventory, spec.world.inventory)
    assert.equal(control.music, returnMusic)
    assert(!run.initial.activation, 'the downstream encounter started inactive')
    assert.equal(
      run.returned.activation,
      spec.world.activates.state,
      'victory activated the downstream encounter',
    )
    return {
      ...identity,
      serial,
      foregroundCoverage: serial.coverage,
      clips: { contactMs: trigger.atMs, returnMs: control.atMs, exitMs: departure.atMs },
      comparable: {
        battles: serial.battles,
        ending: {
          party: control.party.map(({ weapon, ...member }) =>
            weapon && weapon !== '0' ? { ...member, weapon } : member,
          ),
          cash: control.cash,
          inventory: control.inventory,
          music: control.music,
        },
      },
    }
  }
  const script = find('script-op')
  const launch = script.filter((event) => (game ? event.opcode === 7 : event.op === 'startBattle'))
  assert.equal(launch.length, 1)
  if (game) {
    assert.equal(trigger.ip, spec.disk.entry)
    assert.deepEqual([launch[0].ip, launch[0].operands], [spec.disk.battle, battleOperands(spec)])
    const caller = once('battle-caller')
    assert.deepEqual(
      [caller.enemyTeamId, caller.battleFieldId, caller.isBoss],
      [spec.team, spec.field, isBossBattle(spec)],
    )
  } else {
    assert.deepEqual(launch[0].path, [
      'initial',
      source.route?.launchPathIndex ??
        source.canonical.findIndex(({ kind }) => kind === 'startBattle'),
    ])
    if (!handoff) assert.equal(once('script-result').arm, scriptedDefeat ? 'onLose' : 'none')
  }
  const prepared = once('prepared')
  assert.deepEqual(
    [
      game ? prepared.field : once('field').fieldId,
      game ? prepared.music : Number(prepared.music.split('.').at(-1)),
      prepared.boss,
      prepared.auto,
    ],
    [spec.field, spec.music, isBossBattle(spec), Boolean(automatic)],
  )
  if (!game) assert.equal(prepared.team, `team-${spec.team}`)
  const preparedParty = prepared.players.map(({ id, roleId, hp, mp }) => [id ?? roleId, hp, mp])
  if (automatic) {
    assert.deepEqual(preparedParty, automatic.presentation.players)
  } else {
    assert.deepEqual(
      preparedParty,
      battleParty.map(({ role, hp, mp }) => [role, hp, mp]),
    )
  }
  const actualSlots = game ? prepared.slots : find('action')[0]?.slots
  assert(Array.isArray(actualSlots))
  assert.deepEqual(
    Array.from({ length: 5 }, (_, i) => actualSlots[i]?.id ?? null),
    source.slots,
  )

  const entry = once('entry-complete')
  const won = once('battle-finished')
  assert.deepEqual(
    find('entry-band').map(({ band }) => band),
    [0, 1, 2, 3, 4, 5, 6],
  )
  assert(find('entry-band').every(({ pixels }) => pixels.length === 6))
  const music = find('music-start').filter(
    ({ track, order }) =>
      track === spec.music && order > trigger.order && (!automatic || order < won.order),
  )
  const fieldTracks = find('music-start').filter(
    ({ track, context }) => track === fieldMusic && context === 'running',
  )
  assert(
    fieldTracks.some(({ order }) => order < trigger.order),
    'original field music started before contact',
  )
  assert.equal(music.length, 1)
  assert.equal(music[0].context, 'running')
  const menu = automatic ? undefined : once('command-menu-drawn')
  assert(prepared.order < entry.order, 'prepared before the native reveal')
  if (menu) assert(entry.order < menu.order, 'menu after the native reveal')
  else assert.deepEqual(find('command-menu-drawn'), [], 'automatic battle has no command menu')
  assert(
    entry.order < music[0].order && music[0].order < find('action')[0]?.order,
    'battle music audible after reveal and before the first executed combat action',
  )
  const commands = find('command').map(({ slot, turn, action }) => ({
    slot,
    turn,
    ...mainAction(action, game),
  }))
  if (!automatic)
    assert.deepEqual(
      commands.filter(({ turn }) => turn === 1).map(({ slot, kind }) => [slot, kind]),
      battleParty.map((_, slot) => [slot, 'defend']),
    )
  const battleKeys = report.actions.filter(({ phase }) => phase === 'battle-select')
  const dialogueInputs = automatic
    ? report.actions.filter(({ phase }) => ['before-dialogue', 'after-dialogue'].includes(phase))
    : []
  if (automatic) {
    assert.deepEqual(battleKeys, [], 'no manual commands in the original automatic battle')
    assert(
      dialogueInputs.length &&
        dialogueInputs.every(
          ({ kind, key }) => kind === 'press' && key === (game ? 'Space' : 'Enter'),
        ),
      'the story only receives physical advance keys at its dialogue prompts',
    )
  } else if (scriptedStop) {
    const expected = Array.from({ length: scriptedStop.turns }, (_, i) =>
      battleParty.map((_, slot) => ({
        slot,
        turn: i + 1,
        kind: 'defend',
        spell: null,
        target: null,
      })),
    ).flat()
    assert.deepEqual(commands, expected, 'each round before the scripted stop uses real guards')
    assert.deepEqual(
      battleKeys.map(({ key }) => key),
      expected.map(() => 'KeyD'),
    )
  } else {
    assert(
      commands
        .filter(({ turn }) => turn > 1)
        .every(({ slot, turn, kind, spell, item, target }) => {
          if (finale && slot === 2 && turn % 3 === 2)
            return kind === 'item' && item === spec.inventory[0].itemId && target === null
          return (
            (kind === 'attack' ||
              (source.wood && kind === 'cast') ||
              (turn === spec.recovery?.turn && kind === 'cast' && spell === spec.recovery.skill)) &&
            Number.isInteger(target) &&
            target >= 0 &&
            target < source.slots.length
          )
        }),
    )
    assert.deepEqual(
      battleKeys.slice(0, battleParty.length).map(({ key }) => key),
      battleParty.map(() => 'KeyD'),
      'battle-select must defend with each first turn player',
    )
  }

  if (spec.recovery) {
    assert.deepEqual(
      commands.filter(({ kind }) => kind === 'cast'),
      [{ slot: 0, turn: spec.recovery.turn, kind: 'cast', spell: spec.recovery.skill, target: 0 }],
      'one self-heal submitted before the endangered round',
    )
  }

  const actions = find('action').map(({ turn, actor, action, party: members, slots }) => ({
    turn,
    side: game ? (actor.isEnemy ? 'enemy' : 'player') : action.side,
    slot: game ? actor.idx : action.idx,
    ...mainAction(action, game),
    hp: members.map(({ hp }) => hp),
    ...(automatic && { mp: members.map(({ mp }) => mp) }),
    enemies: Array.from({ length: 5 }, (_, i) => slots[i] ?? null),
  }))
  const enemy = actions.filter(({ side, slot }) => side === 'enemy' && slot === spec.slot)
  if (source.gai && spec.accessory) {
    assert.equal(commands.find(({ kind }) => kind === 'attack')?.target, 1)
    const poison = actions.flatMap(({ side, spell, hp }, i) =>
      side === 'enemy' && ['371', '376'].includes(spell)
        ? [{ spell, hp, previous: actions[i - 1].hp }]
        : [],
    )
    assert.deepEqual([...new Set(poison.map(({ spell }) => spell))].toSorted(), ['371', '376'])
    assert(
      poison.every(({ hp, previous }) => isDeepStrictEqual(hp, previous)),
      'the visible poison spells were resisted',
    )
  }
  if (source.wood) {
    const opening = source.wood.openingSpell
    assert.deepEqual(
      enemy.slice(0, 6).map(({ turn, kind, spell }) => [turn, kind, spell]),
      [
        [1, 'cast', opening],
        [2, 'cast', opening],
        [3, 'pass', null],
        [4, 'pass', null],
        [5, 'pass', null],
        [6, 'cast', source.wood.secondPhaseSpell],
      ],
      'both summon rounds and the changed spell actually occur',
    )
    for (const [index, turn] of [3, 4].entries()) {
      const { id, hp } = source.wood.summons[index]
      const actionIndex = actions.findIndex((action) => enemy[index + 2] === action)
      assert(actionIndex > 0)
      const { enemies: after } = actions[actionIndex]
      const { enemies: before } = actions[actionIndex - 1]
      const newSlot = after.findIndex(
        (unit, slot) => unit?.id === id && unit.hp === hp && !isDeepStrictEqual(unit, before[slot]),
      )
      assert(newSlot >= 0, `summoned actor actually enters during round ${turn}`)
      const nextSummon = index === 0 ? actions.indexOf(enemy[3]) : undefined
      const acts = actions
        .slice(actionIndex + 1, nextSummon)
        .some(
          ({ side, slot, enemies }) =>
            side === 'enemy' && slot === newSlot && enemies[slot]?.id === id,
        )
      assert.equal(
        acts,
        index === 1,
        `the first summon is defeated and the second acts after round ${turn}`,
      )
    }
    for (const { slot, turn, kind, spell, target } of commands.filter(({ turn }) => turn > 1)) {
      if (slot === 1 && turn >= 4) assert.deepEqual([kind, spell], ['cast', '374'])
      else if (slot === 0 && [7, 9].includes(turn))
        assert.deepEqual([kind, spell, target], ['cast', '299', turn === 7 ? 1 : 0])
      else assert.equal(kind, 'attack')
    }
  }
  if (source.toad)
    assert.deepEqual(
      enemy.slice(0, 3).map(({ kind, spell }) => [kind, spell]),
      source.toad.openingSpells,
      'the boss passes then casts the original spell twice',
    )
  const expectedEnemyActions = {
    45: Array(6).fill('attack'),
    44: ['cast', 'cast', 'pass', 'cast'],
    43: ['cast', 'cast', 'cast', 'attack'],
    29: ['cast', 'pass', 'cast'],
    21: ['cast', 'cast'],
  }[spec.team]
  if (expectedEnemyActions)
    assert.deepEqual(
      enemy.map(({ kind }) => kind),
      expectedEnemyActions,
    )
  if (source.original.dualMove)
    assert.equal(
      enemy.filter(({ turn }) => turn === 1).length,
      2,
      'the initial turn includes both boss actions',
    )
  if (spec.team === 21) assert(enemy.every(({ spell }) => spell === String(source.original.magic)))
  if (spec.team === 29)
    assert.deepEqual(
      enemy.map(({ spell }) => spell),
      ['381', null, '343'],
    )
  if (spec.team === 43) {
    assert.deepEqual(
      enemy.filter(({ kind }) => kind === 'cast').map(({ spell }) => spell),
      ['317', '317', '317'],
    )
    const nudges = script.filter(({ op, ip }) =>
      game ? [21678, 21680, 21682, 21684].includes(ip) : op === 'nudgeParty',
    )
    assert.equal(nudges.length, 4, 'four actual pre-battle nudge commands')
    assert(nudges.every(({ order }) => order < launch[0].order))
    assert(
      events.some(
        (e) =>
          e.kind === 'paint' &&
          e.order < launch[0].order &&
          e.actors.some(({ id, state }) => id === 'e2347' && state === 1),
      ),
    )
  }
  if (spec.team === 44) {
    assert.deepEqual(
      enemy.map(({ spell }) => spell),
      ['316', '303', null, '316'],
    )
    const summon = enemy.find(({ kind }) => kind === 'pass')
    assert.deepEqual(
      summon.enemies.map((slot) => slot.id),
      ['enemy-403', 'enemy-469', 'enemy-403', 'enemy-403', 'enemy-403'],
    )
    assert.equal(summon.enemies.filter(({ id, hp }) => id === 'enemy-403' && hp === 32).length, 4)
    assert(
      actions.some(({ side, slot, kind }) => side === 'enemy' && slot !== 1 && kind === 'attack'),
    )
  }
  if (source.summoning) {
    const summoned = enemy.find(({ kind }) => kind === 'pass')
    const { id, count, hp } = source.summoning
    assert(summoned, 'boss actually used the first summoning command')
    assert.deepEqual(
      summoned.enemies.flatMap((slot, index) => (slot?.id === id ? [{ index, hp: slot.hp }] : [])),
      [0, 2].slice(0, count).map((index) => ({ index, hp })),
    )
    assert(
      [0, 2].every((slot) =>
        actions.some(
          (action) =>
            action.side === 'enemy' && action.slot === slot && action.turn > summoned.turn,
        ),
      ),
      'both summoned slots take actual actions',
    )
  }
  if (automatic) {
    assert.deepEqual(
      enemy.map(({ turn, spell }) => [turn, spell]),
      automatic.spells.map((spell, index) => [index + 1, spell]),
    )
    assert.equal(actions.at(-1)?.turn, automatic.turns)
    assert(actions.at(-1).enemies[spec.slot]?.hp > 0, 'the script stops a living boss')
  } else if (scriptedStop) {
    assert.deepEqual(
      enemy.map(({ spell }) => spell),
      scriptedStop.spells,
    )
    assert.equal(actions.length, scriptedStop.turns * (battleParty.length + 1))
    assert.equal(actions.at(-1), enemy.at(-1))
    assert.equal(enemy.at(-1).turn, scriptedStop.turns)
    assert.equal(enemy.at(-1).enemies[spec.slot].hp, source.original.health)
  } else if (scriptedDefeat) {
    if (source.stoneElder)
      assert.deepEqual(
        actions.map(({ turn, side, slot, kind, spell }) => [turn, side, slot, kind, spell ?? null]),
        [
          [1, 'player', 0, 'defend', null],
          [1, 'player', 2, 'defend', null],
          [1, 'player', 1, 'defend', null],
          [1, 'enemy', spec.slot, 'cast', String(source.original.magic)],
        ],
        'three native defenses and the boss opening blast',
      )
    assert.equal(actions.at(-1).side, 'enemy')
    assert(
      actions.at(-1).hp.every((hp) => hp === 0),
      'real enemy damage defeated the party',
    )
    assert(actions.at(-1).enemies.every((slot) => slot === null || slot.hp > 0))
  } else {
    assert.equal(actions.at(-1).side, 'player')
    assert((source.wood ? ['attack', 'cast'] : ['attack']).includes(actions.at(-1).kind))
    assert(actions.at(-1).enemies.every((slot) => slot === null || slot.hp === 0))
  }

  const poses = find('boss-frame').filter(
    ({ slot, active }) => slot === spec.slot && active?.side === 'enemy' && active.slot === slot,
  )
  assert(poses.length > 0, 'boss never actually rendered during its action')
  assert(
    poses.every(
      ({ frame, x, y }) => Number.isInteger(frame) && Number.isInteger(x) && Number.isInteger(y),
    ),
  )
  assert(
    new Set(poses.map(({ x, y }) => `${x},${y}`)).size >= 3,
    'boss action never changed its drawn position',
  )
  const effectSounds = find('sfx-start')
  assert(effectSounds.every(({ context, frames }) => context === 'running' && frames > 0))
  const battleSounds = effectSounds.filter(
    ({ order }) => !observesForeground(spec) || (order > prepared.order && order < won.order),
  )
  const soundIds = battleSounds.map(({ asset }) => asset)
  let comparableSounds = soundIds
  let spiderForeground
  if (spec.team === 45)
    assert.equal(
      soundIds.filter((asset) => asset === source.original.attackSound).length,
      enemy.length,
    )
  else if (spec.team === 44) {
    assert(soundIds.includes(source.original.magicSound), 'fox spell sound did not start')
    assert.equal(soundIds.filter((asset) => asset === 212).length, 1, 'fox summon sound count')
  } else if (source.stoneElder) {
    // Three casualty sounds start together. The decoder can return them in a different order.
    comparableSounds = [soundIds[0], ...soundIds.slice(1).toSorted((a, b) => a - b)]
    assert.deepEqual(comparableSounds, [Math.abs(source.original.magicSound), 23, 24, 25])
    const cries = battleSounds.slice(1).map(({ atMs }) => atMs)
    assert(Math.max(...cries) - Math.min(...cries) < 1000 / 60, 'casualty sounds are simultaneous')
  } else if (spec.team === 43) {
    assert.equal(soundIds.filter((asset) => asset === 182).length, 1)
    assert.equal(soundIds.filter((asset) => asset === 502).length, 1)
    assert.equal(soundIds.filter((asset) => asset === 503).length, 3)
    const worldCue = effectSounds.find(({ asset }) => asset === 182)
    assert(trigger.order < worldCue.order && worldCue.order < launch[0].order)
    spiderForeground = checkSpiderForeground(spec, events, trigger, worldCue, launch[0])
  }
  assert.equal(
    soundIds.filter((asset) => asset === source.original.deathSound).length,
    Number(earnsRewards),
  )

  const expectedResult = scriptedStop
    ? 'terminated'
    : scriptedDefeat
      ? game
        ? 'lost'
        : 'defeat'
      : game
        ? 'won'
        : 'victory'
  assert.equal(won.result, expectedResult)
  if (scriptedDefeat) {
    assert(won.party.every(({ hp }) => hp === 0))
    assert(once('terminal-hold-eligible').order < won.order)
    assert.equal(find('load-last-save').length, 0)
  }
  const [exp, cash] = earnsRewards ? totalReward() : [0, 0]
  let summary
  if (!earnsRewards) {
    assert.deepEqual(
      [
        ...find('victory-summary-drawn'),
        ...find('settlement'),
        ...find('ordinary-game-over-drawn'),
      ],
      [],
    )
  } else {
    summary = once('victory-summary-drawn')
    assert.deepEqual([summary.exp, summary.cash], [exp, cash])
    assert(summary.order < won.order)
  }
  assert.equal(won.cash, cash)
  const rewardInventory = source.route?.ming?.reward ?? spec.world.inventory
  const finaleStock = finale
    ? spec.inventory.flatMap(({ itemId, count }) => {
        const left =
          count -
          actions.filter(
            ({ side, kind, item }) => side === 'player' && kind === 'item' && item === itemId,
          ).length
        assert(left >= 0, 'battle did not spend unavailable items')
        return left ? [{ itemId, count: left }] : []
      })
    : undefined
  const completionStock = automatic
    ? [
        { itemId: '138', count: 9 },
        { itemId: '148', count: 9 },
      ]
    : itemEntrance || (game && (spec.disk.defeated || source.route))
      ? rewardInventory
      : []
  assert.deepEqual(
    won.inventory,
    finaleStock ?? completionStock,
    'hook inventory at the engine-specific battle completion boundary',
  )
  const control = once(
    finale
      ? 'ending-handoff'
      : handoff
        ? 'successor-drawn'
        : scriptedReturn
          ? 'scripted-return-drawn'
          : 'world-control',
  )
  const last = finale ? won : leavesByScript ? run.returned.state : run.departure.state
  assert(won.order < control.order)
  if (finale) {
    assert.equal(control.scene, spec.scene)
    assert.deepEqual(run.returned.finaleHandoff, control, 'the completed journey observed handoff')
    if (game) assert.equal(control.ip, finale.ip)
    else {
      assert.deepEqual(control.path, ['initial', finale.handoffIndex])
      assert.deepEqual(control.videos, source.canonical[finale.handoffIndex].videos)
    }
  } else if (handoff) {
    assert.equal(control.scene, handoff.scene)
    assert.deepEqual(last.position, handoff.finalPosition ?? handoff.position)
    const leader = worldPosition(handoff.position)
    assert.deepEqual(control.leader, leader, 'first visible successor feet')
    if (!handoff.fieldPosition)
      assert.deepEqual(control.camera, cameraAt(leader), 'first visible successor camera')
    const landed = events.find(
      ({ kind, order }) =>
        kind === 'world-drawn' && order === control.order - (source.route ? 2 : 1),
    )
    assert.equal(landed?.scene, handoff.scene, 'successor receipt must bind to an actual draw')
    assert.deepEqual([last.scene, last.battle], [handoff.scene, null])
    const load = script.find(
      ({ op, ip, order }) =>
        order > won.order &&
        order < control.order &&
        (game ? ip === handoff.ip : op === 'loadScene'),
    )
    assert(load, 'missing actual authored scene handoff')
  } else if (scriptedReturn) {
    const leader = worldPosition(returnedAt)
    const camera = cameraAt(leader)
    assert.deepEqual(
      [control.scene, control.leader, control.camera],
      [spec.scene, leader, camera],
      'first visible scripted return on the source camera and feet',
    )
    assert.deepEqual([last.scene, last.position, last.battle], [spec.scene, returnedAt, null])
    assert(!last.ready, 'the return script still owns control')
    const returned = events.find(
      ({ kind, order }) => kind === 'world-drawn' && order === control.order - 1,
    )
    assert(
      returned && returned.scene === spec.scene,
      'the return receipt binds an actual field draw',
    )
    assert(
      script.some(
        ({ op, ip, order }) =>
          won.order < order &&
          order < control.order &&
          (game ? ip === scriptedReturn.position : op === 'teleportParty'),
      ),
      'author relocation must commit before the first visible return',
    )
  } else {
    assert.deepEqual(control.position, returnedAt)
    assert(control.order < departure.order)
    assert.deepEqual(
      [last.scene, last.position, last.ready, last.box, last.battle],
      [spec.scene, departureAt, true, null, null],
    )
    assert.deepEqual(control.inventory, spec.world.inventory)
  }
  assert.deepEqual([last.cash, last.inventory], [cash, finaleStock ?? rewardInventory])
  if (finale) {
    assert.deepEqual(
      won.party.map(({ id, level, exp }) => [id, level, exp]),
      battleParty.map(({ role, level }) => {
        const remaining = exp - finale.levelUpExp[level]
        assert(remaining >= 0 && remaining < finale.levelUpExp[level + 1])
        return [role, level + 1, remaining]
      }),
    )
  } else {
    assert.deepEqual(
      last.party.map(({ id, exp: gained }) => [id, gained]),
      [
        ...(scriptedReturn?.members ?? handoff?.members ?? spec.world.members ?? roles).map(
          (role) => [role, exp],
        ),
        ...(spec.world.join ? [[spec.world.join.role, 0]] : []),
      ],
    )
    assert.deepEqual(
      won.party.map(({ id, exp: gained }) => [id, gained]),
      roles.map((role) => [role, exp]),
    )
  }
  if (!handoff) {
    assert(
      find('music-start').some(
        ({ order, track, context }) =>
          order > won.order && track === returnMusic && context === 'running',
      ),
      'original field music after battle',
    )
    if (!finale) assert.equal(last.music, returnMusic)
  }
  if (
    !leavesByScript &&
    contactScene === spec.scene &&
    scenario !== 'thief' &&
    (!source.tower || game)
  )
    assert.equal(run.returned.owner.state ?? spec.disk.owner[2], spec.world.gameState)
  if (game) {
    assert.equal(won.continuation, spec.disk.battle + 1)
    if (!leavesByScript && contactScene === spec.scene) {
      assert.equal(run.returned.owner.triggerMode, spec.world.triggerMode)
      assert.equal(
        run.returned.owner.resume,
        source.tian?.resume.ip ?? (spec.team === 45 ? spec.disk.last + 1 : null),
      )
      assert(script.some(({ ip }) => ip === spec.disk.last))
    }
    if (spec.disk.reward)
      assert.equal(
        script.filter(
          ({ ip, order }) => ip === spec.disk.reward && order > won.order && order < control.order,
        ).length,
        1,
      )
  } else if (source.tian) {
    assert.equal(run.returned.owner.hidden, false)
    assert.deepEqual(run.returned.owner.behavior.trigger.cursor, {
      behavior: 'default',
      at: { kind: 'stage', stage: source.tian.resume.stage },
    })
  } else if (spec.team === 45) {
    const { behavior } = run.returned.owner
    assert.deepEqual(behavior.triggerActivation, {
      kind: 'use',
      value: { on: 'interact', range: 2 },
    })
    assert.deepEqual(behavior.trigger.cursor, {
      behavior: 'default',
      at: { kind: 'stage', stage: 'legacy-002' },
    })
  } else {
    if (!leavesByScript && contactScene === spec.scene && scenario !== 'thief')
      assert.equal(run.returned.owner.hidden, true)
    if (spec.disk.reward)
      assert.equal(
        script.filter(
          ({ op, order }) => op === 'giveItem' && order > won.order && order < control.order,
        ).length,
        1,
      )
  }
  if (spec.disk.defeated) {
    const begun = once('defeated-script-start')
    const granted = once('defeated-script-end')
    const notice = once('defeated-note-drawn')
    const defeated = spec.disk.defeated.enemy ?? spec.enemy
    assert.deepEqual([begun.id, granted.id], [defeated, defeated])
    assert.deepEqual(granted.inventory, spec.world.inventory)
    assert.equal(subtitle(notice.text), subtitle(source.defeatedNote))
    assert(
      summary.order < begun.order && begun.order < notice.order && notice.order < control.order,
    )
    assert(game ? granted.order < won.order : won.order < begun.order)
  }
  if (source.tian) {
    assert.deepEqual(
      run.returned.gate,
      game
        ? 'L_23297'
        : {
            selection: { kind: 'use', value: source.tian.gateVariant },
          },
    )
    assert.equal(run.returned.state.actors.find(({ id }) => id === 'e2432').state, 0)
  }
  const dialogue =
    source.tian ||
    source.route ||
    source.poisonLady ||
    source.stoneElder ||
    source.toad ||
    source.gai ||
    source.wood ||
    source.phoenix ||
    source.qilin ||
    finale
      ? undefined
      : checkDialogue(
          spec,
          source,
          events,
          { trigger: trigger.order, battle: launch[0].order },
          { won: won.order, control: control.order },
          game,
        )
  const boundaries = { entered, trigger, launch: launch[0], prepared, entry, menu, won, control }
  const renderedDialogue = observesForeground(spec) ? await read(run.renderedDialogue) : null
  const baiyue = finale
    ? inspectBaiyuePresentation({ events, draws: renderedDialogue, boundaries, source, spec, game })
    : undefined
  const linTiannan = linTiannanFacts
    ? inspectLinTiannanPresentation({
        events,
        draws: renderedDialogue,
        boundaries,
        source,
        spec,
        game,
        facts: linTiannanFacts,
      })
    : undefined
  const dali = itemEntrance
    ? inspectDaliAltar({ events, draws: renderedDialogue, boundaries, source, spec, game })
    : undefined
  const gai = source.gai
    ? inspectGaiLuojiaoPresentation({
        events,
        draws: renderedDialogue,
        boundaries,
        source,
        spec,
        run,
      })
    : undefined
  const wood = source.wood
    ? inspectWoodTaoist(events, renderedDialogue, boundaries, report.actions, game, source, spec)
    : undefined
  const phoenix = source.phoenix
    ? inspectPhoenixPresentation({
        events,
        draws: renderedDialogue,
        bounds: boundaries,
        source,
        spec,
        game,
      })
    : undefined
  const qilin = source.qilin
    ? inspectFireQilin({
        events,
        draws: renderedDialogue,
        bounds: { ...boundaries, departure },
        source,
        spec,
        timeOrigin: raw.timeOrigin,
        actions: report.actions,
        game,
      })
    : undefined
  const goldenToad = source.toad
    ? inspectGoldenToadPresentation({
        events,
        draws: renderedDialogue,
        boundaries,
        source,
        spec,
        game,
        run,
      })
    : undefined
  if (gai) {
    const [before, after] = [false, true].map(
      (returning) =>
        source.gai.pages.filter(({ phase }) => (phase === 'return') === returning).length,
    )
    for (const [phase, count] of [
      ['before-dialogue', before],
      ['after-dialogue', after],
    ]) {
      const actual = report.actions
        .filter((action) => action.phase === phase)
        .map(({ kind, key }) => [kind, key])
      const expected = Array.from({ length: count }, () => ['press', game ? 'Space' : 'Enter'])
      if (!isDeepStrictEqual(actual, expected))
        gai.issues.push({ rule: `exact original dialogue confirms for ${phase}`, actual, expected })
    }
  }
  const poisonLady = source.poisonLady
    ? inspectPoisonLadyPresentation({ events, draws: renderedDialogue, boundaries, source })
    : undefined
  const stoneElder = source.stoneElder
    ? inspectStoneElderPresentation({ events, draws: renderedDialogue, boundaries, source, game })
    : undefined
  const stoneElderAuto = automatic
    ? inspectStoneElderAutoPresentation({
        events,
        draws: renderedDialogue,
        bounds: boundaries,
        source,
        spec,
        game,
      })
    : undefined
  const courtyard =
    scenario === 'thief-courtyard'
      ? inspectCourtyardPresentation({
          events,
          draws: renderedDialogue,
          boundaries,
          source,
          spec,
          game,
        })
      : undefined
  if (courtyard) {
    const [battleHp] = actions.at(-1).hp
    const [member] = last.party
    assert.equal(member.hp, battleHp + Math.floor((member.maxHP - battleHp) / 2))
  }
  const foregroundCoverage = forestInn
    ? inspectForestInnCoverage({
        events,
        draws: renderedDialogue,
        source,
        facts: forestInn,
        bounds: boundaries,
        entries: stoneElderAuto.firstEntries,
      })
    : (linTiannan?.coverage ?? dali?.coverage ?? baiyue?.coverage ?? courtyard?.coverage)
  await inspectForegroundRecording(foregroundCoverage, path, report, dali ?? baiyue)
  const ming = source.route?.ming
    ? inspectTowerMingPresentation({
        events,
        draws: renderedDialogue,
        boundaries,
        source,
        spec,
        game,
      })
    : undefined
  const foreground =
    scenario === 'thief'
      ? checkThiefForeground(spec, source, events, renderedDialogue, boundaries, game)
      : undefined
  const outside =
    scenario === 'yueru-outside'
      ? {
          ...inspectOutsidePresentation(raw, source, boundaries),
          dialogue: checkOutsideDialogue(spec, source, renderedDialogue, boundaries),
        }
      : undefined
  const ring = source.ring
    ? checkRingPresentation(spec, source, events, renderedDialogue, boundaries, game)
    : undefined
  if (ring)
    ring.opening = inspectRingOpening({
      events,
      draws: renderedDialogue,
      trigger,
      launch: launch[0],
      expected: source.ring.opening,
      locale: source.locale,
    })
  const inn = source.inn
    ? checkInnPresentation(spec, source, raw, renderedDialogue, boundaries)
    : undefined
  const tomb = source.tomb
    ? checkTombPresentation(spec, source, raw, renderedDialogue, boundaries)
    : undefined
  if (tomb) {
    // The first six bands still contain pixels from the outgoing world frame.
    const activeFrames = events.filter(
      ({ kind, order, band, surface, active }) =>
        order > launch[0].order &&
        order < won.order &&
        ((kind === 'entry-band' && band === 6) ||
          kind === 'entry-complete' ||
          kind === 'command-menu-drawn' ||
          (kind === 'boss-frame' && order > entry.order && active) ||
          (kind === 'paint' && order > entry.order && surface === 'battle')),
    )
    const cleared = inspectClearedDialogueFrames(renderedDialogue, activeFrames, spec.scene)
    tomb.clearedDialogue = cleared
    if (cleared.issue)
      tomb.issues.push({
        rule: 'world dialogue clears on the first fully revealed battle frame',
        ...cleared.issue,
      })
  }
  const tian = source.tian
    ? checkTianPresentation(spec, source, events, renderedDialogue, boundaries, game)
    : undefined
  if (tian) {
    const phaseKeys = (phase) => report.actions.filter((action) => action.phase === phase)
    const before = phaseKeys('before-dialogue')
    const counts = [
      before.filter(({ atMs }) => atMs - raw.timeOrigin < launch[0].atMs).length,
      before.length,
      phaseKeys('after-dialogue').length,
    ]
    if (!isDeepStrictEqual(counts, [3, 7, 15]))
      tian.issues.push({
        rule: 'original physical dialogue confirms',
        expected: [3, 7, 15],
        actual: counts,
      })
  }
  const tower = source.tower
    ? inspectTowerFoxPresentation({
        events,
        spec,
        actor: source.tower,
        game,
        approach,
        won,
        control,
        returnedOwner: run.returned.owner,
      })
    : undefined
  if (
    foreground &&
    ((run.returned.owner.state ?? spec.disk.owner[2]) !== spec.world.gameState ||
      (!game && !run.returned.owner.hidden))
  )
    foreground.issues.push({
      rule: 'thief hidden when control returns',
      actual: run.returned.owner,
    })
  const drops = find('drop-sample')
  assert.deepEqual(
    drops.map(({ slot }) => slot),
    spec.team === 44 ? (game ? [0, 2, 3, 4] : [0, 1, 2, 3]) : [],
  )
  assert(
    drops.every(({ id, value }) => id === 'enemy-403' && Math.floor(value * 100) >= 11),
    'summoned bee drop probes must use original failed drop samples',
  )
  const comparable = {
    ...(dialogue && {
      dialogue: [dialogue.pre, dialogue.post].map((pages) =>
        pages.map(({ text, speaker }) => ({ text: subtitle(text), speaker })),
      ),
    }),
    ...(automatic && {
      dialogueInputs: dialogueInputs.map(({ phase }) => phase),
      terminalParty: won.party.map(({ id, hp, mp }) => [id, hp, mp]),
    }),
    commands,
    actions,
    rng: find('rng').map(({ value }) => value),
    drops: drops.map(({ id, value }) => ({ id, value })),
    sounds: comparableSounds,
    ...(foreground
      ? {
          contactFormation: foreground.contactFormation,
          visibleChase: foreground.positions,
          formation: foreground.formations,
        }
      : {}),
    ...(outside
      ? {
          contactFormation: outside.contact,
          beforeBattleFormation: outside.beforeBattle,
          returnFormation: outside.return,
        }
      : {}),
    ...(ring
      ? {
          ringMovement: ring.moves.map(({ position, facing, frame, camera }) => ({
            position,
            facing,
            frame,
            camera,
          })),
        }
      : {}),
    ...(linTiannan && { linTiannan: linTiannan.comparable }),
    ...(dali && { dali: dali.comparable }),
    ...(baiyue && {
      baiyueCast: baiyue.palace.actors.map(([id, poses]) => [id, poses.map(({ value }) => value)]),
    }),
    ...(courtyard && { courtyard: courtyard.comparable }),
    ...(inn ? { actorPixels: inn.actorPixels } : {}),
    ...(tomb ? { revealPixels: tomb.pixels, arrivalPixels: tomb.arrivalPixels } : {}),
    ...(tower?.contact && {
      towerFormation: {
        leader: tower.contact.leader,
        camera: tower.contact.camera,
        // An equivalent stationary save can enter on either leg of the original walk cycle.
        party: tower.contact.party?.map(({ frame, ...pose }) => pose),
      },
    }),
    ending: {
      party: last.party.map(({ weapon, ...member }) => member),
      cash: last.cash,
      inventory: last.inventory,
      music: finale ? returnMusic : last.music,
    },
  }
  return {
    ...identity,
    dialogue,
    foreground,
    outside,
    ring,
    inn,
    tomb,
    tower,
    ming,
    poisonLady,
    stoneElder,
    stoneElderAuto,
    foregroundCoverage,
    linTiannan,
    dali,
    baiyue,
    courtyard,
    goldenToad,
    gai,
    wood,
    phoenix,
    qilin,
    tian,
    spiderForeground,
    clips: {
      contactMs: entered?.atMs ?? trigger.atMs,
      returnMs: ring?.returned.atMs ?? control.atMs,
      exitMs: departure?.atMs ?? control.atMs,
      ...(source.toad && { revisitMs: moves[0].atMs }),
    },
    audioTiming: {
      cueAfterRevealMs: music[0].atMs - entry.atMs,
      cueAfterMenuMs: menu ? music[0].atMs - menu.atMs : null,
    },
    visual: {
      bossFrames: poses.length,
      frameIndexes: [...new Set(poses.map(({ frame }) => frame))],
    },
    comparable,
  }
}

const sides = await Promise.allSettled([inspect(gamePath, 'game'), inspect(reforgePath, 'reforge')])
const failures = sides.flatMap((result, i) =>
  result.status === 'rejected'
    ? [{ engine: i === 0 ? 'game' : 'reforge', error: result.reason.stack }]
    : [],
)
const [game, reforge] = sides.map(({ value }) => value)
if (!failures.length) {
  for (const result of [game, reforge]) {
    for (const issue of [
      ...(result.foreground?.issues ?? []),
      ...(result.outside?.issues ?? []),
      ...(result.inn?.issues ?? []),
      ...(result.tomb?.issues ?? []),
      ...(result.tower?.issues ?? []),
      ...(result.tian?.issues ?? []),
      ...(result.ming?.issues ?? []),
      ...(result.poisonLady?.issues ?? []),
      ...(result.stoneElder?.issues ?? []),
      ...(result.stoneElderAuto?.issues ?? []),
      ...(result.foregroundCoverage?.flatMap(({ issues }) => issues) ?? []),
      ...(result.linTiannan?.issues ?? []),
      ...(result.dali?.issues ?? []),
      ...(result.baiyue?.issues ?? []),
      ...(result.courtyard?.issues ?? []),
      ...(result.serial?.issues ?? []),
      ...(result.goldenToad?.issues ?? []),
      ...(result.gai?.issues ?? []),
      ...(result.wood?.issues ?? []),
      ...(result.phoenix?.issues ?? []),
      ...(result.qilin?.issues ?? []),
      ...(result.ring?.opening.issues ?? []),
    ])
      failures.push({ engine: result.engine, ...issue })
  }
  if (game.foregroundCoverage) {
    for (const [index, original] of game.foregroundCoverage.entries()) {
      const candidate = reforge.foregroundCoverage[index]
      if (original.phase === 'rain-street' && game.dali) {
        // This cue already checks each drawn pose against its own engine's stage
        // ownership. Compare the remaining same-state cues directly.
        const skipAddressPose = (coverage) => ({
          ...coverage,
          cues: coverage.cues.filter(({ cue }) => cue !== 'dlg.11122'),
        })
        failures.push(
          ...compareWorldDialogueCast(skipAddressPose(original), skipAddressPose(candidate)),
        )
      } else {
        failures.push(...compareWorldDialogueCast(original, candidate))
      }
    }
  }
  if (forestInn) {
    const track = ({ actor, positions }) => [actor, positions.map(({ order, ...pose }) => pose)]
    const choreography = difference(
      game.foregroundCoverage[0].seating.map(track),
      reforge.foregroundCoverage[0].seating.map(track),
      ['inn', 'seating'],
    )
    if (choreography) failures.push(choreography)
  }
  if (game.phoenix) {
    const mismatch = difference(game.phoenix.cast, reforge.phoenix.cast, ['phoenix', 'cast'])
    if (mismatch) failures.push(mismatch)
  }
  if (game.dali) failures.push(...compareRainRouteCast(game.dali.rainRoute, reforge.dali.rainRoute))
  const comparableGame = game.comparable
  if (game.revision !== reforge.revision)
    failures.push({ path: ['revision'], game: game.revision, reforge: reforge.revision })
  if (game.profile !== reforge.profile)
    failures.push({ path: ['profile'], game: game.profile, reforge: reforge.profile })
  for (const key of Object.keys(comparableGame)) {
    const first = difference(comparableGame[key], reforge.comparable[key], [key])
    if (first) failures.push(first)
  }
  const shared = Object.keys(game.sourceHashes).filter((name) => name in reforge.sourceHashes)
  for (const path of shared)
    if (game.sourceHashes[path] !== reforge.sourceHashes[path])
      failures.push({
        path: ['source', path],
        game: game.sourceHashes[path],
        reforge: reforge.sourceHashes[path],
      })
}
console.log(
  JSON.stringify(
    {
      kind: 'world-boss-entrance',
      status: failures.length ? 'failed' : 'passed',
      scenario,
      game,
      reforge,
      failures,
    },
    null,
    2,
  ),
)
if (failures.length) process.exitCode = 1
