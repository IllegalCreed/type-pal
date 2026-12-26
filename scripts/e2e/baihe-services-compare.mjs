import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { riceSpec } from './baihe-rice.mjs'
import { stageChecks } from './baihe-services-cast.mjs'
import { serviceSpec } from './baihe-services-route.mjs'
import { inspectTransactions } from './baihe-transactions.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { compareRenderedDialogue, sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { asset } from './story-world-frames.mjs'
import { caveSource } from './suzhou-cave-compare.mjs'
import { caveStage, caveTransfers, witness } from './suzhou-cave-stage.mjs'
import { checkTyping } from './suzhou-dialogue-ink.mjs'
import { fieldBoundary, verifySuzhouWalk } from './suzhou-fixed-walk.mjs'
import { compareSuzhouPair, readSuzhouRecording } from './suzhou-recording.mjs'
import { sceneActors, windows } from './suzhou-world-draws.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

const details = (service) => (service === 'rice' ? riceSpec() : serviceSpec(service))
const read = async (p) => JSON.parse(await readFile(p, 'utf8'))
export async function serviceSource(service) {
  const spec = details(service)
  const source = await caveSource(
    Object.keys(spec.maps),
    spec.visits.map(({ first, last, at }) => ({
      first,
      last,
      scene: at.scene,
      initialSlot: 'top',
    })),
  )
  if (spec.questions) {
    const extra = sourceDialogueGroups(source.commands, [
      { scene: 's050', first: 11017, last: 11018, initialSlot: 'top' },
      { scene: 's050', first: 11013, last: 11016, initialSlot: 'top' },
    ])
    assert.equal(extra.length, 2)
    source.question = extra[0]
    source.groups.push(extra[1], extra[1])
  }
  const [stores, goods, authored] = await Promise.all(
    [
      'data/extracted/data/stores.json',
      'data/extracted/data/items.json',
      'projects/pal/content/shops.json',
    ].map(read),
  )
  const stock = stores.find((v) => v.id === spec.shop).items.map(String)
  assert.deepEqual(authored.find((v) => v.id === spec.shop).items, stock)
  return { ...source, spec, stock, items: new Map(goods.map((i) => [String(i.id), i])) }
}
export async function readServices(path, engine, source, findings) {
  const { spec } = source
  const ctx = await readSuzhouRecording(path, engine, source, findings, {
    ...spec,
    verifyWalk: (r, story, fresh) =>
      verifySuzhouWalk(
        r,
        story,
        fresh,
        spec.walks,
        spec.freshStep,
        fieldBoundary(spec.freshStep, spec.freshFacing),
      ),
  })
  if (spec.questions) {
    const original = await readEvidenceArtifact(dirname(path), ctx.r.presentation)
    assert.equal(original.binding.status, 'verified')
    ctx.rendered = original.value
  }
  return ctx
}
export async function compareServices(service, game, reforge) {
  return compareSuzhouPair(
    details(service).fragment,
    game,
    reforge,
    await serviceSource(service),
    async (path, engine, source, findings) =>
      inspectServices(await readServices(path, engine, source, findings), source),
  )
}
export function inspectServices(ctx, source) {
  const { r, story, fresh, steps, side, rows, reloaded, issue } = ctx,
    { spec, groups, commands, locale } = source
  const game = r.engine === 'game'
  if (!game) for (const tr of [story, fresh]) verifyWorldCadence(tr)
  const { runs, shops, choices, kit } = inspectTransactions(ctx, source)
  const keys = presses(r, steps.delivered, 'confirm the fully drawn story page')
  assert.deepEqual([r.pages.length, keys.length, r.battlePages], [groups.length, groups.length, []])
  const typed = [...groups],
    inputs = [...keys],
    overlay = new Set(),
    prompts = new Set()
  if (spec.questions) {
    const base = spec.visits.reduce((n, t) => n + t.pages, 0)
    let ix = base
    for (const [j, t] of spec.questions.entries()) {
      const answer = r.choices[j]
      const edge = [...steps.delivered].find(([act]) => act.reason === `answer ${t.id}`)[1]
      typed.splice(ix, 0, source.question)
      inputs.splice(ix, 0, edge)
      ix += t.id === 'pay' ? 1 : 2
      for (const row of rows)
        if (row.atMs >= answer.startedAt && row.atMs < edge.atMs) prompts.add(row)
      if (game) continue
      let pos = rows.findIndex((v) => v.atMs >= answer.default.atMs)
      assert(pos > 0)
      while (!rows[pos - 1].painted) pos--
      while (rows[pos]?.atMs < edge.atMs) {
        const v = rows[pos++]
        assert(!v.painted && !v.world && !v.black && !v.fading && v.atMs > answer.startedAt)
        overlay.add(v)
      }
    }
  }
  const painted = rows.filter((v) => !overlay.has(v))
  const pages = inspectStoryDialogue(
    rows.filter((x) => !prompts.has(x)),
    r.pages,
    groups,
    commands,
    keys,
    r.engine,
    locale,
    issue,
  )
  if (spec.questions)
    assert.deepEqual(
      compareRenderedDialogue(
        painted.map((row) => ({
          scene: row.world?.scene ?? groups[0].scene,
          atMs: row.atMs,
          slots: row.slots,
        })),
        typed,
        locale,
      ).findings,
      [],
    )
  assert.equal(checkTyping(painted, typed, inputs, commands, game, []).length, typed.length)
  const path = Object.keys(spec.maps)
  const { masked, fades } = caveTransfers(
    { commands, game },
    rows,
    path,
    path.length === 2 ? [[9676, [912, 840]]] : [],
  )
  const views = [story, fresh].map((trace, i) => {
    const frames = i ? reloaded : painted
    const parts = windows(
      frames,
      (i ? [spec.end.scene] : path).map((scene) => [scene, 'day']),
    )
    const stage = caveStage(
      { ...source, game, report: r, story: trace },
      trace,
      parts,
      sceneActors(source.scenes),
      (id) => (id === 'e887' ? false : undefined),
    )
    for (const q of frames) {
      assert(q.lit || masked.has(q), `unlit ${q.id}`)
      assert(!q.fading || masked.has(q), `fade ${q.id}`)
      assert(
        !q.cinematic &&
          !q.effects.battle &&
          !q.effects.dither &&
          !q.effects.shake &&
          !q.effects.wave,
      )
      if (!q.black) {
        if (game) assert.deepEqual([q.effects.paletteNumber, q.effects.nightPalette], [0, false])
        else assert.deepEqual(q.effects.tint, [255, 255, 255])
        assert.equal(asset(q.effects.music), 12)
      }
    }
    return stage
  })
  const { background, formation } = stageChecks(ctx, source, views)
  const cast = views.map(({ visible, overlays }) => ({ visible, overlays }))
  const stepsByLeg = steps.walks.map((w) => w.length)
  const witnesses = [
    witness(rows[0], r.markers.start, spec.startEvent),
    ...pages.map((p, i) => ({ id: `page-${i}-${p.ids[0]}`, frame: p.frame })),
    witness(rows.at(-1), r.markers.end, spec.endEvent),
  ]
  return {
    shared: { stepsByLeg, choices, kit, formation },
    side: {
      ...side,
      stepsByLeg,
      cast,
      background,
      runs,
      shops,
      choices,
      kit,
      pages,
      fades,
      witnesses,
    },
  }
}
