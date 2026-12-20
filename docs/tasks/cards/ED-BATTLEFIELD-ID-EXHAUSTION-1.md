# ED-BATTLEFIELD-ID-EXHAUSTION-1 — 战场建议编号耗尽

Status: draft
Phase: phase2
Owner: Codex
Coding Owner: 未分派
Last reviewed: 2026-12-20
Template: task-card-v1 / 1.0.0

## 目标

让含有最大安全整数编号的合法战场表仍能打开和编辑，保留编号唯一性和超限拒绝。

## 范围

[本批](QUALITY-PAL-SCRIPT-HOSTS-1.md) 的 BattleFieldTab 和工作台专测，不变更编号格式和已登记的编号。

## 前提与证据

[战场作者工作台](../../phase2/guides/battlefield-authoring.md) 允许非负安全整数，创建前可改建议编号。field-view-red 通过实际工程打开、命令登记和保存检查，正式工作台初次渲染即在 nextBattleFieldId 抛出超限错误。普通 PAL 是否可达未证。

## 验收

能打开、改名和撤销。自动编号超出上限时复制不写历史。新建无法建议编号时的交互待裁定。普通编号和背景共享照常。

## 状态与交接

field-view-red 仅最大编号案例失败。测试入口为 BattleFieldTab.authoring.test.tsx。与大表查最大值的调用栈问题分开。
