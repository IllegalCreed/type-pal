# EDITOR-ENTITY-PAGE-ACTION-1 — 实体页预制动作的作者归属

Status: done
Phase: phase2
Owner: Codex
Coding Owner: Codex
Last reviewed: 2026-11-30
Template: task-card-v1 / 1.0.0
Visual Verification Timing: functional

## 目标

实体检查器设置的预制动作即时进入所选实体页，保存、重开和撤销读取同一作者状态。实体没有页时，第一次设置动作创建一个默认页。

## 范围

在 `codex/code-quality-94-102` 修实体检查器、当前脚本会话的页命令、场景合并投影和对应验证。既有实体页 schema、游戏运行器、存档、剧情及静态初态仍由各自入口维护。当前活跃 E2E 候选无这些路径的写入。固定旧证据归[上一批治理卡](QUALITY-EDITOR-MAP-WORKSPACES-1.md#留审处置)。

## 前提与证据

第一阶段和 SDLPal 没有本项目作者实体页及编辑器保存合同。第二阶段以 `author-script-core.ts` 的 `checkBaseEntityPages` 及 `validateAuthorScenes` 为准，页有独立 ID 和 label，存在页时 `initialPage` 指向其中一页。`App.tsx` 的实体检查器原来写主会话，`script-editor-projection.ts` 的 `mergeEntityShell` 只把主会话的首项动画覆盖给作者初始页。两条正式反例通过真实 App 勾选动作，用 `captureEditorSaveSnapshot`、`serializeEditorSaveSnapshot` 和 `openLocalProject` 重开独立目录。已有第二页与无页两个输入都能显示动作，重开的对应动画均为 `undefined`。保留执行 `scene-page-actions-save-red`，修复前 Git 基点为 `2b4e8bb72`。

## 验收

现行第二页按稳定 ID 修改，其他页内容不变。无页时创建一份符合当前格式的默认页和唯一初始指向。一个动作只生成一笔可撤销历史。核正式保存／重开和引用投影，旧无效的首项合并断言改为核页所有权。

## 状态与交接

2026-11-30 用户裁决首次设置动作时自动建立默认页。Codex build allowed，采用脚本会话已有的页数据和历史；当前受影响的编辑器源码、定向测试及[架构说明](../../phase2/specs/editor-architecture.md#地图资源与可撤销编辑)在同一治理窗口验收。

2026-11-30 现有页、无页默认和撤销均由 App 实际入口验证，已随本窗通过集中本地质量门。[父卡回执](QUALITY-EDITOR-PROJECT-AUTHORING-1.md#质量门与交接)
