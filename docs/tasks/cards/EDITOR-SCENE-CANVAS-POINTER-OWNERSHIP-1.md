# EDITOR-SCENE-CANVAS-POINTER-OWNERSHIP-1 — 场景画布拖动提交归属

Status: done
Phase: phase2
Owner: Codex
Coding Owner: Codex
Last reviewed: 2026-11-30
Template: task-card-v1 / 1.0.0
Visual Verification Timing: functional

## 目标

明确场景画布拖动、取消与作者历史提交由哪次指针交互持有。先定清用户可观察的多触点行为。

## 范围

限定 `SceneCanvas.tsx` 和场景画布专测。公共脚本、剧情数据、初态宿主与保存格式沿原任务边界。相关现行合同见[编辑器架构](../../phase2/specs/editor-architecture.md#地图资源与可撤销编辑)。

## 前提与证据

在 `origin/main` 为 `d9a4bd900` 的隔离治理树，用合法 blank 工程、真实素材解码、场景画布与 `UpdateSceneCommand` 复现。第一触点拖默认落点，第二触点在画布按下并先松开，作者会话已经把落点从 `(12,0)` 改为 `(13,1)`。四条相邻真实工作流仍通过。保存原失败身份与 stderr，待[父卡](QUALITY-EDITOR-MAP-WORKSPACES-1.md)集中归档。根因是按下、拖动和结束未携带同一个 `pointerId`，旧事件可以消费当前手势。

## 验收

按用户裁决核第一触点写入一次、第二触点结束零写，完成后一次撤销恢复。相邻实体、默认与命名落点、拖动取消、空白平移和放置入口回归。记录用户可达的触屏交互与合成输入的边界。

## 状态与交接

2026-11-30 Codex 首次留审时保留正式失败反例。场景产品实现待裁决，地图工作台和无冲突的测试组织继续推进。

2026-11-30 拖动、放置和平移均校验发起触点。相邻 17 项通过，三个业务失败保留于后继窗口。 [后继定向回执](QUALITY-EDITOR-PROJECT-AUTHORING-1.md#留审验收)。
