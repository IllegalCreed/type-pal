# EDITOR-REFERENCE-LARGE-BUCKET-1 — 作者引用索引的大型分桶

Status: review
Phase: phase2
Owner: Codex
Coding Owner: Codex
Last reviewed: 2026-11-30
Template: task-card-v1 / 1.0.0

## 目标

核实合法作者数据能否建立引用索引，保留同一目标的各个引用位置及次序。

## 范围

`project-reference.ts` 的快照分桶写入和 `project-reference-large-stock.test.ts`。作者文件、存档和 Worker 元组均沿用现行格式。其它引用类型和索引结构治理归父卡。

## 前提与证据

当前作者商店允许保序与重复货单项，其输入检查在 `packages/content/src/shop.ts:15`，来源合同见[统一工程引用与商店生命周期](../../phase2/specs/editor-architecture.md#统一工程引用边与安全删除地基ed-32026-09-05-done)。本问题属于第二阶段作者工具的索引构建，第一阶段机制及原盘对照不适用。

正式 `loadCurrentProjectFrom` 接受 160,000 个同物品货单位置。`collectCurrentProjectReferenceIndex` 走实际适配器，构建器在 `project-reference.ts:1221` 把完整分桶展开为单次函数参数，报 `RangeError`。正式单红 `editor-large-stock-formal-red` 的业务断言与因果堆栈都已保存。失败发生在构建期，目标查询与 UI 异常处理还未执行。普通作者工程是否达到此规模未核证。

## 验收

保持同一分桶的编号与追加顺序，避免函数实参上限。原反例核总数和每个位置，另核索引祖先和删除范围、PAL 项目及 Editor 类型。

## 状态与交接

2026-11-30 用户批准修复并保留每个位置。Codex build allowed。独立的引用组织和其余专测继续从[父卡](QUALITY-EDITOR-REFERENCE-INDEX-1.md)推进。

正式回归恢复通过，逐项核对 160,000 个货单位置。含 PAL、物品和索引专测的相邻回归共 35 项通过，诊断为 0。旧分桶排序与元组布局沿用现行逻辑。集中门随父卡执行。
