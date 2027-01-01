import assert from 'node:assert/strict'
import palette from '../../data/extracted/data/palette/0.json' with { type: 'json' }
import { heldPaletteLevels } from './held-palette-fade.mjs'
import { defeatedNotices, stock } from './suzhou-battle-contract.mjs'

// Original onBattleEnd address, exclusive d100 bound (0 = no draw),
// item and dialogue. 402 goes straight to the give instruction.
const loot = {
  401: [41012, 20, 87, 13116],
  402: [41008, 0, 104, 13115],
  403: [41027, 12, 115, 13119],
  404: [41022, 16, 131, 13118],
}

function rule({ commands, enemies, locale }, id) {
  const { onDefeated } = enemies.find((e) => e.id === id)
  const raw = loot[Number(id.slice(6))]
  if (!raw) {
    assert(!onDefeated?.length)
    return
  }
  const [ip, threshold, item, message] = raw
  const itemId = String(item)
  const text = `dlg.${message}`
  const give = ip + Number(!!threshold)
  if (threshold) {
    assert.deepEqual([commands[ip].opcode, commands[ip].operands], [6, [threshold, 0, 0]])
  }
  const [grant, style, note, end] = commands.slice(give, give + 4)
  assert.deepEqual(
    [grant.op, grant.itemId, grant.count, style.op, note.op, note.messageIndex, note.text, end.op],
    ['giveItem', item, 0, 'setDialogStyleNarration', 'showDialog', message, locale[text], 'end'],
  )
  const cue = { identity: { kind: 'narration' }, slot: 'narration', rows: [{ text }] }
  const body = [
    { kind: 'giveItem', itemId },
    { kind: 'dialog', cue },
  ]
  assert.deepEqual(
    onDefeated,
    threshold
      ? [{ kind: 'branch', cond: { kind: 'chance', percent: threshold - 1 }, then: body }]
      : body,
  )
  return { itemId, threshold, text: note.text }
}

function add(inventory, itemId, count) {
  assert(Number.isSafeInteger(count) && count > 0)
  const found = inventory.find((entry) => entry.itemId === itemId)
  if (found) found.count += count
  else inventory.push({ itemId, count })
}

export function forestStock(ctx, spec, ledger, index = Infinity) {
  const inventory = stock(JSON.parse(ctx.original))
  for (const v of spec.visits)
    if (v.item && v.leg < index) add(inventory, String(v.item), v.count ?? 1)
  for (const itemId of ledger.items) add(inventory, itemId, 1)
  return inventory
}

// Chromium's native and software canvases quantize the curtain differently.
// Require a unique raster for the whole fade, never a choice per pixel or draw.
export function rewardLevels(engine, source, frames) {
  const rasters = engine === 'game' ? ['indexed'] : ['rounded64', 'indexed']
  const matches = []
  const misses = []
  for (const raster of rasters) {
    try {
      const levels = heldPaletteLevels(engine, palette.colors, source, frames, raster)
      matches.push({ levels, raster })
    } catch (error) {
      if (
        !(error instanceof assert.AssertionError) ||
        !/^held frame \d+ has no unique palette level/u.test(error.message)
      )
        throw error
      misses.push(`${raster} ${error.message}`)
    }
  }
  assert.equal(
    matches.length,
    1,
    `expected one reward raster, got ${matches.length} ${misses.join(', ')}`,
  )
  return matches[0]
}

// Reforge releases its live dialog on the victory curtain. The canvas
// must still contain the last reward, including the first dimmed frame.
export function rewardCurtain({ r, rows }, note, page) {
  const game = r.engine === 'game'
  const start = rows.findIndex(
    (q) =>
      q.id > page.id &&
      (game ? q.effects.caller === 41128 && q.effects.held : q.effects.victoryReturn),
  )
  const map = rows.findIndex((q, i) => i > start && q.painted)
  assert(start > 0 && map > start && rows[map].black)
  assert.deepEqual([rows[map].slots, rows[map].marks], [[], []])
  const duration = rows[start].atMs - note.atMs
  assert(Math.abs(duration - 1400) < 100, 'reward duration')
  assert.deepEqual(page.marks, [['text', note.text, 168 - 8 * [...note.text].length, 50]])
  assert.equal(page.slots.length, 1)
  const begin = rows.indexOf(page)
  assert(begin >= 0 && begin < start)
  for (let i = begin; i < start; i++) {
    const q = rows[i]
    assert(!q.world && !q.fading && !q.black && !q.dialogueWait)
    assert.deepEqual([q.slots, q.marks, q.pixels], [page.slots, page.marks, page.pixels])
  }
  const { levels, raster } = rewardLevels(
    r.engine,
    page.image.luma,
    rows.slice(start, map).map((q) => ({ id: q.id, pixels: q.image.luma })),
  )
  assert(levels[0] > 0 && levels.at(-1) === 0 && new Set(levels).size >= 3)
  return { duration, first: rows[start].id, clear: rows[map].id, levels, raster }
}

// The Game script reports the physical slot. Reforge numbers only hooked
// enemies. Every hook produces a receipt, even when no item was granted.
export function forestDrops(ctx, source, proof, ledger, rng, witnesses) {
  const { of, slots, finished, row, approach, applied } = proof
  const game = ctx.r.engine === 'game'
  const inventory = forestStock(ctx, source.spec, ledger, approach.index)
  const actual = () => stock({ world: { inventory } })
  if (!game) assert.deepEqual(finished.inventory, actual())
  const starts = of('defeated-script-start')
  const ends = of('defeated-script-end')
  const samples = of('drop-sample')
  const notes = defeatedNotices(ctx.r, of, finished)
  const receipts = []
  let prior = game ? applied : finished
  let ordinal = 0
  let sampled = 0
  let shown = 0
  for (const [slot, id] of slots.entries()) {
    if (!id) continue
    const drop = rule(source, id)
    if (!drop) continue
    const begin = starts[ordinal]
    const end = ends[ordinal]
    const caller = game ? slot : ordinal
    ordinal++
    for (const e of [begin, end]) assert.deepEqual([e.id, e.slot], [id, caller])
    assert(prior.order < begin.order && begin.order < end.order)
    if (game) assert(end.order < finished.order)
    prior = end
    let roll
    if (drop.threshold) {
      const sample = samples[sampled]
      const draw = rng[sampled++]
      assert.deepEqual([sample.id, sample.slot, sample.value], [id, caller, draw.value])
      assert(begin.order < draw.order && draw.order < sample.order && sample.order < end.order)
      roll = Math.floor(sample.value * 100) + 1
    }
    const won = !drop.threshold || roll < drop.threshold
    if (won) {
      add(inventory, drop.itemId, 1)
      ledger.items.push(drop.itemId)
      const note = notes[shown++]
      assert.equal(note.text, drop.text)
      const limit = game ? finished : end
      assert((game ? end : begin).order < note.order && note.order < limit.order)
      const page = ctx.rows.find(
        (q) =>
          q.atMs >= note.atMs &&
          q.atMs <= limit.atMs &&
          !q.black &&
          q.slots.some((s) => s.slot === 'narration' && s.lines.join('') === drop.text),
      )
      assert(page, 'missing defeated item caption')
      if (shown === notes.length) rewardCurtain(ctx, note, page)
      witnesses.push({ id: `drop-${row[1]}-${slot}`, frame: page.id })
    }
    assert.deepEqual(stock({ world: end }), actual())
    receipts.push([slot, id, roll ?? null, won ? drop.itemId : null])
  }
  assert.deepEqual(
    [starts.length, ends.length, samples.length, rng.length, notes.length],
    [ordinal, ordinal, sampled, sampled, shown],
  )
  if (game) assert.deepEqual(finished.inventory, actual())
  return receipts
}
