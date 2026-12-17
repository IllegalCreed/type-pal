import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { isDeepStrictEqual as same } from 'node:util'
import { createSeedableRng } from '../../packages/game/src/core/rng.ts'
import { isDirectCommand } from '../direct-command.mjs'
import { assertBattleRevision, identifyBattleJudge } from './battle-recording-revision.mjs'
import { party, readDefeatRecording, startParty } from './battle-scripted-defeat-report.mjs'
import { defeatScenario, defeatSources } from './battle-scripted-defeat-scenario.mjs'
import { repoRoot, sha256 } from './browser-journey.mjs'
import { writeEvidenceArtifact } from './evidence-artifact.mjs'
import { recordingDependencies } from './evidence-dependencies.mjs'

const spec = defeatScenario
const judgePath = 'scripts/e2e/battle-scripted-defeat-compare.mjs'
// The challenge precedes 13782. Each speaker line is separate from the dialogue text.
const challenge = '李大哥！你快拦下她'
const speakers = ['林月如', '李逍遥', '林月如', '李逍遥', '林月如', '李逍遥', '林月如']
const postDefeatRows = [
  [4587],
  [4589, 4590, 4591],
  [4593, 4594, 4595],
  [4597, 4598],
  [4600, 4601, 4602],
  [4604, 4605],
]
const expectedSteps = Array.from({ length: 12 }, (_, index) => [
  55 - 0.9375 * (index + 1),
  9 - 0.5625 * (index + 1),
  0,
])
const defeatedParty = startParty.map(([id, _hp, ...rest]) => [id, 0, ...rest])
const restoredParty = [[spec.returning, 220, 80, 220, 80, 3, 0, '163'], ...defeatedParty]
const withoutWhitespace = (line) => line.replace(/\s+/gu, '')
const before = (a, b) => !!a && !!b && a.order < b.order
const elapsed = (a, b) => (a && b ? Math.round(b.atMs - a.atMs) : null)

async function verifySources() {
  const sources = [
    'data/extracted/events/all.json',
    'data/extracted/data/scene/93.json',
    'data/extracted/data/enemy-objects.json',
    'data/extracted/data/player-roles.json',
    'data/extracted/data/tilemap/86.json',
    'projects/pal/content/scenes/s093.json',
    'projects/pal/content/scenes/s097.json',
    'projects/pal/content/enemy-teams.json',
    'projects/pal/content/locale.json',
    'projects/pal/content/sprites.json',
  ]
  const [all, original, objects, { roles }, tilemap, scene, predecessor, teams, locale, sprites] =
    await Promise.all(
      sources.map(async (path) => JSON.parse(await readFile(resolve(repoRoot, path), 'utf8'))),
    )
  const raw = all.segments.find(({ name }) => name === 'all').commands
  assert.deepEqual(
    [13730, 13731].map((ip) => [raw[ip].opcode, raw[ip].operands]),
    [
      [0x49, [1759, 1, 0]],
      [0x49, [1760, 1, 0]],
    ],
  )
  assert.deepEqual([raw[13782].opcode, raw[13782].operands], [7, [spec.team, 13783, 0]])
  assert.deepEqual(raw[13783], { op: 'raw', opcode: 120, operands: [0, 0, 0], label: 'L_13783' })
  assert.deepEqual(raw[13785].operands, [3, 1, 0])
  assert.deepEqual([raw[13786].opcode, raw[13786].operands], [0x46, [24, 32, 1]])
  assert.deepEqual([raw[13789].opcode, raw[13789].operands], [0x05, [0, 0, 0]])
  assert.deepEqual(raw[13792].operands, [0, 0, 0])
  assert.deepEqual(raw[13793].operands, [201, 0, 0])
  assert.deepEqual(raw[13794].operands, [12, 0, 0])
  assert.deepEqual([raw[13796].opcode, raw[13796].operands], [0x7b, [23, 31, 1]])
  assert.deepEqual([raw[13801].opcode, raw[13801].operands], [0x15, [3, 0, 0]])
  assert.deepEqual(raw[13831].operands, [65535, 65530, 65524])
  assert.equal(raw[13829].op, 'end')
  assert.equal(raw[41076].opcode, 0x4f)
  assert.equal(original.mapNum, spec.map)
  // The original final walking step puts the follower on map cell (24,32,0).
  assert.equal(tilemap.cells[32][24].lower & 0x2000, 0)
  assert.deepEqual([roles[2].spriteNum, roles[0].spriteNum], [7, 2])
  assert.deepEqual(
    [spec.returning, spec.player].map(
      (id) => sprites.find((definition) => definition.id === id).asset,
    ),
    ['sprite.pal.007', 'sprite.pal.002'],
  )
  const owner = original.eventObjects.find(({ id }) => `e${id}` === spec.owner)
  assert.deepEqual([owner.triggerLabel, owner.triggerMode], ['L_13777', 6])
  assert.equal(objects.find(({ objectIndex }) => objectIndex === 478).scriptOnTurnStart, 41413)
  assert.deepEqual(teams.find(({ id }) => id === `team-${spec.team}`).slots, [spec.enemy])
  const authored = scene.entities.find(({ id }) => id === spec.owner)
  const battle = authored.behaviors.trigger.default.flow.stages[0].body.find(
    ({ kind }) => kind === 'startBattle',
  )
  assert.deepEqual(
    [battle.enemyTeamId, battle.fieldId, battle.boss],
    [`team-${spec.team}`, spec.field, true],
  )
  const opening = predecessor.entities.find(({ id }) => id === 'e1785')
  const entry = opening.behaviors.trigger.default.flow.stages[0].body
  assert.deepEqual(
    entry
      .filter(({ kind, target }) => kind === 'setEntityState' && target.scene === spec.scene)
      .filter(({ target }) => spec.entities.includes(target.entity))
      .map(({ target, state }) => [target.entity, state]),
    spec.entities.map((id) => [id, 1]),
  )
  const messages = new Map(
    raw
      .filter((step) => step.op === 'showDialog')
      .map(({ messageIndex, text }) => [messageIndex, text]),
  )
  assert.deepEqual(
    postDefeatRows.flat().map((id) => locale[`dlg.${id}`]),
    postDefeatRows.flat().map((id) => messages.get(id)),
  )
  assert.equal(messages.get(4585), challenge)
  assert.equal(locale['dlg.4585'], challenge)
  assert.deepEqual(
    [4584, 4586, 4588, 4592, 4596, 4599, 4603].map((id) => messages.get(id)),
    speakers.map((name) => `${name}∶`),
  )
  return postDefeatRows.map((rows) =>
    withoutWhitespace(rows.map((id) => messages.get(id)).join('')),
  )
}

function checkInputs(inputs, game, check) {
  const input = (phase) => inputs.filter((row) => row.phase === phase)
  const approach = input('approach')
  const [defend] = input('battle')
  const menuInputs = input('world-control')
  const key = game ? 'Space' : 'Enter'
  const confirm = (row) => row.key === key && row.kind === 'press'
  const opening = input('pre-defeat-dialogue')
  const pages = input('post-defeat-dialogue')
  check(
    'real input phases',
    inputs.filter(({ phase }) => phase !== 'restore').map(({ phase }) => phase),
    [
      'approach',
      'approach',
      'pre-defeat-dialogue',
      'battle',
      ...Array(6).fill('post-defeat-dialogue'),
      'world-control',
      'world-control',
    ],
  )
  check(
    'one held approach cell and one manual defense',
    [approach.map(({ kind, key }) => [kind, key]), [defend?.kind, defend?.key]],
    [
      [
        ['down', 'ArrowRight'],
        ['up', 'ArrowRight'],
      ],
      ['press', spec.choice.key],
    ],
  )
  check(
    'native dialogue confirmations agree with script pages',
    [opening.filter(confirm).length, pages.filter(confirm).length],
    [1, 6],
  )
  check(
    'world control menu sequence',
    menuInputs.map(({ kind, key }) => [kind, key]),
    [
      ['press', 'Escape'],
      ['press', 'Escape'],
    ],
  )
  return { approach, defend, menuInputs, opening: opening[0], pages }
}

function checkDefeat({ rows, game, check }, { command, lastVisual, end }) {
  const rng = rows('rng').map(({ value }) => value)
  const tape = createSeedableRng(spec.seed)
  check(
    'five real result-causing draws',
    rng,
    Array.from({ length: 5 }, () => tape.next()),
  )
  const drops = rows('action').filter((event) => event.party?.some(({ hp }) => hp === 0))
  const [fatal] = drops
  // The two runtimes publish the action at different points in its animation,
  // but neither can publish it outside the interval from choice to terminal hold.
  check(
    'fatal action inside the command and terminal window',
    before(command, fatal) && before(fatal, lastVisual),
    true,
  )
  const death = fatal && [
    fatal.turn,
    game ? fatal.actor?.isEnemy : fatal.action.side === 'enemy',
    game ? fatal.actor?.idx : fatal.action.idx,
    game ? fatal.action.type === 'magic' : fatal.action.kind === 'cast',
    Number(fatal.action.actionId ?? fatal.action.skillId),
    fatal.action.target ?? fatal.action.targetPlayerIdx,
    ...fatal.party.map(({ id, hp, mp }) => [id, hp, mp]),
    ...fatal.slots.filter(Boolean).map(({ id, hp }) => [id, hp]),
  ]
  check(
    'female thief spell wins round 1 with no enemy damage',
    [drops.length, death],
    [1, [1, true, 0, true, 343, 0, [spec.player, 0, spec.mp], [spec.enemy, 1250]]],
  )
  check(
    'normal runtime defeat writes HP without rewards or reset',
    [
      end?.result,
      party(end),
      end?.cash,
      end?.inventory,
      rows('settlement').length,
      rows('ordinary-game-over-drawn').length,
      rows('load-last-save').length,
      rows('restore').length,
    ],
    [game ? 'lost' : 'defeat', defeatedParty, spec.money, spec.inventory, 0, 0, 0, game ? 1 : 0],
  )
  return { death, rng }
}

function checkScript({ rows, single, game, check }, { trigger, prepared, end }) {
  const script = rows('script-op')
  if (game)
    check(
      'actual mapped 0x07 and loss cursor',
      [
        script.find(({ ip }) => ip === 13782)?.operands,
        trigger?.ip,
        end?.continuation,
        script.filter(({ ip }) => ip === 13783).length,
      ],
      [[spec.team, 13783, 0], 13777, 13783, 1],
    )
  else {
    const result = single('script-result')
    check('canonical runner took real defeat', [before(end, result), result?.arm], [true, 'onLose'])
  }
  const aftermath = script.filter((event) => before(end, event))
  const partyWrites = aftermath.filter((event) =>
    game ? event.opcode === 0x75 : event.op === 'setParty',
  )
  check(
    'one party order mutation after defeat',
    partyWrites.map((event) => (game ? event.operands : event.members)),
    [game ? [3, 1, 0] : [spec.returning, spec.player]],
  )
  const launches = script.filter((e) => (game ? e.opcode === 7 : e.op === 'startBattle'))
  const [entryRequest] = launches
  check(
    'one scripted battle request between contact and preparation',
    [
      launches.length,
      game ? entryRequest?.ip : entryRequest?.path,
      before(trigger, entryRequest),
      before(entryRequest, prepared),
    ],
    [1, game ? 13782 : ['initial', 2], true, true],
  )
  return entryRequest
}

function checkFormation(game, frames, afterPages, check) {
  // Engine assets intentionally use a four-pixel (Game) or seven-pixel (Reforge) foot baseline.
  // Preserve the actual values in the trace and compare the world-relative foot positions here.
  const footBaseline = game ? 4 : 7
  const worldPoses = ({ geometry }) => {
    const draws = [...(geometry?.party ?? [])].sort((left, right) => left.slot - right.slot)
    return draws.map(({ id, slot, frame, world, foot: [x, y] }) => [
      id,
      slot,
      frame,
      world,
      [x, y - footBaseline],
    ])
  }
  const firstPartyStep = frames.find(({ geometry }) => geometry?.walking)
  check(
    'the original first walking step briefly shares one footpoint',
    firstPartyStep && [
      firstPartyStep.geometry.camera,
      worldPoses(firstPartyStep).map(([id, slot, frame, world, foot]) => [
        id,
        slot,
        Math.floor(frame / 3),
        world,
        foot,
      ]),
    ],
    [
      [608, 400],
      [
        [spec.returning, 0, 1, [768, 512], [160, 112]],
        [spec.player, 1, 3, [768, 512], [160, 112]],
      ],
    ],
  )
  const dialoguePoses = afterPages.map((row) => [row.geometry?.camera, worldPoses(row)])
  check(
    'all six pages draw YueRu and Xiaoyao in their original party formation',
    dialoguePoses,
    postDefeatRows.map((_, page) => [
      [592, 392],
      [
        [spec.returning, 0, page === 0 ? 3 : 9, [752, 504], [160, 112]],
        [spec.player, 1, 9, [768, 512], [176, 120]],
      ],
    ]),
  )
  check(
    'the original two sprite assets reach the canvas on every page',
    afterPages.map(({ geometry }) => geometry?.party.map(({ spriteId }) => spriteId)),
    postDefeatRows.map(() => (game ? [7, 2] : [spec.returning, spec.player])),
  )
  return dialoguePoses
}

function checkDialogue(
  { game, rows, check },
  { trigger, entryRequest, end },
  presses,
  dispatched,
  expectedPages,
) {
  const paint = rows('paint')
  const waiting = ({ box }) =>
    box && (game ? box.phase.startsWith('waiting-') : box.phase === 'waiting-input')
  const opening = paint.filter((e) => before(trigger, e) && before(e, entryRequest) && waiting(e))
  check(
    'one opening challenge before entering battle',
    opening.map((e) => e.box.text),
    [challenge],
  )
  const initialPress = dispatched(presses.opening)
  check(
    'opening confirmation follows the visible page and precedes battle',
    Number.isFinite(initialPress) &&
      initialPress >= opening[0]?.atMs - 5 &&
      initialPress <= entryRequest?.atMs + 5,
    true,
  )
  const frames = paint.filter((s) => before(end, s))
  check(
    'post-defeat dialogue and control are drawn on the same original world',
    frames.every(({ surface }) => surface === 'world'),
    true,
  )
  const afterPages = frames.filter(waiting)
  check(
    'speaker for the challenge and each returned page',
    [...opening, ...afterPages].map((e) => e.box.speaker),
    speakers.map((name) => (game ? `${name}∶` : `spk.${name}`)),
  )
  const pages = afterPages.map(({ box }) => withoutWhitespace(box.text ?? ''))
  check('all six actually rendered dialogue pages in order', pages, expectedPages)
  const dialoguePoses = checkFormation(game, frames, afterPages, check)
  check(
    'six later confirm edges follow those six rendered pages',
    afterPages.map((event, index) => {
      const next = dispatched(presses.pages[index])
      return Number.isFinite(next) && next >= event.atMs - 5 && next - event.atMs < 6000
    }),
    Array(6).fill(true),
  )
  return { frames, afterPages, pages, dialoguePoses }
}

function checkDeparture(frames, { control, opened, closed }, check) {
  const moved = []
  let lastPose
  for (const frame of frames) {
    const current = frame.actors.find(({ id }) => id === spec.owner)
    if (current && (!lastPose || !same(current.position, lastPose.position))) {
      moved.push({ position: current.position, atMs: frame.atMs, order: frame.order })
    }
    lastPose = current
  }
  const hidden = frames.find(
    ({ actors }) => actors.find(({ id }) => id === spec.owner)?.state === 0,
  )
  const positions = moved.map(({ position }) => position)
  check('one visible placement and twelve native flight movement steps', positions, [
    [55, 9, 0],
    ...expectedSteps,
  ])
  const stepGaps = moved.slice(2).map((point, index) => elapsed(moved[index + 1], point))
  check(
    'flight moves at the original ten frames per second',
    stepGaps.length === 11 && stepGaps.every((ms) => ms >= 60 && ms <= 180),
    true,
  )
  check(
    'hidden landing and returned same world control',
    [
      hidden?.actors.map(({ id, state, position }) => [id, state, position]),
      control?.position,
      party(control),
      control?.cash,
      control?.inventory,
      control?.music,
      opened?.scene,
      closed?.scene,
    ],
    [
      [
        ['e1758', 0, [55, 9, 0]],
        [spec.owner, 0, [43.75, 2.25, 0]],
      ],
      [...spec.route.contact, 0],
      restoredParty,
      spec.money,
      spec.inventory,
      spec.sceneMusic,
      spec.scene,
      spec.scene,
    ],
  )
  return { hidden, moved, positions }
}

function checkAudio({ rows, check }, { command, end }) {
  const sounds = rows('sfx-start')
  const requests = rows('sfx-request')
  const soundCues = [
    [477, 1],
    [158, 2],
    [23, 3],
    [201, 4],
  ]
  check(
    'real ordered sound cues and calls',
    [
      sounds.map(({ asset, cue }) => [asset, cue]),
      requests.map(({ asset, cue }) => [asset, cue]),
      sounds.every(
        ({ context, frames }, i) =>
          context === 'running' &&
          Number.isSafeInteger(frames) &&
          frames > 0 &&
          before(requests[i], sounds[i]),
      ),
    ],
    [soundCues, soundCues, true],
  )
  const worldMusic = rows('music-start').filter((event) => before(end, event))
  const battleMusic = rows('music-start').filter(({ track }) => track === spec.battleMusic)
  check(
    'actual scene music returns before story cue',
    worldMusic.map(({ track, context }) => [track, context]),
    [[spec.sceneMusic, 'running']],
  )
  check(
    'battle score before the damaging action',
    [
      battleMusic.length,
      battleMusic[0]?.context,
      before(battleMusic[0], command),
      before(battleMusic[0], sounds[0]),
    ],
    [1, 'running', true, true],
  )
  return { sounds, worldMusic, battleMusic }
}

function checkBattleReveal({ rows, game, check }, { prepared, entryRequest, menu, battleMusic }) {
  const entrySource = rows('entry-source')[0]
  const entryComplete = rows('entry-complete')[0]
  const entryReady = game ? prepared : rows('entry-assets-ready')[0]
  const entryBands = rows('entry-band')
  const sceneMusicStop = rows('music-stop').find(
    ({ track, order }) => track === spec.sceneMusic && order >= (entryRequest?.order ?? Infinity),
  )
  const bandOrder = [0, 3, 1, 5, 2, 4]
  const changed = new Set()
  const color = entryBands.at(-1)?.pixels
  if (entryBands.length || entrySource || entryComplete) {
    check(
      'six native bands from the real held world pixels',
      [
        rows('entry-source').length,
        rows('entry-complete').length,
        entryComplete?.size,
        entryBands.map(({ band }) => band),
        entryBands.map(({ pixels }, index) => {
          if (index > 0) changed.add(bandOrder[index - 1])
          return same(
            pixels,
            entrySource?.pixels?.map((value, lane) => (changed.has(lane) ? color?.[lane] : value)),
          )
        }),
        color?.every((pixels, lane) => pixels !== entrySource?.pixels?.[lane]),
        same(entryComplete?.pixels, color),
      ],
      [1, 1, 64000, [0, 1, 2, 3, 4, 5, 6], Array(7).fill(true), true, true],
    )
    const firstBand = elapsed(entrySource, entryBands[1])
    const assetsReady = elapsed(entrySource, entryReady)
    const due = Math.max(200, assetsReady ?? Infinity)
    const fullHold = elapsed(entryBands.at(-1), entryComplete)
    const betweenBands = entryBands
      .slice(2)
      .map((value, index) => elapsed(entryBands[index + 1], value))
    check(
      'world hold and each real reveal band precede the actual score and menu',
      [
        firstBand !== null && firstBand >= due - 20 && firstBand <= due + 100,
        betweenBands.length === 5 && betweenBands.every((ms) => ms >= 33 && ms <= 95),
        fullHold !== null && fullHold >= 50 && fullHold <= 115,
        sceneMusicStop?.context,
        before(entrySource, sceneMusicStop) && before(sceneMusicStop, entryBands[1]),
        before(entryComplete, battleMusic[0]) && before(battleMusic[0], menu),
      ],
      [true, true, true, 'running', true, true],
    )
  }
  return { entrySource, entryReady, entryBands, entryComplete }
}

export function judgeScriptedDefeat(trace, engine, inputs, expectedPages) {
  const findings = []
  const check = (rule, actual, expected) => {
    if (!same(actual, expected)) findings.push({ rule, actual, expected })
  }
  const rows = (kind) => trace.events.filter((event) => event.kind === kind)
  const single = (kind) => {
    const records = rows(kind)
    check(`one ${kind}`, records.length, 1)
    return records[0]
  }
  const game = engine === 'game'
  check(
    'complete native trace',
    [trace.engine, trace.seed, trace.overflow, trace.errors, Number.isFinite(trace.timeOrigin)],
    [engine, spec.seed, false, [], true],
  )
  check(
    'ordered trace identity',
    trace.events.every(
      ({ seq, order, atMs }, index) =>
        seq === index &&
        order === index &&
        Number.isFinite(atMs) &&
        (index === 0 || trace.events[index - 1].atMs <= atMs),
    ),
    true,
  )
  const observations = { rows, single, game, check }
  const presses = checkInputs(inputs, game, check)
  const { approach, defend, menuInputs } = presses
  const dispatched = (row) =>
    row && (row.execution.dispatches?.[0]?.atMs ?? row.atMs) - trace.timeOrigin
  const consumes = (row, event) =>
    !!event &&
    Number.isFinite(dispatched(row)) &&
    event.atMs >= dispatched(row) - 5 &&
    event.atMs - dispatched(row) < 800
  const origin = single('move'),
    trigger = single('trigger'),
    prepared = single('prepared')
  const caller = game ? single('battle-caller') : single('field')
  const menu = single('command-menu-drawn'),
    command = single('command')
  const lastVisual = single('terminal-hold-eligible'),
    end = single('battle-finished')
  const control = single('world-control')
  const opened = single('restored-world-menu'),
    closed = single('restored-world-menu-closed')
  check(
    'native route and trigger identity',
    [origin?.from, origin?.to, trigger?.scene, trigger?.owner, trigger?.position],
    [
      [...spec.route.start, 0],
      [...spec.route.contact, 0],
      spec.scene,
      spec.owner,
      [...spec.route.contact, 0],
    ],
  )
  const actualTeam = game ? caller?.enemyTeamId : Number(prepared?.team?.split('-').at(-1))
  const actualField = game ? caller?.battleFieldId : caller?.fieldId
  check(
    'normal authored boss battle at first choice',
    [
      actualTeam,
      actualField,
      prepared?.boss,
      prepared?.auto,
      menu?.turn,
      command?.slot,
      command?.turn,
      command?.action?.type ?? command?.action?.kind,
    ],
    [spec.team, spec.field, true, false, 1, 0, 1, 'defend'],
  )
  check(
    'native transaction time and input ownership',
    [
      [origin, trigger, prepared, menu, command, lastVisual, end, control, opened, closed].every(
        (event, index, sequence) => index === 0 || before(sequence[index - 1], event),
      ),
      consumes(approach[0], origin),
      consumes(defend, command),
      consumes(menuInputs[0], opened),
      consumes(menuInputs[1], closed),
    ],
    [true, true, true, true, true],
  )
  const startingPlayers = prepared?.players?.map((player) => [
    player.id ?? player.roleId,
    player.hp,
    player.mp,
  ])
  check('one injured living player enters', startingPlayers, [[spec.player, spec.hp, spec.mp]])

  const { death, rng } = checkDefeat(observations, { command, lastVisual, end })
  const entryRequest = checkScript(observations, { trigger, prepared, end })
  const { frames, afterPages, pages, dialoguePoses } = checkDialogue(
    observations,
    { trigger, entryRequest, end },
    presses,
    dispatched,
    expectedPages,
  )
  const { hidden, moved, positions } = checkDeparture(frames, { control, opened, closed }, check)
  const { sounds, worldMusic, battleMusic } = checkAudio(observations, { command, end })
  check(
    'source-ordered music, flight and dialogue on return',
    [
      before(end, worldMusic[0]),
      before(worldMusic[0], sounds[3]),
      before(sounds[3], moved[1]),
      before(hidden, afterPages[0]),
      before(afterPages.at(-1), control),
    ],
    [true, true, true, true, true],
  )
  const { entrySource, entryReady, entryBands, entryComplete } = checkBattleReveal(observations, {
    prepared,
    entryRequest,
    menu,
    battleMusic,
  })
  const ms = {
    requestToMenu: elapsed(entryRequest, menu),
    entrySourceToAssetsReady: elapsed(entrySource, entryReady),
    entrySourceToFirstBand: elapsed(entrySource, entryBands[1]),
    entrySourceToComplete: elapsed(entrySource, entryComplete),
    entryFinalBandHold: elapsed(entryBands.at(-1), entryComplete),
    entryCompleteToMusic: elapsed(entryComplete, battleMusic[0]),
    musicToMenu: elapsed(battleMusic[0], menu),
    terminalToWorldWrite: elapsed(lastVisual, end),
    worldWriteToMusic: elapsed(end, worldMusic[0]),
    worldWriteToFlightSound: elapsed(end, sounds[3]),
    flightSoundToFirstStep: elapsed(sounds[3], moved[1]),
    flightFirstToLast: elapsed(moved[1], moved.at(-1)),
    flightSoundToHide: elapsed(sounds[3], hidden),
    finalStepToHide: elapsed(moved.at(-1), hidden),
  }
  check(
    'no extra terminal-only hold after fatal playback',
    ms.terminalToWorldWrite !== null &&
      ms.terminalToWorldWrite >= 0 &&
      ms.terminalToWorldWrite <= 120,
    true,
  )
  check(
    'the redraw and one world beat precede the flight cue',
    ms.worldWriteToFlightSound !== null &&
      ms.worldWriteToFlightSound >= 145 &&
      ms.worldWriteToFlightSound <= 285,
    true,
  )
  check(
    'conceal the actor on the twelfth beat without another world beat',
    ms.finalStepToHide !== null && ms.finalStepToHide >= 0 && ms.finalStepToHide <= 60,
    true,
  )
  return {
    findings,
    facts: {
      start: startingPlayers,
      route: [origin?.from, origin?.to],
      death,
      rng,
      pages,
      dialoguePoses,
      positions,
      sounds: sounds.map(({ asset }) => asset),
      returned: party(control),
      cash: control?.cash,
      inventory: control?.inventory,
    },
    ms,
  }
}

async function loadReport(path, engine, expectedPages, profile, candidate) {
  const absolute = resolve(path),
    bytes = await readFile(absolute)
  const report = JSON.parse(bytes)
  assert.deepEqual(
    [report.engine, report.fragment, report.profile, report.status, report.errors, report.revision],
    [engine, spec.id, profile, 'passed', [], candidate],
  )
  assert.deepEqual(report.input, spec)
  const definition = report.dependencies.definition
  assert.deepEqual(
    [definition.entry, definition.traceConfig, definition.packageName],
    [
      'scripts/e2e/battle-scripted-defeat.mjs',
      'scripts/e2e/battle-scripted-defeat.config.mts',
      engine,
    ],
  )
  for (const name of defeatSources[engine])
    assert(definition.declared.includes(name), `missing source binding ${name}`)
  assert.deepEqual(report.hashes, report.dependencies.hashes)
  assert.deepEqual(await recordingDependencies(repoRoot, definition), report.dependencies)
  assertBattleRevision(repoRoot, candidate, Object.keys(report.hashes))
  const recordings = await readDefeatRecording(absolute, report, engine, profile)
  const runs = recordings.map(({ trace, actions, artifact }) => ({
    ...judgeScriptedDefeat(trace, engine, actions, expectedPages),
    artifact,
  }))
  return { report: absolute, sha256: sha256(bytes), engine, runs }
}

export async function compareScriptedDefeat(gamePath, reforgePath, profile = 'verify') {
  assert(['verify', 'capture'].includes(profile))
  const { judgeRevision: candidate, judgeHashes } = await identifyBattleJudge(repoRoot, judgePath)
  const pages = await verifySources()
  const [game, reforge] = await Promise.all([
    loadReport(gamePath, 'game', pages, profile, candidate),
    loadReport(reforgePath, 'reforge', pages, profile, candidate),
  ])
  const paired = game.runs.map((left, index) => ({
    run: index + 1,
    passed: same(left.facts, reforge.runs[index].facts),
  }))
  const repeated =
    profile === 'verify'
      ? [game, reforge].map(({ engine, runs }) => ({
          engine,
          passed: runs.slice(1).every((run) => same(run.facts, runs[0].facts)),
        }))
      : []
  const findings = [game, reforge].flatMap(({ engine, runs }) =>
    runs.flatMap(({ findings }, index) =>
      findings.map((value) => ({ engine, run: index + 1, ...value })),
    ),
  )
  return {
    producerRevision: candidate,
    judgeRevision: candidate,
    judgeSha256: judgeHashes[judgePath],
    judgeHashes,
    profile,
    engines: [game, reforge],
    paired,
    repeated,
    findings,
    status:
      findings.length || [...paired, ...repeated].some(({ passed }) => !passed)
        ? 'rework'
        : 'passed',
  }
}

if (isDirectCommand(import.meta.url)) {
  const [game, reforge, outputPath, profile, ...extra] = process.argv.slice(2)
  assert(
    game &&
      reforge &&
      outputPath &&
      !extra.length &&
      [undefined, 'verify', 'capture'].includes(profile),
    'usage: node scripts/e2e/battle-scripted-defeat-compare.mjs game-report reforge-report output [verify|capture]',
  )
  const output = resolve(outputPath)
  const comparison = await compareScriptedDefeat(game, reforge, profile)
  await writeEvidenceArtifact(dirname(output), basename(output), comparison)
  console.log(JSON.stringify({ status: comparison.status, output, findings: comparison.findings }))
  process.exitCode = comparison.status === 'passed' ? 0 : 1
}
