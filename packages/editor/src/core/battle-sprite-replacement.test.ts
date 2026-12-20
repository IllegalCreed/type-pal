import { expect, test } from 'vitest'
import {
  authoredBattleRecord,
  decodeBattleAsset,
  encodeBattleBytes,
  loadBattleSpriteProject,
  playerProfile,
} from '../__tests__/battle-sprite-project.js'
import {
  type BattleSpriteReplacementProof,
  ReplaceBattleSpriteAssetCommand,
} from './battle-sprite-asset-commands.js'
import { sha256Hex } from './binary-signature.js'
import { EditSession } from './edit-session.js'
import { assertProjectSaveValid } from './project-diagnostics.js'

const asset = 'battle-sprite.authored.dancer'
const id = 'dancer'

async function loadDancer() {
  const project = await loadBattleSpriteProject('battle replacement', [
    {
      asset,
      label: '舞者帧',
      frameCount: 10,
      definitions: [{ id, label: '舞者', profile: playerProfile() }],
    },
  ])
  const before = project.state
  const previous = before.assetCatalog.assets[asset]!
  const previousBytes = await project.source.readBytes(previous.path)
  const decode = (state: typeof before) => decodeBattleAsset(project, state, asset)
  const previousFrameCount = (await decode(before)).frames.length
  const session = new EditSession(before)
  const revision = async (count: number) => {
    const upload = await encodeBattleBytes(project.palette, count, 1)
    const record = authoredBattleRecord(upload, '舞者新版')
    expect(record.sha256).not.toBe(previous.sha256)
    const replace = (patch: Partial<BattleSpriteReplacementProof> = {}) =>
      new ReplaceBattleSpriteAssetCommand(id, asset, record, upload.bytes, previousBytes, {
        asset,
        previousSha256: previous.sha256,
        previousFrameCount,
        nextFrameCount: upload.frameCount,
        consumerIds: [id],
        ...patch,
      })
    return { record, replace }
  }
  return { session, before, decode, previous, revision }
}

test('saving between replacement, undo and redo changes the deletion list and materializes the matching bytes', async () => {
  const { session, previous, revision, decode } = await loadDancer()
  const { record, replace } = await revision(10)
  const expectRevision = async (expected: typeof record, removed: string) => {
    const state = session.getState()
    expect(state.assetCatalog.assets[asset]).toEqual(expected)
    expect(await sha256Hex(state.assetBlobs[expected.path]!)).toBe(expected.sha256)
    expect(state.assetBlobs[removed]).toBeUndefined()
    expect(session.getDeletedAssetPaths()).toEqual([removed])
    expect((await decode(state)).frames).toHaveLength(10)
  }
  expect(session.dispatch(replace())).toBe(true)
  await expectRevision(record, previous.path)
  session.markSaved()
  expect(session.undo()).toBe(true)
  await expectRevision(previous, record.path)
  session.markSaved()
  expect(session.redo()).toBe(true)
  await expectRevision(record, previous.path)
})

test('shrinking a player source needs a complete, current repair of the same profile type', async () => {
  const { session, before, revision, decode } = await loadDancer()
  const { record, replace } = await revision(9)
  const consumerSnapshots = { [id]: { profile: playerProfile() } }
  const repairs = { [id]: { profile: playerProfile({ attackStrike: 8 }) } }
  const candidates = [
    [replace(), '不得减少有效帧'],
    [replace({ repairs }), '缩帧需使用显式 ABI 修复事务'],
    [replace({ repairs: {}, consumerSnapshots }), '必须显式修复全部'],
    [replace({ repairs, consumerSnapshots: repairs }), 'profile 已变化'],
    [replace({ repairs: consumerSnapshots, consumerSnapshots }), '需要 10 帧，资源实际只有 9 帧'],
    [
      replace({ repairs: { [id]: { profile: { kind: 'summon' } } }, consumerSnapshots }),
      '不得改变消费者 dancer 的 profile 类型',
    ],
  ] as const
  for (const [command, reason] of candidates) {
    expect(() => session.dispatch(command)).toThrow(reason)
    expect(session.getState()).toBe(before)
    expect(session.canUndo()).toBe(false)
  }
  expect(session.dispatch(replace({ consumerSnapshots, repairs }))).toBe(true)
  expect(session.getState().battleSprites.find((entry) => entry.id === id)?.profile).toEqual(
    playerProfile({ attackStrike: 8 }),
  )
  expect(session.getState().assetCatalog.assets[asset]).toEqual(record)
  expect((await decode(session.getState())).frames).toHaveLength(9)
  assertProjectSaveValid(session.getState())
  expect(session.undo()).toBe(true)
  expect(session.getState().battleSprites).toEqual(before.battleSprites)
  expect((await decode(session.getState())).frames).toHaveLength(10)
})
