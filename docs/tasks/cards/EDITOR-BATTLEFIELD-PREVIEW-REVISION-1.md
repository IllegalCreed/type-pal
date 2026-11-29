# EDITOR-BATTLEFIELD-PREVIEW-REVISION-1 — 战场背景预览的编辑资源归属

Status: draft
Phase: phase2
Owner: Codex
Last reviewed: 2026-11-29
Template: task-card-v1 / 1.0.0
Visual Verification Timing: functional

## 目标

核实战场背景预览与当前编辑资源的读取边界。产品修复需用户裁决。

## 范围

`App` 通过 `ConnectedDataMode` 和 `DataMode` 分别传入项目打开时的 `AssetBase` 与随编辑会话读取的 `EditorAssetReader`。在战场工作台，选择器使用后者，大预览仍沿前者读取。

## 前提与证据

在实际空白作者工程中，通过生产命令登记一张 320×200 RGBA PNG，灰度 41 提供背景样本。合法作者路径、资源表、字节摘要及保存校验均通过，实际选择控件也写入了正确的背景 ID。大预览仍报“catalog 无此记录”。同一张图预先登记在项目中时，像素检查通过。保留这一红一绿两条断言。

首轮复现把作者记录写到 assets/runtime，未满足作者资产规则。该原件保留作夹具勘误，结论取重新建立的合法用例。

## 验收

若获准，沿实际编辑资源读取边界核当前资产、图片加载完成、切换取消与像素清除，保留正式失败及恢复结果。

## 状态与交接

本卡为 draft。反例和归属证据由[当前窗口](QUALITY-EDITOR-CATALOG-RECIPES-1.md#布局与相邻目录)接续，产品修改等待用户裁决。
