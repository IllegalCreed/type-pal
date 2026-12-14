import type { FileSource } from '../file-source.js'

const sceneShell = (id: string) => ({
  id,
  mapId: 'map-001',
  entry: { pos: { col: 0, row: 0, height: 0 }, facing: 'down' as const },
  entities: [],
})

const dialogueActors = [
  {
    id: 'actor.li',
    name: 'name.li',
    spriteId: 'sprite.li',
    portraits: {
      default: 'portrait.li.default',
      expressions: { angry: 'portrait.li.angry' },
    },
  },
]

const sceneWithDialogue = {
  id: 's001',
  mapId: 'map-001',
  entry: { pos: { col: 0, row: 0, height: 0 }, facing: 'down' as const },
  entities: [],
  hooks: {
    onEnter: {
      variants: {
        main: {
          label: '进场',
          order: 0,
          flow: {
            kind: 'stages',
            initial: 's0',
            stages: [
              {
                id: 's0',
                body: [
                  {
                    kind: 'dialog',
                    cue: {
                      identity: {
                        kind: 'actor',
                        actor: 'actor.li',
                        portrait: { kind: 'expression', expression: 'angry', side: 'left' },
                      },
                      rows: [{ text: 'line.hello' }],
                    },
                  },
                ],
              },
            ],
          },
        },
      },
    },
  },
}

interface ProjectFixtureOptions {
  sceneIds?: string[]
  withStamps?: boolean
  dialogScene?: boolean
}

/** 多场景合法当前工程文件表（sceneIds 控制索引/文件集）。 */
export function projectFixtureFiles(options: ProjectFixtureOptions = {}): Record<string, unknown> {
  const sceneIds = options.sceneIds ?? ['s001', 's002', 's003']
  const dialogScene = options.dialogScene ?? false
  const files: Record<string, unknown> = {
    'manifest.json': {
      id: 'demo-d',
      name: 'Demo D',
      contentVersion: 23,
      minimumSaveVersion: 12,
      defaultEntryId: 'new-game',
      entryPoints: [
        {
          id: 'new-game',
          label: '开始游戏',
          scene: sceneIds[0],
          startWorld: { party: [], money: 0, inventory: [] },
        },
      ],
      content: {
        actors: 'content/actors.json',
        scenes: 'content/scenes/',
        skills: 'content/skills.json',
        items: 'content/items.json',
        locale: 'content/locale.json',
        sprites: 'content/sprites.json',
        battleSprites: 'content/battle-sprites.json',
        tilesets: 'content/tilesets.json',
        maps: 'content/maps/index.json',
        sharedScripts: 'content/shared-scripts.json',
        worldVariables: 'content/world-variables.json',
        ...(options.withStamps ? { stamps: 'content/stamps.json' } : {}),
      },
      assets: { catalog: 'assets/index.json', roles: {} },
    },
    'content/actors.json': structuredClone(dialogueActors),
    'content/scenes/index.json': {
      version: 1,
      scenes: sceneIds.map((id) => ({
        id,
        name: `场景 ${id}`,
        path: `content/scenes/${id}.json`,
      })),
    },
    'content/skills.json': { skills: [], levelUp: {} },
    'content/items.json': [],
    'content/locale.json': { 'name.li': '李逍遥', 'line.hello': '你好' },
    'content/sprites.json': [],
    'content/battle-sprites.json': [],
    'content/tilesets.json': [],
    'content/maps/index.json': {
      version: 1,
      maps: [{ id: 'map-001', name: '地图', path: 'content/maps/map-001.json' }],
    },
    'content/shared-scripts.json': {},
    'content/world-variables.json': {},
    'assets/index.json': {
      version: 1,
      assets: {
        'portrait.li.default': {
          kind: 'portrait',
          path: 'assets/authored/portrait-default.png',
          mediaType: 'image/png',
          bytes: 1,
          sha256: 'a'.repeat(64),
          origin: { kind: 'authored' },
        },
        'portrait.li.angry': {
          kind: 'portrait',
          path: 'assets/authored/portrait-angry.png',
          mediaType: 'image/png',
          bytes: 1,
          sha256: 'b'.repeat(64),
          origin: { kind: 'authored' },
        },
      },
    },
  }
  for (const id of sceneIds) {
    files[`content/scenes/${id}.json`] =
      dialogScene && id === 's001' ? structuredClone(sceneWithDialogue) : sceneShell(id)
  }
  return files
}

/** 合法极小 stamp 模板文件（数组形态；过 content validateStampTemplates）。 */
export const projectFixtureStamps = (): unknown => [
  {
    id: 'sign-1',
    name: '木牌',
    category: 'prop',
    origin: 'authored',
    anchor: { row: 0, col: 0 },
    width: 1,
    height: 1,
    tilesetRefs: ['tiles-main'],
    layers: [{ id: 'base', name: '底', tiles: [[1], [1]], sources: [[0], [0]] }],
    collision: [[null], [null]],
  },
]

/** 只读内存 FileSource（缺文件按生产约定抛 NotFoundError DOMException；可注入每路径失败）。 */
export function memoryFileSource(
  files: Record<string, unknown>,
  failPath?: string,
): FileSource & { reads: string[] } {
  const reads: string[] = []
  function read(port: 'text' | 'json' | 'bytes' | 'url', path: string, signal?: AbortSignal) {
    signal?.throwIfAborted()
    reads.push(`${port}:${path}`)
    if (path === failPath) throw new Error(`boom-${port}:${path}`)
    if (!Object.hasOwn(files, path) || files[path] === undefined)
      throw new DOMException(`missing ${path}`, 'NotFoundError')
    return files[path]
  }
  return {
    reads,
    async readText(path, signal) {
      const value = read('text', path, signal)
      return `${JSON.stringify(value)}\n`
    },
    async readJson<T>(path: string, signal?: AbortSignal) {
      return structuredClone(read('json', path, signal)) as T
    },
    async readBytes(path, signal) {
      const value = read('bytes', path, signal)
      // Node's encoders and the test window can produce buffers from different realms.
      return ArrayBuffer.prototype.slice.call(value, 0)
    },
    async urlFor(path) {
      read('url', path)
      return `blob:${path}`
    },
  }
}
