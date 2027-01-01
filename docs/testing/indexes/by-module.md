# 测试文档索引：模块/功能

Status: current
Owner: Codex（新增索引与 producer 治理维护职责）
Last reviewed: 2026-10-16
Template: governance-index-v1 / 1.0.0

## 目的

按工程域/模块组合查功能报告，区分不同工程域中名称相近的职责。

## 范围

当前 37 个 domain/module 组、38 个唯一 ID：cross-phase/battle-foundation 1；cross-phase/script-corrections 1；e2e/baihe-arrival 1；e2e/baihe-ingredients 1；e2e/baihe-prescription 1；e2e/baihe-recovery 1；e2e/baihe-return 1；e2e/capital 1；e2e/cross-stage-audit 1；e2e/cross-stage-contract 1；e2e/doctor-and-boat 1；e2e/fairy-island-maze 1；e2e/fairy-island-pool 1；e2e/guiyin 1；e2e/inn-departure 1；e2e/inn-guests-and-reward 1；e2e/island-entrance 1；e2e/jade-gate 1；e2e/meal-and-gift 1；e2e/miao 1；e2e/mountain 1；e2e/route-planning 1；e2e/shrimp-errand-and-news 1；e2e/shushan 1；e2e/stairs-and-kitchen-handoff 1；e2e/story-opening 1；e2e/water-moon-palace 1；e2e/yangzhou 1；editor/commands 1；editor/map 1；ops/testing-governance 1；phase1-runtime/control-rotation 1；phase1-runtime/dependencies 1；runtime/battle 2；runtime/menu 1；runtime/scene 1；runtime/world 1。同组多篇仍是不同稳定 ID。

## 当前状态

组合键来自 catalog 字段，不从路径补推。同组报告不自动合并真源，也不等于重复执行；业务结论仍取各自 canonical。

页面 current 仅指导航投影有效；行的出版状态、历史验收与本轮深审分开。原视图没有文档级 Owner 或审查日期，上方责任是本次新增治理职责。
2026-10-16 只记录当时索引规则、来源与导航语义的审查；重新生成不会续期日期，也不授予变化后的正文或下游报告新的审查、runtime/E2E/视觉/coverage 信用。

## 入口与责任

下游按组合键查报告，维护者在 catalog 解释模块边界；例如 battle 的多条记录按 ID 保留，不用标题去重或创造产品取舍。
本页由 [generate-testing-index.mjs](../../../scripts/docs/generate-testing-index.mjs) 生成，不能手工维护派生行；人工总入口是 [README](README.md)。

### cross-phase/battle-foundation

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| q2-battle-foundation | [Q2 首批正常战斗入口与对照闭环](../domains/cross-phase/battle-foundation/report.md) | verified | Codex |


### cross-phase/script-corrections

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| game-script-corrections | [两阶段脚本纠错与持久入口回归](../domains/cross-phase/script-corrections/report.md) | active | Codex |


### e2e/baihe-arrival

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| e2e-037 | [隐龙窟外到白河村](../e2e/stages/037-baihe-arrival/report.md) | verified | Codex |


### e2e/baihe-ingredients

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| e2e-039 | [白河村采药与炼丹](../e2e/stages/039-baihe-ingredients/report.md) | verified | Codex |


### e2e/baihe-prescription

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| e2e-038 | [韩家求医与分头找药](../e2e/stages/038-baihe-prescription/report.md) | verified | Codex |


### e2e/baihe-recovery

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| e2e-040 | [韩家服药与玉佛寺线索](../e2e/stages/040-baihe-recovery/report.md) | verified | Codex |


### e2e/baihe-return

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| e2e-042-052 | [玉佛寺、将军冢与赤鬼王战后回村](../e2e/stages/042-052-baihe-return/report.md) | verified | Codex |


### e2e/capital

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| e2e-097-120 | [京城蝶恋](../e2e/stages/097-120-capital/report.md) | verified | Codex |


### e2e/cross-stage-audit

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| e2e-common-issues | [001–005 共性问题族](../e2e/cross-stage/common-issues.md) | current | Codex |


### e2e/cross-stage-contract

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| e2e-contract | [两阶段 E2E 与录像合同](../e2e/contract.md) | current | Codex |


### e2e/doctor-and-boat

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| e2e-006 | [006 求药、出海与仙灵岛入口](../e2e/stages/006-doctor-boat/report.md) | rework | Codex |


### e2e/fairy-island-maze

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| e2e-008 | [008 仙灵岛迷宫与桃花林入口](../e2e/stages/008-fairy-island-maze/report.md) | verified | Codex |


### e2e/fairy-island-pool

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| e2e-009 | [009 桃花林采药与池塘初遇](../e2e/stages/009-fairy-island-pool/report.md) | verified | Codex |


### e2e/guiyin

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| e2e-053-065 | [鬼阴山、鬼阴坛与扬州城外](../e2e/stages/053-065-guiyin/report.md) | verified | Codex |


### e2e/inn-departure

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| e2e-023 | [客栈夜话与赴苗疆托付](../e2e/stages/023-inn-departure/report.md) | verified | Codex |


### e2e/inn-guests-and-reward

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| e2e-002 | [002 客栈住客与赏银](../e2e/stages/002-inn-guests-and-reward/report.md) | verified | Codex |


### e2e/island-entrance

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| e2e-007 | [007 从仙灵岛码头到迷宫入口](../e2e/stages/007-island-entrance/report.md) | verified | Codex |


### e2e/jade-gate

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| e2e-041 | [白河村问路与玉佛寺山门](../e2e/stages/041-jade-gate/report.md) | verified | Codex |


### e2e/meal-and-gift

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| e2e-004 | [004 端菜、赠酒与道士离场](../e2e/stages/004-meal/report.md) | verified | Codex |


### e2e/miao

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| e2e-158-242 | [苗疆寻药](../e2e/stages/158-242-miao/report.md) | verified | Codex |


### e2e/mountain

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| e2e-082-096 | [蛤蟆山惊变](../e2e/stages/082-096-mountain/report.md) | verified | Codex |


### e2e/route-planning

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| e2e-route | [双阶段快速通关路线方案](../e2e/route-proposal.md) | proposal | Codex |


### e2e/shrimp-errand-and-news

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| e2e-005 | [005 买虾、报信与返程](../e2e/stages/005-shrimp/report.md) | verified | Codex |


### e2e/shushan

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| e2e-121-157 | [蜀山与锁妖塔](../e2e/stages/121-157-shushan/report.md) | verified | Codex |


### e2e/stairs-and-kitchen-handoff

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| e2e-003 | [003 下楼、道士与厨房交代](../e2e/stages/003-kitchen/report.md) | verified | Codex |


### e2e/story-opening

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| e2e-001 | [001 开场](../e2e/stages/001-opening/report.md) | verified | Codex |


### e2e/water-moon-palace

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| e2e-010 | [010 水月宫取苗刀与紫金丹](../e2e/stages/010-water-moon-palace/report.md) | verified | Codex |


### e2e/yangzhou

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| e2e-066-081 | [扬州擒贼](../e2e/stages/066-081-yangzhou/report.md) | verified | Codex |


### editor/commands

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| editor-command-form-families | [编辑器命令表单族所有权](../domains/editor/commands/command-form-families/report.md) | current | Codex |


### editor/map

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| editor-map-workspace-sessions | [编辑器地图工作区会话所有权](../domains/editor/map/map-workspace-sessions/report.md) | current | Codex |


### ops/testing-governance

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| legacy-flat-audit | [Legacy flat 内容深审总账](../domains/ops/testing-governance/legacy-flat-audit.md) | current | Codex |


### phase1-runtime/control-rotation

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| game-input-rotation | [第一阶段可选45°方向控制回归](../domains/phase1-runtime/control-rotation/report.md) | verified | Codex |


### phase1-runtime/dependencies

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| phase1-dependency-ownership | [第一阶段依赖所有权拆分](../domains/phase1-runtime/dependencies/dependency-ownership/report.md) | current | Codex |


### runtime/battle

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| runtime-battle-host | [战斗宿主启动、取消与世界提交](../domains/runtime/battle/battle-host/report.md) | current | Codex |
| runtime-battle-session-owners | [战斗会话 readiness、结算与指令选择](../domains/runtime/battle/battle-session-owners/report.md) | current | Codex |


### runtime/menu

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| reforge-menu-session | [Reforge 菜单与物品会话所有权](../domains/runtime/menu/menu-session/report.md) | current | Codex |


### runtime/scene

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| runtime-active-scene | [活动场景资源与镜头所有权](../domains/runtime/scene/active-scene/report.md) | current | Codex |


### runtime/world

| ID | 文档 | 状态 | Owner |
|---|---|---|---|
| runtime-world-owners | [世界移动提交与绘制状态所有权](../domains/runtime/world/world-runtime/report.md) | current | Codex |

## 证据与下一步

业务来源为 [catalog.json](../catalog.json)；原始报告、SHA、输入、oracle 与执行证据须继续沿目标正文回读，不能由本索引补证。
模板与源保真边界见 [L 冻结设计](../../phase-governance/reviews/20261016-testing-index-design.md)。本轮只替换同路径索引版式，不 supersede 下游报告或其历史结论。
缺来源、成员或链接不一致、重生成丢章节时停止接收；先在对应事实源解释并审查变更，再运行公开生成命令及完整文档门。真实语义 scope 改变须新审查和 review 记录，不能刷日期或 SHA 代替核读。
