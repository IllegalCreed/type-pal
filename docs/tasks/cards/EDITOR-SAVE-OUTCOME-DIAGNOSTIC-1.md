# EDITOR-SAVE-OUTCOME-DIAGNOSTIC-1 — 编辑器保存结果提示归属

Status: draft
Phase: phase2
Owner: Codex
Last reviewed: 2026-12-02
Template: task-card-v1 / 1.0.0

## 目标

作者工程另存成功、原会话后来又有编辑时，底栏应说明副本已保存以及原会话仍有改动。现有工程生命周期已规定此结果，底栏同时加上的「保存失败」会误报。成功提交后的清理告警也从同一状态通道流入，是否同样显示错误标题需在接续时单独复验。

## 范围

现行合同见[工程生命周期](../../phase2/specs/project-lifecycle.md#保存恢复读边界与离开保护)。核 `useEditorProjectSession` 的结果分类、`App` 的传递和 `EditorDiagnosticsBar` 的状态呈现。测试走真实 App、写入与挂载，用隔离目录及存储端口。

本轮只读产品归属并保存失败回归。接续前核 [实体初态任务](ED-ENTITY-STATE-PLAN-1.md) 的 App 入口所有权，明确单一 Coding Owner 和显示处置。无权写入期间保留 review。

## 前提与证据

真实 App 另存回归已证副本提交成功及原会话留在当前页。底栏使用错误分类是该失败反例的直接观察，另有清理警告的显示路径待分别核实。

## 验收

另存期间修改原会话，副本的提交记录仍为 `committed`，副本名称准确，原会话保持打开并显示未保存。底栏的结果状态显示副本保存成功，真实写入失败继续以错误提示检出。保留清理失败后的成功结果与警告，避免靠提示文字匹配来推导存储结果。

## 状态与交接

2026-12-02 Codex 在 [工程生命周期治理](QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md) 记录反例。在 `App.leave-guard.test.tsx` 的「save-as script」中等待真实 `saveProjectAs` 返回后，断言底栏没有把成功当成错误。原件为 `editor-saved-copy-diagnostics-red`，唯一选中用例失败。实际提示为「保存失败: 副本已保存；当前项目又有新修改，仍未保存，已保留在当前页面。」已恢复专测文件原候选字节。产品修复尚未实施。
