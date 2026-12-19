// @vitest-environment jsdom
import { afterEach, expect, test } from 'vitest'
import { installShellHost, type ShellHost } from './__tests__/runtime-shell/dom-host.js'
import { drain, key, paintedText } from './__tests__/runtime-shell/driver.js'
import { sceneWithCommands } from './__tests__/runtime-shell/project.js'
import { advance, bootScenario, session, state } from './__tests__/runtime-shell/scenarios.js'

let host: ShellHost | undefined
afterEach(async () => {
  try {
    if (host && Reflect.has(window, '__reforge') && state().renderDebug.inBattle) {
      const active = session()
      active.cancel()
      await expect(active.done).rejects.toMatchObject({ name: 'AbortError' })
      await drain()
    }
  } finally {
    await host?.close()
    host = undefined
  }
})

test('?battle= 试打开场：跳过入口 onEnter 演出，真实战斗经公开宿主启动，终局试打结束回执且战果入账', async () => {
  host = await installShellHost('?battle=encounter')
  const first = sceneWithCommands('a', [{ kind: 'giveMoney', delta: 5 }])
  const run = await bootScenario(host, { first })
  await advance(host, () => state().renderDebug.inBattle)
  // 试打入口不得重放入口 onEnter（否则 money=55）。
  expect(state().world.money).toBe(50)
  for (let i = 0; i < 100 && state().renderDebug.inBattle; i++) {
    await key(host, 'Enter', 100)
    await host.settleIO()
  }
  expect(state().renderDebug.inBattle).toBe(false)
  await advance(host, () => paintedText(run.h, (text) => text === '试打结束:victory'))
  // 真实结算入账：敌 cash 7 恰好一次写入世界。
  expect(state().world.money).toBe(57)
  expect(state().script.running).toBe(false)
  run.assertInputUnchanged()
})

test('?battle= 非法敌队：试打失败公开回执、零战斗会话、宿主保持可操作', async () => {
  host = await installShellHost('?battle=missing-team')
  const run = await bootScenario(host, {})
  await advance(host, () =>
    paintedText(run.h, (text) => text.startsWith('试打失败:') && text.includes('敌队没有有效敌人')),
  )
  expect(state().renderDebug.inBattle).toBe(false)
  const before = structuredClone(state().world)
  await key(host, 'Escape')
  expect(state().renderDebug.menuActive).toBe(true)
  expect(state().world).toEqual(before)
  run.assertInputUnchanged()
})

test.each([
  ['?battle=encounter&battle-scene=b', true],
  ['?battle=encounter', false],
])('trial %s only runs choreography from an explicitly requested scene', async (url, hasChoreography) => {
  host = await installShellHost(url)
  const run = await bootScenario(host, {
    second: sceneWithCommands('b', [{ kind: 'callScript', script: 'trial-intro' }]),
    sharedScripts: {
      'trial-intro': {
        name: 'Trial introduction',
        self: 'none',
        body: [
          {
            kind: 'startBattle',
            enemyTeamId: 'encounter',
            choreography: [
              {
                at: 'battleStart',
                body: [{ kind: 'endBattle', result: 'terminate' }],
              },
            ],
          },
        ],
      },
    },
  })
  if (hasChoreography) {
    await advance(host, () => paintedText(run.h, (text) => text === '试打结束:terminated'))
    expect(state().renderDebug.inBattle).toBe(false)
  } else {
    await advance(host, () => state().renderDebug.inBattle)
    await advance(host, () => session().debugReadiness().phase === 'menu')
    expect(state().renderDebug.inBattle).toBe(true)
    expect(paintedText(run.h, (text) => text.startsWith('试打结束:'))).toBe(false)
  }
  run.assertInputUnchanged()
})
