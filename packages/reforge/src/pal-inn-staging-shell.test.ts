// @vitest-environment jsdom
import { expect, onTestFinished, test } from 'vitest'
import { installShellHost } from './__tests__/runtime-shell/dom-host.js'
import { drain, key } from './__tests__/runtime-shell/driver.js'
import { innProject } from './__tests__/runtime-shell/inn-project.js'
import { bootInn, finishDialogs, paintedSpans } from './__tests__/runtime-shell/inn-session.js'
import { advance, state } from './__tests__/runtime-shell/scenarios.js'
import type { DialogueSlotObservation } from './dialog/dialog-box.js'
import { loadAllScenes, loadCurrentProjectFrom, loadScene } from './project-loader.js'

const dialogueSlots = (): readonly DialogueSlotObservation[] => {
  const observer: unknown = Reflect.get(window, '__tpObserve')
  if (
    !observer ||
    typeof observer !== 'object' ||
    !('readRuntime' in observer) ||
    typeof observer.readRuntime !== 'function'
  )
    throw new Error('actual dialogue observer missing')
  return observer.readRuntime().dialogueSlots
}

test('canonical inn clears the aunt before guest movement while retaining the later two-sided exchange', async () => {
  const { h, fixture, loaded, guestDraws } = await bootInn('inn')
  await key(h, 'ArrowLeft') // Enter the canonical touch range from outside through normal movement.
  let previous = { col: 122, row: 46 }
  let auntFinished = false,
    movingDraws = 0,
    exchangeDrawn = false
  for (let frame = 0; frame < 160 && !exchangeDrawn; frame++) {
    const firstDraw = guestDraws.length
    const before = dialogueSlots()
    const aunt = before.find((slot) => slot.rowTextIds.includes('dlg.29'))
    if (state().dialogue) await key(h, 'Enter')
    else {
      await h.frame(100)
      await drain()
    }
    await h.settleIO()
    const after = dialogueSlots()
    if (aunt && !after.some((slot) => slot.presentationId === aunt.presentationId))
      auntFinished = true
    for (const guest of guestDraws.slice(firstDraw)) {
      if (guest.col === previous.col && guest.row === previous.row) continue
      previous = guest
      expect(auntFinished).toBe(true)
      // 最后一步与头领开口可以落在同一帧，此时只允许头领的新对白。
      if (after.length > 0) {
        expect(after.map((slot) => slot.rowTextIds)).toEqual([['dlg.32', 'dlg.33', 'dlg.34']])
      } else movingDraws++
    }
    if (
      after.some((slot) => slot.rowTextIds.includes('dlg.32')) &&
      after.some((slot) => slot.rowTextIds.includes('dlg.36'))
    ) {
      h.text.mockClear()
      await h.frame(100)
      await drain()
      const rendered = paintedSpans(h)
      expect(rendered).toContain(loaded.locale['dlg.32'])
      expect(rendered).toContain(loaded.locale['dlg.36'])
      exchangeDrawn = true
    }
  }
  expect(movingDraws, JSON.stringify({ guestDraws, slots: dialogueSlots() })).toBeGreaterThan(0)
  expect(exchangeDrawn).toBe(true)
  fixture.assertPristine()
}, 15_000)

test.each([
  100, 17,
])('the opening holds the aunt pose during dialogue and draws the handoff to player movement (%ims frames)', async (frameMs) => {
  const opening = await bootInn('opening')
  const frame = opening.h.frame
  opening.h.frame = () => frame(frameMs)
  const untilLine = async (id: string) => {
    const text = opening.loaded.locale[id]
    if (!text) throw new Error(`missing canonical dialogue ${id}`)
    for (let turn = 0; turn < 900 && !paintedSpans(opening.h).includes(text); turn++) {
      if (state().dialogue) await key(opening.h, 'Enter')
      else {
        await opening.h.frame(100)
        await drain()
      }
      await opening.h.settleIO()
    }
    expect(paintedSpans(opening.h), id).toContain(text)
    expect(state().dialogue).toBe(true)
  }
  for (const [line, row, facing] of [
    ['dlg.1369', -18.5, 'down'],
    ['dlg.1371', -17, 'up'],
  ] as const) {
    await untilLine(line)
    const pausedDraw = opening.openingDraws.length
    for (let tick = 0; tick < 5; tick++) {
      await opening.h.frame(100)
      await drain()
    }
    expect(state().entities.find((entity) => entity.id === 'e10')).toMatchObject({
      pos: { col: 60, row, height: 0 },
      facing,
    })
    const duringDialogue = opening.openingDraws.slice(pausedDraw).map((draw) => draw.aunt)
    expect(duringDialogue).toHaveLength(5)
    expect(duringDialogue).toEqual(
      Array.from({ length: 5 }, () => ({
        row,
        hidden: false,
        facing,
        frame: facing === 'up' ? 6 : 0,
      })),
    )
  }
  const start = structuredClone(state().player.pos)
  const boundary = opening.openingDraws.length
  // At 17ms five drawn holds do not finish typing; first confirm skips typing, next closes.
  for (let confirm = 0; confirm < 3 && state().dialogue; confirm++) await key(opening.h, 'Enter')
  expect(state().dialogue).toBe(false)
  await advance(opening.h, () =>
    opening.openingDraws
      .slice(boundary)
      .some((draw) => draw.player.col !== start.col || draw.player.row !== start.row),
  )
  const first = opening.openingDraws
    .slice(boundary)
    .find((draw) => draw.player.col !== start.col || draw.player.row !== start.row)
  expect(first?.aunt).toEqual({ row: -12.5, hidden: false, facing: 'down', frame: 0 })
  expect(opening.openingDraws.find((draw) => !draw.aunt.hidden)?.aunt).toEqual({
    row: -23,
    hidden: false,
    facing: 'left',
    frame: 3,
  })
  expect(opening.openingDraws.find((draw) => draw.aunt.row === -20)?.player.sprite).toBe(
    'li-xiaoyao',
  )
  expect(opening.openingDraws.find((draw) => draw.aunt.row === -17)?.aunt).toEqual({
    row: -17,
    hidden: false,
    facing: 'up',
    frame: 6,
  })
  expect(opening.openingDraws.find((draw) => draw.aunt.row === -12.875)?.aunt).toEqual({
    row: -12.875,
    hidden: false,
    facing: 'down',
    frame: 2,
  })
  await advance(
    opening.h,
    () => state().entities.find((entity) => entity.id === 'e10')?.hidden === true,
  )
  expect(state().entities.find((entity) => entity.id === 'e10')?.pos).toEqual({
    col: 60,
    row: -12,
    height: 0,
  })
  await finishDialogs(opening.h, Math.ceil((160 * 100) / frameMs))
  opening.fixture.assertPristine()
}, 30_000)

test('the isolated scene index preserves production validation and fails closed outside its real input scope', async () => {
  const host = await installShellHost()
  onTestFinished(() => host.close())
  const fixture = await innProject('kitchen')
  const loaded = await loadCurrentProjectFrom(fixture.source)
  expect((await loadAllScenes(loaded)).map((scene) => scene.id)).toEqual(['s001', 's003'])
  // s004 exists on disk, but it is not this case's indexed input. No dummy scene or ignored
  // reference may turn an accidentally executed later-plot dependency into a successful case.
  await expect(loadScene(loaded, 's004')).rejects.toThrow('SceneId "s004" 不在 scene index')
  fixture.assertPristine()
})
