import { gzipSync } from 'node:zlib'
import { IDBFactory } from 'fake-indexeddb'
import { expect, onTestFinished, test, vi } from 'vitest'
import { legalLoadedAssets, legalPalette, twoFrameChunk } from '../__tests__/asset-fixtures.js'
import { setSceneLoader, tickEventSystem } from '../core/event-system.js'
import { createInitialGameState, type GameState } from '../core/game-state.js'
import { _resetLoadGameHandlerForTest } from '../core/menu/menu-driver.js'
import { Save } from '../core/save/api.js'
import { _resetDbConnectionForTest } from '../core/save/indexed-db.js'
import * as videos from './avi-player.js'
import { bootstrap } from './bootstrap.js'
import * as resources from './bootstrap-resources.js'
import * as loop from './main-loop.js'

// Change one persisted field after a legal save. Keep the original slot metadata.
async function corruptFirstSlotCash(): Promise<void> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('type-pal', 2)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction('save-slots', 'readwrite')
      transaction.oncomplete = () => resolve()
      transaction.onabort = () => reject(transaction.error)
      const store = transaction.objectStore('save-slots')
      const request = store.get(1)
      request.onsuccess = () => {
        const slot: { gs: object } = request.result
        Object.assign(slot.gs, { dwCash: 'corrupt' })
        store.put(slot)
      }
    })
  } finally {
    db.close()
  }
}

async function openLoadMenu(prepare: (saved: GameState) => Promise<void>) {
  vi.stubGlobal('indexedDB', new IDBFactory())
  const registered = vi.spyOn(window, 'addEventListener')
  const documentListeners = vi.spyOn(document, 'addEventListener')
  let pendingFrame: FrameRequestCallback | undefined
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
    pendingFrame = callback
    return 1
  })
  const start = vi.spyOn(loop, 'startRafLoop')
  const canvas = document.createElement('canvas')
  canvas.width = 320
  canvas.height = 200
  document.body.append(canvas)
  onTestFinished(() => {
    start.mock.results[0]?.value?.()
    for (const args of registered.mock.calls) window.removeEventListener(...args)
    for (const args of documentListeners.mock.calls) document.removeEventListener(...args)
    setSceneLoader(null)
    _resetLoadGameHandlerForTest()
    _resetDbConnectionForTest()
    document.body.replaceChildren()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  const saved = createInitialGameState({ x: 16, y: 8, facing: 'left' })
  saved.partyMembers = [0]
  saved.wNumScene = 1
  saved.wNumMusic = 16
  saved.dwCash = 22
  await prepare(saved)

  const assets = legalLoadedAssets('load menu')
  const frame = { width: 1, height: 1, indices: new Uint8Array([1]), opaque: new Uint8Array([1]) }
  assets.characterSprites.set(2, {
    frames: [frame],
    anchorX: 0,
    anchorY: 0,
  })
  assets.uiSpriteFrames = Array.from({ length: 47 }, () => frame)
  vi.spyOn(resources, 'startBootstrapResourceLoad').mockReturnValue({
    soundfontData: Promise.resolve(new ArrayBuffer(0)),
    soundfontSettled: Promise.resolve(),
    resourcesReady: Promise.resolve({
      assets,
      glyphs: undefined,
      dialogAssets: { portraitFrames: new Map(), iconFrames: new Map() },
    }),
  })
  vi.spyOn(videos, 'playAvi').mockResolvedValue(undefined)
  const fetch = vi.fn(async (url: string) => {
    if (url.startsWith('/extracted/data/palette/')) return Response.json(assets.palette)
    switch (url) {
      case '/extracted/lookup/languages.json':
        return Response.json({ languages: [] })
      case '/extracted/data/event-objects.json':
        return Response.json({ eventObjects: [], sceneRanges: {} })
      case '/extracted/events/all.json':
      case '/extracted/events/scene-001.json':
      case '/extracted/events/scene-000.json':
        return Response.json(assets.events)
      case '/extracted/data/scene/1.json':
      case '/extracted/data/scene/0.json':
        return Response.json({ mapNum: 1, eventObjects: [] })
      case '/extracted/data/tileset/1.rle':
        return new Response(gzipSync(twoFrameChunk()))
      case '/extracted/data/tilemap/1.json':
        return Response.json(assets.tilemap)
      default:
        throw new Error(`Unexpected load menu fixture resource: ${url}`)
    }
  })
  vi.stubGlobal('fetch', fetch)
  await bootstrap(canvas)
  const gs = start.mock.calls[0]?.[0].gs
  if (!gs) throw new Error('The game loop was not started')
  await vi.waitFor(() => expect(gs.menuStack.at(-1)?.kind).toBe('opening'))
  let time = performance.now()
  function press(code: string): void {
    window.dispatchEvent(new KeyboardEvent('keydown', { code, cancelable: true }))
    if (!pendingFrame) throw new Error('The game did not schedule a frame')
    time += 120
    pendingFrame(time)
    window.dispatchEvent(new KeyboardEvent('keyup', { code }))
  }

  press('ArrowDown')
  press('Enter')
  expect(gs.menuStack.at(-1)?.kind).toBe('save-slot')
  const sceneRequests = () =>
    fetch.mock.calls.map(([url]) => url).filter((url) => url.startsWith('/extracted/data/scene/'))
  return { gs, press, sceneRequests }
}

test('the native load menu rejects corrupt cash and can still load the next slot', async () => {
  const { gs, press, sceneRequests } = await openLoadMenu(async (saved) => {
    await Save.saveSlot(1, saved)
    await Save.saveSlot(2, saved)
    await corruptFirstSlotCash()
    expect((await Save.loadSlot(1))?.dwCash).toBe('corrupt')
  })
  const active = {
    dwCash: gs.dwCash,
    wNumMusic: gs.wNumMusic,
    wNumScene: gs.wNumScene,
    currentSaveSlot: gs.currentSaveSlot,
  }
  press('Enter')
  await vi.waitFor(() => {
    expect(document.querySelector('.tp-toast-error')?.textContent).toContain('存档损坏')
  })
  expect(gs).toMatchObject(active)
  expect(gs.menuStack.at(-1)?.kind).toBe('save-slot')
  expect(sceneRequests()).toEqual([])

  press('ArrowDown')
  press('Enter')
  await vi.waitFor(() => {
    expect(gs.mode).toBe('explore')
    expect(gs.sceneLoading).toBe(false)
  })
  expect(gs.menuStack).toEqual([])
  expect([gs.currentSaveSlot, gs.dwCash, gs.wNumMusic]).toEqual([2, 22, 16])
  expect(gs.party).toMatchObject({ x: 16, y: 8, facing: 'left' })
  expect(sceneRequests()).toEqual(['/extracted/data/scene/0.json'])
})

test('a new map keeps the restored fade target until the next setPalette', async () => {
  const memory = legalPalette((colors) => {
    colors[1] = [132, 86, 17]
  })
  const { gs, press } = await openLoadMenu(async (saved) => {
    saved.numPalette = 5
    saved.basePalette = memory
    await Save.saveSlot(1, saved)
  })
  press('Enter')
  await vi.waitFor(() => expect(gs).toMatchObject({ mode: 'explore', sceneLoading: false }))
  expect(gs.basePalette?.colors[1]).toEqual(memory.colors[1])
  gs.mode = 'event'
  gs.eventCursor = {
    ip: 0,
    commands: [{ op: 'loadScene', sceneId: 2 }, { op: 'end' }],
    labelMap: {},
  }
  tickEventSystem(gs, { pressed: new Set(), held: new Set(), frameNum: gs.frameNum })
  await vi.waitFor(() => expect(gs).toMatchObject({ wNumScene: 2, sceneLoading: false }))
  expect(gs.numPalette).toBe(5)
  expect(gs.basePalette?.colors[1]).toEqual(memory.colors[1])
})

test('a pending 0x6D clear survives loading and leaving, and is consumed on re-entry', async () => {
  const { gs, press, sceneRequests } = await openLoadMenu(async (saved) => {
    saved.sceneOnEnterOverride = { 1: 0 }
    await Save.saveSlot(1, saved)
  })
  press('Enter')
  await vi.waitFor(() => expect(gs).toMatchObject({ mode: 'explore', sceneLoading: false }))
  expect(gs.currentSaveSlot).toBe(1)
  expect(gs.sceneOnEnterOverride).toEqual({ 1: 0 })
  expect(gs.sceneOnEnterIp).toEqual({})

  async function travel(sceneId: number) {
    gs.mode = 'event'
    gs.eventCursor = {
      ip: 0,
      commands: [{ op: 'loadScene', sceneId }, { op: 'end' }],
      labelMap: {},
    }
    tickEventSystem(gs, { pressed: new Set(), held: new Set(), frameNum: gs.frameNum })
    expect(gs.sceneLoading).toBe(true)
    await vi.waitFor(() => expect(gs).toMatchObject({ wNumScene: sceneId, sceneLoading: false }))
  }
  await travel(2)
  expect(gs.sceneOnEnterOverride).toEqual({ 1: 0 })
  expect(gs.sceneOnEnterIp).toEqual({})
  await travel(1)
  expect(gs.sceneOnEnterOverride).toEqual({})
  expect(gs.sceneOnEnterIp).toEqual({ 1: -1 })
  expect(gs.mode).toBe('explore')
  expect(sceneRequests()).toContain('/extracted/data/scene/1.json')
})
