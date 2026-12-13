import { checkAuthorScriptFlow } from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import { cols, flowOf, move, other, preview, target } from './__tests__/movement-preview-fixture.js'

describe('timeline movement in the static script route', () => {
  test('connects the next move to the endpoint of an authored timeline nudge', () => {
    const flow = flowOf([
      {
        kind: 'sceneTimeline',
        label: '李大娘走一步',
        tracks: [
          {
            id: 'aunt-walk',
            label: '李大娘',
            target,
            cues: [{ atMs: 0, body: [{ kind: 'nudgeEntity', dx: 32, dy: 16 }] }],
          },
        ],
      },
      move(5),
    ])
    checkAuthorScriptFlow(flow, 'scene.timeline')

    expect(cols(preview([], { flow }))).toEqual([
      [1, 3, false],
      [3, 5, false],
    ])
  })

  test('applies repeated nudges in the authored order and leaves a pose-only track out', () => {
    const flow = flowOf([
      {
        kind: 'sceneTimeline',
        label: '轮流演出',
        tracks: [
          {
            id: 'guest-pose',
            label: '店小二',
            target: other,
            cues: [{ atMs: 30, body: [{ kind: 'animEntity' }] }],
          },
          {
            id: 'aunt-walk',
            label: '李大娘',
            target,
            cues: [
              {
                atMs: 0,
                repeat: { count: 2, intervalMs: 100 },
                body: [{ kind: 'nudgeEntity', dx: 8, dy: 4 }],
              },
              { atMs: 200, body: [{ kind: 'nudgeEntity', dx: -8, dy: -4 }] },
            ],
          },
        ],
      },
    ])
    checkAuthorScriptFlow(flow, 'scene.timeline')
    const route = preview([], { flow })

    expect(route.tracks.map((track) => track.target)).toEqual([{ kind: 'entity', address: target }])
    expect(cols(route)).toEqual([
      [1, 1.5, false],
      [1.5, 2, false],
      [2, 1.5, false],
    ])
  })

  test('projects party nudges from a targetless track as party movement', () => {
    const flow = flowOf([
      {
        kind: 'sceneTimeline',
        label: '队长走位',
        tracks: [
          {
            id: 'leader',
            label: '队长',
            cues: [
              { atMs: 0, body: [{ kind: 'nudgeParty', dx: 16, dy: 8 }] },
              { atMs: 100, body: [{ kind: 'setPartyFacing', facing: 'right' }] },
            ],
          },
        ],
      },
    ])
    checkAuthorScriptFlow(flow, 'scene.timeline')
    const route = preview([], { flow })
    expect(route.tracks.map((track) => track.target)).toEqual([{ kind: 'party' }])
    expect(cols(route)).toEqual([[0, 1, false]])
  })

  test('shares the route budget with repeated timelines and stops before a following move', () => {
    const flow = flowOf([
      {
        kind: 'repeat',
        count: 3,
        body: [
          {
            kind: 'sceneTimeline',
            label: '连续微步',
            tracks: [
              {
                id: 'aunt-walk',
                label: '李大娘',
                target,
                cues: [
                  {
                    atMs: 0,
                    repeat: { count: 4096, intervalMs: 1 },
                    body: [{ kind: 'nudgeEntity', dx: 8, dy: 4 }],
                  },
                ],
              },
            ],
          },
        ],
      },
      move(5),
    ])
    checkAuthorScriptFlow(flow, 'scene.timeline')
    const route = preview([], { flow })

    expect(route.notes).toContain('脚本过长，轨迹仅显示前面的编排。')
    expect(route.tracks[0]?.segments).toHaveLength(9996)
    expect(route.tracks[0]?.segments.at(-1)?.to.pos.col).toBe(4999)
  })
})
