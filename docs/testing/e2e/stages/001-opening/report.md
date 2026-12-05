---
testingSchema: 2
id: e2e-001
evidence: e2e/evidence/e2e-001.json
---


<!-- testing-meta
{"schemaVersion":2,"id":"e2e-001","sourceRefs":[{"path":"scripts/e2e/game-opening.mjs","lines":"21-29","anchor":"const openingContract = await readOpeningContract","role":"caller","sha256":"248462e08bd41ef4a9de933d16a0cb316d9dcd18abffe738cc857797b4db5910"},{"path":"scripts/e2e/opening-matrix.mjs","lines":"76-114","anchor":"export function assertOpeningMatrix(","role":"oracle","sha256":"de102d6d6ebb8c808e493e9118ad60bf83d094c9f34082507585d3e62359f1ab"},{"path":"scripts/e2e/opening-handoff.mjs","lines":"52-67","anchor":"export function assertOpeningHandoff(","role":"oracle","sha256":"e5d65b3de90b578a4cae74329abec3661da8245c4d11c9c122d58c136be66aea"},{"path":"packages/content/src/character.ts","lines":"169-171","anchor":"export const CONTENT_VERSION =","role":"version","sha256":"3c71fb776c4f926a910406f777d26581dd890de176b9552e213b188f4878b6ea"},{"path":"scripts/e2e/opening-matrix-observer.mjs","lines":"11-125","anchor":"const worldRenderLimit = 60_000","role":"collector","sha256":"aad2e5f0582e16a1f7c7b105de62989c8f09994f3767d70c27f081097a607d57"},{"path":"scripts/e2e/opening-trace-plugin.mjs","lines":"164-178","anchor":"count('worldDrawCompleted')","role":"render collector insertion","sha256":"13043b56f56cc6c04475a327c6818351fc60c6cb609daa6431a99604413736d0"},{"path":"scripts/e2e/opening-trace.test.mjs","lines":"580-695","anchor":"test('real Game world pass records every selected resource once after all entries; a later failed draw publishes nothing'","role":"real transformed caller oracle","sha256":"b1b9bf9b39e68cd552e6da35f289745c24b5cbf033cd518524ab24445ce7ddc7"}],"publicCallers":["pnpm e2e:001","pnpm e2e:001:reforge","pnpm e2e:001:both"],"legalInputs":["fresh new story","normal Enter/Escape/F5 flow","same-engine save/load"],"businessOracle":{"type":"opening-dialogue-and-restore","assertions":["55正文/说话人与分页完整","指定站定区间零位移且前后有真实移动","结束档在新上下文正式恢复"]},"dedupe":{"result":"reviewed","against":["e2e-contract","e2e-route","e2e-002"],"notes":"旧 SAVE/content 回执保留为历史，不升级为当前前驱。"},"revision":{"currentSha":"d02278dc0154dd73b5db24388a35c30bb096cc81","contentVersion":22,"minimumSaveVersion":11,"history":[{"revision":"d02278dc0154dd73b5db24388a35c30bb096cc81","date":"2026-10-04","action":"source-and-publication-audit","notRun":["runtime","E2E","coverage"]},{"action":"content23-acquisition-source-rebinding","base":"0973c2c25795fd2aacf78daedebb8d8f2a5113fc","date":"2026-11-07","evidence":"docs/tasks/evidence/N6B-ITEM-FLOWS-1-source-applicability.md","previousSourceRefs":[{"path":"packages/content/src/character.ts","lines":"168-170","anchor":"export const CONTENT_VERSION =","role":"version","sha256":"8d3d592d75e78c9559986b5747e7b2395aaac010bf8dde9d6ea5f164bba29a93"}],"scope":"核 content23、四类取物及其真实 caller 的来源适用性；保留原执行版本、候选、状态、断言与附件，不把历史录制改记为本轮通过。本轮运行与编辑器验证独立见 N6B-ITEM-FLOWS-1。"},{"action":"q2-ordinary-defeat-source-rebinding","base":"f84bcd91dd71498e1099e7bf8f4b2d7900507090","date":"2026-11-13","evidence":"docs/tasks/evidence/E2E-Q2-1-battle-session-source-applicability.md","previousSourceRefs":[{"path":"scripts/e2e/opening-trace.test.mjs","lines":"527-642","anchor":"test('real Game world pass records every selected resource once after all entries; a later failed draw publishes nothing'","role":"real transformed caller oracle","sha256":"4d9c0fbd649e662ef3df4c668303457dfc1842ccad723257092e4d44f9962cda"}],"scope":"全灭流程与其测试变更后，绑定本项已存在且字节相同的调用或判据片段，保留原执行和主张。"},{"action":"q2-world-victory-source-rebinding","base":"11b5b8d8183147732b9ea30560b5eb2bec4b2d7f","date":"2026-11-14","evidence":"docs/tasks/evidence/E2E-Q2-1-battle-session-source-applicability.md","previousSourceRefs":[{"path":"scripts/e2e/opening-trace.test.mjs","lines":"538-653","anchor":"test('real Game world pass records every selected resource once after all entries; a later failed draw publishes nothing'","role":"real transformed caller oracle","sha256":"3dd13c02763ccda830911d1e5c912d6579b391afd32b044ea2f69efa11c6f2b3"}],"scope":"Current source applicability for the fixed victory hold candidate; preserve prior source claims, execution identity, and published results."},{"action":"q2-project-victory-version-source-rebinding","base":"31cfe5387c5d555b05b05dc1987e7ed31022f3a3","date":"2026-11-14","evidence":"docs/tasks/evidence/E2E-Q2-1-battle-session-source-applicability.md","previousSourceRefs":[{"path":"packages/content/src/character.ts","lines":"168-170","anchor":"export const CONTENT_VERSION =","role":"version","sha256":"0a67777ed9a2ee576a292cb7281936e4f5183542877fbb170be8c82d19249259"}],"scope":"工程明雷胜利默认值只新增类型引用和可选字段。内容与存档版本声明逐字节一致，已刊主张和执行照原记录。"},{"action":"q2-battle-review-source-rebinding","base":"761bc57b8c2420413580b209088db0b87d060cc2","date":"2026-11-15","evidence":"docs/tasks/evidence/E2E-Q2-1-battle-session-source-applicability.md","previousSourceRefs":[{"path":"scripts/e2e/opening-trace.test.mjs","lines":"551-666","anchor":"test('real Game world pass records every selected resource once after all entries; a later failed draw publishes nothing'","role":"real transformed caller oracle","sha256":"9ad5b2256d80d88042c937f40b2cec1b85a8e1554da74552b8c297307d0044f8"}],"scope":"按本轮固定引用片段核对原调用与判据，保留已出版执行、候选与原件。"},{"action":"q2-coverage-and-scene-fade-source-rebinding","base":"45e199287d99ed0e2e4ed3f0bb8dd716f6d9d335","date":"2026-11-19","evidence":"docs/tasks/evidence/E2E-Q2-1-battle-session-source-applicability.md","previousSourceRefs":[{"path":"scripts/e2e/opening-trace.test.mjs","lines":"554-669","anchor":"test('real Game world pass records every selected resource once after all entries; a later failed draw publishes nothing'","role":"real transformed caller oracle","sha256":"41ad53a81fef372ad2815167592a74fac14915372f4567b85738dbe5445e33e6"}],"scope":"核装备、原编队及场景淡出合入后的来源适用性。引用片段与固定前驱逐字相同，历史执行、输入与断言保留。"},{"action":"q2-tomb-source-rebinding","base":"fa362b07eedf6d472e215d71b951bf22c9d8b826","date":"2026-11-20","evidence":"docs/tasks/evidence/E2E-Q2-1-battle-session-source-applicability.md","previousSourceRefs":[{"path":"scripts/e2e/opening-trace.test.mjs","lines":"560-675","anchor":"test('real Game world pass records every selected resource once after all entries; a later failed draw publishes nothing'","role":"real transformed caller oracle","sha256":"428dfc1708e37177687db33f3ee7054bc1288d5e3b28c709094b48c4e0da7a30"}],"scope":"血池渐变按输出步震屏并恢复队伍渲染层，将军冢增加直接切场的分屏边界。存读档、世界归属、战斗宿主、分屏解码及 Game 绘制反控的被引片段逐字节相等，各自原执行仍绑定原候选。"},{"action":"q2-tower-fox-source-rebinding","base":"725e768fc2964cb051b624797cdec50bcf9bb313","date":"2026-11-20","evidence":"docs/tasks/evidence/E2E-Q2-1-battle-session-source-applicability.md","previousSourceRefs":[{"path":"scripts/e2e/opening-trace.test.mjs","lines":"560-675","anchor":"test('real Game world pass records every selected resource once after all entries; a later failed draw publishes nothing'","role":"real transformed caller oracle","sha256":"7205c4c8f6e92cf649a3ff947515d4cfbbf2a3efdcbafe86c9201c7e6d2aeb42"}],"scope":"静态触碰的实际落步先绘出，胜利结算保留战斗末帧，淡出完成先呈现全黑。采录器的实绘反控沿用实际 renderer。其余被引源码片段逐字节相等，结束调用点仅把淡出布尔输入扩充并改名为保留胜利帧。各自执行仍绑定原候选。"},{"action":"content-version-source-rebinding","base":"778928d199dc74768d0499d7a42081098bb2390d","date":"2026-11-19","evidence":"docs/tasks/cards/CONTENT-ACTOR-WORLD-INITIAL-SKILLS-1.md","previousSourceRefs":[{"path":"packages/content/src/character.ts","lines":"169-171","anchor":"export const CONTENT_VERSION =","role":"version","sha256":"b3137cdeeb8077ab7d8bf8f352ce1661e8173fbd17e316399e11148dfaf0c432"}],"scope":"仅更新未变的内容与存档版本声明指纹，沿用原执行、输入和结论。"},{"action":"reforge-scene-ownership-source-rebinding","base":"f5727895abbaf41cd835ab447b59621adb5dc5bb","date":"2026-11-27","evidence":"docs/tasks/evidence/reforge-runtime-source-applicability.md","scope":"场景、镜头、战斗宿主、存档恢复、移动及 E2E 探针判据的已引片段逐字节相同。保留原运行候选、执行身份、业务判断及附件。","previousSourceRefs":[{"path":"scripts/e2e/opening-trace.test.mjs","lines":"563-678","anchor":"test('real Game world pass records every selected resource once after all entries; a later failed draw publishes nothing'","role":"real transformed caller oracle","sha256":"4741e36ba14966effee05e966f319c4c1081781dfac60f9ed8e112c2a747ae81"}]},{"date":"2026-11-28","action":"reforge-blackout-recorder-fixture-source-rebinding","base":"61290ba492dc5d63c5e361f2a80907903bcfc1a6","evidence":"docs/tasks/evidence/reforge-runtime-source-applicability.md","scope":"早退出录制夹具提供无黑屏持有的上下文。两处既有 Game 实绘断言片段逐字节相同。","previousSourceRefs":[{"path":"scripts/e2e/opening-trace.test.mjs","lines":"566-681","anchor":"test('real Game world pass records every selected resource once after all entries; a later failed draw publishes nothing'","role":"real transformed caller oracle","sha256":"7af691dc1ccf12b3092284053468a6df4a2608fb53781789fd5fe22762f0e167"}]},{"action":"inn-recovery-source-rebinding","date":"2026-11-29","base":"6fabcb219562079129ababae68e8def6bbe54d99","evidence":"docs/tasks/cards/E2E-013-1-inn-recovery.md","previousSourceRefs":[{"path":"scripts/e2e/opening-trace.test.mjs","lines":"567-682","anchor":"test('real Game world pass records every selected resource once after all entries; a later failed draw publishes nothing'","role":"real transformed caller oracle","sha256":"d4596ea80c8179d24b252b4585603ba95dee0017e8c12199eef029d5f5c86b25"}],"scope":"重绑当前入口和证据工具。历史执行、验收范围、静态及运行状态按各自原回执保存。"},{"action":"inn-departure-blackout-source-rebinding","date":"2026-12-05","base":"4b10ce3bc4678e823606c86a10e19bcb555ac67b","evidence":"docs/tasks/cards/E2E-023-1-inn-departure.md","previousSourceRefs":[{"path":"scripts/e2e/opening-trace.test.mjs","lines":"565-680","anchor":"test('real Game world pass records every selected resource once after all entries; a later failed draw publishes nothing'","role":"real transformed caller oracle","sha256":"5bea41f45aede6aa1148ee4efdd2ce974f1e54c8a5e809e089afe9f5bc078118"}],"scope":"夜间入场共用实体幕布判定。实绘反控执行同一生产辅助函数，Game 原执行片段逐字节沿用。"}]},"evidence":"e2e/evidence/e2e-001.json"}
-->



# 001 开场执行器：双引擎完整验证

Last reviewed: 2026-11-04
Owner: Codex
Template: test-run-report-v1 / 1.0.0

## Scope

本报告归属 phase1/game 与 phase2/reforge 的 001 开场 verify 合同，保留不同日期与版本的执行、源码核读和离线判定。顶部 revision 与配对机器回执保留原 candidate SHA、content22/SAVE11 的文档审计身份，sourceRefs 按已核源码影响另行维护；正文 10-07/10-08 的录制判定有各自来源，不将其拼成新的同 revision 总通过。2026-11-04 本次只更新 RF001 随从观测增补的源码指纹与适用性说明，没有新增已接受的游戏、浏览器、E2E、视觉或 coverage 结果。

## Execution and assertions

### 新旧脚本具体差异

| 项目 | 第一阶段 | Reforge | 裁决 |
|---|---|---|---|
| 存储形态 | L_4梦境16条、L_3545叫醒190条（含raw/样式/称谓/end） | s000正文11条；s001准备2条+正文138条、显式stage next | 不是一条opcode对一条作者指令；称谓从独立文本变为identity |
| 对白正文 | 55行（其中梦境4行）；原先漏1331/1338 | 同一55行、24个cue；排版后26页 | 原遗漏是第一阶段运行时bug，已修；不靠删二阶段台词求一致 |
| 语义与演出 | 原始编号2/193/627与NPC对象3/8/10/11 | 稳定id及显式动作，普通李逍遥为li-xiaoyao | 姿势0→1→2→3→0、替身切换、密道遮挡物四出四回与离场相符 |
| 对话期停步 | 旧引擎的等待/自动脚本帧序 | 显式编排，不增加全局“对话冻NPC”耦合 | 两指定对白区间实际位移均0；动作前后有非空移动正证 |
| 起档与恢复 | F5→正式导入→标题/槽位UI读取 | save barrier→dumpSave→正式e2e-load恢复 | 各自真实链；不能互喂存档 |

本次实跑两边**剧情确认都是23次**。总按键36/30的6次差额来自一阶段F5及读档标题/槽位步骤，
不是多6句对白。game的55个“全显行/页变化”也不能当成55页与Reforge26页硬比。
party位置提交9/10含不同的入场初始化（两边正文步行各8步）；不能按内部坐标/次数宣称剧情差异。

### 自动失败门

`opening-matrix.mjs`冻结55个textId顺序，交叉核原始文本（只剥本段实际出现的$NN/~NN）与locale；
运行前后源hash必须一致。game从实际drawDialogOverlay之后读取全显正文，Reforge从实际render/update边界
读取完整页，不以history/请求的ID代替已显示正文；姓名、正文、顺序、所有分页必须相符。
每角色状态连续性、提交来源、姿势/显隐/道具往返、序号/溢出均失败关闭。同快照隐藏/显现视为原子交接，
不把对象枚举顺序冒充时间顺序。原来的Aunt提交来源census与两个站定区间断言仍独立运行。
另取awake/aunt-at-door/secret-passage三幅稳定等键截图，以及结束/读回截图。
结束/恢复各等待实际浏览器帧，并对本引擎静态房间Canvas RGBA作SHA256回验；拒绝黑帧和不一致画面，
这不是跨引擎像素硬比，也不只相信逻辑“loaded”。

### 怎么运行和观看

#### 2026-09-28 最终执行证据

代码候选`0a8c998f`，有窗口双引擎独立运行与比较均exit0；原始产物已复制保存在主工作树
`build/e2e/`（report.output保留原执行工作树地址）：

- 比较：`both-001-2026-09-28T04-14-33-230Z/comparison.json`。
- game：`game-001-2026-09-28T04-14-33-487Z/`，真实档SHA
  `54a515a2352a2495570a27201ae0c8c87210f2006b026b124eaddf4c35030cf1`。
- Reforge：`reforge-001-2026-09-28T04-14-33-490Z/`，真实档SHA
  `c14a252153eacf412a33b56048cf46f8ec79bcc4dbf98022436eea7baccfda6d`。

两边55正文/24对白块/23次剧情确认；三节点与结束/读回共10张截图均经核查，
恢复前后持久域hash各自相同。game Canvas RGBA前后均`e064025e…`，Reforge均`167d0d92…`。
演员变更日志98/93条、完整显示变化55/26条；姓名/正文/分页、替身姿势、密道遮挡物8次提交、
李大娘2区间静止及移动/回头/隐藏/控制偏序全部通过，观察错误与溢出0。
这里的显示变化是两种引擎各自的记录粒度，不冒称跨引擎页数/坐标相等。
七包完整check10,207、工具31、官方ratchet与保护90d977d5的单次严格fast9,746/730文件均通过；
TC/lint2,398文件零error/warning/info，source集合未缩减，其余六包完整基线对象不变。
原始质量/最终执行日志另保存在主树`build/e2e/001-close-20260928/`；
已归档001验证子卡，录像音轨/full-Q1-Q2/002仍独立归属。

仓库根目录（Node22、pnpm、已安装Google Chrome；原版提取资产须本机已有）：

```sh
pnpm install --frozen-lockfile
pnpm e2e:001
# 二阶段PAL：
pnpm e2e:001:reforge
# 两套同时执行，各自完成、各自保存；一方失败不会跳过另一方：
pnpm e2e:001:both
# 无窗口执行同一条路线：
pnpm e2e:001:both --headless
# 无需游戏资产/浏览器的执行器合同测试：
pnpm test:e2e-tools
```

默认打开独立Chrome窗口，both打开两套，用户可观看；请勿手动干预测试窗口，否则输入或结果可能失败。
脚本自建随机空闲端口的HTTP Vite服务，strictPort拒绝抢占，结束时只关自己启动的服务/上下文。
不使用6010/6005用户服务，不连用户Chrome profile；两个上下文分别确认存档槽初始为空。
本地测试拒绝页浏览统计弹窗，不修改用户已有隐私选择。Ctrl-C会走自己的资源清理。
`E2E=1`仅不挂basicSsl，不代表Service Worker或其它测试后门。

### 一阶段真实执行链

1. 正常启动到标题；1/2.mp4为001边界之前的商标/标题视频，正常按Enter关闭并登记。
2. 标题选择“新的故事”，3.mp4必须收到原生ended；禁止skip-intro/dev-scene、改播放速度、跳场景。
3. 梦境→房间，全程只读DEV状态；只有对话waiting-page-key/waiting-end-key才发正常Enter。
   打字、自动尾停顿、脚本移动/等待自然运行；没有固定回车次数，不改脚本游标、等级、库存或坐标。
4. 核梦境“作恶多端的罗煞鬼婆”、房间“真没意思”“现在被发现就惨了”；脚本结束、场景2可控。
   `dialogHistory.map`是资源mapNum（梦境20、房间12），不是场景编号1/2。
5. Escape打开并关闭实际菜单，证明控制入口；F5走生产快存1；Save.loadSlot+serializeSave导出本次真实档。
6. 全新上下文再次确认零槽，用正式parseImportedSave+Save.saveSlot导入刚才的字节（与工具面板相同操作）；
   正常菜单选“旧的回忆”→槽1；等待读档/自动淡入收尾，比较真实世界摘要/完整持久域hash并再次打开菜单。

存档仍是一阶段当前`type-pal-save`格式，不是二阶段SAVE9；文件本身不注入额外元数据。
报告记录来源/资产及runner散列。此档是后续002的真实前驱候选，不伪造角色配置。
持久域比较含队伍位置/角色运行时/背包/现金、rgScene/rgObject/rgEventObject及全局NPC位置/状态/触发续点。
动画计数不当作持久剧情差异；读档有现行清状态/装备重算等语义，不把所有瞬态硬对拍。

### 二阶段真实执行链

`VITE_PROJECT_ID=pal`的独立HTTP宿主；正常`?menu`标题、新游戏introVideo（video.pal.003）原生ended，
随后s000→s001。标题、对话和恢复结果读取独立只读DEV口`__tpObserve.readBoot/readRuntime`，不会调用调试advance；
既有`__tpE2e`检查点安全导出注册保持原样，不与标题期观测混用。
DialogBox.observe返回冻结的新DTO：当前cue/slot/page、typing/waiting-input/auto-advance、当前页行ID与实际排版正文。
读取不tick、不绘制、不修改游戏；只有waiting-input才发正常Enter。未显示的后续行或仅正确textId不能冒充剧情锚。
人物位置和淡入数值变化不算确认键已消费，变化日志不会随着连续移动/淡入逐帧增长。

结束同样核房间可控和真实Escape菜单开关。现有dumpSave走生产快照窗口，导出**本次实跑**SAVE10/content21。
2026-10-01自动flow内部续跑切换后需重新执行001；旧SAVE9回执原样保留，不升级为当前002前驱。
2026-09-30完成语义切换后须重新正常执行001；上述2026-09-28的SAVE8/content20回执仅保留为历史证据，
不得修改其版本或游标后冒充当前002前驱。
第二个全新浏览器上下文先证IndexedDB为空；只把这份原始字节经测试自己的HTTP端点交给现有`?e2e-load`。
必须显式恢复结果loaded，失败落回新局不算通过；不传e2e-load-scene/pos/party/give/preset。
恢复后比较完整持久快照；只归一当前schema允许缺省的skillUseCounts与本段为空的读档清理状态，
若本段意外携带非空毒/状态即失败，不通过删除字段掩盖。两引擎存档从不互喂。

二阶段额外产物`001.restored.save.json`与前后持久域hash，目录`build/e2e/reforge-001-<time>/`。
HTTP `.type-pal/save-state.json`不存在是现行“干净工程”的合法404，独立列为已知启动告警；任何资产404仍失败。
浏览器Canvas2D的willReadFrequently性能提示如实记录，不等于lint/typecheck告警；声音与录像效果尚未验证。

### 稀疏NPC提交与语义比较

执行器使用独立`game-trace.config.mts`/`reforge-trace.config.mts`保留各包原Vite配置，并增加只读AST插桩。
仅在本次隔离服务中生效；产品源码文件、普通dev/生产构建、存档和生成内容不改。
源码锚点/实体写入点数量必须准确匹配，日志附原文件hash；不允许插桩失配后悄悄跳过。

- 一阶段观测真实`npcWalkTo`/raw opcode/骑乘/追逐执行边界，不把追逐碰撞回滚的临时坐标当提交；
  tick/render仅补对话和控制权变化，不冒充移动来源。
- 二阶段在通过提交校验的实体pos赋值前后观测；被拒计划不会产出move。对话在画完后、auto推进前记录，
  不主动调用advance/update。
- 本段“离开床边的李大娘”分别映射为game场景2/id10、Reforge s001/e10；不是厨房id19，
  也不把两引擎坐标单位、步数、耗时或页数硬对齐。
- 记录实际位移、显示/朝向变化、对话内容/phase变化、控制权变化。最多1600条，无位移帧不追加move；
  事件gap、溢出、观测异常或首次在render发现位置变了都会失败。
- 自动核“走近→一大早就有客人上门啦→继续走/回头→还不快过来帮忙→离开→隐藏→恢复控制”。
  两个对话区间必须见到真实等键相位、NPC可见且零位移，并有前/中/后三段非空移动作正证。
  不靠起终点相等判断站定：中间往返两次也会被抓。

单引擎产物新增`npc-trace.json`，`report.json`含`timing`。`e2e:001:both`从两个子进程的实际回执取证，
再写`build/e2e/both-001-<time>/comparison.json`；一方失败不停止另一方，最终整体非零退出。
发现差异保留原始日志，先定位内容/迁移/运行时或测试模型，不往Reforge加入“对话冻结所有NPC”的规则。

## 2026-10-30 发布复核（非新实跑）

用户要求一并处理001的到期复核。全文核本报告/配对evidence及stage/catalog，核当前公开三入口和七sourceRefs（SHA/锚点均有效）；实际readOpeningContract读取当前作者场景/词表/人物与原始提取脚本，55行的身份、顺序及正文仍相等。opening判定/采集相关64工具测试、catalog9测试通过；完整原始输出和读域见[本次回执](../../../../tasks/evidence/QUALITY-PENDING-100-3/e2e001-publication-review.json)。这些工具结果不替代浏览器、NPC演出或存读档实跑。

当前常量仍为content22/minimumSave12，配对历史candidate/versions22/11与lastVerified2026-09-28保持原语义；原raw未由本次补录或修改。下文10-07/10-08“当前”只指原日期；不能把后来的对白显隐、编辑器预览等义务追认成已完成。catalog的reviewBy10-28→11-29是有范围依据的30天出版复核窗口，并非新runtime有效期或capture-ready。

## Results

### 2026-10-08 当前验收：复用新录制，统一比较器离线通过

当前录制为`game-001-2026-10-07T14-24-08-842Z`及`reforge-001-2026-10-07T14-24-08-842Z`，
正文55行/正式存读档已在该次真实独立流程通过。本次未重新启动浏览器，使用统一冻结比较器另存
`build/e2e/001-offline-frozen-20261008.json`：0未决差异，1项既有批准的匀速末步差异。
终结、时钟、日志完整性反例21/21被拒绝；复用来源、独立复核与质量门见
[当前任务结果](../../../../tasks/archive/done/E2E-CONTINUOUS-001-006.md#2026-10-08-前批结果历史完整执行链结论被上述反例推翻)。
旧录制/判定原样保留，以下10-07早批次为历史结论，不与新录制混接。

<a name="2026-10-07-当前验收独立流程与双轨比较通过"></a>

### 2026-10-07 历史验收：独立流程与双轨比较通过

本轮按[意图优先验收标准](../../contract.md#演出验收标准意图优先差异不等于缺陷用户2026-10-07)验收，
不机械复制第一阶段的绘制次数，也不省略实际帧、坐标和等待。
`build/e2e/both-001-2026-10-07T09-59-42-212Z/comparison.json`为passed：0未决差异，
1项明确批准的李大娘离房末半格匀速差异。两轨分别为`game-001-2026-10-07T09-59-42-451Z`、
`reforge-001-2026-10-07T09-59-42-454Z`，正文、正式保存与新上下文读回均通过。

房内固定等待35项逐一核实际timer/deadline与正确姿态；对白21段/确认23次逐页核实际渲染与消费；
大娘30个移动提交逐个核正常100ms节拍与实际draw，主角起步同拍大娘位置为[60,-12.5]。
回头不再先画错误朝向，接管对白站定，释放后延续步态；密道机关往返保留每次位移与等待。
末步出屏采用真实相机/精灵几何解释，隐藏边界仍须完整连续，不把裁剪当作姿态豁免。

修前反例、修法、只读独立复核和全量回归见[本轮任务卡](../../../../tasks/archive/done/E2E-CONTINUOUS-001-006.md#001-本轮收敛清单与验证边界)。
本次没有完成002–006重验或连续演示。下列旧批次报告保留当时状态，不回填成当前版本通过。

冻结后复跑仍通过：`both-001-2026-10-07T10-03-36-945Z/comparison.json`；Game/RF分别为
`game-001-2026-10-07T10-03-37-177Z`、`reforge-001-2026-10-07T10-03-37-179Z`。
最终文件hash及验证范围保存在`build/e2e/001-acceptance-20261007.json`；两份报告记录的23/34项当前源码hash已逐项复核。

2026-10-06 Game绘制插桩执行域源核验：已直接生成并核读真实presentFrame的转换结果，render:world位于完整entries循环闭合之后，每次完成世界绘制只记录一次；循环内只绘制并递增drawOrder。既有真实多entry回归同时断言两个NPC的实际资源/绘制顺序及后一个draw抛错时不发布新世界绘制证据。本项仅核当前源码与断言，不给修正前的采集结果补发渲染信用，也不宣布正在重录的SAVE12链通过。

2026-10-06 采集/消费合同源核验：assertOpeningMatrix 按sceneVisit/scene/id检查实体连续性；相邻相同scene的实例重建开启新状态链，但不伪造路线跳转。actors/renders/controls/pages/worldRenders统一核order与atMs，worldRenders单列核seq；绘制时钟独立60,000条容量，不挤占原actor/control上限，超限仍失败。本文仅刷新源码证据，未据此宣布新SAVE12独立实跑或双轨比较通过。

2026-10-06 SAVE12 源核验：当前版本常量为 content22 / minimumSave12，源文件 SHA 以本次核读的集成工作树为准；revision / candidateSha / versions / history 与既有 runtimeExecution 仍记录原核读或实跑，不升级为 SAVE12 通过。本次未执行运行时、E2E 或覆盖率；新 SAVE12 的 001–006 独立双轨及连续链仍待生成和验收。 已核本页公开执行入口与现有断言职责；本步仅刷新版本源，不新增阶段覆盖或重算旧实跑结论。

2026-10-06：重新核读本页 sourceRefs 的实际 caller、合法输入及断言，并更新当前工作树的哈希/行号。此项只是源码证据刷新，不把历史执行升级为当前全量通过；本轮独立录制、帧差异与连续验收状态统一见 E2E-CONTINUOUS-001-006 任务卡。

## Evidence

配对[机器回执](../../evidence/e2e-001.json)保存来源合同；原始实跑文件仍按下方各轮路径追溯，文件存在与否不由静态迁移补证。

### 有界证据与停止线

产物只在gitignored `build/e2e/game-001-<time>/`：

- `report.json`：revision、runner/资产hash、输入原因、状态变化、结果与未证边界；不是每帧全世界dump。
- `001.end.save.json`：本次F5实际存档；报告有SHA256；新上下文导入后再次核字节hash。
- `001-end.png`、`001-restored.png`；失败时`failure.png`与原始错误；`server.log`。

单次总预算240秒、最多240次按键、600条变化事件；视频观察另有80条上限。超限直接失败，不截断冒充完整。
未知场景/菜单/战斗/对话phase、视频error、pageerror/console.error、检查点或起始槽不符均失败。
50ms轮询仅用于等待状态，不用于指定剧情持续时间。没有多数通过或自动重试放行策略。

## Revision history

### 2026-11-06 开场渲染夹具的来源适用性

`dee5b622f` 补齐开场采集器真实提取的 Reforge 渲染函数所需的骑乘状态，并校验实绘朝向。现行 `opening-trace.test.mjs` 第 546–661 行是原 Game 绘制用例，整段字节与前轮第 527–642 行相同。两处机器记录沿用原定位范围及其中的锚点，同步完整文件 SHA。验收范围为源码适用性，原 Game 出版与执行证据保留各自版本。

2026-11-13 普通全灭补测后，原 Game 绘制用例的现行片段位于 538–653 行，原判断与运行身份保持各自版本。 [现行来源复核](../../../../tasks/evidence/E2E-Q2-1-battle-session-source-applicability.md)

### 2026-11-04 RF001 房内随从观测增补（源码适用性）

候选 `ca16167540d1f0f2030ebaf126d7533037f8d0b7` 仅在 [opening-trace-plugin](../../../../../scripts/e2e/opening-trace-plugin.mjs) 的 RF001 `s001` 演员快照名单中加入 `e25`，并同步现有真实 projection commit 回归的合法实体 fixture 与随从快照断言。新增的是入口现场观测，未改游戏调度、脚本、对白或存档；本页及配对 catalog/evidence 只同步该插件的全文件 SHA。

原 Game 分支、164–178 行的 world-pass 完成插入点及既有实际绘制断言未变，相关 Game 执行与绘制证据在原候选和原合同范围内继续适用。RF001 旧原件若未记录 `e25`，仍不能证明该入口首条命令前的随从姿态，也不能从脚本正文、002 或另一 sceneVisit 倒填。补口须另核正常新执行的 run、sceneVisit 与 first-command 观察；演员快照不代替实际绘制或编辑器保存重开、Play/Reset 验收。

本次源码更新未接收新增 RF001 实跑结果。历史 execution 数字、candidate/versions、原件及 `runtimeExecution.performed=false` 保留；新执行与归档仍由 [R4 原卡](../../../../tasks/cards/E2E-R4-1-route-and-checkpoint-foundation.md#2026-11-04-基线收尾与逐脚本复核准入)另行验收，不将名单补齐写成剧情、检查点或初态已通过。

### 2026-10-29 当前源码与历史发布边界续审

重新核读本报告与配对原件、7个sourceRefs行段及全文件SHA、两runner和both调用链；七个pin仍与声明相等，双入口仍调用readOpeningContract，both保留独立上下文及任一失败整体非零。实际对当前canonical/原版提取正文调用该合同，55个唯一textId与逐条原文一致；当前源常量为content22/minimumSAVE12，顶部原文档核读的22/11及2026-09-28执行发布日期保持原口径。

opening-matrix、opening-handoff、opening-trace三工具文件真实回放25/25、零fail/skip，覆盖连续性/时钟/完整渲染、视频自然结束与真实绘制插桩的现有反例。该执行只验证工具合同，不是浏览器剧情、存读档或跨引擎实跑。未重录、未补造旧raw；配对e2e-001.json逐字节保留，runtimeExecution.performed仍false。

catalog reviewHistory记录本次source-and-historical-publication-review；reviewBy从2026-10-28续至2026-11-28，lastVerified及原candidate/版本/history不动。新检查回执与S70独立接受共用DOCS-FULL-TEMPLATE-1既有单份封存，不新增执行sidecar；后续源码/原生正文/执行前提变化或到期须再次真实复核，不能自动滚动日期。

### 源码核读更新（原前置记录）

2026-10-09 工具补强源码核读：刷新当前caller/采集/判定锚点与hash；统一容量锚点移至evidence-recorder。只更新文档源码绑定，不改历史revision、版本、执行结论或raw。本轮尚未冻结补录，进度见E2E-CONTINUOUS-001-006任务卡。

2026-10-08 源码核读更新：核对本页现有 caller、输入、采集和断言锚点后刷新 sourceRefs 哈希；只更新文档源码绑定，不修改历史 revision、版本、实跑结果或原始日志。本轮工具补强尚未冻结，未补录剧情或执行连续演示；当前进度及剩余项以 E2E-CONTINUOUS-001-006 任务卡顶部为准。

### 2026-10-04 文档深审

历史 2026-09-28 二阶段回执是 content20/SAVE8；原文后加的 content21/SAVE10 不是该次执行版本。当前 22/11 链由 current-checkpoints 单独登记。

2026-10-04 核读基线为 `d02278dc0154dd73b5db24388a35c30bb096cc81`，content22/SAVE11。本轮没有执行游戏；配对 evidence 记录精确 source/caller/oracle、源 hash 与缺失原始产物。下文数值/告警/通过结论保留为各轮历史记录。

### 边界与历史未完成项

- 全对白/本段e11、e8、出口与队长已在本轮补入矩阵；未参与本段的厨房/住客等NPC归后续碎片，不冒称整场景覆盖。
- 002导航/机关/遇敌/剧情Boss、录像音轨/镜头/Content Studio材料、完整Q1/Q2不在首批通过范围。
- 第一次校准因把mapNum误认wNumScene失败；第二次核到恢复截图仍在自动淡入初始窗，已把needToFadeIn纳入等待。
  这是执行器问题，不修改游戏产品来迁就断言。

2026-09-27最终有/无窗口独立跑均exit0（各131变化事件/36按键/约76秒），两次持久域摘要一致；
7项执行器合同、七包9741项、全包TC和严格lint零诊断均通过。详细hash/产物/日志见任务卡交接。
本批已接受集成；母卡继续build，不标整段双引擎done，官方覆盖基线无变化。

上述是一阶段首批历史结果。二阶段增量：6项只读/标题/恢复观测测试，工具合同增至12项；
有窗口与双引擎并行无窗口实跑均通过，最终check9793、单次受保护strict9301/728、TC/lint零诊断。
只读观测使用独立__tpObserve，旧__tpE2e安全导出注册逐字不变，原17项保护保留并通过。
生产build退出0，但新旧基线均有大于500kB的包体积提示，未改阈值；不将它表述成“构建零提示”。
详细hash、首次接入失败及修复、日志见任务卡；不套用前批9741/零产品diff的历史口径。

2026-09-27稀疏时序增量：无窗口/有窗口双跑及真实检查点回验均通过，日志138/103条、各29次提交，
两段对话零位移并有真实回头事件；采样间往返/删提交钩子的反例有效。
工具22/22、完整check9793、typecheck/严格lint零诊断；仅E2E工具/文档变更，官方覆盖基线保持不变。
当时比较回执`build/e2e/both-001-2026-09-27T04-10-09-058Z/comparison.json`；这是本轮补齐前历史证据。

### 本轮失败记录与归因

- 一阶段真实tick回归原红（第五行缺失），修后10项分页/换样式/显式清屏/隐式pre-op及相邻共405项绿。
  scene145旧立绘测试未推进时钟，漏掉的第五行~80恢复后暴露测试驱动缺陷：补真实时钟与第五行断言，
  原无立绘/保缩进断言未放宽。日志`/tmp/codex-001-pagination-{red,green,green2,tc}.log`。
- 矩阵初版误写普通精灵0，已按原始0x65 operands=[0,2,65535]校正；同帧显隐按sampleId而非数组seq判。
- 带门实跑首次Reforge因+0/-0严格比较失败；正向小型合同也复现该oracle bug，零轴保持0修正。
  前次失败回执与日志`/tmp/codex-001-matrix-gated.log`保留，不算业务通过。
- 工具新增7项（总29），含缺正文但ID仍在、错姓名、删除演员事件、替身迟隐藏、克隆隔离、稀疏/溢出反控。
  修复过程中单处可选链warning与forEach返回值格式诊断已清零，未降级规则。
- 有窗口矩阵初验`both-001-2026-09-28T03-44-19-508Z`两边通过；该回执属于三截图加入前，
  最终候选/统一门/截图目视由收口卡补记，不与前轮快照混用。
- 三节点截图候选557c187c两边已通过；目视工具曾把重复读回图显示成近黑，Codex一度误报疑似黑屏。
  复核结束/读回PNG均为`57b8edc33c807ec03ed9f79702f3cc618968f650ab839abee1f3c570745cb3d7`，
  单图/Canvas裁片正常，DOM位置/显示属性正常，实际并无恢复黑屏；未因此改游戏产品。
  保留更强的同引擎实际Canvas像素回验及两项工具回归（工具总31），明确这是验证增强而非“修黑屏”。
  e8根据密道打开图确认为密道遮挡物，撤回沿旧注释写“锅具”的不准确名称。
- 像素门随后拒绝了真实game色差：读档后53003个非黑像素全部按60/64变暗，10秒也未恢复。
  `presentFrame`无人等待的自动FadeIn只清状态，忘调已有finalize；sdlpal palette.c:257-259明确补满。
  三种无人等待条件均以实际presentFrame颜色断言变红，修后与有等待者/SceneFade63/64正控共6项绿。
  不修改期待图、不归一化亮度、不降低像素门；该色差与前述重复图展示误判无关。
  原始失败`both-001-2026-09-28T04-06-55-249Z`与`/tmp/codex-001-palette-{red,green}.log`保留。
