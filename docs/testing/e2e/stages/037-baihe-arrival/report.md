---
testingSchema: 2
id: e2e-037
evidence: e2e/evidence/e2e-037.json
---

<!-- testing-meta
{"schemaVersion":2,"id":"e2e-037","evidence":"e2e/evidence/e2e-037.json","sourceRefs":[{"path":"scripts/e2e/baihe-arrival.mjs","lines":"13-20","anchor":"export async function runBaiheArrival","role":"caller","sha256":"846c7ec0ee2d3491d183019e8e750a611012c913d8ba4819f019f0358c0c4fd5"},{"path":"scripts/e2e/baihe-arrival-route.mjs","lines":"60-67","anchor":"export const BAIHE_ROUTE","role":"route-contract","sha256":"d67d194e72b2a748141a6fbf1f8301febfcb36d7e726caca741dae42312f33a3"},{"path":"scripts/e2e/chapter-two-checkpoint.mjs","lines":"16-23","anchor":"export async function readChapterTwoCheckpoint","role":"handoff","sha256":"2d93f0967f15c4272d0cec0798a9815ee2917b65cef1893f8eca8a9ea7cec381"},{"path":"scripts/e2e/baihe-arrival-compare.mjs","lines":"149-156","anchor":"export async function inspectBaihe","role":"comparison","sha256":"0f73ecb6cc94f91bffd39e8cab9e16243c2c37b66b4992f2ae26f39cf87461ac"},{"path":"scripts/e2e/baihe-draws.mjs","lines":"71-78","anchor":"export function baiheDraws","role":"draws","sha256":"0f9b2a5a70f8111257c619a8cf9eae3ee681db39092d92039d0c9cfde40f5aa8"},{"path":"scripts/e2e/baihe-farmer.mjs","lines":"109-116","anchor":"export function inspectForest","role":"actor","sha256":"f7193a0f8e32d13675c7a8c468b26aeb08864cbdcf97f435c1107d42aebceb16"},{"path":"scripts/e2e/stationary-reveal.mjs","lines":"6-13","anchor":"export function assertStationaryReveal","role":"reveal","sha256":"861e8e57c2c44daedff4529ea7e84436b55e758311c4dd3ac7dfef1cfff6230e"},{"path":"scripts/e2e/baihe-arrival-split.mjs","lines":"6-13","anchor":"await publishStoryBattleSplit","role":"split","sha256":"35f031aae78cd996dba5aef8c976530759e69f6e2ea447162ebd73ae1bfb0e64"}],"publicCallers":["scripts/e2e/baihe-arrival.mjs","scripts/e2e/recompare-recording.mjs 037","scripts/e2e/baihe-arrival-split.mjs"],"legalInputs":["同端第二章连续终档与正式读回回执，Reforge 允许从同一轮 035 重新验证 036。","按路线消费 25 次方向按住，终档独立读回后向上一步。"],"businessOracle":{"type":"native-story-replay-and-presentation","assertions":["231 次移动，唯一触碰 e789，还权在 s049 [120,84] 朝上。","核同一步的实绘、老农和鹿、无对白、首亮镜头和乐曲 12。","保留张家支线、4118 文和队形，另读可走。"]},"dedupe":{"result":"本段唯一正式报告。复用第二章原生交接和通用双端比较，不重复验证此前战斗。","against":["e2e-contract","E2E-CH2-1"]},"revision":{"currentSha":"7558b3415ecbf9844642890b0f29fccc2fb8fdec","contentVersion":23,"minimumSaveVersion":12,"history":[{"revision":"7558b3415ecbf9844642890b0f29fccc2fb8fdec","date":"2026-12-24","action":"dual-run-working-tree","evidence":"docs/tasks/evidence/E2E-037-1-baihe-arrival-20261224.md","scope":"执行基点附工作树源码摘要，技术复核通过，观感待作者验收。"},{"revision":"7558b3415ecbf9844642890b0f29fccc2fb8fdec","date":"2026-12-26","action":"author-accepted","evidence":"docs/tasks/cards/E2E-037-1-baihe-arrival.md","scope":"作者验收 2026-12-24 的原速带声分屏，范围止于白河村入口。验收后复算与留存复验通过。"},{"action":"baihe-comparison-source-rebinding","base":"c9eccfa9892afa4b0f835756cc76dca66a1e442c","date":"2026-12-26","evidence":"docs/tasks/evidence/E2E-039-1-baihe-ingredients-20261226.md","scope":"复核入村读回第一步的实绘和农夫动作节拍，保留原执行和验收范围。","previousSourceRefs":[{"path":"scripts/e2e/baihe-draws.mjs","lines":"71-78","anchor":"export function baiheDraws","role":"draws","sha256":"0bca8939ac9c39438223fdf5f89bac1d083554368fd12867544d17ef413f39fe"},{"path":"scripts/e2e/baihe-farmer.mjs","lines":"64-71","anchor":"export function inspectForest","role":"actor","sha256":"b94cf2b9c9ecaf1b9a687f00ca4667407818183cf136b39d9a29040691c8ea65"}]},{"action":"baihe-chapter-source-rebinding","base":"6c2b43cb427d660b1e4e4ce94211d431192dda85","date":"2026-12-26","evidence":"docs/tasks/evidence/E2E-CH3-1-baihe-20261226.md","scope":"复核农夫动作计时。打开背包暂停时核剩余时长，恢复后核新截止时间和首个到期帧。原执行与验收范围不变。","previousSourceRefs":[{"path":"scripts/e2e/baihe-farmer.mjs","lines":"86-93","anchor":"export function inspectForest","role":"actor","sha256":"6a2d22a5df93895a80cdee34893ad3cf88850f320683a2b75a3c7315636cdf26"}]}]}}
-->

# 037 · 隐龙窟外到白河村

Status: verified
Owner: Codex
Last reviewed: 2026-12-26
Template: test-run-report-v1 / 1.0.0

## Scope

从五名少女告别后的洞外走到白河村入口，保留张家托付。村内问话、捕鹿和后期剧情不在本次结论内。执行候选为 `7558b3415ecbf9844642890b0f29fccc2fb8fdec` 加原生报告的工作树依赖摘要，内容版本 23，Reforge 存档版本 12。

## Execution and assertions

取[原生回执](../../../../tasks/evidence/E2E-037-1-baihe-arrival-20261224.md)中各自的前驱报告。Game 用连续章节读回报告，Reforge 因老农循环改变从同轮 035 重建 036，并复核 036。每端分别运行以下验证与独立录制，替换同名参数，输出使用新路径。

```sh
node --experimental-strip-types scripts/e2e/baihe-arrival.mjs --engine ENGINE --from SAME_ENGINE_036_REPORT
node --experimental-strip-types scripts/e2e/recompare-recording.mjs 037 GAME_VERIFY REFORGE_VERIFY VERIFY_JSON
node --experimental-strip-types scripts/e2e/baihe-arrival.mjs --engine ENGINE --from SAME_ENGINE_036_REPORT --capture
node --experimental-strip-types scripts/e2e/recompare-recording.mjs 037 GAME_CAPTURE REFORGE_CAPTURE CAPTURE_JSON
node --experimental-strip-types scripts/e2e/baihe-arrival-split.mjs GAME_VERIFY REFORGE_VERIFY GAME_CAPTURE REFORGE_CAPTURE VIDEO_MP4 RECEIPT_JSON
```

按落点和逻辑步对齐队形与镜头，按原盘指令、实时时钟和实际画面核农夫、鹿和覆盖层。到村口只发生传送与进场配乐。检查淡入的全部采样、无对白和无战斗，另读验证自由行动。

## Results

两组双端比较均通过。231 步后还权于 `s049 [120,84]` 朝上。原声分屏按迈步对齐，保留启程和到达。验证轮普通步行左右脚及两个终档农夫动作的起始相位不同，逐拍依据与边界见[实测差异](../../../../tasks/evidence/E2E-037-1-baihe-arrival-20261224.md#结果)。三项编辑器预览已保存、切回、播放、重置和重开复核。作者于 2026-12-26 验收通过。

## Evidence

[配对机器回执](../../evidence/e2e-037.json)固定双端报告和画面、终档、编辑器与反控来源。[任务卡](../../../../tasks/cards/E2E-037-1-baihe-arrival.md)记录验收状态。

## Revision history

| 日期 | 范围 | 结果 |
|---|---|---|
| 2026-12-24 | 首次接续、双端验证及反控 | 修正原生字节核对、老农待机节拍及首亮黑帧漏检。 |
| 2026-12-24 | 独立录制与分屏复核 | 录制失败另存，发布技术结果，作者待验。 |
| 2026-12-26 | 作者验收与清理 | 原速带声分屏通过。留存清单和两端终档摘要复核通过，清理后两组比较均可复算。原生回执保留 12 月 24 日的执行时状态。 |
