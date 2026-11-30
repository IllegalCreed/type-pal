# EDITOR-ITEM-REFERENCE-FORM-CONTEXT-1 — 物品脚本与装备引用表单

Status: done
Phase: phase2
Owner: Codex
Coding Owner: Codex
Last reviewed: 2026-12-01
Template: task-card-v1 / 1.0.0

## 目标

物品私有脚本的开战表单显示工程实际登记的战场。装备形象的空覆写显示为不覆写。

## 范围

`packages/editor/src/ui/ItemTab.tsx` 的私有脚本编辑上下文和装备形象映射。脚本、装备数据及保存均按现行合同。表单组件和活跃 E2E 命令定义供只读复核。

## 前提与证据

合法工程用真实 loader 和作者投影打开。私有脚本的 `startBattle` 明确引用已登记战场 0，「开战指令战场」显示「战场 #0（缺失）」。 `ScriptEditor.tsx` 从可选上下文读取工程战场表，ItemTab 已接收该表，但没有传入。

同一入口加载实际登记的合法角色 `constructor`。装备的 `byActor` 是空映射，选择器显示「当前引用缺失」并产生 React 无效子项诊断。读取继承属性时错误返回了内置函数。两条正式红例在父卡执行归档的 `editor-item-context-formal-red`，首轮壳夹具不完整的失败保留在 `editor-item-context-probe`。

## 验收

战场表从当前工程传到实际命令编辑，已登记引用显示实际名称，确认编辑保留有效作者值。无装备覆写的真实角色显示「不覆写」，选择已登记形象后显示真实值并通过保存预检。核正式红绿和 React 诊断。

## 状态与交接

2026-11-30 用户批准修复两处并验证保存。Codex build allowed。父卡为 [编辑器项目引用与作者数据治理](QUALITY-EDITOR-REFERENCE-INDEX-1.md)。

实际表单把已登记的战场 0 改为 6，并在正式保存重开后保留。合法同名角色空表显示「不覆写」，选定形象后保存重开保留实际配置。51 项定向回归及 Editor 类型检查零诊断，完整回执由父卡持有。
