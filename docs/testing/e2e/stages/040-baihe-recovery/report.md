---
testingSchema: 2
id: e2e-040
evidence: e2e/evidence/e2e-040.json
---

<!-- testing-meta
{"schemaVersion":2,"id":"e2e-040","evidence":"e2e/evidence/e2e-040.json","sourceRefs":[{"path":"scripts/e2e/baihe-recovery.mjs","lines":"64-71","anchor":"export async function runBaiheRecovery","role":"caller","sha256":"b558018d49d07a88ea20ae3d74c43728fb3188fa5d86bb8a6bbb6b9512323475"},{"path":"scripts/e2e/baihe-recovery-route.mjs","lines":"62-69","anchor":"export const RECOVERY_ROUTE","role":"route-contract","sha256":"903827bba5fb8f03aade7a499504c5b9b0dde87a498356605a26a8e8bfc84b32"},{"path":"scripts/e2e/baihe-recovery-route.mjs","lines":"14-21","anchor":"export async function readRecoveryStart","role":"handoff","sha256":"903827bba5fb8f03aade7a499504c5b9b0dde87a498356605a26a8e8bfc84b32"},{"path":"scripts/e2e/baihe-recovery-compare.mjs","lines":"23-30","anchor":"export async function inspectRecovery","role":"comparison","sha256":"8a4e03bdf4f8cef3f86f41447da6c440fcf76debed5cb5682db85988f33fdcb4"},{"path":"scripts/e2e/baihe-recovery-draws.mjs","lines":"351-358","anchor":"export function recoveryDraws","role":"draws","sha256":"6653ea6ae94ff2d6e523754cacae83e56f276943cd91453c4a1bfaa31825f5fc"},{"path":"scripts/e2e/baihe-recovery-dialogue.mjs","lines":"132-139","anchor":"export function recoveryDialogue","role":"comparison","sha256":"2973f229fa5224058e202b47cdceb3485d765b4b8ce52ef364b88c1a5370a047"},{"path":"scripts/e2e/baihe-recovery-state.mjs","lines":"6-13","anchor":"export function verifyWalk","role":"route-contract","sha256":"1d18dfef6eec5f95a56c3e1fcff0e4032fe0a55a15c9f80b74b0476981206526"},{"path":"scripts/e2e/baihe-recovery-state.mjs","lines":"78-85","anchor":"export function recoveryState","role":"comparison","sha256":"1d18dfef6eec5f95a56c3e1fcff0e4032fe0a55a15c9f80b74b0476981206526"},{"path":"scripts/e2e/stationary-reveal.mjs","lines":"6-13","anchor":"export function assertStationaryReveal","role":"reveal","sha256":"861e8e57c2c44daedff4529ea7e84436b55e758311c4dd3ac7dfef1cfff6230e"},{"path":"scripts/e2e/baihe-recovery-split.mjs","lines":"6-13","anchor":"await publishStoryBattleSplit","role":"split","sha256":"f3f923e40156270462269e674d06b5738f1aaea898b698596623d42e51921e39"}],"publicCallers":["scripts/e2e/baihe-recovery.mjs","scripts/e2e/recompare-recording.mjs 040","scripts/e2e/baihe-recovery-split.mjs"],"legalInputs":["同端 039 正式终档，持有一颗六神丹，月如已归队。Reforge 从同一连续链的 037 重建并复核 038 和 039。","分两段共六次方向长按，面对灵儿从道具栏选六神丹。卷轴自动消失，手动确认 28 页。另读试走。"],"businessOracle":{"type":"native-story-replay-and-presentation","assertions":["逐帧核 44 步、三次转场、定时卷轴、双框留屏和清页。","依原盘核床上姿态、三人归队、各次短转身和遮挡。","仅扣一颗六神丹，守桥状态改变。屋内三人恢复行动，保留张家进度和 4118 文。"]},"dedupe":{"result":"本段唯一正式报告。复用同端前驱、背包实绘、移动与对白判据。","against":["e2e-contract","e2e-039"]},"revision":{"currentSha":"d7f318ba9767dca9fa5e78d88f0bf99d3013957f","contentVersion":23,"minimumSaveVersion":12,"history":[{"revision":"d7f318ba9767dca9fa5e78d88f0bf99d3013957f","date":"2026-12-26","action":"dual-run-working-tree","evidence":"docs/tasks/evidence/E2E-040-1-baihe-recovery-20261226.md","scope":"执行基点附工作树源码摘要，技术复核通过，观感待作者验收。"},{"revision":"d7f318ba9767dca9fa5e78d88f0bf99d3013957f","date":"2026-12-26","action":"author-accepted","evidence":"docs/tasks/cards/E2E-040-1-baihe-recovery.md","scope":"作者验收 040 原速带声分屏，止于灵儿服药归队、韩家谈话结束、三人屋内恢复行动。验收后两组复算和留存复验通过。"},{"action":"baihe-chapter-source-rebinding","base":"6c2b43cb427d660b1e4e4ce94211d431192dda85","date":"2026-12-27","evidence":"docs/tasks/evidence/E2E-CH3-1-revisit-20261227.md","scope":"核服药前后的曲目和菜单光标、换场时的画面与调色节拍、归队资源加载时的对白清页，以及按菜单键后的站姿。另从单段与连续实录复算，保留原执行和验收结论。","previousSourceRefs":[{"path":"scripts/e2e/baihe-recovery-compare.mjs","lines":"23-30","anchor":"export async function inspectRecovery","role":"comparison","sha256":"7b6e4a23b9549cda595ec29f3fb422bd3f2e1e4b1501e0265c0bdfde72e54d35"},{"path":"scripts/e2e/baihe-recovery-draws.mjs","lines":"306-313","anchor":"export function recoveryDraws","role":"draws","sha256":"2ed893ee9f04e308c8775504dec30e2139970d4545263473790515e576d36cd3"},{"path":"scripts/e2e/baihe-recovery-dialogue.mjs","lines":"88-95","anchor":"export function recoveryDialogue","role":"comparison","sha256":"ff70f02cd681ff24b57ebafd876c0c5f1b27360a8dbc40f18495ac0117a9d298"},{"path":"scripts/e2e/baihe-recovery-state.mjs","lines":"6-13","anchor":"export function verifyWalk","role":"route-contract","sha256":"d36dee9a765d57eeed41114cb1a38706eb6079809a0b9d29a6a85e2d80615211"},{"path":"scripts/e2e/baihe-recovery-state.mjs","lines":"81-88","anchor":"export function recoveryState","role":"comparison","sha256":"d36dee9a765d57eeed41114cb1a38706eb6079809a0b9d29a6a85e2d80615211"}]}]}}
-->

# 040 · 韩家服药与玉佛寺线索

Status: verified
Owner: Codex
Last reviewed: 2026-12-26
Template: test-run-report-v1 / 1.0.0

## Scope

从 039 的韩家院内双人终档出发，进屋给灵儿服下六神丹。核苏醒、下床归队与尸妖、玉佛寺和江家三兄弟的对话。到屋内三人恢复行动为止。基点 `d7f318ba9767dca9fa5e78d88f0bf99d3013957f` 加双端报告所列工作树依赖，内容版本 23，Reforge 最低存档版本 12。

## Execution and assertions

按[原生回执](../../../../tasks/evidence/E2E-040-1-baihe-recovery-20261226.md)取同端 039 报告。Game 直接读已验收的前驱。Reforge 从同轮 037 接续，重建并复核 038 和 039。以下验证、独立录制均分别运行两端，替换输入报告和输出路径。

```sh
node --experimental-strip-types scripts/e2e/baihe-recovery.mjs --engine ENGINE --from SAME_ENGINE_039_REPORT
node --experimental-strip-types scripts/e2e/recompare-recording.mjs 040 GAME_VERIFY REFORGE_VERIFY VERIFY_JSON
node --experimental-strip-types scripts/e2e/baihe-recovery.mjs --engine ENGINE --from SAME_ENGINE_039_REPORT --capture
node --experimental-strip-types scripts/e2e/recompare-recording.mjs 040 GAME_CAPTURE REFORGE_CAPTURE CAPTURE_JSON
node --experimental-strip-types scripts/e2e/baihe-recovery-split.mjs GAME_VERIFY REFORGE_VERIFY GAME_CAPTURE REFORGE_CAPTURE VIDEO_MP4 RECEIPT_JSON
```

核真实方向长按、背包光标与执行顺序。依 L39660、L10457–10634 查一次自动卷轴和 28 页手动确认，逐次核上下框、逐字内容、标题、头像、提示、清页和短转身。查三次渐变的暗前与淡入镜头、连续零亮度时长、角色位置和遮挡，复核场景音乐 12 停止后播放 55。另在编辑器保存、切走、重开、播放和复位三个入口。

## Results

验证、独立录制均走 44 步，三人按逍遥、灵儿、月如顺序归队。只耗六神丹一颗，4118 文和张家进度保留。床上灵儿退场，韩家父女后续对话与村口守桥状态生效。止于 s053 [82,-7]，三人实绘帧依次为 0、6、6。Game 的全局朝向因 L10622 写入灵儿槽而为上，Reforge 保持领队朝下，两端逍遥实际都朝下。另读向下一步到 [82,-6]，无新交互。编辑器只绘制领队，三人实绘用两端原件核实。2026-12-26 作者已验收原速带声分屏。

## Evidence

[配对机器回执](../../evidence/e2e-040.json)固定报告及独立复核摘要。[任务卡](../../../../tasks/cards/E2E-040-1-baihe-recovery.md)记录验收和后续筛查范围。

## Revision history

| 日期 | 范围 | 结果 |
|---|---|---|
| 2026-12-26 | 交接与实跑 | 拒绝已访问改动场景的旧前驱，重建受影响片段。修正药汤卷轴、清页、转身与等待。 |
| 2026-12-26 | 录制与独立复算 | 分开核暗部渐变和实际黑屏。阿宝先搅药，保留开头动作，按院内还权对齐。两轮复验通过。 |
| 2026-12-26 | 作者验收与清理 | 分屏通过。清理后两组原始输入复算一致，双端终档通过留存复验。原生回执保留验收前的执行时状态。 |
