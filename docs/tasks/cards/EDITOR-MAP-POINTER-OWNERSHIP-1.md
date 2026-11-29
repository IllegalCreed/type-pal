# EDITOR-MAP-POINTER-OWNERSHIP-1 — 地图涂改的指针归属

Status: review
Phase: phase2
Owner: Codex
Coding Owner: Codex
Last reviewed: 2026-11-29
Template: task-card-v1 / 1.0.0
Visual Verification Timing: functional

## 目标

一笔地图涂改需要明确的发起指针和完成条件，避免另一根手指抬起时提前提交。

## 范围

从 `MapMode` 的真实画布事件到指针会话及编辑命令提交，先核普通绘制、碰撞涂改和相邻组内编辑。

## 前提与证据

在基点 `c08133c30` 上，MapMode 的碰撞工具经过真实画布事件、指针会话及编辑命令。在合法地图上，触点 4 开始涂改时 revision 为 0。触点 9 按下再抬起时，触点 4 仍在场，revision 已变为 1。正式回归只在该断言失败，同一文件原 74 项通过。原始失败由[留审归档](../evidence/QUALITY-EDITOR-NAVIGATION-MAP-REVIEWS-1.tar.gz)的 `runs/map-owner-red` 恢复。

修复前的选区分支已保存 pointerId，普通绘制和平移的完成条件只看手势是否激活。修复以此前已有的选区归属为参考，验收覆盖实际画布的取消、捕获和工具切换。

## 验收

验收核原失败断言、正确触点放手后的唯一一笔编辑、取消零写，以及普通鼠标和组内绘制。建议由本次发起的指针完成或取消自己的绘制。

## 状态与交接

2026-11-29 Codex build allowed。现行单次手势事务和同页选区已有明确的发起指针。真实画布反例复验为指定一项红、原有 74 项绿。将既有归属延伸到绘制和平移，完成及取消只消费本次发起指针。写入限于本会话、画布接线及相邻正式测试。

候选在同页完成触点隔离测试，发起指针放手后提交唯一一笔碰撞编辑。相邻原测试补齐松手事件并保留锁层、候选去重和只读选择判据。现行地图报告的引用已[绑定到固定 Git 源码](../evidence/EDITOR-MAP-POINTER-OWNERSHIP-1-source-binding.md)，集中门随[留审收口](QUALITY-EDITOR-NAVIGATION-MAP-REVIEWS-1.md#定向门与交接)进入下一窗口。
