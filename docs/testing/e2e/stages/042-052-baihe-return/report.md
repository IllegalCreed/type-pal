---
testingSchema: 2
id: e2e-042-052
evidence: e2e/evidence/e2e-042-052.json
---

<!-- testing-meta
{"schemaVersion":2,"id":"e2e-042-052","evidence":"e2e/evidence/e2e-042-052.json","sourceRefs":[{"path":"scripts/e2e/jade-courtyard.mjs","lines":"30-37","anchor":"export async function runCourtyard(","role":"caller","sha256":"e2d5e70a4f2602d67fa468cecb8092eb1469a54294f41b4cb04841c18b811673"},{"path":"scripts/e2e/jade-courtyard-compare.mjs","lines":"222-224","anchor":"export async function compareCourtyard(","role":"comparison","sha256":"b6f08b0d94ccc7ab35c4582a8bf959f2aa16b4e4dd94c4b52fae991739557811"},{"path":"scripts/e2e/jade-abbot.mjs","lines":"50-57","anchor":"export async function runAbbot(","role":"caller","sha256":"377e27084146f47e0330754290c52b601de0ad3ce12d354ef49496710e26e3e7"},{"path":"scripts/e2e/jade-abbot-compare.mjs","lines":"91-93","anchor":"export async function compareAbbot(","role":"comparison","sha256":"384067c031ea8f3c5c047c448ab2e6c9fea7d93f52bafaf3117148c9a1a1d1d9"},{"path":"scripts/e2e/baihe-passage.mjs","lines":"47-54","anchor":"export async function runPassage(","role":"caller","sha256":"8e41874f1780dc7150c7abc26903f3865e33c7d9871a09fd16c103da21ad2d6f"},{"path":"scripts/e2e/baihe-passage-compare.mjs","lines":"229-231","anchor":"export async function comparePassage(","role":"comparison","sha256":"f3ce1ca272eb498d7810ffd098e2a557a20891c1126785bd11b194e47bac23ac"},{"path":"scripts/e2e/baihe-bead.mjs","lines":"52-59","anchor":"export async function runBead(","role":"caller","sha256":"f2e7f2990ee8d664ae91e4edcfd6d24ffefb4a619ef54203381ef99eefba0740"},{"path":"scripts/e2e/baihe-bead-compare.mjs","lines":"210-212","anchor":"export async function compareBead(","role":"comparison","sha256":"7d1001da1181e9b25ee2089505a71fa28d55be9b235f51cd5fd2cd843a5057cd"},{"path":"scripts/e2e/baihe-tomb.mjs","lines":"67-74","anchor":"export async function runTomb(","role":"caller","sha256":"2e7c5cf5330da1964ee10eae8a5dda2a52448fb3d966ffe23ff9f8591524e4ee"},{"path":"scripts/e2e/baihe-tomb-compare.mjs","lines":"237-244","anchor":"export async function compareTomb(","role":"comparison","sha256":"b74d544e9fb9bf6a161c29c613fc42bc6ceb3330723cde66333643e891689cf4"},{"path":"scripts/e2e/baihe-crypt.mjs","lines":"12-19","anchor":"export async function runCrypt(","role":"caller","sha256":"1e99019975f4d61c5e281a2d10654d2be2d01c5386eaf8a8257dd22c624c4a94"},{"path":"scripts/e2e/baihe-tomb-compare.mjs","lines":"247-249","anchor":"export async function compareCrypt(","role":"comparison","sha256":"b74d544e9fb9bf6a161c29c613fc42bc6ceb3330723cde66333643e891689cf4"},{"path":"scripts/e2e/baihe-general.mjs","lines":"49-56","anchor":"export async function runGeneral(","role":"caller","sha256":"619e26c43efc7f649049db05b6f075dcdd42add8db487a820192868b70e03f90"},{"path":"scripts/e2e/baihe-general-compare.mjs","lines":"219-221","anchor":"export async function compareGeneral(","role":"comparison","sha256":"2a89b5714191910940b9d77ac2f81d8c8afb197ef62b8086c5cb7912b6cbeec8"},{"path":"scripts/e2e/baihe-bridges.mjs","lines":"33-40","anchor":"export async function runBridges(","role":"caller","sha256":"5f7ea469f1c008e154555033ee42242409a144b257be080351e5424620ba070d"},{"path":"scripts/e2e/baihe-pool-compare.mjs","lines":"255-260","anchor":"export const compareBridges =","role":"comparison","sha256":"21f4374736d757d6ee674118db8cb4da9fde8ad0fd88293c2120cb97b3c12269"},{"path":"scripts/e2e/baihe-pool.mjs","lines":"34-41","anchor":"export async function runPool(","role":"caller","sha256":"66f24223348754fba4f36eb7d9cbc97e14eb3399640531fa97b09bc3f7b3e384"},{"path":"scripts/e2e/baihe-pool-compare.mjs","lines":"257-260","anchor":"export const comparePool =","role":"comparison","sha256":"21f4374736d757d6ee674118db8cb4da9fde8ad0fd88293c2120cb97b3c12269"},{"path":"scripts/e2e/baihe-red-king.mjs","lines":"63-70","anchor":"export async function runRedKing(","role":"caller","sha256":"883dfbad4e50a2b1682097e45e86b55f51c22d2dbbf4b4fe17bead2fb11d9668"},{"path":"scripts/e2e/baihe-red-king-compare.mjs","lines":"144-146","anchor":"export async function compareRedKing(","role":"comparison","sha256":"754d2dd69d8b869561dd9170d89375beda9ad6136af16e6d1ef743e1157122d3"},{"path":"scripts/e2e/baihe-return.mjs","lines":"96-103","anchor":"export async function runReturn(","role":"caller","sha256":"bfe8fca879d6826d8ff3df7aae023eb2167c37513fa4297f9cdec057f274eb0a"},{"path":"scripts/e2e/baihe-return-compare.mjs","lines":"132-133","anchor":"export const compareReturn =","role":"comparison","sha256":"0b6b72ce1c400dc3b8bef84c3730d6e0370d5396f35762af6eb82b253cb76da2"},{"path":"scripts/e2e/jade-courtyard-monk.mjs","lines":"189-196","anchor":"export function courtyardMonk","role":"draws","sha256":"5a51f5a7faa97e83ded845771b143bd09bae40f856979a74732e06c291b6bf6f"},{"path":"scripts/e2e/baihe-skull.mjs","lines":"6-13","anchor":"export async function runSkull","role":"caller","sha256":"6acc8aaaeef613eb84724ec59c998db4f1cb7f3d64588d2c21f6f40e2a6e167b"},{"path":"scripts/e2e/baihe-pool-compare.mjs","lines":"259-260","anchor":"export const compareSkull","role":"comparison","sha256":"21f4374736d757d6ee674118db8cb4da9fde8ad0fd88293c2120cb97b3c12269"},{"path":"scripts/e2e/continuous-story-split.mjs","lines":"45","anchor":"const finalControl =","role":"split","sha256":"ad923f9f42071b67f7c694b2a5547cb6f545dac7728e8009d45e99b87ccb2a77"}],"publicCallers":["scripts/e2e/jade-courtyard.mjs","scripts/e2e/jade-abbot.mjs","scripts/e2e/baihe-passage.mjs","scripts/e2e/baihe-bead.mjs","scripts/e2e/baihe-tomb.mjs","scripts/e2e/baihe-crypt.mjs","scripts/e2e/baihe-general.mjs","scripts/e2e/baihe-bridges.mjs","scripts/e2e/baihe-pool.mjs","scripts/e2e/baihe-red-king.mjs","scripts/e2e/baihe-return.mjs","scripts/e2e/baihe-skull.mjs","scripts/e2e/recompare-recording.mjs","scripts/e2e/continuous-story-replay-both.mjs --baihe","scripts/e2e/suzhou-chapter-readback.mjs","scripts/e2e/continuous-story-split.mjs"],"legalInputs":["独立执行从同端正式 041 山门外终档起步。每段使用上段验证终档。检查骷髅头另读 050，不写回主线。","连续执行只在开头读同端 036 终档，复用 037 至 052 的操控与比较逻辑。另读终档试走不计入主线。"],"businessOracle":{"type":"native-story-replay-and-presentation","assertions":["从双端交接推算每一步、触发对象、自动行为与参与者实绘。逐页核发言、槽位、字形、清页、镜头、遮挡、特效和声音。","验证方丈战、未装备时的阻挡、玉佛珠装备、将军冢机关、僵尸王战与血池桥面。普通战首个可操作菜单速胜。","按原值和实际成长结果核赤鬼王结算、土灵珠、飞岩术及三次传送。回村可控，向右另读试走一步。"]},"dedupe":{"result":"复用单段的执行器、比较器和分屏。整章只追加交接、同页连续性与终点证据。","against":["e2e-contract","e2e-041"]},"revision":{"currentSha":"6c2b43cb427d660b1e4e4ce94211d431192dda85","contentVersion":23,"minimumSaveVersion":12,"history":[{"revision":"6c2b43cb427d660b1e4e4ce94211d431192dda85","date":"2026-12-26","action":"dual-run-working-tree","evidence":"docs/tasks/evidence/E2E-CH3-1-baihe-20261226.md","scope":"原生验证和独立录制各有双端报告。作者授权 Codex 逐段核验。"},{"action":"guiyin-chapter-source-rebinding","base":"9c76482d50642aa1fe8314640aa472fdf0487268","date":"2026-12-27","evidence":"docs/tasks/evidence/E2E-CH4-1-guiyin-20261227.md","scope":"核第三章分屏仍取回村终点、完整双端边界和分屏前重比。第四章另核扬州城外终点。保留原执行与验收范围。","previousSourceRefs":[{"path":"scripts/e2e/continuous-story-split.mjs","lines":"30-37","anchor":"const finalControl =","role":"split","sha256":"20613795222ebbcc2ad2c1215d3efe9ddfb7e81d9d942497c5487ba1681becb3"}]},{"action":"yangzhou-chapters-source-rebinding","base":"b52616fe5fda91753ede1353c35c39848857e47b","date":"2026-12-27","evidence":"docs/tasks/evidence/E2E-CH5-1-yangzhou-20261227.md","scope":"复核回村交接和终点仍按第三章裁定。新增两章分屏不改旧录像与结论。","previousSourceRefs":[{"path":"scripts/e2e/continuous-story-split.mjs","lines":"33-40","anchor":"const finalControl =","role":"split","sha256":"a70057036cbc51c9aaf3fcc367d45b0fe68a6620ee51557af1bd25cd6f68905d"}]},{"action":"capital-chapter-source-rebinding","base":"7133fee50e91d9476cde4db2c207a376757b7191","date":"2026-12-28","evidence":"docs/tasks/evidence/E2E-CH7-1-capital-20261228.md","scope":"分屏新增蜀山山门终点。第三章仍以返回白河村还权为准，保留原录制和结论。","previousSourceRefs":[{"path":"scripts/e2e/continuous-story-split.mjs","lines":"47-54","anchor":"const finalControl =","role":"split","sha256":"79b461ab74f232d8b10ba53b87da4910660e81bd99d2b840fde6df426eb63fd7"}]},{"action":"shushan-chapter-source-rebinding","base":"227854998c932aa322b023358724381a98f51eb4","date":"2026-12-30","evidence":"docs/tasks/evidence/E2E-CH8-1-shushan-20261230.md","scope":"复核白河村还权的分屏终点。第三章仍取原回村终档，保留原录制和判定。","previousSourceRefs":[{"path":"scripts/e2e/continuous-story-split.mjs","lines":"48-57","anchor":"const finalControl =","role":"split","sha256":"06edf316c4c1cbc9a0feffaa7eb452a56a1dfcd167211392aa63695e37c92754"}]},{"action":"miao-chapter-source-rebinding","base":"ceb8975bb5916a04b6288dd44a2da7ec48e0478a","date":"2027-01-01","evidence":"docs/tasks/evidence/E2E-CH9-1-miao-20270101.md","scope":"核对分屏终点改从章节登记读取后，第三章仍在白河村还权。保留原实录和判定。","previousSourceRefs":[{"path":"scripts/e2e/continuous-story-split.mjs","lines":"49-60","anchor":"const finalControl =","role":"split","sha256":"6df0fea2197f245a14cc59621cd27906f1757e622901645f3855ff591dc2e2c2"}]}]}}
-->

# 042–052 · 玉佛寺、将军冢与赤鬼王战后回村

Status: verified
Owner: Codex
Last reviewed: 2026-12-26
Template: test-run-report-v1 / 1.0.0

## Scope

从玉佛寺山门外进殿，过黑水镇和乱葬岗，打败将军与赤鬼王，回到白河村。基点 `6c2b43cb427d660b1e4e4ce94211d431192dda85` 加各次原件所记工作树，内容版本 23，最低存档版本 12。以下结果按分段验证和独立录制统计。连续执行、支线和编辑器各自留证。

## Execution and assertions

每一行的入口文件均在 `scripts/e2e/`。独立验证传入 `--engine game` 或 `--engine reforge` 及 `--from` 加同端上一段正式报告。独立录制另加 `--capture`，不以录制终档接续。按原盘脚本和地图核触发顺序、每步站位、可见动作、对白、清页、过渡和声音。剧情战保留实际演出和结算。前台战斗不含剧情时首个可操作菜单速胜。

| 分片 | 执行入口 | 必查结果 |
|---|---|---|
| 042 | `jade-courtyard.mjs` | 争执、引见、路僧巡行、殿灯与 25 次对白确认 |
| 043 | `jade-abbot.mjs` | 守殿僧、智修召唤与战败演出、56 页对白、玉佛珠及众人离寺 |
| 044 | `baihe-passage.mjs` | 途经黑水镇，三次普通遭遇，未佩戴玉佛珠 |
| 045 | `baihe-bead.mjs` | 阴气逼退，选灵儿佩戴玉佛珠，验证石阶双向通行 |
| 046 | `baihe-tomb.mjs` | 十一处踏板、三次换层、五场遭遇 |
| 047 | `baihe-crypt.mjs` | 经上层返回下层，四场遭遇，距石棺触发点一步 |
| 048 | `baihe-general.mjs` | 七页对白、震屏、坍塌过场和血池重聚 |
| 049 | `baihe-bridges.mjs` | 五个踏板和八处桥面逐帧起落 |
| 050 | `baihe-pool.mjs` | 过桥，三场遭遇，停在赤鬼王触发区外 |
| 051 | `baihe-red-king.mjs` | 现身、战斗、结算、土灵珠和 17 页对白 |
| 052 | `baihe-return.mjs` | 三次传送、黑水镇步行、回村及还权 |

复核每对原件用 `node --experimental-strip-types scripts/e2e/recompare-recording.mjs FRAGMENT GAME_REPORT REFORGE_REPORT OUTPUT_JSON`。依赖发生变化时先比对对应执行时的来源与输入。连续执行用[章节合同](../../contract.md)中的同页命令。血池骷髅头用 `baihe-skull.mjs` 从 050 独立出发。

## Results

分片验证与独立录制均到达 `s049 [69,9]`，朝右，三人可控。另读向右一步到 `[70,9]`。赤鬼王战后获得 950 经验和 1,750 文，余额 12,825 文。灵儿学会飞岩术。逍遥的气血、真气上限在 037 入场时已有差值，逐端回算成长并另列绝对值。支线重复查看骷髅头不重复发物，主线未拿这两个傀儡虫。

## Evidence

[双端实测记录](../../../../tasks/evidence/E2E-CH3-1-baihe-20261226.md)保留原件路径、摘要与交接范围。[机器回执](../../evidence/e2e-042-052.json)绑定来源。[任务卡](../../../../tasks/cards/E2E-CH3-1-baihe.md)记载复验与留存结果。

## Revision history

| 日期 | 范围 | 处理 |
|---|---|---|
| 2026-12-26 | 巡行与战后实绘 | 将跨段动作绑定到上一段实际开始的命令，复核首亮姿态与明雷恢复。 |
| 2026-12-26 | 土灵珠与回村 | 核离场姿势冻结、切场时配乐、原生震屏和过场，验证回村读回。 |
