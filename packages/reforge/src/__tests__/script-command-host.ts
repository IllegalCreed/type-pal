import {
  buildEntityLifecycleReferenceIndex,
  emptyWorldScriptState,
  type RuntimeCommand,
  type RuntimeSceneDef,
  validateRuntimeScenes,
} from '@type-pal/content'
import type { RuntimeLeafCommand } from '../runtime-script-compiler.js'
import { type ProjectScriptHostOptions, ScriptProjectRuntime } from '../runtime-script-project.js'
import { digest, hostOptions, worldFixture } from './script-world-fixture.js'

export function createScriptCommandHost(
  hooks: Partial<Pick<ProjectScriptHostOptions, 'executeEffect' | 'beforeEntityStateChange'>> = {},
) {
  const scene: RuntimeSceneDef = {
    id: 'village',
    mapId: 'village-map',
    entry: { pos: { col: 5, row: 5, height: 0 }, facing: 'down' },
    entities: ['gate', 'keeper'].map((id) => ({
      id,
      zone: true,
      pos: { col: 0, row: 0, height: 0 },
    })),
  }
  const otherScene: RuntimeSceneDef = { ...structuredClone(scene), id: 'forest' }
  const definitions = [scene, otherScene]
  validateRuntimeScenes(definitions)
  const script = emptyWorldScriptState()
  const notifications: { command: RuntimeLeafCommand['kind']; state: typeof script }[] = []
  let activeScene = scene
  let session = 1
  const runtime = new ScriptProjectRuntime(
    { sharedScripts: {} },
    { ...worldFixture(), script },
    digest,
    hostOptions(scene, {
      ...hooks,
      lifecycleReferences: buildEntityLifecycleReferenceIndex(definitions),
      scene: (id) => {
        if (id === scene.id) return scene
        if (id === otherScene.id) return otherScene
        throw new Error(`Unexpected fixture scene ${id}`)
      },
      currentSceneId: () => activeScene.id,
      currentSceneSessionId: () => session,
      entityPosRelativeToParty: (_target, dcol, drow) => ({
        col: scene.entry.pos.col + dcol,
        row: scene.entry.pos.row + drow,
        height: scene.entry.pos.height,
      }),
      worldChanged: (command) => {
        // A later mutation must not rewrite an earlier notification.
        notifications.push({ command: command.kind, state: structuredClone(script) })
      },
    }),
  )
  return {
    script,
    notifications,
    gate: { scene: scene.id, entity: 'gate' },
    keeper: { scene: scene.id, entity: 'keeper' },
    changeScene: () => {
      activeScene = otherScene
    },
    renewSession: () => {
      session++
    },
    run: (commands: readonly RuntimeCommand[], signal = new AbortController().signal) =>
      runtime.runCommands(commands, { signal }),
  }
}
