import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  compareCasualtyDialogue,
  compareMagicCasualty,
  comparePoisonCasualty,
} from './battle-casualty-presentation.mjs'
import { battlePainter } from './battle-hit-fixture.mjs'
import { firstNumberDraws, validateBattlePresentation } from './battle-presentation.mjs'
import {
  allyStrike,
  battleState,
  decision,
  soundBuffer,
  traceSandbox,
} from './battle-trace-fixture.mjs'

function casualtyFixture() {
  const fixture = { id: 'successive-hits', expected: {} }
  const enemyAttack = { ...decision('lantern-a', 'attack', 'hero'), actorSide: 'enemy' }
  const healthy = battleState(40, 30, 2)
  const dying = battleState(5, 30, 2)
  const dead = battleState(0, 30, 2)
  const first = { ...enemyAttack, before: healthy, after: dying, rawDamage: 35 }
  const second = { ...enemyAttack, turn: 2, before: dying, after: dead, rawDamage: 5 }
  const ally = { ...allyStrike, turn: 2, before: dead, after: battleState(0, 0, 2) }
  const dyingSound = 'sound.pal.019'
  const deathSound = 'sound.pal.023'
  fixture.expected.start = healthy
  fixture.expected.actions = [first, second, ally]
  fixture.expected.playerCasualties = [
    { actionIndex: 0, recoveryFrame: 1, soundKind: 'player-dying' },
    { actionIndex: 1, recoveryFrame: 2, soundKind: 'player-death' },
  ]
  fixture.expected.audioCues = [
    { actionIndex: 0, kind: 'player-dying', assetId: dyingSound },
    { actionIndex: 1, kind: 'player-death', assetId: deathSound },
  ]
  fixture.expected.audioSourceFrames = { [dyingSound]: 3, [deathSound]: 3 }
  const observer = traceSandbox('reforge', fixture.id).__battleEvidence
  const play = (assetId) => {
    const cue = observer.audioRequested(assetId, 'reforge:SfxPlayer.play')
    const buffer = soundBuffer()
    observer.audioDecoded(
      assetId,
      buffer,
      `assets/migrated/sounds/${assetId.slice(-3)}.wav`,
      'reforge:SfxPlayer.ensureDecoded:decode',
    )
    observer.audioStarted(
      cue,
      assetId,
      buffer,
      { state: 'running', currentTime: 1 },
      'reforge:browserAdapter.play:AudioBufferSourceNode.start',
    )
  }
  observer.start(healthy, 'battle:start')
  const paint = battlePainter(observer, first)
  for (const attack of [first, second]) {
    const { turn, rawDamage } = attack
    const draw = (options) => paint({ turn, animation: attack, ...options })
    draw({
      player: [240, 170, turn - 1, 0],
      animation: null,
      phase: 'selectAction',
      selecting: true,
    })
    observer.command({ ...decision('hero', 'defend', null), turn, source: 'selection:commit' })
    draw({ player: [240, 170, turn - 1, 0], foe: [98, 109, 1] })
    draw({ player: [240, 170, turn - 1, 0], foe: [196, 154, 1] })
    draw({ player: [240, 170, 4, 6], foe: [196, 154, 2], number: rawDamage })
    draw({ player: [248, 174, 4, 0], foe: [196, 154, 2] })
    if (turn === 2) play(deathSound)
    draw({ player: [250, 175, 4, 0], foe: [196, 154, 2] })
    draw({ player: [240, 170, turn, 0] })
    if (turn === 1) play(dyingSound)
    draw({ player: [240, 170, turn, 0], animation: null })
  }
  const fallen = [240, 170, 2, 0]
  paint({ turn: 2, player: fallen, animation: ally })
  paint({ turn: 2, player: fallen, animation: null, fading: true })
  paint({ turn: 2, player: fallen, animation: null, foe: null, phase: 'won', elapsedMs: 1152 })
  const trace = observer.read()
  // The cold decode and native start fit within one battle tick on a fixed recorder clock.
  for (const event of [...trace.presentations, ...trace.audioEvents]) event.atMs = event.order * 15
  return { fixture, trace }
}

test('player casualties require the first hit and return poses before a living ally acts', () => {
  const { fixture, trace } = casualtyFixture()
  const accepted = validateBattlePresentation(trace, fixture)
  assert.equal(accepted.status, 'passed')
  const [dying, dead] = accepted.playerCasualties
  assert.deepEqual(
    [dying, dead].map(({ hit, knockback, recoil, returned, next }) => [
      hit.number.value,
      hit.player.frameIndex,
      knockback.player.x - returned.player.x,
      recoil.player.x - returned.player.x,
      returned.player.frameIndex,
      next.animation.actorId,
    ]),
    [
      [35, 4, 8, 10, 1, 'lantern-a'],
      [5, 4, 8, 10, 2, 'ally'],
    ],
  )

  const early = structuredClone(trace)
  early.presentations[dying.charge.frame - 1].payload.numbers.push({
    ...dying.hit.number,
    numberId: 99,
  })
  assert.deepEqual(
    validateBattlePresentation(early, fixture).findings.map(({ rule, turn }) => [rule, turn]),
    [['player-casualty-hit-frame', 1]],
  )
  const latePose = structuredClone(trace)
  latePose.presentations[dead.returned.frame].payload.players[0].frameIndex = 1
  assert.deepEqual(
    validateBattlePresentation(latePose, fixture).findings.map(({ rule, draw }) => [
      rule,
      draw.frame,
    ]),
    [['player-casualty-recovery-frame', dead.returned.frame]],
  )
  const revivedAction = structuredClone(trace)
  const fading = accepted.deaths[0].start.frame
  revivedAction.presentations[fading].payload.animation = {
    actorId: 'hero',
    kind: 'attack',
    targetId: 'lantern-a',
  }
  assert.deepEqual(
    validateBattlePresentation(revivedAction, fixture).findings.map(({ rule, draw }) => [
      rule,
      draw.frame,
    ]),
    [['dead-player-animation', fading]],
  )
})

test('a casualty sound request in the recoil window still needs timely native playback', () => {
  const { fixture, trace } = casualtyFixture()
  const [dying, dead] = validateBattlePresentation(trace, fixture).audio.playerCasualties
  assert.deepEqual(
    [dying, dead].map(({ start, buffer, cold }) => [start.assetId, buffer.bufferId, cold]),
    [
      ['sound.pal.019', 0, true],
      ['sound.pal.023', 1, true],
    ],
  )
  const requestedOnly = structuredClone(trace)
  requestedOnly.audioEvents = requestedOnly.audioEvents.filter(
    (event) => event.order !== dead.start.order,
  )
  assert.deepEqual(
    validateBattlePresentation(requestedOnly, fixture).findings.map(({ rule, kind }) => [
      rule,
      kind,
    ]),
    [['audio-cue-start-missing', 'player-death']],
  )
  trace.audioEvents[dead.start.seq].atMs = dead.request.atMs + 41
  assert.deepEqual(
    validateBattlePresentation(trace, fixture).findings.map(({ rule, kind }) => [rule, kind]),
    [['player-casualty-sound-start-edge', 'player-death']],
  )
})

test('casualty text advances without a visible timing code or a change of portrait', () => {
  const page = {
    slot: 'bottom',
    phase: 'auto-advance',
    title: null,
    active: true,
    lines: ['灵儿～你还好吧？'],
    portrait: { id: 2, x: 231, y: 98.5, width: 78, height: 91 },
    source: 'reforge:DialogBox.renderSlot',
  }
  const rows = [
    [0, { actorId: 'lantern-a' }],
    [200, { actorId: 'lantern-a' }],
    [400, null],
    [800, null, [{ ...page, phase: 'typing', lines: ['灵儿'] }]],
    [840, null, [{ ...page, phase: 'typing', lines: ['灵儿～'] }]],
    [1000, null, [page]],
    [1120, null, [page]],
    [1685, null],
    [1725, null],
  ]
  const frames = rows.map(([clockMs, animation, dialogue], seq) => ({
    seq,
    order: seq * 2,
    clockMs,
    atMs: clockMs,
    payload: { animation, dialogue },
  }))
  const next = { ...decision('ally', 'defend', null), order: 15, atMs: 1710 }
  const expected = { actions: [{}, decision('ally', 'defend', null)] }
  const trace = { engine: 'reforge', actions: [{ order: 3 }, next], presentations: [] }
  const motion = {
    action: { turn: 1, targetId: 'hero' },
    start: frames[0],
    next: frames.at(-1),
    observed: { returned: { frame: 1 } },
  }
  const probe = {
    actionIndex: 0,
    nextActionIndex: 1,
    pages: [
      {
        slot: 'bottom',
        portraitId: 2,
        lines: ['灵儿～你还好吧？'],
        holdMs: 685,
        advance: 'auto',
      },
    ],
  }
  const judge = () => {
    const findings = []
    compareCasualtyDialogue(trace, frames, expected, probe, motion, (_, rule) =>
      findings.push(rule),
    )
    return findings
  }
  assert.deepEqual(judge(), [])
  const middle = frames[4].payload.dialogue[0]
  for (const text of ['灵儿～~60', '灵']) {
    frames[4].payload.dialogue = [{ ...middle, lines: [text] }]
    assert.deepEqual(judge(), ['casualty-dialogue-text'], text)
  }
  frames[4].payload.dialogue = [{ ...middle, portrait: null }]
  assert.deepEqual(judge(), ['casualty-dialogue-portrait'])
  frames[4].payload.dialogue = [middle]
  frames[6].payload.dialogue = [{ ...page, lines: ['灵儿～你还好吧？~60'] }]
  assert.deepEqual(judge(), ['casualty-dialogue-text'])
})

function fatalSpellFixture() {
  const before = battleState(24, 30, 2)
  const cast = {
    ...decision('lantern-a', 'cast', 'hero'),
    actorSide: 'enemy',
    skillId: '316',
    before,
    after: battleState(0, 30, 2),
  }
  const rows = [
    [0, 240, 170, 0, 0],
    [100, 240, 170, 3, 0],
    [300, 240, 170, 4, 6],
    [340, 244, 172, 4, 6],
    [355, 244, 172, 4, 6],
    [380, 246, 173, 4, 6],
    [420, 247, 173, 4, 0],
    [540, 240, 170, 2, 0],
  ]
  const frames = rows.map(([clockMs, x, y, frameIndex, colorShift], seq) => ({
    seq,
    order: seq,
    clockMs,
    atMs: clockMs,
    payload: {
      turn: 1,
      selecting: seq === 0,
      players: [{ slot: 0, x, y, frameIndex, colorShift }],
      numbers: [],
    },
  }))
  const next = { ...allyStrike, order: 10, atMs: 860 }
  const expected = { actions: [cast, allyStrike] }
  const trace = { actions: [{ turn: 1, order: 1, atMs: 100 }, next] }
  const probe = {
    actionIndex: 0,
    targetId: 'hero',
    damage: 24,
    recoveryFrame: 2,
    soundKind: 'player-death',
  }
  const number = { numberId: 0, tone: 'blue', value: 24, side: 'player', slot: 0 }
  frames[2].payload.numbers.push(number)
  const judge = () => {
    const findings = []
    compareMagicCasualty(
      trace,
      frames,
      firstNumberDraws(frames),
      expected,
      [frames[1]],
      probe,
      (_, rule) => findings.push(rule),
    )
    return findings
  }
  return { frames, number, judge }
}

test('the first blue spell numeral belongs to the original-position hurt frame', () => {
  const { frames, number, judge } = fatalSpellFixture()
  assert.deepEqual(judge(), [])
  frames[2].payload.numbers.length = 0
  frames[6].payload.numbers.push(number)
  assert.deepEqual(judge(), ['magic-casualty-number-edge'])
})

test('a repeated recoil position cannot hide an interrupted pose or a tinted recovery', () => {
  const { frames, judge } = fatalSpellFixture()
  assert.deepEqual(judge(), [])
  // A second refresh still shows the right pose at the same offset.
  const firstRecoil = frames[3].payload.players[0]
  firstRecoil.frameIndex = 3
  assert.deepEqual(judge(), ['magic-casualty-recoil'])
  firstRecoil.frameIndex = 4
  frames.at(-1).payload.players[0].colorShift = 6
  assert.deepEqual(judge(), ['magic-casualty-recovery'])
})

test('round-end poison retains the old pose through the displayed damage hold', () => {
  const round = {
    turn: 1,
    order: 3,
    clockMs: 100,
    before: battleState(7, 30, 2),
    after: battleState(0, 30, 2),
  }
  const trace = { rounds: [round], actions: [{ turn: 1, order: 1 }] }
  const frames = [
    { order: 2, clockMs: 60, frameIndex: 1 },
    { order: 4, clockMs: 100, frameIndex: 1, number: true },
    { order: 5, clockMs: 380, frameIndex: 1 },
    { order: 6, clockMs: 420, frameIndex: 2, selecting: true },
  ].map(({ order, clockMs, frameIndex, selecting, number }, seq) => ({
    seq,
    order,
    clockMs,
    atMs: clockMs,
    payload: {
      turn: order === 2 ? 1 : 2,
      selecting,
      players: [{ slot: 0, x: 240, y: 170, frameIndex, colorShift: 0 }],
      numbers: number ? [{ numberId: 0, side: 'player', slot: 0, value: 7, tone: 'blue' }] : [],
    },
  }))
  const probe = {
    turn: 1,
    targetId: 'hero',
    damage: 7,
    holdFrame: 1,
    recoveryFrame: 2,
    forbiddenSounds: ['sound.pal.023'],
  }
  const judge = () => {
    const findings = []
    comparePoisonCasualty(trace, frames, firstNumberDraws(frames), probe, (_, rule) =>
      findings.push(rule),
    )
    return findings
  }
  assert.deepEqual(judge(), [])
  frames[1].payload.players[0].frameIndex = 2
  assert.deepEqual(judge(), ['poison-casualty-pose-hold'])
})
