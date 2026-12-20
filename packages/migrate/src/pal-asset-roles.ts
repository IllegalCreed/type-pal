import {
  type ManifestAssetConfig,
  palMusicAssetId,
  palSoundAssetId,
  palVideoAssetId,
} from '@type-pal/content'

const PAL_AUDIO_ROLES = {
  'audio.midiSoundfont': 'soundfont.default',
  'audio.defaultBattleMusic': palMusicAssetId(37),
  'audio.defeatMusic': palMusicAssetId(1),
  // SDL PAL_BattleWon 在不可逃战胜利结算时选择 002；升级屏随后沿用当前播放曲，
  // 没有独立的 levelUp 音乐 role，故保留现有稳定 role 名。
  'audio.bossVictoryMusic': palMusicAssetId(2),
  'audio.normalVictoryMusic': palMusicAssetId(3),
  'audio.openingMenuMusic': palMusicAssetId(4),
} as const satisfies ManifestAssetConfig['roles']

const PAL_SOUND_ROLES = {
  'audio.battleItemUseSound': palSoundAssetId(28),
  'audio.battleCoopCastSound': palSoundAssetId(29),
  'audio.battleEscapeSound': palSoundAssetId(45),
  'audio.battleEnemyTransformSound': palSoundAssetId(47),
  'audio.battleEnemySummonSound': palSoundAssetId(212),
} as const satisfies ManifestAssetConfig['roles']

export const PAL_ASSET_ROLES = {
  ...PAL_AUDIO_ROLES,
  ...PAL_SOUND_ROLES,
  'video.startupTrademark': palVideoAssetId(1),
  'video.startupSplash': palVideoAssetId(2),
  'visual.standardColorTable': 'color.project-standard',
} as const satisfies ManifestAssetConfig['roles']
