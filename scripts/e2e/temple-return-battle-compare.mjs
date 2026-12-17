import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { isDeepStrictEqual as equal, promisify } from 'node:util'
import { gunzipSync } from 'node:zlib'
import { parseSpriteChunk } from '../../packages/shared/src/rle.ts'
import { continuousGrid } from './continuous-route.mjs'
import { hashRepositoryFiles } from './evidence-dependencies.mjs'
import { heldPaletteLevels } from './held-palette-fade.mjs'

const encounterScene = 's006'
const arrival = [18, 5]
const arrivalFoot = [208, 184]

const luma = (r, g, b) => Math.round(0.299 * r + 0.587 * g + 0.114 * b)
const fieldPath = 'data/extracted/images/battle/bg/012.png'

const hiveText = '获得一个蜂巢'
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

export function checkNativeBattleImage(pixels, oracle) {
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

/** Only the original entrance encounter can occupy the battle interval of this journey. */
export function verifyReturnEncounter(report, trace, commands, terminal, expected) {
  const game = report.engine === 'game'
  assert.deepEqual(
    [
      commands[41027].opcode,
      commands[41027].operands,
      commands[41028].op,
      commands[41028].itemId,
      commands[41029].op,
      commands[41030].messageIndex,
      commands[41030].text,
    ],
    [6, [12, 0, 0], 'giveItem', 115, 'setDialogStyleNarration', 13119, hiveText],
  )
  assert.equal(report.encounters.length, 1)
  const [battle] = report.encounters
  assert.deepEqual(
    [battle.status, battle.entityId, battle.teamId, continuousGrid(battle.position, report.engine)],
    ['passed', 'e165', 'team-6', arrival],
  )
  if (!game) assert.equal(battle.position[2], 0, 'battle entrance height differs')
  const { before, after, screens } = battle
  assert.deepEqual(before.party, game ? [0] : ['li-xiaoyao'])
  assert.deepEqual(after.party, before.party)
  const spent = expected.levelCosts.slice(before.level, after.level).reduce((sum, n) => sum + n, 0)
  assert(
    Number.isInteger(after.level) &&
      after.level >= before.level &&
      after.level < expected.levelCosts.length &&
      after.exp < expected.levelCosts[after.level],
  )
  assert.deepEqual(
    [before.hidden, after.hidden, after.exp + spent - before.exp, after.cash - before.cash],
    [false, true, expected.exp, expected.cash],
  )
  assert.deepEqual(battle.requests, [true, false])
  assert.equal(battle.field, expected.field)
  assert.deepEqual(
    battle.enemies,
    expected.slots.map((id) => ({ id, hp: expected.hp })),
  )
  const encounter = report.profile === 'continuous' ? screens[0]?.split(':')[0] : '1'
  assert.match(encounter, /^[1-9][0-9]*$/u, 'missing native encounter identity')
  assert.deepEqual(
    screens,
    game
      ? [`${encounter}:0:exp-cash`, `${encounter}:1:level-up`]
      : [`${encounter}:0`, `${encounter}:1`],
  )
  assert.deepEqual(
    battle.confirmations.map((p) => p.screen),
    screens,
  )
  const [confirmation] = battle.confirmations
  assert(
    battle.startedAtMs <= battle.readyAtMs &&
      battle.readyAtMs <= confirmation.atMs &&
      confirmation.atMs <= battle.endAtMs,
  )
  assert.equal(after.level, before.level + 1)
  assert(
    Number.isInteger(after.hive) &&
      after.hive >= before.hive &&
      after.hive <= before.hive + battle.enemies.length,
  )
  const firstStep = trace.events.find(
    (r) =>
      r.scene === encounterScene &&
      r.id === 'party' &&
      r.kind === 'actor' &&
      r.source === (game ? 'commit:tickSceneInput' : 'commit:player.input') &&
      !equal(r.before.position, r.state.position),
  )
  assert(
    firstStep && equal(continuousGrid(firstStep.before.position, report.engine), arrival),
    'movement before the entrance fight',
  )
  const hides = trace.events.filter(
    (r) =>
      r.scene === encounterScene &&
      r.kind === 'actor' &&
      r.id === 'e165' &&
      r.before?.visible &&
      !r.state.visible,
  )
  assert.equal(hides.length, 1, 'one native victory must remove the opponent from this scene visit')
  const [hide] = hides
  assert(hide.order < firstStep.order)
  const confirm = trace.inputs.filter(
    (r) =>
      r.atMs >= battle.startedAtMs &&
      r.key === 'Enter' &&
      r.type === 'keydown' &&
      r.order < hide.order,
  )
  assert.equal(confirm.length, screens.length)
  for (const [i, row] of confirm.entries())
    assert(
      row.atMs >= battle.confirmations[i].atMs &&
        row.atMs < (battle.confirmations[i + 1]?.atMs ?? battle.endAtMs),
    )
  const rewardWindows = []
  if (game) {
    const fights = trace.causes.filter((r) => r.phase === 'command' && r.command?.opcode === 7)
    assert.equal(fights.length, 1)
    const [fight] = fights
    assert.deepEqual([fight.actor, fight.ip, fight.command], [165, 41148, commands[41148]])
    assert.deepEqual(continuousGrid(fight.poses.party.state.position, report.engine), arrival)
    assert(fight.order < confirm[0].order)
    if (after.hive > before.hive) {
      const exits = trace.causes.filter(
        (r) => r.phase === 'command' && r.actor === 165 && r.ip === 41128,
      )
      assert.equal(exits.length, 1)
      assert.equal(commands[41128].opcode, 80)
      assert.deepEqual(exits[0].command, commands[41128])
      assert(exits[0].order > confirm.at(-1).order && exits[0].atMs <= battle.endAtMs)
    }
  } else {
    const defeats = trace.causes.filter(
      (r) =>
        r.phase === 'command' &&
        r.scene === encounterScene &&
        r.atMs >= battle.startedAtMs &&
        r.atMs <= battle.endAtMs &&
        r.occurrence?.command?.kind === 'branch' &&
        r.occurrence.command.cond?.kind === 'chance' &&
        r.occurrence.command.cond.percent === 11,
    )
    assert.equal(
      defeats.length,
      battle.enemies.length,
      'every defeated bee runs its native reward branch',
    )
    const grants = defeats.flatMap((r) => {
      const leaves = trace.causes
        .filter((c) => c.runId === r.runId && c.phase === 'leaf-completed')
        .map((c) => c.occurrence.command.command)
      if (!leaves.length) return []
      assert.deepEqual(
        leaves.map((c) => c.kind),
        ['giveItem', 'dialog'],
      )
      assert.equal(leaves[0].itemId, '115')
      assert.deepEqual(leaves[1].cue.rows, [{ text: 'dlg.13119' }])
      const activity = trace.causes.filter((c) => c.runId === r.runId && c.phase === 'dialogue')
      const opened = activity.find((c) => c.lifetime?.battleVictory?.aborted === false)
      const closed = activity.find((c) => c.source === 'close')
      assert(
        opened && closed && opened.atMs < closed.atMs,
        'reward narration must open and close on the battle-victory activity',
      )
      rewardWindows.push([opened.atMs, closed.atMs])
      return [leaves[0]]
    })
    assert.equal(grants.length, after.hive - before.hive)
  }
  const economy = game
    ? [terminal.gs.Exp.rgPrimaryExp[0].wExp, terminal.gs.dwCash]
    : [terminal.world.party.find((a) => a.id === 'li-xiaoyao').exp, terminal.world.money]
  assert.deepEqual(
    economy,
    [after.exp, after.cash],
    'battle rewards must persist in the terminal save',
  )
  return {
    engine: report.engine,
    readyAtMs: battle.readyAtMs,
    seenAtMs: battle.startedAtMs,
    screenAtMs: confirmation.atMs,
    endAtMs: battle.endAtMs,
    hive: after.hive - before.hive,
    rewardText: commands[41030].text,
    rewardWindows,
    field: battle.field,
    enemies: battle.enemies,
    scene: encounterScene,
    position: arrival,
    entityId: battle.entityId,
    team: battle.teamId,
    exp: expected.exp,
    cash: expected.cash,
    screens: screens.length,
    settledAtMs: hide.atMs,
    confirmAtMs: confirm[0].atMs,
    levels: [before.level, after.level],
    confirmationTimes: battle.confirmations.map((x) => x.atMs),
  }
}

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

/** Match the two orientations in the encoded video using only pixels where their sprites differ. */
export function bindEntranceBeeVideo(presentation, battle, decoded, startClock, trim = 0) {
  const contact = presentation.frames
    .slice(0, battle.firstFighterImage)
    .filter((f) => f.painted && presentation.worlds[f.world]?.scene === 's006')
    .flatMap((frame) => {
      const world = presentation.worlds[frame.world]
      const bee = world.cast.find((p) => p.id === 'e165')
      return bee ? [{ frame, world, bee }] : []
    })
  const down = contact.findLast(({ bee }) => bee.facing === 'down')
  const up = contact.find(({ bee }) => bee.facing === 'up')
  assert(down && up && down.frame.id < up.frame.id)
  assert.deepEqual(down.world.camera, up.world.camera)
  assert.deepEqual(
    [down.bee.frame, up.bee.frame],
    battle.contactPoses.map((pose) => pose.frame),
  )
  const marks = [down, up]
  const templates = marks.map(({ frame }) =>
    Buffer.from(presentation.pixels[frame.pixels], 'base64'),
  )
  const indices = []
  for (let i = 0; i < templates[0].length; i++) {
    const x = (i % presentation.width) * 5 + 2 + up.world.camera[0]
    const y = Math.floor(i / presentation.width) * 5 + 2 + up.world.camera[1]
    const covered = marks.some(
      ({
        bee: {
          rect: [l, t, w, h],
        },
      }) => x >= l && x < l + w && y >= t && y < t + h,
    )
    if (covered && Math.abs(templates[0][i] - templates[1][i]) >= 24) indices.push(i)
  }
  assert(indices.length >= 4, 'no discriminating source pixels for the contact turn')
  const at = (up.frame.atMs - startClock) / 1000 - trim
  const poses = []
  for (const frame of decoded) {
    if (frame.seconds < at - 0.16 || frame.seconds > at + 0.09) continue
    const errors = templates.map(
      (template) =>
        indices.reduce((sum, i) => sum + Math.abs(template[i] - frame.luma[i]), 0) / indices.length,
    )
    const best = errors[0] < errors[1] ? 0 : 1
    if (errors[best] > 12 || errors[1 - best] - errors[best] < 16) continue
    if (poses.at(-1)?.facing !== marks[best].bee.facing)
      poses.push({
        facing: marks[best].bee.facing,
        spriteFrame: marks[best].bee.frame,
        seconds: frame.seconds,
        error: errors[best],
      })
  }
  assert.deepEqual(
    poses.map((p) => p.facing),
    ['down', 'up'],
    'encoded contact must show both original sprite poses in order',
  )
  return {
    samples: indices.length,
    source: marks.map(({ frame, bee }, side) => ({
      frame: frame.id,
      atMs: frame.atMs,
      facing: bee.facing,
      spriteFrame: bee.frame,
      rect: bee.rect,
      luma: indices.map((i) => [i, templates[side][i]]),
    })),
    poses,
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
