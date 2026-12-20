// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'
import type { ShellHost } from './__tests__/runtime-shell/dom-host.js'
import { drain, key } from './__tests__/runtime-shell/driver.js'
import { bootInn, finishDialogs, paintedSpans } from './__tests__/runtime-shell/inn-session.js'
import { advance, state } from './__tests__/runtime-shell/scenarios.js'

async function openItemList(h: ShellHost, entry: 'first' | 'reopen') {
  // The real hub remembers items, while its reopened submenu starts at equipment.
  for (const value of entry === 'reopen'
    ? ['Escape', 'Enter', 'ArrowDown', 'Enter']
    : ['Escape', 'ArrowDown', 'ArrowDown', 'Enter', 'ArrowDown', 'Enter'])
    await key(h, value)
  expect(state().renderDebug.menuActive).toBe(true)
}

test('stationary normal item menu awaits the entire NPC gift, once, and restores movement', async () => {
  const { h, fixture, loaded } = await bootInn('wine')
  const start = structuredClone(state().player.pos)
  await openItemList(h, 'first')
  await key(h, 'Enter') // scene use: no character chooser, direction or extra step
  await advance(h, () => state().dialogue, 12)
  expect(state().player.pos).toEqual(start)
  await key(h, 'Enter') // normal typewriter completion renders the first NPC cue
  expect(paintedSpans(h)).toContain(loaded.locale['dlg.172'])
  expect(state().renderDebug.menuActive).toBe(false)
  await key(h, 'Escape')
  expect(state().renderDebug.menuActive).toBe(false)
  await finishDialogs(h)
  expect(state().world.inventory.find((entry) => entry.itemId === '272')?.count).toBe(1)
  expect(state().world.script?.behaviors.entities?.s003?.e62?.trigger?.cursor?.at).toEqual({
    kind: 'completed',
  })
  expect(paintedSpans(h)).toContain(loaded.locale['dlg.207'])
  expect(paintedSpans(h)).toContain(loaded.locale['dlg.209'])
  const inventory = structuredClone(state().world.inventory)
  h.text.mockClear()
  await openItemList(h, 'reopen')
  await key(h, 'Enter')
  await advance(h, () => state().dialogue)
  await key(h, 'Enter')
  expect(paintedSpans(h)).toContain(loaded.locale['dlg.12538'])
  await finishDialogs(h)
  expect(state().world.inventory).toEqual(inventory)
  await key(h, 'ArrowDown', 150)
  expect(state().player.pos).not.toEqual(start)
  fixture.assertPristine()
}, 15_000)

test('normal item cancellation and invalid wine position preserve inventory and never enter the gift', async () => {
  const { h, fixture, loaded } = await bootInn('wrong-position')
  const before = structuredClone(state().world)
  await openItemList(h, 'first')
  await key(h, 'Escape')
  expect(state().world.inventory).toEqual(before.inventory)
  expect(state().world.party).toEqual(before.party)
  expect(state().world.money).toBe(before.money)
  for (const value of ['Escape', 'Escape']) await key(h, value)
  await openItemList(h, 'reopen')
  await key(h, 'Enter')
  await advance(h, () => state().dialogue)
  await key(h, 'Enter')
  expect(paintedSpans(h)).toContain(loaded.locale['dlg.12538'])
  expect(paintedSpans(h)).not.toContain(loaded.locale['dlg.172'])
  await finishDialogs(h)
  expect(state().world.inventory).toEqual(before.inventory)
  expect(state().world.script?.behaviors.entities?.s003?.e62?.trigger?.selection).toBeUndefined()
  fixture.assertPristine()
})

test('slow kitchen dialogue keeps the aunt facing down and restores up only after the instruction', async () => {
  const { h, fixture } = await bootInn('kitchen')
  await key(h, 'Enter')
  await advance(h, () => state().dialogue)
  expect(state().entities.find((entity) => entity.id === 'e19')?.facing).toBe('down')
  for (let tick = 0; tick < 31; tick++) {
    await h.frame(100)
    await drain()
  }
  expect(state().dialogue).toBe(true)
  expect(state().entities.find((entity) => entity.id === 'e19')?.facing).toBe('down')
  await finishDialogs(h)
  expect(state().entities.find((entity) => entity.id === 'e19')?.facing).toBe('up')
  expect(state().world.party[0]?.appearance?.spriteId).toBe('sprite-208')
  fixture.assertPristine()
})

test('normal manual save and fresh current-codec restore retain the actual carried tray', async () => {
  const carrying = await bootInn('kitchen'),
    h = carrying.h
  await key(h, 'Enter')
  await advance(h, () => state().dialogue)
  await finishDialogs(h)
  expect(state().world.party[0]?.appearance?.spriteId).toBe('sprite-208')
  await h.frame()
  expect(carrying.leaderSprite()).toBe('sprite-208')
  const { IndexedDbSaveStore } = await import('./save/store.js')
  const writes = vi.spyOn(IndexedDbSaveStore.prototype, 'putSlot')
  for (const value of ['Escape', 'ArrowUp', 'Enter', 'Enter', 'ArrowDown', 'ArrowDown', 'Enter'])
    await key(h, value)
  await advance(h, () => writes.mock.calls.length === 1)
  const result = writes.mock.results[0]
  if (!result || result.type !== 'return') throw new Error('manual save writer did not return')
  await result.value
  const payload = await new IndexedDbSaveStore({ kind: 'project', projectId: 'pal' }).getPayload(
    'm01',
  )
  expect(payload?.world.party[0]?.appearance?.spriteId).toBe('sprite-208')
  if (!payload) throw new Error('manual tray snapshot missing')
  carrying.fixture.assertPristine()
  await h.close()
  // 文件读档走启动预检，取菜前的入口没有托盘，错误回退不能满足外观断言。
  const served = await bootInn('kitchen', payload)
  expect(served.h.fetches).toContain('/carried.save.json')
  await advance(served.h, () => !state().script.running)
  expect(state().player.pos).toEqual(payload.position.pos)
  expect(state().world.party[0]?.appearance?.spriteId).toBe('sprite-208')
  await served.h.frame()
  expect(served.leaderSprite()).toBe('sprite-208')
  expect(state().world.script).toStrictEqual(payload.world.script)
  served.fixture.assertPristine()
})

test('a normal landing executes the actual serving body, restores the persistent sprite and grants wine once', async () => {
  const served = await bootInn('serve')
  await advance(
    served.h,
    () => !state().script.running && state().world.party[0]?.appearance?.spriteId === 'sprite-208',
  )
  await served.h.frame()
  expect(served.leaderSprite()).toBe('sprite-208')
  await key(served.h, 'ArrowUp')
  await advance(served.h, () => state().dialogue)
  await finishDialogs(served.h)
  expect(state().world.party[0]?.appearance?.spriteId).toBe('li-xiaoyao')
  await served.h.frame()
  expect(served.leaderSprite()).toBe('li-xiaoyao')
  expect(state().world.inventory.find((entry) => entry.itemId === '272')?.count).toBe(1)
  expect(state().world.script?.entityState.s001?.e15).toBe(0)
  // 留在房间等 e26 走完作者方案的八个四分之一格，换场可能截去最后一步。
  await advance(
    served.h,
    () =>
      state().world.script?.behaviors.entities?.s001?.e26?.auto?.cursor?.at.kind === 'completed',
  )
  expect(state().entities.find((entity) => entity.id === 'e26')?.pos).toEqual({
    col: 107,
    row: 24,
    height: 0,
  })
  const returnDraws = served.escortDraws
    .filter(({ col }) => col < 109)
    .filter(
      (draw, index, values) =>
        index === 0 ||
        draw.col !== values[index - 1]?.col ||
        draw.frame !== values[index - 1]?.frame,
    )
  expect(returnDraws).toEqual([
    { col: 108.75, frame: 4 },
    { col: 108.5, frame: 3 },
    { col: 108.25, frame: 5 },
    { col: 108, frame: 3 },
    { col: 107.75, frame: 4 },
    { col: 107.5, frame: 3 },
    { col: 107.25, frame: 5 },
    { col: 107, frame: 3 },
  ])
  await key(served.h, 'ArrowDown')
  expect(state().world.inventory.find((entry) => entry.itemId === '272')?.count).toBe(1)
  served.fixture.assertPristine()
})
