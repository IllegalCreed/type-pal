import assert from 'node:assert/strict'
import { asset } from './story-world-frames.mjs'
import { caveStage, caveTransfers, exposure, witness } from './suzhou-cave-stage.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { script } from './suzhou-tournament-stage.mjs'
import { sceneActors, windows } from './suzhou-world-draws.mjs'
import { caveAudio } from './suzhou-xiaohui-audio.mjs'
import { caveAnimations } from './suzhou-xiaohui-entrance.mjs'
import { caveParty, caveReadback } from './suzhou-xiaohui-party.mjs'
import { cavePursuit } from './suzhou-xiaohui-pursuit.mjs'

const visits = ['s039', 's042', 's043', 's042', 's044']
const ambience = (scene) => (scene === 's043' ? 'day' : 'night')

const ports = [
  [9132, [192, 256]],
  [9194, [1792, 1456]],
  [9198, [640, 672]],
  [9177, [416, 704]],
]
const active = (id) => id !== 'e633'

export function auditXiaohuiDraws(ctx, source) {
  const { r: report, story, rows, fresh, reloaded, recording } = ctx
  const game = report.engine === 'game',
    { start, end, freshStep } = report.markers
  const config = { ...source, report, game, story, fresh, prior: ctx.priorSide }
  assert(
    rows.at(-1).id === end.frameId && rows.every((row, i) => row.id === start.frameId + i),
    'missing cave frames',
  )
  const sources = sceneActors(source.scenes)
  const parts = windows(
    rows,
    visits.map((scene) => [scene, ambience(scene)]),
  )
  const op = script(source.commands)
  op(9412, 0x54)
  op(36201, 0x53)
  const { masked, fades } = caveTransfers(config, rows, visits, ports)
  for (const row of rows) {
    exposure(row, game)
    if (!masked.has(row))
      assert(row.lit && !row.fading && !row.backdropBlack, `unexpected darkness ${row.id}`)
  }
  const { rooms, overlays, visible } = caveStage(config, story, parts, sources, active)
  // L_9277 changes future interaction, not the elder's pose. All
  // three conversations approach him from the same side.
  const elder = sources.get('s043').get('e696')
  for (const view of rooms[2]) checkPose(view, game, 'e696', [elder.x, elder.y], 0, 0)
  const { motion, gait, turns } = caveParty(config, rooms)
  const pursuit = cavePursuit(config, [rooms[1], rooms[3]], sources.get('s042'))
  const { music, birdsong } = caveAudio(config, recording.events, parts)
  let restored, readback
  if (report.mode !== 'continuous') {
    assert(reloaded[freshStep.frameId]?.id === freshStep.frameId, 'missing readback limit')
    for (const [i, row] of reloaded.entries()) {
      assert(
        row.id === i && row.lit && !row.fading && !row.slots.length && !row.marks.length,
        `wrong cave readback ${row.id}`,
      )
      exposure(row, game)
      assert.equal(asset(row.effects.music), music[1], 'music after cave restore')
    }
    readback = caveStage(config, fresh, windows(reloaded, [['s044', 'night']]), sources, active)
    restored = caveReadback(config, readback.rooms[0])
  }
  const cave = caveAnimations(config, sources.get('s044'), rooms[4], readback?.rooms[0])
  return {
    shared: { motion, ...(restored && { restored }) },
    cast: {
      fades,
      visible,
      overlays,
      gait,
      pursuit,
      cave,
      birdsong,
      ...(readback && { restored: { visible: readback.visible, overlays: readback.overlays } }),
    },
    gestures: [
      witness(rows[0], start, 'hillside-partners-control'),
      ...fades.map((f, i) => ({ id: `cave-reveal-${i + 1}`, frame: f.firstLight })),
      ...turns.map(({ id, frame }) => ({ id, frame })),
      witness(rows.at(-1), end, 'cave-entrance-control'),
    ].toSorted((a, b) => a.frame - b.frame),
    music,
  }
}
