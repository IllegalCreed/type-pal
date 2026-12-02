# EDITOR-RELEASE-ENTITY-TARGET-1 — 归还控制指令的实体选择

Status: done
Phase: phase2
Owner: Codex
Coding Owner: Codex
Last reviewed: 2026-12-02
Template: task-card-v1 / 1.0.0
Visual Verification Timing: dev-functional

## 目标

明确作者编辑「归还实体控制」时如何设置现行可选目标。当前合法命令可指定场景与实体，也可省略目标归还全部。

## 范围

候选为作者指令弹窗的 `releaseEntity` 属性和实际提交回归。运行时仍由现有脚本宿主解释已保存的目标。

## 前提与证据

- [作者校验](../../../packages/content/src/author-script-core.ts)的 `releaseEntity` 接受可选 `EntityAddress`，并拒绝裸实体 ID。[正式宿主](../../../packages/reforge/src/script-host-adapter.ts)分别执行指定目标和省略目标。PAL 作者工程包含指定目标的指令。
- `CanonicalScriptBodyEditor → CanonicalCommandForm` 对该命令落入只编辑简单值的通用分支。两实体合法工程的正式弹窗可打开，业务断言期望选中 `npc`，实际无实体选择器。原生测试恰一项失败。[本次集成卡](QUALITY-EDITOR-SCRIPT-FORMS-1.md)负责集中保全反例。
- 保留现状允许从插入上下文设置初始目标。可推翻当前结论的证据为正式弹窗中存在能重新选择且提交完整地址的操作。

## 验收

验证现有目标、重新选择、显式归还全部、空工程及一次确认。复用现有草稿事务的取消回归。实际使用公共场景实体控件，检查正常与窄宽弹窗。

## 状态与交接

2026-12-02 用户明确接管、移动和归还是独立指令，接管和归还对象由各自指令显式指定。Codex build allowed。弹窗展示指令中的场景与实体，并提供现行语义的「全部已接管实体」选择。作者确认时写入当前草稿。

正式缺控件反例出现一项预期失败。新增三条回归通过，核已有目标可替换、全部归还只在确认提交，以及没有已登记实体时不能指定目标。实际 Chrome 分别打开 1,440 px 和 430 px 宿主，关闭保留李大娘，完成只改为店小二，全部归还提交时省略目标。两轮诊断均为零。初次宿主的图标请求及按钮定位错误有独立执行记录。原件、候选和集中门见[本窗验收](QUALITY-EDITOR-SCRIPT-FORMS-1.md#逐文件验收)。
