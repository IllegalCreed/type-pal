# 当前存档合同

Status: current
Last reviewed: 2026-12-30
Owner: Codex（文档治理；原作者与原任务 Owner 保留在历史原文）
Template: design-spec-v1 / 1.0.0

## 问题与目标

保存当前唯一 SAVE12/content23 合同、恢复边界和来源；现行规范整理不代表修复所有已知实现缺陷，也不改变 codec 或产品保存行为。

类型：现行规范（current）。当前产品为 contentVersion 23 / SAVE12；格式与实现以源码常量和校验器为准。
本页维护已确认合同，已知实现缺陷继续由 [代码审计](../../tasks/audits/pre-e2e/summary.md) 跟踪。
原设计、旧版本与当时审查完整保留在 [历史快照](../archive/designs/save-system-design.md)，不作为当前执行入口。

## 真值与约束

本批直接核 `save/types.ts` 的 `SAVE_VERSION=12`/CurrentSavePayload、`character.ts:168-170` 的 content23/minimumSave12，以及 `current-codec.ts` 的 preflight/normalize：版本与项目不匹配 fail-loud、结构校验后克隆。其余场景/动作续跑细节保留原合同与任务来源，本批不重新授予运行时通过。

开发期不接旧版本、不读取 sidecar、不恢复 upgrader；world/sceneRuntime 中使用稳定身份，不能以文档迁移扩张跨版本兼容或中途战斗保存。

## 方案

2026-11-07 取物模式切换作者内容至 content23；领取进度沿用实体方案的既有持久游标，SAVE12 的世界布局保持。当前读档不接受 content22；验证前驱须从 content23 真实流程重建。字段、等待/动作/追逐与读档边界继续按以下合同执行。

### 当前实现 SAVE12 与 content23

`SAVE_VERSION` 与工程 `contentVersion` 是两个独立版本轴。正式上线前只支持当前 canonical，
当前写出的唯一 payload 为：

```ts
interface CurrentSavePayload {
  version: 12
  projectId: string
  contentVersion: 23
  world: WorldState
  position: { sceneId: string; pos: GridPos; facing: Facing }
  formation?: { trail: TrailEntry[]; frozen: (FollowerFrozen | null)[] }
  sceneRuntime: Record<string, SceneRuntimeState>
}
```

多人步行且已有足迹时，槽位和开发检查点在同一快照里保存 `formation`。队长位置仍由 `position` 决定。足迹从队长当前格起最多六条，保留各格方向和落位标记。冻结偏移按队员索引读取，空位写 `null`。交互和剧情指令使跟随者原地转身时，保留落脚偏移并保存最后的站立方向，下一步重新跟随。临时动作帧不写入队形。恢复预检拒绝无效方向、非有限坐标、越界长度或首格与队长不一致的足迹。提交时复制足迹和偏移，避免第一步改写输入。无队形的落位仍按面向生成初始队列，骑乘不把载具偏移写成步行队形。版本号不变。

`world.script` 由当前无版本领域模型 `WorldScriptState` 承载。它使用复合实体地址和
Page/Behavior/Hook 选择，保存作者 `FlowCursor`。自动槽的cursor可带引擎内部`resume`：冻结内容digest、
命令执行帧、已选分支、固定循环迭代及确认选择臂；它不是作者步骤或额外状态机，也不在编辑器中展示。
ordinal只定位同一digest的编译正文，不充当实体/方案身份；恢复前严格校验内容、地址、帧和引用。
恢复中的未入栈子帧也属于续跑位置；确认结果直接保存在当前控制帧，不再有按命令id登记的outcomes表。
循环帧记录固定次数的位置或条件循环相位，不保存机器状态名；恢复不重问确认或重新求值已选中的chance分支。
队伍遮挡层由 `world.script.vars` 的引擎变量 `sys:partyLayer` 表示。读档在首次绘制前恢复此层，缺省为 0。
一次性方案保存`{kind:'completed'}`，只接受所属flow显式声明complete的游标。
非当前开发档直接拒绝；E2E前驱须由当前版本真实流程重新生成，不修改旧证据或升级旧档。
后台自动flow无需执行完整步骤或结束巡逻才可保存。已完成指令推进执行帧后即可快照；
目标moveEntity从快照的NPC实际在途坐标重入同一目标指令，恢复保存的步态相位与隔拍移动节拍（慢速和快速共用既有的 `slowCadence` 和 `slowRestPending`）；
自动wait按保存的剩余时长继续，不重新等待整段时长。
自动stepEntity/chasePlayer的未落步意图可重入；实际落步与内部continuation相位在同一同步motion batch提交，
恢复后只等target/owner续行门，不重复相对位移。追逐尚未发出的触发仍待发；交互开始后不可拍，结束才记done，避免奖励重放。
非可重入指令的提交期必须先结算该指令，避免半提交或重复奖励；不等待整个自动flow。
主壳在同一同步边界捕获当前场景所有NPC实际位置与下述运行态，不将终点或初始位置冒充在途位置。
作者chase保留的接触认领可跨wait/shared后继指令，不能只从当前叶逆推；快照另存当前活auto认领的
owner/target/behavior稳定地址于所属场景的`sceneRuntime[sceneId].chaseClaims`，恢复前校验实体、场景、
方案绑定，随新activation同步重建。旧顶层`automaticChaseClaims`不是SAVE12合同。
不持久化motion slot、commandEpoch、AbortSignal或Promise，不改变下一matching chase才触发self的既有语义。

#### 场景现场与动作恢复

`sceneRuntime`是必需的引擎运行态容器，不是作者内容、状态方案或剧情阶段；新建且尚无现场的容器可为空。
场景和实体使用稳定id索引，场景内的automatic owner由所属场景限定，不是运行时epoch。

| 字段 | 保存的现场 |
|---|---|
| `world.script.entityPos[sceneId][entityId]` | NPC实际坐标的唯一持久来源；不在`sceneRuntime`另存位置副本 |
| `sceneRuntime[sceneId].entities[entityId]` | 朝向、显式定帧，以及motion中的步态相位/来源/owner、显式动画相位、在途move目标/速度/owner/隔拍休止与节拍状态 |
| `sceneRuntime[sceneId].automatic[ownerId]` | 与world一致的自动cursor及可选等待；等待记录`kind/durationMs/remainingMs`，区分普通指令、追逐节拍/终点/距离/隐藏等待 |
| `sceneRuntime[sceneId].actions` | base/override动作binding、来源、是否awaited、步骤索引、步骤内耗时、结束标记和待应用循环相位；automatic override另含稳定owner，并可保留尚待cursor确认的正常兑现收据 |
| `sceneRuntime[sceneId].chaseClaims` | 已落地自动追逐的owner/target/behavior认领 |

动作仅保存纯数据进度，不复制canonical动作定义，不保存Promise、AbortSignal、运行时activation/command epoch。
恢复先验证全部场景引用、cursor/指令身份和动作进度，再同步提交world与scene；预检失败不替换当前世界。
基础页动作绑定未变时保持原相位；新增或改变的base独立启动，不清空其它实体或覆盖轨，也不重发已播放的起始cue。
被等待的automatic非循环动作接回新runner，从原相位继续；正常兑现但cursor尚未确认的收据直接接续，
不重播动作或历史清定帧副作用。收据表示指令正常兑现，不等于动画一定播到末帧；abort拒绝不产生收据。
非等待动作（`wait:false`，包括循环动作）的安装与其叶cursor推进对保存barrier为同一提交，不开放半安装快照。
后台动作可在所属行为完成后继续播放；恢复仍重建其取消owner，后续切方案、换页或终止owner可以清理跨实体动作。
script来源的覆盖轨只恢复动画进度，不重建已经结束或离场取消的前台runner。

正常离场在teardown前保存现场，未活动场景不后台模拟；返回先恢复现场再渲染/续跑，正常`onEnter`仍按当前绑定执行。
读档恢复同一现场但不重跑`onEnter`。离场期间显式定位、切方案/换页或生命周期命令使对应旧进度失效时，
不能以旧快照覆盖这些新的世界变更；这不要求作者把NPC初始状态复制进每个脚本。

同一runtime、同一个AbortSignal的内联子调用只在父lease仍属于当前coordinator的active登记时复用活动身份。
嵌套交互flow仍有自己的lease/owner/cursor，不因保存请求在嵌套正文中途返回；独立交互根flow仍在安全点结算。
已具备内部续跑记录的独立自动根lease在命令边界/可重入走位期间可保持活跃而允许快照；
新激活和下一条指令在短快照窗口等gate释放，保存不会停止巡逻。没有持久续跑的交互/临时活动仍须完成业务边界，
不声明战斗或对话中途保存。残留登记、已关闭或其他coordinator的lease不得绕过gate。
10秒仅保留给尚未结算的非可重入/交互业务；它不是后台走位的期限，也不靠延长或进展watchdog等待常驻NPC。

玩家F5快速存档与主动打开存档菜单共用探索输入准入；快速键不能越过确认框、对话、商店、奖励、战斗、
活动剧情或遇敌准备。普通后台NPC移动不剥夺这项准入；手动/快速存档共用快照与写槽队列。

手动写槽提交后重新读取列表元数据。此时只刷新仍打开的浏览界面列表，读写模式、光标和覆盖确认由当前浏览会话持有。已退出的浏览界面保持关闭。 [真实存档入口回归](../../tasks/cards/REFORGE-MENU-SAVE-REFRESH-OWNERSHIP-1.md)

DEV检查点导出使用`await window.__tpE2e.dumpSave()`，与普通槽保存共用主壳快照队列。
捕获时点是排队及barrier等待结束后的同步边界，而不是请求发出时；输出为独立当前payload，
不读写槽/缩略图、不增加保存次数。错误直接reject，调用者必须await并处理失败；失败不阻断后续请求。
存储和缩略图I/O继续在barrier外。该接口只保存自动flow内部执行帧，不保存临时交互调用栈或中途战斗态，
不替代R4的业务结束断言。
实现验证见[检查点导出](../../testing/archive/legacy/runtime/save-and-recovery/checkpoint-export.md)，当前冻结旅程收据与剩余状态见本修复任务卡。

#### 当前读档边界

1. `preflightCurrentSave` 只接受 `SAVE12/content23`；`normalizeCurrentSave` 校验后返回隔离副本，`sceneRuntime`缺失拒绝。
   场景现场的自动脚本游标以已校验的世界游标为准。对象按 JSON 可保存成员的键和值比较，值为 `undefined` 的对象成员会省略。执行帧按原顺序比较。两份游标的可保存成员、摘要、帧顺序或控制值不同即拒收。
   持久坐标和自动操作归属都从场景和实体表中实际登记的条目读取。
2. 非当前 SAVE、非 content23、项目 id 不匹配或非法 `minimumSaveVersion` 都 fail-loud；不读
   sidecar、不尝试升级、不提供产品迁移入口。
3. PAL 与其他开发期工程重新生成 current 数据；开发期旧存档重新开档。历史实现由 Git 保存。

开发态文件接续可以按 [E2E 同版本复用合同](../../testing/e2e/contract.md#跨章接续与前驱重建2026-12-14)显式提交旧场景定义。引擎独立重算原程序身份，核旧定义与本次世界无交集后，仍按原身份完成全部恢复预检。仅在成功提交的运行态生成当前程序的续点，旧定义不执行，输入载荷不变。普通存档槽位和发行版没有该入口。

只改实体、行为方案或阶段的编辑名称时，逐字段证明执行数据相同。共享指令按场景和实体 ID 寻址，因此其目标也能适用这条规则。共享目录与指令、目标地址、阶段顺序、页面名称、循环标签和指令参数仍由原程序摘要及依赖检查约束。道具目标仍须另核面向和交付条件。

开发态终档允许证明一项尚未接触的道具菜单修正。旧、新道具目录的键和顺序须完全相同。仅允许一件不消耗的场景道具在唯一私有脚本成功后，从缺省菜单去向改为显式关闭。删除该字段后须与旧定义逐字节一致。完整存档、当前场景、已保留运行现场的场景、保有实体行为的场景、项目清单、其余道具和两版共享脚本均不得引用该道具编号。校验字符串值和对象键，数组下标不作道具编号。若共享库也有变化，旧道具目录同样接受共享脚本依赖检查。原程序身份仍由完整的历史目录、场景集合和清单共同重算。

共享脚本可以用实体地址指向唯一调用它的未访问场景。复用终档前，新旧场景都要有直接调用，其他新旧场景、两版共享库的正文、道具和存档均不得引用该脚本。只把该场景内的目标地址认作本地引用，其余地址仍查依赖。例如野店内迎客和引座可以一起改。山道脚本会预先切换野店的进场行为，访问山道后便不能再沿用改动前的终档。

单一收件人的道具私有脚本只有在以下条件齐备时，才可把地址认定为目标场景内的引用。首条分支判断未面向指定实体，命中后只允许对白和直接返回，不带另一分支。场景外的面向检查恒为假。目标在新旧场景同一索引，逐项比对定义。仅允许带触发方案的目标实体及其触发方案、阶段的编辑名称变化，或非初始页撤销既有的手动交互及其触发绑定。初始页、指令正文、对白和其他运行字段必须一致。此时只认可这次检查和后续顶层对同一实体的行为选择与触发。原生 `placeEntityInFront` 在目标场景外直接返回失败，常规判定要求目标索引和完整定义均不变。

布包一类道具可有两个互斥收件人。第一处面向检查未命中才进入第二处检查，第二处未命中只可对白并返回。同场两人须是不同实体，未命中时只允许在对白前多一次无参数清页，用于查看情书。两条路径各自只可选取并运行自己面向的目标触发方案，中间最多扣本件道具一次。第二条路径必须在第一条路径之前返回。道具正文仍由旧工程摘要完整约束，逐地址检查，任何已访问场景、保存状态或其他远程依赖仍会拦截。

每个变化目标须保持原索引，交接方案不得挂在页面上。除实体、方案和阶段的直接编辑名称外，同场双收件人或多阶段交接只允许在副本上逐项反推以下呈现修正，再逐个核完整定义。初始页须手动交互，两阶段方案须从首阶段接到末阶段。

- 初始单阶段问候或两阶段后的复谈，限同一具名无头像说话人一至两页。两页间保留清页，改在上方显示，首句前须由面向检查中的收件人转向队长。
- 托付物件时，发问、拒绝和同意的具名对白一同上移，问前转向队长，提问完整显示后直接弹出选择框。比对旧版时移除问句的 `autoAdvance: 0`。拒绝仍停在本阶段。同意后清页等 100 毫秒再交物，所得提示 1400 毫秒自动结束。
- 独立交接方案的首阶段若有 13 条指令，第 4 条清页，第 5 条是上方具名带头像的提问，第 6 条确认，第 7 条清页，末条交物，允许完整保留提问页并直接显示选择框。比对旧版时仅移除问句的 `autoAdvance: 0`，确认的两条分支、对白正文、所给物件和其余指令都须相同。
- 收件后转身并授艺时，先转向队长。朝下、朝左两次转身前各清页，第一次的两拍从旧 80 毫秒修正到 200 毫秒。交物和授艺前各在清页后等 100 毫秒，所得提示各显示 1400 毫秒。转身目标、站姿、两项奖励和其余所有指令不变。见[交接对白反推](../../../packages/reforge/src/checkpoint-recipient-dialogue.ts)。

以下问候和计时修正只适用于异场双收件人中单阶段的交接方案。

交接方案以外、原本只有一句具名无头像问候的触发阶段，可以显式指定上方槽位，在该句前让收件人自己面向队长。朝向指令须精确指向面向检查中的同一场景和实体。若两个问候阶段互相接续，首阶段是入口且保留原署名和无头像样式，第二阶段原为同一人署名的上方单页，才可在复谈时去掉重复署名。反推时用首句的署名还原第二句，正文、页面顺序和出边都须匹配。

单独选取且不挂页面的单阶段交接方案若调整计时，顶层等待须全部从每拍 40 毫秒改成 100 毫秒，只有对白紧接行为切换或转身时可以在之间补一条无参数清页。交接中给自己选取的非页面自动行为只认一处离场修正。单阶段依次走近、等 100 毫秒、隐藏同场另一实体、停顿再走、等 100 毫秒、隐藏自己并完成。选取后紧接的等待须对齐世界拍，收起物件后的两次续行共 200 毫秒。反推时还原该处的旧 180 毫秒等待，再把离场移动、等候、隐藏自己和隐藏后的 140 毫秒等待还原为旧循环。对上述例外逐一反推，整份定义必须与旧版一致。不能改变收件人、对白正文、其它转身、行走轨迹、奖励或扣费。核对见[收件人检查](../../../packages/reforge/src/checkpoint-recipients.ts)。

单一收件人的道具私有脚本和原生 `placeEntityInFront` 均可逐项证明新增的旁白计时。双收件人不适用此例外。只在当前目标实体的触发阶段顶层查找新增的 1400 毫秒自动旁白。若紧邻的前两条命令为清除对白、等待 100 毫秒，且等待没有附加参数，一并核对这次重绘。仅在副本上撤去这些新增计时，除上述编辑名称外，必须与旧定义逐字段相同。文本、选页、朝向、移动、自动行为和物品效果的修改均不能借此通过。其余引用照常核验，已访问或保存了状态的场景仍阻止复用。

单一收件人的道具私有脚本另有一种计时例外，仅供开发时复用 E2E 前驱。道具通过面向检查后，必须选中并运行同一目标的指定触发方案，中间只可扣除该道具。方案不得挂在页面上，且只能有一个阶段。只检查阶段顶层，在副本中反推旧计时，再核整个目标定义。

- 恰有一处 1400 毫秒自动旁白。还原为旧旁白，撤去清页后新增的 100 毫秒等待。亮屏、清页后紧接对白时还原旧的 180 毫秒等待。
- 至少还有一处整拍等待。等待只能含类型和时长，将每拍从 100 毫秒还原到 40 毫秒，连同紧邻该等待之前新增的无参数清页一起复核。
- 除允许的编辑名称外，反推结果须逐字段相同。已访问或已记录状态的场景仍需从访问前的有效前驱重新执行。正式存档格式、版本和摘要校验不变。

`manifest.minimumSaveVersion` 当前必须为 12。

| payload `version` | payload `contentVersion` | content23 项目结果 |
|---:|---:|---|
| 12 | 23 | current codec；校验并克隆返回 |
| 1..11 / 13+ | 任意 | 拒绝：不是当前 SAVE envelope |
| 12 | 非 23 | 拒绝：不是当前 content epoch |

标题和局内系统菜单读取有效槽位时，目标场景首次实绘为全黑，保持约 50 毫秒后再用约 600 毫秒淡入。淡入使用画面帧的时间戳，世界时钟在这段时间保持暂停。淡入结束时恢复玩家输入与自动脚本。局内读取失败保留当前场景及读档菜单，显示相应错误。 [双端实绘与反例](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-15-读取进度的淡入与槽位布局)

标题菜单的「旧的回忆」读取存档列表或缩略图失败时，释放当前菜单的键盘监听、绘制循环和已解码的缩略图，由启动错误页显示原因。没有缩略图的合法槽位继续显示占位并允许读取。 [标题读档回归](../../tasks/cards/REFORGE-OPENING-LOAD-ERROR-1.md)

浏览器打开存档库失败时，同一请求的等待者收到原错误。后续玩家主动保存或读取可以重新申请连接。保存成功继续以元数据、存档正文、缩略图三表事务提交为准。 [连接恢复回归](../../tasks/cards/REFORGE-SAVE-OPEN-RETRY-1.md)

存档槽右上角用原版黄色数字显示保存序号。当前工程的自动、快速和手动槽共用这组序号，左栏显示槽位身份。项目名与保存时间分别占用独立宽度，按实际字模宽度排版，空间不足时用较小的点阵字。 [原始数字绘制](../../../reference/sdlpal/uigame.c#L205-L216)

队伍信息优先放在一行。一行用 12 像素点阵仍放不下时，按成员拆为两行，姓名和等级一起换到下一行。保存序号占第一行右侧，项目名和时间在队伍信息下方。 [满队实绘复验](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-15-读取进度的淡入与槽位布局)

#### 角色临时状态的 restore 边界

`CharacterInstance.poisons`、`extraStatuses`、`extraPoisonRes` 可存在于运行中的世界快照，但恢复存档时
必须对 party 与 reserve 全部清除，包含 `incurable` 毒；入口 `StartWorld.seedConditions` 也不得在读档时
重新消费。该边界不同于战斗结束：战后只清定时状态、临时毒抗和 `common/severe` 毒，`incurable` 保留。

## 边界与风险

版本轴不混同；后台自动脚本可快照与交互/非可重入命令安全边界分别处理。旧 E2E 证据不升级当前前驱，恢复失败不能替换世界，毒/状态的 restore 清理不等于战后清理。若正文与当前 caller/结构 guard 冲突，先核相关修复卡和一手源码，再改规范或另开产品修复。

## 验收

本次只核公开类型、版本常量、codec 入口与正文保真。实际恢复事务、移动/动作重入和业务结束断言仍由原任务与真实测试/E2E 回执验证；未在本次执行。

### 实现锚点

- `packages/reforge/src/save/types.ts`：`SAVE_VERSION = 12` 与唯一 `CurrentSavePayload`。
- `packages/reforge/src/scene-runtime-state.ts`、`world-motion-runtime.ts`、`entity-action-player.ts`：场景现场、运动和动作进度。
- `packages/reforge/src/main.ts`：`captureSceneRuntime/captureCurrentSavePayload`同步捕获、`prepareSceneActions/restorePayload`恢复事务及正常切场景接线。
- `packages/reforge/src/runtime-script-project.ts`：`validateSceneRuntimeContinuations`核对现场进度与canonical自动指令。
- `packages/reforge/src/save/current-codec.ts`：current-only preflight/normalize、边界拒绝与隔离克隆。
- `packages/reforge/src/save/current-save.current-characterization.test.ts`：当前 round-trip 和非当前
  fail-loud 回归。
- `packages/content/src/character.ts`：`CONTENT_VERSION = 23`、
  `CURRENT_PROJECT_MINIMUM_SAVE_VERSION = 12`。
- [后台脚本快照修复任务](../../tasks/archive/done/SAVE-AUTO-CHECKPOINT-1-background-script-snapshots.md)：前提、反控和当前交付状态。
- [001–006连续验证任务](../../tasks/archive/done/E2E-CONTINUOUS-001-006.md)：SAVE12现场恢复修复及新版本E2E待验证状态；历史收据不改写为当前版本通过。
