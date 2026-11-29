# EDITOR-BATTLEFIELD-PREVIEW-REVISION-1 — 战场背景预览的编辑资源归属

Status: review
Phase: phase2
Owner: Codex
Coding Owner: Codex
Last reviewed: 2026-11-29
Template: task-card-v1 / 1.0.0
Visual Verification Timing: functional

## 目标

让战场背景大预览读取选择器已经认可的当前作者资源。

## 范围

`App` 通过 `ConnectedDataMode` 和 `DataMode` 分别传入项目打开时的 `AssetBase` 与随编辑会话读取的 `EditorAssetReader`。基点 `c08133c30` 的战场工作台中，选择器使用后者，大预览沿前者读取。

## 前提与证据

在基点的空白作者工程中，通过生产命令登记一张 320×200 RGBA PNG，灰度 41 提供原反例样本。合法作者路径、资源表、字节摘要及保存校验均通过，实际选择控件也写入了正确的背景 ID。大预览报“catalog 无此记录”。同一张图预先登记在项目中时，像素检查通过。该红例与对照见[留审归档](../evidence/QUALITY-EDITOR-NAVIGATION-MAP-REVIEWS-1.tar.gz)。

首轮复现把作者记录写到 assets/runtime，未满足作者资产规则。该原件保留作夹具勘误，结论取重新建立的合法用例。

## 验收

沿实际编辑资源读取边界核当前资产、同一 ID 的待保存替换和撤销、切换清除与迟到结果。保留正式失败及恢复结果。

## 状态与交接

2026-11-29 Codex build allowed。修复前，同一合法新导入的图已由旁边的选择器直接消费，大预览报旧目录缺项，正式回归一红、相邻 21 项绿。范围限战场大预览、合法资源夹具与相邻专测。沿用当前作者资源和现有 Reforge 像素解码合同。

修后 26 项通过，含新导入、同 ID 替换和撤销，实际 320×200 画布核标准色表两个不同 RGB。首轮修后断言用了空白工程两个补黑索引，已更换为种子色表有区分度的索引，失败原件保留。选黑底清空及磁盘缺失后的编辑回归继续通过。预览 effect 在切换时清除画面并使旧加载失效。完整原件与集中门见[留审收口](QUALITY-EDITOR-NAVIGATION-MAP-REVIEWS-1.md#定向门与交接)。
