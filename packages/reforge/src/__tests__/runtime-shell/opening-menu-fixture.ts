import { buildWorld } from '@type-pal/content'
import type {
  OpeningDecision,
  OpeningMenuItem,
  OpeningMenuObservation,
} from '../../opening-menu.js'
import { buildCurrentSavePayload } from '../../save/ops.js'
import type { SaveStore } from '../../save/store.js'
import type { SaveMeta } from '../../save/types.js'
import { chromePng, installShellHost } from './dom-host.js'
import { key } from './driver.js'
import { shellProject } from './project.js'

interface OpeningFixtureOptions {
  metas?: readonly SaveMeta[]
  store?: 'indexeddb'
  items?: readonly OpeningMenuItem[]
  decorate?: (store: SaveStore, reads: string[]) => SaveStore
}

function trackReads(store: SaveStore, reads: string[]): SaveStore {
  return {
    putSlot: (meta, payload, thumb) => store.putSlot(meta, payload, thumb),
    getPayload: (slotId) => store.getPayload(slotId),
    getThumb(slotId) {
      reads.push(`thumb:${slotId}`)
      return store.getThumb(slotId)
    },
    listMeta() {
      reads.push('meta')
      return store.listMeta()
    },
  }
}

export async function createOpeningMenuFixture(options: OpeningFixtureOptions = {}) {
  const h = await installShellHost()
  try {
    const fixture = await shellProject()
    const { runOpeningMenu } = await import('../../opening-menu.js')
    const { loadMenuAssets } = await import('../../menu/menu-box.js')
    const { projectItemsView } = await import('../../runtime-project-view.js')
    const { loadGlyphs } = await import('../../text/glyph.js')
    const { IndexedDbSaveStore, MemorySaveStore } = await import('../../save/store.js')
    const scope = { kind: 'project', projectId: 'shell-project' } as const
    const store =
      options.store === 'indexeddb' ? new IndexedDbSaveStore(scope) : new MemorySaveStore(scope)
    const entry = fixture.project.manifest.entryPoints[0]
    if (!entry) throw new Error('opening fixture is missing the startup entry')
    const payload = buildCurrentSavePayload(
      buildWorld(entry.startWorld, fixture.project.actorsById),
      { sceneId: 'a', pos: { col: 2, row: 2, height: 0 }, facing: 'down' },
      scope.projectId,
    )
    const seed = (meta: SaveMeta) =>
      store.putSlot(meta, payload, new Blob([chromePng().slice().buffer], { type: 'image/png' }))
    for (const meta of options.metas ?? []) await seed(meta)

    const canvas = document.querySelector('canvas')
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) throw new Error('opening fixture is missing the canvas')
    const bg = await createImageBitmap(new Blob([chromePng().slice().buffer]))
    const glyphs = await loadGlyphs()
    const menuAssets = await loadMenuAssets(
      projectItemsView(fixture.project.items),
      fixture.project.imageCache,
    )
    const decodedBeforeMenu = h.bitmaps.length
    const snapshots: OpeningMenuObservation[] = []
    const reads: string[] = []
    const done = runOpeningMenu({
      ctx,
      glyphs,
      bg,
      worldScale: 4,
      locale: {},
      items: options.items ?? [
        { id: 'first', label: 'A' },
        { id: 'second', label: 'AA' },
      ],
      menuAssets,
      saveStore: (options.decorate ?? trackReads)(store, reads),
      observe: (snapshot) => snapshots.push(snapshot),
    })
    const state: { value?: OpeningDecision; error?: unknown } = {}
    const consumed = done.then(
      (value) => {
        state.value = value
      },
      (error: unknown) => {
        state.error = error
      },
    )
    return {
      h,
      canvas,
      state,
      done,
      consumed,
      reads,
      snapshots,
      seed,
      thumbBitmaps: () => h.bitmaps.slice(decodedBeforeMenu),
      async finish() {
        if (state.value === undefined && state.error === undefined) {
          await key(h, 'Escape')
          if (snapshots.at(-1)?.selectedId === '__load__') await key(h, 'ArrowDown')
          await key(h, 'Enter')
        }
        if (state.value === undefined && state.error === undefined)
          throw new Error('test could not finish the opening menu')
        await consumed
      },
    }
  } catch (error) {
    await h.close()
    throw error
  }
}
