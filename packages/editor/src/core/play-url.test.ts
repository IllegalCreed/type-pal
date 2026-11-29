import { describe, expect, test } from 'vitest'
import { type EditorPlayIdentity, parsePlayProjectLocation, playProjectQuery } from './play-url.js'

const W = '11111111-1111-4111-8111-111111111111'

describe('playProjectQuery', () => {
  test('HTTP and local content keep the same save identity while changing transport', () => {
    const base = { projectId: 'pal', workspaceId: W }
    expect(playProjectQuery({ ...base, source: 'local' })).toBe(`project=pal&workspace=${W}`)
    expect(playProjectQuery({ ...base, source: 'http' })).toBe(`project=pal&save-workspace=${W}`)
    expect(
      parsePlayProjectLocation(new URLSearchParams(playProjectQuery({ ...base, source: 'local' }))),
    ).toEqual({ source: 'local', projectId: 'pal', workspaceId: W })
    expect(
      parsePlayProjectLocation(new URLSearchParams(playProjectQuery({ ...base, source: 'http' }))),
    ).toEqual({ source: 'http', projectId: 'pal', saveWorkspaceId: W })
  })
  test('manual HTTP stays explicit, exact project ids are URL encoded, unrelated parameters survive', () => {
    const params = new URLSearchParams('project=pal&scene=s001&pos=1,2')
    expect(parsePlayProjectLocation(params)).toEqual({ source: 'http', projectId: 'pal' })
    expect(params.get('scene')).toBe('s001')
    expect(params.get('pos')).toBe('1,2')
    const query = playProjectQuery({ projectId: 'A / 中文', workspaceId: W, source: 'http' })
    expect(query).toBe(`project=A%20%2F%20%E4%B8%AD%E6%96%87&save-workspace=${W}`)
    expect(parsePlayProjectLocation(new URLSearchParams(query)).projectId).toBe('A / 中文')
  })
  test.each([
    ['', '缺少有效的试玩项目标识'],
    ['project=', '缺少有效的试玩项目标识'],
    ['project=%20', '缺少有效的试玩项目标识'],
    ['project=pal&project=pal', '试玩身份参数 project 重复'],
    ['project=pal&workspace=', '试玩工作区标识无效'],
    ['project=pal&save-workspace=', '试玩工作区标识无效'],
    ['project=pal&workspace=bad', '试玩工作区标识无效'],
    ['project=pal&save-workspace=bad', '试玩工作区标识无效'],
    [`project=pal&workspace=${W}&workspace=${W}`, '试玩身份参数 workspace 重复'],
    [`project=pal&save-workspace=${W}&save-workspace=${W}`, '试玩身份参数 save-workspace 重复'],
    [`project=pal&workspace=${W}&save-workspace=${W}`, '试玩工作区参数不能同时指定'],
  ])('rejects invalid or ambiguous identity before loading: %s', (query, reason) => {
    expect(() => parsePlayProjectLocation(new URLSearchParams(query))).toThrow(reason)
  })
  test.each([
    undefined,
    { projectId: '', workspaceId: W, source: 'http' },
    { projectId: 'p', workspaceId: 'bad', source: 'http' },
    { projectId: 'p', workspaceId: W, source: 'unknown' },
  ])('a missing/invalid editor identity cannot become a bare HTTP URL %#', (identity) => {
    expect(() => playProjectQuery(identity as EditorPlayIdentity)).toThrow('身份')
  })
})
