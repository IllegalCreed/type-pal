---
testingSchema: 2
id: e2e-039
evidence: e2e/evidence/e2e-039.json
---

<!-- testing-meta
{"schemaVersion":2,"id":"e2e-039","evidence":"e2e/evidence/e2e-039.json","sourceRefs":[{"path":"scripts/e2e/baihe-ingredients.mjs","lines":"74-81","anchor":"export async function runBaiheIngredients","role":"caller","sha256":"11fbf3602ebcc447ec311e23f83a81954734f93e4f255bba7b8e43e77d19f206"},{"path":"scripts/e2e/baihe-ingredients-route.mjs","lines":"58-65","anchor":"export const INGREDIENTS_ROUTE","role":"route-contract","sha256":"e3eecce504445c8bc3aaed57dc7f60906ec46d29173d122859b26c3ac3cc15fa"},{"path":"scripts/e2e/baihe-ingredients-route.mjs","lines":"14-21","anchor":"export async function readIngredientsStart","role":"handoff","sha256":"e3eecce504445c8bc3aaed57dc7f60906ec46d29173d122859b26c3ac3cc15fa"},{"path":"scripts/e2e/baihe-ingredients-compare.mjs","lines":"57-64","anchor":"export async function inspectIngredients","role":"comparison","sha256":"ef3c57d53ba8ba8a2c40c355673adcf25f31004779ce2e9a19aca1687ffd2dce"},{"path":"scripts/e2e/baihe-ingredients-draws.mjs","lines":"489-496","anchor":"export function ingredientsDraws","role":"draws","sha256":"247faa918769c1322a44c4d18aa83d42e190f0c8cda438dd93fa359694923829"},{"path":"scripts/e2e/baihe-foraging-background.mjs","lines":"135-142","anchor":"export function auditForagingBackground","role":"actor","sha256":"c2e9f8eae18daf3b30b5f8f844d3feab9b091eab8ae28edb856001552a83967f"},{"path":"scripts/e2e/baihe-ingredients-cast.mjs","lines":"158-165","anchor":"export function foragingCast","role":"actor","sha256":"9c029c39652755b1369c1e1706b9a2cb090317dc5bb25a2ad1784152b39aad42"},{"path":"scripts/e2e/baihe-ingredients-state.mjs","lines":"164-171","anchor":"export function ingredientsState","role":"comparison","sha256":"afd5ce6298b16eccca87e5dbb0a7531491eb676ee135a0b65b99bda67e0ca7a7"},{"path":"scripts/e2e/stationary-reveal.mjs","lines":"6-13","anchor":"export function assertStationaryReveal","role":"reveal","sha256":"861e8e57c2c44daedff4529ea7e84436b55e758311c4dd3ac7dfef1cfff6230e"},{"path":"scripts/e2e/baihe-ingredients-split.mjs","lines":"6-13","anchor":"await publishStoryBattleSplit","role":"split","sha256":"bf227da36fd704ffe0407a798b945e4757026d36d02492bad613b15280100dce"}],"publicCallers":["scripts/e2e/baihe-ingredients.mjs","scripts/e2e/recompare-recording.mjs 039","scripts/e2e/baihe-ingredients-split.mjs"],"legalInputs":["同端 038 正式终档。Reforge 取同一连续链的 035，逐段重建 036–038。","21 段步行，实按借竿、钓鱼、还竿、拾夹、放夹、取茸、交药，手动确认 12 页。读回另走一步。"],"businessOracle":{"type":"native-story-replay-and-presentation","assertions":["核 980 步、十二次转场、五次定时旁白和十二页手动对白的实绘。","按原盘核鹿的 126 个位置、物品栏选择、夹响、取茸、放生、月如转身及阿宝收药。","六神丹一颗、月如归队、院内还权。保留张家进度和 4118 文。"]},"dedupe":{"result":"本段唯一正式报告。复用 038 终档、物品栏实绘及移动与对白判据。","against":["e2e-contract","e2e-038"]},"revision":{"currentSha":"c9eccfa9892afa4b0f835756cc76dca66a1e442c","contentVersion":23,"minimumSaveVersion":12,"history":[{"revision":"c9eccfa9892afa4b0f835756cc76dca66a1e442c","date":"2026-12-26","action":"dual-run-working-tree","evidence":"docs/tasks/evidence/E2E-039-1-baihe-ingredients-20261226.md","scope":"执行基点附工作树源码摘要，技术复核通过，观感待作者验收。"},{"revision":"c9eccfa9892afa4b0f835756cc76dca66a1e442c","date":"2026-12-26","action":"author-accepted","evidence":"docs/tasks/cards/E2E-039-1-baihe-ingredients.md","scope":"作者验收 039 原速带声分屏，范围止于六神丹入包、月如归队、院内恢复行动。验收后复算与留存复验通过。"},{"action":"jade-gate-comparison-source-rebinding","base":"0e6e19b9245aede1da7410170e0f7fe75ad7ccb2","date":"2026-12-26","evidence":"docs/tasks/evidence/E2E-041-1-jade-gate-20261226.md","scope":"核转场首亮时巡行者步态变更与相邻实绘的亮度，保留原执行和验收范围。","previousSourceRefs":[{"path":"scripts/e2e/baihe-ingredients-draws.mjs","lines":"347-354","anchor":"export function ingredientsDraws","role":"draws","sha256":"9c46814639881aa55eb5cc98f122111c02e02ab9bbdfe7c208f563e36608aa83"}]},{"action":"baihe-chapter-source-rebinding","base":"6c2b43cb427d660b1e4e4ce94211d431192dda85","date":"2026-12-26","evidence":"docs/tasks/evidence/E2E-CH3-1-baihe-20261226.md","scope":"核采药配乐与取物音效。捕兽夹按 Game 逻辑拍和 Reforge 同次调用等待 100 毫秒后提交的隐藏指令复核。原执行与验收范围不变。","previousSourceRefs":[{"path":"scripts/e2e/baihe-ingredients-compare.mjs","lines":"57-64","anchor":"export async function inspectIngredients","role":"comparison","sha256":"71f297a0a47689b8e0523316b61d839c02d8c0b8b88e7f0764c04d0854308315"},{"path":"scripts/e2e/baihe-ingredients-draws.mjs","lines":"386-393","anchor":"export function ingredientsDraws","role":"draws","sha256":"8dbfca9eb51f5287c8aba47719850aee6b8a02278e8d1abf5db720d2df6caf75"}]}]}}
-->

# 039 · 白河村采药与炼丹

Status: verified
Owner: Codex
Last reviewed: 2026-12-26
Template: test-run-report-v1 / 1.0.0

## Scope

从 038 的韩家院内单人终档出发，采银杏、借竿钓鲤鱼还竿、入林捕鹿取茸后放生，回院找月如，向阿宝交药。到六神丹入包、月如归队并还权时停止。基点 `c9eccfa9892afa4b0f835756cc76dca66a1e442c` 加双端报告所列工作树依赖，内容版本 23，Reforge 最低存档版本 12。

## Execution and assertions

按[原生回执](../../../../tasks/evidence/E2E-039-1-baihe-ingredients-20261226.md)取同端 038 报告。Game 直接读已验收的前驱。Reforge 从同轮 035 接续，重建并复核 036–038。以下验证、独立录制均分别运行两端，替换输入报告和输出路径。

```sh
node --experimental-strip-types scripts/e2e/baihe-ingredients.mjs --engine ENGINE --from SAME_ENGINE_038_REPORT
node --experimental-strip-types scripts/e2e/recompare-recording.mjs 039 GAME_VERIFY REFORGE_VERIFY VERIFY_JSON
node --experimental-strip-types scripts/e2e/baihe-ingredients.mjs --engine ENGINE --from SAME_ENGINE_038_REPORT --capture
node --experimental-strip-types scripts/e2e/recompare-recording.mjs 039 GAME_CAPTURE REFORGE_CAPTURE CAPTURE_JSON
node --experimental-strip-types scripts/e2e/baihe-ingredients-split.mjs GAME_VERIFY REFORGE_VERIFY GAME_CAPTURE REFORGE_CAPTURE VIDEO_MP4 RECEIPT_JSON
```

核真实方向长按、背包选择与交互入口。逐次提交核首亮视口、场景明暗、精灵位置与遮挡、对白绘制与清屏、放夹及夹响。对照原盘检查四次惊鹿与放生全程，回院后主动问月如两次，间隔五拍，核她回头、再转向与离场。另核缺药后再交齐的重试分支。

## Results

两轮各端均走 980 步，手动确认 12 页，另有 5 次定时旁白。四次惊鹿后，夹子在 [67,-3]，鹿在 [66,-3] 转为被夹姿势。物品栏中三味药换成一颗六神丹。月如归队，逍遥在 s052 [83,29] 朝左还权。另读向右一步到 [84,29]，保留 4118 文及张家进度。编辑器按实跑初态预演，阿宝齐料分支由真实双端核。2026-12-26 作者已验收原速双声道分屏。

## Evidence

[配对机器回执](../../evidence/e2e-039.json)固定报告及独立复核摘要。[任务卡](../../../../tasks/cards/E2E-039-1-baihe-ingredients.md)记录验收和后续筛查范围。

## Revision history

| 日期 | 范围 | 结果 |
|---|---|---|
| 2026-12-26 | 交接与首次实跑 | 拒绝带有受影响状态的前驱。就近重建，校准巡走、野鹿轨迹与捕获节拍。 |
| 2026-12-26 | 录制与独立复算 | 修正月如转身、炼丹清屏和缺药重试。双端复验通过，待作者看分屏。 |
| 2026-12-26 | 作者验收与清理 | 原速带声分屏通过。留存清单和两端终档摘要复核通过，清理后两组比较均可复算。原生回执保留验收前的执行时状态。 |
