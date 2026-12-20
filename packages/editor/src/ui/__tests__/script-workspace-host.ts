import { onTestFinished, vi } from 'vitest'
import { installNodeFilePorts } from '../../__tests__/node-file-ports.js'
import { installReactActEnvironment } from '../../__tests__/react-io-wait.js'

/** Install only the ports the workspace uses above the canvas. The real
 * painting test also installs its own stage and bitmap implementations. */
export function installWorkspacePorts() {
  const restoreAct = installReactActEnvironment()
  const scroll = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView')
  const keys = [
    'type-pal:editor:canonical-script-drawer-height',
    'type-pal:editor:initial-state-entities-height',
    'type-pal:editor:layout-v2:outliner-width',
    'type-pal:editor:layout-v2:inspector-width',
    'type-pal:editor:layout-v2:outliner-collapsed',
    'type-pal:editor:layout-v2:inspector-collapsed',
  ]
  const prior = keys.map((key) => [key, localStorage.getItem(key)] as const)
  onTestFinished(() => {
    for (const [key, value] of prior) {
      if (value === null) localStorage.removeItem(key)
      else localStorage.setItem(key, value)
    }
    if (scroll) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', scroll)
    else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView')
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    restoreAct()
  })
  installNodeFilePorts()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    configurable: true,
    value: vi.fn(),
  })
}
