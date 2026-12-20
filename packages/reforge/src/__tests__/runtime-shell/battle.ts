import type { AuthorCommand, AuthorSceneDef, HostileVictoryTransition } from '@type-pal/content'
import { expect, onTestFinished } from 'vitest'
import { installShellHost, type ShellHost } from './dom-host.js'
import { drain, key } from './driver.js'
import { shellScene } from './project.js'
import { session, state } from './scenarios.js'

/** 有些用例在战斗进行中截帧结束。先释放当前会话，再释放这次独有的 DOM 和 IO。 */
export async function installBattleShell() {
  const host = await installShellHost()
  let presentationActive: (() => boolean) | undefined
  onTestFinished(async () => {
    try {
      if (Reflect.get(window, '__rfBattle')) {
        const active = session()
        active.cancel()
        await expect(active.done).rejects.toMatchObject({ name: 'AbortError' })
        await drain()
      }
      // 断言失败时，已退出战斗的奖励对白仍可能持有脚本。
      for (let i = 0; i < 30 && presentationActive?.(); i++) await key(host, 'Enter')
    } finally {
      await host.close()
    }
  })
  // Match index.html before boot. An unsized jsdom canvas defaults to 300×150.
  const { canvas } = screenContext()
  canvas.width = 1280
  canvas.height = 800
  return {
    ...host,
    trackVictory(isActive: () => boolean) {
      presentationActive = isActive
    },
  }
}

export async function finishBattle(host: ShellHost) {
  for (let i = 0; i < 100 && state().renderDebug.inBattle; i++) {
    await key(host, 'Enter', 100)
    await host.settleIO()
  }
  expect(state().renderDebug.inBattle).toBe(false)
}

export function screenContext() {
  const ctx = document.querySelector<HTMLCanvasElement>('#screen')?.getContext('2d')
  if (!ctx) throw new Error('game canvas missing')
  return ctx
}

type Entity = AuthorSceneDef['entities'][number]

/** 入口在 (2,2)。向右走一步才接触，此处只定义实体级返回方式，项目默认由 bootScenario 传入。 */
export function encounterScene(
  onVictory: NonNullable<Entity['hostile']>['onVictory'],
  victoryTransition?: HostileVictoryTransition,
) {
  const first = shellScene('a')
  first.entities = [
    {
      id: 'chaser',
      sprite: 'walker',
      pos: { col: 4, row: 2, height: 0 },
      hostile: {
        enemyTeamId: 'encounter',
        onVictory,
        ...(victoryTransition === undefined ? {} : { victoryTransition }),
        onPlayerFlee: { kind: 'remain' },
      },
    },
  ]
  return first
}

export function automaticTimer(id: string, body: AuthorCommand[]): Entity {
  return {
    id,
    pos: { col: 0, row: 0, height: 0 },
    zone: true,
    initialPage: 'idle',
    pages: [{ id: 'idle', label: 'Idle', auto: 'timer' }],
    behaviors: {
      auto: {
        timer: {
          label: 'Timer',
          order: 0,
          flow: {
            kind: 'stages',
            initial: 'idle',
            stages: [
              {
                id: 'idle',
                body: [...body, { kind: 'finishStep', next: { kind: 'complete' } }],
              },
            ],
          },
        },
      },
    },
  }
}
