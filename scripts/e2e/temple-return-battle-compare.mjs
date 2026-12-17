import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { isDeepStrictEqual as equal, promisify } from 'node:util'
import { gunzipSync } from 'node:zlib'
import { parseSpriteChunk } from '../../packages/shared/src/rle.ts'
import { hashRepositoryFiles } from './evidence-dependencies.mjs'
import { hiveText, inspectHiveNotices } from './temple-return-reward.mjs'

const encounterScene = 's006'
const arrivalFoot = [208, 184]

const luma = (r, g, b) => Math.round(0.299 * r + 0.587 * g + 0.114 * b)
const fieldPath = 'data/extracted/images/battle/bg/012.png'

const glyphPath = 'data/extracted/data/font/glyphs.json'
const boxPaths = [44, 45, 46].map((i) => `data/extracted/images/ui/frame-${i}.png`)

async function decodePng(path, format) {
  const result = await promisify(execFile)(
    'ffmpeg',
    ['-nostdin', '-v', 'error', '-i', path, '-f', 'rawvideo', '-pix_fmt', format, 'pipe:1'],
    { encoding: 'buffer' },
  )
  return result.stdout
}

// PAL_CreateSingleLineBoxWithShadow and TEXT_DisplayText use six middle tiles and
// six unshadowed glyphs. Project onto the recorder's exact sample centers.
async function originalHoneycombScroll(root, palette, field) {
  const [font, ...tiles] = await Promise.all([
    readFile(resolve(root, glyphPath), 'utf8').then(JSON.parse),
    ...boxPaths.map(async (rel) => {
      const path = resolve(root, rel)
      const [png, bytes] = await Promise.all([readFile(path), decodePng(path, 'rgba')])
      const width = png.readUInt32BE(16),
        height = png.readUInt32BE(20)
      assert.equal(bytes.length, width * height * 4)
      return { bytes, width, height }
    }),
  ])
  const glyphs = [...hiveText].map((c) => {
    const glyph = font.glyphs.find((g) => g.codepoint === c.codePointAt(0))
    assert.equal(glyph.width, 16)
    return Buffer.from(glyph.bitmapBase64, 'base64')
  })
  const [left, mid, right] = tiles
  const samples = []
  for (let y = 8; y <= 14; y++)
    for (let x = 22; x <= 44; x++) {
      const i = y * 64 + x,
        px = x * 5 + 2,
        py = y * 5 + 2
      let current = field[i],
        start = 112
      for (const tile of [left, ...Array(6).fill(mid), right]) {
        const tx = px - start,
          ty = py - 40
        if (tx >= 0 && tx < tile.width && ty >= 0 && ty < tile.height) {
          const at = 4 * (ty * tile.width + tx)
          if (tile.bytes[at + 3]) current = palette[tile.bytes[at]]
        }
        start += tile.width
      }
      const tx = px - 120,
        ty = py - 50
      if (tx >= 0 && tx < 96 && ty >= 0 && ty < 16) {
        const gx = tx % 16,
          glyph = glyphs[Math.floor(tx / 16)]
        if (glyph[ty * 2 + (gx >> 3)] & (0x80 >> (gx & 7))) current = palette[0]
      }
      samples.push([i, current])
    }
  return samples
}

const battlefieldInputs = [
  fieldPath,
  'data/extracted/data/palette/0.json',
  'data/extracted/data/enemy-pos.json',
  'data/extracted/data/battle-sprite/enemy/6.rle',
  'data/extracted/data/battle-sprite/player/0.rle',
]

export const hillsideVisualPaths = [...battlefieldInputs, glyphPath, ...boxPaths]

/** Sample the original field and opaque sprite texels on the recorder's native 64x40 grid. */
export async function readHillsideVisualOracle(root) {
  const [field, paletteBytes, layoutBytes, enemyBytes, playerBytes, sources] = await Promise.all([
    decodePng(resolve(root, fieldPath), 'rgb24'),
    ...battlefieldInputs.slice(1).map((p) => readFile(resolve(root, p))),
    hashRepositoryFiles(root, hillsideVisualPaths),
  ])
  assert.equal(field.length, 320 * 200 * 3)
  const { colors } = JSON.parse(paletteBytes)
  const palette = colors.map((rgb) => luma(...rgb))
  const fieldSamples = Array.from({ length: 64 * 40 }, (_, i) => {
    const offset = 3 * ((Math.floor(i / 64) * 5 + 2) * 320 + (i % 64) * 5 + 2)
    return palette[field[offset]]
  })
  const positions = JSON.parse(layoutBytes).layouts[2]
  const enemy = parseSpriteChunk(gunzipSync(enemyBytes)),
    player = parseSpriteChunk(gunzipSync(playerBytes))
  const actors = [
    ...positions.map((p) => ({ ...p, frames: enemy })),
    { x: 240, y: 170, frames: player },
  ].map(({ x, y, frames }) =>
    frames.map((frame) => {
      const pixels = []
      for (let i = 0; i < 2560; i++) {
        const sx = (i % 64) * 5 + 2 - (x - Math.floor(frame.width / 2)),
          sy = Math.floor(i / 64) * 5 + 2 - (y - frame.height)
        if (sx < 0 || sy < 0 || sx >= frame.width || sy >= frame.height) continue
        const index = sy * frame.width + sx
        if (frame.opaque[index]) pixels.push([i, palette[frame.pixels[index]]])
      }
      assert(pixels.length >= 8)
      return pixels
    }),
  )
  return {
    colors,
    fieldSamples,
    actors,
    sources,
    rewardScroll: await originalHoneycombScroll(root, palette, fieldSamples),
  }
}

function checkNativeBattleImage(pixels, oracle) {
  const costs = oracle.actors.map(
    (frames) =>
      frames
        .map((frame, id) => ({
          id,
          error: frame.reduce((sum, [i, x]) => sum + Math.abs(x - pixels[i]), 0) / frame.length,
        }))
        .sort((a, b) => a.error - b.error)[0],
  )
  const fieldAgreement =
    oracle.fieldSamples.filter((value, i) => Math.abs(value - pixels[i]) <= 3).length / 2560
  return {
    matches: costs.every((c) => c.error <= 3) && fieldAgreement >= 0.65,
    actors: costs,
    fieldAgreement,
  }
}

export function inspectReturnBattleFrames(rows, battle, issue, samples, oracle) {
  const notices = inspectHiveNotices(rows, battle, issue, samples, oracle)
  const activity = rows.filter((r) => r.effects.battle)
  if (!activity.length) {
    issue('missing-entrance-combat-images', null)
    return null
  }
  const first = activity[0],
    last = activity.at(-1)
  const source = rows.slice(0, first.id).findLast((r) => r.painted && !r.black)
  const ready = rows
    .slice(last.id + 1)
    .find((r) => r.painted && !r.black && !r.fade && !r.effects.victoryReturn)
  if (
    !source ||
    source.world?.scene !== encounterScene ||
    !equal(source.party?.position, arrivalFoot) ||
    !ready
  ) {
    issue('wrong-battle-source-or-return', source)
    return null
  }
  const back = rows.slice(last.id + 1, ready.id + 1)
  const revealed = back.filter((r) => r.painted && !r.black)
  if (
    !revealed.length ||
    revealed.some(
      (r) => r.world?.scene !== encounterScene || !equal(r.party?.position, arrivalFoot),
    )
  )
    issue('wrong-visible-battle-return-footpoint', ready)
  const invalid = rows
    .slice(first.id, last.id + 1)
    .find(
      (r) =>
        !r.effects.battle ||
        r.marks.length ||
        (r.slots.length && !notices.some((n) => r.id >= n.firstFrame && r.id <= n.lastFrame)),
    )
  if (invalid) issue('world-dialogue-or-scene-leaked-into-combat', invalid)
  const panel = activity.findLast((r) => r.atMs <= battle.confirmAtMs && !r.black)
  if (!panel || battle.confirmAtMs < first.atMs || battle.confirmAtMs > ready.atMs)
    issue('unbound-settlement-panel', panel)
  if (!activity.some((r) => !r.black && !r.effects.battleEntry))
    issue('no-visible-active-battle', first)
  if (ready.cast.some((a) => a.id === 'e165')) issue('defeated-actor-drawn-after-settlement', ready)
  const roster = activity
    .filter((r) => r.atMs <= battle.readyAtMs + 20 && !r.effects.battleEntry)
    .map((row) => ({
      id: row.id,
      ...checkNativeBattleImage(Buffer.from(samples[row.pixels], 'base64'), oracle),
    }))
    .find((row) => row.matches)
  if (!roster) issue('missing-three-bees-player-or-battlefield-pixels', first)
  const contactFrames = rows
    .slice(0, first.id)
    .filter((r) => r.world?.scene === encounterScene && r.painted && !r.black)
  const movingPlayer = contactFrames.find(
    (r) =>
      !equal(r.party?.position, arrivalFoot) || r.party?.facing !== 'right' || r.party?.frame !== 9,
  )
  if (movingPlayer)
    issue('player-moved-or-turned-before-entrance-encounter', movingPlayer, {
      party: movingPlayer.party,
    })
  const contact = contactFrames.map((r) => r.cast.find((p) => p.id === 'e165')).filter(Boolean)
  const poses = contact.filter((p, i) => i === 0 || !equal(p, contact[i - 1]))
  const facing = poses.map((p) => p.facing).filter((p, i, all) => !i || p !== all[i - 1])
  if (
    contact.length !== contactFrames.length ||
    poses.length !== 2 ||
    poses[0]?.frame !== battle.entranceBeeFrame ||
    !equal(facing, ['down', 'up']) ||
    poses.at(-1)?.frame !== 4 ||
    poses.some((p) => !equal(p.position, [188, 194]))
  )
    issue('entrance-bee-did-not-face-player-before-combat', source, { poses })
  return {
    notices,
    contactPoses: poses,
    roster,
    sourceHashes: oracle.sources,
    id: 'hillside-entrance-battle',
    source: { atMs: source.atMs },
    firstTargetDialogue: { atMs: ready.atMs },
    start: first.id,
    end: ready.id,
    frames: activity.length,
    firstFighterImage: activity.find((r) => !r.black && !r.effects.battleEntry)?.id,
    settlementFrame: panel?.id,
    settledAtMs: battle.settledAtMs,
    returnCast: ready.cast,
  }
}
