# EDITOR-MAP-POINTER-OWNERSHIP-1 — 地图涂改的指针归属

Status: draft
Phase: phase2
Owner: Codex
Last reviewed: 2026-11-29
Template: task-card-v1 / 1.0.0
Visual Verification Timing: functional

## 目标

一笔地图涂改需要明确的发起指针和完成条件。当前地图工作台在另一根手指抬起时会提前提交。

## 范围

从 `MapMode` 的真实画布事件到指针会话及编辑命令提交，先核普通绘制、碰撞涂改和相邻组内编辑。

## 前提与证据

MapMode 的碰撞工具经过真实画布事件、指针会话及编辑命令。在合法地图上，触点 4 开始涂改时 revision 为 0。触点 9 按下再抬起时，触点 4 仍在场，revision 已变为 1。正式回归只在该断言失败，同一文件原 74 项通过。触点隔离已有本地失败原件，待集中封板时由 [当前治理窗口](QUALITY-EDITOR-CATALOG-RECIPES-1.md) 引用。

选区分支已保存 pointerId。普通绘制和平移的完成条件仍只看手势是否激活。需要分别核实际画布的取消、丢失 capture、重入和工具切换。

## 验收

验收核原失败断言、正确触点放手后的唯一一笔编辑、取消零写，以及普通鼠标和组内绘制。建议由本次发起的指针完成或取消自己的绘制。

## 状态与交接

本卡为 draft，交互取舍等待用户裁决。获准后由单一 Owner 接续正式回归。
