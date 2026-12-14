import assert from 'node:assert/strict'
import {
  testingCatalogPath as catalogPath,
  reportWithoutTestingMetadata,
  restorePublishedSourceBindings,
} from './testing-published-source-bindings.mjs'

// Retain the map workspace publication while relocating its editor caller and test excerpts.

export const testingEditorMapWorkspaceBase = '95cb39abefbc8a5caef6d9d0ba986f37b75157b5'
const editorMapWorkspaceEvidence = 'domains/editor/map/map-workspace-sessions/evidence.json'
const editorMapWorkspaceReport = 'docs/testing/domains/editor/map/map-workspace-sessions/report.md'
const editorMapWorkspaceStage = {
  ranges: new Map([
    ['packages/editor/src/ui/map-pointer-gesture-session.test.tsx', { '31-48': '33-50' }],
    ['packages/editor/src/ui/map-transform-session.test.ts', { '37-54': '61-78' }],
    ['packages/editor/src/ui/map-workspace-view-session.test.tsx', { '30-47': '36-53' }],
  ]),
  base: testingEditorMapWorkspaceBase,
  receipt: 'docs/tasks/evidence/QUALITY-EDITOR-CATALOG-RECIPES-1-map-sources.md',
  action: 'editor-map-workspace-oracle-rebinding',
  date: '2026-11-29',
}
const editorMapWorkspaceReports = new Map([[editorMapWorkspaceReport, editorMapWorkspaceEvidence]])

export const isTestingEditorMapWorkspaceSource = (path) => editorMapWorkspaceStage.ranges.has(path)

function restoreEditorMapReferences(path, bytes, inputs, stage) {
  if (
    path !== catalogPath &&
    path !== editorMapWorkspaceReport &&
    path !== `docs/testing/${editorMapWorkspaceEvidence}`
  )
    return bytes
  if (path === editorMapWorkspaceReport) {
    let expected = reportWithoutTestingMetadata(inputs.readBase(path))
    for (const [source, ranges] of stage.ranges) {
      for (const [before, after] of Object.entries(ranges)) {
        expected = expected.replace(`\`${source}:${before}\``, `\`${source}:${after}\``)
      }
    }
    assert.equal(
      reportWithoutTestingMetadata(bytes),
      expected,
      'editor map oracle binding changed report prose',
    )
  }
  return restorePublishedSourceBindings(
    path,
    bytes,
    inputs,
    stage,
    new Map([
      [
        editorMapWorkspaceEvidence,
        { id: 'editor-map-workspace-sessions', paths: [...stage.ranges.keys()] },
      ],
    ]),
    editorMapWorkspaceReports,
  )
}

export function restoreTestingEditorMapWorkspaceBindings(path, bytes, inputs) {
  return restoreEditorMapReferences(path, bytes, inputs, editorMapWorkspaceStage)
}

const editorPointerSession = 'packages/editor/src/ui/map-pointer-gesture-session.ts'
const editorPointerTest = 'packages/editor/src/ui/map-pointer-gesture-session.test.tsx'
export const testingEditorMapPointerBase = 'c08133c30f8e3aa5d991ddd1af9ec445f2381885'
const editorMapPointerStage = {
  ranges: new Map([
    ['packages/editor/src/ui/MapMode.tsx', { '403-420': '403-420' }],
    [editorPointerSession, { '36-59': '41-61' }],
    [editorPointerTest, { '33-50': '33-50' }],
  ]),
  normalizeExcerpt(excerpt, ref) {
    if (ref.path === editorPointerSession) {
      return excerpt
        .replace(
          '  #gesture: CanvasGesture | null = null',
          [
            '  #pan: MapPanGesture | null = null',
            '  #painting = false',
            '  #rectAnchor: LatticePos | null = null',
            '  #selectionDrag: MapSelectionDrag | null = null',
          ].join('\n'),
        )
        .replace(
          [
            '  beginPainting(pointerId: number, anchor: LatticePos | null = null): void {',
            "    this.#gesture = { kind: 'paint', pointerId, anchor }",
          ].join('\n'),
          [
            '  beginPainting(rectAnchor: LatticePos | null = null): void {',
            '    this.#painting = true',
          ].join('\n'),
        )
    }
    if (ref.path === editorPointerTest) {
      return excerpt
        .replace('onPointerCancel={onCancel}', 'onPointerCancel={cancelPointerInteraction}')
        .replace(
          'onLostPointerCapture={onCancel}',
          'if (pointerGesture.isActive()) cancelPointerInteraction()',
        )
        .replace('session.beginPainting(4, {', 'session.beginPainting({')
    }
    return excerpt
  },
  base: testingEditorMapPointerBase,
  receipt: 'docs/tasks/evidence/EDITOR-MAP-POINTER-OWNERSHIP-1-source-binding.md',
  action: 'editor-map-pointer-owner-source-rebinding',
  date: '2026-11-29',
}

export const isTestingEditorMapPointerSource = (path) => editorMapPointerStage.ranges.has(path)

export function restoreTestingEditorMapPointerBindings(path, bytes, inputs) {
  return restoreEditorMapReferences(path, bytes, inputs, editorMapPointerStage)
}

export const testingEditorMapPickingBase = 'd9a4bd9001c370b4ffd7e24f4b8af26fd092113d'
const editorMapPickingStage = {
  ranges: new Map([['packages/editor/src/ui/MapMode.tsx', { '403-420': '387-404' }]]),
  base: testingEditorMapPickingBase,
  receipt: 'docs/tasks/evidence/QUALITY-EDITOR-MAP-WORKSPACES-1-source-binding.md',
  action: 'editor-map-workspace-picking-source-rebinding',
  date: '2026-11-30',
}

export const isTestingEditorMapPickingSource = (path) => editorMapPickingStage.ranges.has(path)

export function restoreTestingEditorMapPickingBindings(path, bytes, inputs) {
  return restoreEditorMapReferences(path, bytes, inputs, editorMapPickingStage)
}
