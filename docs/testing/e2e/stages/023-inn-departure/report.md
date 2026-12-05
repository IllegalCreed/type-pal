---
testingSchema: 2
id: e2e-023
evidence: e2e/evidence/e2e-023.json
---

<!-- testing-meta
{"schemaVersion":2,"id":"e2e-023","evidence":"e2e/evidence/e2e-023.json","sourceRefs":[{"path":"scripts/e2e/inn-departure.mjs","lines":"38-69","anchor":"023 requires the same-engine formal 022 report","role":"caller","sha256":"fa7a650cfd068e0cf7281f7787b76b25da944d4b9c8c76f798df5675feca1fa4"},{"path":"scripts/e2e/inn-departure-route.mjs","lines":"30-40","anchor":"export const INN_DEPARTURE_ROUTE","role":"route-contract","sha256":"0c0662c0782202ed4f64cab7dfe6e1fd95a232034d2323265bbc647c004db955"},{"path":"scripts/e2e/inn-departure-compare.mjs","lines":"919-937","anchor":"export async function compareInnDeparture","role":"oracle","sha256":"9031d8d9582c5ffeb5a771c62bade6dd9a7bd0dd103b8afaf40b1f49227a99b5"},{"path":"scripts/e2e/inn-departure-split.mjs","lines":"17-30","anchor":"need both verify reports, both capture reports, an MP4 and a receipt","role":"media-oracle","sha256":"c636e600bf8636bc00f9c87117e68f6d67b3053823ea7299d76099810e4ad6d7"},{"path":"projects/pal/manifest.json","lines":"4-5","anchor":"\"contentVersion\": 23","role":"version","sha256":"ec4b4ceb924edcf4e30756c22295c84474d38204602b93f2d4830052021820c4"}],"publicCallers":["node scripts/e2e/inn-departure.mjs --engine ENGINE --from SAME_ENGINE_022_REPORT","node scripts/e2e/recompare-recording.mjs 023 GAME_REPORT REFORGE_REPORT NEW_COMPARISON_JSON","node scripts/e2e/inn-departure-split.mjs GAME_REPORT REFORGE_REPORT GAME_CAPTURE REFORGE_CAPTURE NEW_MP4 NEW_SPLIT_JSON"],"legalInputs":["Game 和 Reforge 各用已读回复验的 022 正式报告和原生存档，从客房 s001 [43,-2] 朝上恢复。","由锁定路线提交走格、门扇交互与逐页确认；录制使用各自正式前驱，以 --capture 独立执行。","离线比较读取绑定的实际原件；只有正式与录制均通过才出原速双声道分屏。"],"businessOracle":{"type":"native-story-replay-and-presentation","assertions":["双端逐页绘制 43 页，覆盖七处场景首帧、演员姿态、遮挡、两个字幕色窗、走廊退场和配乐。","走廊的 32 点逍遥位姿序列完整。仅接受原版实测的整体起脚相位变化，脚点、站姿和转身继续精确比较。","包袱各增加一个。末页清屏后在 s002 [89,2] 朝右还权，独立会话读档可走到 [88,2]。","六个实际调用现场有正式前态、持久化预设、实际起播、重置和重开绑定。"]},"dedupe":{"result":"唯一 023 正式报告；复用共同剧情合同、机器原件和原时点回执。","against":["e2e-contract","E2E-023-1 任务卡及固定原生回执"]},"revision":{"currentSha":"38c1547c961460a1516760be1f551baba7489ea3","contentVersion":23,"minimumSaveVersion":12,"history":[{"revision":"38c1547c961460a1516760be1f551baba7489ea3","date":"2026-12-05","action":"formal-stage-publication","executionBase":"4b10ce3bc4678e823606c86a10e19bcb555ac67b","evidence":"docs/tasks/evidence/E2E-023-1-inn-departure-20261205.json","scope":"接入已核的 023 原生执行、六个预览初态和作者验收，保留首次失败及原执行身份。"}]}}
-->

# 023 · 客栈夜话与赴苗疆托付

Status: verified
Owner: Codex
Last reviewed: 2026-12-05
Template: test-run-report-v1 / 1.0.0

## Scope

两端从各自正式的 022 客房终档继续。主线从下楼询问李大娘，经夜醒与走廊夜话，到次晨李大娘交付包袱。末页清屏后，逍遥在 `s002 [89,2]` 朝右恢复行动。客房可选调查和与灵儿会合另行核验。

已验源码固定为 `38c1547c961460a1516760be1f551baba7489ea3`。原生报告记录的执行基点为 `4b10ce3bc4678e823606c86a10e19bcb555ac67b`，并逐项保留当时源码摘要。Game 存档版本为 1。Reforge 内容版本为 23，存档版本及最低版本为 12。前驱、动画、日志和脚本证据取[固定原生回执](../../../../tasks/evidence/E2E-023-1-inn-departure-20261205.json)。

## Execution and assertions

| 步骤 | 实际输入与入口 | 检查 |
| --- | --- | --- |
| 客房至夜醒 | 从正式 022 读回。出客房并下楼，正常触发 `s003/e56`，按页确认。 | 核角色实际触碰朝向、对白保留和清除、黑底文字、夜色及卧房首次可控。 |
| 走廊夜话 | 从卧房走到 `s003/e68` 并逐页确认，等三人转身与退场。 | 核同局脚点、朝向、站姿、动作顺序、淡出和换场。 |
| 次晨托付 | 次晨还权后走到李大娘房间，从西侧触发 `s002/e38`。 | 核首帧配乐、灵儿静止画帧、李大娘走位、包袱结算及清屏还权。 |
| 正式存读与录制 | 保存还权终档并在独立会话走一步。从各自正式前驱另跑一次录制。 | 核终档和读回指纹、两组正式比较、原声及成片逐侧解码。 |

```
node scripts/e2e/inn-departure.mjs --engine ENGINE --from SAME_ENGINE_022_REPORT
node scripts/e2e/recompare-recording.mjs 023 GAME_REPORT REFORGE_REPORT NEW_COMPARISON_JSON
node scripts/e2e/inn-departure-split.mjs GAME_REPORT REFORGE_REPORT GAME_CAPTURE REFORGE_CAPTURE NEW_MP4 NEW_SPLIT_JSON
```

录制在同一执行入口加 `--capture`。机器回执定位实际前驱与输出。Game 使用作者已验的 022 正式终档。Reforge 旧档被当前加载器拒绝后，从新游戏实跑重建 001–022，再以新 022 正式终档继续。

## Results

- Game 和 Reforge 各实际确认 43 页，核七处场景首帧和画内角色姿态变化，各取得一个包袱。终档均可在独立会话读回，从 `s002 [89,2]` 走到 `[88,2]`。正式与独立录制比较均无待解释差异。
- 首次完整比较保留 51 项差异。修订覆盖夜醒首亮色、次晨音乐、对白清框、走廊角色和托付走位。Game 两次原生执行有整体起脚相位差异，录制的等值条件仅适用夜话中逍遥的 32 点连续走位。三人退场与淡出的实际先后仍逐轴核对。
- 对齐六个实际入口的可保存预设并在编辑器起播、重置、切回、重开。记录覆盖格点高度、朝向、显隐与碰撞。运行时的静止帧、夜色及队首姿态见世界与合成原件。夜醒、走廊对话和托付仍显示「进场行为 2」「触发行为 1」「默认触发行为」。逐步骤台账保留脚本审查为进行中、优化为已修改。灵儿等候时的运行帧取正式世界证据。
- 2026-12-05 作者确认「023验收通过，收口吧」。所验成片为 142.767 秒，左 Game、右 Reforge，双端原速和原声。成片 SHA-256 为 `46c6839a84ef8361b10deb79c26e36d5a07e259f51479b1d95f46b7df7be7866`。

## Evidence

[配对机器回执](../../evidence/e2e-023.json)索引同引擎前驱、正式原件和录制。由[固定原生回执](../../../../tasks/evidence/E2E-023-1-inn-departure-20261205.json)定位共享证据目录的各文件和 SHA-256，保留首次拒绝、重建路径及当前比较版本。原生回执随已接受候选固定于 Git，同一证据目录承接执行原件和成片。两端正式终档供 024 接续。

[任务卡作者验收](../../../../tasks/cards/E2E-023-1-inn-departure.md#2026-12-05-作者验收)承接出片后的结论。[逐步骤台账](../../cross-stage/script-progress.md)持有当次脚本、优化和预览状态。

## Revision history

| 日期 | 记录 | 结论 |
| --- | --- | --- |
| 2026-12-05 | 首次完整双端比较 | 完成 43 页和存读，演出比较保留待核差异。 |
| 2026-12-05 | 修订后的正式原件、录制与作者确认 | 原生证据按候选和指纹继续有效。 |
| 2026-12-05 | 023 正式登记 | 配对当前执行与原生回执，后继使用各自正式终档。 |
