# EDITOR-MAP-PATCH-VALUE-DOMAIN-1 — 地图选区修改的整数边界

Status: review
Phase: phase2
Owner: Codex
Coding Owner: Codex
Last reviewed: 2026-11-29
Template: task-card-v1 / 1.0.0

## 目标

地图编辑在提交历史前拒绝超出已发布地图数值范围的修改，并按现有工作台错误通道报告。

## 范围

`map-patch.ts` 的瓦片、实例高度与碰撞值预检及对应专测。沿 MapMode 和现有 `EditSession` 调用核回归。以 Content 已生效的非负安全整数约束为准。

## 前提与证据

基点 `1448e9dfe` 的 `prepareProjectMapPatch` 可接受三类超出安全范围的数值。Reforge 瓦片写入已拒绝这样的 tileId，保存校验对三类值均拒绝。选区碰撞输入经 `MapMode` 调用可进入历史事务。

## 验收

先保留三类输入的失败判据，并用真实编辑会话证明原图、脏状态和待重做操作在拒绝时保持一致。相邻合法值、归属和结构操作继续核验。

## 状态与交接

2026-11-29 用户批准应用前拒绝并保留历史。Codex build allowed。已有错误由 `MapMode.dispatchMapPatch` 按结构化 issue 报告。执行原件归[地图命令治理窗口](QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md)。

候选 `cac485278` 使用既有地图保存的精确整数范围。三类无效值和编辑会话重做保护共四红，在相邻 7 套 134 项全部转绿。合法修改仍验证视觉、碰撞、恢复及组合归属。后继测试按输入验证和实际历史拆开，见[验收原件入口](QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#定向验收与下一片)。
