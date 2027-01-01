---
testingSchema: 2
id: e2e-066-081
evidence: e2e/evidence/e2e-066-081.json
---

<!-- testing-meta
{"schemaVersion":2,"id":"e2e-066-081","evidence":"e2e/evidence/e2e-066-081.json","sourceRefs":[{"path":"scripts/e2e/yangzhou-arrival.mjs","lines":"79-79","anchor":"if (directStoryCommand(import.meta.url)) await runArrival(","role":"caller","sha256":"fc770505ff2d8d4efd5aa82a079a984c42c81bb6b01914d3bb0f9773272b946c"},{"path":"scripts/e2e/yangzhou-gates.mjs","lines":"91-91","anchor":"if (directStoryCommand(import.meta.url)) await runGates(","role":"caller","sha256":"82b323411d3fff68c5992b563deefbf033da1d9e7244297b0ce88fad9864eeb5"},{"path":"scripts/e2e/yangzhou-shops.mjs","lines":"150-150","anchor":"if (directStoryCommand(import.meta.url)) await runShops(","role":"caller","sha256":"3086afc7184bfbba7e52dc09831599ae002c0fefae4c71391dcedfa50ba08fa0"},{"path":"scripts/e2e/yangzhou-lodging.mjs","lines":"74-74","anchor":"if (directStoryCommand(import.meta.url)) await runLodging(","role":"caller","sha256":"134628080465c95294b88b8c928b048605df033cc33ba5c1f014fa9471d7cf49"},{"path":"scripts/e2e/yangzhou-guests.mjs","lines":"92-92","anchor":"if (directStoryCommand(import.meta.url)) await runGuests(","role":"caller","sha256":"f0e7372c0041c2550971589eac824d73d356b28fe828a97a267b67d346884c87"},{"path":"scripts/e2e/yangzhou-night.mjs","lines":"64-64","anchor":"if (directStoryCommand(import.meta.url)) await runNight(","role":"caller","sha256":"3d3747913bfe588d6644f7a8c0f22c4e7fa85ad3cebd56539492b906c94b41a8"},{"path":"scripts/e2e/yangzhou-inn.mjs","lines":"89-89","anchor":"if (directStoryCommand(import.meta.url)) await runInn(","role":"caller","sha256":"4e7fab158f16608651151fd9e614e8a0a235ec738badd4622cea09623bcfd383"},{"path":"scripts/e2e/yangzhou-window.mjs","lines":"87-87","anchor":"if (directStoryCommand(import.meta.url)) await runWindow(","role":"caller","sha256":"6a2dc8ac05689aa04a04665c714058272eff2ae7c07961903f3acb3a60d27b07"},{"path":"scripts/e2e/yangzhou-patrol.mjs","lines":"51-51","anchor":"if (directStoryCommand(import.meta.url)) await runPatrol(","role":"caller","sha256":"29f944e22175d0793866db66ea9405dd305a452c0a2dc3aa28ddbf926516ae1e"},{"path":"scripts/e2e/yangzhou-roof.mjs","lines":"59-59","anchor":"if (directStoryCommand(import.meta.url)) await runRoof(","role":"caller","sha256":"b40adba5814794a7e0060ee385df118babfb64a70ff3a050e734d03b66313b9e"},{"path":"scripts/e2e/yangzhou-pickup.mjs","lines":"66-66","anchor":"if (directStoryCommand(import.meta.url)) await runPickup(","role":"caller","sha256":"10f0280078c4df24f2287398c667825cb38813dca6676aabef4df08430fb8dbb"},{"path":"scripts/e2e/yangzhou-keeper.mjs","lines":"9-9","anchor":"if (directStoryCommand(import.meta.url)) await runKeeper(","role":"caller","sha256":"5a8c13ffe2d0446f535ed283face91282aa7d1dcec776dfe3432b8740511da72"},{"path":"scripts/e2e/yangzhou-laments.mjs","lines":"84-84","anchor":"if (directStoryCommand(import.meta.url)) await runLaments(","role":"caller","sha256":"40eba967395cd7565396682b5f979a1f4da36927e37201bbde743031a3701851"},{"path":"scripts/e2e/yangzhou-delivery.mjs","lines":"62-62","anchor":"if (directStoryCommand(import.meta.url)) await runDelivery(","role":"caller","sha256":"d06b75c8162493bda258357a83fe8e83efc59b871e121f6d448272b082075456"},{"path":"scripts/e2e/yangzhou-mansion.mjs","lines":"67-67","anchor":"if (directStoryCommand(import.meta.url)) await runMansion(","role":"caller","sha256":"444b98f4885290b0a5be291389316a8c181df270cbeccff327b4cfda0cc11bf1"},{"path":"scripts/e2e/yangzhou-ji.mjs","lines":"38-38","anchor":"if (directStoryCommand(import.meta.url)) await runJi(","role":"caller","sha256":"f88468e0159b927b4a5262537417d741dbb4d4ca0ef650008c62bd559003fd77"},{"path":"scripts/e2e/yangzhou-pursuit.mjs","lines":"95-95","anchor":"if (directStoryCommand(import.meta.url)) await runPursuit(","role":"caller","sha256":"ca6341fb50007eabafcf28300e39a2d2bdbe46e8bff60ae2d1a25d2eb683c689"},{"path":"scripts/e2e/yangzhou-well.mjs","lines":"61-61","anchor":"if (directStoryCommand(import.meta.url)) await runWell(","role":"caller","sha256":"a922a60ada6307b9149674467a6aa6565c1905b7c5e4c99aa33b0097d7c081fa"},{"path":"scripts/e2e/yangzhou-trial.mjs","lines":"96-96","anchor":"if (directStoryCommand(import.meta.url)) await runTrial(","role":"caller","sha256":"50d8626215570e6621fbc94ca398ea68910fd015ca24f9ca04008afdc4d02af9"},{"path":"scripts/e2e/yangzhou-clues.mjs","lines":"9-9","anchor":"if (directStoryCommand(import.meta.url)) await runClues(","role":"caller","sha256":"6eb50ed720fd0ff89dae4b5db0c32f7784665ab1d6f44a6e3933e9008c17bb60"},{"path":"scripts/e2e/yangzhou-yueru.mjs","lines":"6-6","anchor":"if (directStoryCommand(import.meta.url)) await runYueru(","role":"caller","sha256":"eaaf9337c8b8884da00ee8be94ec1bff57e3dbce2b4384dde037dcf5c4e9d7da"},{"path":"scripts/e2e/yangzhou-passage.mjs","lines":"44-44","anchor":"if (directStoryCommand(import.meta.url)) await runPassage(","role":"caller","sha256":"45914f540573333189f80f46f5cec540702a8c3ecb9e87ec7cdb81cfb5a52402"},{"path":"scripts/e2e/yangzhou-verdict.mjs","lines":"119-119","anchor":"if (directStoryCommand(import.meta.url)) await runVerdict(","role":"caller","sha256":"7bd6c9359a20bb77a4c6631cdbdd28c004adf769b3f077bebbe6295c89810079"},{"path":"scripts/e2e/yangzhou-friends.mjs","lines":"9-9","anchor":"if (directStoryCommand(import.meta.url)) await runFriends(","role":"caller","sha256":"705a61feac31f91908254ca613a6998fc4c45ca28f983c75bbd17bd73c7be9c5"},{"path":"scripts/e2e/yangzhou-thief.mjs","lines":"6-6","anchor":"if (directStoryCommand(import.meta.url)) await runThief(","role":"caller","sha256":"95da3b32372c289b6ce0368047fd1978057040f983ce8fde939f760c52600b4b"},{"path":"scripts/e2e/yangzhou-exit-gate.mjs","lines":"78-78","anchor":"if (directStoryCommand(import.meta.url)) await runExitGate(","role":"caller","sha256":"40ecc919daa50693a828795f50c09d905c92305645feae11b28d5813cd1f689e"},{"path":"scripts/e2e/yangzhou-chapter.mjs","lines":"90-97","anchor":"export function yangzhouChapters(","role":"comparison","sha256":"4d3cbae5f09ba84b69dc601b483a0e3be19f432174499294f8890919efff0a16"},{"path":"scripts/e2e/yangzhou-ambient.mjs","lines":"26-33","anchor":"export function ambientTasks(","role":"comparison","sha256":"f0dd634a8d6a6944e2108a80dc715b76af746b2b83febc5fb369440973d51f9e"},{"path":"scripts/e2e/yangzhou-chapter-checks.mjs","lines":"29-36","anchor":"export const yangzhouComparators =","role":"comparison","sha256":"21d99700d6e44f81d76614599c329350b5ea85b24cc3b602be131318bc4e2ccb"},{"path":"scripts/e2e/yangzhou-exit-gate-compare.mjs","lines":"449-451","anchor":"export async function compareExitGate(","role":"comparison","sha256":"4ee505340749414027d8853c53cc9b57a2575a705e1562c7ada767520bc32c5e"},{"path":"scripts/e2e/yangzhou-split.mjs","lines":"61-68","anchor":"await publishStoryBattleSplit(","role":"split","sha256":"1024b8a448344d69760f7dcf7e83e113e94b5ca860526322e782162401e000d7"},{"path":"scripts/e2e/continuous-story-split.mjs","lines":"354-361","anchor":"function section(side, chapter)","role":"split","sha256":"ad923f9f42071b67f7c694b2a5547cb6f545dac7728e8009d45e99b87ccb2a77"}],"publicCallers":["scripts/e2e/yangzhou-arrival.mjs","scripts/e2e/yangzhou-gates.mjs","scripts/e2e/yangzhou-shops.mjs","scripts/e2e/yangzhou-lodging.mjs","scripts/e2e/yangzhou-guests.mjs","scripts/e2e/yangzhou-night.mjs","scripts/e2e/yangzhou-inn.mjs","scripts/e2e/yangzhou-window.mjs","scripts/e2e/yangzhou-patrol.mjs","scripts/e2e/yangzhou-roof.mjs","scripts/e2e/yangzhou-pickup.mjs","scripts/e2e/yangzhou-keeper.mjs","scripts/e2e/yangzhou-laments.mjs","scripts/e2e/yangzhou-delivery.mjs","scripts/e2e/yangzhou-mansion.mjs","scripts/e2e/yangzhou-ji.mjs","scripts/e2e/yangzhou-pursuit.mjs","scripts/e2e/yangzhou-well.mjs","scripts/e2e/yangzhou-trial.mjs","scripts/e2e/yangzhou-clues.mjs","scripts/e2e/yangzhou-yueru.mjs","scripts/e2e/yangzhou-passage.mjs","scripts/e2e/yangzhou-verdict.mjs","scripts/e2e/yangzhou-friends.mjs","scripts/e2e/yangzhou-thief.mjs","scripts/e2e/yangzhou-exit-gate.mjs","scripts/e2e/recompare-recording.mjs","scripts/e2e/yangzhou-split.mjs","scripts/e2e/continuous-story-replay-both.mjs --yangzhou","scripts/e2e/suzhou-chapter-readback.mjs","scripts/e2e/continuous-story-split.mjs"],"legalInputs":["独立分片读同端前驱验证报告，支线另起，不接入主线。","两章联跑时每端仅恢复一次 065，不经 065-guide。081 与 082 共用页面和现场，不读档。"],"businessOracle":{"type":"native-story-replay-and-presentation","assertions":["逐步核输入、落点、推挤、转身、遮挡、切场首亮和收尾。对白核身份、文本、位置、残留和清屏，核实际画面与双声道。","从扬州城外入城，经过夜宿、追贼、失物、审案与平反，领赏后穿过北门。两人出北门，在 s105 [74,60] 朝上还权。","核四店交易、支线与公堂行杖节奏，探监扣款与领赏只在对应条件生效。"]},"dedupe":{"result":"独立验证和同页执行复用相同操控和原始日志比较。两章按出扬州点分开验收，分支各有独立前驱与终档。","against":["e2e-contract","e2e-053-065"]},"revision":{"currentSha":"b52616fe5fda91753ede1353c35c39848857e47b","contentVersion":23,"minimumSaveVersion":12,"history":[{"revision":"b52616fe5fda91753ede1353c35c39848857e47b","date":"2026-12-27","action":"dual-run-working-tree","evidence":"docs/tasks/evidence/E2E-CH5-1-yangzhou-20261227.md","scope":"双端验证、复录和同页联跑。作者授权 Codex 自主验收。"},{"action":"capital-chapter-source-rebinding","base":"7133fee50e91d9476cde4db2c207a376757b7191","date":"2026-12-28","evidence":"docs/tasks/evidence/E2E-CH7-1-capital-20261228.md","scope":"复核第五章从同页录制中按出城边界分片。保留原扬州段及结论。","previousSourceRefs":[{"path":"scripts/e2e/continuous-story-split.mjs","lines":"346-353","anchor":"function section(side, chapter)","role":"split","sha256":"79b461ab74f232d8b10ba53b87da4910660e81bd99d2b840fde6df426eb63fd7"}]},{"action":"shushan-chapter-source-rebinding","base":"227854998c932aa322b023358724381a98f51eb4","date":"2026-12-30","evidence":"docs/tasks/evidence/E2E-CH8-1-shushan-20261230.md","scope":"核对同页录制的分片边界。第五章仍使用原扬州段，保留原录制和判定。","previousSourceRefs":[{"path":"scripts/e2e/continuous-story-split.mjs","lines":"366-373","anchor":"function section(side, chapter)","role":"split","sha256":"06edf316c4c1cbc9a0feffaa7eb452a56a1dfcd167211392aa63695e37c92754"}]},{"action":"miao-chapter-source-rebinding","base":"ceb8975bb5916a04b6288dd44a2da7ec48e0478a","date":"2027-01-01","evidence":"docs/tasks/evidence/E2E-CH9-1-miao-20270101.md","scope":"核对扬州环境声调用者、081 切分位置与原录制边界。保留原实录和判定。","previousSourceRefs":[{"path":"scripts/e2e/yangzhou-ambient.mjs","lines":"14-21","anchor":"export function ambientTasks(","role":"comparison","sha256":"1a7133941c5b347c9ef23f0a8cb9239d4e12123dbba3892acd5fcad326310cc7"},{"path":"scripts/e2e/continuous-story-split.mjs","lines":"369-376","anchor":"function section(side, chapter)","role":"split","sha256":"6df0fea2197f245a14cc59621cd27906f1757e622901645f3855ff591dc2e2c2"}]}]}}
-->

# 066–081 · 扬州擒贼

Status: verified
Owner: Codex
Last reviewed: 2026-12-27
Template: test-run-report-v1 / 1.0.0

## Scope

从扬州城外入城，经过夜宿、追贼、失物、审案与平反，领赏后穿过北门。基点 `b52616fe5fda91753ede1353c35c39848857e47b` 加各次报告的工作树，内容版本 23，最低可读版本 12。独立分片核读回，串跑只取主线。

## Execution and assertions

在 `scripts/e2e/` 下取对应入口。分别传入 `--engine game`、`--engine reforge`，`--from` 后接同端前驱验证报告。独立录制另加 `--capture`。逐步核输入、落点、推挤、转身、遮挡、切场首亮和收尾。对白核身份、文本、位置、残留和清屏，核实际画面与双声道。普通遭遇首个菜单速胜，剧情战保留脚本触发点和战后结算。

| 分片 | 前驱 | 执行入口 | 必查结果 |
|---|---|---|---|
| 066 | 065 | `yangzhou-arrival.mjs` | 巡捕封城，到客栈大堂 |
| 066-gates | 066 | `yangzhou-gates.mjs` | 北门、姬宅、县衙与牢门的拒绝条件 |
| 066-shops | 066 | `yangzhou-shops.mjs` | 街摊、兵器铺、药铺买入与当铺卖出，核物价、库存与钱数 |
| 067 | 066 | `yangzhou-lodging.mjs` | 投宿与上楼，三名无赖依次倒下 |
| 067-guests | 067 | `yangzhou-guests.mjs` | 女子复问与古董商对封城、失窃的担忧 |
| 068 | 067 | `yangzhou-night.mjs` | 夜间喊贼、转场与两人造型 |
| 069 | 068 | `yangzhou-inn.mjs` | 客栈追贼和逃离时的走位 |
| 070 | 069 | `yangzhou-window.mjs` | 翻窗落脚、镜头与屋顶还权 |
| 071 | 070 | `yangzhou-patrol.mjs` | 夜巡人员朝向、移动及路径 |
| 072 | 071 | `yangzhou-roof.mjs` | 天亮、追上女飞贼与战斗交接 |
| 073 | 072 | `yangzhou-pickup.mjs` | 拾起布包，白天回到客栈 |
| 073-keeper | 073 | `yangzhou-keeper.mjs` | 掌柜追问女飞贼是否落网 |
| 073-laments | 073 | `yangzhou-laments.mjs` | 交还布包前复问古董商 |
| 074 | 073 | `yangzhou-delivery.mjs` | 还包，查验失物并报官 |
| 075 | 074 | `yangzhou-mansion.mjs` | 姬三娘答话，月如独自离去 |
| 075-ji | 075 | `yangzhou-ji.mjs` | 回问姬三娘如何看待月如离开 |
| 076 | 075 | `yangzhou-pursuit.mjs` | 屋顶和解、窥见抛物，停在下井前 |
| 077 | 076 | `yangzhou-well.mjs` | 月如带头下井，石阶上下层交接 |
| 078 | 077 | `yangzhou-trial.mjs` | 取得紫金葫芦，官差包围，两轮行杖，扣下月如 |
| 078-clues | 078 | `yangzhou-clues.mjs` | 三姑六婆透露暗室线索，井口已封 |
| 078-yueru | 078 | `yangzhou-yueru.mjs` | 交钱进牢，内侧衙役免费放行，探望月如 |
| 079 | 078 | `yangzhou-passage.mjs` | 屏风机关、密道、跌落姿态与井底还权 |
| 080 | 079 | `yangzhou-verdict.mjs` | 击败姬三娘与帮手，公堂作证，月如归队 |
| 080-friends | 080 | `yangzhou-friends.mjs` | 客栈掌柜道贺，古董商道谢 |
| 080-thief | 080 | `yangzhou-thief.mjs` | 封宅、两道牢门分别扣款，探监女飞贼 |
| 081 | 080 | `yangzhou-exit-gate.mjs` | 书案前一次触发领赏 5,500 文，北门放行 |

用 `node --experimental-strip-types scripts/e2e/recompare-recording.mjs FRAGMENT GAME_REPORT REFORGE_REPORT OUTPUT_JSON` 重判每对原件。用 `yangzhou-split.mjs` 加片号、双端验证报告、双端录制报告和两个输出路径核分屏。按[联跑合同](../../contract.md)从 065 一次接续到 096，在 081 尾部按原生时间戳分章。

## Results

两人出北门，在 s105 [74,60] 朝上还权。领赏后出城，沿用该现场开始山路。独立分支核各自的条件和结果。通用拾取的可达性不计入实际领取次数。

## Evidence

[章节证据](../../../../tasks/evidence/E2E-CH5-1-yangzhou-20261227.md)列出同局面原件与差异复核。[机器回执](../../evidence/e2e-066-081.json)记录来源。[任务卡](../../../../tasks/cards/E2E-CH5-1-yangzhou.md)记录分片清理。

## Revision history

| 日期 | 范围 | 处理 |
|---|---|---|
| 2026-12-27 | 扬州擒贼 | 核追贼、布包交接、井底和探监。按条件领赏，北门放行。 |
