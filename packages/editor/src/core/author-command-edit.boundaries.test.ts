import type { AuthorCommand } from '@type-pal/content'
import { describe, expect, test } from 'vitest'
import {
  authorCommandChildBody,
  getAuthorCommandAt,
  moveAuthorCommandAt,
  parseAuthorCommandPath,
  removeAuthorCommandAt,
  updateAuthorCommandAt,
} from './author-command-edit.js'

const leaf = (ms: number): Extract<AuthorCommand, { kind: 'wait' }> => ({ kind: 'wait', ms })
const cond = { kind: 'flag', flag: 'f', is: true } as const
const branch: AuthorCommand = {
  kind: 'branch',
  cond,
  then: [leaf(11)],
  else: [leaf(12)],
}
const loop: AuthorCommand = {
  kind: 'loop',
  mode: 'while',
  cond,

  body: [leaf(13)],
}
const confirm: AuthorCommand = { kind: 'confirm', onYes: [leaf(18)], onNo: [leaf(14)] }
const battle: AuthorCommand = {
  kind: 'startBattle',
  enemyTeamId: 'team-1',
  onLose: [leaf(15)],
  onFlee: [leaf(16)],
}
const teleport: AuthorCommand = { kind: 'teleportOut', onFail: [leaf(17)] }

const body = [leaf(10), branch, loop, confirm, battle, teleport]

describe('作者指令路径解析和子块定位', () => {
  test('get 按 kind 命中；错配 kind/越界/缺下标 undefined', () => {
    expect(getAuthorCommandAt(body, [1, 'then', 0])).toEqual(leaf(11))
    expect(getAuthorCommandAt(body, [1, 'else', 0])).toEqual(leaf(12))
    expect(getAuthorCommandAt(body, [2, 'body', 0])).toEqual(leaf(13))
    expect(getAuthorCommandAt(body, [3, 'onYes', 0])).toEqual(leaf(18))
    expect(getAuthorCommandAt(body, [3, 'onNo', 0])).toEqual(leaf(14))
    expect(getAuthorCommandAt(body, [4, 'onLose', 0])).toEqual(leaf(15))
    expect(getAuthorCommandAt(body, [4, 'onFlee', 0])).toEqual(leaf(16))
    expect(getAuthorCommandAt(body, [5, 'onFail', 0])).toEqual(leaf(17))
    // 错配：branch 没有 body；loop 没有 then；越界下标；路径以键开头
    expect(getAuthorCommandAt(body, [1, 'body', 0])).toBeUndefined()
    expect(getAuthorCommandAt(body, [2, 'then', 0])).toBeUndefined()
    expect(getAuthorCommandAt(body, [9])).toBeUndefined()
    expect(getAuthorCommandAt(body, [-1])).toBeUndefined()
    expect(authorCommandChildBody(branch, 'onNo')).toBeUndefined()
  })
  test('parse：合法键/下标；非法段抛错', () => {
    expect(parseAuthorCommandPath('1/then/0')).toEqual([1, 'then', 0])
    expect(parseAuthorCommandPath('')).toEqual([])
    expect(() => parseAuthorCommandPath('1/oops/0')).toThrow('非法 canonical 指令路径 1/oops/0')
    expect(() => parseAuthorCommandPath('1/1.5')).toThrow('非法 canonical 指令路径 1/1.5')
  })
})

describe('作者指令编辑越界时的数组与写入归属', () => {
  test('越界 update/remove 返回等值副本（非原引用）；合法 update 克隆不别名调用方 command', () => {
    const bodySnapshot = structuredClone(body)
    const replacement = leaf(18)
    const updated = updateAuthorCommandAt(body, [9], replacement)
    expect(updated).toEqual(body)
    expect(updated).not.toBe(body)
    const removed = removeAuthorCommandAt(body, [-2])
    expect(removed).toEqual(body)
    expect(removed).not.toBe(body)
    // 合法 update：改 replacement 不影响输出（内部 structuredClone）
    const ok = updateAuthorCommandAt(body, [0], replacement)
    replacement.ms = 999
    expect(ok[0]).toEqual({ kind: 'wait', ms: 18 })
    expect(body).toEqual(bodySnapshot)
  })
  test('move 边界（首上移/尾下移/非法路径）返回原数组引用；合法移动重排', () => {
    expect(moveAuthorCommandAt(body, [0], -1)).toBe(body)
    expect(moveAuthorCommandAt(body, [5], 1)).toBe(body)
    expect(moveAuthorCommandAt(body, ['then'], 1)).toBe(body)
    const moved = moveAuthorCommandAt(body, [0], 1)
    expect(moved.map((command) => (command.kind === 'wait' ? command.ms : command.kind))).toEqual([
      'branch',
      10,
      'loop',
      'confirm',
      'startBattle',
      'teleportOut',
    ])
    expect(moved).not.toBe(body)
  })
})
