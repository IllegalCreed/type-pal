# EDITOR-ITEM-USE-SUMMARY-IDENTITY-1 — 物品使用效果摘要行身份

Status: done
Phase: phase2
Owner: Codex
Coding Owner: Codex
Last reviewed: 2026-12-01
Template: task-card-v1 / 1.0.0

## 目标

物品右侧摘要按作者效果顺序显示，每个效果保留一行。两条同名效果仍分别展示。

## 范围

`packages/editor/src/ui/ItemTab.tsx` 的只读摘要列表，以及真实物品编辑器的回归。其余物品职责归[引用与作者数据治理](QUALITY-EDITOR-REFERENCE-INDEX-1.md)。

## 前提与证据

[第二阶段作者集合合同](../../phase2/specs/editor-architecture.md#有序作者集合与效果链ed-reorder-drag-12026-08-26)允许有序链中的重复值。真实项目加载并挂载物品工作台时，两条「回复体力」产生 React 重复键诊断。通过实际选择器把第一条改为「复活」，正式红例收到三行，期望两行。错误由摘要使用显示文字作列表键引起。原件为父卡执行归档中的 `editor-item-summary-duplicate-red`。

## 验收

核合法重复效果、改类后的两行及顺序、真实会话中的两个效果和确定的数值。相邻物品效果、物品专测与设计系统测试诊断清零，再随父卡运行统一门。

## 状态与交接

2026-11-30 用户批准修复摘要，每个实际效果显示一行。Codex build allowed。

真实物品工作台中的红例呈现三行，恢复后两行按当前链顺序显示。随后 121 项相邻通过，React 重复键诊断清零；集中门实跑见父卡。
