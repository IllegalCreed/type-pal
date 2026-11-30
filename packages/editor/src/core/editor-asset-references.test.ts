import {
  type AssetKind,
  type AssetRecordV1,
  type AuthorCommand,
  type AuthorSceneDef,
  type AuthorStagesFlow,
  type ItemData,
  runtimeItemPrivateScriptRef,
} from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import { memoryAuthorDirectory } from './__tests__/author-save-fixture.js'
import {
  collectEditorAssetReferences,
  tryCollectEditorAssetReferenceSnapshot,
} from './editor-asset-references.js'
import { openLocalProject } from './open-local.js'
import { collectProjectIssues } from './project-diagnostics.js'
import { toEditorState } from './project-io.js'
import type { ScriptEditorState } from './script-editor.js'
import { buildBlankProject } from './seed.js'

async function fixture() {
  const disk = memoryAuthorDirectory(await buildBlankProject('asset-references'))
  const opened = await openLocalProject(disk.dir)
  return {
    shell: toEditorState(opened.project, opened.scenes, {}, {}, opened.stamps),
    scene: opened.scenes[0]!,
  }
}

function asset(id: string, kind: AssetKind): AssetRecordV1 {
  // The reference walker consumes catalog metadata. It doesn't fetch or decode the pointed-to asset.
  return {
    kind,
    path: `assets/authored/${id}`,
    mediaType: 'application/octet-stream',
    bytes: 1,
    sha256: 'a'.repeat(64),
    origin: { kind: 'authored' },
  }
}

function staged(body: AuthorCommand[]): AuthorStagesFlow {
  return { kind: 'stages', initial: 'start', stages: [{ id: 'start', body }] }
}

describe('editor asset reference source', () => {
  test('each named shared script is a distinct reference to the same sound', async () => {
    const { shell, scene } = await fixture()
    const sound = 'sound.shared-script'
    shell.assetCatalog.assets[sound] = asset(sound, 'sound')
    const author: ScriptEditorState = {
      scenes: [scene],
      items: [],
      sharedScripts: {
        morning: { name: '清晨', self: 'none', body: [{ kind: 'playSound', asset: sound }] },
        evening: { name: '傍晚', self: 'none', body: [{ kind: 'playSound', asset: sound }] },
      },
    }
    const references = collectEditorAssetReferences(shell, author).filter(
      (reference) => reference.asset === sound,
    )
    expect(references).toEqual([
      {
        asset: sound,
        expectedKind: 'sound',
        where: 'sharedScripts["morning"].body[0].asset',
        site: 'sharedScript:morning',
        origin: { kind: 'shared-script', id: 'morning' },
      },
      {
        asset: sound,
        expectedKind: 'sound',
        where: 'sharedScripts["evening"].body[0].asset',
        site: 'sharedScript:evening',
        origin: { kind: 'shared-script', id: 'evening' },
      },
    ])
    expect(
      collectProjectIssues(shell, author).filter((issue) => issue.code === 'unused-asset'),
    ).toEqual([])
  })

  test('diagnostics and asset references see live scene, entity, item and shared scripts', async () => {
    const { shell, scene } = await fixture()
    const video = 'video.hook-live'
    const entitySound = 'sound.entity-live'
    const animation = 'frame-animation.item-live'
    const sharedSound = 'sound.shared-live'
    const records = [
      [video, 'video'],
      [entitySound, 'sound'],
      [animation, 'frame-animation'],
      [sharedSound, 'sound'],
    ] as const
    for (const [id, kind] of records) shell.assetCatalog.assets[id] = asset(id, kind)

    const actor = {
      id: 'guide',
      sprite: 'hero',
      pos: { col: 1, row: 1, height: 0 },
    }
    shell.scenes = [{ ...shell.scenes[0]!, entities: [actor] }]
    const item: ItemData = {
      id: 'story-item',
      name: '当前物品',
      desc: [],
      buyPrice: 0,
      sellPrice: 0,
      sellable: false,
    }
    shell.items = [
      {
        ...item,
        use: {
          target: 'scene',
          consuming: false,
          effects: [{ kind: 'runScript', script: runtimeItemPrivateScriptRef(item.id) }],
        },
      },
    ]
    const scriptedScene: AuthorSceneDef = {
      ...scene,
      entities: [
        {
          ...actor,
          behaviors: {
            trigger: {
              talk: {
                label: '交谈',
                order: 0,
                flow: staged([{ kind: 'playSound', asset: entitySound }]),
              },
            },
          },
        },
      ],
      hooks: {
        onEnter: {
          initial: 'intro',
          variants: {
            intro: { label: '入场', order: 0, flow: staged([{ kind: 'playVideo', asset: video }]) },
          },
        },
      },
    }
    const author: ScriptEditorState = {
      scenes: [scriptedScene],
      items: [
        {
          ...item,
          use: {
            target: 'scene',
            consuming: false,
            effects: [
              {
                kind: 'itemPrivateScript',
                script: {
                  id: 'use',
                  label: '使用',
                  body: [{ kind: 'playFrameAnimation', asset: animation }],
                },
              },
            ],
          },
        },
      ],
      sharedScripts: {
        visit: {
          name: '当前共享脚本',
          self: 'none',
          body: [{ kind: 'playSound', asset: sharedSound }],
        },
      },
    }
    const references = collectEditorAssetReferences(shell, author)
    expect(references).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ asset: video, site: `scene:${scene.id}:hook:onEnter:intro` }),
        expect.objectContaining({ asset: entitySound, site: `scene:${scene.id}:entities` }),
        expect.objectContaining({ asset: animation, site: `item:${item.id}` }),
        expect.objectContaining({ asset: sharedSound, site: 'sharedScript:visit' }),
      ]),
    )
    const unused = (state?: ScriptEditorState) =>
      collectProjectIssues(shell, state).filter((issue) => issue.code === 'unused-asset')
    const staleIssues = unused()
    const liveIssues = unused(author)
    for (const [id] of records) {
      expect(staleIssues.some((issue) => issue.message.includes(id))).toBe(true)
      expect(liveIssues.some((issue) => issue.message.includes(id))).toBe(false)
    }
  })

  test('a failed author snapshot reports the cause without publishing an empty reference list', async () => {
    const { shell, scene } = await fixture()
    const report = tryCollectEditorAssetReferenceSnapshot(shell, {
      scenes: [scene],
      items: [],
      sharedScripts: {
        get unreadable(): never {
          throw new Error('author source unavailable')
        },
      },
    })
    expect(report).toEqual({ status: 'error', message: 'author source unavailable' })
  })
})
