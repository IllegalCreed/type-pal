import { pressRecordedKey } from './input-ledger.mjs'

/** Two paints may fit in one Game tick. Wait for the native clock before choosing
 * another key. The receipt proves elapsed logic time, not acceptance by a menu. */
export async function pressBattleKey(page, engine, actions, action) {
  const input = await pressRecordedKey({
    keyboard: page.keyboard,
    action: { ...action, phase: 'battle', scope: 'story' },
    record: (attempt) => actions.push(attempt),
  })
  if (engine !== 'game') return

  const dispatchedFrame = await page.evaluate(() => globalThis.__tpgs.frameNum)
  const observed = await page.waitForFunction(
    (frame) => (globalThis.__tpgs.frameNum > frame ? globalThis.__tpgs.frameNum : false),
    dispatchedFrame,
    { timeout: 3000 },
  )
  try {
    input.gameLogic = { dispatchedFrame, observedFrame: await observed.jsonValue() }
  } finally {
    await observed.dispose()
  }
}

export function waitForBattlePaint(page) {
  return page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  )
}
