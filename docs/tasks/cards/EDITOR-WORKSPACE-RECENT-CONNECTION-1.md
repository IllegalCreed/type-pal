# EDITOR-WORKSPACE-RECENT-CONNECTION-1 — 最近项目数据库连接寿命

Status: done
Phase: phase2
Owner: Codex
Coding Owner: Codex
Last reviewed: 2026-11-30
Template: task-card-v1 / 1.0.0

## 目标

让目录句柄数据库在最近项目读取及登记事务结束时释放连接。事务结果和身份登记合同沿用当前规则。

## 范围

仅核 `packages/editor/src/core/handle-store.ts` 的连接所有权、直接数据库宿主替身和生产入口回归。治理分支为 `codex/code-quality-94-102`。首次取证时相对 `origin/main=d9a4bd9001c370b4ffd7e24f4b8af26fd092113d` 为 0 behind。首片核过的 E2E 012/013 候选未改本入口。

## 前提与证据

[现行项目生命周期](../../phase2/specs/project-lifecycle.md)要求最近项目登记等到事务 complete，原写入与锁归属维持。ProjectPicker 的 `listRecentWorkspaces`、目录身份发现及成功保存后的最近项目登记都走这个连接入口。修复前每次事务调用打开连接，正常返回和 abort 均漏掉 close。

2026-11-30 在真实 `listRecentWorkspaces` 入口控制宿主 request／complete／abort。两例在事务结束前未关、结果或错误均正确，结束后实际关闭次数为 0，均只红在该资源断言。原始回执和重放补丁见治理窗口证据的 `handle-store-missing-close-red`。不是对原生浏览器实际资源使用量的测量。

## 验收

候选先恢复两条红例，然后在当前连接持有者结束时关闭，保留现有 complete／abort 传播时点。同时核同步创建事务失败后的释放，回归目录身份、权限、重开及保存登记，验证不引入前后台共用连接或隐式重试。

## 状态与交接

2026-11-30 首次留审时已核调用和保留红例。此入口同时承担持久的 workspace 句柄登记，待用户确认连接释放范围；无产品改动。其它可独立核验的文件继续。

2026-11-30 每次存取负责释放对应连接。51 项定向通过，Chrome 原生新建、列表、重开各阶段的打开与关闭均配对。 [后继定向回执](QUALITY-EDITOR-PROJECT-AUTHORING-1.md#留审验收)。
