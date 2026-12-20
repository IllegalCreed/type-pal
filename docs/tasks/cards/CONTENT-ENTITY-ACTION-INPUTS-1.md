# CONTENT-ENTITY-ACTION-INPUTS-1 — 预制动作在工程读写时的检查

Status: draft
Phase: phase2
Owner: Codex
Coding Owner: 未分派
Last reviewed: 2026-12-20
Template: task-card-v1 / 1.0.0

## 目标

核清页默认动作、播放动作与停止动作在工程入口和运行时的约束。旧投影页的守卫只有测试在调，不能代表作者页已检查。

## 范围

仅 [本批](QUALITY-PAL-SCRIPT-HOSTS-1.md) 的 Content 输入检查、直接用例与相邻验证。保留现有页与指令字段、编辑器交互以及存档格式。

## 前提与证据

基点 84e65b5c5。action-inputs-probe 读全部 294 个场景与 403 条页动作，原有键为 sprite、action、loop、startAtMs。只读副本 s003 的 e69 页 open 经 loadScene 与 EntityActionPlayer.syncBases。原值与 25 毫秒成功，负一毫秒和空动作名在工程入口通过、播放器拒绝，文本 false 原样进入循环字段。checkAuthorCommands 也会接受负起点、循环并等待、文本等待值及数字 reset。

[动作绑定](../../../packages/content/src/sprite.ts) 与[作者校验](../../../packages/content/src/author-script-core.ts)是直接输入依据。[播放器](../../../packages/reforge/src/entity-action-player.ts)拒绝负时间。[恢复预检](../../../packages/reforge/src/runtime-script-preflight.ts)拒绝自动动作同时循环和等待。未据此推断正常 PAL 剧情存在坏配置。

## 验收

按决定先补首轮正式红例，保留默认和显式合法值，检查错误字段与输入不变，再复跑项目加载、保存及动作播放专测。

## 状态与交接

已取证。新增入口拒绝待裁定，投影层与作者层分别记录。
