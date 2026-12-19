import type { AuthorCommand, AuthorSceneDef } from '@type-pal/content'
import { shellScene } from './project.js'

/** 目标场景 onEnter 段显式入场契约：prepare 后按 reveal 呈现，再执行 body。 */
export function sceneWithEntry(
  id: string,
  reveal: { kind: 'fade'; outMs: number; inMs: number },
  body: AuthorCommand[],
  prepare: AuthorCommand[] = [],
): AuthorSceneDef {
  const scene = shellScene(id)
  scene.hooks = {
    onEnter: {
      initial: 'main',
      variants: {
        main: {
          label: 'Entry',
          order: 0,
          flow: {
            kind: 'stages',
            initial: 's0',
            stages: [{ id: 's0', entry: { prepare, reveal }, body }],
          },
        },
      },
    },
  }
  return scene
}

type EntryEntity = AuthorSceneDef['entities'][number]

/** 走到本格才触发，正文由世界拍调度。 */
export function landingZone(
  id: string,
  col: number,
  row: number,
  body: AuthorCommand[],
): EntryEntity {
  return {
    id,
    zone: true,
    pos: { col, row, height: 0 },
    initialPage: 'active',
    pages: [
      { id: 'active', label: id, trigger: 'touch', triggerActivation: { on: 'touch', range: 0 } },
    ],
    behaviors: {
      trigger: {
        touch: {
          label: id,
          order: 0,
          flow: { kind: 'stages', initial: 'landing', stages: [{ id: 'landing', body }] },
        },
      },
    },
  }
}

/** 在初始落点正前方，必须由交互键启动。 */
export function interactiveWalker(id: string, range: number, body: AuthorCommand[]): EntryEntity {
  return {
    id,
    sprite: 'walker',
    pos: { col: 2, row: 3, height: 0 },
    facing: 'down',
    initialPage: 'normal',
    pages: [
      { id: 'normal', label: id, trigger: 'go', triggerActivation: { on: 'interact', range } },
    ],
    behaviors: {
      trigger: {
        go: {
          label: id,
          order: 0,
          flow: { kind: 'stages', initial: 's0', stages: [{ id: 's0', body }] },
        },
      },
    },
  }
}
