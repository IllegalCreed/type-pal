// @vitest-environment jsdom
import { afterEach, expect, test } from 'vitest'
import { drain, key, until } from './__tests__/runtime-shell/driver.js'
import { createOpeningMenuFixture } from './__tests__/runtime-shell/opening-menu-fixture.js'

let fixture: Awaited<ReturnType<typeof createOpeningMenuFixture>> | undefined
afterEach(async () => {
  await fixture?.h.close()
  fixture = undefined
})

async function opening(options?: Parameters<typeof createOpeningMenuFixture>[0]) {
  fixture = await createOpeningMenuFixture(options)
  await fixture.h.frame()
  return fixture
}

function press(key: string): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  window.dispatchEvent(event)
  return event
}

test('unbound title keys pass through without moving or selecting an entry', async () => {
  const o = await opening()
  try {
    for (const key of ['x', 'Tab', 'Escape']) expect(press(key).defaultPrevented).toBe(false)
    await o.h.frame()
    expect(o.snapshots.at(-1)).toEqual({ phase: 'menu', cursor: 0, selectedId: 'first' })
    expect(o.state.value).toBeUndefined()
    expect(o.h.frames.size).toBe(1)
  } finally {
    await o.finish()
  }
})

test('moving forward from the last title item wraps to the first entry', async () => {
  const o = await opening()
  try {
    await key(o.h, 'ArrowUp')
    expect(o.snapshots.at(-1)?.cursor).toBe(2)
    await key(o.h, 'ArrowDown')
    expect(o.snapshots.at(-1)?.cursor).toBe(0)
    await key(o.h, 'Enter')
    await expect(o.done).resolves.toEqual({ kind: 'new', entryId: 'first' })
  } finally {
    await o.finish()
  }
})

test('an authored entry can use the same ID as the synthetic load row', async () => {
  const o = await opening({
    items: [
      { id: '__load__', label: '新的故事' },
      { id: 'second', label: 'A' },
    ],
  })
  try {
    await key(o.h, 'Enter')
    expect(o.state.value).toEqual({ kind: 'new', entryId: '__load__' })
    expect(o.reads).toEqual([])
  } finally {
    await o.finish()
  }
})

test('the load menu passes unbound keys through and keeps the first page on ArrowLeft', async () => {
  const o = await opening()
  try {
    await key(o.h, 'ArrowUp')
    await key(o.h, 'Enter')
    await until(o.h, () => o.snapshots.at(-1)?.phase === 'load')
    expect(press('b').defaultPrevented).toBe(false)
    expect(press('ArrowLeft').defaultPrevented).toBe(true)
    await o.h.frame()
    expect(o.snapshots.at(-1)).toEqual({ phase: 'load', cursor: 0, selectedId: null })
    expect(o.state.value).toBeUndefined()
  } finally {
    await o.finish()
  }
})

test.each([
  'ArrowDown',
  'ArrowRight',
] as const)('%s chooses second entry and completion removes frame and key owner', async (direction) => {
  const o = await opening()
  try {
    await key(o.h, direction)
    await key(o.h, 'Enter')
    expect(await o.done).toEqual({ kind: 'new', entryId: 'second' })
    expect(o.h.draws.slice(-4).map((draw) => draw.method)).toEqual([
      'save',
      'resetTransform',
      'fillRect',
      'restore',
    ])
    expect(o.h.draws.at(-2)?.args).toEqual([0, 0, o.canvas.width, o.canvas.height])
    expect(o.h.frames.size).toBe(0)
    const draws = o.h.draws.length
    await key(o.h, 'ArrowDown')
    await key(o.h, 'Enter')
    expect(o.h.frames.size).toBe(0)
    expect(o.h.draws).toHaveLength(draws)
    expect(o.reads).toEqual([])
  } finally {
    await o.finish()
  }
})

test('empty load slot stays unresolved; Escape returns to title and new entry still works', async () => {
  const o = await opening()
  try {
    await key(o.h, 'ArrowUp')
    await key(o.h, 'Enter')
    await drain()
    await key(o.h, 'Enter')
    expect(o.state.value).toBeUndefined()
    expect(o.reads).toEqual(['meta'])
    expect(o.h.frames.size).toBe(1)
    await key(o.h, 'Escape')
    await key(o.h, 'ArrowUp')
    await key(o.h, 'Enter')
    expect(await o.done).toEqual({ kind: 'new', entryId: 'second' })
  } finally {
    await o.finish()
  }
})

test('real load browser crosses pages and returns selected nonempty slot after thumbnail reads', async () => {
  const o = await opening({
    metas: [
      {
        slotId: 'm02',
        kind: 'manual',
        party: [{ name: 'Hero', level: 1 }],
        mapName: 'Map',
        savedAt: 1000,
        savedTimes: 2,
      },
    ],
  })
  try {
    await key(o.h, 'ArrowUp')
    await key(o.h, 'Enter')
    await drain()
    await key(o.h, 'ArrowRight')
    await key(o.h, 'Enter')
    expect(await o.done).toEqual({ kind: 'load', slotId: 'm02' })
    expect(o.h.draws.slice(-4).map((draw) => draw.method)).toEqual([
      'save',
      'resetTransform',
      'fillRect',
      'restore',
    ])
    expect(o.h.draws.at(-2)?.args).toEqual([0, 0, o.canvas.width, o.canvas.height])
    expect(o.reads).toEqual(['meta', 'thumb:m02'])
    expect(o.h.frames.size).toBe(0)
  } finally {
    await o.finish()
  }
})
