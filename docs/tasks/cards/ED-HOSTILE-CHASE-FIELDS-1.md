# ED-HOSTILE-CHASE-FIELDS-1 — 明雷追逐参数与保存校验

Status: done
Phase: phase2
Owner: Codex
Coding Owner: Codex
Last reviewed: 2026-12-20
Template: task-card-v1 / 1.0.0

## 目标

让场景检查器沿用当前追逐范围和速度的取值约束。

## 范围

[前批](QUALITY-PAL-SCRIPT-HOSTS-1.md)的 App 实体检查器和专测。不改工程文件、追逐逻辑与保存校验。

## 前提与证据

app-chase-persist 从已通过加载的本地工程启用追逐，分别输入范围 −1、速度 0。主会话接受后，两个样本分别在 serializeEditorSaveSnapshot 的场景校验中因 range、speed 被拒绝。对照 [checkChase](../../../packages/content/src/runtime-scene.ts) 和 [保存前检查](../../../packages/editor/src/core/project-save-validation.ts)，范围必须是非负有限数，速度必须是正有限数。

## 验收

拒绝无效值后保留原值和撤销历史，合法的零范围与小数速度可保存重开。核对正向编辑、取消追逐和撤销。

## 状态与交接

### 前批取证时点

输入行为待裁定。错误在保存前拦截，未观测到无效文件落盘。

### 本批执行

用户已裁定。输入时拒绝无效范围和速度，保留原值和历史。Codex 复核调用和隔离证据，build allowed。

定向验收及复验入口见[重导批次的检查器和面板](QUALITY-PAL-REIMPORT-1.md#检查器和面板)。

本次范围已核。统一检查及证据边界见[本批验收](QUALITY-PAL-REIMPORT-1.md#本批验收)。
