import { type AssetRecordV1, type BattleFieldDef, validateAssetCatalog } from '@type-pal/content'
import {
  type AssetBase,
  fsaSource,
  loadAllAuthorScenes,
  loadCurrentProjectFrom,
} from '@type-pal/reforge'
import { act, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { vi } from 'vitest'
import { memoryAuthorDirectory } from '../core/__tests__/author-save-fixture.js'
import { AddBattleFieldCommand } from '../core/battle-field-commands.js'
import { sha256Hex } from '../core/binary-signature.js'
import { UpdateSceneCommand } from '../core/commands.js'
import { EditSession } from '../core/edit-session.js'
import { createEditorAssetReader } from '../core/editor-asset-reader.js'
import type { EditorDerivedStatus } from '../core/editor-derived-contract.js'
import { assertProjectSaveValid } from '../core/project-diagnostics.js'
import { toEditorState } from '../core/project-io.js'
import type { ProjectReferenceEdge } from '../core/project-reference.js'
import {
  type CurrentProjectReferenceIndexProvider,
  collectCurrentProjectReferenceIndex,
} from '../core/project-reference-adapters.js'
import { buildBlankProject } from '../core/seed.js'
import { BattleFieldTab } from '../ui/BattleFieldTab.js'
import { installBrowserHardwarePorts } from './canvas-test-ports.js'
import { pngRgba, solidRgba } from './png-fixtures.js'
import { unmountHost } from './react-host-cleanup.js'
import { installReactActEnvironment } from './react-io-wait.js'

export function battleField(id: number, name = `战场 ${id}`): BattleFieldDef {
  return {
    id,
    name,
    screenWave: 0,
    magicEffect: { wind: 0, thunder: 0, water: 0, fire: 0, earth: 0 },
  }
}

export const TEST_BACKGROUND = {
  id: 'battle-background.clouds',
  name: '云海背景',
  path: 'assets/authored/clouds.png',
}

export async function battleBackgroundFixture(index = 41) {
  const bytes = pngRgba(320, 200, solidRgba(320, 200, [index, index, index, 255])).buffer
  const record: AssetRecordV1 = {
    kind: 'battle-background',
    path: TEST_BACKGROUND.path,
    bytes: bytes.byteLength,
    mediaType: 'image/png',
    sha256: await sha256Hex(bytes),
    label: TEST_BACKGROUND.name,
    origin: { kind: 'authored' },
  }
  return { bytes, record }
}

interface OpenWorkspaceOptions {
  fields: readonly BattleFieldDef[]
  sceneBattleField?: number
  withBackground?: boolean
}

interface WorkspaceProps {
  focusObjectId?: string
  onOpenReference?: (reference: ProjectReferenceEdge) => void
  onObjectFocus?: (id: string | undefined) => void
  referenceStatus?: EditorDerivedStatus
  omitReferenceIndex?: boolean
  getCurrentReferenceIndex?: CurrentProjectReferenceIndexProvider
}

interface BattleFieldWorkspace {
  session: EditSession
  assetBase: AssetBase
  reader: ReturnType<typeof createEditorAssetReader>
}

function ConnectedBattleField(props: BattleFieldWorkspace & WorkspaceProps) {
  const { session } = props
  useSyncExternalStore(
    (notify) => session.subscribe(notify),
    () => session.getVersion(),
  )
  const state = session.getState()
  return (
    <BattleFieldTab
      session={session}
      battleFields={state.battleFields ?? []}
      assetBase={props.assetBase}
      assetCatalog={state.assetCatalog}
      assetReader={props.reader}
      referenceIndex={
        props.omitReferenceIndex ? undefined : collectCurrentProjectReferenceIndex(state)
      }
      referenceStatus={props.referenceStatus ?? 'current'}
      getCurrentReferenceIndex={
        props.getCurrentReferenceIndex ?? collectCurrentProjectReferenceIndex
      }
      focusObjectId={props.focusObjectId}
      onObjectFocus={props.onObjectFocus}
      onOpenBattleFieldReference={props.onOpenReference}
    />
  )
}

async function openWorkspace(options: OpenWorkspaceOptions) {
  const files = await buildBlankProject('battle-field-workspace')
  if (options.withBackground) {
    const { bytes, record } = await battleBackgroundFixture()
    const catalog = validateAssetCatalog(files['assets/index.json'])
    files['assets/index.json'] = {
      ...catalog,
      assets: { ...catalog.assets, [TEST_BACKGROUND.id]: record },
    }
    files[record.path] = bytes
  }
  const disk = memoryAuthorDirectory(files)
  const source = fsaSource(disk.dir)
  const project = await loadCurrentProjectFrom(source)
  const scenes = await loadAllAuthorScenes(project)
  let state = toEditorState(project, scenes, {}, {}, [])
  for (const field of options.fields) state = new AddBattleFieldCommand(field).apply(state)
  if (options.sceneBattleField !== undefined) {
    state = new UpdateSceneCommand('start', { battleFieldId: options.sceneBattleField }).apply(
      state,
    )
  }
  assertProjectSaveValid(state)
  const session = new EditSession(state)
  return {
    disk,
    workspace: {
      session,
      assetBase: project.assetBase,
      reader: createEditorAssetReader(source, () => session.getState()),
    },
  }
}

export function createBattleFieldTestHost() {
  installBrowserHardwarePorts()
  const restoreAct = installReactActEnvironment()
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  return {
    host,
    async mount(options: OpenWorkspaceOptions, props: WorkspaceProps = {}) {
      const { disk, workspace } = await openWorkspace(options)
      const render = async (props: WorkspaceProps): Promise<void> => {
        await act(async () => root.render(<ConnectedBattleField {...workspace} {...props} />))
      }
      await render(props)
      return {
        session: workspace.session,
        render,
        removeBackgroundFromDisk: () => disk.files.delete(TEST_BACKGROUND.path),
      }
    },
    async dispose(): Promise<void> {
      try {
        await unmountHost({ root, host })
      } finally {
        restoreAct()
        vi.restoreAllMocks()
        vi.unstubAllGlobals()
      }
    },
  }
}
