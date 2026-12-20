import type { EditorAssetReader } from '../../core/editor-asset-reader.js'
import type { CanonicalScriptEditorContext } from '../ScriptEditor.js'

const assetReader: EditorAssetReader = {
  projectId: 'test',
  record: () => {
    throw new Error('summary must not read assets')
  },
  readBytes: async () => {
    throw new Error('summary must not read assets')
  },
  readRoleBytes: async () => {
    throw new Error('summary must not read assets')
  },
}

/** Summary rendering must not start media I/O, even when the reference exists. */
export function summaryContext(): CanonicalScriptEditorContext {
  return {
    state: { scenes: [], items: [], sharedScripts: {} },
    shellScenes: [],
    locale: {},
    assetCatalog: { version: 1, assets: {} },
    assetReader,
    audioResolver: assetReader,
    references: { choices: () => [], has: () => false, label: (_kind, id) => id },
    battleSprites: [],
  }
}
