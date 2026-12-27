import assert from 'node:assert/strict'
import { passageSource } from './baihe-passage-compare.mjs'
import { readSide } from './baihe-side-evidence.mjs'
import { elder } from './guiyin-elder.mjs'
import { elderAftermath } from './guiyin-elder-aftermath.mjs'
import { verifyElderBattle } from './guiyin-elder-battle.mjs'
import { elderEntry } from './guiyin-elder-entry.mjs'
import { elderCamera, elderStage } from './guiyin-elder-stage.mjs'
import { elderState } from './guiyin-elder-state.mjs'
import { elderTreatment } from './guiyin-elder-treatment.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { caveInputs } from './suzhou-cave-compare.mjs'
import { witness } from './suzhou-cave-stage.mjs'
import { checkTyping } from './suzhou-dialogue-ink.mjs'
import { compareSuzhouPair } from './suzhou-recording.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

export function readElderRecording(path, engine, source, findings) {
  return readSide(path, engine, { ...source, spec: { ...elder, cameraOk: elderCamera } }, findings)
}
export async function elderSource() {
  return {
    ...(await passageSource(Object.keys(elder.maps), [
      { scene: 's067', first: 12657, last: 12659 },
      { scene: 's067', first: 12690, last: 12802 },
      { scene: 's077', first: 12827, last: 12909 },
    ])),
    spec: elder,
  }
}
const advance = 'confirm the fully drawn story page'
const phases = [
  ['ambush', 1],
  ['linger-leaves', 23],
  ['treatment', 14],
]
function dialogue({ r, steps, issue }, source, field) {
  const { groups, commands, locale } = source
  const game = r.engine === 'game'
  const keys = presses(r, steps.delivered, advance)
  const inputs = [...steps.delivered.keys()].filter(
    (t) => t.phase !== 'terminal-save' && t.phase !== 'story-battle',
  )
  const plan = phases.flatMap(([id, length]) => Array(length).fill(id))
  assert.deepEqual(
    inputs.map((q) => [q.phase, q.key, q.reason]),
    plan.map((id) => [id, game ? 'Space' : 'Enter', advance]),
  )
  assert.deepEqual([keys.length, r.pages.length, groups.length], [38, 38, 38])
  const pages = inspectStoryDialogue(
    field,
    r.pages,
    groups,
    commands,
    keys,
    r.engine,
    locale,
    issue,
  )
  const first = checkTyping(field, groups, keys, commands, game, [24, 28, 37])
  assert.equal(first.length, pages.length)
  for (const [i, page] of r.pages.entries()) {
    const row = field.find((q) => q.id === page.sampledFrame)
    assert.deepEqual([page.id, page.scene], [plan[i], groups[i].scene])
    assert(
      row?.lit && !row.fading && row.dialogueWait === groups[i].slot && row.atMs <= keys[i].atMs,
      `missing prompt ${i}`,
    )
    assert(first[i].id <= page.readyFrame && page.readyFrame <= row.id)
  }
  return { pages, keys }
}

export function inspectElderEvidence(ctx, source) {
  const { story, fresh, steps, r, side, rows } = ctx
  for (const f of Object.values(caveInputs))
    assert(r.dependencies.definition.declared.includes(f) && r.hashes[f], f)
  if (r.engine === 'reforge') for (const t of [story, fresh].filter(Boolean)) verifyWorldCadence(t)
  const lengths = steps.walks.map((t) => t.length)
  assert.deepEqual(lengths, fresh ? [1, 1] : [1])
  const stage = elderStage(ctx, source)
  const { pages, keys } = dialogue(ctx, source, stage.field)
  const state = elderState(ctx, source)
  const entry = elderEntry(ctx, source, stage.entrance)
  const battle = verifyElderBattle(ctx, source)
  assert.equal(battle.control.id, stage.aftermath[0].row.id)
  const fall = elderAftermath(ctx, source, stage.aftermath, keys)
  const treatment = elderTreatment(ctx, source, stage.ward, stage.back)
  const { changes, scenery, visible, overlays } = stage
  const witnesses = [
    witness(rows[0], r.markers.start, elder.startEvent),
    ...entry.witnesses,
    ...battle.witnesses,
    ...fall.witnesses,
    ...treatment.witnesses,
    ...pages.map((p, i) => ({ id: `page-${i}`, frame: p.frame })),
    ...changes.flatMap((q, i) =>
      ['out', 'dark', 'light', 'full'].map((k) => ({ id: `cut-${i}-${k}`, frame: q[k] })),
    ),
    witness(rows.at(-1), r.markers.end, elder.endEvent),
  ].sort((a, b) => a.frame - b.frame)
  assert.equal(new Set(witnesses.map((q) => q.id)).size, witnesses.length)
  return {
    shared: {
      steps: lengths,
      pages: pages.map((q) => [q.slot, q.ids]),
      entry: entry.shared,
      battle: battle.shared,
      aftermath: fall.shared,
      treatment: treatment.shared,
      state: state.shared,
    },
    side: {
      ...side,
      steps: lengths,
      pages,
      witnesses,
      cast: {
        changes,
        visible,
        scenery,
        overlays,
        entry: entry.receipts,
        aftermath: fall.receipts,
        treatment: treatment.receipts,
      },
      battle: { ...battle.shared, ...battle.receipts },
      state: state.receipts,
    },
  }
}
export async function inspectElder(path, engine, source, findings) {
  return inspectElderEvidence(await readElderRecording(path, engine, source, findings), source)
}
export async function compareElder(game, reforge) {
  return compareSuzhouPair(elder.fragment, game, reforge, await elderSource(), inspectElder)
}
