# 作者脚本与运行时合同

Status: current
Owner: Codex（规格维护）
Last reviewed: 2026-12-26
Template: design-spec-v1 / 1.0.0

## 问题与目标

本页规定canonical作者脚本的身份、步骤、命令根和运行态所有权。方案区分剧情时期，步骤区分首次/再次激活与复读，一次走路、转向、对白、选择和等待留在同一步。恢复原稿的现行合同用途，不因旧R33历史封套重新开放机器状态编辑或旧转换器。

## 真值与约束

当前内容contentVersion 23 / SAVE12，版本常量与[内容格式](content-schema.md)分轴；作者类型和guard来自[author-script-core](../../../packages/content/src/author-script-core.ts)，实体子调用来自[当前project runtime](../../../packages/reforge/src/runtime-script-project.ts)。具体场景的运行和预览由任务回执、合法输入和实跑证据证明。

实体地址必须是EntityAddress{scene,entity}；实例label、人物名和精灵名只显示，不替代稳定id或合并同名实体。PageId选择外观/触发/具名BehaviorId，不内嵌匿名脚本；onEnter/onTeleport各有HookId registry及initial选择，切换走显式selectSceneHooks。跨处复用只进AuthorScriptLibrary共享库，callScript只存稳定script和可选复合self，不带chunk提示。物品私有脚本归单件物品，复杂NPC剧情回其具名方案，不复制到物品或等玩家再移动触发。

用物放置、作者命令的位置和状态更新，以及离场姿态捕获都使用场景与实体的复合地址。实体状态、位置、图层及离场姿态的投影读取对应记录的自有键。缺少覆写时沿用场景定义。预检用同一份地图覆写快照选择地图和复核提交依赖。

实体行为与场景钩子只能选用工程实际定义的条目。选用不存在的方案会报错，已有绑定保留。场景与实体照常使用工程允许的稳定 ID。未写入的旗标读取为 false，未写入的变量读取为 0，`addVar` 从该变量的当前值累加。

## 方案

### 步骤与命令根

| 构造 | 正常语义 | 拒绝/边界 |
|---|---|---|
| flow.kind=stages、initial、stages[] | 稳定StageId和作者label分开；每步body、可选next | initial/next须命中稳定ID；不能按数组下标持久化身份 |
| 省略next / StageId / complete | 分别下次仍本步、下次指定步、方案完成 | next不是本次立即执行下一步 |
| finishStep{next:stay/stage/complete} | 原子结束本次步骤并指定下次去向 | 只在flow步骤正文/结构子树；无self不等于非flow；共享/私有/prepare不允许 |
| returnScript | 返回当前独立共享/私有命令根，调用方步骤不变 | 不能代替finishStep，也不跨根break/continue |
| confirm | yes/no臂结束后继续下方正文 | 结束整步必须显式finishStep，不造commandOutcome状态映射 |
| repeat / while / until / forever | 正安全整数次数 / 前测 / 后测 / 明确长期循环 | break最近循环；continue可按同根词法祖先loop id，非祖先/同级/跨根拒绝 |

有名循环仅在内层需指向外层时使用，复制重映射内部引用，移动后非法祖先引用不能静默保存。步骤列表单步/多步均完整显示；label不写入执行树身份，选择方案卡只选编辑/预览对象，不改变游戏运行态。

世界确认框在收到选择且累计实际呈现至少两帧后，把答案交回脚本。抓取当前画面失败时，发起脚本收到原错误，当前请求释放，后续确认按入队顺序激活。

选择真正变更才推进owner epoch；同有效方案保留游标，换方案从initial重新开始。completed保留绑定但不再获取执行权；取消、过期epoch、settlement gate失败或未返回子调用不能制造完成。编译器只产内存/可删缓存执行树，compilerVersion/content digest不是作者机器状态；SAVE12续跑绑定同一digest，执行序号不能变为内容对象ID。

### 四类类型化取物流程

content23 作者树支持内联 `grantReward`（剧情奖励）及实体 trigger 专用 `flow.kind: acquisition`。后者使用固定 `builtin/item/chest`、`builtin/item/pickup`、`builtin/item/search` 名称与参数；不能挂到 auto、场景 hook、共享或物品私有根。物品/金钱奖励是有序非空列表，数量为正安全整数，物品、声音及自定义提示引用均按真实参数路径校验。

参数是唯一作者真值。`expandAuthorScriptTree` 与 `resolveAuthorDialogueTree` 共用展开遍历，运行态、编辑器预览及显式脱离最终使用同一 `expandAcquisitionFlow` / `expandGrantReward` 实现。运行态仍消费普通 stages 和叶子指令，存档延用 SAVE12 的 owner/cursor；不新增全局领取表或 recipe 运行指令。稳定 available/collected 步骤 ID 维护既有预览绑定和逐步台账，生成位置不冒充作者参数地址。

宝箱开盖后发奖，游标转到空箱步骤；拾取先隐藏实体，提示/发奖后完成方案；搜刮可在提示/发奖后停用本点，或保持可调查并转空反馈步骤。剧情奖励不自行决定外层剧情重复策略。提示分标准、静默、自定义，非静默必须明确 before/after；标准按奖励顺序生成独立对话，显式奖励行引用物品名称 TextId/数量或金钱数量，由显示层本地化，不使用魔法字符、伪文本 ID 或运行时额外发奖。特殊多次调查箱继续使用普通独立脚本。

业务参数、作者操作及受影响 E2E 范围见[作者指南](../guides/shared-script-author-guide.md#四类取物流程)与 [N6b 任务](../../tasks/cards/N6B-ITEM-FLOWS-1.md)。

### 显式交互与场景呈现

runEntityTrigger{target:{scene,entity}}等待目标当前trigger/当前步骤结束，不切方案/重置游标，也不模拟自然距离、按键或触碰。只允许interactive链；auto经共享调用也不行，prepare禁止。子self是目标，父self返回不变，共用同signal/host与真实活动lineage；busy/递归、缺目标、永久removed或异场景明确失败，无绑定/禁用/completed才是no-op，隐藏不等于removed。

子链在同场景session内，直接/间接loadScene、loadLastSave、quitToTitle、gameOver、teleportOut、startBattle都须在副作用前拒绝；需要这些效果时放在调用返回后。session替换取消旧父/子尾，最终派发和游标提交仍核signal/session，不新增存档调用栈或parallel/join。

场景切换 `loadScene` 通过 `entryId` 指定命名落点，或通过 `pos` 指定临时坐标。省略二者时用目标默认落点。`pos: 'current'` 用于原地换景，切换事务在等待资源前取得队伍当前脚点、朝向及跟随轨迹，目标第一次揭示就使用该落点。目标入场准备仍可明确安排新的位置和动作。编辑器预览用同一落点解析，`entryId` 与 `pos` 互斥。 [场景入场指南](../guides/scene-entry-authoring.md)

实体触发的当前步骤若以对白开头，且到首次 `loadScene` 之间只有对白、清框、等待和队伍转向，运行时可在交谈期间预读目标地图与实体精灵。遇到分支、调用等其他指令或挂起续点即跳过预读。预读只填充资源缓存。正式切场仍按当时的世界状态核地图覆写、队伍、落点和入场动作，资源失败也由正式请求裁定。[隐龙窟入口核验](../../tasks/cards/E2E-032-1-suzhou-xiaohui.md)

原盘切场 `transition.kind = 'source'` 的淡出、淡入都为零，且目标当前步骤未声明 `entry` 时，直接切换画面。等待资源时保留来源场景，目标准备好后直接显示，两个亮场之间不插黑帧。已有幕布仍以零时长揭开。仅一侧为零时仍按另一侧时长执行。目标当前步骤有 `entry` 时由其 `reveal` 决定画面。[苏州城内同图换区](../../tasks/cards/E2E-027-1-suzhou-jinyuan.md)

onEnter 的各步骤可声明 `entry{prepare,reveal}`。切场时根据目标 onEnter 当前游标选择入场步骤，回访时沿用已推进的游标。默认先准备目标画面，揭示完成后开始正文。需要角色在淡入期间完成演出时，为 fade 揭示设置 `withBody: true`。准备结束后，淡入和正文共享本次入场 runner 的生命周期，步骤收尾等待两者结束。移动、定姿和对白的先后关系由正文编排。onTeleport、实体行为、共享及物品私有脚本不能声明 entry。 [场景入场指南](../guides/scene-entry-authoring.md)

入场准备或当前持有的全黑幕内执行 `setAmbience` 时，世界状态和显示色一并提交。首张可见画面使用目标色。入场准备中的配乐在揭示前完成准备和提交。 [023 任务卡](../../tasks/cards/E2E-023-1-inn-departure.md)

切场启动时，仍留显的对白与底图使用最后实际绘制的合成帧一起淡出。对白确认后若先修改其他场景的状态，留显画面同样随来源场景淡出。若作者已用 `clearDialog` 清框，切场使用当时实际画面。目标场景揭示前清除来源场景的对白。 [012 双端取证](../../tasks/cards/E2E-012-1-return-to-inn.md)

剧情内 `startBattle` 由正在执行的脚本持有，使用真实世界画面作入场底帧。剧情战与明雷共用实绘后的结算按键门。首领经验页在 5.5 秒后自动继续，其余奖励页等 3 秒。原盘败北地址与自然后继相同的关卡，只在同一位置保留一份续段。作者可在战斗对白演出中使用「清除对话框」主动清除已留显的上、下槽。敌方逃跑先完成撤离演出，当前演出脚本可继续显示 1.4 秒自动关闭的中央旁白并回到场景后续。 [双端验证](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-15-敌方逃跑剧情必败与战后存读)

进战前对话仍有留显时，前景先执行 `clearDialog`。清场后实际画出场景，再冻结为进战底帧。复验时同时核冻结画面、首张完整战场和战中首句。

发放隐藏经验时，已有经验池继续使用各自的池等级和余量。缺失的池按作者角色定义的初始等级建立，主等级在本场或以前的增长与隐藏池分开结算。世界战斗胜利后，敌方败阵脚本完成时按当时缺口半恢复，随后回到发起战斗的脚本。 [018 来源与实跑](../../tasks/cards/E2E-018-1-inn-bedroom-rescue.md)

`startBattle.auto` 为可行动的战斗槽自动选招。可以施放的正伤害仙术按基础伤害加 0–9999 随机值取最高分，同分保留已学列表里靠前的一招。封咒、真气不足或耗费 1 点真气时排除相应施法。无候选时使用普攻。同一角色占多个剧情槽位，各槽各有姿势和行动，生命与真气以角色为单位读写。 [原盘选招](../../../reference/sdlpal/uibattle.c#L721-L782)

场景入场步骤结束后重新激活目标场景的自动行为，物品脚本切场也经过同一收尾。恢复的等待绑定原自动游标。入场步骤切换有效行为时，新方案从自己的指令开始计时。目标场景的页面自动动画在 `entry` 持有准备和揭幕期间保持已提交的相位，揭幕结束后从该处继续计时。淡入期间需要变化的角色由前景正文或前景时间轴安排。

无目标入场编排、带原版来源和淡出的 `loadScene` 在退幕期间保持源场景已提交的自动行为和页动画相位。幕布沿自身时钟绘制，成功切场时保存源场景的续跑状态。切场失败或被更新请求替换时，由持有该次转场的事务释放暂停。 [第一章双端 E2E](../../tasks/cards/E2E-CH1-1-chapter-one-closeout.md)

引路蜂和土灵珠触发的传送带有 `gatherParty` 或 `arrivalSound`。物品栏收起后，世界可见且没有对白遮挡时，冻结离场前的世界画面。目的地调整队伍姿势或清除水波的指令不改写这张画面。原盘切场有淡出、目标没有独立场景配乐、当前入场步骤没有显式 `entry` 且只含一条 `playMusic` 时，可在幕布下准备该曲，使首亮与乐曲同步。相同曲目延续播放。正式入场仍按原游标执行一次，不跳过入场逻辑。见[回村实测](../../testing/e2e/stages/042-052-baihe-return/report.md)。

### 姿态、condition与时间

- `setEntityFacing` 和 `setEntityFrame` 的具体目标使用 `EntityAddress`。共享脚本声明 `self: 'required'` 时，这两条指令可在正文及其嵌套分支中选 `target: 'self'`。调用点显式传入的 `callScript.self` 优先，否则继承调用上下文。缺少调用实体会拒绝调用。解析后的姿态目标遵守现有场景与自动行为的权限约束；其它正文根仍须给出具体地址。
- 前景脚本明确点名非活动场景时，朝向和定帧写入该场景的运行现场。若目标还没有保存位置，从作者实体的脚点初始化 `world.script.entityPos`。定帧清除目标旧步态，显式姿态随存档保留，进场时在首画前恢复。 [021 任务卡](../../tasks/cards/E2E-021-1-inn-door-return.md)
- takeEntity暂停目标自身整条auto执行链，包括剩余等待、结构判断及由该链驱动的跨实体动作；release接原进度而非重启。已加载资源可完成，但暂停时不能提交效果；其他实体链不被全局冻结，对目标移动/姿态仍受其权威控制。原2026-10-07醉道士对白确认仅属该合同来源，不是本轮E2E。
- faceEntityToParty是显式执行时实时坐标转向，同点保方向、异场景无现场副作用；不移动、不停步、不定帧、不接管。对白不隐式接管或朝向修正，需要时作者编排take→face→setFrame→dialog→release，恢复工作朝向也显式写。
- 玩家主动与正处于方向帧的角色交互时，正式队员先按队长当前朝向站定，脚点沿用原队形。之后的前景脚本仍可给指定队员安排姿态。实际移动后按跟随轨迹更新朝向。 [第一章道别取证](../../tasks/cards/E2E-CH1-SIDE-STORIES-1.md)
- `setPartyFacing` 默认点名队长。`member` 选择当前队伍里的一个成员。跟随者的显式站姿挂在该角色实例上，不改变队长朝向、轨迹或其他成员。若接触剧情仍在显示上一格的走帧，被点名的跟随者立即使用指定姿势，队长保留落脚画面。实际走位、队伍队形重排、切场景或强停后回到当前队形的姿势。编辑器的单队长预览不代替跟随者实绘，也不让跟随者命令改变队长。
- `setParty` 变更成员时沿用同一队首的现有移动轨迹，新队员按该轨迹取得第一帧坐标和朝向。触踏演出开头换队首时，承接本次落脚的移动轨迹，包含等待原生世界拍后才执行的静态触发区。其它换队首从当前脚点和朝向建立队形。
  若起战前同一人物仍由场景精灵演出，先完成净场一拍，再相邻提交战斗队伍和起战。以实际冻结底图核对两种形象的交接。
- 前景 `sceneTimeline` 把一次性多角色动作放在同一步骤。各轨道有稳定 ID 和名字。实体轨编排指定实体的转向、定姿、步态、微步、显隐状态和演出接管的释放。队伍微步和队长朝向由同一条无实体目标的轨道编排。无实体目标的轨道也可编排淡变或一次镜头平移。各 cue 按同一游戏时钟的毫秒位置执行，动作可有限重复。同拍的角色命令依作者顺序提交。镜头平移沿世界节拍展开，每次位移与同拍的角色指令在实际绘制之前一并提交。淡变可贯穿角色演出。并行淡出使用独立的取消信号。遮幕达到全黑后，主机等待一次画面提交再交回控制。步骤收尾等待动作、镜头与淡变都结束。取消时收回未完成的呈现并取消未执行 cue。该结构只用于前景步骤正文。
- applyActorCondition/clearActorCondition引用稳定ActorId，目标必须已在party/reserve且唯一；setParty只改阵容。施毒走显式必中合同，定时状态排除puppet且回合1..999，坏状态不刷新、好状态取更长且不施给倒下角色；脚本不复制condition owner或让世界自行衰减。
- `setActorAppearance` 加载新资源后更新活动队伍或队外保留的角色实例。角色离队时可先设定持久形象，随后携带该形象入队。
- 前景步骤的有限 `repeat` 可选 `intervalMs`。第一轮立即开始；后续轮次以第一轮的游戏时钟为锚，按指定间隔启动。上一轮须执行完，过期的轮次至少等下一绘制拍，不在同一拍追赶。末轮完成即退出；站定、转身等额外停顿显式写在循环之后。该选项不用于可保存续跑的自动行为或独立脚本根。
- 一次性前景步骤可给正时长的 `wait` 设置 `alignWorldCadence: true`，从该等待开始对齐当前场景的世界移动拍。游戏时钟与已开始的自动等待保留原先的截止时刻。普通等待、自动步骤、入场准备和独立脚本根沿用原行为。
- 玩家触碰可见角色后，脚本若直接转身，落脚实画后须完整等待 100 毫秒。若有方向的触碰角色在场景可见时以普通 `wait(100)` 开场，这一拍从落脚算起。落脚首画保留本次移动时队长与跟随者的步相。在下一世界拍提交后、绘制前解除保留并继续脚本。中途被取消或场景已经替换时不能续跑。转身之后另写的等待从转身提交起算。
- 同一段前景演出中，同一实体的连续微步及穿插的音效共用预定时刻。队长的连续微步和显式姿势也按各自序列的预定时刻播放。一次刷新晚到的时间由下一次等待回收，每一拍至少保留一半时长。同一实体的层级调整、空对白清除不会中断节拍。仅转向、未指定姿势或改为其他队员会结束队长的节拍。改换角色、离开这段动作、单独等待或画面被遮住后重新计时。对白确认后仍有保留槽，或仍持有上一张对白画面时，姿势等待保持完整时长。普通等待和自动行为不借用前景微步的时长。
- 自动行为用 `stepEntity` 移动自身，且在同一帧紧接 `wait(100)` 时，这一拍从实际落脚的世界拍起算。移动归属和步相仍匹配时，计时器只等待本拍余下的时间。受阻、动作被替换、跨帧或中间另有命令时沿用原等待。存档仍记录命令原时长，读档优先恢复已存的剩余时间。世界移动的累计时长与一拍相差不足 `1e-9` 毫秒时按整拍提交。同帧到期的自动等待只能从下一世界拍再走一步。冻结时不累计，单帧最多提交一拍。
- 运行中的自动行为通过 `selectEntityBehavior` 显式让同场另一实体开始新行为时，选择立即提交。排在调用者之前的目标从下一世界拍开始执行，排在后面的目标可在本拍执行。调度仍遵循生命周期、权限和保存门的挂起与唤醒。
- 指令只有明确等待/真实异步动作消耗游戏时间；节拍由正文repeat/loop/wait表达，不给每条auto加100ms、循环强塞世界拍或步后40ms。零时间循环用工作量保护，不限制正常巡逻累计寿命；公平yield/已兑现Promise/wait0不算真实进展，技术计数不暴露成作者状态。

多帧 `cameraPan` 的步数以探索帧为单位。首个合格运行帧推进第一步，后续每到 100 毫秒推进一步，帧间延迟时依次经过中间位置。需要和同一拍的人物走位一起实绘时，在 `cameraPan` 设 `startImmediately: true`，让第一步与已提交的动作同帧更新。此模式至少一步。前景游标等最后位置提交到场景绘制后继续正文。换镜、淡入等段落需要清除旧对白时，作者在相应时点显式使用 `clearDialog`。实际镜头终点、时长和转场对白层分别核对。 [镜头推进](../../../packages/reforge/src/world-camera.ts) · [原盘相对镜头](../../../reference/sdlpal/script.c#L2358-L2377) · [009 任务卡](../../tasks/cards/E2E-009-1-fairy-island-pool.md)

剧情 `moveParty` 记录每次离开原位置时的队长朝向。最后一拍先落实跟随者坐标，再切到站姿。玩家落步后触发脚本时也先落实这一步的跟随者坐标，首张接触画面延续该队形。 [扬州逐页实绘](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-15-分屏返工与明雷暂停复验)

普通明雷在世界拍开始时统一以小于 1.5 格判定接敌。拍后检查仍以贴脸为准，并让玩家最终落点触发优先。引擎自动追逐每个合格世界拍按 `min(speed / 8, 1)` 格推进，感知距离严格小于作者设置的追逐范围。脚本追逐按自己的命令节拍和接触认领执行。采用 `static` 布局的无方向多帧精灵在引擎追逐实际落步时推进步态，站定归回静止绘制。实际对照见 [007 任务卡](../../tasks/cards/E2E-007-1-island-entrance-to-maze.md)。

循环脚本的 `chasePlayer` 可选择 `worldStep: true`。每次命令等待一个合格的世界拍，默认速度为 4，每次以半格提出朝向队伍的追逐，由现有地形和实体碰撞裁定。指定速度按 `min(speed / 8, 1)` 换算，0 采用默认速度。受阻时不会另试横向滑步。移动完成后循环直接提交下一拍的请求，接敌沿用实际生效的接触范围和现有触发权。余杭客栈伏击后两名随从的持续追逐使用该节拍。 [原盘 0x4C](../../../reference/sdlpal/script.c#L1733-L1750)

队伍相对位移 `nudgeParty` 默认将当前朝向写入跟随轨迹，后退时队伍可保持朝向。指定 `facing` 的转弯步会从新朝向起步，保留刚离开位置的旧朝向供跟随者使用。编辑器预览使用同一指令的朝向。第三操作数的队伍层用于排序和遮挡，由当前存档保存，普通切场时清零。

玩家直接走进静态触发区时，落脚拍呈现当步姿势，下一世界拍扫描触发区，再下一拍开始执行正文。落脚与首条指令之间由场景调度计拍。正文里的 `wait` 只表达演出自身需要的等待。 [第一章触地节拍的双端核验](../../tasks/cards/E2E-CH1-1-chapter-one-closeout.md#当前候选的双端复验)

玩家触碰或脚本走位到达落点后，同一帧内开始的 `nudgeParty` 要等该落点完成世界绘制。无方向帧的触发器保留触地步相。触碰时直接执行 `setParty` 也先实绘原队伍，静态触发区已画出落脚时直接按原生节拍执行。前景脚本的第一步实际改变队伍位置时，等这一步也画出来再推进后续指令。楼梯等分步演出的首个等待从第一步实绘后开始。 [020 任务卡](../../tasks/cards/E2E-020-1-palace-farewell.md)

玩家行走时，松键后的站姿由下一次可操控世界步提交。前景会改写当前脚步姿势时先绘制已落地的一步。带来源淡出的转场从开始准备目的地资源时冻结来源场景的自动移动和等待；读图失败、取消与换场均释放对应冻结。前景从战斗回到未遮幕世界后紧接的正时长等待，从第一张恢复后的世界实画开始计时。

前景把队伍走进同场另一处触发区后先还权一个世界步。站在触发范围内会在下一拍按现场状态触发，走出范围即可离开。脚本显式调用其他实体时使用 `runEntityTrigger`。两条执行都留下各自的进入和退出回执。 [第一章楼梯交接的双端核验](../../tasks/cards/E2E-CH1-1-chapter-one-closeout.md#当前候选的双端复验)

接触事件按双方行列差绝对值的较大者判距。整数触发范围覆盖最外一格的内部，距离严格小于范围加半格才触发。例如范围 1 时，1.25 格在内，1.5 格在外。作者明确填写的小数范围按原值判定，包含端点。队伍停步且仍可控制时，自动行走的角色从范围外进入范围内也能触发。持续留在范围内不会因每拍刷新重复触发。主动交互仍按面向搜索，追敌接战另走战斗判据。见[林家堡核验任务](../../tasks/cards/E2E-CH2-1-suzhou-closeout.md)和[边界测试](../../../packages/reforge/src/main.mobile-touch.test.ts)。

玩家踩入触发范围时，记录和当前触发者同格或触发范围已覆盖玩家落点的隐藏触碰角色。原角色在演出中隐藏、新角色显现且两者各自仍在原地时，原地接替只认同格角色。若前景确实带队走到另一落点，则新角色的触发范围即使原已覆盖起点，也可在落点接续。释放时和下一次触发前都按当前访场、位置及可用性重新选择。仅恢复同一目标，取消、换场或离开范围时作废。自动接续的脚本不能再以这条规则连锁唤起替身。[原地接替](../../tasks/cards/E2E-025-1-suzhou-encounter.md) · [重叠范围内的营救](../../tasks/cards/E2E-026-1-suzhou-rescue.md)

普通触踏立即认领前景。触踏需要隐藏当前可见世界中的角色时，先提交实际未遮幕的来源落地帧，再写入隐藏状态。前景完成慢速走位并在同一世界拍显式归还移动权时，仍有效的同场景慢速自动动作承接步相，并在下一拍休止。 [第一章 017 的双端原件](../../tasks/cards/E2E-CH1-1-chapter-one-closeout.md#017-离开山神庙前的最后一帧)

脚本切场时，目标进场步骤可以先布置角色。若队伍落点触及剧情对象，运行时会等淡入完成并绘出目标场景，再按当时的位置派发触碰。回到余杭客栈时，先能看见李大娘原来的站姿，再看到她朝向门口并开口。带方向的明雷接触队伍时也先呈现转身站定的画面，再以该帧进入战斗。若接敌由玩家本次位移触发，先绘制真实落脚画面，再提交战斗持有的世界画面。 [017 任务卡](../../tasks/cards/E2E-017-1-temple-return.md) · [第一章双端复验](../../tasks/cards/E2E-CH1-1-chapter-one-closeout.md#当前候选的双端复验)

山神庙外的两名白苗使者由问路正文安排先后起步、回头和停步。最后一句清屏后，前景等待 100 毫秒，先推进同行使者一步，再连续三个真实世界拍交替推进。同行使者在第三拍迈完第二步后归还移动权，问路使者在第四拍归还。随后两人各自沿用慢速步态，每隔一个世界拍走一步。 [使者的问路与离场](../../../projects/pal/content/scenes/s007.json)

脚本 `shakeScreen` 按当前输出的世界拍、帧动画帧或 `ditherScreen` 渐变步推进。整幅合成画面沿纵向交替位移，零帧立即清除。重绘同一渐变步时保留相同位移，渐变合成之后施加位移和黑边。原盘先清框重绘再渐变的段落，在 `clearDialog` 后保留对应的重绘等待，令渐变从已经清框的画面起步。需要从黑幕揭示帧动画时，作者在对应播放指令的 `initialFadeInMs` 指定首帧淡入。 [原盘退移与倒塌演出](../../phase1/game-mechanics.md#2026-11-19-七星盘龙柱返场与倒塌演出) · [血池清框和渐变震屏](../../phase1/game-mechanics.md#2026-11-20-将军冢与血池的起战和返场)

大世界的 `narration` 场景叙述显式填写 `autoAdvance` 时，从首次绘制起计时，超时或任意按键均结束这条提示。结束键由当前提示消费。普通对白仅在最后一页完整显示时进入 `autoAdvance` 尾停顿，前面的页保持显示并等待确认翻页。放置受阻和「无任何效果」走同一场景叙述退场入口，时长为 1400 毫秒。 [原盘提示等待](../../../reference/sdlpal/text.c#L1663-L1710)

脚本淡出接在实绘对白之后时，由最后一张完整画面承接淡出。刚确认的居中旁白持续留到下一次正常绘制或显式清除。如果前景脚本先进入淡出，姓名、头像、正文和背景一起变暗。 [013 双端取证](../../tasks/cards/E2E-013-1-inn-recovery.md)
脚本进战需要清场时，在 `startBattle` 前显式使用 `clearDialog`。同拍的转场允许最后实绘世界帧上的旧对白随地图被六带替换。首张完整战场画面必须清空世界对白槽。 [场景绘制与战斗入口](../../../packages/reforge/src/main.ts) · [进战换场原盘依据](../../phase1/game-mechanics.md#进战换场期间的旧对白像素)
脚本战斗结算和场景声效恢复期间保留最后绘出的战斗画面。战后指令紧接淡出时沿用这张画面，先实绘全黑的战场，再绘制已经提交敌人状态的地图。脚本仍负责选择淡入和后续命令。紧接切场时，目标场景准备期间保持战斗末帧。提交目标入口的站位和实体状态后再揭示目标场景。

敌方败阵脚本显示掉落提示时，保留本场结算结束后尚未调色的战场底图。每次将提示绘制到底图上，再对整幅画面应用一次战场氛围。返场淡出从最后实际显示的合成画面开始，直接调整亮度，避免重复调色。

战斗因脚本终止、败阵或逃跑结束时，场景续段收到战斗的实际 HP 和 MP，倒下成员保留 0 HP。场景指令决定是否复活及恢复量。天鬼皇战斗脚本在第十回合结束战斗，原场景续段将倒下的队员复活至半血。开战前的末页先随场景画面进入换场，交给本场的入战演出等待确认，随后才执行敌方的第一段对白。 [原盘结算和续段](../../phase1/game-mechanics.md#2026-11-20-锁妖塔天鬼皇开坛与停战)

前景脚本淡出结束时，完整幕布实际呈现后才继续下一条命令。淡出带有场景对白或战斗交接画面时，保留该画面直到幕布呈现。开坛后的站位与角色帧在幕布遮住期间提交，随后从新画面淡入。
实际走入触发格并立即起战时，先实绘落点和跟随队形，再交给战斗开场。无方向的静态触碰精灵保留队伍当时的步态，有方向的触碰仍按前景接管收步。
没有头像的对白默认按无头像排版。实际需要保留头像排版时，作者可明确设 `portraitLayout: true`，说话人与头像仍各自按身份声明决定。
客栈失忆旁白使用上方无名、无头像的对白槽和原版文字起点。

客栈夜间的下楼触发在楼梯末步后按剧情状态调用斥责，斥责收尾接回上楼走位。密道先推盖板并转交给下一步触碰，再在黑幕后切到下方落点和爬行姿势。门口三名苗人的一次性离场由前景编排，三人分批走动，接对白时定住位姿，清屏后继续离开。 [014 任务卡](../../tasks/cards/E2E-014-1-night-exit-to-hillside.md)

同一画面内的黑屏可由 `holdScreen` 持有。配对的 `revealScreen` 可指定 `ditherMs`，从实际送显的屏幕逐像素揭出已定位的场景。等候和对白可以在黑屏期间完成。幕布完全遮住场景时，世界氛围合成先于旁白，旁白保留其字色。编辑器预览保留等候时长，实际逐像素画面由 Reforge 实跑验证。

过场淡出可以由帧动画的 `holdLastFrame` 保留影片末帧。黑幕后用 `clearFrameAnimation` 交回当下场景，切场提交也会收掉影片层。新场景在首个可见帧前要定位队伍或清除旧震屏时，将这些动作放在目标 `entry.prepare`，由 `entry.reveal` 接续。片段间需要才恢复的后台职责由当前演出显式接通。固定剧情走位的起步、步数、停点和后续对白由前景正文持有。 [场景入场编排](../guides/scene-entry-authoring.md)

帧动画按各帧的目标时刻推进，在解码和定时器出现短延迟后用后续等待回收累计漂移。晚到帧至少保留半个标称帧时长，大幅卡顿时顺延，不跳过帧。首帧淡入结束后开始计时。山神庙授艺继续由 `s011/e195` 的前景步骤编排，触发后明确让酒剑仙朝向队长。天明后逍遥换回常态并依次回望，等待按本段原盘帧时长换算。 [016 任务卡](../../tasks/cards/E2E-016-1-jiu-jianxian-teaching.md)

帧动画接结局影片时，可继续用 `holdLastFrame` 保持末帧，覆盖对白换页和结局视频异步加载。 `quitToTitle` 在播放完指定结局视频后收掉帧动画层并导航至标题。

场景准备一并读取该场景命令中明确引用的大世界精灵。换装和重编队在资源已准备时直接在脚本边界提交，原有的世界与角色归属核对照常执行。南诏王宫树妖胜利后的第一张场景画面须已绘出逍遥的抱人姿态与目标位置。

驱魔香、十里香用现有 `hostileAwareness` 倒计时调节引擎追逐。倍率为零时，原本可追逐的明雷在原脚点每拍推进步态，每两拍沿下、左、上、右转向。场景内已有的姿态覆盖、已编排动作及移动步态优先绘制。世界计时结束后恢复场景默认感知距离。 [原盘行为](../../phase1/game-mechanics.md) · [引擎计时](../../../packages/reforge/src/main.ts) · [精灵绘制](../../../packages/reforge/src/world-scene-presentation.ts)

传送出口指令 `teleportOut` 运行当前有效的 `onTeleport`。配置 `gatherParty: true` 时，出口的目的场景从首个揭示帧起按聚拢队形摆放，成功收尾时以队首重置跟随轨迹。`arrivalSound` 在目的场景提交时播放一次，位于淡入之前。失败执行 `onFail`。引路蜂和土灵珠都用这两个选项。引路蜂成功扣库存，土灵珠用于传送时保留库存，两者失败都显示旁白。 [原盘行为](../../phase1/game-mechanics.md) · [当前宿主](../../../packages/reforge/src/main.ts)

普通明雷的胜利回场在「项目设置 → 项目概览 → 明雷战斗」统一设置，保存为 `manifest.hostileVictoryTransition`。实体的「行为 → 胜利回场转场」默认沿用项目设置；只有需要例外才保存 `hostile.victoryTransition`，选择「沿用默认」即清除覆盖。未设置项目默认时直接返回地图。PAL 项目默认淡出战场、淡入地图，现有 828 个普通明雷全部继承。这个默认只用于引擎接敌；剧情或触碰脚本发起的战斗仍由自己的指令编排。

选择淡出淡入后，先完成胜利奖励、逐槽脚本和半恢复，再应用敌人胜利后的世界状态。保留最后实际绘制的战场帧淡到全黑，随后淡入更新后的地图。地图恢复前由当前遭遇持有控制权。

胜利结算连续显示相同文字的两个战利品卷轴时，第二条在清掉第一条且实绘战场后显示。第二条的自动关闭时钟从首次实绘开始，两个敌槽各自发奖。

玩家用快捷键或杂项菜单选择逃跑时，全队可行动成员本轮采用逃跑指令，先前选中的道具也立即释放预占。尝试顺序跟随战斗行动队列，成功后回原地图。普通明雷按实体的 `hostile.onPlayerFlee` 执行留在场上或短时暂停。PAL 十里坡的蜜蜂保持可见并暂停接敌 15 世界拍。剧情战自行处理 `startBattle.onFlee`。

普通明雷的敌方剧情退场经 `enemyFled` 返回原地图，沿用遭遇的 `hostile.onVictory` 地图实体策略。当前遭遇的地图显隐先于第一张返场画面提交。本场没有胜利发奖，也不接胜利转场。 [019 任务卡](../../tasks/cards/E2E-019-1-island-return.md)

普通明雷从接敌到恢复地图期间，当前场景的自动脚本保留执行位置和剩余等待。战斗自身的动作、声音和战后敌槽脚本仍正常推进。十里坡与山神庙共用的环境声，把原盘地图节拍写在共享脚本里，不依赖运行器额外插帧。

余杭客栈三名苗人的触碰入口共用同一份前景脚本。起战指令只在队内有赵灵儿时执行客栈开场白。同一敌种和敌队从普通明雷入口接战时沿用自身常规行动。战斗对白和开场编排期间，敌人沿用已提交的姿态帧，最后一次清屏后保持到编排交回指令选择。正常行动与菜单阶段沿用战斗动画。胜利后李大娘的两段走位和穿云掌由前景脚本推进。客房入场先在黑幕内提交落点、朝向和曲号 024，再亮屏。 [022 任务卡](../../tasks/cards/E2E-022-1-inn-ambush.md)

追击中的明雷即使停在原地，每个有效的追击世界拍也推进一次动作帧。有方向的素材在当前方向组内走帧，连续帧素材按全组循环。切换地图和读档时保留已走过的相位。接敌时若刚落脚，先提交落点画面。有方向组的敌人转向队伍并站定，队伍收步，将转身画面交给战斗入场。无方向组的连续帧敌人保留接敌姿势，队伍也保留这一步的步态。 [原盘走步与精灵帧](../../phase1/game-mechanics.md#2026-12-02-十里坡切图时的追击与触碰)

有停走周期的明雷在 `hostile.chase.cadence` 中设置前进拍数 `moveTicks` 和休息拍数 `restTicks`。两者及其和都须为正安全整数。省略时保持连续追逐。每个有效的追击世界拍推进一次既有步态计数，超出感知范围或受地形阻挡时也计拍。前进段按感知和地形尝试追逐，休息段不追、不滑步，显示当前朝向的站姿。重入地图、读档沿用同一计数，不另存一份计时。原盘 L41105 的 70 个实例走四拍停四拍，L41114 的 6 个实例走两拍停四拍。数据核对和实际接敌的范围见[玉佛寺山门回执](../../tasks/evidence/E2E-041-1-jade-gate-20261226.md)。

`ride` 在每次已提交的载具位移中，以实际行进方向更新队伍方向和轨迹。挂载队伍默认面向行进方向站立。`mountParty` 选择「保留登船时的队形」时，随从继续使用挂载前相对队首的平面站位。当前交互演出用 `setPartyFacing` 明确指定队长姿势时，骑乘画面使用该姿势。队伍自行走位、切图或该演出结束后释放。载具保留自己的朝向和动作姿态。原地停留延续队伍当前姿态。

### 作者编辑与持久现场

CanonicalScriptBodyEditor统一AuthorCommand[]，外层FlowEditor维护步骤/默认去向，各owner只保留identity/选择/元数据壳；修改进同一ScriptEditSession，共用schema/reference/cursor与undo/redo/save。场景入口仍是有真实地图的工作台与可调抽屉；共享库/物品需要空间语境时回真实场景调用点，不复制owner-less地图播放器。scratch预览不写canonical，跨场景只读定义不等视觉切场，动态轨迹未知不得画假连接。

WorldScriptState按场景保存entityState/entityPos/entityLayer及Page/Behavior/Hook选择和业务cursor。SAVE12另保存自动flow的内部帧/分类等待/动作/追逐现场；位置唯一在entityPos，与sceneRuntime同步捕获，返回现场后仍跑当前onEnter，读档不重跑。它不变成作者状态方案或交互/战斗调用栈。

具名绑定模块根据传入的定义和按地址保存的世界绑定解析选择、应用变化并写入游标。改变有效绑定时只让对应通道的旧租约失效。保存协调器等待活动租约到达安全点，并在提交游标前检查租约代际。当前信号登记了同场景子调用时，完整运行时在写入前还会复核场景会话。条件求值通过当前世界和宿主查询取得结果，无需取得保存租约。 [绑定实现](../../../packages/reforge/src/script-flow-bindings.ts) · [租约和保存屏障](../../../packages/reforge/src/script-world.ts) · [条件求值](../../../packages/reforge/src/script-conditions.ts)

playEntityAction的wait与loop分轴；wait:false安装动作和该叶cursor推进对保存barrier是一笔提交，被等待动作的中途/已兑现待确认收据不得恢复时重发cue。后台动作可跨行为完成但稳定owner仍负责取消，不保存Promise/AbortSignal或运行epoch。活动身份只在同runtime、exact signal和真实live lease间共享；owner epoch失效与lease关闭不同。内联子调用未自然结束仍被barrier计数，同owner不重入；独立根等gate后复验场景/session。详见[存档合同](save-system.md)。

## 边界与风险

本次恢复规范表达，不替所有runner、保存门、UI与实际数据进行全路径代码审计。rootScope/loop祖先/initial entry和runEntityTrigger关键守卫按实际源码切片核；暂停时序、动作保存及UI表现保留原已定合同，实施是否全满足仍待各自新证据。

作者正文直接维护；供应核仅负责已批准资源/地图窄分区，不恢复旧完整脚本转换、脚本分片/transition/sidecar或旧开发档fallback。新玩法、状态模型、时序或可见交互取舍须另卡，不从本文current获得build许可。

## 验收

静态oracle：阶段/命令根/entry守卫与公开runtime调用域匹配、原quote逆回、源/after和链接有效。运行oracle：合法同场景interactive子链及坏根/坏祖先/session过期拒绝，保存/恢复不重发副作用，真实预览不污染作者内容；本轮未运行这些例子，不写全绿。正文独立验收由未参与者据证完成，父卡和全量门保持未完成。

## 历史范围

R33登记2026-10-07，原稿含更早作者模型与后续SAVE12/实体交互补充；固定0d5311075b4f5e67362d1953a138d678c0a4aa42。旧源日期和真实用户裁决保持，不把整篇降成过时设计。

## 原始结论

原文以稳定身份、方案→步骤→指令、显式根权限和运行态分层作为current合同；R33标题/行数型语义接受已撤回。本文不继承该旧review或其SAVE11摘要残句，也不恢复旧机器编辑器。

## 当时证据

原take/release确认、源链接和历史“已验收”完整保留在quote；只说明当时裁决或执行声明，不伪造本轮runtime/E2E。

## 当前有效性

适用当前产品合同：contentVersion 23 / SAVE12 / minimumSaveVersion 12。

规范current，原文history overlay用于回读；设计合同、实现合规、独立语义接受和运行信用分别成立，不用静态通过相互替代。

## 继任文档

[内容格式](content-schema.md)约束载体，[工程生命周期](project-lifecycle.md)约束编辑持久化，[场景入场](../guides/scene-entry-authoring.md)给作者操作；[原设计快照](../archive/designs/script-system-design.md)只供查历史。

## 原文保全

固定原源revision `0d5311075b4f5e67362d1953a138d678c0a4aa42`及source SHA见唯一review记录。marker至EOF对本批基点逐字节保持；逆回只剥每行 `> ` / 空行裸 `>`，精确排除end marker前恰一个未引用分隔LF后等固定原源，不trim或全局替换。原稿中的current说明原合同，旧执行仍只按其日期读取。
<!-- original-source-quote:start -->
> # 作者脚本与运行时合同
>
> 类型：现行规范（current）。当前产品为 contentVersion 22 / SAVE12；格式与实现以源码常量和校验器为准。
> 本页维护已确认合同，已知实现缺陷继续由 [代码审计](../../ops/audits/pre-e2e/summary.md) 跟踪。
> 原设计、旧版本与当时审查完整保留在 [历史快照](../archive/designs/script-system-design.md)，不作为当前执行入口。
>
> ## canonical script 契约（contentVersion 22）
>
> ### 作者身份与存储
>
> - 实体只用复合地址 `EntityAddress { scene, entity }`。命令、条件、`self` 和存档映射均不得保存
>   脱离场景的裸实体 id。
> - 场景实例可填写非空`label`作为作者“实体名称”，与稳定ID、预制人物名和共享精灵名分离。
>   编辑器优先显示实例名称，其次人物预制名称，未命名则显示ID；名称相同不合并实体，目标选择继续保存稳定ID。
>   名称可编辑、清除、撤销/重做并保存重开，脚本参数与移动轨迹即时采用当前实例名称，不修改对白说话人或运行身份。
> - `AuthorSceneDef.entities[].pages[]` 以稳定 `PageId` 命名；Page 只选择行为、触发方式和外观，
>   不内嵌匿名脚本。
> - `behaviors.trigger/auto` 是按稳定 `BehaviorId` 登记的具名本地行为；Page 的
>   `trigger`/`auto` 只保存选择。运行时也可通过 `selectEntityPage`、
>   `selectEntityBehavior`、`setEntityTriggerActivation` 改变选择。
> - 场景 `hooks.onEnter/onTeleport` 是按稳定 `HookId` 登记的 variant registry，并各自拥有
>   `initial` 选择。运行时切换统一使用 `selectSceneHooks`。
> - 真正跨处复用的脚本只存在于 `content/shared-scripts.json`，形状为
>   `AuthorScriptLibrary`。`callScript` 只保存稳定 `script` id 和可选
>   `EntityAddress self`，不保存 chunk 提示。
> - 共享脚本库只编辑项目级正文、作者元数据与 `self` 调用契约，不伪造默认场景或调用实体。需要地图、实体和
>   播放语境的验证从真实场景调用点进入场景工作台；共享库本身不提供 owner-less 地图预览。
> - 只服务一件物品的复杂用途使用 `itemPrivateScript`，正文内联归该物品拥有；它不进入共享脚本库。
>   与特定NPC相关的剧情正文可留在NPC具名方案；物品私有脚本只检查使用条件、选择该方案并显式调用，
>   如桂花酒→醉道士赠酒，不复制正文到物品或依赖玩家再移动触发。
>
> ### 控制流
>
> 作者只使用「方案 → 步骤 → 指令」：方案区分剧情时期，步骤区分首次、再次激活和复读。
> 一次执行中的走路、转弯、说话、选择和等待留在同一步正文中；不再有机器状态、连续流程或整理旧机器的入口。
> 跨方案仍使用显式的selectEntityBehavior；点击方案卡仅选择编辑或预览对象，不改变游戏运行态。
>
> ```ts
> type AuthorScriptFlow = {
>   kind: 'stages'
>   initial: StageId
>   stages: Array<{
>     id: StageId
>     label?: string
>     entry?: BaseSceneEntryPresentation
>     body: AuthorCommand[]
>     next?: StageId | { kind: 'complete' }
>   }>
> }
>
> type StepExit =
>   | { kind: 'stay' }
>   | { kind: 'stage'; stage: StageId }
>   | { kind: 'complete' }
>
> type StructuredCommand =
>   | { kind: 'finishStep'; next: StepExit }
>   | { kind: 'returnScript' }
>   | { kind: 'confirm'; onYes: AuthorCommand[]; onNo: AuthorCommand[] }
>   | { kind: 'repeat'; count: number; body: AuthorCommand[]; id?: string; label?: string }
>   | { kind: 'loop'; mode: 'while' | 'until'; cond: AuthorCondition; body: AuthorCommand[]; id?: string; label?: string }
>   | { kind: 'loop'; mode: 'forever'; body: AuthorCommand[]; id?: string; label?: string }
>   | { kind: 'breakLoop' }
>   | { kind: 'continueLoop'; loop?: string }
> ```
>
> 步骤next只描述正文正常结束后的默认去向：省略表示下次仍在当前步骤，稳定ID表示下次进入指定步骤，
> complete表示完成方案。正文可用finishStep提前结束本次执行并显式覆盖下次去向；它不是立即跳去执行下一步骤。
> finishStep仅允许行为或场景hook的步骤正文及结构化子树，不允许共享、物品私有、敌AI、技能或入场prepare。
> 没有self不等于没有步骤，判断权限使用明确的命令根作用域和本flow步骤集合。
>
> returnScript仅返回当前共享或私有命令根，不修改调用方步骤。跨调用根不可break/continue。
> confirm两臂各自编辑，臂正常结束后仍继续下方指令；需要结束整个步骤必须显式finishStep。
> 不保存命令结果识别名，也不把结果经commandOutcome映射到状态。
>
> repeat精确执行正安全整数次；while前测、until后测、forever明确长期循环。
> 条件判断一次后记录选中的分支，恢复不重掷chance。breakLoop退出最近循环；
> continueLoop默认开始最近循环的下一轮，可按稳定loop id选择同根词法祖先，不能跳同级或任意节点。
> 只有需要从内层引用外层的循环才需命名，同根重复id、非祖先目标和跨根引用拒绝。
> 复制有名循环须重映射其内部引用，移动到目标不再是祖先的位置不可静默保存。
>
> 步骤区域仍统一为「步骤列表」，数量和帮助紧邻标题；单步与多步都显示完整卡片。
> 步骤label是作者用途说明，稳定id才是游标身份。目标选择显示可读名称，compiler不把label写入执行树。
> 正文、步骤选择、引用定位和移动轨迹沿用同一套指令树；场景播放从实际选中的步骤开始。
> 当前content digest仍覆盖作者元数据，不对旧开发档放宽校验。
>
> 一次性方案保存completed游标，保留绑定身份但不继续获取执行权。取消、过期epoch、未通过settlement gate
> 或尚未返回的子调用不能制造完成。finishStep在当前lease上原子提交一次目标并清理续跑帧，旧执行器不能覆盖新绑定。
> 同有效方案选择保留游标；真正切换方案重新从其初始步骤执行，不继承旧巡逻等待计数或内部执行位置。
>
> 指令顺序执行，只有明确等待或真实异步动作消耗游戏时间；没有每条auto指令附加100ms、循环强制世界拍，
> 也没有成功执行一步后额外40ms。保留观感所需的节拍写在正文，重复帧和动作以repeat/loop表达，
> 不能把每一拍包装成一个步骤。固定姿态位移不自动改成会改变步态的走路指令。
>
> 零时间循环以运行器工作量保护停止，而不是用累计循环次数限制正常巡逻寿命。
> 预算跨自动实体的方案重启和signal更换、步骤返回与共享调用；CPU公平让步、既返Promise和wait0不算真实进展。
> 实际宿主时间或明确的真实交互进展才允许重置，相关技术计数不成为作者日常表单。
>
> compiler只在内存或可删缓存里产生执行树，带compilerVersion和content digest。
> SAVE12保存同一digest下的内部执行帧，不保存机器状态、生成块或可执行代码。
> 内部指令序号用于执行定位，不成为任何内容对象的身份。
>
> ### 显式执行实体交互方案
>
> ```ts
> { kind: 'runEntityTrigger', target: { scene: SceneId, entity: EntityId } }
> ```
>
> - 编辑器显示「执行实体交互方案」，等待目标当前选中trigger及其当前步骤执行完成再继续；
>   不切方案、不重置游标，不模拟自然交互键/触碰/距离。需要切换时先显式`selectEntityBehavior`，
>   物品的面对/距离条件仍由调用方编排。
> - 只允许interactive链；auto直接/经共享调用与入场prepare都拒绝。使用同一个signal、宿主与活动链，
>   子self为目标，返回后父self不变；子finishStep结束子步骤，取消向上传播。busy/递归显式失败，不静默截断。
> - 无绑定、禁用或completed目标为no-op；缺目标、异当前场景、永久移除明确失败。已有实体可隐藏，
>   显式调用不等于玩家自然交互；目标在正文中隐藏仍可完成后续对白。
> - 当前调用限定同场景session。子链直接/间接`loadScene`、`loadLastSave`、`quitToTitle`、`gameOver`、
>   `teleportOut`、`startBattle`在副作用前拒绝，切场或战斗放在调用返回后编排；普通根脚本语义不变。
>   外部session替换取消旧子/父尾，命令最终派发与cursor提交均核session/signal，过期执行不能回写。
> - 不新增作者步骤/状态模型、parallel/join、存档执行栈或兼容版本；目标游标仍由现有coordinator持久化。
>
> ### 角色当前状态命令
>
> 剧情对已实例化角色的临时状态变化使用两条显式作者命令，不扩张 `setParty`，也不使用队伍下标：
>
> ```ts
> { kind: 'applyActorCondition', actor: ActorId, condition:
>   | { kind: 'poison', poisonId: PoisonDefId }
>   | { kind: 'status', status: CarryableStatusId, turns: number }
>   | { kind: 'poisonResistance', amount: number } }
>
> { kind: 'clearActorCondition', actor: ActorId, condition:
>   | { kind: 'poison', poisonId: PoisonDefId }
>   | { kind: 'status', status: CarryableStatusId }
>   | { kind: 'poisonResistance' } }
> ```
>
> - `actor` 是稳定 ActorId；目标必须已存在于 party 或 reserve，缺失或重复实例 fail-loud。典型顺序是先
>   `setParty`，再施加状态。
> - 作者显式施毒必中，不投毒抗概率骰；它复用 content 的自毒相克/致死规则。毒和状态名称由工程定义与共享
>   registry 显示，不暴露 `tickIndex` 或裸英文枚举。
> - 可携带状态不含死人专用 `puppet`，回合为 1..999；坏状态已有时不刷新，好状态只取更长回合且不施加给
>   倒下角色。
> - 世界中 condition 不自行衰减。入战、战后与读档清理复用运行时唯一 owner，脚本 runner 不复制规则。
>
> ### 编辑器分层与场景预览
>
> - `CanonicalScriptBodyEditor` 是所有 `AuthorCommand[]` 的唯一作者态正文组件；
>   `CanonicalScriptFlowEditor` 在它外层统一编辑步骤与默认下次去向。共享脚本、物品私有脚本、
>   实体 Behavior 和场景 Hook 只保留各自的 identity、选择、引用和元数据外壳，不各写一套正文
>   编辑器。
> - 所有修改都派发到同一个 `ScriptEditSession`，因此共用 schema/reference/cursor 校验以及
>   undo/redo/save 闭环。canonical 作者界面不以整段 JSON textarea 作为日常编辑入口。
> - 场景脚本入口仍是完整场景工作台：上半区保留真实地图和播放、单步、重置、引擎试玩，下半区
>   是可调高度的通用脚本编辑抽屉，可在“场景 Hook / 实体行为”间切换。不能因为正文组件统一而
>   降级成脱离地图的纯表单。
> - 场景预览使用同一项目runtime运行当前canonical flow、共享调用和显式实体子链；scratch宿主只改预览状态，
>   不回写canonical内容。现有项目场景定义可只读解析跨场景绑定，不载其他地图/视觉切场。
>   动态目标当前方案的移动不能静态推定时，轨迹标明调用边界，后续起点未知，不画假连接。
>   共享脚本库和物品工作台按所有者上下文编辑正文，需要空间语境时应从具体场景
>   调用点打开或进入场景工作台预览，不能为每种所有者复制一套地图/播放器。
>
> ### 持久状态与调度
>
> - `takeEntity` 暂停目标实体自身的整个自动执行链，包括等待的剩余时间、结构判断和该链驱动的跨实体动作；
>   `releaseEntity` 从原进度继续，不重启脚本或整段等待。已开始的资源加载可以完成，但暂停期间不得提交其效果。
>   不冻结其它实体的自动链；其它自动链操作被接管目标时，仍遵守目标的移动/姿态权威。
>   已选定终结的内部cursor提交须原子收尾，不因接管重新选择分支。对白本身不隐式接管。
>   2026-10-07用户以003客栈门口醉道士首次讨酒对白确认此语义；不新增作者指令或剧情阶段。
>
> - `faceEntityToParty { target: { scene, entity } }`：显式令当前场景实体面向队长，按执行时双方的实时地面坐标
>   与精灵像素轴象限计算；同点保持原朝向，异场景目标无现场副作用。只转向，不移动、不停步、不定帧、不接管。
>   自动脚本遵守目标实体的既有姿态权威等待；对白不会隐式调用它。交互演出需要时由作者编排
>   `takeEntity → faceEntityToParty → setEntityFrame → dialog → releaseEntity`，静态NPC无须额外接管。
>   对话后恢复工作朝向也须显式编排；编辑器预览读取当前overlay位置，不改作者场景数据。
>
> - `WorldScriptState` 保存 flags/vars、按场景分区的 `entityState/entityPos/entityLayer`，
>   以及 Page/Behavior/Hook 选择、epoch 和仅含stage/completed的`FlowCursor`。
> - 作者cursor仍在flow业务边界提交；SAVE12另保存自动flow的引擎内部命令续跑位置、嵌套控制帧及单步提交相位，
>   不把它们变成作者步骤，也不保存临时交互/战斗调用栈。后台移动不等待整步结束才允许存档。
> - SAVE12的必需`sceneRuntime`保存NPC朝向、定帧、步态/显式动画相位、move节拍、分类wait剩余时长、
>   base/override动作时间轴与稳定owner及追逐认领；位置仍唯一存于`world.script.entityPos`并同步捕获。
>   自动wait只继续剩余时长；离场暂停，返回恢复现场后仍按当前绑定执行`onEnter`，读档不重跑入场正文。
>   这些都是引擎现场，不是作者状态方案或剧情阶段，详见[当前存档合同](save-system.md)。
> - `playEntityAction`的`wait`与`loop`分轴：`wait:false`安装动作与推进该叶cursor对保存barrier为一次提交；
>   被等待的非循环动作可保存中途进度或已兑现、待cursor确认的收据，恢复不重发历史cue或清姿势副作用。
>   后台动作可跨越行为完成，稳定owner仍负责后续取消；不保存Promise、AbortSignal或运行时activation/command epoch。
> - 自动行为的动作节拍在正文显式表达；调度只处理生命周期、权限和保存门的挂起/唤醒，不附加指令等待。
> - Page/Behavior/Hook 选择真正变化时递增 owner epoch；旧 invocation 持 lease 跑到下一
>   safe-point，过期 cursor 的 CAS 会被丢弃。
> - 保存活动身份只在同runtime、exact AbortSignal和真实live lease之间共享；owner epoch失效与lease关闭不是同一件事。
>   内联场景钩子/行为有独立owner互斥与cursor，作为父命令的子调用自然结束前仍被保存barrier计数；
>   它不会因保存gate在嵌套指令中途返回假成功，但abort/epoch检查仍有效。同owner busy不重入。
>   独立新根仍等待gate并在醒来时复核来源场景/session，独立在途根仍按原安全点暂停规则执行。
>
> ### 当前加载与发布边界
>
> - HTTP/runtime/editor loader 只接受 contentVersion 22；存档只接受 SAVE12 / content22，manifest最低存档版本为12。
> - 作者正文直接维护；已退役的原版完整脚本转换核不再参与发布。保留的窄资源/地图供应分区
>   经三方merge与完整闭包预检后提交manifest；不发布脚本分片、版本transition或migration sidecar。
> - 旧工程和旧开发期存档可由 Git 取回对应历史代码重建，但不进入当前产品路径。发现版本不匹配时
>   fail-loud，不猜字段、不读取旧 sidecar，也不保留“以后可能用到”的兼容 fallback。
>
> ## 场景入场呈现
>
> 场景 `onEnter` 流程仅在`initial`指定的初始步骤声明`entry: { prepare, reveal }`。
> 其他步骤、实体行为和普通共享脚本不能声明此字段。
> `prepare` 为作者指令列表，`reveal` 使用 `SceneReveal`；执行顺序为准备目标画面、呈现切换、正文。
>
> 该范围由 [作者流程校验](../../../packages/content/src/author-script-core.ts) 的
> `allowSceneEntry` 与初始节点检查共同约束；字段定义见同文件 `BaseSceneEntryPresentation`。
> 编辑方法见 [场景入场指南](../guides/scene-entry-authoring.md)。

<!-- original-source-quote:end -->
