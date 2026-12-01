import { act, type ComponentProps, useSyncExternalStore } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, vi } from 'vitest'
import { installBrowserHardwarePorts } from '../../__tests__/bitmap-test-port.js'
import { collectCurrentProjectReferenceIndex } from '../../core/project-reference-adapters.js'
import { ActorMode } from '../ActorMode.js'
import type { AuthoringSessionFixture } from './authoring-session-fixture.js'

type ActorModeProps = ComponentProps<typeof ActorMode>
type ActorWorkbenchView = Pick<
  ActorModeProps,
  | 'focusActorId'
  | 'focusSection'
  | 'onActorFocus'
  | 'onOpenActorReference'
  | 'onOpenBattleSprite'
  | 'onOpenSprite'
  | 'onOpenSound'
> & {
  referenceSnapshot?: Pick<ActorModeProps, 'referenceIndex' | 'referenceStatus'>
  getCurrentReferenceIndex?: ActorModeProps['getCurrentReferenceIndex']
}

function ActorWorkbench({
  bundle,
  referenceSnapshot,
  getCurrentReferenceIndex = collectCurrentProjectReferenceIndex,
  ...navigation
}: ActorWorkbenchView & { bundle: AuthoringSessionFixture }) {
  const { session, reader, assetBase } = bundle
  useSyncExternalStore(
    (listener) => session.subscribe(listener),
    () => session.getVersion(),
  )
  const state = session.getState()
  return (
    <ActorMode
      {...navigation}
      actors={state.actors}
      sprites={state.sprites}
      battleSprites={state.battleSprites}
      items={Object.fromEntries(state.items.map((item) => [item.id, item]))}
      skills={Object.fromEntries(state.skills.map((skill) => [skill.id, skill]))}
      locale={state.locale}
      assetBase={assetBase}
      session={session}
      assetCatalog={state.assetCatalog}
      assetReader={reader}
      levelUp={state.levelUp}
      referenceStatus={referenceSnapshot?.referenceStatus ?? 'current'}
      referenceIndex={
        referenceSnapshot
          ? referenceSnapshot.referenceIndex
          : collectCurrentProjectReferenceIndex(state)
      }
      getCurrentReferenceIndex={getCurrentReferenceIndex}
    />
  )
}

const mounted: Array<{ root: Root; host: HTMLElement }> = []

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  installBrowserHardwarePorts()
})

afterEach(async () => {
  const hosts = mounted.splice(0).reverse()
  try {
    await act(async () => {
      for (const { root } of hosts) root.unmount()
    })
  } finally {
    for (const { host } of hosts) host.remove()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  }
})

export async function mountActorWorkbench(
  bundle: AuthoringSessionFixture,
  initialView: ActorWorkbenchView = {},
) {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  mounted.push({ host, root })
  const render = (view: ActorWorkbenchView = {}) =>
    act(async () => root.render(<ActorWorkbench bundle={bundle} {...view} />))
  await render(initialView)
  return { host, render }
}
