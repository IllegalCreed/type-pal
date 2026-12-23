import assert from 'node:assert/strict'
import { asset, cameraAt, sprite } from './story-world-frames.mjs'
import { destination } from './suzhou-city-paths.mjs'
import { script } from './suzhou-tournament-stage.mjs'
import { blackoutWindows, windows } from './suzhou-world-draws.mjs'

// Follow the actual frame peaks through the dissolve. Held frames can look
// empty to the scene recorder, and L_10729 does not set Game's palette flag.
function slope(rows, sign) {
  const peak = (row) => Math.max(...row.image.luma)
  assert(rows.length > 1)
  const first = peak(rows[0])
  let last = first
  for (const f of rows) {
    const current = peak(f)
    assert(sign * (current - last) >= 0, `brightness reversal at ${f.id}`)
    last = current
  }
  assert(sign * (last - first) > first / 2, 'missing fade range')
}

function lighting(rows, game, [entry, exit], spawn) {
  windows(rows, [
    ['s047', 'night'],
    ['s048', 'day'],
  ])
  for (const [i, f] of rows.entries()) {
    const fx = f.effects
    assert(!fx.battle && !fx.shake && !fx.wave && !fx.dither)
    if (f.black) continue
    assert(!f.backdropBlack)
    const dark = i < entry.firstBlack
    assert.deepEqual(
      [f.world.scene, f.world.map, asset(fx.music)],
      dark ? ['s047', 'map-043', 78] : ['s048', 'map-045', 12],
    )
    if (game) assert.deepEqual([fx.paletteNumber, fx.nightPalette], [0, dark])
    else assert.deepEqual(fx.tint, dark ? [117, 229, 255] : [255, 255, 255])
    if (i >= entry.from - 1) assert.deepEqual(f.world.camera, dark ? [288, 864] : cameraAt(spawn))
    if (!dark) {
      const lead = sprite(f)
      assert.deepEqual([lead.position, lead.facing, lead.frame], [spawn, 'down', 0])
      assert(!fx.held, 'L_10729 must keep drawing the girls')
    }
    if (i < entry.from || (i > entry.to && i < exit.from) || i > exit.to) assert(!f.fading)
  }
}

// Resolve the overlapping curtain on the first eligible gameplay refresh.
// The presentation's frame IDs count a different stream. Bind each actual
// submission to its owning world pass before comparing the opacity curve.
function checkCurtain({ causes, worldRenders }, rows) {
  const timeline = causes.find(
    (c) => c.phase === 'command' && c.occurrence.command.kind === 'sceneTimeline',
  )
  const shade = timeline.occurrence.command.cues.find((q) => q.fade)
  const reveal = causes.find(
    (c) =>
      c.phase === 'command' &&
      c.runId === timeline.runId &&
      c.occurrence.command.command?.kind === 'fade' &&
      c.occurrence.command.command.dir === 'in',
  )
  const clocks = causes.filter(
    (c) => c.phase === 'clock' && c.clock.frameId >= timeline.clock.frameId,
  )
  const at = (now) => clocks.find((c) => c.clock.now >= now).clock
  const out = at(timeline.clock.now + shade.atMs),
    rise = reveal.clock
  const outMs = shade.body[0].command.ms,
    inMs = reveal.occurrence.command.command.ms
  const end = at(rise.now + inMs)
  const first = worldRenders.findIndex((p) => p.causalFrame.frameId === timeline.clock.frameId)
  assert(first >= 0)
  const count = end.frameId - timeline.clock.frameId + 1
  const paints = rows.filter(
    (f) => f.atMs >= worldRenders[first].atMs && f.atMs < worldRenders[first + count].atMs,
  )
  assert.equal(paints.length, count, 'missing or repeated curtain submission')
  // At 64x40, (32,19) samples (13,31) of sprite 2 frame 0. Palette 0
  // entry 14 is neutral, so its red channel equals the measured luma.
  // drawScriptFade uses three decimal places of CSS alpha. Chrome's
  // accelerated and software source-over paths quantize differently.
  // One rasterizer must explain every sample, including the endpoints.
  const point = 19 * 64 + 32
  const white = paints[0].image.luma[point]
  assert.equal(white, 239)
  let software = true,
    accelerated = true
  for (const [i, f] of paints.entries()) {
    const pass = worldRenders[first + i],
      clk = pass.causalFrame
    assert(pass.atMs <= f.atMs && f.atMs < worldRenders[first + i + 1].atMs)
    assert.equal(clk.frameId, timeline.clock.frameId + i)
    assert.deepEqual(clk, clocks[i].clock)
    const opacity =
      clk.now < rise.now
        ? Math.min(1, Math.max(0, (clk.now - out.now) / outMs))
        : Math.max(0, 1 - (clk.now - rise.now) / inMs)
    assert(Math.abs(f.effects.paletteFade - opacity) < 1e-9, `curtain clock at ${f.id}`)
    const alpha = opacity <= 0.001 ? 0 : Math.round(Number(opacity.toFixed(3)) * 255)
    const measured = f.image.luma[point]
    software &&= measured === Math.floor((white * (256 - alpha)) / 256)
    accelerated &&= measured === Math.round((white * (255 - alpha)) / 255)
    assert(software || accelerated, `curtain pixel at ${f.id}`)
  }
  assert.notEqual(software, accelerated, 'curtain lacks an identifying fade sample')
  return {
    frames: count,
    from: paints[0].id,
    to: paints.at(-1).id,
    startClock: timeline.clock.frameId,
    fadeClock: out.frameId,
    revealClock: rise.frameId,
    endClock: end.frameId,
  }
}

export function gateLights({ r, rows, story }, commands, keys, first, witnesses) {
  const game = r.engine === 'game',
    op = script(commands)
  const cuts = blackoutWindows(rows)
  assert.equal(cuts.length, 2)
  const [entry, exit] = cuts
  const spawn = destination(op(9407, 0x46))
  assert.deepEqual(spawn, destination(op(10709, 0x46)))
  if (game) exit.from = rows.findIndex((f) => f.effects.caller === 10729)
  const start = rows.find((f) => f.atMs >= keys[7].atMs)
  assert(start && exit.from > entry.to && rows[exit.from].id > start.id)
  const delay = op(10728, 9)[0] * 100
  assert(
    Math.abs(rows[exit.from].atMs - start.atMs - delay) < 60,
    'departure must last 30 beats before fading',
  )
  witnesses.push({ id: 'gate-departure-start', frame: start.id })
  lighting(rows, game, cuts, spawn)
  return cuts.map(({ from, firstBlack, end, to }, i) => {
    const onset = rows[from],
      dark = rows[firstBlack],
      light = rows[end + 1],
      last = rows[to]
    assert(from < firstBlack && to > end && !rows[from - 1].fading)
    const prompt = first[i ? 8 : 5]
    assert(prompt.id > last.id && prompt.atMs - last.atMs < 50, 'late or premature forest speech')
    assert(onset.atMs > keys[i ? 7 : 4].atMs)
    assert(
      rows.slice(from, to + 1).every((f) => !f.slots.length && !f.marks.length && !f.dialogueWait),
    )
    const out = rows.slice(from, firstBlack),
      rise = rows.slice(end + 1, to + 1)
    if (game) {
      assert(out.every((f) => f.effects.caller === (i ? 10729 : 9408)))
      assert(rise.every((f) => f.effects.caller === (i ? 10735 : 10712)))
    } else {
      assert(light.effects.paletteFade >= 0.8 && last.effects.paletteFade < 0.1)
    }
    slope(out, -1)
    slope(rise, 1)
    // A near-black window includes samples on both ramps, plus the
    // transition beat. Three 100 ms ticks and at most half a tick of
    // measurement slack still forbid a held black screen after the handoff.
    const blackMs = light.atMs - dark.atMs
    assert(blackMs > 0 && blackMs < 350, `gate blackout duration ${blackMs}`)
    const outMs = dark.atMs - onset.atMs
    // Black is detected at a nonzero luma threshold. Extrapolate the
    // submitted linear fade when Reforge's first samples were still dark.
    const inMs = game
      ? last.atMs - rows[end].atMs
      : (last.atMs - light.atMs) / (light.effects.paletteFade - last.effects.paletteFade)
    const duration = i ? -400 * op(10729, 0x93)[0] : 600
    assert(
      Math.abs(outMs - duration) < 100 && Math.abs(inMs - 600) < 110,
      `gate fade duration ${[outMs, inMs]}`,
    )
    witnesses.push({ id: i ? 'gate-maid-fade' : 'gate-crossing-fade', frame: onset.id })
    return {
      from: onset.id,
      firstBlack: dark.id,
      firstLight: light.id,
      end: last.id,
      outMs,
      blackMs,
      inMs,
      ...(i && !game && { curtain: checkCurtain(story, rows) }),
    }
  })
}
