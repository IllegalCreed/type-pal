# EDITOR-PLAY-PERMISSION-ERROR-1 — 本地试玩授权异常归属

Status: review
Phase: phase2
Owner: Codex
Coding Owner: Codex
Last reviewed: 2026-11-30
Template: task-card-v1 / 1.0.0

## 目标

核普通试玩页面的本地授权请求失败时，通知应由哪一层呈现及是否可重试。

## 范围

正式 `play.ts` 本地试玩授权入口及相邻测试。正常游戏和独立战斗试打已有不同授权生命周期，各自保持实际边界。

## 前提与证据

真实 `play.ts` 与 `ensurePermission` 连到可控的浏览器目录句柄和当前 IndexedDB 记录。目录查询返回 prompt，点击后当前真实请求抛出 SecurityError。定向 `ordinary-play-permission-request-red` 中 1 条正式业务断言红、14 条相邻通过，工具另捕获 1 条未处理拒绝。只有宿主拒绝被注入，界面和权限调用沿用正式入口。

## 验收

按用户确定的错误提示及重试入口收口，文件读取、存档路由和原始失败原因有各自的定向断言。先保留业务红例与未处理拒绝原件，再改授权后接线。

## 状态与交接

2026-11-30 用户确认沿用启动错误页。Codex build allowed，持有普通试玩授权切片。失败进入现有提示并保留原因，按裁决结束本页授权入口。

最终恢复 `ordinary-play-permission-request-final` 为 32/32，其中 1 项真实权限请求异常，31 项普通试玩、独立试打和真实端口相邻测试。首个修复运行已消除未处理拒绝，随后统一 DOMException 和 Error 的原因提取，精确提示断言通过。集中门随父任务窗口执行。
