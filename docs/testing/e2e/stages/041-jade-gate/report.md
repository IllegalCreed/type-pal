---
testingSchema: 2
id: e2e-041
evidence: e2e/evidence/e2e-041.json
---

<!-- testing-meta
{"schemaVersion":2,"id":"e2e-041","evidence":"e2e/evidence/e2e-041.json","sourceRefs":[{"path":"scripts/e2e/jade-gate.mjs","lines":"44-51","anchor":"export async function runJadeGate","role":"caller","sha256":"3bd8c8952169c3c609425f75dac22b80283da34e66eac58de55ca5c7d24a5658"},{"path":"scripts/e2e/jade-gate-route.mjs","lines":"59-66","anchor":"export const JADE_ROUTE","role":"route-contract","sha256":"2c6adba0460736c094ec6f5a2e49e609928d4782db9ce44bb82441092a30980c"},{"path":"scripts/e2e/jade-gate-route.mjs","lines":"14-21","anchor":"export async function readGateStart","role":"handoff","sha256":"2c6adba0460736c094ec6f5a2e49e609928d4782db9ce44bb82441092a30980c"},{"path":"scripts/e2e/jade-gate-walk.mjs","lines":"17-24","anchor":"export function gateWalk","role":"route-contract","sha256":"d5a154176d619727d16b2be01e9ed2d8e9cbf0eb95893a6db841cf9fedbba532"},{"path":"scripts/e2e/jade-gate-compare.mjs","lines":"111-118","anchor":"export async function inspectGate","role":"comparison","sha256":"7785fc553740b7994a6cfd992320978b2c484aa3095d046de34987f4ee90ee23"},{"path":"scripts/e2e/jade-gate-stage.mjs","lines":"271-278","anchor":"export function gateStage","role":"draws","sha256":"2c32e32c76239c6019e7bc4bfacabab8cdf819b8107a8bd5f40c5efcca1a4dd6"},{"path":"scripts/e2e/jade-gate-party.mjs","lines":"37-44","anchor":"export function gateParty","role":"draws","sha256":"782a10900735b490490e57f87672235b207e795d69b747eaffb53150d6621ad5"},{"path":"scripts/e2e/jade-gate-background.mjs","lines":"202-209","anchor":"export function checkGateBackground","role":"draws","sha256":"0ee9bd5277a7c37bcf8852c68b9e0f7bbd620f1ebc389c2878ba5cd8b2563cb4"},{"path":"scripts/e2e/jade-gate-ambient.mjs","lines":"272-279","anchor":"export function checkRoadMonk","role":"comparison","sha256":"621dd957aa494489480567e73586f34aa130b640445eff565a02ec0700274ed2"},{"path":"scripts/e2e/jade-gate-split.mjs","lines":"7-14","anchor":"await publishStoryBattleSplit","role":"split","sha256":"e0e957c0528593ce4b155521219b9953e0a0e20dc3eb6866334309a40b1fb446"}],"publicCallers":["scripts/e2e/jade-gate.mjs","scripts/e2e/recompare-recording.mjs 041","scripts/e2e/jade-gate-split.mjs"],"legalInputs":["同端 040 正式终档，灵儿已归队。原件已依赖旧村中行为的 Reforge 从 035 重建到 040。","七段方向长按，守桥壮丁和路僧处各问路一次，两次普通遭遇速胜，26 页手动确认。另读试走。"],"businessOracle":{"type":"native-story-replay-and-presentation","assertions":["核七段共 457 步、四次转场和两场战斗返回。复算三人位置、可见精灵动作、逐字对白、清页和遮挡。","核岔路追击、路僧停走与重复答话。智泽往返及再次离场共 50 步，三人 11 组姿态与台词相符。","核钱款 4124 文、经验和张家进度。智泽隐藏，队伍在山门外可控，另读向前一步不触发新剧情。"]},"dedupe":{"result":"复用既有行走、战斗、转场、对白和原速分屏判据。山门段只登记一份正式报告。","against":["e2e-contract","e2e-040"]},"revision":{"currentSha":"0e6e19b9245aede1da7410170e0f7fe75ad7ccb2","contentVersion":23,"minimumSaveVersion":12,"history":[{"revision":"0e6e19b9245aede1da7410170e0f7fe75ad7ccb2","date":"2026-12-26","action":"dual-run-working-tree","evidence":"docs/tasks/evidence/E2E-041-1-jade-gate-20261226.md","scope":"执行基点附工作树源码摘要，技术复核通过，观感待作者验收。"},{"revision":"0e6e19b9245aede1da7410170e0f7fe75ad7ccb2","date":"2026-12-26","action":"verified","evidence":"docs/tasks/cards/E2E-041-1-jade-gate.md","scope":"依作者授权由 Codex 验收山门段。智泽第二次离场后三人可行动。清理后两轮复算与留存复验通过。"},{"action":"baihe-chapter-source-rebinding","base":"6c2b43cb427d660b1e4e4ce94211d431192dda85","date":"2026-12-26","evidence":"docs/tasks/evidence/E2E-CH3-1-baihe-20261226.md","scope":"核山门队形、独立读回试走和路僧初问、复问各自恢复的巡逻位置。原执行与验收范围不变。","previousSourceRefs":[{"path":"scripts/e2e/jade-gate-party.mjs","lines":"37-44","anchor":"export function gateParty","role":"draws","sha256":"ee5e6865e3803ff116245a9ae2dc55a78072d87542ed7feca048bba566251b6c"},{"path":"scripts/e2e/jade-gate-ambient.mjs","lines":"269-276","anchor":"export function checkRoadMonk","role":"comparison","sha256":"898ef8170bb7956289a838d39d4d63a21b63e4a3a4b7f97599ba033f0f313c3c"}]}]}}
-->

# 041 · 白河村问路与玉佛寺山门

Status: verified
Owner: Codex
Last reviewed: 2026-12-26
Template: test-run-report-v1 / 1.0.0

## Scope

从 040 的韩家三人终档出发，出院回村，过桥向西北走到玉佛寺。核两次问路、岔路普通遭遇和智泽两度通报。停在山门外，不进寺。基点 `0e6e19b9245aede1da7410170e0f7fe75ad7ccb2` 加双端报告所列工作树依赖，内容版本 23，Reforge 最低存档版本 12。

## Execution and assertions

按[原生回执](../../../../tasks/evidence/E2E-041-1-jade-gate-20261226.md)取同端 040 报告。Game 直读已验收原件。Reforge 旧前驱依赖已修改的白河村，复用 035，按顺序重建并复核 036–040。验证、独立录制各运行两端，以下参数替换为各自报告与输出路径。

```sh
node --experimental-strip-types scripts/e2e/jade-gate.mjs --engine ENGINE --from SAME_ENGINE_040_REPORT
node --experimental-strip-types scripts/e2e/recompare-recording.mjs 041 GAME_VERIFY REFORGE_VERIFY VERIFY_JSON
node --experimental-strip-types scripts/e2e/jade-gate.mjs --engine ENGINE --from SAME_ENGINE_040_REPORT --capture
node --experimental-strip-types scripts/e2e/recompare-recording.mjs 041 GAME_CAPTURE REFORGE_CAPTURE CAPTURE_JSON
node --experimental-strip-types scripts/e2e/jade-gate-split.mjs GAME_VERIFY REFORGE_VERIFY GAME_CAPTURE REFORGE_CAPTURE VIDEO_MP4 RECEIPT_JSON
```

逐步核队伍三人的位置、朝向、造型与遮挡。按原盘 L10843–10854、L11781–11801 和 L11122–11227 查守桥壮丁、路僧和智泽。核两次普通遭遇前后的敌人、队伍、状态和曲目，核上一次文字清除、对白槽位、提示和镜头首亮。以接管、暂停、恢复和实际调度校验路僧巡行，分别查智泽还权前和还权后的动作。

## Results

验证和独立录制各走 457 步，四次换图。岔路第 40 和第 185 步触发蜂群和老虎，普通战直接胜利，正常结算。26 页对白中，问路占 3 页和 6 页，山门占 17 页。智泽往返再离开，含离屏落点共 50 步。三人在 s056 [103,38] 朝上，智泽已隐藏。另读到 [103,37]，无新剧情。预览的 9 个入口经保存、切走、重开与播放核对，三人编队和退场终态由双端实绘核实。作者已授权后续逐段验收，Codex 复核原速带声分屏通过。

## Evidence

[配对机器回执](../../evidence/e2e-041.json)固定报告及独立复核摘要。[任务卡](../../../../tasks/cards/E2E-041-1-jade-gate.md)记录验收和后续筛查范围。

## Revision history

| 日期 | 范围 | 结果 |
|---|---|---|
| 2026-12-26 | 路线与演出 | 复核变动场景和前驱，修正明雷停走、村中巡行、问路及智泽登退场。 |
| 2026-12-26 | 比较与录制 | 拒绝把对白留屏当作重复回答。按原始等待和运动槽重算路僧恢复，山门对白超时的录制不采用。 |
| 2026-12-26 | 验收与清理 | 作者授权后由 Codex 验收。清理后两组原始输入复算一致，双端终档通过留存复验。原生回执保留验收前的执行时状态。 |
