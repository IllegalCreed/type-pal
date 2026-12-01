import type {
  AuthorItemData,
  AuthorSceneDef,
  AuthorScriptLibrary,
  CurrentManifest,
  PoisonDef,
  ShopDef,
} from '@type-pal/content'
import type { AssetBase, FileSource } from '@type-pal/reforge'
import { fsaSource, loadAllAuthorScenes, loadCurrentProjectFrom } from '@type-pal/reforge'
import { loadFixtureProjectMaps } from '../../__tests__/project-map-fixtures.js'
import { memoryAuthorDirectory } from '../../core/__tests__/author-save-fixture.js'
import { type EditorState, EditSession } from '../../core/edit-session.js'
import { EditorHistoryCoordinator } from '../../core/editor-history-coordinator.js'
import { assertProjectSaveValid } from '../../core/project-diagnostics.js'
import { toEditorState } from '../../core/project-io.js'
import { type ScriptEditorState, ScriptEditSession } from '../../core/script-editor.js'
import {
  mergeEditorProjectionWithCurrentAuthorState,
  projectEditorItemShells,
} from '../../core/script-editor-projection.js'
import { buildBlankProject } from '../../core/seed.js'

export interface ItemAuthoringProject {
  assetBase: AssetBase
  source: FileSource
  session: EditSession
  scriptSession: ScriptEditSession
  /** paired=false 时为 undefined（用于缺协调器拒绝路径）。 */
  history: EditorHistoryCoordinator | undefined
}

interface ItemAuthoringSeeds {
  startScene?: AuthorSceneDef
  /** 作者形态物品数组（loader 校验；runScript 写共享脚本 id 字符串，私有脚本写 itemPrivateScript）。 */
  items?: readonly AuthorItemData[]
  /** 毒种数组；提供时同步登记 manifest.content.poisons。 */
  poisons?: readonly PoisonDef[]
  shops?: readonly ShopDef[]
  /** 共享脚本库（id → { name, self, body }）。 */
  sharedScripts?: AuthorScriptLibrary
}

/**
 * 合法物品项目装载：种子文件必须先过真实 loader 与保存门，失败即测试数据错误。
 * 会话装配与生产 main.tsx 相同：主会话 items 用壳投影（私有脚本呈现为 runtime ref），
 * 脚本会话持 canonical 作者真值，协调器连接两侧。
 */
export async function loadItemAuthoringProject(
  name: string,
  seeds: ItemAuthoringSeeds = {},
  options: { paired?: boolean } = {},
): Promise<ItemAuthoringProject> {
  const files = await buildBlankProject(name)
  if (seeds.items) files['content/items.json'] = seeds.items
  if (seeds.startScene) files['content/scenes/start.json'] = seeds.startScene
  if (seeds.sharedScripts) files['content/shared-scripts.json'] = seeds.sharedScripts
  const manifest = files['manifest.json'] as CurrentManifest
  if (seeds.poisons) {
    files['content/poisons.json'] = seeds.poisons
    manifest.content.poisons = 'content/poisons.json'
  }
  if (seeds.shops) {
    files['content/shops.json'] = seeds.shops
    manifest.content.shops = 'content/shops.json'
  }
  const disk = memoryAuthorDirectory(files)
  const source = fsaSource(disk.dir)
  const project = await loadCurrentProjectFrom(source)
  const scenes = await loadAllAuthorScenes(project)
  const maps = await loadFixtureProjectMaps(project)
  const state: EditorState = {
    ...toEditorState(project, scenes, maps, {}, []),
    items: projectEditorItemShells(project),
  }
  const session = new EditSession(state)
  const canonical: ScriptEditorState = {
    scenes,
    items: project.authorContent.items,
    sharedScripts: project.authorContent.sharedScripts,
  }
  const scriptSession = new ScriptEditSession(canonical)
  // 保存门认作者形态；校验后再绑定可写的历史协调器。
  validatedItemAuthorSnapshot({ session, scriptSession })
  return {
    assetBase: project.assetBase,
    source,
    session,
    scriptSession,
    history:
      options.paired === false ? undefined : new EditorHistoryCoordinator(session, scriptSession),
  }
}

/** 生产保存门：壳/canonical 合并后的作者真值必须过 assertProjectSaveValid。 */
export function validatedItemAuthorSnapshot(
  project: Pick<ItemAuthoringProject, 'session' | 'scriptSession'>,
): EditorState {
  const state = mergeEditorProjectionWithCurrentAuthorState(
    project.scriptSession.getStateSnapshot(),
    project.session.getState(),
  )
  assertProjectSaveValid(state)
  return state
}
