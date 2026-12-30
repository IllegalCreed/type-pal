import assert from 'node:assert/strict'
import test from 'node:test'
import {
  assertCaptureMedia,
  assertIntroCapture,
  createLocalCapture,
  decodedWarmupProof,
  introTrimArguments,
  introWarmupProof,
  isAudioFailureMessage,
  isAudioResource,
  readableMs,
} from './capture-local.mjs'
import { recordedMediaSample } from './capture-media-fixture.mjs'
import { innArguments, validatePredecessor } from './inn-contract.mjs'
import { kitchenArguments, validateKitchenPredecessor } from './kitchen-contract.mjs'
import { mealArguments, validateMealPredecessor } from './meal-contract.mjs'

test('capture is explicit, single-engine and excludes specialist inputs', () => {
  for (const parse of [innArguments, kitchenArguments, mealArguments]) {
    assert.equal(parse(['--from', '/tmp/real-report.json']).capture, undefined)
    assert.equal(parse(['--from', '/tmp/real-report.json', '--capture']).capture, true)
    assert.throws(
      () => parse(['--from', '/tmp/real-report.json', '--capture', '--capture']),
      /single-engine/,
    )
    assert.throws(
      () => parse(['--capture', '--game-report', '/tmp/a', '--reforge-report', '/tmp/b'], true),
      /single-engine/,
    )
  }
  assert.throws(
    () => innArguments(['--from', '/tmp/a', '--capture', '--hold-leader']),
    /specialist/,
  )
  for (const name of ['items', 'saves']) {
    assert.throws(
      () => mealArguments(['--from', '/tmp/a', '--case', name, '--capture']),
      /specialist/,
    )
    assert.throws(
      () => mealArguments(['--from', '/tmp/a', '--capture', '--case', name]),
      /specialist/,
    )
  }
})

test('inn, kitchen and meal refuse capture receipts as verify checkpoints', () => {
  for (const validate of [validatePredecessor, validateKitchenPredecessor, validateMealPredecessor])
    assert.throws(
      () => validate({ profile: 'capture', status: 'passed' }, {}, 'reforge', '{}'),
      /not a verify predecessor/,
    )
})

test('readable timing is bounded and proportional to actual displayed text', () => {
  assert.equal(readableMs('你好'), 1000)
  assert.equal(readableMs('字'.repeat(20)), 1900)
  assert.equal(readableMs('字'.repeat(200)), 5000)
  assert.equal(readableMs(`${'字'.repeat(19)} \n🐉`), 1900)
})

test('disabled profile is inert: no browser install, capture, read, health or IO', async () => {
  const capture = createLocalCapture({ enabled: false, health: () => assert.fail('health') })
  await capture.install(null)
  await capture.arm(null)
  assert.equal(await capture.readable('text', 'key', () => assert.fail('read')), true)
  await capture.finish(null)
  await capture.cleanup()
  capture.assertComplete()
})

test('capture cannot succeed without its explicit semantic finish', () => {
  assert.throws(() => createLocalCapture({ enabled: true }).assertComplete(), /semantic end/)
})

test('capture refuses to invent a readability hold without rendered text', async () => {
  const capture = createLocalCapture({ enabled: true })
  await assert.rejects(() => capture.readable(undefined, 'key', () => 'key'), /actual rendered/)
})

test('intro ready proof requires a decoded frame, not a nonempty container header', () => {
  assert.throws(() => introWarmupProof({ frames: [] }, Buffer.from('header')), /actually decoded/)
  assert.throws(
    () => introWarmupProof({ frames: [{ best_effort_timestamp_time: 'NaN' }] }, Buffer.alloc(1)),
    /timestamps/,
  )
  const proof = introWarmupProof(
    { frames: [{ best_effort_timestamp_time: '0.0' }, { best_effort_timestamp_time: '0.983' }] },
    Buffer.from('native frames'),
  )
  assert.equal(proof.cutSeconds, 0.983)
  assert.equal(proof.frames, 2)
  assert.match(proof.sha256, /^[a-f0-9]{64}$/)
})

test('a live WebM prefix retains expected premature-EOF diagnostics but rejects other decode errors', () => {
  const result = {
    status: 0,
    stdout: JSON.stringify({ frames: [{ best_effort_timestamp_time: '0.5' }] }),
    stderr: '[matroska,webm @ 0x123] File ended prematurely at pos. 100 (0x64)\n',
  }
  const proof = decodedWarmupProof(result, Buffer.from('prefix'))
  assert.equal(proof.decoderNotes.length, 1)
  assert.equal(proof.cutSeconds, 0.5)
  assert.throws(
    () => decodedWarmupProof({ ...result, stderr: 'corrupt video frame' }, Buffer.alloc(0)),
    /diagnostic/,
  )
  assert.throws(
    () => decodedWarmupProof({ ...result, status: 1 }, Buffer.alloc(0)),
    /process failed/,
  )
})

test('intro crop keeps a shared native A/V timebase instead of normalizing each stream', () => {
  const args = introTrimArguments(0.983)
  assert(
    args.includes(
      '[0:v:0]trim=start=0.983,setpts=PTS-0.983/TB[v];[0:a:0]atrim=start=0.983,asetpts=PTS-0.983/TB[a]',
    ),
  )
  assert(!args.some((arg) => arg.includes('STARTPTS')))
  assert.throws(() => introTrimArguments(-1), /invalid/)
})

test('intro end gate rejects input before readiness and missing native head frames', () => {
  const intro = {
    encoderStartedAt: 10,
    readyAt: 100,
    inputAt: 110,
    playAt: 115,
    firstPresentedFrame: { mediaTime: 0 },
    firstDraw: { mediaTime: 0.004 },
    proof: { cutSeconds: 0.9, frames: 54 },
  }
  assert.equal(assertIntroCapture(intro), 0.9)
  assert.throws(() => assertIntroCapture({ ...intro, inputAt: 90 }), /readiness/)
  assert.throws(
    () => assertIntroCapture({ ...intro, firstPresentedFrame: { mediaTime: 0.6 } }),
    /first frame/,
  )
  assert.throws(() => assertIntroCapture({ ...intro, firstDraw: { mediaTime: 0.6 } }), /beginning/)
})

test('audio failure classification is narrow and includes source resources/worklet', () => {
  for (const text of [
    '[bgm] ✗ MIDI 后端初始化失败 → BGM 静默:',
    '[bgm] MIDI AssetId 1 读取失败',
    '[sfx] AudioContext 不可用，音效播放器停用',
  ])
    assert.equal(isAudioFailureMessage('warning', text), true)
  for (const text of ['Canvas2D readback advisory', '[audio] MIDI initialized', 'metadata 404'])
    assert.equal(isAudioFailureMessage('warning', text), false)
  assert.equal(isAudioFailureMessage('log', '[audio] failure example'), false)
  for (const path of [
    '/extracted/sounds/1.wav',
    '/projects/pal/assets/migrated/music/001.mid',
    '/soundfont.sf3',
    '/spessasynth_processor.min.js',
  ])
    assert.equal(isAudioResource(`http://localhost${path}?v=current`), true)
  for (const path of ['/projects/pal/.type-pal/save-state.json', '/image.png', '/module.js'])
    assert.equal(isAudioResource(`http://localhost${path}`), false)
})

test('media gate proves stream identity, duration, actual frames, audio energy and cleanup', () => {
  const { info, pcm, stats } = recordedMediaSample()
  const result = assertCaptureMedia(info, pcm, stats)
  assert(result.rms > 0.06 && result.peak > 0.09)
  assert.equal(result.duration, 2)
})

for (const [name, mutate, pattern] of [
  ['silent', (m) => m.pcm.fill(0), /silent/],
  ['missing audio', (m) => m.info.streams.pop(), /audio stream/],
  [
    'wrong resolution',
    (m) => {
      m.info.streams[0].width = 800
    },
    /1280/,
  ],
  [
    'truncated',
    (m) => {
      m.info.format.duration = '0.1'
    },
    /empty capture/,
  ],
  [
    'duration drift',
    (m) => {
      m.info.format.duration = '7'
    },
    /drift/,
  ],
  [
    'no rendered canvas',
    (m) => {
      m.stats.canvasFrames = 0
    },
    /actual canvas/,
  ],
  [
    'cleanup failure',
    (m) => {
      m.stats.cleanup.prototypesRestored = false
    },
    /cleanup/,
  ],
  [
    'browser failure',
    (m) => {
      m.stats.failures.push('decoder error')
    },
    /deep-equal/,
  ],
  [
    'missing cleanup evidence',
    (m) => {
      m.stats.cleanup = {}
    },
    /cleanup/,
  ],
  ['nonfinite audio', (m) => m.pcm.writeFloatLE(Number.NaN), /nonfinite/],
])
  test(`media gate rejects ${name}`, () => {
    const input = recordedMediaSample()
    mutate(input)
    assert.throws(() => assertCaptureMedia(input.info, input.pcm, input.stats), pattern)
  })

test('圣姑家两条回访要求真实静音，主线无声、错起点或单个非零样本都拒绝', async () => {
  const { assertSplitSound } = await import('./capture-transcode.mjs')
  const { info, pcm, stats } = recordedMediaSample()
  pcm.fill(0)
  const semanticStart = { event: 'first-control-at-healers-home', scene: 's174', grid: [47, 14] }
  const report = {
    case: 'story',
    fragment: '157-bedside',
    engine: 'reforge',
    predecessor: { reportSha256: 'b'.repeat(64) },
    media: { semanticStart },
  }
  stats.audioContexts = 0
  const measure = () => assertCaptureMedia(info, pcm, stats, report)
  assert.equal(measure().peak, 0)
  report.fragment = '157'
  assert.throws(measure, /no application audio context/)
  report.fragment = '157-medicine'
  semanticStart.grid[0]++
  assert.throws(measure, assert.AssertionError)
  semanticStart.grid[0]--
  pcm.writeFloatLE(1e-8, pcm.length - 4)
  assert.throws(measure, /sound during silent scene/)
  const split = {
    fragment: report.fragment,
    peaks: [0, 0],
    decoded: ['game', 'reforge'].map((engine) => ({
      engine,
      sceneChecks: [
        { id: 'original-audio-channel', status: 'passed', silence: 'scripted', samples: 96000 },
      ],
    })),
  }
  assertSplitSound(split)
  assert.throws(() => assertSplitSound({ ...split, fragment: '157' }), /original audio/)
  assert.throws(() => assertSplitSound({ ...split, peaks: [0, 1] }), assert.AssertionError)
  split.decoded[1].sceneChecks[0].samples = 0
  assert.throws(() => assertSplitSound(split), assert.AssertionError)
})
