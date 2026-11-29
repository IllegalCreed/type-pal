// @vitest-environment jsdom
import type { AmbienceDef } from '@type-pal/content'
import { act, type ComponentProps } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { AddAmbienceCommand, UpdateAmbienceCommand } from '../core/commands.js'
import { EditSession } from '../core/edit-session.js'
import { createEditorAssetReader } from '../core/editor-asset-reader.js'
import { collectCurrentProjectReferenceIndex } from '../core/project-reference-adapters.js'
import { loadLegalUiProject } from './__tests__/authoring-project-fixture.js'
import { stubNodeTestHost } from './__tests__/glm-leaf-workflows/node-bridge.js'
import { AmbienceTab } from './AmbienceTab.js'

const previewProbe = vi.hoisted(() => ({ calls: [] as Array<Record<string, unknown>> }))

vi.mock('./AmbienceScenePreview.js', () => ({
  AmbienceScenePreview: (props: Record<string, unknown>) => {
    previewProbe.calls.push(props)
    return <div data-testid="ambience-preview" />
  },
}))

let root: Root
let host: HTMLDivElement

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  await stubNodeTestHost()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  previewProbe.calls.length = 0
})

afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

async function sessionWithAmbiences(): Promise<{
  session: EditSession
  ambiences: AmbienceDef[]
  legal: Awaited<ReturnType<typeof loadLegalUiProject>>
}> {
  const legal = await loadLegalUiProject('ambience-preview')
  const { state } = legal
  const session = new EditSession(state)
  session.dispatch(new AddAmbienceCommand('day', '白天'))
  session.dispatch(new AddAmbienceCommand('dusk', '黄昏'))
  session.dispatch(new UpdateAmbienceCommand('dusk', { tint: [255, 150, 80] }))
  return { session, ambiences: session.getState().ambiences ?? [], legal }
}

type TabProps = ComponentProps<typeof AmbienceTab>

function referenceDefaults(): Pick<
  TabProps,
  'referenceIndex' | 'referenceStatus' | 'getCurrentReferenceIndex'
> {
  return {
    referenceIndex: undefined,
    referenceStatus: 'checking',
    getCurrentReferenceIndex: collectCurrentProjectReferenceIndex,
  }
}

function swatch(host: HTMLElement): HTMLElement | null {
  return host.querySelector('[aria-label^="当前乘色"]')
}

describe('AmbienceTab tint draft and scene-preview handoff', () => {
  test('当前乘色随草稿即时回显，Escape 恢复 canonical，提交后保持', async () => {
    const { session, ambiences } = await sessionWithAmbiences()
    await act(async () =>
      root.render(<AmbienceTab {...referenceDefaults()} ambiences={ambiences} session={session} />),
    )
    expect(swatch(host)?.getAttribute('aria-label')).toBe('当前乘色 #ffffff')
    const hex = host.querySelector<HTMLInputElement>('input[aria-label="氛围颜色 HEX"]')!
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    await act(async () => {
      hex.focus()
      setter.call(hex, '#203040')
      hex.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(swatch(host)?.getAttribute('aria-label')).toBe('当前乘色 #203040')
    await act(async () => {
      hex.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    expect(swatch(host)?.getAttribute('aria-label')).toBe('当前乘色 #ffffff')
    await act(async () => {
      hex.focus()
      setter.call(hex, '#203040')
      hex.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await act(async () => hex.blur())
    expect(swatch(host)?.getAttribute('aria-label')).toBe('当前乘色 #203040')
  })

  test('切换目录行后色板切到该氛围的 canonical 乘色', async () => {
    const { session, ambiences } = await sessionWithAmbiences()
    await act(async () =>
      root.render(<AmbienceTab {...referenceDefaults()} ambiences={ambiences} session={session} />),
    )
    const row = [...host.querySelectorAll<HTMLButtonElement>('.ds-catalog-row')].find((candidate) =>
      candidate.textContent?.includes('黄昏'),
    )!
    await act(async () => row.click())
    expect(swatch(host)?.getAttribute('aria-label')).toBe('当前乘色 #ff9650')
  })

  test('场景预览收到当前项目、已解析的资源入口和实时乘色', async () => {
    const { session, ambiences, legal } = await sessionWithAmbiences()
    const state = session.getState()
    const preview: ComponentProps<typeof AmbienceTab>['preview'] = {
      manifest: legal.state.manifest,
      scenes: state.scenes ?? [],
      actors: [],
      sprites: state.sprites ?? [],
      assetBase: legal.assetBase,
      assetCatalog: state.assetCatalog,
      assetReader: createEditorAssetReader(legal.source, legal.state),
      mapIndex: state.mapIndex,
      sceneIndex: undefined,
      tilesets: state.tilesets ?? [],
      projectKey: `${state.manifest.id}:ws-1`,
    }
    await act(async () =>
      root.render(
        <AmbienceTab
          {...referenceDefaults()}
          ambiences={ambiences}
          session={session}
          preview={preview}
        />,
      ),
    )
    expect(host.querySelector('[data-testid="ambience-preview"]')).not.toBeNull()
    const first = previewProbe.calls.at(-1)!
    expect(first.projectKey).toBe('ambience-preview:ws-1')
    expect(first.manifest).toBe(legal.state.manifest)
    expect(first.assetBase).toBe(legal.assetBase)
    expect(first.tint).toEqual([255, 255, 255])
    const hex = host.querySelector<HTMLInputElement>('input[aria-label="氛围颜色 HEX"]')!
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    await act(async () => {
      hex.focus()
      setter.call(hex, '#203040')
      hex.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(previewProbe.calls.at(-1)!.tint).toEqual([32, 48, 64])
  })
})
