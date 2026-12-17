import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { tsImport } from 'tsx/esm/api'
import { installRenderedDialogueObservation } from './rendered-dialogue-observation.mjs'
import { inspectHiveNotices } from './temple-return-reward.mjs'

// Two disjoint bands stand for the field and the verified notice. The
// 205 peak distinguishes the two blend rules at level 31 (99 vs 100).
function reward(engine, count) {
  const game = engine === 'game'
  const colors = Array.from({ length: 256 }, (_, i) => [i, i, i])
  const oracle = {
    colors,
    rewardScroll: [
      [598, 205],
      [599, 0],
    ],
  }
  const samples = []
  const rows = []
  const text = '获得一个蜂巢'
  const slots = [{ slot: 'narration', lines: [text] }]
  function sample(peak, field) {
    const b = Buffer.alloc(2560, field)
    b[598] = peak
    b[599] = 0
    return samples.push(b.toString('base64')) - 1
  }
  const full = sample(205, 128)
  const battle = {
    engine,
    hive: count,
    rewardText: text,
    confirmationTimes: [60],
    rewardWindows: [],
  }
  const add = (atMs, pixels, shown, effects) =>
    rows.push({
      id: rows.length,
      atMs,
      pixels,
      effects,
      painted: false,
      marks: [],
      dialogue: shown ? 1 : null,
      slots: shown ? slots : [],
    })
  const start = 100,
    end = start + count * 1400
  if (!game) for (let i = start; i < end; i += 1400) battle.rewardWindows.push([i, i + 1400])
  for (let time = start; time < end; time += 40) add(time, full, true, { battle: game })
  // Keep the zero-grant control in battle, inside the time window. Drawing
  // the scroll on an already revealed world would fail for a second reason.
  if (!count) add(start, sample(128, 128), false, { battle: game })
  const fade = rows.length
  if (count) {
    const held = game ? { caller: 41128, held: true, paletteFade: 'out' } : { victoryReturn: true }
    for (const [ms, peak, field] of [
      [0, 188, 118],
      [140, 144, 90],
      [285, game ? 99 : 100, 62],
      [450, 48, 30],
      [590, 0, 0],
    ])
      add(end + ms, sample(peak, field), game, held)
  }
  add(end + 610, sample(0, 0), false, game ? { paletteFade: 'in' } : { victoryReturn: true })
  Object.assign(rows.at(-1), { painted: true, solidBlack: true })
  battle.endAtMs = end + 1250
  const inspect = () => inspectHiveNotices(rows, battle, (msg) => assert.fail(msg), samples, oracle)
  return { rows, inspect, fade, full, sample }
}

test('each full honeycomb notice precedes one frozen fade and a clean world reveal', () => {
  for (const engine of ['game', 'reforge']) {
    for (const count of [1, 2, 3]) {
      const { inspect } = reward(engine, count)
      const [notice] = inspect()
      assert.equal(notice.lastMs - notice.firstMs, count * 1400 - 40)
      assert.deepEqual(notice.fade.levels, [59, 45, 31, 15, 0])
    }
    const { rows, fade, full, inspect, sample } = reward(engine, 1)
    const badFrame = (index, pixels, reason) => {
      const prior = rows[index].pixels
      rows[index].pixels = pixels
      try {
        assert.throws(inspect, reason)
      } finally {
        rows[index].pixels = prior
      }
    }
    const invalidLevel = (index) => new RegExp(`held frame ${index} has no unique palette level`)
    badFrame(fade, full, invalidLevel(fade))
    badFrame(fade + 1, sample(205, 90), invalidLevel(fade + 1))
    badFrame(fade + 1, sample(144, 128), invalidLevel(fade + 1))
    badFrame(fade + 3, rows[fade + 1].pixels, invalidLevel(fade + 3))
    badFrame(fade - 2, rows[fade].pixels, /missing-honeycomb-scroll-pixels/)
    rows.at(-1).slots = rows[0].slots
    assert.throws(inspect, /reward must clear/)
  }
})

test('a battle without a grant cannot show a honeycomb scroll', () => {
  const { rows, inspect, full } = reward('game', 0)
  assert.deepEqual(inspect(), [])
  rows[0].pixels = full
  assert.throws(inspect, /wrong-honeycomb-narration-or-lifetime/)
})

test('the standalone hillside probe submits the actual Game battle scroll after the draw', async () => {
  const { default: config } = await tsImport('./temple-return-game.config.mts', import.meta.url)
  const path = fileURLToPath(
    new URL('../../packages/game/src/present/battle/present-battle.ts', import.meta.url),
  )
  let source = await readFile(path, 'utf8')
  for (const plugin of config.plugins.flat(Infinity)) {
    if (typeof plugin.transform !== 'function') continue
    const result = await plugin.transform(source, path)
    if (result) source = result.code ?? result
  }

  // Run the native dialogue block between the fighter draw and settlement,
  // with the same observer used by the standalone browser.
  const begin = source.indexOf('if (gs.dialogBoxKept)')
  const end = source.indexOf('const settlement = state.settlement', begin)
  assert(begin >= 0 && end > begin)
  const draw = new Function(
    'globalThis',
    'drawDialogBox',
    'gs',
    'assets',
    'fb',
    source.slice(begin, end),
  )
  const frames = []
  const host = {
    __bossForeground: { dialoguePainted: (scene, slots) => frames.push({ scene, slots }) },
  }
  new Function('globalThis', `(${installRenderedDialogueObservation})()`)(host)
  const box = { style: 'narration', currentLineText: '获得一个蜂巢', shownLines: [] }
  const state = { wNumScene: 7, dialogBox: box }
  const render = (paint) => draw(host, paint, state, {}, {})
  const failure = new Error('scroll draw rejected')
  const fail = () => {
    throw failure
  }
  assert.throws(
    () => render(fail),
    (error) => error === failure,
  )
  assert.deepEqual(frames, [])
  render((_fb, current) => assert.equal(current, box))
  assert.deepEqual(frames, [
    {
      scene: 's006',
      slots: [
        {
          slot: 'narration',
          speaker: null,
          portrait: null,
          lines: ['获得一个蜂巢'],
          portraitLayout: false,
        },
      ],
    },
  ])
})
