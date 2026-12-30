---
testingSchema: 2
id: e2e-082-096
evidence: e2e/evidence/e2e-082-096.json
---

<!-- testing-meta
{"schemaVersion":2,"id":"e2e-082-096","evidence":"e2e/evidence/e2e-082-096.json","sourceRefs":[{"path":"scripts/e2e/yangzhou-north-road.mjs","lines":"37-37","anchor":"if (directStoryCommand(import.meta.url)) await runNorthRoad(","role":"caller","sha256":"86ad1e13671387a8ba309b7730855ab0a2a82da5f811bc030c33c1f0576d4efb"},{"path":"scripts/e2e/yangzhou-scholar.mjs","lines":"138-138","anchor":"if (directStoryCommand(import.meta.url)) await runScholar(","role":"caller","sha256":"e29bab303ef5fe6bd9b594bc19d6d3b0da4c3007b004dca60e12a7b411774048"},{"path":"scripts/e2e/yangzhou-bargain.mjs","lines":"4-4","anchor":"if (directStoryCommand(import.meta.url)) await runBargain(","role":"caller","sha256":"8209b25d05ed54211d4d4566eb773f149babcf3a00bfd2fd95090278120bfef9"},{"path":"scripts/e2e/yangzhou-sword.mjs","lines":"104-104","anchor":"if (directStoryCommand(import.meta.url)) await runSword(","role":"caller","sha256":"cb75ee68c23bd43b896ef78591e77319a64bad929eda86ed4c242a0b8c5cb07f"},{"path":"scripts/e2e/yangzhou-alone.mjs","lines":"4-4","anchor":"if (directStoryCommand(import.meta.url)) await runUnescorted(","role":"caller","sha256":"939d1f787931a07e458fba9041af94173bb28aba09bec0539df5d8579fc8f5ed"},{"path":"scripts/e2e/yangzhou-scouts.mjs","lines":"4-4","anchor":"if (directStoryCommand(import.meta.url)) await runScouts(","role":"caller","sha256":"16a0301234c0efb4d85b1c0cc9fd9089b518010538ff5485d5325080c68eebbf"},{"path":"scripts/e2e/yangzhou-pass.mjs","lines":"42-42","anchor":"if (directStoryCommand(import.meta.url)) await runPass(","role":"caller","sha256":"92327c88eb5d5152a511dad5fba7316857d91a87938e7ba146c813a62dcfa45c"},{"path":"scripts/e2e/yangzhou-merchant.mjs","lines":"164-164","anchor":"if (directStoryCommand(import.meta.url)) await runMerchant(","role":"caller","sha256":"4d15197d37ffe57c9caffe61e300d1cba4a7439a76e9602f3f868a6ce827f981"},{"path":"scripts/e2e/yangzhou-plank.mjs","lines":"4-4","anchor":"if (directStoryCommand(import.meta.url)) await runPlank(","role":"caller","sha256":"1e8ba50da3a05905cf1ed9d7dd8e85b23d0bd805c7e013a9c3c82ef9d1e2ba3d"},{"path":"scripts/e2e/yangzhou-bridge.mjs","lines":"4-4","anchor":"if (directStoryCommand(import.meta.url)) await runBridge(","role":"caller","sha256":"fbd4418b45979cb2d8fcbaea5365c741215c442090bf2c559ad5d229ad3a7dc1"},{"path":"scripts/e2e/yangzhou-cave.mjs","lines":"109-109","anchor":"if (directStoryCommand(import.meta.url)) await runWarning(","role":"caller","sha256":"d3bc6e0f1fd5692ee4235f73e6f05a155ae318cb6c6f5451ec0628d6f86cfbe7"},{"path":"scripts/e2e/yangzhou-warning-repeat.mjs","lines":"4-4","anchor":"if (directStoryCommand(import.meta.url)) await runWarningAgain(","role":"caller","sha256":"7c4d95531368dac22f395e11681fa1b0176ee7f673882c0f87127aa861b2d0d0"},{"path":"scripts/e2e/yangzhou-revisit.mjs","lines":"4-4","anchor":"if (directStoryCommand(import.meta.url)) await runRevisit(","role":"caller","sha256":"0d74220a243e3db058cf85710d4615ae3bb5ef8f485225c46fd02a4b90762577"},{"path":"scripts/e2e/yangzhou-toad.mjs","lines":"69-69","anchor":"if (directStoryCommand(import.meta.url)) await runToad(","role":"caller","sha256":"4ada17723b9e05ecf68a8a24f4c3f35f0b7decceee49300be841d9cfa26c5802"},{"path":"scripts/e2e/yangzhou-pearl.mjs","lines":"67-67","anchor":"if (directStoryCommand(import.meta.url)) await runPearl(","role":"caller","sha256":"bf6b0ce47922c2ec148ac751e66c993ada10d40608ffaed3541a6ea09914e7f5"},{"path":"scripts/e2e/yangzhou-upper-passage.mjs","lines":"4-4","anchor":"if (directStoryCommand(import.meta.url)) await runUpperPassage(","role":"caller","sha256":"18173fba6218759b10fd9014af3a5f4563aafb5f0fe228c4787db1a547ede50c"},{"path":"scripts/e2e/yangzhou-descent.mjs","lines":"40-40","anchor":"if (directStoryCommand(import.meta.url)) await runDescent(","role":"caller","sha256":"c41348a5753c3f1136acd9932394351deba11b7ee5be9ca50e452a4b79b55b3a"},{"path":"scripts/e2e/yangzhou-inn-track.mjs","lines":"4-4","anchor":"if (directStoryCommand(import.meta.url)) await runInnTrack(","role":"caller","sha256":"842e5f6312286a20fcfa316e2ca3ac7f2b36f3b8f60516dcd5a270202c5b89c1"},{"path":"scripts/e2e/yangzhou-forest.mjs","lines":"52-52","anchor":"if (directStoryCommand(import.meta.url)) await runForest(","role":"caller","sha256":"c121c538f7f268dabebeaf1916bfc13c01e1cd5fd7e5e25980e1ee7832df3d2a"},{"path":"scripts/e2e/yangzhou-rescue.mjs","lines":"105-105","anchor":"if (directStoryCommand(import.meta.url)) await runRescue(","role":"caller","sha256":"3886c74c102fad3c569d140fe802d296d8366040723cd39850679b51b85fa228"},{"path":"scripts/e2e/yangzhou-corpses.mjs","lines":"4-4","anchor":"if (directStoryCommand(import.meta.url)) await runCorpses(","role":"caller","sha256":"c59256710e4f08b686286c4d6955f4cb05e75d89e57a98617ec83355346a3a78"},{"path":"scripts/e2e/yangzhou-capital.mjs","lines":"115-115","anchor":"if (directStoryCommand(import.meta.url)) await runCapital(","role":"caller","sha256":"8067a0694c9bb647427f23a8bc94738ec9a3ad032effffc0ade405902cfacdee"},{"path":"scripts/e2e/yangzhou-cow.mjs","lines":"4-4","anchor":"if (directStoryCommand(import.meta.url)) await runCow(","role":"caller","sha256":"40517620b823d61990c27a2a93bf6ea35be14157f839fb0f622f384e8778ec9a"},{"path":"scripts/e2e/yangzhou-chapter.mjs","lines":"90-97","anchor":"export function yangzhouChapters(","role":"comparison","sha256":"4d3cbae5f09ba84b69dc601b483a0e3be19f432174499294f8890919efff0a16"},{"path":"scripts/e2e/yangzhou-ambient.mjs","lines":"14-21","anchor":"export function ambientTasks(","role":"comparison","sha256":"1a7133941c5b347c9ef23f0a8cb9239d4e12123dbba3892acd5fcad326310cc7"},{"path":"scripts/e2e/yangzhou-mountain.mjs","lines":"65-68","anchor":"export const mountainComparators =","role":"comparison","sha256":"8f0af313d2fd26a751775f1d344aa3732aada2ee5de02d5387435c58c4cc3bfd"},{"path":"scripts/e2e/yangzhou-capital-compare.mjs","lines":"14-21","anchor":"export function originalStairs(","role":"comparison","sha256":"dcf98ac79c5a175fa329078116cb8a8335b934c09dfb75a0608b2b5a35ee2065"},{"path":"scripts/e2e/mountain-dialogue.mjs","lines":"166-173","anchor":"export function releasedStride(","role":"comparison","sha256":"07858aa0a77a15aca5962a0573f055676c4caa6a9678a11acbe28a20a4240af5"},{"path":"scripts/e2e/mountain-static.mjs","lines":"53-60","anchor":"export function stationaryUpdates(","role":"comparison","sha256":"cb1c7bf097c788962026bcddc65210895f5b35f467d463255705433f967ba9a6"},{"path":"scripts/e2e/continuous-media-probe.mjs","lines":"65-90","anchor":"export function sharedParkTail(","role":"split","sha256":"5a409c77291c23cb87705d3d4ec518242e9af885e9363145a77035cd5f3df22b"},{"path":"scripts/e2e/yangzhou-forest-compare.mjs","lines":"257-264","anchor":"export function verifyBlackCaptions(","role":"draws","sha256":"ede318ec2047ec8780ec73a51b43e494658972d2a974b30daac4fb9f0286d2b3"},{"path":"scripts/e2e/yangzhou-field-cast.mjs","lines":"123-130","anchor":"export function fieldCast(","role":"draws","sha256":"e10a6ad7ba33477ca90310a7df16e8380dbc38c82ad4a04106881c9911dc70d9"},{"path":"scripts/e2e/yangzhou-mountain-split.mjs","lines":"140-141","anchor":"await publishStoryBattleSplit(","role":"split","sha256":"62d203ddaebca3bb54ae86518f0e2524e8145bcd8f8fd4d8fc6483f488b81316"},{"path":"scripts/e2e/continuous-story-split.mjs","lines":"369-376","anchor":"function section(side, chapter)","role":"split","sha256":"6df0fea2197f245a14cc59621cd27906f1757e622901645f3855ff591dc2e2c2"}],"publicCallers":["scripts/e2e/yangzhou-north-road.mjs","scripts/e2e/yangzhou-scholar.mjs","scripts/e2e/yangzhou-bargain.mjs","scripts/e2e/yangzhou-sword.mjs","scripts/e2e/yangzhou-alone.mjs","scripts/e2e/yangzhou-scouts.mjs","scripts/e2e/yangzhou-pass.mjs","scripts/e2e/yangzhou-merchant.mjs","scripts/e2e/yangzhou-plank.mjs","scripts/e2e/yangzhou-bridge.mjs","scripts/e2e/yangzhou-cave.mjs","scripts/e2e/yangzhou-warning-repeat.mjs","scripts/e2e/yangzhou-revisit.mjs","scripts/e2e/yangzhou-toad.mjs","scripts/e2e/yangzhou-pearl.mjs","scripts/e2e/yangzhou-upper-passage.mjs","scripts/e2e/yangzhou-descent.mjs","scripts/e2e/yangzhou-inn-track.mjs","scripts/e2e/yangzhou-forest.mjs","scripts/e2e/yangzhou-rescue.mjs","scripts/e2e/yangzhou-corpses.mjs","scripts/e2e/yangzhou-capital.mjs","scripts/e2e/yangzhou-cow.mjs","scripts/e2e/recompare-recording.mjs","scripts/e2e/yangzhou-mountain-split.mjs","scripts/e2e/continuous-story-replay-both.mjs --yangzhou","scripts/e2e/suzhou-chapter-readback.mjs","scripts/e2e/continuous-story-split.mjs"],"legalInputs":["独立分片读同端前驱验证报告，支线另起，不接入主线。","两章联跑时每端仅恢复一次 065，不经 065-guide。081 与 082 共用页面和现场，不读档。"],"businessOracle":{"type":"native-story-replay-and-presentation","assertions":["逐步核输入、落点、推挤、转身、遮挡、切场首亮和收尾。对白核身份、文本、位置、残留和清屏，核实际画面与双声道。","从扬州北门外上山，经过秀才、古董商、金蟾鬼母与野店，沿山路抵达京城门外。月如领队，逍遥跟随，在 s107 [83,22] 朝上还权。再向上一步触发入城，本章停步。","核秀才两种酬金、无护送、战利品、五毒珠、黑白苗和石长老的一次赤血毒，双端不得进入 s112。"]},"dedupe":{"result":"独立验证和同页执行复用相同操控和原始日志比较。两章按出扬州点分开验收，分支各有独立前驱与终档。","against":["e2e-contract","e2e-066-081"]},"revision":{"currentSha":"b52616fe5fda91753ede1353c35c39848857e47b","contentVersion":23,"minimumSaveVersion":12,"history":[{"revision":"b52616fe5fda91753ede1353c35c39848857e47b","date":"2026-12-27","action":"dual-run-working-tree","evidence":"docs/tasks/evidence/E2E-CH5-1-yangzhou-20261227.md","scope":"双端验证、复录和同页联跑。作者授权 Codex 自主验收。"},{"action":"capital-chapter-source-rebinding","base":"7133fee50e91d9476cde4db2c207a376757b7191","date":"2026-12-28","evidence":"docs/tasks/evidence/E2E-CH7-1-capital-20261228.md","scope":"新增月如带队的核验路径。复核原领队步相、分屏边界及末帧的实际覆盖时段，保留第六章原录制和结论。","previousSourceRefs":[{"path":"scripts/e2e/mountain-dialogue.mjs","lines":"166-173","anchor":"export function releasedStride(","role":"comparison","sha256":"dde8a997ceccf55a299a0a9cd56ff0a24510f3da3526a1fd3f6e0a014648aedd"},{"path":"scripts/e2e/continuous-media-probe.mjs","lines":"65-72","anchor":"export function sharedParkTail(","role":"split","sha256":"c90a8c9e3b30ef428919542fb8bfd500f342b0ea4ae816241e7efa4072e8ca78"},{"path":"scripts/e2e/continuous-story-split.mjs","lines":"346-353","anchor":"function section(side, chapter)","role":"split","sha256":"79b461ab74f232d8b10ba53b87da4910660e81bd99d2b840fde6df426eb63fd7"}]},{"action":"shushan-chapter-source-rebinding","base":"227854998c932aa322b023358724381a98f51eb4","date":"2026-12-30","evidence":"docs/tasks/evidence/E2E-CH8-1-shushan-20261230.md","scope":"核对同页录制的分片边界。第六章仍使用原山道段，保留原录制和判定。","previousSourceRefs":[{"path":"scripts/e2e/continuous-story-split.mjs","lines":"366-373","anchor":"function section(side, chapter)","role":"split","sha256":"06edf316c4c1cbc9a0feffaa7eb452a56a1dfcd167211392aa63695e37c92754"}]}]}}
-->

# 082–096 · 蛤蟆山惊变

Status: verified
Owner: Codex
Last reviewed: 2026-12-27
Template: test-run-report-v1 / 1.0.0

## Scope

从扬州北门外上山，经过秀才、古董商、金蟾鬼母与野店，沿山路抵达京城门外。基点 `b52616fe5fda91753ede1353c35c39848857e47b` 加各次报告的工作树，内容版本 23，最低可读版本 12。独立分片核读回，串跑只取主线。

## Execution and assertions

在 `scripts/e2e/` 下取对应入口。分别传入 `--engine game`、`--engine reforge`，`--from` 后接同端前驱验证报告。独立录制另加 `--capture`。逐步核输入、落点、推挤、转身、遮挡、切场首亮和收尾。对白核身份、文本、位置、残留和清屏，核实际画面与双声道。普通遭遇首个菜单速胜，剧情战保留脚本触发点和战后结算。

| 分片 | 前驱 | 执行入口 | 必查结果 |
|---|---|---|---|
| 082 | 081 | `yangzhou-north-road.mjs` | 出城后到达蛤蟆山 |
| 083 | 082 | `yangzhou-scholar.mjs` | 秀才支付护送钱，核跟随者与位置 |
| 083-bargain | 082 | `yangzhou-bargain.mjs` | 改走还价条件，核钱数和跟随者 |
| 084 | 083 | `yangzhou-sword.mjs` | 剑圣降落、示警与离开，秀才告辞 |
| 084-alone | 082 | `yangzhou-alone.mjs` | 未接护送，剑圣仍出现，跳过秀才告别 |
| 084-scouts | 083 | `yangzhou-scouts.mjs` | 猎人初问与再问、旅人及山路交接 |
| 085 | 084 | `yangzhou-pass.mjs` | 翻过山口，核接触与场景落脚 |
| 086 | 085 | `yangzhou-merchant.mjs` | 查古董商死因，只取一个布包，再查遗体 |
| 086-plank | 086 | `yangzhou-plank.mjs` | 栈道已塌提示及触发关闭 |
| 087 | 086 | `yangzhou-bridge.mjs` | 路遇负伤女子，进入山洞 |
| 088 | 087 | `yangzhou-cave.mjs` | 进洞问路，核朝向及两次后退 |
| 088-repeat | 088 | `yangzhou-warning-repeat.mjs` | 再次问路与退步 |
| 089 | 088 | `yangzhou-revisit.mjs` | 折返、转身和进门队形 |
| 090 | 089 | `yangzhou-toad.mjs` | 金蟾鬼母现身，核战斗与结算 |
| 091 | 090 | `yangzhou-pearl.mjs` | 取五毒珠后走下方通道 |
| 091-upper | 090 | `yangzhou-upper-passage.mjs` | 取珠后复查不再获珠，走上方通道 |
| 092 | 091 | `yangzhou-descent.mjs` | 洞道十一场接触，核队形、奖励和升级 |
| 093 | 092 | `yangzhou-inn-track.mjs` | 沿山路停在店外 |
| 094 | 093 | `yangzhou-forest.mjs` | 野店引座、黑白苗、一次赤血毒、剑圣画外音与客房还权 |
| 095 | 094 | `yangzhou-rescue.mjs` | 救醒盖罗娇，得知灵儿去向，月如领队 |
| 095-corpses | 094 | `yangzhou-corpses.mjs` | 救人前查看阵亡苗人 |
| 096 | 095 | `yangzhou-capital.mjs` | 山路台阶上行五拍，停在入城阈值外 |
| 096-cow | 095 | `yangzhou-cow.mjs` | 牛叫音效 177，台阶往返和落脚 |

用 `node --experimental-strip-types scripts/e2e/recompare-recording.mjs FRAGMENT GAME_REPORT REFORGE_REPORT OUTPUT_JSON` 重判每对原件。用 `yangzhou-mountain-split.mjs` 加片号、双端验证报告、双端录制报告和两个输出路径核分屏。按[联跑合同](../../contract.md)从 065 一次接续到 096，在 081 尾部按原生时间戳分章。

## Results

月如领队，逍遥跟随，在 s107 [83,22] 朝上还权。再向上一步触发入城，本章停步。救人后按月如领队的队形赶路，保留入城前的现场。独立分支核各自的条件和结果。通用拾取的可达性不计入实际领取次数。

## Evidence

[章节证据](../../../../tasks/evidence/E2E-CH5-1-yangzhou-20261227.md)列出同局面原件与差异复核。[机器回执](../../evidence/e2e-082-096.json)记录来源。[任务卡](../../../../tasks/cards/E2E-CH5-1-yangzhou.md)记录分片清理。

## Revision history

| 日期 | 范围 | 处理 |
|---|---|---|
| 2026-12-27 | 蛤蟆山惊变 | 核同行人、五毒珠、赤血毒与画外音。复核救人后的队形、台阶和入城前还权。 |
