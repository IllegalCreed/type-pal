import type { AuthorSceneDef, AuthorScriptFlow, SceneDef } from '@type-pal/content'
import { describe, expect, test, vi } from 'vitest'
import { Playback } from './playback.js'

const scene: SceneDef = {
  id: 's001',
  mapId: 'map-001',
  entry: { pos: { col: 0, row: 0, height: 0 }, facing: 'down' },
  entities: [],
}

const canonicalScene: AuthorSceneDef = {
  id: 's001',
  mapId: 'map-001',
  entry: { pos: { col: 0, row: 0, height: 0 }, facing: 'down' },
  entities: [],
}

const choiceFlow: AuthorScriptFlow = {
  kind: 'stages',
  initial: 'choice',
  stages: [
    {
      id: 'choice',
      body: [
        {
          kind: 'confirm',
          onYes: [{ kind: 'setPartyFacing', facing: 'right' }],
          onNo: [{ kind: 'setPartyFacing', facing: 'left' }],
        },
      ],
    },
  ],
}

describe('Playback', () => {
  test('canonical current-map command explicitly commits scratch state and continues without changing authored scene', async () => {
    const playback = new Playback(scene)
    const flow: AuthorScriptFlow = {
      kind: 'stages',
      initial: 'preview',
      stages: [
        {
          id: 'preview',
          body: [
            { kind: 'setSceneMapOverride', mapId: 'map.preview-only' },
            { kind: 'setPartyFacing', facing: 'right' },
          ],
        },
      ],
    }
    const beforeScene = structuredClone(canonicalScene),
      beforeFlow = structuredClone(flow)
    playback.playCanonical('canonical:map-commit', flow, {
      scene: canonicalScene,
      sharedScripts: {},
      actorsById: {},
    })
    await vi.waitFor(() => expect(playback.mode).toBe('done'))
    expect(playback.view.player.facing).toBe('right')
    expect(playback.view.logs.some((line) => line.includes('预览中断'))).toBe(false)
    expect(canonicalScene).toEqual(beforeScene)
    expect(flow).toEqual(beforeFlow)
    expect(scene.mapId).toBe('map-001')
  })

  test('scene-entry previews run their presentation and reach real dialogue', async () => {
    const playback = new Playback(scene)
    playback.play('s:s001:canonical:default', [
      {
        entry: { prepare: [], reveal: { kind: 'cut' } },
        body: [{ kind: 'dialog', cue: { rows: [{ text: 'dlg.preview' }] } }],
      },
    ])

    await vi.waitFor(() =>
      expect(playback.view.dialog?.cue.rows[0]).toMatchObject({ text: 'dlg.preview' }),
    )
    expect(playback.mode).toBe('running')
    playback.stop()
  })

  test('reports non-abort failures and leaves running mode', async () => {
    const playback = new Playback(scene)
    playback.play('canonical:test', [
      {
        body: [{ kind: 'not-a-command' } as never],
      },
    ])

    await vi.waitFor(() => expect(playback.mode).toBe('done'))
    expect(playback.view.logs.at(-1)).toMatch(/预览中断/)
  })

  test('显式淡出后的淡入会恢复画面，并继续显示后续对话', async () => {
    const playback = new Playback(scene)
    playback.play('s:s001:canonical:default', [
      {
        body: [
          { kind: 'fade', dir: 'out', ms: 100 },
          { kind: 'setPartyFacing', facing: 'right' },
          { kind: 'fade', dir: 'in', ms: 100 },
          { kind: 'dialog', cue: { rows: [{ text: 'dlg.after-fade' }] } },
        ],
      },
    ])

    await vi.waitFor(() => expect(playback.activePath).not.toBeNull())
    playback.tick(100)
    await vi.waitFor(() => {
      expect(playback.view.fadeBlack).toBe(1)
      expect(playback.view.player.facing).toBe('right')
    })

    playback.tick(100)
    await vi.waitFor(() => {
      expect(playback.view.fadeBlack).toBe(0)
      expect(playback.view.dialog?.cue.rows[0]).toMatchObject({ text: 'dlg.after-fade' })
    })
    playback.confirmDialog()
    await vi.waitFor(() => expect(playback.mode).toBe('done'))
    expect(playback.view.fadeBlack).toBe(0)
  })

  test('canonical holdScreen 持有黑幕，匹配的 revealScreen 淡入恢复', async () => {
    const playback = new Playback(scene)
    const flow: AuthorScriptFlow = {
      kind: 'stages',
      initial: 'preview',
      stages: [
        {
          id: 'preview',
          body: [
            { kind: 'holdScreen', color: 'black', token: 'pal-night' },
            { kind: 'setPartyFacing', facing: 'right' },
            { kind: 'revealScreen', token: 'pal-night' },
          ],
        },
      ],
    }

    playback.playCanonical('canonical:screen-hold', flow, {
      scene: canonicalScene,
      sharedScripts: {},
      actorsById: {},
    })

    await vi.waitFor(() => {
      expect(playback.view.fadeBlack).toBe(1)
      expect(playback.view.player.facing).toBe('right')
    })
    playback.tick(260)
    await vi.waitFor(() => expect(playback.mode).toBe('done'))
    expect(playback.view.fadeBlack).toBe(0)
    expect(playback.view.logs).toEqual(['⬛ 保持黑屏（pal-night）', '🌅 恢复画面（pal-night）'])
  })

  test('逐像素揭幕使用脚本时长，完成后才推进下一条指令', async () => {
    const playback = new Playback(scene)
    playback.playCanonical(
      'canonical:temple-dawn',
      {
        kind: 'stages',
        initial: 'dawn',
        stages: [
          {
            id: 'dawn',
            body: [
              { kind: 'holdScreen', color: 'black', token: 'dawn' },
              { kind: 'revealScreen', token: 'dawn', ditherMs: 720 },
              { kind: 'setPartyFacing', facing: 'right' },
            ],
          },
        ],
      },
      { scene: canonicalScene, sharedScripts: {}, actorsById: {} },
    )
    await vi.waitFor(() => expect(playback.view.logs.at(-1)).toBe('逐像素恢复画面 720ms（dawn）'))
    expect(playback.view.fadeBlack).toBe(0)
    playback.tick(719)
    await Promise.resolve()
    expect(playback.view.player.facing).toBe('down')
    playback.tick(1)
    await vi.waitFor(() => expect(playback.mode).toBe('done'))
    expect(playback.view.player.facing).toBe('right')
  })

  test('停止预览会清理尚未恢复的临时黑幕', async () => {
    const playback = new Playback(scene)
    playback.play('canonical:screen-hold', [
      {
        body: [
          { kind: 'holdScreen', color: 'black', token: 'pal-night' },
          { kind: 'dialog', cue: { rows: [{ text: 'dlg.under-hold' }] } },
        ],
      },
    ])

    await vi.waitFor(() => expect(playback.view.dialog).not.toBeNull())
    expect(playback.view.fadeBlack).toBe(1)
    playback.stop()
    expect(playback.mode).toBe('idle')
    expect(playback.view.fadeBlack).toBe(0)
  })

  test('缺少 canonical 场景定义的旧 stages 入口明确报错并收尾临时黑幕', async () => {
    const playback = new Playback(scene)
    playback.play('canonical:screen-hold', [
      {
        body: [
          { kind: 'holdScreen', color: 'black', token: 'pal-night' },
          { kind: 'loadScene', scene: 's002' },
        ],
      },
    ])

    await vi.waitFor(() => expect(playback.mode).toBe('done'))
    expect(playback.view.fadeBlack).toBe(0)
    expect(playback.error).toBe('切场景 s002 缺少 canonical 预览场景定义')
  })

  test('不匹配的 reveal token 会失败并由异常 finalizer 恢复画面', async () => {
    const playback = new Playback(scene)
    playback.play('canonical:screen-hold', [
      {
        body: [
          { kind: 'holdScreen', color: 'black', token: 'pal-night' },
          { kind: 'revealScreen', token: 'wrong-token' },
        ],
      },
    ])

    await vi.waitFor(() => expect(playback.mode).toBe('done'))
    expect(playback.view.fadeBlack).toBe(0)
    expect(playback.view.logs.at(-1)).toContain('黑屏恢复 token 不匹配')
  })

  test.each([
    { accepted: false, facing: 'left' as const },
    { accepted: true, facing: 'right' as const },
  ])('canonical preview executes the real confirmation arm ($accepted)', async ({
    accepted,
    facing,
  }) => {
    const playback = new Playback(scene)
    const sourceBefore = structuredClone(choiceFlow)
    const library = {}
    const libraryBefore = structuredClone(library)
    playback.playCanonical('canonical:choice', choiceFlow, {
      scene: canonicalScene,
      sharedScripts: library,
      actorsById: {},
    })

    await vi.waitFor(() => expect(playback.view.confirm).not.toBeNull())
    expect(playback.view.confirm?.selectedYes).toBe(false)
    playback.answerConfirm(accepted)
    await vi.waitFor(() => expect(playback.mode).toBe('done'))
    expect(playback.view.player.facing).toBe(facing)
    expect(choiceFlow).toEqual(sourceBefore)
    expect(library).toEqual(libraryBefore)
  })

  test('stopping canonical preview aborts an unanswered prompt without choosing an arm', async () => {
    const playback = new Playback(scene)
    playback.playCanonical('canonical:choice', choiceFlow, {
      scene: canonicalScene,
      sharedScripts: {},
      actorsById: {},
    })
    await vi.waitFor(() => expect(playback.view.confirm).not.toBeNull())

    playback.stop()
    await Promise.resolve()
    expect(playback.mode).toBe('idle')
    expect(playback.view.confirm).toBeNull()
    expect(playback.view.player.facing).toBe('down')
  })

  test('canonical shared preview resolves callScript without mutating the authored library', async () => {
    const playback = new Playback(scene)
    const flow: AuthorScriptFlow = {
      kind: 'stages',
      initial: 'preview',
      stages: [
        {
          id: 'preview',
          body: [{ kind: 'callScript', script: 'shared/user/turn-left' }],
        },
      ],
    }
    const library = {
      'shared/user/turn-left': {
        name: '向左转',
        self: 'none' as const,
        body: [{ kind: 'setPartyFacing' as const, facing: 'left' as const }],
      },
    }
    const sourceBefore = structuredClone(flow)
    const libraryBefore = structuredClone(library)

    playback.playCanonical('canonical:shared:turn-left', flow, {
      scene: canonicalScene,
      sharedScripts: library,
      actorsById: {},
    })

    await vi.waitFor(() => expect(playback.mode).toBe('done'))
    expect(playback.view.player.facing).toBe('left')
    expect(flow).toEqual(sourceBefore)
    expect(library).toEqual(libraryBefore)
  })
})
