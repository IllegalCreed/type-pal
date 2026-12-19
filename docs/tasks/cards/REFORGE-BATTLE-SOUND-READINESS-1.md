# REFORGE-BATTLE-SOUND-READINESS-1 — 战斗单回合音效准备上限

Status: draft
Phase: phase2
Owner: Codex
Coding Owner: 未分派
Last reviewed: 2026-12-19
Template: task-card-v1 / 1.0.0

## 目标

在不改变出招、随机序列、音画时序或解码上限的前提下，查清五人、六人队伍的回合音效驻留需求。范围为 Reforge，起点为 `722323eb4`。

## 前提与证据

[初始状态迁移卡](../archive/done/ARCH-ENTRY-ACTOR-SEED-1-entry-actor-initial-state.md)已登记 72、74 两个高于 64 的估算上界。其后 `e9a960647` 将召唤音效 sound.pal.212 加入工程。复核见[本轮实测](QUALITY-REFORGE-EXECUTION-1.md#场景对白和声音审计)。入口上限与回合上限分开，超限时 SfxPlayer.prepare 在读取和解码前拒绝，BattleTurnReadinessGate 将预算错误视为致命错误。

## 范围

现行 PAL 作者数据、collectBattleBaseSounds、collectTurnActionSounds、BattleLaunchPreparation、BattleSession 和播放器的真实持有路径。参考[原音效合同](../archive/done/A7-1-sfx-asset-closure.md)。编辑器试打最多三名成员，不能作为正常游戏的队伍规模依据。禁止扩大缓存、吞错误、跳过挂帧音效或删除预算判据。

## 验收

从正式战斗选择进入，验证正常队伍和作者可构造的大队伍。逐项确认本回合必须同时驻留的声音、演出期间的变身召唤和毒触发，保留各阶段失败与恢复证据。实施前确认产品取舍和写入范围，行为变更先留正式失败回归。

## 状态与交接

当前只核到音效集合和播放器。用 team-313 及作者表序的前三、五、六个战斗角色，按初始及成长技能生成组合。current-pal-read 的三个去重集合大小分别为 60、70、71。后两组触发 SfxReadinessBudgetError。尚未证明正常故事可达、所有技能当时可选或菜单可提交这些组合，不据此断言剧情卡死。无产品实施授权。

用户裁决为独立立项，保留超限报错。复核命令为 `pnpm --filter @type-pal/reforge audit:sfx-readiness`。当前正式审计对五人与六人分别报出 73、75，退出 1。它们是分项上界之和，和实际去重样本分开使用。不得以命令校准替代这张卡的验收。
