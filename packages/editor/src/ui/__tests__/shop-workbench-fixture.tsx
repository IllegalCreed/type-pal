import { type ItemData, type ShopDef, validateCurrentManifestStartup } from '@type-pal/content'
import { act, type ComponentProps, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, vi } from 'vitest'
import { referenceProject } from '../../__tests__/current-project-reference-fixture.js'
import { installNodeFilePorts } from '../../__tests__/node-file-ports.js'
import { unmountHost } from '../../__tests__/react-host-cleanup.js'
import { EditSession } from '../../core/edit-session.js'
import { createEditorAssetReader } from '../../core/editor-asset-reader.js'
import { assertProjectSaveValid } from '../../core/project-diagnostics.js'
import { collectCurrentProjectReferenceIndex } from '../../core/project-reference-adapters.js'
import { ScriptEditSession } from '../../core/script-editor.js'
import { ShopTab } from '../ShopTab.js'

export function shopItem(id: string, name: string, price = 80): ItemData {
  return { id, name, desc: [], buyPrice: price, sellPrice: 0, sellable: false }
}

export async function shopWorkbenchProject(
  options: {
    shops?: ShopDef[]
    items?: ItemData[]
    configure?: (files: Record<string, unknown>) => void
  } = {},
) {
  const { state, source, canonical } = await referenceProject((files) => {
    if (options.items) files['content/items.json'] = options.items
    if (options.shops) {
      const { manifest } = validateCurrentManifestStartup(files['manifest.json'])
      manifest.content.shops = 'content/shops.json'
      files['manifest.json'] = manifest
      files['content/shops.json'] = options.shops
    }
    options.configure?.(files)
  })
  assertProjectSaveValid(state)
  const session = new EditSession(state)
  const author = new ScriptEditSession(canonical)
  const reader = createEditorAssetReader(source, () => session.getState())
  return { session, author, reader }
}

type ShopWorkbenchProject = Awaited<ReturnType<typeof shopWorkbenchProject>>
type ShopViewOptions = Partial<Omit<ComponentProps<typeof ShopTab>, 'shops' | 'items' | 'session'>>

function ShopWorkbench({
  project,
  view,
}: {
  project: ShopWorkbenchProject
  view: ShopViewOptions
}) {
  const { session, author, reader } = project
  const state = useSyncExternalStore(
    (notify) => session.subscribe(notify),
    () => session.getState(),
  )
  const currentIndex = (next: typeof state) =>
    collectCurrentProjectReferenceIndex(next, author.getStateSnapshot())
  return (
    <ShopTab
      shops={state.shops ?? []}
      items={state.items}
      session={session}
      assetCatalog={state.assetCatalog}
      assetReader={reader}
      referenceStatus="current"
      referenceIndex={currentIndex(state)}
      getCurrentReferenceIndex={currentIndex}
      isProjectDirty={() => session.isDirty() || author.isDirty()}
      {...view}
    />
  )
}

export function installShopWorkbenchHost() {
  let current: { host: HTMLDivElement; root: ReturnType<typeof createRoot> }
  let scrollTo: PropertyDescriptor | undefined
  beforeEach(async () => {
    installNodeFilePorts()
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      callback(0)
      return 1
    })
    scrollTo = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollTo')
    Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
      configurable: true,
      value(this: HTMLElement, options: ScrollToOptions) {
        if (typeof options.top === 'number') this.scrollTop = options.top
        this.dispatchEvent(new Event('scroll'))
      },
    })
    const host = document.createElement('div')
    document.body.append(host)
    current = { host, root: createRoot(host) }
  })
  afterEach(async () => {
    try {
      await unmountHost(current)
    } finally {
      if (scrollTo) Object.defineProperty(HTMLElement.prototype, 'scrollTo', scrollTo)
      else Reflect.deleteProperty(HTMLElement.prototype, 'scrollTo')
      vi.restoreAllMocks()
      vi.unstubAllGlobals()
    }
  })
  return {
    get host() {
      return current.host
    },
    render: (project: ShopWorkbenchProject, view: ShopViewOptions = {}) =>
      act(async () => current.root.render(<ShopWorkbench project={project} view={view} />)),
  }
}

export function shopButton(scope: ParentNode, label: string): HTMLButtonElement {
  const found = [...scope.querySelectorAll<HTMLButtonElement>('button')].find(
    (button) => button.textContent?.trim() === label || button.getAttribute('aria-label') === label,
  )
  expect(found, label).toBeDefined()
  return found!
}
