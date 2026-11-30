# EDITOR-SCENE-SAVE-MERGE-1 — 场景保存保持作者操作

Status: done
Phase: phase2
Owner: Codex
Coding Owner: Codex
Last reviewed: 2026-11-30
Template: task-card-v1 / 1.0.0

## 目标

按现行作者会话的职责保存场景。删除场景脚本或战败脚本后重开仍应体现删除；修改胜利和逃跑策略后重开应采用当前编辑结果。

## 范围

`script-editor-projection.ts` 的作者场景合并、保存／重开回归和受影响现行规范。基点为 `48c07fbf8`，仅在 `codex/code-quality-94-102` 交付。当前 E2E 候选持有的剧情、脚本运行器、资产及文件格式归各自 Owner。

## 前提与证据

SDLPal 和第一阶段没有第二阶段编辑器的两个作者会话及保存投影。`DeleteSceneHookCommand` 删除最后一条变体时移除整个 hooks，`SetEntityHostileOnLoseCommand` 在清空时删除 onLose。场景检查器通过 `UpdateEntityCommand` 写 `onVictory`／`onPlayerFlee`。正式保存消费双会话快照。原投影保留旧 shell hooks，并从脚本快照回填本应由场景检查器持有的两项策略。缺省的作者 onLose 也会借 shell 重新出现。

带真实战场、敌队、页面及作者命令的工程已通过正式装载。独立序列化和重开 3 项失败，8 项物品保存合同通过。失败集中在恢复了旧 hooks、旧脚本和旧策略三处业务断言。保留 `author-merge-ownership-red` 原件及反例补丁。源路径可通过用户操作中的三条命令、`serializeEditorSaveSnapshot` 与 `mergeEditorProjectionWithCurrentAuthorState` 追到持久结果。

## 验收

删除与更新按各自会话归属合入作者文件。验证目录重开、缺省字段、脚本及普通策略独立、必要撤销和相邻项目保存／引用回归。保留既有 schema 与运行规则。

## 状态与交接

2026-11-30 Codex 已复现三项并保留红例，用户裁决保留三类编辑结果。Codex build allowed，主会话持有胜利和逃跑策略，脚本会话持有场景脚本和既有敌对实体的战败脚本。

2026-11-30 三条原业务失败均恢复。正式保存重开、相邻引用与界面共 64 项零诊断。 [后继定向回执](QUALITY-EDITOR-PROJECT-AUTHORING-1.md#留审验收)。
