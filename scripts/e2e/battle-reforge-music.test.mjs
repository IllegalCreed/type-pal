import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { setImmediate } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import { register } from 'tsx/esm/api'
import ts from 'typescript'

const bgm = fileURLToPath(new URL('../../packages/reforge/src/audio/bgm.ts', import.meta.url))

async function observe(config, probes) {
  const loader = register({ namespace: config })
  const previous = process.env.Q2_DEFEAT_ENGINE
  process.env.Q2_DEFEAT_ENGINE = 'reforge'
  try {
    const {
      default: { plugins },
    } = await loader.import(config, import.meta.url)
    const selected = plugins.filter((p) => probes.includes(p.name))
    assert.deepEqual(
      selected.map((p) => p.name),
      probes,
    )
    let code = readFileSync(bgm, 'utf8')
    for (const plugin of selected) code = (await plugin.transform(code, bgm, {})).code
    // Exercise the actual request owner and its cancellation guard. The browser
    // adapter is supplied through the player's runtime parameter.
    const start = code.indexOf('export function createBgmPlayerWithRuntime(')
    const end = code.indexOf('export function createBgmPlayer(', start)
    assert(start >= 0 && end > start)
    const result = ts.transpileModule(code.slice(start, end), {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
      reportDiagnostics: true,
    })
    assert.deepEqual(result.diagnostics, [])
    return result.outputText
  } finally {
    if (previous === undefined) delete process.env.Q2_DEFEAT_ENGINE
    else process.env.Q2_DEFEAT_ENGINE = previous
    await loader.unregister()
  }
}

function playback(code, events, hooks) {
  const timers = new Set()
  const context = {
    exports: {},
    ...hooks,
    setTimeout(fn) {
      timers.add(fn)
      return fn
    },
    clearTimeout(fn) {
      timers.delete(fn)
    },
  }
  vm.runInNewContext(code, context)
  let selected
  const player = context.exports.createBgmPlayerWithRuntime(
    {
      async readBytes(asset) {
        const track = asset.split('.').at(-1)
        const file = new URL(
          `../../projects/pal/assets/migrated/music/${track}.mid`,
          import.meta.url,
        )
        return new Uint8Array(readFileSync(file)).buffer
      },
    },
    {
      context: { state: 'running' },
      async initialize() {
        return {
          loadNewSongList([song]) {
            selected = song.fileName
          },
          play() {
            events.push(['play', selected])
          },
          pause() {
            events.push(['pause', selected])
          },
          fadeTo() {},
          cancelFade() {},
        }
      },
    },
  )
  const finishFade = async () => {
    assert.equal(timers.size, 1)
    for (const finish of timers) finish()
    await setImmediate()
  }
  return { player, finishFade }
}

test('boss probes distinguish a requested fade from a committed music stop', async (t) => {
  const code = await observe('./boss-entrances/vite.config.mts', [
    'scripted-defeat-observation',
    'world-boss-frame-observation',
  ])
  const events = []
  const { player, finishFade } = playback(code, events, {
    __defeat: {
      music: (...args) => events.push(['started', ...args]),
      musicStop: (...args) => events.push(['stopped', ...args]),
    },
    __bossMusicFade: (...args) => events.push(['fade', ...args]),
  })
  t.after(() => player.dispose())
  const scene = 'music.pal.036'
  player.play(scene)
  await setImmediate()
  player.stop(300)
  player.play(scene)
  await setImmediate()
  assert.deepEqual(events, [
    ['play', scene],
    ['started', scene, 'running'],
    ['fade', scene, 300, 'running'],
  ])
  events.length = 0
  player.stop(100)
  await finishFade()
  assert.deepEqual(events, [
    ['fade', scene, 100, 'running'],
    ['pause', scene],
    ['stopped', scene, 'running'],
  ])
})

test('bee replay binds the immediate stop to the last audible score', async (t) => {
  const code = await observe('./battle-world-bee-reforge.config.mts', ['reforge-world-bee-trace'])
  const events = []
  const { player } = playback(code, events, {
    __beeWorld: { music: (...args) => events.push(['observed', ...args]) },
  })
  t.after(() => player.dispose())
  const victory = 'music.pal.003'
  player.play(victory)
  await setImmediate()
  player.play('music.pal.037')
  player.stop()
  await setImmediate()
  assert.deepEqual(events, [
    ['play', victory],
    ['observed', 'play', victory, 'running'],
    ['pause', victory],
    ['observed', 'stop', victory, 'running'],
  ])
})
