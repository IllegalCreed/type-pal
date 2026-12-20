import { onTestFinished, vi } from 'vitest'
import { installNodeFilePorts } from '../../__tests__/node-file-ports.js'
import { installReactActEnvironment } from '../../__tests__/react-io-wait.js'

/** Install only the ports the workspace uses above the canvas. The real
 * painting test also installs its own stage and bitmap implementations. */
export function installWorkspacePorts() {
  const restoreAct = installReactActEnvironment()
  const scroll = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView')
  const key = 'type-pal:editor:canonical-script-drawer-height'
  const prior = localStorage.getItem(key)
  onTestFinished(() => {
    if (prior === null) localStorage.removeItem(key)
    else localStorage.setItem(key, prior)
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
      disconnect() {}
    },
  )
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    configurable: true,
    value: vi.fn(),
  })
}
