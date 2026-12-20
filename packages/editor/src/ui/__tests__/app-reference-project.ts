import { validateAuthorItems, validateCurrentManifestStartup } from '@type-pal/content'
import type { ScriptEditorState } from '../../core/script-editor.js'
import { mountAppProject } from './app-project-host.js'

export function referenceProject(): ScriptEditorState {
  return {
    scenes: [
      {
        id: 's047',
        mapId: 'start',
        entry: { pos: { col: 12, row: 0, height: 0 }, facing: 'down' },
        entities: [
          {
            id: 'e760',
            sprite: 'hero',
            facing: 'down',
            pos: { col: 1, row: 1, height: 0 },
            behaviors: {
              trigger: {
                default: {
                  label: '默认触发行为',
                  order: 0,
                  flow: {
                    kind: 'stages',
                    initial: 'initial',
                    stages: [
                      {
                        id: 'initial',
                        body: [
                          { kind: 'wait', ms: 40 },
                          { kind: 'giveItem', itemId: '289', count: 1 },
                        ],
                      },
                    ],
                  },
                },
              },
            },
          },
        ],
      },
    ],
    items: [
      {
        id: '289',
        name: '石钥匙',
        desc: [],
        buyPrice: 0,
        sellPrice: 0,
        sellable: false,
        use: {
          target: 'scene',
          consuming: false,
          effects: [
            {
              kind: 'itemPrivateScript',
              script: {
                id: 'use',
                label: '石钥匙使用',
                body: [
                  { kind: 'wait', ms: 80 },
                  { kind: 'loseItem', itemId: '289', count: 1 },
                ],
              },
            },
          ],
        },
      },
    ],
    sharedScripts: {},
  }
}

/** Load both editor projections from the same files. Apply stale mutations only after opening. */
export function mountReferenceProject(
  route: string,
  author = referenceProject(),
  prepare?: (files: Record<string, unknown>) => void | Promise<void>,
) {
  return mountAppProject(route, async (files) => {
    const { manifest } = validateCurrentManifestStartup(files['manifest.json'])
    manifest.id = 'test'
    manifest.defaultEntryId = 'direct'
    manifest.entryPoints = [
      {
        id: 'main',
        label: '主要入口',
        scene: 's047',
        startWorld: { party: ['hero'], money: 0, inventory: [] },
      },
      {
        id: 'direct',
        label: '直接入口',
        scene: 's047',
        startWorld: { party: ['hero'], money: 7, inventory: [] },
      },
    ]
    manifest.content.poisons = 'content/poisons.json'
    files['content/poisons.json'] = [{ id: 9, name: '九号毒', curability: 'common', color: 0 }]
    files['content/items.json'] = [
      ...author.items,
      ...validateAuthorItems(files['content/items.json']),
    ]
    files['content/shared-scripts.json'] = author.sharedScripts
    files['content/scenes/index.json'] = {
      version: 1,
      scenes: author.scenes.map((scene) => ({
        id: scene.id,
        name: scene.id === 's047' ? '测试场景' : '第二场景',
        path: `content/scenes/${scene.id}.json`,
      })),
    }
    delete files['content/scenes/start.json']
    for (const scene of author.scenes) files[`content/scenes/${scene.id}.json`] = scene
    await prepare?.(files)
  })
}

export function buttonContaining(text: string, root: ParentNode): HTMLButtonElement {
  const match = [...root.querySelectorAll<HTMLButtonElement>('button')].find((candidate) =>
    candidate.textContent?.includes(text),
  )
  if (!match) throw new Error(`button not found: ${text}`)
  return match
}
