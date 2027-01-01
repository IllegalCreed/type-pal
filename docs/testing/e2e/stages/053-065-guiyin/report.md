---
testingSchema: 2
id: e2e-053-065
evidence: e2e/evidence/e2e-053-065.json
---

<!-- testing-meta
{"schemaVersion":2,"id":"e2e-053-065","evidence":"e2e/evidence/e2e-053-065.json","sourceRefs":[{"path":"scripts/e2e/guiyin-rescue.mjs","lines":"53-60","anchor":"export async function runGuiyinRescue(","role":"caller","sha256":"34256a49992568b124d2bcc6d13142d0474eb688673ab177cb2271c014ce398a"},{"path":"scripts/e2e/guiyin-maidens.mjs","lines":"7-14","anchor":"export const maidens =","role":"caller","sha256":"86526c9bdf8095fc8640f1de070e50c81b0f921115cb7565ed02f2760f54c8e8"},{"path":"scripts/e2e/guiyin-plea.mjs","lines":"34-41","anchor":"export async function runPlea(","role":"caller","sha256":"dc74340b53c640843c2dd3bea22c1911b5ca2a14ac1dbbc557abaa5a38428558"},{"path":"scripts/e2e/guiyin-fork.mjs","lines":"39-46","anchor":"export async function runGuiyinFork(","role":"caller","sha256":"fb7390cf4fb3b945a40b8873a10d0c25fcf0e2acba444187488da7a8fd9de61e"},{"path":"scripts/e2e/guiyin-outpost.mjs","lines":"34-41","anchor":"export async function runOutpost(","role":"caller","sha256":"6c08f33999a75a6ec4408c431a587b1d3b511bf78e8aa510d6a4343408d99fa2"},{"path":"scripts/e2e/guiyin-approach.mjs","lines":"92-95","anchor":"export function runApproach(","role":"caller","sha256":"d277de643b560c8ca6e4c714240a0681160609fc2bc3472ba77656b36302ce3e"},{"path":"scripts/e2e/guiyin-crossing.mjs","lines":"26-29","anchor":"export function runCrossing(","role":"caller","sha256":"6a3c2b1b03e73aa114e0dfa2507d217f5b473656e2f7b51f4888ec038a630233"},{"path":"scripts/e2e/guiyin-ridge.mjs","lines":"86-89","anchor":"export function runRidge(","role":"caller","sha256":"b3177fff587a6f9f99899a3c3b87ee933715990b1168a09858239e244fe12e68"},{"path":"scripts/e2e/guiyin-gate.mjs","lines":"30-33","anchor":"export function runGate(","role":"caller","sha256":"7c2ec6c5bfe2379ad734e4e5783d12feddf2b1156361514fe6c913e9eb11cd58"},{"path":"scripts/e2e/guiyin-maze.mjs","lines":"158-161","anchor":"export function runMaze(","role":"caller","sha256":"6d646033c4616c396313d99561dd472109f25b47e6e5cfdede50235388c09398"},{"path":"scripts/e2e/guiyin-hall.mjs","lines":"22-25","anchor":"export function runHall(","role":"caller","sha256":"17bade4e94f37615968c28d55a2cd07e1e45abddc6a2fff2d49b066575763760"},{"path":"scripts/e2e/guiyin-doors.mjs","lines":"31-38","anchor":"export function runDoors(","role":"caller","sha256":"93217d476384fa629ca7be2355bfdc1434708b11d714d853d295a40bbc21ffe2"},{"path":"scripts/e2e/guiyin-elder.mjs","lines":"37-44","anchor":"export function runElder(","role":"caller","sha256":"db99bceb94ff4222a183ebf916ae55ecc45a7da1cdb6e153d1331a75b1d48b9f"},{"path":"scripts/e2e/guiyin-tunnel.mjs","lines":"21-24","anchor":"export function runTunnel(","role":"caller","sha256":"f57fbda66ad97db966e895127694860f7c2be0739e59e02b67f87eb0de3ea168"},{"path":"scripts/e2e/guiyin-hillside.mjs","lines":"137-140","anchor":"export function runHillside(","role":"caller","sha256":"c97f25434aaf0720b9756e6a1d47b3214c925aee19641cb21e5a653af1bbfef0"},{"path":"scripts/e2e/guiyin-outskirts.mjs","lines":"17-20","anchor":"export function runOutskirts(","role":"caller","sha256":"66215a51a7ccd001aaebcb307b5e5c16f31b5d1652b1f6f82ab90feb25c3e6e1"},{"path":"scripts/e2e/guiyin-guide.mjs","lines":"43-50","anchor":"export function runGuide(","role":"caller","sha256":"6711892b9fc98713df71b22f3a90aa0c8e1310bbbdaaa31aea94a3b80d3390f1"},{"path":"scripts/e2e/guiyin-rescue-compare.mjs","lines":"215-217","anchor":"export async function compareRescue(","role":"comparison","sha256":"225be45dcb2b7963eb48234e80da3ac3b2179fb12e4d68cb69a54432c425eead"},{"path":"scripts/e2e/guiyin-hike-compare.mjs","lines":"47-49","anchor":"export async function compareHike(","role":"comparison","sha256":"e8f814cbe4c28ccb359900d733361c4dae8b058a82f6519b36e57f794994f8ca"},{"path":"scripts/e2e/guiyin-outpost-compare.mjs","lines":"242-244","anchor":"export async function compareOutpost(","role":"comparison","sha256":"e95b5028805cca9e52488ebbbe56384bec3629b948f064dc221665d532f0d2b4"},{"path":"scripts/e2e/guiyin-elder-compare.mjs","lines":"135-137","anchor":"export async function compareElder(","role":"comparison","sha256":"7941f14c8397e4e18ed46bc4b0ca0066b6c4c2f77681e228a78ed0188139ad43"},{"path":"scripts/e2e/guiyin-visits-compare.mjs","lines":"295-302","anchor":"export async function compareVisits(","role":"comparison","sha256":"32d7a6cd7883c86d36e46b13c18517daa187468700b5e1194d0b2ec66ac2cba2"},{"path":"scripts/e2e/guiyin-detours-compare.mjs","lines":"276-280","anchor":"export async function compareDetours(","role":"comparison","sha256":"e265adb5bd5106bbb813888a30379cc2f5f924c5909e75c776ce432bc6fb033c"},{"path":"scripts/e2e/guiyin-hike-cast.mjs","lines":"133-140","anchor":"export function trailCast","role":"draws","sha256":"d9f02d4a9f8663bf6358682a9a0916de340c7eaca1fd4e9328fabc230b7de8d6"},{"path":"scripts/e2e/guiyin-guide-cast.mjs","lines":"188-195","anchor":"export function guideSequence","role":"draws","sha256":"2d9a690a2ce05eb3ab028cafad9d414cc0a8077ca558f9a5104db876954f5c7e"},{"path":"scripts/e2e/guiyin-split.mjs","lines":"31-38","anchor":"await publishStoryBattleSplit(","role":"split","sha256":"f558131d2e4c9f82d9118da1f90ad397143a01a2bfd3cccc777345d7e74a2682"},{"path":"scripts/e2e/continuous-story-split.mjs","lines":"45","anchor":"const finalControl =","role":"split","sha256":"ad923f9f42071b67f7c694b2a5547cb6f545dac7728e8009d45e99b87ccb2a77"}],"publicCallers":["scripts/e2e/guiyin-rescue.mjs","scripts/e2e/guiyin-maidens.mjs","scripts/e2e/guiyin-plea.mjs","scripts/e2e/guiyin-fork.mjs","scripts/e2e/guiyin-outpost.mjs","scripts/e2e/guiyin-approach.mjs","scripts/e2e/guiyin-crossing.mjs","scripts/e2e/guiyin-ridge.mjs","scripts/e2e/guiyin-gate.mjs","scripts/e2e/guiyin-maze.mjs","scripts/e2e/guiyin-hall.mjs","scripts/e2e/guiyin-doors.mjs","scripts/e2e/guiyin-elder.mjs","scripts/e2e/guiyin-tunnel.mjs","scripts/e2e/guiyin-hillside.mjs","scripts/e2e/guiyin-outskirts.mjs","scripts/e2e/guiyin-guide.mjs","scripts/e2e/recompare-recording.mjs","scripts/e2e/guiyin-split.mjs","scripts/e2e/continuous-story-replay-both.mjs --guiyin","scripts/e2e/suzhou-chapter-readback.mjs","scripts/e2e/continuous-story-split.mjs"],"legalInputs":["从同端 052 终档开始，独立分片使用前段验证终档。两户回访、韩医仙复谈、查锁和问路分别从 052、053、061、065 分出。","整章只读一次同端 052，再由同页执行器顺序调用十三段主线。终档另读试走，禁止进入扬州城。"],"businessOracle":{"type":"native-story-replay-and-presentation","assertions":["核每一步与追兵接触先后、转身、遮挡、切场、机关与实际音画。逐页对照对白身份、文字、位置、清页与特效。","验证韩家消息、守卫关卡、洞窟折返、石门触发。普通战首菜单速胜，石长老战保留两回合、剧情与战后救治。","核灵儿与玉佛珠离队、两人同行、密道、后山和扬州城外还权。分支另核复问与复位。"]},"dedupe":{"result":"同页执行复用各段操控与比较。支线各读正式前驱，章末单独核交接与原速双声道分屏。","against":["e2e-contract","e2e-042-052"]},"revision":{"currentSha":"9c76482d50642aa1fe8314640aa472fdf0487268","contentVersion":23,"minimumSaveVersion":12,"history":[{"revision":"9c76482d50642aa1fe8314640aa472fdf0487268","date":"2026-12-27","action":"dual-run-working-tree","evidence":"docs/tasks/evidence/E2E-CH4-1-guiyin-20261227.md","scope":"逐段独立验证及录制、双端同页连续执行。作者授权 Codex 自主验收。"},{"action":"yangzhou-chapters-source-rebinding","base":"b52616fe5fda91753ede1353c35c39848857e47b","date":"2026-12-27","evidence":"docs/tasks/evidence/E2E-CH5-1-yangzhou-20261227.md","scope":"复核鬼阴山下山路线、追击和遮挡，第四章分屏仍停在扬州门外。保留原验证记录。","previousSourceRefs":[{"path":"scripts/e2e/guiyin-hike-compare.mjs","lines":"44-46","anchor":"export async function compareHike(","role":"comparison","sha256":"9edb70bceda3af5ce88a2bcaf1a7f3a7a6a45ca7aa334ae7388ea50e960b6b43"},{"path":"scripts/e2e/guiyin-hike-cast.mjs","lines":"126-133","anchor":"export function trailCast","role":"draws","sha256":"8e01a3898ed619f0bbaf3b95b8dd6b5b6831e151c341e6ce9108370e956611b4"},{"path":"scripts/e2e/continuous-story-split.mjs","lines":"33-40","anchor":"const finalControl =","role":"split","sha256":"a70057036cbc51c9aaf3fcc367d45b0fe68a6620ee51557af1bd25cd6f68905d"}]},{"action":"capital-chapter-source-rebinding","base":"7133fee50e91d9476cde4db2c207a376757b7191","date":"2026-12-28","evidence":"docs/tasks/evidence/E2E-CH7-1-capital-20261228.md","scope":"复核分屏终点的章节选择，第四章仍在扬州城外还权，保留原录制和结论。","previousSourceRefs":[{"path":"scripts/e2e/continuous-story-split.mjs","lines":"47-54","anchor":"const finalControl =","role":"split","sha256":"79b461ab74f232d8b10ba53b87da4910660e81bd99d2b840fde6df426eb63fd7"}]},{"action":"shushan-chapter-source-rebinding","base":"227854998c932aa322b023358724381a98f51eb4","date":"2026-12-30","evidence":"docs/tasks/evidence/E2E-CH8-1-shushan-20261230.md","scope":"复核扬州城外还权的分屏终点。第四章仍取原城外终档，保留原录制和判定。","previousSourceRefs":[{"path":"scripts/e2e/continuous-story-split.mjs","lines":"48-57","anchor":"const finalControl =","role":"split","sha256":"06edf316c4c1cbc9a0feffaa7eb452a56a1dfcd167211392aa63695e37c92754"}]},{"action":"miao-chapter-source-rebinding","base":"ceb8975bb5916a04b6288dd44a2da7ec48e0478a","date":"2027-01-01","evidence":"docs/tasks/evidence/E2E-CH9-1-miao-20270101.md","scope":"复核鬼阴山场景动画的帧序和分屏终点。新增的两种动画精灵只在大理出现，第四章仍在扬州城外还权。保留原实录和判定。","previousSourceRefs":[{"path":"scripts/e2e/guiyin-hike-cast.mjs","lines":"128-135","anchor":"export function trailCast","role":"draws","sha256":"9072c68c0a7fffedf7f704b6e48ad19693f61989aab8945c01e8208cea632202"},{"path":"scripts/e2e/continuous-story-split.mjs","lines":"49-60","anchor":"const finalControl =","role":"split","sha256":"6df0fea2197f245a14cc59621cd27906f1757e622901645f3855ff591dc2e2c2"}]}]}}
-->

# 053–065 · 鬼阴山、鬼阴坛与扬州城外

Status: verified
Owner: Codex
Last reviewed: 2026-12-27
Template: test-run-report-v1 / 1.0.0

## Scope

从白河村回村终档走到扬州城外。基点 `9c76482d50642aa1fe8314640aa472fdf0487268` 加各次报告的工作树，内容版本 23，最低可读版本 12。支线各自验证，不把结果接到下一段。

## Execution and assertions

在 `scripts/e2e/` 下取对应入口。分别传入 `--engine game`、`--engine reforge` 和 `--from` 后接同端前驱验证报告。独立录制另加 `--capture`。逐步核按键、落点、推挤、追击、镜头、实绘精灵和音画。按脚本核对白槽位、头像、字形、清页与还权。普通遭遇首个菜单速胜。

| 分片 | 执行入口 | 必查结果 |
|---|---|---|
| 053 | `guiyin-rescue.mjs` | 听韩医仙说明梦慈被带走，七页后还权 |
| 053-maidens | `guiyin-maidens.mjs` | 另读 052，探访两户人家，核问名、报恩及转身 |
| 053-plea | `guiyin-plea.mjs` | 另读 053，连续两次确认韩医仙的请求 |
| 054 | `guiyin-fork.mjs` | 经村桥和岔路到山口，尚未触发守卫 |
| 055 | `guiyin-outpost.mjs` | 守卫开战前五页对白，首个菜单速胜后两人让路 |
| 056 | `guiyin-approach.mjs` | 进洞，核两场遭遇和出口选曲条件 |
| 057 | `guiyin-crossing.mjs` | 进入西洞，再从另一出口绕回 |
| 058 | `guiyin-ridge.mjs` | 提早一格拐弯，核两次追击、三人队形、进洞、出洞和到山顶的落点与首亮 |
| 059 | `guiyin-gate.mjs` | 从山顶进鬼阴坛 |
| 060 | `guiyin-maze.mjs` | 迷宫内五次接触，核追兵、遮挡与灯火 |
| 061 | `guiyin-hall.mjs` | 接近石门，在梦慈发出警告前停下 |
| 061-doors | `guiyin-doors.mjs` | 另读 061，推同一石门的左右两处，提示自动清除 |
| 062 | `guiyin-elder.mjs` | 保留石长老剧情战及战后救治，核八页战内对白和三十八页场景对白 |
| 063 | `guiyin-tunnel.mjs` | 逍遥和月如走到密道内，停在出口前两步 |
| 064 | `guiyin-hillside.mjs` | 出密道后不停步，核后山六场遭遇、奖励与配乐 |
| 065 | `guiyin-outskirts.mjs` | 停在扬州城外，尚未进入城门触发区 |
| 065-guide | `guiyin-guide.mjs` | 另读 065，盖罗娇问路及复问，核两次转向与复位 |

用 `node --experimental-strip-types scripts/e2e/recompare-recording.mjs FRAGMENT GAME_REPORT REFORGE_REPORT OUTPUT_JSON` 重判每对原件。用 `guiyin-split.mjs` 加片号、双端验证报告、双端录制报告和两个输出路径核分屏。整章按[同页执行合同](../../contract.md)从 052 一次接续到 065。

## Results

两端在 s083 的 `[101,-7]` 朝上还权，逍遥和月如在队，灵儿和玉佛珠已离队。独立分支复问后盖罗娇恢复朝上。后续主线保留问路前状态。沿路通用物品的可达性核查与剧情分支实操分开记录。

## Evidence

[章节证据](../../../../tasks/evidence/E2E-CH4-1-guiyin-20261227.md)列出同局面原件与差异复核。[机器回执](../../evidence/e2e-053-065.json)记录来源。[任务卡](../../../../tasks/cards/E2E-CH4-1-guiyin.md)记录分片清理。

## Revision history

| 日期 | 范围 | 处理 |
|---|---|---|
| 2026-12-27 | 鬼阴山与鬼阴坛 | 修正守卫、追击段路线、配乐、自动提示与过场确认，复核救治演员的走位与离场。 |
| 2026-12-27 | 扬州城外 | 核进城前还权、问路复谈及复位。 |
