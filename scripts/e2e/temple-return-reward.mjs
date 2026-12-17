import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { heldPaletteLevels } from './held-palette-fade.mjs'

export const hiveText = '获得一个蜂巢'

// The last reward is held on the canvas until the field is painted under
// black. Keep those frames separate from the timed, full-brightness notice.
function inspectRewardFade(rows, battle, samples, oracle, scroll) {
  const game = battle.engine === 'game'
  // Use the renderer boundary, not the last matching image. A stale full
  // scroll on the first fade frame must not extend its own deadline.
  const start = rows.findIndex(
    (row) =>
      row.atMs >= battle.confirmationTimes.at(-1) &&
      (game ? row.effects.caller === 41128 && row.effects.held : row.effects.victoryReturn),
  )
  const source = rows[start - 1]
  assert(
    source && scroll[source.pixels] && source.slots.length === 1,
    'honeycomb scroll must be present at the actual victory handoff',
  )
  const reveal = rows.find((r) => r.id > source.id && r.painted)
  assert(
    reveal?.solidBlack && !reveal.slots.length && !reveal.marks.length,
    'reward must clear before the first world paint under black',
  )
  assert(game ? reveal.effects.paletteFade === 'in' : reveal.effects.victoryReturn)
  const tail = rows.slice(source.id + 1, reveal.id)
  assert(tail.length && source.atMs < tail[0].atMs && reveal.atMs <= battle.endAtMs)
  const elapsed = tail.at(-1).atMs - tail[0].atMs
  assert(elapsed >= 500 && elapsed <= 700, 'expected a 600ms reward fade')
  for (const row of tail) {
    const { effects } = row
    assert(!row.painted && !row.world && !row.marks.length && !effects.battle)
    if (game) {
      assert(effects.held && effects.paletteFade === 'out' && effects.caller === 41128)
      assert.equal(row.dialogue, source.dialogue)
      assert.deepEqual(row.slots, source.slots)
    } else {
      assert(effects.victoryReturn && !row.slots.length)
    }
  }
  const image = (row) => Buffer.from(samples[row.pixels], 'base64')
  const levels = heldPaletteLevels(
    battle.engine,
    oracle.colors,
    image(source),
    tail.map((row) => ({ id: row.id, pixels: image(row) })),
  )
  assert(
    levels[0] > 0 && levels.at(-1) === 0 && new Set(levels).size >= 3,
    'held reward did not fade through intermediate shades to black',
  )
  return { firstFrame: tail[0].id, lastFrame: tail.at(-1).id, elapsed, levels }
}

export function inspectHiveNotices(rows, battle, issue, samples, oracle) {
  assert.equal(battle.rewardText, hiveText)
  const notices = [],
    visibleFrames = []
  const scroll = samples.map((b) => {
    const pixels = Buffer.from(b, 'base64')
    return oracle.rewardScroll.every(([i, v]) => pixels[i] === v)
  })
  const fade = battle.hive ? inspectRewardFade(rows, battle, samples, oracle, scroll) : undefined
  for (const r of rows) {
    const tagged = r.slots.some(
      (s) => s.ids?.includes('dlg.13119') || s.lines?.join('') === hiveText,
    )
    const drawn = scroll[r.pixels]
    if (!tagged && !drawn) continue
    const slot = r.slots[0]
    if (
      tagged &&
      (r.slots.length !== 1 ||
        slot.slot !== 'narration' ||
        slot.speaker ||
        slot.portrait ||
        slot.portraitLayout ||
        slot.lines.join('') !== hiveText ||
        (slot.ids?.length && !equal(slot.ids, ['dlg.13119'])))
    )
      issue('wrong-honeycomb-dialogue-identity', r)
    const held = fade && r.id >= fade.firstFrame && r.id <= fade.lastFrame
    if (tagged && !drawn && !held) issue('missing-honeycomb-scroll-pixels', r)
    if (!drawn) continue
    if (
      battle.hive === 0 ||
      r.atMs < battle.confirmationTimes.at(-1) ||
      r.atMs > battle.endAtMs ||
      (r.painted && !r.effects.battle)
    )
      issue('wrong-honeycomb-narration-or-lifetime', r)
    visibleFrames.push(r)
    const prev = notices.at(-1)
    if (prev && r.id === prev.lastFrame + 1) {
      prev.lastFrame = r.id
      prev.lastMs = r.atMs
    } else notices.push({ firstFrame: r.id, lastFrame: r.id, firstMs: r.atMs, lastMs: r.atMs })
  }
  // Game draws the original notice directly into the battle framebuffer. Reforge
  // also exposes its exact victory activity, which must cover the same pixels.
  const windows = battle.rewardWindows
  const observed = visibleFrames.map((f) => f.atMs)
  const covered = windows.length
    ? windows.every(([start, end]) => {
        const at = observed.filter((time) => time >= start - 40 && time <= end + 40)
        return end - start >= 1200 && at.length >= 2 && at.at(-1) - at[0] >= 1100
      }) &&
      observed.every((time) =>
        windows.some(([start, end]) => time >= start - 40 && time <= end + 40),
      )
    : notices.reduce(
        (total, n) => total + Math.max(1, Math.round((n.lastMs - n.firstMs) / 1400)),
        0,
      ) === battle.hive
  if (!covered || notices.some((n) => n.lastMs - n.firstMs < 1000))
    issue('native-honeycomb-grant-without-matching-narration', null, {
      notices,
      windows,
      hive: battle.hive,
    })
  if (fade) notices.at(-1).fade = fade
  return notices
}
