import assert from 'node:assert/strict'
import { basename, dirname, resolve } from 'node:path'
import { readSide } from './baihe-side-evidence.mjs'
import { memoryDissolves } from './capital-memory-dissolves.mjs'
import { inspectSacrifice, sacrificeSource } from './capital-sacrifice-compare.mjs'
import { inspectSpider, spiderSource } from './capital-spider-compare.mjs'
import { summitFilm } from './capital-summit-film.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { hasInk } from './story-world-frames.mjs'
import { leader } from './suzhou-world-draws.mjs'

// Run on a fresh standalone report before retention. Only projected
// frames change in memory. This diagnostic never writes a verdict.
const [file, ...extra] = process.argv.slice(2)
assert(file && !extra.length, 'usage: capital-screen-counter.mjs REFORGE_REPORT')
const path = resolve(file)
const { value: report, sha256 } = await readEvidenceArtifact(dirname(path), {
  path: basename(path),
})
const { fragment } = report
assert(['119', '120'].includes(fragment))
const trap = fragment === '119'
const source = await (trap ? spiderSource() : sacrificeSource())
const inspect = trap ? inspectSpider : inspectSacrifice
const findings = []
const ctx = await readSide(path, 'reforge', source, findings)
const { rows } = ctx
const baseline = inspect(ctx, source).shared
assert.deepEqual(findings, [])
const rejected = []
function reject(name, row, patch, verify, match) {
  const altered = rows.with(rows.indexOf(row), { ...row, ...patch })
  assert.throws(
    () => verify(altered),
    (e) => e instanceof assert.AssertionError && match(e),
    name,
  )
  rejected.push({ name, frame: row.id })
}
if (trap) {
  const note = rows.findLast((q) => q.slots.some((s) => s.slot === 'narration'))
  const landing = rows.find((q) => q.id > note.id && q.lit)
  const front = leader(landing)
  assert(front.frame % 3)
  const cast = landing.cast.map((a) => (a === front ? { ...a, frame: 3 } : a))
  reject(
    'premature stop',
    landing,
    { cast },
    (rows) => inspect({ ...ctx, rows }, source),
    (e) => e.message.includes(`s139 frame ${landing.id}`),
  )
} else {
  const check = (rows) => memoryDissolves({ ...ctx, rows }, source)
  const [den, , , , change] = check(rows)
  const before = rows[rows.indexOf(den[0]) - 1]
  const dialogue = rows.findLast((q) => q.id < before.id && hasInk(q))
  reject(
    'dialogue on source',
    before,
    { slots: dialogue.slots, marks: dialogue.marks },
    check,
    (e) => e.message.includes('L_21763 dirty source'),
  )
  const hold = den.find(
    (q, i) => i && q.effects.dither === den[i - 1].effects.dither && q.backdrop !== q.pixels,
  )
  reject(
    'changed hold',
    hold,
    { pixels: hold.backdrop, image: hold.backdropImage },
    check,
    (e) => e.actual === hold.backdrop && e.expected === hold.pixels,
  )
  const last = change.at(-1)
  reject(
    'cold target',
    last,
    { pixels: last.backdrop, image: last.backdropImage },
    check,
    (e) => e.actual === last.backdrop && e.expected === last.pixels,
  )
  const { value: tape } = await readEvidenceArtifact(dirname(path), report.presentation)
  const fade = rows.find((q) => q.id > ctx.film.last && q.effects.held && !q.black)
  const scene = rows.findLast(
    (q) =>
      q.id < ctx.film.first &&
      q.world?.scene === 's140' &&
      q.lit &&
      !q.fading &&
      !q.cinematic &&
      !q.effects.film &&
      !hasInk(q),
  )
  reject(
    'scene behind movie fade',
    fade,
    { pixels: scene.pixels, image: scene.image },
    (rows) => summitFilm(report, tape, rows),
    (e) => e.actual === false && e.expected === true,
  )
}
assert.deepEqual(inspect(ctx, source).shared, baseline)
assert.deepEqual(findings, [])
console.log(JSON.stringify({ fragment, sha256, rejected }))
