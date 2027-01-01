import assert from 'node:assert/strict'
import test from 'node:test'
import vm from 'node:vm'
import { installLocalCapture } from './capture-browser.mjs'
import { assertIntroCapture } from './capture-local.mjs'

import { chapterFrameParkingScript } from './continuous-frame-parking.mjs'
import { continuousRecordingScript } from './continuous-story-recording.mjs'
import { shushanPlan } from './shushan-chapter.mjs'
import { checkpointOptions, dockPlan, requestedChapter } from './suzhou-chapter.mjs'

// This tests instrumentation ownership/overload contracts, not browser PCM or image fidelity.
// The independent native Chrome sample supplies that evidence.
function harness({
  script = `(${installLocalCapture.toString()})()`,
  codec = true,
  obscured = false,
  taintAtEnd = false,
  deterministic = false,
} = {}) {
  const contexts = []
  const callbacks = new Map()
  const tracks = []
  const streamListeners = new Set()
  let frameId = 0
  let observing = false
  const logs = []
  const listeners = new Map()
  const recorders = []
  const videos = []
  let reads = 0
  let time = 0
  class Track {
    readyState = 'live'
    constructor() {
      tracks.push(this)
    }
    stop() {
      this.readyState = 'ended'
    }
  }
  class Stream {
    constructor(tracks = [new Track()]) {
      this.tracks = tracks
    }
    getTracks() {
      return this.tracks
    }
    getAudioTracks() {
      return this.tracks
    }
    addTrack(track) {
      this.tracks.push(track)
    }
    addEventListener(type, callback) {
      assert.equal(type, 'addtrack')
      streamListeners.add(callback)
    }
    removeEventListener(type, callback) {
      assert.equal(type, 'addtrack')
      streamListeners.delete(callback)
    }
  }
  class Node {
    constructor(context) {
      this.context = context
      this.edges = []
      this.gain = { value: 1 }
    }
    connect(destination, output = 0, input = 0) {
      if (input !== 0) throw new Error('native bad input')
      if (!this.edges.some((edge) => edge.destination === destination && edge.output === output))
        this.edges.push({ destination, output })
      return destination
    }
    disconnect(destination, output, input = 0) {
      if (input !== 0) throw new Error('native bad input')
      if (destination === undefined) this.edges = []
      else if (typeof destination === 'number')
        this.edges = this.edges.filter((edge) => edge.output !== destination)
      else {
        if (
          !this.edges.some(
            (edge) =>
              edge.destination === destination && (output === undefined || edge.output === output),
          )
        )
          throw new Error('native missing connection')
        this.edges = this.edges.filter(
          (edge) =>
            !(edge.destination === destination && (output === undefined || edge.output === output)),
        )
      }
    }
  }
  const original = { connect: Node.prototype.connect, disconnect: Node.prototype.disconnect }
  class Context {
    state = 'running'
    currentTime = 0
    async suspend() {
      this.state = 'suspended'
    }
    constructor() {
      this.destination = new Node(this)
      contexts.push(this)
    }
    createMediaStreamDestination() {
      this.mixed = Object.assign(new Node(this), { stream: new Stream() })
      return this.mixed
    }
    createConstantSource() {
      const clock = Object.assign(new Node(this), {
        offset: { value: 1 },
        start: () => {
          clock.running = true
        },
        stop: () => {
          clock.running = false
        },
      })
      this.clock = clock
      return clock
    }
    createMediaStreamSource() {
      return new Node(this)
    }
    createGain() {
      return new Node(this)
    }
    async resume() {
      this.state = 'running'
    }
    async close() {
      this.state = 'closed'
    }
    decodeAudioData(_bytes, success, failure) {
      if (this.decodeFailure) throw this.decodeFailure
      const result = this.decodeResult ?? Promise.resolve({ decoded: true })
      if (success || failure) void result.then(success, failure)
      return result
    }
  }
  class Recorder {
    constructor(_stream, config) {
      this.config = config
      recorders.push(this)
    }
    static isTypeSupported() {
      return codec
    }
    state = 'inactive'
    registrations = new Map()
    addEventListener(name, callback) {
      this.registrations.set(name, callback)
    }
    pause() {
      this.state = 'paused'
      this.registrations.get('pause')?.()
    }
    resume() {
      this.state = 'recording'
      this.registrations.get('resume')?.()
    }
    mimeType = 'video/webm;codecs=vp9,opus'
    start() {
      this.state = 'recording'
    }
    stop() {
      this.state = 'inactive'
      this.ondataavailable({ data: new Blob(['sample']) })
      this.onstop()
    }
  }
  const canvas = {
    width: 320,
    height: 200,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 640, height: 400 }),
  }
  const output = {
    getContext: () => ({
      fillRect() {},
      drawImage() {},
      getImageData() {
        if (taintAtEnd && ++reads > 1) throw new Error('SecurityError: tainted output')
      },
    }),
    captureStream: () => new Stream(),
  }
  const env = {
    AudioNode: Node,
    AudioContext: Context,
    BaseAudioContext: Context,
    MediaRecorder: Recorder,
    MediaStream: Stream,
    MutationObserver: class {
      observe() {
        observing = true
      }
      disconnect() {
        observing = false
      }
    },
    document: {
      querySelectorAll: (selector) =>
        selector === 'canvas#screen' ? [canvas] : selector === 'video' ? videos : [],
      createElement: () => ({ ...output }),
      elementsFromPoint: () => [obscured ? { tagName: 'DIV', ...canvas } : (videos[0] ?? canvas)],
    },
    getComputedStyle: () => ({
      display: 'block',
      visibility: 'visible',
      opacity: '1',
      position: 'fixed',
      objectFit: 'contain',
    }),
    performance: deterministic ? { now: () => time } : performance,
    structuredClone,
    URL,
    Blob,
    Uint8Array,
    btoa,
    location: { href: 'http://localhost/', origin: 'http://localhost' },
    innerWidth: 640,
    innerHeight: 400,
    setTimeout,
    clearTimeout,
    requestAnimationFrame: (callback) => {
      callbacks.set(++frameId, callback)
      return frameId
    },
    cancelAnimationFrame: (id) => callbacks.delete(id),
    console: { error: (...args) => logs.push(args.join(' ')) },
    addEventListener: (name, callback) => listeners.set(name, callback),
    removeEventListener: (name, callback) => {
      if (listeners.get(name) === callback) listeners.delete(name)
    },
  }
  env.window = env
  vm.runInNewContext(script, env)
  const videoListeners = new Map()
  const video = {
    tagName: 'VIDEO',
    src: 'http://localhost/intro.mp4',
    readyState: 0,
    currentTime: 0,
    videoWidth: 288,
    videoHeight: 180,
    volume: 1,
    muted: false,
    getBoundingClientRect: canvas.getBoundingClientRect,
    captureStream: () => new Stream(),
    addEventListener: (type, listener) => videoListeners.set(type, listener),
    removeEventListener: (type, callback) => {
      if (videoListeners.get(type) === callback) videoListeners.delete(type)
    },
    requestVideoFrameCallback: (callback) => {
      video.frameCallback = callback
      return 1
    },
    cancelVideoFrameCallback(id) {
      if (id === 1) video.frameCallback = undefined
    },
  }
  return {
    api: env.__localCapture,
    mixer: contexts[0],
    Context,
    Node,
    original,
    listeners,
    logs,
    recorders,
    videos,
    video,
    videoListeners,
    assertReleased({ cleanup }) {
      assert.deepEqual(
        { ...cleanup },
        {
          complete: true,
          prototypesRestored: true,
          mixerClosed: true,
          tracksEnded: true,
        },
      )
      assert.equal(callbacks.size, 0, 'pending animation')
      assert.equal(observing, false, 'active DOM observer')
      assert.deepEqual([...listeners.keys()], [])
      assert.deepEqual([...videoListeners.keys()], [])
      assert.equal(streamListeners.size, 0, 'active track listener')
      assert.equal(
        tracks.filter((track) => track.readyState === 'live').length,
        0,
        'live capture tracks',
      )
    },
    nextPaint: (at) => {
      if (at !== undefined) {
        for (const context of contexts)
          if (context.state === 'running') context.currentTime += (at - time) / 1000
        time = at
      }
      for (const [id, callback] of [...callbacks]) {
        if (callbacks.delete(id)) callback(deterministic ? time : performance.now())
      }
    },
  }
}

test('a silent opening clocks only the recording track and cannot stand in for game audio', async () => {
  const h = harness()
  h.api.arm({ videoPath: null })
  const { clock, mixed } = h.mixer
  assert.equal(clock.running, true)
  assert.equal(clock.offset.value, 0)
  assert.deepEqual(
    clock.edges.map((e) => e.destination),
    [mixed],
  )
  assert.equal(h.api.state().audioContexts, 0)
  const app = new h.Context()
  new h.Node(app).connect(app.destination)
  assert.equal(h.api.state().audioContexts, 1)
  h.assertReleased(await h.api.finish(true))
  assert.equal(clock.running, false)
  assert.deepEqual(clock.edges, [])
})

test('tap preserves native return, does not reroute speakers, deduplicates repeated connect', async () => {
  const h = harness(),
    app = new h.Context(),
    source = new h.Node(app)
  assert.equal(source.connect(app.destination), app.destination)
  source.connect(app.destination)
  assert.equal(source.edges.length, 2)
  assert.equal(source.edges.filter((edge) => edge.destination === app.destination).length, 1)
  const state = await h.api.finish(true)
  h.assertReleased(state)
  assert.equal(app.state, 'running', 'recording cleanup cannot close the game context')
  assert.deepEqual(
    source.edges.map((edge) => edge.destination),
    [app.destination],
  )
})

for (const mode of ['all', 'output', 'destination', 'destination-output', 'full-overload'])
  test(`disconnect ${mode} removes its tap and permits a clean reconnect`, async () => {
    const h = harness(),
      app = new h.Context(),
      source = new h.Node(app)
    source.connect(app.destination, 1)
    const args = {
      all: [],
      output: [1],
      destination: [app.destination],
      'destination-output': [app.destination, 1],
      'full-overload': [app.destination, 1, 0],
    }[mode]
    source.disconnect(...args)
    assert.equal(source.edges.length, 0)
    source.connect(app.destination, 1)
    assert.equal(source.edges.length, 2)
    await h.api.finish(true)
    assert.equal(source.edges.length, 1)
  })

test('native disconnect rejection does not drop recording state; intermediate routes are untouched', async () => {
  const h = harness(),
    app = new h.Context(),
    source = new h.Node(app),
    intermediate = new h.Node(app)
  source.connect(app.destination)
  source.connect(intermediate)
  assert.throws(() => source.disconnect(app.destination, 0, 1), /native bad input/)
  assert.equal(source.edges.length, 3)
  source.disconnect(intermediate)
  assert.equal(source.edges.length, 2)
  await h.api.finish(true)
  assert.equal(source.edges.length, 1)
})

test('decode observer preserves Promise identity and native callbacks on success', async () => {
  const h = harness(),
    app = new h.Context()
  const decoded = { actualBuffer: true }
  app.decodeResult = Promise.resolve(decoded)
  let callback
  const result = app.decodeAudioData(new ArrayBuffer(1), (value) => {
    callback = value
  })
  assert.equal(result, app.decodeResult)
  assert.equal(await result, decoded)
  assert.equal(callback, decoded)
  assert.deepEqual([...h.api.state().failures], [])
  await h.api.finish(true)
})

test('decode observer preserves synchronous native throws', async () => {
  const h = harness(),
    app = new h.Context()
  const error = new TypeError('native invalid decode argument')
  app.decodeFailure = error
  assert.throws(
    () => app.decodeAudioData(null),
    (caught) => caught === error,
  )
  const result = await h.api.finish()
  assert.equal(result.phase, 'failed')
  assert.match(result.failures.join(' '), /native invalid decode argument/)
  h.assertReleased(result)
})

test('SFX decode rejection fails capture while another BGM output remains connected', async () => {
  const h = harness(),
    sfx = new h.Context(),
    bgm = new h.Context(),
    music = new h.Node(bgm)
  music.connect(bgm.destination)
  h.api.arm({ videoPath: null })
  const error = new Error('native SFX decode rejected')
  sfx.decodeResult = Promise.reject(error)
  let callback
  const promise = sfx.decodeAudioData(new ArrayBuffer(1), undefined, (value) => {
    callback = value
  })
  assert.equal(promise, sfx.decodeResult)
  await assert.rejects(promise, (caught) => caught === error)
  assert.equal(callback, error)
  assert.equal(bgm.state, 'running')
  assert(music.edges.some((edge) => edge.destination === bgm.destination))
  const result = await h.api.finish()
  assert.equal(result.phase, 'failed')
  assert.match(result.failures.join(' '), /audio decode failed/)
  assert.deepEqual(h.logs, [
    '[local-capture] audio decode failed: Error: native SFX decode rejected',
  ])
  h.assertReleased(result)
  assert.equal(bgm.state, 'running')
  await assert.rejects(() => h.api.chunk(0, 100), /no completed capture/)
})

test('stop returns actual ownership counters and restores originals without closing source contexts', async () => {
  const h = harness(),
    app = new h.Context(),
    source = new h.Node(app)
  source.connect(app.destination)
  h.api.arm({ videoPath: null })
  assert.throws(() => h.api.arm({ videoPath: null }), /cannot be armed/)
  const result = await h.api.finish()
  assert.equal(result.phase, 'stopped')
  assert.equal(result.canvasFrames, 1)
  assert.equal(result.audioContexts, 1)
  h.assertReleased(result)
  assert.equal(app.state, 'running')
  assert.equal(h.Node.prototype.connect, h.original.connect)
  assert.equal(h.Node.prototype.disconnect, h.original.disconnect)
  assert.equal(await h.api.chunk(0, 100), btoa('sample'))
})

test('intro records the real title first and cannot release story input before encoded readiness', async () => {
  const h = harness()
  h.api.arm({ startOnVideo: true, videoPath: '/intro.mp4' })
  assert.equal(h.api.state().canvasFrames, 1)
  assert.equal(h.api.state().phase, 'recording')
  let ready = false
  const warmup = h.api.warmup().then((bytes) => {
    ready = true
    return bytes
  })
  h.recorders[0].onstart()
  await Promise.resolve()
  assert.equal(ready, false, 'onstart alone is not actual encoded-frame proof')
  h.recorders[0].ondataavailable({ data: new Blob(['native video chunk']) })
  assert.equal(await warmup, btoa('native video chunk'))
  h.api.ready({ cutSeconds: 0.9, frames: 54, sha256: 'proof' })
  h.listeners.get('keydown')({ type: 'keydown', code: 'Enter' })
  assert(h.api.state().intro.inputAt >= h.api.state().intro.readyAt)
  assert(h.api.state().events.some((event) => event.kind === 'story-start-input'))
  await h.api.finish(true)
})

test('early new-story input is rejected instead of accepting an unprimed intro', async () => {
  const h = harness()
  h.api.arm({ startOnVideo: true, videoPath: '/intro.mp4' })
  h.listeners.get('keydown')({ type: 'keydown', code: 'Enter' })
  assert.equal(h.api.state().phase, 'failed')
  assert.match(h.api.state().failures.join(' '), /before verified encoder/)
  const result = await h.api.finish(true)
  h.assertReleased(result)
})

test('ordinary capture rejects a later taint on the same canvas', async () => {
  const h = harness({ taintAtEnd: true })
  h.api.arm({ videoPath: null })
  h.nextPaint()
  assert.equal(h.api.state().canvasFrames, 2)
  const result = await h.api.finish()
  assert.equal(result.phase, 'failed')
  assert.match(result.failures.join(' '), /origin-clean.*tainted/)
  h.assertReleased(result)
  await assert.rejects(() => h.api.chunk(0, 100), /no completed capture/)
})

test('intro final origin-clean gate still rejects later taint after safe title warmup', async () => {
  const h = harness({ taintAtEnd: true })
  h.api.arm({ startOnVideo: true, videoPath: '/intro.mp4' })
  h.recorders[0].onstart()
  const result = await h.api.finish()
  assert.equal(result.phase, 'failed')
  assert.match(result.failures.join(' '), /origin-clean.*tainted/)
  h.assertReleased(result)
  await assert.rejects(() => h.api.chunk(0, 100), /no completed capture/)
})

test('native black video layer cannot masquerade as a captured first decoded video frame', async () => {
  const h = harness()
  h.api.arm({ startOnVideo: true, videoPath: '/intro.mp4' })
  h.recorders[0].onstart()
  h.recorders[0].ondataavailable({ data: new Blob(['decoded title prefix']) })
  await h.api.warmup()
  h.api.ready({ cutSeconds: 0.9, frames: 54 })
  h.listeners.get('keydown')({ type: 'keydown', code: 'Enter' })
  h.videos.push(h.video)
  h.nextPaint()
  assert.equal(
    h.api.state().intro.firstDraw,
    undefined,
    'readyState=0 is a black layer, not drawImage(video)',
  )
  h.videoListeners.get('play')()
  h.video.frameCallback(performance.now(), { mediaTime: 0, presentedFrames: 1 })
  h.video.readyState = 2
  h.video.currentTime = 0.6
  h.nextPaint()
  assert.equal(h.api.state().intro.firstDraw.mediaTime, 0.6)
  assert.throws(() => assertIntroCapture(h.api.state().intro), /composition missed its beginning/)
  h.video.currentTime = 0.7
  h.nextPaint()
  assert.equal(
    h.api.state().intro.firstDraw.mediaTime,
    0.6,
    'later frames cannot replace the first actual draw',
  )
  h.assertReleased(await h.api.finish(true))
})

for (const [name, options, expected] of [
  ['codec', { codec: false }, /MediaRecorder unavailable/],
  ['unknown overlay', { obscured: true }, /obscured/],
])
  test(`${name} failure cannot provide a successful payload`, async () => {
    const h = harness(options)
    h.api.arm({ videoPath: null })
    const result = await h.api.finish()
    assert.equal(result.phase, 'failed')
    assert.match(result.failures.join(' '), expected)
    h.assertReleased(result)
    await assert.rejects(() => h.api.chunk(0, 100), /no completed capture/)
  })

test('005 recorder parking owns playheads and excludes only the native recorder hold from marks', async () => {
  const h = harness({ deterministic: true })
  const running = new h.Context()
  const suspended = new h.Context()
  await suspended.suspend()
  new h.Node(running).connect(running.destination)
  new h.Node(suspended).connect(suspended.destination)
  h.api.arm({ videoPath: null })
  h.nextPaint(100)
  const pending = h.api.parkChapterBoundary('005/8')
  h.nextPaint(116)
  h.nextPaint(132)
  const park = await pending
  assert.equal(park.wallFrom, 132)
  assert.equal(h.recorders[0].state, 'paused')
  assert.equal(running.state, 'suspended')
  assert.deepEqual([...park.playheads.audioSeconds], [0.132, 0.132])
  h.nextPaint(1132)
  assert.equal(h.api.state().elapsedMs, 1132)
  assert.equal(h.api.state().activeElapsedMs, 132)
  assert.equal(h.api.state().renderedFrames, park.frames)
  running.currentTime++
  await assert.rejects(h.api.releaseChapterBoundary('005/8'), /media advanced during the park/)
  running.currentTime = 0.132
  const release = await h.api.releaseChapterBoundary('005/8')
  assert.equal(release.wallThrough, 1132)
  assert.equal(running.state, 'running')
  assert.equal(suspended.state, 'suspended')
  h.nextPaint(1232)
  const result = await h.api.finish()
  assert.equal(result.durationMs, 1232)
  assert.equal(result.activeDurationMs, 232)
  assert.equal(result.boundaryPauses.length, 1)
  h.assertReleased(result)
})

test('a continuous panel budgets the actual plan and still stops on the first excess byte', async () => {
  // Reuse the immutable chunk. Only Blob sizes cross the recorder callback.
  const mib = 1024 ** 2
  const part = new Blob([new Uint8Array(mib)])
  for (const [plan, limit] of [
    [null, 512 * mib],
    [shushanPlan('121'), 512 * mib],
    [shushanPlan('126'), 679_680_000],
    [shushanPlan(), 2048 * mib],
  ]) {
    const h = harness({ script: plan ? continuousRecordingScript(8, plan) : undefined })
    h.api.arm({ videoPath: null })
    const [recorder] = h.recorders
    if (plan) {
      assert.equal(recorder.config.videoBitsPerSecond, 3_584_000)
      assert.equal(recorder.config.audioBitsPerSecond, 192_000)
    }
    for (let i = 0; i < Math.floor(limit / mib); i++) recorder.ondataavailable({ data: part })
    if (limit % mib) recorder.ondataavailable({ data: part.slice(0, limit % mib) })
    assert.equal(h.api.state().phase, 'recording')
    recorder.ondataavailable({ data: part.slice(0, 1) })
    assert.equal(h.api.state().phase, 'failed')
    assert.equal(recorder.state, 'inactive')
    assert.equal(h.api.state().failures[0], 'capture byte budget exceeded')
    h.assertReleased(await h.api.finish())
  }
})

test('the installed native gate parks the entire plan, the recorder pauses only between fragments', async () => {
  for (const option of ['suzhou', ...Object.keys(checkpointOptions)]) {
    const chapter = requestedChapter({ [option]: true })
    const full = dockPlan(chapter)()
    for (const plan of [full, dockPlan(chapter)(full[1]), dockPlan(chapter)(full[0])]) {
      const h = harness({ deterministic: true, script: continuousRecordingScript(chapter, plan) })
      h.api.arm({ videoPath: null })
      let at = 100
      h.nextPaint(at)
      for (const fragment of [...plan, '999']) {
        const host = {
          addEventListener() {},
          structuredClone,
          performance: { now: () => at },
          __continuousStoryFragment: fragment,
        }
        vm.runInNewContext(chapterFrameParkingScript(chapter, plan), host)
        const gate = host.__chapterFrameParking
        const frame = gate.enter('reforge', at)
        gate.finish(frame, () => ({ scene: 's059' }))
        const park = () => gate.park({ fragment, scene: 's059', renderId: 1 })
        if (!plan.includes(fragment)) {
          assert.throws(park, /missing chapter boundary paint/)
          await assert.rejects(h.api.parkChapterBoundary(`${fragment}/1`), /parking boundary/)
          continue
        }
        const { id } = park()
        await assert.rejects(h.api.parkChapterBoundary(`${id}x`), /parking boundary/)
        if (fragment === plan.at(-1)) {
          await assert.rejects(h.api.parkChapterBoundary(id), /parking boundary/)
          continue
        }
        const pending = h.api.parkChapterBoundary(id)
        at += 16
        h.nextPaint(at)
        at += 16
        h.nextPaint(at)
        assert.equal((await pending).id, id)
        await h.api.releaseChapterBoundary(id)
      }
      h.nextPaint(at + 100)
      const result = await h.api.finish()
      assert.deepEqual(
        Array.from(result.boundaryPauses, (q) => q.id),
        plan.slice(0, -1).map((id) => `${id}/1`),
      )
      h.assertReleased(result)
    }
  }
})
