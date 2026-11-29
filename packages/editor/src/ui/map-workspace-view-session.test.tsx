// @vitest-environment jsdom

import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, test } from 'vitest'
import { installReactActEnvironment } from '../__tests__/react-io-wait.js'
import mapModeSource from './MapMode.tsx?raw'
import { type MapTool, useMapWorkspaceViewSession } from './map-workspace-view-session.js'

let current: ReturnType<typeof useMapWorkspaceViewSession> | undefined
let root: ReturnType<typeof createRoot> | undefined
let restoreAct: (() => void) | undefined

function Harness() {
  current = useMapWorkspaceViewSession('tiles-a')
  return null
}

async function mount() {
  restoreAct = installReactActEnvironment()
  root = createRoot(document.createElement('div'))
  await act(async () => root!.render(<Harness />))
}

afterEach(async () => {
  try {
    await act(async () => root?.unmount())
  } finally {
    root = undefined
    current = undefined
    restoreAct?.()
    restoreAct = undefined
  }
})

describe('map workspace view session ownership', () => {
  test('MapMode has one view owner and no duplicate view preference state declarations', () => {
    expect(mapModeSource.match(/useMapWorkspaceViewSession\(/g)).toHaveLength(1)
    expect(mapModeSource).toContain(
      "useMapWorkspaceViewSession(liveMap?.tilesetRefs[0] ?? tilesets[0]?.id ?? '')",
    )
    for (const state of [
      'showGrid',
      'showCollision',
      'tool',
      'inspectorTab',
      'selectedTile',
      'selectedTilesetId',
      'paintHeight',
      'viewHeight',
      'brushSize',
      'focusEnabled',
      'activeLayerId',
    ])
      expect(mapModeSource).not.toMatch(new RegExp(`const \\[${state},\\s*set`))
  })

  test('session reset releases project-bound tool and stamp state but preserves view preferences', async () => {
    await mount()
    act(() => {
      current!.setTool('stamp')
      current!.setInspectorTab('draw')
      current!.setDrawPanelVisited(true)
      current!.setActiveStampId('stamp-a')
      current!.setStampHoverAnchor({ row: 2, col: 3 })
      current!.setRecentStampIds(['stamp-a'])
      current!.setStampDialogOpen(true)
      current!.setShowGrid(false)
      current!.setViewHeight(4)
    })
    expect(current!.stampDialogOpen).toBe(true)
    act(() => current!.resetSession())
    expect(current).toMatchObject({
      tool: 'pan',
      inspectorTab: 'properties',
      drawPanelVisited: false,
      activeStampId: undefined,
      stampHoverAnchor: undefined,
      recentStampIds: [],
      stampDialogOpen: false,
      showGrid: false,
      viewHeight: 4,
    })
  })

  test('invalid stamp cleanup exits only the stamp tool', async () => {
    await mount()
    for (const tool of ['stamp', 'brush'] satisfies MapTool[]) {
      act(() => {
        current!.setTool(tool)
        current!.setActiveStampId('missing')
        current!.setStampHoverAnchor({ row: 1, col: 1 })
        current!.clearInvalidStamp()
      })
      expect(current!.activeStampId).toBeUndefined()
      expect(current!.stampHoverAnchor).toBeUndefined()
      expect(current!.tool).toBe(tool === 'stamp' ? 'select' : tool)
    }
  })

  test('eyedropper sampling updates tile source, both heights and the brush tool atomically', async () => {
    await mount()
    act(() => current!.sampleTile({ tileId: 7, tilesetId: 'tiles-b', height: 3 }))
    expect(current).toMatchObject({
      selectedTile: 7,
      selectedTilesetId: 'tiles-b',
      paintHeight: 3,
      viewHeight: 3,
      tool: 'brush',
    })
  })
})
