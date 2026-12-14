import type { SceneReveal } from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import { SceneEntrySession } from './scene-entry-session.js'

const dither = {
  kind: 'dither',
  ms: 2160,
  source: 'previousPresentedFrame',
} satisfies SceneReveal
const ditherPresentation = { prepare: [], reveal: dither }
const fade = { kind: 'fade', outMs: 260, inMs: 260 } satisfies SceneReveal

describe('SceneEntrySession', () => {
  test('prepare 保持旧帧，reveal 后由 token 精确收口', () => {
    const session = new SceneEntrySession<string>()
    const token = session.begin('s000', 's001', 's000-final', ditherPresentation)
    expect(session.heldFrame).toBe('s000-final')
    const handle = session.startReveal('s001', dither)
    expect(handle).toMatchObject({ token, phase: 'revealing', sourceFrame: 's000-final' })
    expect(session.heldFrame).toBeNull()
    session.complete(token)
    expect(session.active).toBeNull()
  })

  test('淡入入场在准备阶段仍借用上一帧', () => {
    const session = new SceneEntrySession<string>()
    session.begin('s001', 's003', 'source', { prepare: [], reveal: fade })
    expect(session.heldFrame).toBe('source')
    expect(session.startReveal('s003', fade)?.fadeFromFirstFrame).toBe(false)
  })

  test('explicit black hold anchors the fade to the first target draw', () => {
    const session = new SceneEntrySession<string>()
    session.begin('s001', 's003', 'source', { prepare: [{ kind: 'wait', ms: 200 }], reveal: fade })
    expect(session.startReveal('s003', fade)?.fadeFromFirstFrame).toBe(true)
  })

  test('再次进入同一场景时，旧入场完成不能释放新入场的帧', () => {
    const session = new SceneEntrySession<string>()
    const first = session.begin('s000', 's001', 'first', ditherPresentation)
    session.startReveal('s001', dither)
    const second = session.begin('s001', 's001', 'second', ditherPresentation)
    expect(second).not.toBe(first)
    session.complete(first)
    expect(session.active?.token).toBe(second)
    expect(session.heldFrame).toBe('second')
    session.complete(second)
    expect(session.active).toBeNull()
  })

  test('取消准备中的入场释放前一帧', () => {
    const session = new SceneEntrySession<string>()
    session.begin('s000', 's001', 'source', ditherPresentation)
    session.cancel()
    expect(session.active).toBeNull()
    expect(session.heldFrame).toBeNull()
  })

  test('boot 无旧帧时 reveal 安全跳过', () => {
    const session = new SceneEntrySession<string>()
    expect(session.startReveal('s001', dither)).toBeNull()
  })

  test('拒绝为另一场景揭示当前入场', () => {
    const session = new SceneEntrySession<string>()
    session.begin('s000', 's001', 'source', ditherPresentation)
    expect(() => session.startReveal('s002', dither)).toThrow(/场景不匹配/)
    expect(session.heldFrame).toBe('source')
  })

  test.each([
    ['淡出时长', fade, { ...fade, outMs: 200 }],
    ['淡入时长', fade, { ...fade, inMs: 200 }],
    ['与脚本同时播放', fade, { ...fade, withBody: true }],
    ['抖动时长', dither, { ...dither, ms: 200 }],
    ['揭示方式', dither, { kind: 'cut' }],
  ] satisfies [
    string,
    SceneReveal,
    SceneReveal,
  ][])('拒绝变更预检锁定的%s，原入场仍可继续', (_name, planned, attempted) => {
    const session = new SceneEntrySession<string>()
    const token = session.begin('s000', 's001', 'source', { prepare: [], reveal: planned })
    expect(() => session.startReveal('s001', attempted)).toThrow(
      new Error('SceneEntrySession: s001 的 reveal 与 preflight 契约不一致'),
    )
    expect(session.heldFrame).toBe('source')
    expect(session.startReveal('s001', planned)).toMatchObject({ token, phase: 'revealing' })
  })

  test('直接切换与预检的直接切换契约匹配', () => {
    const session = new SceneEntrySession<string>()
    const token = session.begin('s000', 's001', 'source', { prepare: [], reveal: { kind: 'cut' } })
    expect(session.startReveal('s001', { kind: 'cut' })).toMatchObject({
      token,
      phase: 'revealing',
    })
  })
})
