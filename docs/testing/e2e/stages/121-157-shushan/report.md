---
testingSchema: 2
id: e2e-121-157
evidence: e2e/evidence/e2e-121-157.json
---

<!-- testing-meta
{"schemaVersion":2,"id":"e2e-121-157","evidence":"e2e/evidence/e2e-121-157.json","sourceRefs":[{"path":"scripts/e2e/shushan-detours.mjs","lines":"389-393","anchor":"if (directStoryCommand(import.meta.url))","role":"caller","sha256":"953d45c65e6b548da828eb3adebd4a461824ec0a3e0aa83d667addc02fcbc990"},{"path":"scripts/e2e/shushan-gate.mjs","lines":"98-98","anchor":"if (directStoryCommand(import.meta.url))","role":"caller","sha256":"7db7227ece9d4e554fd03570e333c2a140ff6f6f01c780f7efc1bcb1b01dad2a"},{"path":"scripts/e2e/shushan-halls.mjs","lines":"357-361","anchor":"if (directStoryCommand(import.meta.url))","role":"caller","sha256":"a7e8a6ac2d5ce1d43506fc0f1dcbfafa20efa070743e9bb2abca25f06f850615"},{"path":"scripts/e2e/shushan-pillar-visits.mjs","lines":"169-172","anchor":"if (directStoryCommand(import.meta.url))","role":"caller","sha256":"6f84cdaa1a954bf159e838fefd61dc7c57e5a8874febd97ee4c6e997baecd060"},{"path":"scripts/e2e/shushan-pillars.mjs","lines":"298-301","anchor":"if (directStoryCommand(import.meta.url))","role":"caller","sha256":"11751a29a9a090d441059fb9c7ba5837864b89b9504aaeca87d17b93004d80af"},{"path":"scripts/e2e/shushan-tower.mjs","lines":"335-339","anchor":"if (directStoryCommand(import.meta.url))","role":"caller","sha256":"7f109176dbed5fa56bd1d09bc1b84eb6bc098158815a7ea569aadb6ad22181f2"},{"path":"scripts/e2e/shushan-chapter.mjs","lines":"33-37","anchor":"export function shushanPlan(","role":"comparison","sha256":"3afa8ac2bb47848828db71fcafe8238be85dc54ef39255dc5ce2a0e080e32a7f"},{"path":"scripts/e2e/shushan-chapter-checks.mjs","lines":"8-15","anchor":"export const shushanComparators =","role":"comparison","sha256":"e31145c2854519f6554e5e91ea486a0c37842dbac74b794923dff6680eb2830f"},{"path":"scripts/e2e/shushan-halls-compare.mjs","lines":"205-212","anchor":"export function inspectHalls(","role":"comparison","sha256":"a50c633d4cca3bd7d3f7046e3ec1463ef6ca6cbc680e8b544a70ebdd6d852f5c"},{"path":"scripts/e2e/shushan-tower-compare.mjs","lines":"86-93","anchor":"export async function inspectTower(","role":"comparison","sha256":"ffd6c060e9185ea1b295a301980c8a997dc9fc75be70927c4a4f749315d12b70"},{"path":"scripts/e2e/tower-handoff.mjs","lines":"263-270","anchor":"export function towerEntry(","role":"comparison","sha256":"a171df56516f58a5fa27401cd9c3029d649bc64463214471fe0c779c7ac5463d"},{"path":"scripts/e2e/shushan-detours-compare.mjs","lines":"180-187","anchor":"export async function inspectDetour(","role":"comparison","sha256":"19ddf8975cda164eea0c03005fcf467fd531036bef9a0d05c89a764e40e8f5fb"},{"path":"scripts/e2e/shushan-pillars-compare.mjs","lines":"127-134","anchor":"export function inspectPillar(","role":"comparison","sha256":"5c7ca287c5608b1e964a60b23f8c078932806c795fb6aa61c815f10325445423"},{"path":"scripts/e2e/shushan-memory-cast.mjs","lines":"27-34","anchor":"export function memoryCast(","role":"draws","sha256":"c7356907e046279927f17b661211140887b787daa4c2e54c4602decf619690ae"},{"path":"scripts/e2e/shushan-ruins.mjs","lines":"664-671","anchor":"export function inspectRuins(","role":"draws","sha256":"e7f70fa163d4b31cc58c72eb64ad0029050937764f9c01515b6cbb960e688716"},{"path":"scripts/e2e/shushan-slow-walk.mjs","lines":"57-64","anchor":"export function inspectSlowWalk(","role":"draws","sha256":"6b5564830119538e8008139a382f0c09c83fbcc19b4e53647f5ee4be50e24e14"},{"path":"scripts/e2e/shushan-ruins-light.mjs","lines":"61-68","anchor":"export function filmBoundaries(","role":"draws","sha256":"577bb3a1a266ae7d11c3dcf9296ae0eb97350cc15f3a1099ed20cbb144b5acfd"},{"path":"scripts/e2e/shushan-pillar-stage.mjs","lines":"475-482","anchor":"function finalControl(","role":"comparison","sha256":"47ae8ad8ae0e3c041b6105d07769d30de60797c59addb24a32d7936c23c1091b"},{"path":"scripts/e2e/shushan-pillar-visits-compare.mjs","lines":"162-169","anchor":"function sickroomDraws(","role":"draws","sha256":"9e1138d93ab1cc91dd2354c44cb667b27d8e8db06f655bc9d8d63ec9eeeebca2"},{"path":"scripts/e2e/shushan-pillar-waits.mjs","lines":"220-227","anchor":"export function inspectWaits(","role":"comparison","sha256":"97b9e291194b177045a89120b94e84449667bbabc7b3b8871ad9bc0254bd97db"},{"path":"scripts/e2e/shushan-ming-assembly.mjs","lines":"197-204","anchor":"export function mingAssembly(","role":"draws","sha256":"b5e03db3274d7ffa8925b7f5b29bc09c7c1936de048039f3660ae79a1197baa0"},{"path":"scripts/e2e/shushan-split.mjs","lines":"115-116","anchor":"await publishStoryBattleSplit(","role":"split","sha256":"7a9810a737107e91aa0630659893ee44d492c01d2e824fe6ea75e4e7486f4683"},{"path":"scripts/e2e/continuous-story-split.mjs","lines":"45","anchor":"const finalControl =","role":"split","sha256":"ad923f9f42071b67f7c694b2a5547cb6f545dac7728e8009d45e99b87ccb2a77"}],"publicCallers":["scripts/e2e/shushan-detours.mjs","scripts/e2e/shushan-gate.mjs","scripts/e2e/shushan-halls.mjs","scripts/e2e/shushan-pillar-visits.mjs","scripts/e2e/shushan-pillars.mjs","scripts/e2e/shushan-tower.mjs","scripts/e2e/recompare-recording.mjs","scripts/e2e/shushan-split.mjs","scripts/e2e/continuous-story-replay-both.mjs --shushan","scripts/e2e/suzhou-chapter-readback.mjs","scripts/e2e/continuous-story-split.mjs"],"legalInputs":["独立分片读同端前驱验证报告，支线另起，不接入主线。","主线从同端 120 还权处恢复一次。121 至 157 每端各用一个页面，中间不进行手动存读档。"],"businessOracle":{"type":"native-story-replay-and-presentation","assertions":["逐步核输入、落点、推挤、转身、遮挡、切场首亮和收尾。同页交接按原生节拍核脚帧，队伍等值刷新须能回溯到对应自动指令。对白核身份、文本、位置、残留和清屏，核实际画面与双声道。","从蜀山寻人、玉佛珠报信、酒剑仙授艺到锁妖塔重逢，打断七根盘龙柱，经塔崩和月如回忆到圣姑家。接受寻药之托，看完屋外告别。回屋首次还权停在 s174 [47,14] 朝右，尚未出门。","核门禁变化、山道退路、塔中谜题、宝箱、桥板、水波及各柱状态。核镜头、群像动作、播放边界及还权，床边核交谈前后、读回时的逐帧朝向与造型，另验药柜取物。"]},"dedupe":{"result":"独立验证和同页执行复用相同操控和原始日志比较。分支各有独立前驱与终档。","against":["e2e-contract","e2e-097-120"]},"revision":{"currentSha":"227854998c932aa322b023358724381a98f51eb4","contentVersion":23,"minimumSaveVersion":12,"history":[{"revision":"227854998c932aa322b023358724381a98f51eb4","date":"2026-12-30","action":"dual-run-working-tree","evidence":"docs/tasks/evidence/E2E-CH8-1-shushan-20261230.md","scope":"双端验证、复录和同页联跑。作者授权 Codex 自主验收。"},{"action":"miao-chapter-source-rebinding","base":"ceb8975bb5916a04b6288dd44a2da7ec48e0478a","date":"2027-01-01","evidence":"docs/tasks/evidence/E2E-CH9-1-miao-20270101.md","scope":"核对分屏终点改从章节登记读取后，第八章仍在圣姑家还权。保留原实录和判定。","previousSourceRefs":[{"path":"scripts/e2e/continuous-story-split.mjs","lines":"49-60","anchor":"const finalControl =","role":"split","sha256":"6df0fea2197f245a14cc59621cd27906f1757e622901645f3855ff591dc2e2c2"}]}]}}
-->

# 121–157 · 蜀山与锁妖塔

Status: verified
Owner: Codex
Last reviewed: 2026-12-30
Template: test-run-report-v1 / 1.0.0

## Scope

从蜀山寻人、玉佛珠报信、酒剑仙授艺到锁妖塔重逢，打断七根盘龙柱，经塔崩和月如回忆到圣姑家。基点 `227854998c932aa322b023358724381a98f51eb4` 加各次报告的工作树，内容版本 23，最低可读版本 12。独立分片核读回，串跑只取主线。

## Execution and assertions

在 `scripts/e2e/` 下取对应入口。分别传入 `--engine game`、`--engine reforge`，`--from` 后接同端前驱验证报告。独立录制另加 `--capture`。逐步核输入、落点、推挤、转身、遮挡、切场首亮和收尾。同页交接按原生节拍核脚帧，队伍等值刷新须能回溯到对应自动指令。对白核身份、文本、位置、残留和清屏，核实际画面与双声道。普通遭遇首个菜单速胜，剧情战保留脚本触发点和战后结算。

| 分片 | 前驱 | 执行入口 | 必查结果 |
|---|---|---|---|
| 121 | 120 | `shushan-gate.mjs` | 山门前的叮嘱 |
| 121-front | 121 | `shushan-halls.mjs front` | 回访山门与前院，检查同伴和弟子 |
| 122 | 121 | `shushan-halls.mjs hall` | 剑圣有意收徒 |
| 122-early | 122 | `shushan-halls.mjs early` | 尚未得到玉佛珠，试走后山 |
| 122-porch | 122 | `shushan-halls.mjs porch` | 离殿再回，核门口与还权 |
| 123 | 122 | `shushan-halls.mjs pearl` | 玉佛珠报信 |
| 123-locked | 123 | `shushan-halls.mjs locked` | 已得玉佛珠，未获准前再试后山 |
| 123-remedies | 123 | `shushan-halls.mjs remedies` | 调查丹房七处，核数量与重复调查 |
| 124 | 123 | `shushan-halls.mjs farewell` | 争执与送行 |
| 124-revisit | 124 | `shushan-halls.mjs revisit` | 送行后回访，核人员、对白和门禁 |
| 125 | 124 | `shushan-tower.mjs 125` | 后山放行 |
| 125-orb | 125 | `shushan-detours.mjs 125-orb` | 山道使用土灵珠，核后院落点与还权 |
| 125-return | 125 | `shushan-detours.mjs 125-return` | 弟子让路后回访 |
| 126 | 125 | `shushan-tower.mjs 126` | 穿过第一段山道 |
| 126-orb | 126 | `shushan-detours.mjs 126-orb` | 山道使用土灵珠，核后院落点与还权 |
| 126-return | 126 | `shushan-detours.mjs 126-return` | 原路返回前一段山道 |
| 127 | 126 | `shushan-tower.mjs 127` | 走到最后一段山道 |
| 127-orb | 127 | `shushan-detours.mjs 127-orb` | 山道使用土灵珠，核后院落点与还权 |
| 127-return | 127 | `shushan-detours.mjs 127-return` | 回到第二段山道 |
| 128 | 127 | `shushan-tower.mjs 128` | 御剑入塔 |
| 128-no-exit | 128 | `shushan-detours.mjs 128-no-exit` | 塔内用土灵珠，核提示和原位还权 |
| 129 | 128 | `shushan-tower.mjs 129` | 镇狱明王盘问来意 |
| 130 | 129 | `shushan-tower.mjs 130` | 进入锁妖塔上层 |
| 130-chests-2725 | 130 | `shushan-detours.mjs 130-chests-2725` | 从 e2725 开始取物，核箱态、背包与再查 |
| 130-chests-2732 | 130 | `shushan-detours.mjs 130-chests-2732` | 从 e2732 开始取物，核箱态、背包与再查 |
| 130-chests-2735 | 130 | `shushan-detours.mjs 130-chests-2735` | 从 e2735 开始取物，核箱态、背包与再查 |
| 131 | 130 | `shushan-tower.mjs 131` | 绕过上层回廊 |
| 131-chests-2764 | 131 | `shushan-detours.mjs 131-chests-2764` | 从 e2764 开始取物，核箱态、背包与再查 |
| 131-chests-2766 | 131 | `shushan-detours.mjs 131-chests-2766` | 从 e2766 开始取物，核箱态、背包与再查 |
| 131-chests-2770 | 131 | `shushan-detours.mjs 131-chests-2770` | 从 e2770 开始取物，核箱态、背包与再查 |
| 132 | 131 | `shushan-tower.mjs 132` | 看见骸骨 |
| 132-pass | 132 | `shushan-detours.mjs 132-pass` | 绕过骸骨下楼，不交手 |
| 133 | 132 | `shushan-tower.mjs 133` | 七星剑与姜婉儿 |
| 133-chests-2421 | 133 | `shushan-detours.mjs 133-chests-2421` | 从 e2421 开始取物，核箱态、背包与再查 |
| 133-remains | 133 | `shushan-detours.mjs 133-remains` | 再看骸骨，不重复触发姜清剧情 |
| 134 | 133 | `shushan-tower.mjs 134` | 离开姜清的遗骸 |
| 134-chests-2798 | 134 | `shushan-detours.mjs 134-chests-2798` | 从 e2798 开始取物，核箱态、背包与再查 |
| 134-chests-2801 | 134 | `shushan-detours.mjs 134-chests-2801` | 从 e2801 开始取物，核箱态、背包与再查 |
| 134-chests-2803 | 134 | `shushan-detours.mjs 134-chests-2803` | 从 e2803 开始取物，核箱态、背包与再查 |
| 135 | 134 | `shushan-tower.mjs 135` | 绕过回廊 |
| 135-chests-2451 | 135 | `shushan-detours.mjs 135-chests-2451` | 从 e2451 开始取物，核箱态、背包与再查 |
| 135-passage | 135 | `shushan-detours.mjs 135-passage` | 从另一侧接近封锁处 |
| 135-sealed | 135 | `shushan-detours.mjs 135-sealed` | 开门前调查铜门 |
| 136 | 135 | `shushan-tower.mjs 136` | 找到封印的坛子 |
| 136-decline | 136 | `shushan-detours.mjs 136-decline` | 连续拒绝放出天鬼皇 |
| 136-reconsider | 136-decline | `shushan-detours.mjs 136-reconsider` | 拒绝后另页续接，改选答应并完成剧情战 |
| 137 | 136 | `shushan-tower.mjs 137` | 放出天鬼皇 |
| 137-chests-2452 | 137 | `shushan-detours.mjs 137-chests-2452` | 从 e2452 开始取物，核箱态、背包与再查 |
| 137-empty | 137 | `shushan-detours.mjs 137-empty` | 再查空坛 |
| 138 | 137 | `shushan-tower.mjs 138` | 天鬼皇破开铜门 |
| 138-chests-2454 | 138 | `shushan-detours.mjs 138-chests-2454` | 从 e2454 开始取物，核箱态、背包与再查 |
| 139 | 138 | `shushan-tower.mjs 139` | 穿过铜门 |
| 139-answer | 139-recruit | `shushan-detours.mjs 139-answer` | 先见书中仙的路线也能答疑放行 |
| 139-chests-2512 | 139 | `shushan-detours.mjs 139-chests-2512` | 从 e2512 开始取物，核箱态、背包与再查 |
| 139-enquire | 139-reading | `shushan-detours.mjs 139-enquire` | 读书后再见沉思鬼 |
| 139-reading | 139 | `shushan-detours.mjs 139-reading` | 先遇书中仙，连续四次攀谈 |
| 139-recruit | 139-enquire | `shushan-detours.mjs 139-recruit` | 从先见书中仙的分支回去请教 |
| 139-return | 139 | `shushan-detours.mjs 139-return` | 铜门打开后折返 |
| 140 | 139 | `shushan-tower.mjs 140` | 沉思鬼拦路 |
| 140-stumped | 140 | `shushan-detours.mjs 140-stumped` | 未找到答案时再次追问 |
| 141 | 140 | `shushan-tower.mjs 141` | 请书中仙帮忙 |
| 141-book | 141 | `shushan-detours.mjs 141-book` | 得到天书后实际使用 |
| 141-chests-2516 | 141 | `shushan-detours.mjs 141-chests-2516` | 从 e2516 开始取物，核箱态、背包与再查 |
| 142 | 141 | `shushan-tower.mjs 142` | 书中仙答疑 |
| 142-chests-2514 | 142 | `shushan-detours.mjs 142-chests-2514` | 从 e2514 开始取物，核箱态、背包与再查 |
| 143 | 142 | `shushan-tower.mjs 143` | 走出沉思鬼的回廊 |
| 143-chests-2581 | 143 | `shushan-detours.mjs 143-chests-2581` | 从 e2581 开始取物，核箱态、背包与再查 |
| 144 | 143 | `shushan-tower.mjs 144` | 打开南桥 |
| 144-chests-2580 | 144 | `shushan-detours.mjs 144-chests-2580` | 从 e2580 开始取物，核箱态、背包与再查 |
| 144-cross | 144-north | `shushan-detours.mjs 144-cross` | 换序过桥后走入下层 |
| 144-north | 144 | `shushan-detours.mjs 144-north` | 经南桥改走北桥 |
| 145 | 144 | `shushan-tower.mjs 145` | 打开西桥 |
| 145-chests-2578 | 145 | `shushan-detours.mjs 145-chests-2578` | 从 e2578 开始取物，核箱态、背包与再查 |
| 146 | 145 | `shushan-tower.mjs 146` | 打开北桥 |
| 146-chests-2574 | 146 | `shushan-detours.mjs 146-chests-2574` | 从 e2574 开始取物，核箱态、背包与再查 |
| 147 | 146 | `shushan-tower.mjs 147` | 穿过北桥 |
| 147-chests-2821 | 147 | `shushan-detours.mjs 147-chests-2821` | 从 e2821 开始取物，核箱态、背包与再查 |
| 148 | 147 | `shushan-tower.mjs 148` | 抵达囚禁灵儿的塔层 |
| 148-return | 148 | `shushan-detours.mjs 148-return` | 重逢前先回回廊，再次入室 |
| 149 | 148 | `shushan-pillars.mjs 149` | 重逢、仙灵岛往事、明王战、群妖和下水 |
| 149-return | 149 | `shushan-pillar-visits.mjs 149-return` | 化妖池边返程，核原梯口的新去向 |
| 150 | 149 | `shushan-pillars.mjs 150` | 入化妖池底，核首亮位置与七柱 |
| 151 | 150 | `shushan-pillars.mjs 151` | 破风龙柱，核震动、消失、余柱与还权 |
| 152 | 151 | `shushan-pillars.mjs 152` | 破土龙柱，核震动、消失、余柱与还权 |
| 153 | 152 | `shushan-pillars.mjs 153` | 破金龙柱，核震动、消失、余柱与还权 |
| 154 | 153 | `shushan-pillars.mjs 154` | 破火龙柱，核震动、消失、余柱与还权 |
| 155 | 154 | `shushan-pillars.mjs 155` | 破冰龙柱，核震动、消失、余柱与还权 |
| 156 | 155 | `shushan-pillars.mjs 156` | 破雷龙柱，核震动、消失、余柱与还权 |
| 157 | 156 | `shushan-pillars.mjs 157` | 末柱、崩塌、影片、回忆与圣姑家首次还权 |
| 157-bedside | 157 | `shushan-pillar-visits.mjs 157-bedside` | 床边查看月如和灵儿，连问圣姑五次核复位 |
| 157-medicine | 157 | `shushan-pillar-visits.mjs 157-medicine` | 查药柜、炼蛊皿和两处金蚕王，核增量 |

用 `node --experimental-strip-types scripts/e2e/recompare-recording.mjs FRAGMENT GAME_REPORT REFORGE_REPORT OUTPUT_JSON` 重判每对原件。用 `shushan-split.mjs` 加片号、双端验证报告、双端录制报告和两个输出路径核分屏。按[联跑合同](../../contract.md)从 120 同端终档一次接续到 157，在圣姑家首次还权后停下。

## Results

接受寻药之托，看完屋外告别。回屋首次还权停在 s174 [47,14] 朝右，尚未出门。保留两端终档和新页面首次行动的证据。独立分支核各自的条件和结果。七根柱分别从前一根战后接续。替代路线的奖励与物品独立核算。

## Evidence

[章节证据](../../../../tasks/evidence/E2E-CH8-1-shushan-20261230.md)列出同局面原件与差异复核。[机器回执](../../evidence/e2e-121-157.json)记录来源。[任务卡](../../../../tasks/cards/E2E-CH8-1-shushan.md)记录分片清理。

## Revision history

| 日期 | 范围 | 处理 |
|---|---|---|
| 2026-12-30 | 蜀山与锁妖塔 | 从 120 上山，验证前后院、后山、锁妖塔与圣姑家。 |
