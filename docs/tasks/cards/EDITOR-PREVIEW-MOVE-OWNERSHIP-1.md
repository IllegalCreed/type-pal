# EDITOR-PREVIEW-MOVE-OWNERSHIP-1 — 脚本预览的队长与实体移动归属

Status: done
Phase: phase2
Owner: Codex
Coding Owner: Codex
Last reviewed: 2026-12-14
Template: task-card-v1 / 1.0.0

## 目标

在脚本编辑器预览中，队伍移动与实体移动各作用于指令指定的对象。

## 范围

预览移动任务的数据和消费入口。用户于 2026-12-05 批准修复，Codex 为单一写入 Owner。

## 前提与证据

现行工作区从 `SceneScriptWorkspace` 走 `Playback.playCanonical`，经 `ScriptProjectRuntime` 与 `executeScriptHostEffect` 把指定实体传给预览宿主。正式作者场景校验接受实体 ID `player`。预览移动任务使用同一个字符串标记队长，逐帧更新因此选错对象。

基点 `3fa5113f162df23a3f497cc8d8c06f14054113d6`。正式 `playback.motion.test.ts` 用合法场景和 `moveEntity` 复现，队长从零点被移动到实体的目的格。原盘工程是否拥有该实体 ID 未核。本次 10 项通过、指定断言 1 项失败，JSON SHA-256 `d1386ef5c368f30c22ad4a62f2fd6b6a4f19b787a0b2351acbe6cfef9cb0559a`。原件为 [窗口归档](QUALITY-DOC-SOURCE-ADMISSION-1.md#门禁与现行阻塞)内的 `content/preview-movement-ownership-red.{json,stdout,stderr}`。

## 验收

预览移动任务明确携带队伍或实体目标，实体目标额外携带实际 ID。逐帧读取目标归属，结束和暂停仍用原任务兑现与控制。原正式用例现核队伍脚下仍在原坐标，指定实体到达目标格，作者场景未被预览修改。

## 状态与交接

从 Editor 包根运行 `../../node_modules/.bin/vitest run src/core/playback.motion.test.ts src/core/playback.party-pose.test.ts src/core/playback.controls.test.ts src/core/playback.scene-transition.test.ts src/core/playback.entities.test.ts src/ui/PreviewCanvas.playback-controls.test.tsx`。六套件 62 项通过，stderr 为空，红例使用相同作者入口。原件 `content/preview-movement-ownership-green.json` 的 SHA-256 为 `e5f85ac8a13859c395378f6a1d17b067f9b2beac5965e2c9031668ef65d97c88`。2026-12-14 随[集中验收](QUALITY-DOC-SOURCE-ADMISSION-1.md#集中验收)收口。
