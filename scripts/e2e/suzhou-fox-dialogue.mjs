import assert from 'node:assert/strict'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { witness } from './story-world-frames.mjs'
import { checkInteractiveWaits, checkTyping, visibleLines } from './suzhou-dialogue-ink.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'

function keyMessage(world, ctx, { commands, locale }) {
  const { r, story, recording } = ctx
  const game = r.engine === 'game'
  const first = world.findIndex((f) => f.slots.some((s) => s.slot === 'narration'))
  const end = world.findIndex((f, i) => i > first && !f.slots.some((s) => s.slot === 'narration'))
  assert(first > 0 && end > first, 'missing stone key')
  const shown = world.slice(first, end)
  const id = 'dlg.3416.v-42f75c5b'
  const text = commands[9556].text.replaceAll('"', '')
  assert.equal(text, '得到一把石钥匙')
  assert.equal(locale[id], text)
  const finish = recording.events.find((e) => e.kind === 'battle-finished')
  const clear = world[end],
    start = shown[0]
  assert(finish.atMs <= start.atMs && clear.atMs < r.pages[13].atMs)
  const holdMs = clear.atMs - start.atMs
  // The original consumes fourteen 100ms world ticks. Reforge measures
  // 1400ms on the display clock and submits on the next animation frame.
  assert(holdMs >= 1350 && holdMs < 1500, 'stone key lifetime')
  assert(
    !story.inputs.some((e) => e.type === 'keydown' && e.atMs >= start.atMs && e.atMs < clear.atMs),
  )
  for (const row of shown) {
    assert(
      row.world?.scene === 's047' && row.lit && !row.fading && !row.backdropBlack && !row.black,
    )
    assert.deepEqual(row.slots, [
      {
        slot: 'narration',
        speaker: null,
        portrait: null,
        portraitLayout: false,
        lines: [text],
        ...(!game && { ids: [id] }),
      },
    ])
    assert.equal(row.dialogueWait, null)
    assert.deepEqual(row.marks, [['text', text, 112, 50]])
  }
  assert(!clear.slots.length && !clear.marks.length && !clear.dialogueWait)
  return {
    notice: { ...witness(start), text, holdMs, clear: clear.id },
    ordinary: [...world.slice(0, first), ...world.slice(end)],
  }
}
export function foxDialogue(ctx, source) {
  const {
    r,
    rows,
    story,
    issue,
    steps: { delivered },
  } = ctx
  const { groups, commands, locale } = source
  const game = r.engine === 'game'
  const keys = presses(r, delivered, 'confirm the fully drawn story page')
  assert.deepEqual([groups.length, r.pages.length, keys.length, r.battlePages], [20, 20, 20, []])
  if (!game) {
    const runs = interactiveRuns(story, false)
    checkInteractiveWaits(
      story,
      runs.slice(2, 8).map((run, i) => [run, i === 4 ? [1, 1] : [1]]),
    )
  }
  const { ordinary, notice } = keyMessage(
    rows.filter((row) => !row.effects.battle),
    ctx,
    source,
  )
  const pages = inspectStoryDialogue(
    ordinary,
    r.pages,
    groups,
    commands,
    keys,
    r.engine,
    locale,
    issue,
  )
  checkTyping(ordinary, groups, keys, commands, game, [])
  const dialogues = pages.map(({ ids, slot, ink }) => [
    ids,
    slot,
    slot === 'center' ? ink.map((m) => m.slice(1)) : visibleLines(ink),
  ])
  return { pages, notice, dialogues }
}
