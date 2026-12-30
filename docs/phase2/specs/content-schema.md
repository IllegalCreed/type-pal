# 内容工程当前格式

Status: current
Owner: Codex（规格维护）
Last reviewed: 2026-12-30
Template: design-spec-v1 / 1.0.0

## 问题与目标

本页定义当前内容工程入口、目录和等距地图的身份/存储边界，供loader、编辑器、运行时和供应链共同读取。旧R33把整份现行规范套成historical，不能据此废止原合同；本次恢复可用正文，原稿及旧执行只按原时点保留。实现是否完全满足合同仍须相应任务与真实测试，不能从本文current推导产品通过。

## 真值与约束

- 当前唯一内容格式为contentVersion 23；SAVE12及minimumSaveVersion 12是另一轴。直接来源为[CurrentManifest](../../../packages/content/src/character.ts)、[存档类型](../../../packages/reforge/src/save/types.ts)与[公开装配入口](../../../packages/reforge/src/project-loader.ts)。旧1..22内容、SAVE11等开发档不进入当前loader，不恢复upgrader/transition或脚本分片。
- manifest必须有非空entryPoints，每项完整保存稳定id、label、scene、可选introVideo和独立startWorld；defaultEntryId只选择真实入口，入口无继承/合成fallback。顶层entryScene/startWorld不是当前manifest字段；存档保存完整世界和玩家位置，不以入口id代替世界。
- 场景/共享/技能/敌AI正文按[READ-FIRST维护权](../READ-FIRST.md)作为canonical作者内容；资源/地图等仍归批准的窄供应分区。不能因文件位于projects/pal就恢复退役的完整脚本转换。
- 本轮静态核类型、目录guard和公开loader切片，未重跑PAL数据、上传/保存、渲染或迁移。固定原稿里的“已落地”与223/56等数量只属于原验收时点。

## 方案

2026-11-07，[四类取物流程](../../tasks/cards/N6B-ITEM-FLOWS-1.md)原子切换作者内容格式至 content23；SAVE12 与最低存档版本12保持独立。实施与同基线复验已完成，并获用户对新版参数表单及 008–010 分屏的视觉接受；旧 E2E 原件保留原版本，新检查点由当前内容的真实流程重建。

物品的 `throw` 能力显式保存目标类型和效果列表。启用时允许空效果列表，战斗菜单仍可选，成功投掷播放动作并消耗一份。关闭能力会移除 `throw`，投掷菜单随之隐藏该物品。编辑器保存与重开保留两种配置。 [投掷能力类型](../../../packages/content/src/item.ts)

当前可用物品的私有用物脚本音效由场景音效准备收集。脚本发放新物品时也在入账前准备其用物脚本音效。石钥匙核对面向和石门后扣库存，并调用门所属的具名开门方案。 [私有脚本和资源准备](../../../packages/reforge/src/main.ts)

战外用物的 `revive` 效果按设定比例恢复倒地目标的体力，同时清除其临时状态、常规毒和重毒。不可解除的毒及其续点继续保留。复活未发生且本次用物的其它效果均无变化时，保留库存。 [战外用物结算](../../../packages/content/src/item.ts)

战外用物降低体力或真气上限时，当前值超出新上限的部分会被裁掉。低于新上限的当前值沿用原值。 [战外用物结算](../../../packages/content/src/item.ts)

战外施毒先处理相克与双毒致死。尝试上毒时掷 1–100，结果严格大于装备和临时毒抗之和才可新增毒槽。新增时立即执行 `playerTicks` 首项，有后续项时从下一项续走。同种毒保留原槽与续点。 [战外用物结算](../../../packages/content/src/item.ts) · [原版上毒与入口执行](../../../reference/sdlpal/script.c#L1257-L1285)

战外用物的 `gate` 掷 1–100，严格小于 `chance` 时继续后续效果。门失败结束当前效果链。配置 `consumeOnFailure: true` 时按成功提交用物，依 `use.consuming` 扣库存，并在已有的居中结果框显示「无任何效果」。省略此配置的概率门失败时拒绝用物并保留库存。PAL 盐巴使用失败仍完成的配置。 [用物结算](../../../packages/content/src/item.ts) · [结果框入口](../../../packages/reforge/src/menu/item-use-result.ts)

### 寄生毒与产物旁白

`PoisonDef.enemyTicks` 的首项由新增敌方毒槽消费，后续项按回合末推进。PAL 的食妖虫附和碧血蚕附各以空首项开始，接八项扣血和单独的入账自解项。第九次回合末发放产物。 [毒定义类型](../../../packages/content/src/poison.ts) · [PAL 毒定义](../../../projects/pal/content/poisons.json)

有 `grantItem` 的同一拍可选填 `grantNarration`，引用工程 locale 的旁白文本。战斗会话依实际发放顺序在行动结束后逐张显示中央卷轴，约 1.4 秒自动清除，也可按键提前清除。背包入账和毒槽自解由战斗核完成。 [字段与校验](../../../packages/content/src/validate.ts) · [战斗核](../../../packages/reforge/src/battle/battle-core.ts) · [卷轴消费](../../../packages/reforge/src/battle/battle-session.ts)

### 世界与角色初值

ActorDef.battler拥有初始等级、HP/MP基线、属性、装备与技能；实例经验从0开始。StartWorld持队伍顺序、金钱、库存和世界资源，seedStats只稀疏覆盖当前hp/mp，seedConditions只用于该入口开局队员。buildWorld只在新建时消费；读档不重播种，learnedSkills键已存在（包括空数组）不得恢复出厂技能。

可选的角色成长表 `leveling.expTable` 以当前等级为下标，条目为有限数字，读取保留原始零值和短表。场景的默认落点、命名落点和实体位置都使用 `GridPos`，列、行、高度各为有限数字。 [角色与场景校验](../../../packages/content/src/validate.ts)

临时condition的运行时owner是CharacterInstance的poisons/extraStatuses/extraPoisonRes，不把它复制到入口或setParty。大世界不自行衰减；入战复制、战后清定时状态/临时毒抗并解到severe，incurable保留；恢复存档则清party和reserve全部condition。剧情施加/清除走稳定ActorId显式命令；规则细节回[脚本合同](script-system.md)。

SAVE12必需sceneRuntime，记录NPC朝向、姿态、运动/自动续跑现场；位置仍唯一在world.script.entityPos并同步捕获。它不进入作者场景/共享脚本、不新增作者状态方案，也不抬contentVersion。[存档合同](save-system.md)负责离场暂停、正常返回仍跑onEnter、读档不重跑的边界。

### 目录是真实发现与路径来源

| 目录 | 稳定身份与显示 | 路径/加载责任 |
|---|---|---|
| manifest.content.scenes目录内index.json（SceneIndex version1） | scenes条目为id/name/path；name不进入SceneDef正文，改名不改SceneId | 入口、脚本、URL、存档用id；查目录得到正文path，不能按id拼路径 |
| manifest.content.maps（MapIndex version1） | maps条目同样为id/name/path；SceneDef.mapId只存稳定id | 无场景引用地图也属于注册资产，参与编辑/保存/克隆/导出；列表不要求解析全部地图正文 |
| manifest.content.tilesets | 每条为id/name/category/asset，asset是catalog的tileset AssetId | ProjectMap.tilesetRefs→TilesetDef.id→asset→AssetRecord.path→AssetResolver/FileSource；不能让path或旧编号直通 |

[SceneIndex](../../../packages/content/src/scene-index.ts)与[MapIndex](../../../packages/content/src/map-index.ts)先规范化工程相对JSON路径，再拒重复和覆盖索引本身；绝对路径、反斜杠和父路径越界拒绝。`.//`等可归一化形式不能被误说成全部原样拒绝。目录缺正文、正文id不符、未知mapId或输出碰撞由相应loader/写入入口报错，不猜路径修复或静默覆盖。

### 战斗伤亡对白与死亡曲

角色 `battler.casualty` 的有序台词行支持显式 `portrait`、`sameCue`、`clearBefore` 和毫秒 `autoAdvance`。首行可指向肖像，紧随的 `sameCue: true` 把台词接入同一段，实际仍按长度分页。新段的 `clearBefore: true` 保留原盘 0x05 重绘的清屏边界，先收起上下两栏，再开始这段，不能与续行同用。`autoAdvance` 是文字全显后的停留毫秒，PAL 发布器由旧台词末尾的 `~数字` 生成该值。伤亡分支的回满或临时属性效果在对应对白关闭后消费。 [角色字段](../../../packages/content/src/actor.ts#L36) · [PAL 发布器](../../../packages/migrate/src/pal-casualty-scripts.ts)

工程资源 `assets.roles['audio.defeatMusic']` 是可选音乐角色，编辑器将它显示在「战斗音乐」。配置时必须解析为存在的 music 资源。PAL 正式工程绑定 `music.pal.001`，普通全灭渐红开始时播放一次。 [资产角色校验](../../../packages/content/src/asset.ts) · [全灭复验](../../testing/domains/cross-phase/battle-foundation/report.md)

### 场景战斗曲的生效阶段

场景的可选字段 `battleMusicStage` 指定 `entity`、`behavior` 和 `stage`。三者须指向本场景同一实体的触发行为与阶段，且 `battleMusic` 必须指定非空的音乐资源 ID，不能为 `null`。可加 `alsoOnTeleport`，其中 `hook` 和 `stage` 须指向本场景已定义的传送行为和阶段。可选的 `otherwise` 指定条件尚未满足时的音乐资源。

战斗准备时优先用本场明确指定的配乐或静音。没有指定时，若已提交的实体触发或场景传送游标命中相应阶段，使用场景曲。均未命中则用 `otherwise`，缺省时回到工程默认战斗曲。未配置生效阶段的场景仍直接采用其场景曲，缺省时沿用工程默认值。判断只读取已有脚本进度，符合 [D24](../decisions.md) 的存档边界。

[隐龙窟](../../../projects/pal/content/scenes/s041.json) 在蛇妖男剧情前用 037，剧情战指定 039，e671 的 default 行为到达 legacy-002 后场景战斗曲 040 才生效。[字段校验](../../../packages/content/src/validate.ts) · [选曲验证](../../../packages/reforge/src/battle/battle-launch-preparation.assets.test.ts)

[鬼阴山](../../../projects/pal/content/scenes/s070.json) 首次进洞用 040。走过 e1379 或使用土灵珠传送至 s068 后，重返 s070 用 037。两条路分别读取本地触发与传送进度，均不向其他场景写入选曲状态。

### 敌人定义数值

敌人 `stats` 中的战斗数值和五行抗性须为有限数字，双动字段须为布尔值。武术、防御和身法等已支持有符号数值。填写偷取或普攻附加物品时，相应数量和概率也须是有限数字，物品引用再由引用校验处理。项目加载与编辑器保存共用这一形状边界。 [敌人定义](../../../packages/content/src/enemy.ts) · [校验](../../../packages/content/src/battle-definition-validation.ts)

### 敌人召唤音效

工程资源 `assets.roles['audio.battleEnemySummonSound']` 是可选的战斗音效。配置时需引用音效库中已有的 sound 资源，战斗启动时预载。PAL 绑定 `sound.pal.212`，敌人成功召唤时在新敌第一次入场绘制的那一拍播放一次。召唤失败时保持静音。 [资源角色](../../../packages/content/src/asset.ts) · [战斗演出](../../../packages/reforge/src/battle/battle-session.ts)

### 法术动画时间与帧计数

技能基础动画、玩家和敌方覆写以及魔法投掷共用帧参数校验。`fireDelay`、`effectTimes`、`shake` 分别是循环起点、重复次数和末尾震屏帧数，填写时须为非负安全整数。`speed` 对应 `(speed + 5) × 10` 毫秒，转换后须为有限正数。PAL 使用的 `-1` 对应 40 毫秒。校验失败携带具体的技能或物品字段路径。 [动画字段](../../../packages/content/src/skill.ts) · [内容校验](../../../packages/content/src/validate.ts)

战斗准备完成解码后，单段 FIRE 特效最多 1,024 帧且总时长最多 30 秒。友方单播和进攻循环各按实际序列计算，循环与末尾持帧参与总量。普通开战与试打均在推进战斗前定位超限技能或物品。 [帧计划](../../../packages/reforge/src/battle/battle-off-magic.ts) · [准备期检查](../../../packages/reforge/src/battle/battle-fire-readiness.ts)

### 玩家群攻仙术吹飞

技能的 `animation.blow` 是可选的有符号 16 位整数，用于玩家的群体攻击，含召唤本体之后的群攻段。目标须为 `allEnemies`，特效须使用进攻落位。PAL 的风卷残云取 `-2`，风神取 `-3`。运行时按实际 FIRE 帧和重复次数抽每次位移，先抽位移，再执行成功效果和伤害抽样。位移作用于施法时存活的敌槽，保留至最后一张特效帧，进入受击前恢复原站位。该字段沿用现行内容与存档版本。 [动画字段](../../../packages/content/src/skill.ts) · [内容校验](../../../packages/content/src/validate.ts) · [实战复验](../../testing/domains/cross-phase/battle-foundation/report.md#2026-11-18-风卷残云与三种攻击仙术)

### 灵葫咒与处决类效果

有序技能效果 `collectTreasure` 从实际敌方目标读取可收灵葫值。成功时累加入账，后续目标效果沿用有效收下的敌槽。目标没有可收值时终止剩余效果。当前 PAL 灵葫咒把这一项置于体力和概率门之后、即死之前。玩家对敌处决类技能在门失败时沿用战斗中央失败卷轴。 [技能效果结算](../../../packages/reforge/src/battle/battle-core.ts#L1468-L1535)

### 玩家仙术耗材与成长

`cost.items` 的多行同物品成本先合计，玩家施法支付真气后原子扣除所需物品。背包不足时保留已付真气和当前库存，跳过成功效果，仍执行施法成长。战斗演出保留施法起手与吟唱。提供物品成本时可选填非空的 `cost.missingItemsText`，以中央字幕显示这条提示，确认后继续收招。未设置该字段的技能使用定时中央卷轴。三尸咒和万蛊蚀天的公共效果先判三尸蛊毒，再按毒抗结算各自的直接伤害。 [技能字段](../../../packages/content/src/skill.ts#L7-L14) · [耗材门与成长](../../../packages/reforge/src/battle/battle-core.ts#L1324-L1425)

对敌仙术的 `applyStatus` 若新加混乱，战斗会话在主特效结束的首拍开始绘制目标的横向抖动。混乱回合数仍按战斗规则结算，演出边界由当前时间线消费。 [混乱绘制的原盘来源](../../phase1/game-mechanics.md#2026-11-19-鬼降混乱抖动的起点) · [施法时间线](../../../packages/reforge/src/battle/battle-anim.ts)

普通仙术的 `cost.money` 在出手并扣除真气后检查。铜钱镖的固定费用是 500 文。普通仙术首项为 `moneyDamage` 时，先确认剩余至少一文，再按该项比例换算基础威力。两种缺钱情况均保留真气支出和成长，显示失败卷轴。兑换后的基础威力为零时仍支付金钱并播放特效，跳过伤害和浮动抽样。 [原盘消费顺序](../../phase1/game-mechanics.md#2026-11-19-玩家仙术的金钱门)

Reforge 计算法术伤害时，先将随机倍率乘以 10 并舍入到单精度，再乘以灵力并再次舍入到单精度。灵力为 0–65,535 的整数、倍率在 1–1.1 闭区间内且该乘积小于 65,536 时，先将乘积截为无符号 16 位整数，再整除 10。其余情况沿用项目原有的浮点计算后截断。随机样本仍由战斗按现有时序提供。 [法术数值与取证](../../tasks/cards/REFORGE-BATTLE-MAGIC-NUMERIC-1.md)

玩家用 `fleeBattle` 仙术仍有施法起手。允许逃离时全队退场并提交 `playerFled`，禁逃时显示失败卷轴，按正常动作节拍续战。金蝉脱壳两条分支均消耗真气并保留成长。 [原盘演出和禁逃规则](../../phase1/game-mechanics.md#2026-11-19-金蝉脱壳)

敌方仙术的 `animation.shake` 指定尾段 FIRE 定帧次数。每一拍沿用该法术的特效速度，并根据本次 FIRE 的帧下标产生 3 像素纵移。 [原盘帧序](../../phase1/game-mechanics.md#2026-11-19-敌方土咒的尾段震屏)

### 场景色幕

`fade.color` 可用预置 `black`、`red` 或三个 0–255 的 RGB 整数组成的数组。显式 RGB 的入场和退场按 `ms` 分为 64 步，每步各色道向目标靠近至多 4。运行时与编辑器预览共用色幕合成。野店 s106 淡出与 s110 淡入使用同一组 RGB。 [脚本命令校验](../../../packages/content/src/script.ts) · [色幕合成](../../../packages/reforge/src/fade-driver.ts)

### 地图、组合与图像资源分层

[ProjectMap](../../../packages/content/src/project-map.ts)唯一版本4，共享IsometricMapContent：width/height是逻辑尺寸，tiles/sources/heights及collision的lattice为2×height行、width列。tilesetRefs稳定id按字典序，sources逐格选择其下标；layers数组序决定z/tie-break，编辑引用使用layer.id。

单来源sources与全0 heights可按合同省略，加载时物化；多来源必须有sources。null瓦片对应null来源与0高度，每次放置的实例高度决定遮挡，不恢复flat/height图层分叉或tileId→height表。逻辑格对应两个子格collision任一非0即阻挡。

组合是带id/name/origin/category/anchor的局部共享内容，不是第二种地图。地图高度绝对、组合高度相对，放置actualHeight=placementBaseHeight+relativeHeight；组合collision的null是不参与、0是显式可通行。当前ProjectMap还可含version1的authoring.stampPlacements，记录地图局部放置身份/所属槽位，属于编辑器元数据，不改变地图v4或让运行时恢复旧packed Tilemap。

[TilesetDef](../../../packages/content/src/tileset.ts)只描述图像，注册表拒path和旧tiles高度字段。canonical二进制是gzip索引帧组，bytes/SHA针对存储gzip字节；PNG上传按工程标准色彩最近邻量化、alpha<128透明，再encodeSpriteChunk+gzip，不存RGBA副本、paletteId或调色板选择器。原稿56 effect资产/223旧地图是历史批次数量，不当今天完整盘点。

## 边界与风险

当前合同不等于跨版本兼容；旧工程由对应Git/获准供应链重建，不能在编辑器打开时猜格式升级。显示名、物理path、地图实例高度、存档现场和作者身份是不同事实权；任一混入其他层的设计需停线核真实caller。

本轮没有测试所有上传/克隆/导出与可选地图字段。发现代码/数据与本页矛盾先记录精确来源与候选，保留最强替代解释；不改产品或以文档反向为当前缺陷开豁免。

## 验收

静态oracle是版本常量/公开manifest、目录guard、ProjectMap与Tileset类型能支撑本页对应断言，原源/quote可精确回读，实际链接和模板有效。运行oracle另按合法canonical工程、重复id/规范化后路径碰撞、坏正文引用及地图矩阵边界验证；本轮未执行，不记PASS。

作者不得自签迁移完成。对应唯一review记录全文读域和限定源码范围，非作者按证据验收；全量硬门未过，父卡rework、不合main、不done。

## 历史范围

R33登记日期2026-07-14不是全部内容的发布日期；原稿含08-19地图、07-19 tileset及10月SAVE12后继。固定来源0d5311075b4f5e67362d1953a138d678c0a4aa42完整保留，不把旧日期截断现行合同。

## 原始结论

原稿明确content22、SAVE12分轴、SceneIndex/MapIndex稳定身份及ProjectMap4/tileset资产单路。R33按标题/行数生成的旧“deep-semantic/模板完成”已撤信；本次不沿用该接受，也不把旧SAVE11摘要残句当产品合同。

## 当时证据

原“已落地”、旧批次ID、数量和任务链接在原quote与固定Git中保留，只证明当时记录；本轮没有复跑旧数据或认证旧执行。

## 当前有效性

适用当前产品合同：contentVersion 23 / SAVE12 / minimumSaveVersion 12。

现行规格current；archive overlay只保留原时点材料。规范适用性、当前实现合规、本文独立接受、产品运行分别裁定。

## 继任文档

[作者脚本](script-system.md)负责内容执行语义，[工程生命周期](project-lifecycle.md)负责工作区/保存权，[存档](save-system.md)负责运行态；历史设计见[原设计快照](../archive/designs/content-schema.md)。无新版本、兼容入口或产品取舍由本次文档治理产生。

## 原文保全

固定原源revision `0d5311075b4f5e67362d1953a138d678c0a4aa42`及source SHA见唯一review记录。marker至EOF对本批基点逐字节保持；逆回只剥每行 `> ` / 空行裸 `>`，精确排除end marker前恰一个未引用分隔LF后等固定原源，不trim或全局替换。原稿中的current说明原合同，旧执行仍只按其日期读取。
<!-- original-source-quote:start -->
> # 内容工程当前格式
>
> 类型：现行规范（current）。当前产品为 contentVersion 22 / SAVE12；格式与实现以源码常量和校验器为准。
> 本页维护已确认合同，已知实现缺陷继续由 [代码审计](../../ops/audits/pre-e2e/summary.md) 跟踪。
> 原设计、旧版本与当时审查完整保留在 [历史快照](../archive/designs/content-schema.md)，不作为当前执行入口。
>
> ## 当前 canonical 项目入口 contentVersion 22
>
> 当前产品只接受 contentVersion 22。`manifest.entryPoints` 必填且非空；每个真实入口完整保存稳定 `id`、
> 显示名、启动场景、可选开场视频和必填 `StartWorld`。`manifest.defaultEntryId` 必须命中其中一项，只决定无
> `menu` / `entry` 参数时直接启动哪一项；它不是父入口或模板。当前 manifest 不含顶层 `entryScene`、顶层
> `startWorld`，入口间也没有继承、合成或 fallback。SAVE 版本独立为12，`minimumSaveVersion`必须为12；
> payload记录完整世界、玩家位置和必需的`sceneRuntime`，不记录入口id。
> NPC位置唯一保存在`world.script.entityPos`，与场景现场的朝向、姿势、运动/动作进度和自动续跑数据同步捕获。
> `sceneRuntime`是运行时存档合同，不进入作者场景/共享脚本内容，不提升contentVersion，也不新增作者状态方案；
> 离场暂停、返回恢复与读档规则见[当前存档合同](save-system.md)。
>
> 角色初始化同样只有一组权威输入：`ActorDef.battler` 持有初始等级、当前/最大 HP/MP 基线、基础属性、
> 初始装备与初始技能；新实例经验固定从 0 开始。`StartWorld` 只持有队伍与顺序、金钱、库存、世界资源，
> 以及可选的 `seedStats[actorId].hp/mp` **当前值**稀疏覆盖和
> `seedConditions[actorId]` 当前临时状态快照。condition seed 只允许引用该入口的开局队员，包含稳定
> `PoisonDef.id`、单一 registry 中可携带的定时状态与临时毒抗；`puppet` 不可携带，毒从
> `tickIndex = 0` 开始。`buildWorld` 只在新建世界时消费一次，读档不重播种。入口不保存最大值、属性、
> 装备或技能副本。新游戏和后续首次入队仅在 `WorldState.learnedSkills[instanceId] === undefined` 时从
> `ActorDef.battler.initialMagic` 深拷贝播种；学习、遗忘、离队/归队和读档均继续以运行时世界态为准。
>
> 角色当前 condition 的运行时 owner 始终是 `CharacterInstance` 的 `poisons`、`extraStatuses`、
> `extraPoisonRes` 三个 carrier。大世界不自行衰减；进入战斗时复制，战后清除定时状态与临时毒抗并只解到
> `severe`（`incurable` 保留），从存档恢复时则对 party 与 reserve 全部清除，包括不可解毒。剧情变化使用
> 稳定 ActorId 的显式施加/清除命令，`setParty` 仍只负责阵容，不隐式播种或清理 condition。
>
> 旧内容版本 1..21、旧顶层字段、可选入口表和缺省 StartWorld 不属于当前输入合同；开发期历史由 Git 保存，不在产品
> loader、editor 或 migrate publication 中保留 upgrader。
>
> ### SceneIndex：发现、名称与路径真值（content22）
>
> `manifest.content.scenes` 指向场景目录，目录内 `index.json` 是唯一的场景发现、作者显示名和正文路径真值：
>
> ```jsonc
> {
>   "version": 1,
>   "scenes": [
>     { "id": "inn", "name": "余杭客栈", "path": "content/scenes/inn.json" }
>   ]
> }
> ```
>
> - `SceneAssetDefV1.id` 是脚本、入口、URL 与存档位置使用的稳定 SceneId；显示名修改不改变它。
> - `name` 只属于目录元数据，不进入 `SceneDef` 正文；列出场景不需要加载全部正文。
> - `path` 是规范化后的工程相对 JSON 路径。loader、保存、克隆和物理删除只能从 SceneIndex 解析，
>   不得从 SceneId 拼接文件名。
> - 重复/非法 id、空名称、重复/越界 path、缺正文、正文 id 不符和输出路径冲突全部 fail-loud。
> - PAL 初次迁移用地图可读名按稳定场景顺序确定性消歧；之后 publication 以 baseline-first 保留作者修改的
>   `name/path`。当前产品不保留旧版 string[] parser、upgrader 或 fallback。
>
> ## 共享等距内容与 ProjectMap v4（尺寸可变 + 多来源 + 实例高度 + 碰撞层）
>
> > ✅ **ProjectMap v4 / 共享等距内容已落地（2026-08-19，ED-STAMP-MAP-MODEL-1 +
> > ED-MAP-MULTI-TILESET-1）**：地图和组合直接消费同一个 `IsometricMapContent`；旧 packed Tilemap
> > 只允许出现在 pal-extract 和 migrate 输入侧，v2/v3、单 `tilesetId`、`depthMode` 与兼容 upgrader
> > 均已从 content、reforge、editor 当前版本删除。
>
> ```jsonc
> {
>   "version": 4,
>   "width": 24,
>   "height": 24,
>   "tilesetRefs": ["tileset-001", "tileset-020"],
>   "layers": [
>     {
>       "id": "floor",
>       "name": "地板",
>       "tiles": [/* 2 * height 行 × width 列；tileId | null */],
>       "sources": [/* 同尺寸；tilesetRefs 下标 | null */],
>       "heights": [/* 同尺寸；每次放置实例自己的非负整数高度 */]
>     }
>   ],
>   "collision": [/* 同尺寸；0 可通行，非 0 阻挡/预留地形类型 */]
> }
> ```
>
> `layers` 数组序就是 z/tie-break 序，编辑/引用使用稳定 `layer.id`；错排 lattice 行奇偶只负责几何，
> 不再暴露旧格式 `h`。`tilesetRefs` 按稳定 id 字典序排列；`sources` 与 `tiles` 同形并 lockstep，
> 非空来源值指向 `tilesetRefs`。单来源文档落盘时可省略完全可推导的 `sources`，加载后仍物化为完整矩阵；
> 多来源文档必须显式保存。全 0 `heights` 同样可省略。任何 `null` 瓦片的来源必须为 `null`、高度必须为 0。
> 所有图层的非空瓦片都按实例实际高度参与遮挡，不存在 `flat | height` 图层分叉。角色按逻辑格行走时，
> 该格对应的两个子格碰撞值任一非 0 即阻挡。
>
> 组合模板不是第二种地图文档，而是带 `id/name/origin/category/anchor` envelope 的局部
> `IsometricMapContent<number|null>`：地图 `heights` 是绝对高度，组合 `heights` 是相对高度，放置唯一公式为
> `actualHeight = placementBaseHeight + relativeHeight`。组合 nullable collision 中 `null` 表示不参与放置，
> `0` 表示显式可通行；地图 collision 则是完整 number 矩阵。
>
> ### 地图资产注册与场景绑定（W7F，2026-07-14）
>
> 地图的稳定身份不由文件路径或场景反向推导。当前 contentVersion 22 工程通过
> `manifest.content.maps` 指向 `content/maps/index.json`：
>
> ```jsonc
> {
>   "version": 1,
>   "maps": [
>     { "id": "home", "name": "家", "path": "content/maps/home.json" }
>   ]
> }
> ```
>
> - `MapAssetDefV1.id` 是场景、编辑器和缓存使用的稳定身份；`name` 可改，`path` 只负责存储。
> - `SceneDef.mapId` 直接保存稳定 id，例如 `"home"`；不存在原版复用、自有地图或路径引用分支。
> - 注册表是资产发现真值。没有任何场景引用的地图仍须加载到编辑器、参与保存、克隆和 ZIP 导出。
> - PAL 的 223 张旧地图由 migrate 一次性转换成独立 v4 文件；编辑器和运行时不得在打开时猜格式或
>   临时升级。开发期旧工程从迁移上游重新生成当前工程，编辑器不内置旧版本升级。
> - editor/reforge 先读 index，再按 map id 懒加载正文；显示地图列表不得解析全工程地图。
> - 非法/绝对/越界 path、重复 id/path、未知 `mapId`、索引缺文件和输出路径碰撞全部 fail-loud，
>   禁止猜测修复或静默覆盖。
>
> ## tileset 注册表（W7B；A7-3T done，2026-07-19）
>
> `manifest.content.tilesets` → `content/tilesets.json`:数组,条目精确为
> `{id, name, category, asset}`。
> - `id` 是地图/组合模板引用的稳定语义身份(不含 `/`)；`asset` 是不透明 AssetId，必须指向 catalog 中
>   `kind=tileset` 的记录。物理路径只允许出现在该 AssetRecord，禁止从任一 id 或原版编号推导。
> - 唯一加载链为 `ProjectMap.tilesetRefs[] -> TilesetDef.id -> TilesetDef.asset -> AssetRecord.path ->
>   AssetResolver -> FileSource`；运行时按引用并集加载 registry，逐格通过 `sources` 解析。canonical 文件是
>   gzip 包裹的 GOP 索引帧组，bytes/SHA 描述保存的 gzip 字节。
> - `path` 不属于任何 current 产品输入；只有 migrate 读取原始提取结果时可以把来源路径翻译成 AssetRecord。
>   canonical content、运行时、编辑器工作态和本地工程打开边界均拒绝 `path | asset` 双轨。
> - 上传管线:PNG → 网格切片 → **量化到工程标准色彩**(D25 第 4 条;最近邻,alpha<128 透明)→
>   `encodeSpriteChunk` + gzip 落盘 —— 存索引 1B/px,不烘 RGBA(D25 第 2 条),渲染与
>   原版同一条「索引帧 + 标准色彩 → bake」单路。tileset 不保存 `paletteId`，编辑器不暴露颜色表选择器。
> - `ProjectMap.tilesetRefs[]` 必须引用注册表稳定 id，不允许路径直通；删除任一被地图或组合逐格引用的
>   来源必须 fail-loud。
> - tileset 只描述图像资源，不拥有地图放置实例的高度；禁止恢复 `tileId -> height` 映射。

<!-- original-source-quote:end -->
