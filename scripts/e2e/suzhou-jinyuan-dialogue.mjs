import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { inspectInnAmbushDialogue, presses, witness } from './inn-ambush-compare.mjs'
import { compareRenderedDialogue } from './rendered-dialogue-comparison.mjs'
import { JINYUAN_BEATS } from './suzhou-jinyuan-route.mjs'

function overnight(group, page, edge, rows, engine) {
  const ids = group.rows.map((s) => s.id)
  const lines = group.rows.map((s) => s.text)
  const actual = rows.find((f) => f.id === page.sampledFrame)
  const ready = rows.find((f) => f.id === page.readyFrame)
  assert(
    ready &&
      actual &&
      page.atMs - ready.atMs >= 5 &&
      page.atMs - actual.atMs >= 3 &&
      edge.atMs >= page.atMs,
  )
  assert.deepEqual([page.scene, page.text], ['s026', lines.join('\n')])
  if (engine === 'reforge') assert.deepEqual(page.ids, ids)
  const painted = rows.filter((f) => f.id >= ready.id && f.atMs < edge.atMs)
  assert(painted.length && painted.includes(actual))
  for (const f of painted) {
    assert(f.lit && !f.fading && !f.backdropBlack && f.world.ambience === 'night')
    assert.equal(f.dialogueWait, 'center')
    assert.deepEqual(
      f.slots.map((s) => [s.slot, s.speaker, s.portrait, s.lines]),
      [['center', null, null, lines]],
    )
    assert.deepEqual(
      f.marks,
      lines.map((line, i) => ['text', line, 80, 40 + 18 * i]),
    )
  }
  return { ...witness(actual), ids, slot: group.slot, confirmedAtMs: edge.atMs, ink: actual.marks }
}

const blank = (f) => !f.slots.length && !f.marks.length && !f.dialogueWait

function transitions(rows, pages) {
  // No blackout when crossing from s022 into the adjoining part of the same map.
  const targets = [
    ['s023', 's025'],
    ['s025', 's028'],
    ['s028', 's026'],
    ['s026', 's026'],
    ['s026', 's026'],
  ]
  const firstBlack = rows.flatMap((f, i) => (f.black && !rows[i - 1]?.black ? [i] : []))
  assert.equal(firstBlack.length, targets.length, 'unplanned black frame or missing scene change')
  const witnesses = []
  const fades = firstBlack.map((i, n) => {
    let from = i,
      end = i
    while (rows[from - 1]?.fading) from--
    while (rows[end + 1]?.black) end++
    let to = end
    while (rows[to + 1]?.fading) to++
    const source = rows[from - 1],
      dest = rows[to + 1],
      first = rows[end + 1]
    assert.deepEqual([source.world.scene, first.world.scene], targets[n])
    assert(source.lit && dest.lit && first.lit)
    assert.deepEqual(
      [first.world.camera, first.world.ambience],
      [dest.world.camera, dest.world.ambience],
    )
    const outMs = rows[i].atMs - rows[from].atMs,
      inMs = rows[to].atMs - rows[end].atMs
    assert(
      Math.abs(outMs - (n === 3 ? 1200 : 600)) < 100 && Math.abs(inMs - 600) < 110,
      `fade ${n} timing ${outMs} ${inMs}`,
    )
    const lastPage = [null, null, 2, 7, 8][n]
    for (const row of rows.slice(from, i)) {
      assert.deepEqual(row.world, source.world, `outgoing world moved at ${row.id}`)
      if (lastPage == null) assert(blank(row))
      else {
        assert(row.effects.held)
        // A dismissed page is still present in the outgoing picture while it fades.
        const current = pages[lastPage]
        assert(
          equal(row.marks, current.ink) &&
            row.slots.length === 1 &&
            row.slots[0].slot === current.slot,
          `lost fading dialogue at ${row.id}`,
        )
      }
    }
    assert(
      rows
        .slice(end + 1, to + 1)
        .every((f) => blank(f) && f.lit && f.world.scene === dest.world.scene),
    )
    const lit = rows.slice(end + 1, to + 1).find((f) => !f.backdropBlack)
    assert(lit)
    witnesses.push(
      { id: `fade-${n}-out`, frame: rows[Math.floor((from + i) / 2)].id },
      { id: `fade-${n}-in`, frame: rows[Math.floor((end + to) / 2)].id },
    )
    return {
      from: source.id,
      firstBlack: rows[i].id,
      firstLight: first.id,
      end: dest.id,
      outMs,
      inMs,
    }
  })
  return { fades, witnesses }
}

export function inspectJinyuanDialogue({ r, rows, issue, steps: { delivered } }, source) {
  const { groups, commands, locale } = source
  const { engine } = r
  const confirms = presses(r, delivered, 'confirm the fully drawn story page')
  assert.deepEqual([confirms.length, r.pages.length, groups.length], [12, 12, 12])
  const field = rows.filter((f) => !f.effects.battle)
  const compared = compareRenderedDialogue(
    field.map((f) => ({ scene: f.world?.scene, atMs: f.atMs, slots: f.slots })),
    groups,
    locale,
  )
  for (const finding of compared.findings)
    issue(
      finding.issue,
      field.find((f) => f.atMs === finding.atMs),
      { finding },
    )
  const inspect = (from, to) =>
    inspectInnAmbushDialogue(
      field.filter(
        (f) =>
          f.atMs > (confirms[from - 1]?.atMs ?? -1) &&
          f.atMs < confirms[to - 1].atMs &&
          (from !== 9 || f.world?.ambience === 'day'),
      ),
      r.pages.slice(from, to),
      groups.slice(from, to),
      commands,
      confirms.slice(from, to),
      engine,
      locale,
      issue,
    )
  const pages = [
    ...inspect(0, 2),
    ...inspect(2, 8),
    overnight(groups[8], r.pages[8], confirms[8], field, engine),
    ...inspect(9, 12),
  ]
  const { fades, witnesses } = transitions(field, pages)
  for (const [i, p] of pages.entries()) {
    assert(Number.isInteger(p.frame) && (!i || pages[i - 1].frame < p.frame))
    if (r.profile === 'capture')
      assert(confirms[i].atMs - r.markers.start.atMs >= JINYUAN_BEATS[i] * 100)
    witnesses.push({ id: `page-${p.ids[0]}`, frame: p.frame })
  }
  for (const n of [1, 4, 5, 7, 11]) {
    const gap = field.find(
      (f) => f.lit && f.id > pages[n - 1].frame && f.id < pages[n].frame && blank(f),
    )
    assert(gap, `no visible wipe before ${pages[n].ids[0]}`)
    witnesses.push({ id: `clear-before-${pages[n].ids[0]}`, frame: gap.id })
  }
  // A dialogue must not survive the walk, the morning cut or the return of control.
  for (const f of field) {
    if (f.fading) continue
    if (!['s028', 's026'].includes(f.world?.scene)) assert(blank(f))
    if (
      f.id > pages[10].frame &&
      f.id < pages[11].frame &&
      f.cast.some((p) => p.id === 'e509' && p.position[1] > 464 && p.position[1] < 488)
    )
      assert(blank(f), `dialogue during farewell walk at ${f.id}`)
    if (f.id >= r.markers.control.frameId) assert(blank(f))
  }
  return { pages, fades, witnesses }
}
