---
testingSchema: 2
id: e2e-038
evidence: e2e/evidence/e2e-038.json
---

<!-- testing-meta
{"schemaVersion":2,"id":"e2e-038","evidence":"e2e/evidence/e2e-038.json","sourceRefs":[{"path":"scripts/e2e/baihe-prescription.mjs","lines":"39-46","anchor":"export async function runBaihePrescription","role":"caller","sha256":"399845d0bd7e489babb5f9be9afae49b2e8ca4c57e1853cf49ddc3e90af84982"},{"path":"scripts/e2e/baihe-prescription-route.mjs","lines":"50-57","anchor":"export const PRESCRIPTION_ROUTE","role":"route-contract","sha256":"f6bfb638704988fea6e29f6fd7fd4e5caf98915620b02043cd68ef5035c31fb1"},{"path":"scripts/e2e/baihe-prescription-route.mjs","lines":"14-21","anchor":"export async function readPrescriptionStart","role":"handoff","sha256":"f6bfb638704988fea6e29f6fd7fd4e5caf98915620b02043cd68ef5035c31fb1"},{"path":"scripts/e2e/baihe-prescription-compare.mjs","lines":"177-184","anchor":"export async function inspectPrescription","role":"comparison","sha256":"cfbd34504dd7ca37862c6db42c76f31a9929c3fd1b7e344dcc84c2c12ff968cb"},{"path":"scripts/e2e/baihe-prescription-draws.mjs","lines":"408-415","anchor":"export function prescriptionDraws","role":"draws","sha256":"2a12b40b12882bde55d3381df42cf1f19bdfa242893ed7041c6c19a226b3f994"},{"path":"scripts/e2e/baihe-background.mjs","lines":"393-400","anchor":"export function auditBaiheBackground","role":"actor","sha256":"4a0b3d6987315fc9d2d3433dd4f1b3ee3bed605104eaa9cdffc39d8370aa0541"},{"path":"scripts/e2e/stationary-reveal.mjs","lines":"6-13","anchor":"export function assertStationaryReveal","role":"reveal","sha256":"861e8e57c2c44daedff4529ea7e84436b55e758311c4dd3ac7dfef1cfff6230e"},{"path":"scripts/e2e/baihe-prescription-split.mjs","lines":"6-13","anchor":"await publishStoryBattleSplit","role":"split","sha256":"335a3eb0abab85d0dfc2752204966da72445e16c787bc5799695cf579f495018"}],"publicCallers":["scripts/e2e/baihe-prescription.mjs","scripts/e2e/recompare-recording.mjs 038","scripts/e2e/baihe-prescription-split.mjs"],"legalInputs":["同端 037 正式终档。Reforge 如需重建，核同轮连续链的 035、036 与重建的 037。","19 次方向按住，床边触碰，院内主动问阿宝，正文翻页 25 次。另读后向右一步。"],"businessOracle":{"type":"native-story-replay-and-presentation","assertions":["按原盘核六个前台入口、281 步及五处转场的首亮和遮挡。","核床边朝向与停顿、药名着色、阿宝煎药、私谈和队伍恢复。","月如离队后，逍遥在 s052 [84,28] 朝右还权。保留张家进度和 4118 文，药材未取。"]},"dedupe":{"result":"本段唯一正式报告。复用村口终档、对话实绘和转场比较，只对变化的交接重新取证。","against":["e2e-contract","e2e-037"]},"revision":{"currentSha":"9b29f6780ed4c01c467531e63c968fe589751694","contentVersion":23,"minimumSaveVersion":12,"history":[{"revision":"9b29f6780ed4c01c467531e63c968fe589751694","date":"2026-12-26","action":"dual-run-working-tree","evidence":"docs/tasks/evidence/E2E-038-1-baihe-prescription-20261226.md","scope":"执行基点附工作树源码摘要，技术复核通过，观感待作者验收。"},{"revision":"9b29f6780ed4c01c467531e63c968fe589751694","date":"2026-12-26","action":"author-accepted","evidence":"docs/tasks/cards/E2E-038-1-baihe-prescription.md","scope":"作者验收 038 原速带声分屏，范围止于私谈后逍遥在院内单人还权。验收后复算与留存复验通过。"},{"action":"baihe-comparison-source-rebinding","base":"c9eccfa9892afa4b0f835756cc76dca66a1e442c","date":"2026-12-26","evidence":"docs/tasks/evidence/E2E-039-1-baihe-ingredients-20261226.md","scope":"复核煎药节拍、巡走与追逐，区分读档恢复和移动，保留原执行和验收范围。","previousSourceRefs":[{"path":"scripts/e2e/baihe-prescription-draws.mjs","lines":"322-329","anchor":"export function prescriptionDraws","role":"draws","sha256":"54304912a8a155ee5fe201a49dbd3c3de1e7215f1a8c2993a6242b5a3cde85f1"},{"path":"scripts/e2e/baihe-background.mjs","lines":"208-215","anchor":"export function auditBaiheBackground","role":"actor","sha256":"860d8f15c0fc2b2079d2b77d7e7b29b4c92a0f2bf29d235866c799cf6e914ed3"}]},{"action":"jade-gate-comparison-source-rebinding","base":"0e6e19b9245aede1da7410170e0f7fe75ad7ccb2","date":"2026-12-26","evidence":"docs/tasks/evidence/E2E-041-1-jade-gate-20261226.md","scope":"核白河村巡行和药炉实绘，复核两版追击步态来源，保留原执行和验收范围。","previousSourceRefs":[{"path":"scripts/e2e/baihe-background.mjs","lines":"386-393","anchor":"export function auditBaiheBackground","role":"actor","sha256":"d37fd63169aa292f759338ebd113c7b59c8bf5904688323e78e752710d421cc4"}]},{"action":"baihe-chapter-source-rebinding","base":"6c2b43cb427d660b1e4e4ce94211d431192dda85","date":"2026-12-26","evidence":"docs/tasks/evidence/E2E-CH3-1-baihe-20261226.md","scope":"核白河村巡行来源和韩家配乐。连续入场延续村中曲目，独立读档仍核启动顺序。保留原验收边界。","previousSourceRefs":[{"path":"scripts/e2e/baihe-prescription-compare.mjs","lines":"177-184","anchor":"export async function inspectPrescription","role":"comparison","sha256":"d228305f49084a927d7e9bdac96c9dad542df03acd26836d35dbedf808d7a192"},{"path":"scripts/e2e/baihe-background.mjs","lines":"387-394","anchor":"export function auditBaiheBackground","role":"actor","sha256":"ab86a17b89a76979185a48b2a1293ab89e0f154f73a07063b515cfd6c74f799c"}]},{"action":"guiyin-chapter-source-rebinding","base":"9c76482d50642aa1fe8314640aa472fdf0487268","date":"2026-12-27","evidence":"docs/tasks/evidence/E2E-CH4-1-guiyin-20261227.md","scope":"核 038 院内首屏蝴蝶变帧与照明。仅复用原有 courtyardLight 校验，保留独立分片的原始执行与裁定。","previousSourceRefs":[{"path":"scripts/e2e/baihe-prescription-draws.mjs","lines":"408-415","anchor":"export function prescriptionDraws","role":"draws","sha256":"b5b50ddfcf0ae361206a130f818744b58f3fda587e821d5c563c8c24c92f3504"}]},{"action":"capital-chapter-source-rebinding","base":"7133fee50e91d9476cde4db2c207a376757b7191","date":"2026-12-28","evidence":"docs/tasks/evidence/E2E-CH7-1-capital-20261228.md","scope":"复核庭院巡逻对移动版本的识别，保留原巡走几何、煎药过程和实测结果。","previousSourceRefs":[{"path":"scripts/e2e/baihe-background.mjs","lines":"388-395","anchor":"export function auditBaiheBackground","role":"actor","sha256":"e354e3b6b1c6985867f14d78ceeec413f015f2de3e526ef78c9b9b0ff319f54b"}]},{"action":"miao-chapter-source-rebinding","base":"ceb8975bb5916a04b6288dd44a2da7ec48e0478a","date":"2027-01-01","evidence":"docs/tasks/evidence/E2E-CH9-1-miao-20270101.md","scope":"复核菜园人物巡路的来源判别与末步。保留原实录和判定。","previousSourceRefs":[{"path":"scripts/e2e/baihe-background.mjs","lines":"391-398","anchor":"export function auditBaiheBackground","role":"actor","sha256":"be8aa5ff62c58c6317f84224ade6faf26e05e84ab4483361cc6d8a0cc43acfb3"}]}]}}
-->

# 038 · 韩家求医与分头找药

Status: verified
Owner: Codex
Last reviewed: 2026-12-26
Template: test-run-report-v1 / 1.0.0

## Scope

从 037 白河村口出发，进韩家见灵儿，出屋问阿宝，听完屋内私谈，在院内单人还权时停止。留待下一段找药。基点 `9b29f6780ed4c01c467531e63c968fe589751694` 加双端报告所列工作树依赖，内容版本 23，Reforge 最低存档版本 12。

## Execution and assertions

按[原生回执](../../../../tasks/evidence/E2E-038-1-baihe-prescription-20261226.md)取同端 037 报告。Game 直接读已验收的前驱。Reforge 原档已访问的 s048 脚本可写院内 e887 的状态，从同轮 035 重建 036、037。以下验证、独立录制均分别运行两端，替换输入报告和输出路径。

```sh
node --experimental-strip-types scripts/e2e/baihe-prescription.mjs --engine ENGINE --from SAME_ENGINE_037_REPORT
node --experimental-strip-types scripts/e2e/recompare-recording.mjs 038 GAME_VERIFY REFORGE_VERIFY VERIFY_JSON
node --experimental-strip-types scripts/e2e/baihe-prescription.mjs --engine ENGINE --from SAME_ENGINE_037_REPORT --capture
node --experimental-strip-types scripts/e2e/recompare-recording.mjs 038 GAME_CAPTURE REFORGE_CAPTURE CAPTURE_JSON
node --experimental-strip-types scripts/e2e/baihe-prescription-split.mjs GAME_VERIFY REFORGE_VERIFY GAME_CAPTURE REFORGE_CAPTURE VIDEO_MP4 RECEIPT_JSON
```

以原盘前台入口和实绘核触碰、床前转向、对白叠放与清屏、药材着色、队伍隐显、私谈及回院首亮。五处转场按画面核遮罩与镜头。按世界时钟核每步，巡走按实际轨迹判入镜。编辑器分别打开床前触碰、交药单和私谈的起始状态，播放、保存及重开。

## Results

两轮各端均走 281 步，完成 12 页求医、6 页分工和 7 页私谈。张家进度和财物保留，月如离队，逍遥独自在 s052 [84,28] 朝右。另读可走到 [85,28]。两轮复算均无未裁定项。韩梦慈随机入镜的时段不同。Game 等待翻页时暂停背景，Reforge 的阿宝仍原地煎药。左 Game、右 Reforge，原速双声道分屏约 118.59 秒。作者于 2026-12-26 验收通过。

## Evidence

[配对机器回执](../../evidence/e2e-038.json)固定报告及独立复核摘要。[任务卡](../../../../tasks/cards/E2E-038-1-baihe-prescription.md)记录验收和后续筛查范围。

## Revision history

| 日期 | 范围 | 结果 |
|---|---|---|
| 2026-12-26 | 交接与首次实跑 | 拒绝带有受影响状态的前驱。就近重建，修正床边节拍、转场和巡走。 |
| 2026-12-26 | 录制与独立复算 | 修正随机入镜、步态与同帧见证的判定。双端复验通过，待作者看分屏。 |
| 2026-12-26 | 作者验收与清理 | 原速带声分屏通过。留存清单和两端终档摘要复核通过，清理后两组比较均可复算。原生回执保留验收前的执行时状态。 |
