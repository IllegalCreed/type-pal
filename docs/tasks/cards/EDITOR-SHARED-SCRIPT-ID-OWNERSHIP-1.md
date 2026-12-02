# EDITOR-SHARED-SCRIPT-ID-OWNERSHIP-1 — 共享脚本 ID 的登记判断

Status: done
Phase: phase2
Owner: Codex
Coding Owner: Codex
Last reviewed: 2026-12-02
Template: task-card-v1 / 1.0.0

## 目标

可复用脚本编辑、引用及静态轨迹按作者工程的实际登记判断。

## 范围

已完成现行作者加载器、可复用脚本实际弹窗、会话命令与纯轨迹收集器取证。候选限于查表所有权及对应定向测试。会话对实体行为选择的同类拒绝规则沿现有已登记要求。

## 前提与证据

- [作者脚本格式](../../phase2/specs/script-system.md)使用稳定脚本 ID。当前 `checkScriptId` 允许普通字母命名；`editorObjectTargetMissing` 已使用真实登记判断。
- 通过真实 DataMode 和已加载工程打开新建弹窗，手工输入尚未登记的合法 ID `constructor`。处理结果为重名，草稿未提交。正式用例只在期望新登记处失败。
- 产生差异的实际写点为 `AddSharedScriptCommand.transform`。存在的同名脚本继续触发重名处理。选择、修改或删除的同类路径沿实际输入核对。

## 验收

保留合法 ID 的创建、重开与引用，真正重名必须保持原值及历史。使用当前作者加载器和会话验证，必要原件由[共用窗口归档](QUALITY-EDITOR-SCRIPT-FORMS-1.md)保留。

## 状态与交接

2026-12-02 已留真实弹窗的指定一红。用户批准只按实际登记校验，并授权后续直接修复已证实的同类误读。Codex build allowed。创建仍通过现行作者会话校验，已登记重名维持既有处理。

新建弹窗的单红、改正文/元数据/删除三红、实体行为引用一红和缺共享脚本的静态轨迹一红均有正式输出。相邻回归通过。真实同名脚本能创建、修改、导出并经当前加载器重开。删除后撤销可恢复完整条目。未登记脚本的三种写入保持原历史，未登记的实体行为选择不会写入共享正文。缺脚本轨迹保留可确定的前后段。 [集中证据](QUALITY-EDITOR-SCRIPT-FORMS-1.md#逐文件验收)
