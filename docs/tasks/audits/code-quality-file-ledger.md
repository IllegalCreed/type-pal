# 逐文件代码治理账本

Status: current
Last reviewed: 2026-12-21
Owner: Codex
Template: governance-index-v1 / 1.0.0

## 目的

本页是 CODE-QUALITY 专项逐路径状态与证据的唯一 live 索引，也是 [账本完整性门](../../../scripts/quality/code-quality-ledger.mjs) 的机器输入。查指定文件时进入下方[逐文件登记](#逐文件登记)，再读该行原卡与证据；本页不复制各批执行日志。

## 范围

起始基点为 `b9ba7e0faadf56519da024c0343f5b44b9a5c447`。[清单生成器](../../../scripts/quality/code-quality-inventory.mjs) 从当前 Git index 的 tracked 路径选取 `packages/`、`scripts/` 下 `.js/.mjs/.mts/.ts/.tsx/.json`，并读取当前检出内容。七包名单用于 domain 标记，静态 caller 只作线索，不代表完整运行图。

唯一 live 表保留既有逐路径类别、状态、证据与备注；清单中未列入该表的路径一律 pending。新增或删除 tracked 路径须同提交同步汇总；新增工具测试通过、有限功能验收或文档治理不会自动增加本专项 closed。

## 当前状态

起始基点机器清单：2,962。当前 tracked 清单：4,579。
当前已闭合核验：4,579；已读但待审：0；尚未逐文件核验：0；合计未闭合：0。

2026-12-20，[剧情交互、运行宿主与作者工具](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#逐文件复验)核 97 个原待核路径。另 13 个原待核、2 个新增和 8 个原闭合留审。

2026-12-19，[脚本与主壳](../cards/QUALITY-E2E-SUZHOU-1.md#脚本与主壳)核验 18 个现行路径。另按[用户裁定](../cards/QUALITY-E2E-SUZHOU-1.md#接口裁定与落实)闭合生命周期命令，原专测只计增量。E2E 待核为零。

2026-12-19，[剧情专测](../cards/QUALITY-E2E-SUZHOU-1.md#剧情专测)核验 21 个路径，E2E 剩 0 个待核。

2026-12-19，[授剑与返店](../cards/QUALITY-E2E-SUZHOU-1.md#授剑与返店)核验 11 个路径，E2E 剩 0 个待核。

2026-12-19，[采集器与画面证据](../cards/QUALITY-E2E-SUZHOU-1.md#采集器与画面证据)核验 3 个路径，E2E 剩 6 个待核。

2026-12-19，[卧房隐藏物品与资源缓存](../cards/QUALITY-E2E-SUZHOU-1.md#卧房隐藏物品与资源缓存)核验 2 个路径，E2E 剩 8 个待核。

2026-12-19，[浏览器启动诊断](../cards/QUALITY-E2E-SUZHOU-1.md#浏览器启动诊断)核验 1 个路径，E2E 剩 10 个待核。

2026-12-19，[伏击战与三段移动](../cards/QUALITY-E2E-SUZHOU-1.md#伏击战与三段移动)核验 9 个路径，E2E 剩 10 个待核。

2026-12-19，[同队普通遭遇](../cards/QUALITY-E2E-SUZHOU-1.md#同队普通遭遇)核验 1 个路径，E2E 剩 11 个待核。

2026-12-19，[卧房救人与战斗证据](../cards/QUALITY-E2E-SUZHOU-1.md#卧房救人与战斗证据)核验 9 个路径，E2E 剩 12 个待核。

2026-12-19，[迎客计时与门前巡逻](../cards/QUALITY-E2E-SUZHOU-1.md#迎客计时与门前巡逻)核验 2 个路径，E2E 剩 13 个待核。

2026-12-19，[连续回放的进程交接](../cards/QUALITY-E2E-SUZHOU-1.md#连续回放的进程交接)核验 1 个路径，E2E 剩 14 个待核。

2026-12-19，[两次乘船的画面与来源](../cards/QUALITY-E2E-SUZHOU-1.md#两次乘船的画面与来源)核验 3 个路径，E2E 剩 15 个待核。

2026-12-19，[夜出客栈与楼梯](../cards/QUALITY-E2E-SUZHOU-1.md#夜出客栈与楼梯)核验 5 个路径，E2E 剩 16 个待核。

2026-12-19，[支线行走与录制来源](../cards/QUALITY-E2E-SUZHOU-1.md#支线行走与录制来源)核验 8 个路径，E2E 剩 18 个待核。

2026-12-19，[路人让路](../cards/QUALITY-E2E-SUZHOU-1.md#路人让路)核验 1 个路径，E2E 剩 21 个待核。

2026-12-19，[余杭乘船至苏州](../cards/QUALITY-E2E-SUZHOU-1.md#余杭乘船至苏州)核验 20 个路径，E2E 剩 22 个待核。

2026-12-19，[药铺受伤与复诊](../cards/QUALITY-E2E-SUZHOU-1.md#药铺受伤与复诊)核验 5 个路径，E2E 剩 27 个待核。

2026-12-19，[分屏复验](../cards/QUALITY-E2E-SUZHOU-1.md#分屏复验)核验 4 个路径，E2E 剩 30 个待核。

2026-12-19，[苏州交谈与商店](../cards/QUALITY-E2E-SUZHOU-1.md#苏州交谈与商店)核验 12 个路径，E2E 剩 31 个待核。

2026-12-19，[村路与布靴回访](../cards/QUALITY-E2E-SUZHOU-1.md#村路与布靴回访)核验 7 个路径，E2E 剩 39 个待核。

2026-12-19，[苏州城内与市集](../cards/QUALITY-E2E-SUZHOU-1.md#城内与市集)闭合 11 个原待核和 6 个独立核验的新增路径。原生提交工具为复核，不重复计数。E2E 剩 43 个待核。

2026-12-18，[苏州码头初战](../cards/QUALITY-E2E-SUZHOU-1.md#码头初战与随机记录)闭合一个原待核路径和两个拆出的新文件。E2E 剩 54 个待核。旧实录的家丁姿势差异继续按原判据报告。

2026-12-18，[苏州营救战斗](../cards/QUALITY-E2E-SUZHOU-1.md#营救与相邻战斗音效)收口两项工具留审。旧实录两次差异与本轮原件分开保存，三份相邻复查不增加原待核关闭数。

2026-12-18，[服药、返航与相邻路线](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验)接上片 14 个原待核路径，另核 88 个，其中 1 个迁往共用观察模块。再核 24 个新路径和已闭合的返航驱动。窗口合计 102 个原待核路径，闭合 100 个，026 战斗与整段比较两项留审。E2E 尚有 55 个待核，含只改导入的四个苏州支线文件。

2026-12-18，[客栈与演出采集](../cards/QUALITY-E2E-INN-ROUTES-1.md#逐文件复验)在 #107 后核 14 个原待核文件、5 个新增路径，复验 016 和连续配置的两项撤回。其余 12 个既有闭合文件只核差异。E2E 余 143 个待核，集中门留在窗口末。

2026-12-18，[苏州 025–028 与城内支线](../cards/E2E-027-CITY-1.md)相对主线 `5a96509f6` 新增 72 个 E2E 路径、Game 队伍帧计算模块及 Reforge 街犬测试。74 个路径均计入待核，原逐文件裁定不变。

2026-12-18，[双端录像与路线](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验)核 102 个原待核路径。迷宫 Game 计划和山神庙混合专测按职责归并，保留 100 个路径。另核新增 32 个。019 比较器仅复验重开鱼判据，整文件仍待核。未重授章节观感结论。

2026-12-17，[战斗取证工具](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验)核 101 个原待核路径，保留 98 个，选招专测归并，换装场景与判据按职责重组。另核 100 个新增路径。历史章节与实录只按各自版本使用。

2026-12-16，[自动行走与演出取证](../cards/QUALITY-E2E-STEP-1.md#逐文件复验)核 101 个原待核文件，保留 97 个原路径，归并三个专测，退役一处无调用的采样器。复核两个原留审入口，核 68 个新增路径和 15 个相邻文件的改动。未改章节验收。

2026-12-15，[章节回放和演出取证](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验)复核 102 个原待核文件。100 个路径仍在，两个原测试路径已合并或按职责拆分。另核 58 个新增路径，补齐上批两个留审命令的链接启动证据，五个相邻路径只记录增量。仍有 2 项留审，见下表。公共直执行判断原样移位，计数不变。

2026-12-15，[E2E 原件与回放](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验)核 101 个原待核路径，其中 99 个闭合，两个命令入口在链接路径下未执行，保留 review。另核 11 个新承接路径并闭合。按文件名查归档内的八维结论和反例。保留暂停分支的 28 个交集路径及待补调用证据的 reforge-actor-observation。此批为工具层核验。

2026-12-13，[第一章验收](../cards/E2E-CH1-1-chapter-one-closeout.md#审查与返工)相对主线 `3fa5113f1` 新增 105 个 E2E 路径、1 个文档源码恢复工具及 1 个 Reforge 测试。107 个路径均计入 pending，原逐文件裁定不变。

2026-12-13，[来源绑定与交接复核](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#第一章合入后的复核)按 #100 核实原 96 项和交回的 5 个原待核路径，另恢复 2 个跨窗工具留审。42 个迁移或退役的旧路径不占现行分母。40 个原承接和 4 个新增承接按现行职责单列。原普查输出风险与原闭合文件的增量复验不重复计数。

2026-12-04，评审发布与历史工具窗口逐文件核查 107 个原 pending。83 个原文件验证或按职责迁移，22 个历史原路径退役，测试索引和旧分类器共 2 个留审。另登记 3 个新承接实现或夹具，退役 2 个此前已闭合的旧路径。见[逐文件验收](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收)。

2026-12-04，019 新增五个执行器、配置、路径、比较和分屏文件，计入 pending。双端实跑及作者验收见 [019 任务卡](../cards/E2E-019-1-island-return.md)。

2026-12-03，018 新增六个剧情执行、采集、路线、战斗输入、比较和分屏路径，计入 pending。分片与定向复验的证据见 [018 任务卡](../cards/E2E-018-1-inn-bedroom-rescue.md)。

2026-12-03，滚动发布的计划、正式准备和历史追记核完 17 个原待核路径，一个入口专测单列。比较基点须保留正式已准入的控制项观测。见[逐文件验收](../cards/QUALITY-ROLLFORWARD-PUBLICATION-1.md#逐文件验收)。

2026-12-03，闭合此前三个 review，另完成 21 个原 pending。五个职责承接路径单列。统一门随独立模块窗口验证，读取范围及回执见[本窗逐文件验收](../cards/QUALITY-DOC-GOVERNANCE-TOOLS-1.md#逐文件验收)。

2026-12-02，作者工程生命周期窗口完成 100 个基点原路径，78 个保留、22 个迁移或排重后退役。另有 3 个留审和 21 个实际承接路径。旧 Game 资源服务专测由三端共用入口承接，从旧 closed 行退出。见[逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收)。

2026-12-02，在治理分支完成原两项留审、五个原 pending 和七个承接文件的逐文件验收。一份原 pending 旧诊断专测按职责迁移后退出。集中质量门与主线合并留待同一窗口收尾。见[当前逐文件验收](../cards/QUALITY-EDITOR-SCRIPT-SESSIONS-1.md#逐文件验收)。

2026-12-02，闭合原七项留审。另完成六个原 pending，其中三个保留、三个按职责退役。一份历史 closed 专测退出，五个后继和两份来源绑定工具路径独立登记，两份实现按未解决边界留审。见[本窗逐文件验收](../cards/QUALITY-EDITOR-SCRIPT-FORMS-1.md#逐文件验收)。

2026-12-01，角色工作台和指令表单逐文件处置 35 个原 pending，其中 8 个现行路径与 27 个按职责退役路径。28 个新路径单列，7 个旧方言和结构路径保持留审。见[本窗逐文件证据](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收)。

2026-12-01，闭合原物品工作台留审，另处置 44 个基点 pending，其中 22 个保留、22 个按职责退役。17 个新文件另计。记录沿实际数据工作台入口，见[本轮逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md)。

2026-11-30，编辑器引用和物品作者工作台完成 45 个原 pending，其中 16 个保留、29 个退役。另 32 个后继按职责独立登记。1 个本窗原路径保留 review。接线改动沿用原状态。见[逐文件验收](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#逐文件验收)。

2026-11-30，前窗九项留审已通过后继真实入口。本轮另处置 74 个原 pending，45 个保留、29 个退役。26 个承接路径单列；世界变量诊断经用户批准和红绿闭合。见[本窗集中收口](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#集中收口)。

2026-11-30，本窗完成 98 个原 pending 的逐文件处置：69 个保留，29 个按职责退役。45 个承接文件独立登记。8 个本次原待核文件和 1 个历史原已验证文件进入 review。见[本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收)。

2026-11-30，两份原 review 共用夹具按实际归属替换调用后退役。56 个接线文件沿用原状态。见[夹具后继裁定](../cards/QUALITY-EDITOR-NAVIGATION-MAP-REVIEWS-1.md#两份共用夹具的后继裁定)。

2026-11-29，地图与图章集中窗口完成 99 个原 pending。 41 个保留、58 个按职责退役，33 个接替路径单列。两份共用夹具保持 review。见[集中窗口逐文件验收](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收)。

2026-11-29，编辑器地图与图章命令已完成首模块 15 个原路径，6 个验证保留、9 个退役，10 个承接路径独立验证。相邻接线沿原状态。证据见[逐文件八维](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#逐文件八维)。

2026-11-29，导航、地图与战场的 15 项留审已有 12 个实现验证、1 个旧导航退役；其余两份共享夹具等 Owner 释放。分栏旧专测另退役，其实际有用断言已进入现行专测。见[逐文件复核](../cards/QUALITY-EDITOR-NAVIGATION-MAP-REVIEWS-1.md#逐文件八维)。

2026-11-29，Editor 共享目录、布局、地图与作者工具完成 99 个原 pending，其中 82 个原路径验收保留、17 个按职责退役。19 个承接路径单列。12 个新留审和原菜单留审见[本轮治理](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收)。

2026-11-29，Editor 精灵动作、引用及共用控件完成 100 个基点原路径。56 个原路径验证保留、44 个按职责退役，42 个承接路径单独核验。两份活跃夹具及旧菜单搜索出口留审，依据见[精灵作者治理](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织)。

2026-11-28，Editor 战斗与大世界精灵预览逐文件完成 73 个原 pending 路径，含 24 个现行路径和 49 个按职责退役路径。68 个承接路径逐项验收，3 个明确留审。活动 E2E 与仅改接线的相邻文件沿用原状态。合同映射和集中门见[治理卡](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收)。

2026-11-28，Editor 成长与素材预览逐文件治理完成 78 个原 pending 路径。33 个原路径验证保留，45 个原路径按职责退役，52 个承接路径独立核验。项目壳与共用夹具的有限接线随批验证，按原账本状态保留。逐文件读域、证明边界和统一执行见[本轮治理卡](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收)。

2026-11-02 按当前 index 库存同步：相对固定159cd库存新增12个工具路径并退役1份N3历史生成物，净增11项 pending；846 条既有 live 记录逐字节保留，没有新增关闭。`已验证/保留`只表示原专项已登记的核验，适用性仍须查对应版本、caller 与证据，不表示本轮重读产品或重跑测试。

2026-11-05：93原pending主体按唯一八维记录接受；32旧路径按职责退役/合并，60新实现/专测/夹具路径逐项承接，另3个必要门工具逐文件接受，61原路径保留，当前增124条文件层记录，库存净增31。worklet按用户明确批准的第三方生成物合同，不冒上游算法全文审查。原846旧行中845逐字节保全，PAL引用专测一行按本轮因果证据刷新；集中门与集成资格独立取父卡，未知结构候选仍在原审查限定范围。

2026-11-06：008 新增八个剧情验证入口、路线与观察文件，登记为 pending。八维定向交付见 008 任务卡，治理表原 970 项保留。

2026-11-06：009 新增七个剧情运行入口、观察和核验文件，按本专项口径登记为 pending。定向交付及独立复核由 [009 任务卡](../cards/E2E-009-1-fairy-island-pool.md) 持有。

2026-11-06：007–009 同路返工新增六个共用或专用路线与证据模块，登记为 pending。实跑与适用范围回各段任务卡。

2026-11-07，010 新增八个双轨执行、采集和比较路径，登记为 pending。定向复验范围由 [010 任务卡](../cards/E2E-010-1-water-moon-palace.md) 持有。

2026-11-07：四类共享取物新增 16 个产品、测试及取证工具路径，按本专项口径计入 pending；原 970 条关闭记录不变。当前任务的逐文件交付与定向接受见 [N6b 任务卡](../cards/N6B-ITEM-FLOWS-1.md)，不自动提升本专项状态。

2026-11-07：Q2 首批新增21个测试入口、事实适配、离线判定与出版工具/专测路径，当前清单生成器已按实际tracked库存核对，均登记pending；原970条closed和既有逐文件行不变。[本卡交付](../cards/E2E-Q2-1-battle-foundation.md)的八维与定向接受不自动转成本专项closed。

2026-11-11 Q2 首批返工和第二批新增四个路径，涉及实绘比较、随机次序回归、原生抽样观测和规则判定，计入 pending。定向审查和实际运行取 [Q2 任务卡](../cards/E2E-Q2-1-battle-foundation.md)。

2026-11-13 Q2 伤亡与全灭增加四个路径。Reforge 伤亡演出、普通全灭演出及其专测、双端伤亡演出比较计入 pending。各路径的业务复验见 [Q2 任务卡](../cards/E2E-Q2-1-battle-foundation.md)。

2026-11-14 Q2 增加五个脚本路径，分别用于敌方施法表现比较、毒道具入口、固定局面、原始数据绑定及离线比较，计入 pending。定向复验见 [Q2 任务卡](../cards/E2E-Q2-1-battle-foundation.md#2026-11-14-敌方施法与毒道具复核)。

2026-11-14 Q2 特殊状态和增益增加四个采集及比较脚本和一份敌方普攻附带效果专测，计入 pending。定向接受和独立复验见 [Q2 任务卡](../cards/E2E-Q2-1-battle-foundation.md#2026-11-14-特殊状态与增益复核)。

2026-11-14 Q2 真实世界蜜蜂掉落增加六个场景定义、双端采集及离线比较路径，计入 pending。 [Q2 任务卡](../cards/E2E-Q2-1-battle-foundation.md#2026-11-14-复活组合与真实明雷掉落)

2026-11-14 Q2 转场返工增加两个引擎的入场呈现文件、项目回场命令、作者选项和 007 观察合同测试，五项计入 pending。 [Q2 任务卡](../cards/E2E-Q2-1-battle-foundation.md#2026-11-14-双端差异返工准入)

2026-11-16：Q2 后续批次与收尾累计新增 26 个受跟踪代码路径，按生成库存计入待逐文件核验。双端实跑的验收边界见 [Q2 任务卡](../cards/E2E-Q2-1-battle-foundation.md)。

2026-11-18，十二个内容引用原主体已逐文件完成。五个旧专测按职责合并，另四个旧战场/敌队扫描及专测经用户批准退役。有效合同由统一引用入口的专测承接，默认战场编号归现有战斗数据定义。新增八条闭合登记含 [命名落点与入口方案](../cards/CONTENT-SCENE-REFERENCE-OWN-KEY-1.md) 的合法回归。其校验实现和常量承接文件按有限改动验收，未升完整文件状态。全门和集成见[引用治理卡](../cards/QUALITY-CONTENT-REFERENCES-1.md)。

2026-11-18，同窗再完成两份内容数据引用专测，精确诊断与有效断言迁入单一职责专测。这两份原路径退出，后继一项登记闭合；统一门仍按约百文件窗口集中执行。 [引用治理卡](../cards/QUALITY-CONTENT-REFERENCES-1.md#工程数据引用专测)

2026-11-18，同窗完成内容引用校验主入口。精灵扫描迁入单一职责模块，保留公共出口。角色字典经正式红绿验证。 [引用治理卡](../cards/QUALITY-CONTENT-REFERENCES-1.md#引用校验主入口与精灵扫描)

2026-11-18，余项诊断套件的 23 个原身份完成全文审核。原路径按开局、敌人和场景职责迁移，共用合法项目夹具。 [引用治理卡](../cards/QUALITY-CONTENT-REFERENCES-1.md#引用诊断专测分组)

2026-11-18，46 个原综合专测身份按实际职责迁移、合并或去除无效前提。新增工程闭包、精灵专测两份；跨表聚合因战后条件重复诊断撤回 review。 [诊断归属卡](../cards/CONTENT-DEFEATED-REFERENCE-DIAGNOSTICS-1.md)

2026-11-18，敌队、帧定义及作者投影共追加 13 个实际原主体，11 项完成；两份精灵实现因容量与枚举边界进入 review。两项测试替换的历史身份合并记录；active E2E 路径按各自 Owner 保留。 [本片记录](../cards/QUALITY-CONTENT-REFERENCES-1.md#敌队精灵帧与作者投影)

2026-11-18，作者、运行场景及明雷政策测试按真实边界重组。十个原主体完成，七条旧测试／夹具路径退出，三个职责专测承接有效合同，数量只计原主体。 [本片记录](../cards/QUALITY-CONTENT-REFERENCES-1.md#作者与运行态校验专测)

2026-11-18，敌人脚本、演出与变量范围核验十三个原主体，十一个完成。实际编辑、存档与活动 E2E 未改；两份实现按字段和命令校验缺口登记 review。 [本片记录](../cards/QUALITY-CONTENT-REFERENCES-1.md#敌人脚本与政策专测)

2026-11-18，十个角色定义、状态形状与毒／对白原主体完成。四条历史专测退出，新后继按实际业务分工。已有条件实现等价整理不计原主体，以原、新定向对照验证。 [本片记录](../cards/QUALITY-CONTENT-REFERENCES-1.md#角色异常状态和对白行)

2026-11-18，八个当前脚本词表、命令边界和存档生命周期专测原主体完成。两条重复分组并入职责明确的运行脚本专测。这些合同按实际调用及定向原件验证。 [本片记录](../cards/QUALITY-CONTENT-REFERENCES-1.md#运行脚本与生命周期校验)

2026-11-19，本窗十个作者流程、投影、存档结构、命令校验或测试夹具原主体完成；按实际作用域合并，明确旧游标负例的一次反控。[本片记录](../cards/QUALITY-CONTENT-REFERENCES-1.md#作者流程投影与保存边界)

2026-11-19，核七个地图和角色相关原专测，保留全部有效身份并按运行职责重组；角色世界实现因合法角色首次播种缺失登记 review。[本片记录](../cards/QUALITY-CONTENT-REFERENCES-1.md#地图与角色校验)

2026-11-19，取物与帧资产新增十个完成原主体；作者格式问题保持 review，帧编码只复用等价元数据检查与原生测试边界。[本片记录](../cards/QUALITY-CONTENT-REFERENCES-1.md#取物与帧资源合同)

2026-11-19，八个作者入口、开局、仙术、毒及使用上下文原主体完成；合并重复测试和夹具，保留真实调用的有效边界。[本片记录](../cards/QUALITY-CONTENT-REFERENCES-1.md#作者入口与运行资料)

2026-11-19，六个 Content 资产专测原主体完成逐文件语义核验。四个原路径退役，三个新职责路径承接用例。现行 78 → 86 身份、精确失败反控与相邻定向见[资产任务](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#逐文件审核)，集中门待窗口收尾。

2026-11-19，四个 Editor 资产诊断／视频专测原主体完成语义与定向核验，两个原路径合并退出。两组专测按实际职责保留，诊断实现有实证问题转 review。 [逐文件结果](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#editor-诊断与视频元数据专测)

2026-11-19，四个 Reforge 资源解析原主体完成逐文件语义核验，两份职责重复的测试承接后退役。缺实际登记的反例先红后绿，定向及证据见[资源解析](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-资源解析)。

2026-11-19，Content 的混合校验专测与四个测试夹具原主体完成逐文件语义核验、按职责迁移；五个旧路径退役，一处角色夹具留存。12 条旧测试身份逐条映射，夹具消费者 114 同身份，见[目录与夹具证据](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#content-目录进入点的校验专测)。

2026-11-19，四个工程试玩和保存状态原主体定向核验。两份实现原样，27 个旧用例完整映射、摘要变化反控单红。[读取准入证据](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#工程试玩来源与保存读取护栏)

2026-11-27：存档与移动完成 23 个原 pending。三个旧移动测试按实际职责退出，四份专项测试接续，另复核一份既有关闭专测。codec 游标的顺序比较单独留审。基点累计完成 96 个原 pending、2 个原 review。[本片记录](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#存档与移动运行时)

## 入口与责任

[治理路线](code-quality-governance.md)负责后续排期，[工程质量规范](../../engineering/guides/code-quality.md)定义逐文件八维与证据验收，[当前协作流程](../../engineering/guides/agent-workflow.md)控制任务准入。Codex维护本表和独立裁定；任务当前状态回原卡，执行结果回原回执。

完整性门只核库存、唯一表、合法字段和汇总相等，不授语义或运行信用。`review/blocked/rework`须保留具体缺口；不能为了清零计数删除候选、批量改状态或用包级全绿关闭文件。

## 证据与下一步

日常复验运行 `node scripts/quality/code-quality-ledger.mjs`。库存变化先核 Git index 与真实生成器，状态变化先核原卡的逐文件证据和后继独立裁定，再修改对应行与汇总；未知继续 pending，不以库存同步恢复旧关闭信用。

全部旧日志、35 条非 live 追加记录及两段嵌入历史快照保存在[瘦身前固定 Git 原件](https://github.com/IllegalCreed/type-pal/blob/159cd0e2f8753536800ba4635e896020a897fddc/docs/ops/audits/code-quality-file-ledger.md)。该固定来源同时保留原日期、旧 counter、反控摘要纠错及当时未知；旧记录不因移出默认阅读而结案，文件退役或与 live 重复也不自行撤销独有风险。追溯时须核原卡和后继证据，不能把旧追加行直接并入 live 或据旧计数撤回、恢复当前状态。

固定来源：revision `159cd0e2f8753536800ba4635e896020a897fddc`，原路径 `docs/ops/audits/code-quality-file-ledger.md`，Git blob `59a9baa838400343f89877089cdcfd983a3518eb`，SHA256 `69fa2d1dc66d6264dc7a7afc0f6d10edf83ccc0651350ce28dc3a3ace121f367`。可用 `git show 159cd0e2f8753536800ba4635e896020a897fddc:docs/ops/audits/code-quality-file-ledger.md` 回读完整原字节；本页不另复制历史账本。

2026-11-19，Content 小型跨域校验完成一个原主体，十条旧身份映射到现行产品专测，净减五个重复；独立反控确定旧错误路径误绿。迁移诊断字段另经实际 guard 复现，旧实现由已验证撤回 review。 [证据](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#content-小型跨域校验拆片)

2026-11-19，Content 混装载入校验原主体按真正宿主拆分，原 19 个用例身份映射。原文件退役，新两个专测按项目开局与精灵定义登记。[载入专测迁移](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#content-工程载入专测按职责拆分)

2026-11-19，Reforge 图片缓存三份原专测完成职责合并，旧两个路径退役，产品和在途专测有释放缺口保留 review。[图片缓存八维](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-静态图片缓存)

2026-11-20：迁移来源投影、PAL 资产发布及 Content 物品专测完成 98 个原 pending 文件。新增 100 条现行关闭登记、7 条 review。代码清单新增 33 路径、退出 32 路径。地图旧度量专测的孤立弱断言另行退役，现行 UTF-8 字节合同在真实报告验证，未重复计入完成数。原资产诊断继续等待 E2E 合入。来源、命名重组、测试身份和执行原件见[迁移与 Content 质量任务](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md)。

2026-11-20：六个迁移原 review 按既有证据及获准回归收口，三份新增专测按其合同单列。退休仅旧商店计数专测一份。四个 Reforge 原 pending 完成卷轴几何与对白生命周期核验，包含一份原测试职责迁移。两项 E2E 活跃依赖维持 review。[窗口执行与验收](../cards/QUALITY-REFORGE-PRESENTATION-1.md)。


2026-11-20：本窗口最终逐文件处置 97 个原 pending，84 个原路径验收，13 个原路径维持 review。先前六个迁移留项另计。实际源、路径和测试身份交接及候选状态见[本窗八维验收](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收)。

2026-11-20，按 [逐文件关闭门](../../engineering/guides/code-quality.md#逐文件关闭门)回溯 Game 收口后的六次治理合并。Reforge 物品操作实现和专测、场景预检专测、Content 实体生命周期专测、Migrate PAL 供应专测和占位生成器共六项撤回。原时点统计与当前裁定见[回溯任务](../cards/QUALITY-POST-GAME-ACCEPTANCE-AUDIT-1.md)。

2026-11-20，扩查并修正输入不变性、在途取消及工具输出所有权。首轮六项撤回恢复五项，菜单专测等待活跃 E2E 释放发布指纹。后继发现三项已补证并整改。新增两个命令专测与共用夹具，受影响路径与范围见[回溯整改](../cards/QUALITY-POST-GAME-ACCEPTANCE-AUDIT-1.md#扩查结果与本轮整改)。

2026-11-20，沿真实 Reforge 音频宿主核状态和资源所有权。BGM 的结构改动单独提交，浏览器合成器释放留 review。试听及共同初始化沿实际职责分别裁定。 [实现复审](../cards/QUALITY-POST-GAME-ACCEPTANCE-AUDIT-1.md#实现复审reforge-音频)

2026-11-24，Reforge 战斗复审 98 个原 pending 路径。39 个原路径闭合，28 个按职责完成退役或迁移，31 个仍有缺口。28 个承接路径各自纳入账本，库存净变化为 0。三项行为及结构整改的实际范围、失败和复验见[逐文件裁定](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定)。

2026-11-25：从 #77 后的 29 条继续审核，25 条原文件通过，4 条旧专测按职责退役，另审查 34 条承接文件。原留审项已全部裁定；相邻补读及未审范围保持原状态。逐文件八维、原生用例和当前候选见[留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口)。

2026-11-26 本批读完 95 个原 pending 主体。73 个原路径关闭，20 个退役或迁移，2 个继续 review。13 个承接路径单独验收，另退役两份已无调用的试买夹具与地图快照包装。新增、退出和读域均按 Git 实际路径计。[逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定)。

2026-11-27，Reforge 场景作用域和脚本治理闭合上一批两处 review，另完成 16 个原 pending，5 个原路径按职责退出。四个后继专测、共用状态表和真实命令夹具按新路径登记。公开旧编译出口按本次用户裁决退役。统一门随[当前治理窗口](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#复验与集成)执行。

2026-11-27，脚本派发、关口、确认队列和旧读取类再完成 20 个原 pending，原路径退出 14 个，其中一个夹具此前已闭合。六个后继路径按职责登记。选择、条件和确认资源的反例已修复，`script-world.ts` 的职责组织保留 review。 [本片记录](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本宿主与执行关口)

2026-11-27，脚本世界的留审职责闭合。三份原 pending 专测按实际合同退出并逐例映射到三个后继，两份新实现单独登记。 [本片证据](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本绑定与保存屏障)

2026-11-27，脚本续跑、预载提交和延迟触发专测累计核六个原 pending。两份旧路径按职责退役，一份后继按实际合同登记。 [本片证据](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本续跑与挂起操作)

2026-11-27，宿主夹具、场景绑定与持久操作完成 14 个原 pending，四份原路径按职责退出，五份后继单列。整文件复核与只修调用路径的证据分开登记。 [本片记录](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本宿主夹具和存档操作)

2026-11-27，页面启动、真实观测及浏览器宿主完成 13 个原 pending。三个旧专测按职责迁移，三份后继与测试包作用域登记。 [本片记录](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#页面入口和浏览器宿主)

2026-11-28 [作者数据命令窗口](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收)处理 94 个原 pending。60 个原路径验证，34 个旧路径按职责退役并记录有效用例去向。10 个后继单列。原 SAVE12 游标留审已闭合。

## 逐文件登记

| 文件 | 类别 | 状态 | 证据 / 验证 | 备注 |
|---|---|---|---|---|
| `packages/editor/src/ui/InitialStateWorkspace.test.tsx` | test | 已验证 | [逐文件验收](../cards/QUALITY-DOC-GOVERNANCE-TOOLS-1.md#逐文件验收) | 真实 V3 作者引用、合法同名对照及实际定位。 增量见[执行表第 242 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#初态编排与返回地址)。 |
| `packages/reforge/src/__tests__/debug-tools-fixtures.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/__tests__/deferred.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/__tests__/menu-session-fixture.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/__tests__/outdoor-skill-fixture.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/actor-condition-lifecycle.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/actor-condition-lifecycle.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/actor-condition-runtime.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/actor-condition-runtime.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/ambience-compositor.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/ambience-compositor.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/collision.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/collision.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/debug-tools-inspector.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/debug-tools-styles.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/debug-tools.battle.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/debug-tools.commands.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/debug-tools.failures.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/debug-tools.inspect.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/debug-tools.lifecycle.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/debug-tools.navigation.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/debug-tools.triggers.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/debug-tools.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#逐文件裁定) | 实际场景、有效绑定和换场后的取消归属。补未命中及现行命令帮助。 |
| `packages/reforge/src/dev-preset.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 增量见[执行表第 67 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#调试预设与世界归属)。 |
| `packages/reforge/src/dev-preset.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 增量见[执行表第 66 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#调试预设与世界归属)。 |
| `packages/reforge/src/entity-proximity.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/entity-proximity.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/equip-menu-state.navigation-boundaries.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/equip-menu-state.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/equip-menu-state.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/follower.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/follower.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/game-over-dialog.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/game-over-dialog.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/game-over-presentation.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/game-over-presentation.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/item-script-identity.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/item-use-executor.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/item-use-executor.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/item-use-placement.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/item-use-placement.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#逐文件裁定) | 正式物品入口验证地址写入、投影与库扣减。沿用源地形规则。 |
| `packages/reforge/src/magic-menu-state.boundaries.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/magic-menu-state.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/magic-menu-state.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/main.equipment-flows.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/main.item-flows.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/main.menu-flows.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/main.menu-storage-flows.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/map-lattice.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/menu-state.navigation-boundaries.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/menu-state.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/menu-state.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/menu/equip-box.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/menu/grid-cursor.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/menu/item-menu.rendering.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/menu/item-use-result.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/menu/item-use-result.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/menu/menu-session.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/menu/menu-session.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/menu/use-box.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/motion-batch.test.ts` | test | 已验证 | [存档与移动](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#存档与移动运行时) | 早触发反控只红一例，真实坐标和 detach/wake 跟踪，技术调用次数字段退出。 |
| `packages/reforge/src/motion-batch.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/outdoor-skill-execution.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/outdoor-skill-execution.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/project-map.geometry.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/project-map.structure.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/project-map.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/project-map.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/runtime-frame-session.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/runtime-frame-session.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/runtime-input-router.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/runtime-input-router.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/screen-fx.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/screen-fx.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/screen-shake-presentation.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/screen-shake-presentation.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/screen-wave.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/screen-wave.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/shop-trial.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/shop-trial.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/system-menu-state.boundaries.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/system-menu-state.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/system-menu-state.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/use-menu-state.navigation-boundaries.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/use-menu-state.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/use-menu-state.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/wave-distortion.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/world-camera.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/src/world-camera.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-WORLD-CONTROLS-1.md#逐文件裁定) | 逐文件八维、真实入口、旧用例去向和运行原件见本批索引。 |
| `packages/reforge/scripts/battle-trial-assets.test.ts` | test | 保留 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 保留当前职责及调用。版本、八维与复核边界见原路径索引。 |
| `packages/reforge/scripts/battle-trial-host.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | 按宿主职责命名，直接读取 frames 业务状态，按钮不存在产生明确错误。 |
| `packages/reforge/scripts/battle-trial-session.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | 专测名按试打会话和正式准备命名，舍弃同时指称两 caller 实际仅跑其一的旧标题。 |
| `packages/reforge/scripts/battle-trial-workflow.test.ts` | test | 保留 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 保留当前职责及调用。版本、八维与复核边界见原路径索引。 |
| `packages/reforge/src/__tests__/battle-finalization-reliability/battle-finalization-host-harness.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | foeWith 表达只覆盖对手属性，pumpUntilSettled 表达按帧驱动至操作落定。 |
| `packages/reforge/src/__tests__/battle-host-fixture.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | 音效、工程场景和配乐从两个位置布尔值改命名参数；调用者体现具体意图。 |
| `packages/reforge/src/__tests__/battle-workflows/catalog.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 实际工作流使用的合法战斗 catalog。内容经真实校验，明确不外推浏览器音频。 |
| `packages/reforge/src/__tests__/battle-workflows/controlled-io.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | 按受控外部 IO 工作界面聚合，命名指出具体返回对象和实际 side effect。 |
| `packages/reforge/src/__tests__/battle-workflows/last-action.typecheck.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 独立 Extract 联合分支检查目标和实际伤害类型，类型错误由 tsc 识别。 |
| `packages/reforge/src/__tests__/battle-workflows/session-driver.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 共用真实会话输入与终态读出，校验毒定义；按 owner 驱动键集和时间，不替代业务。 |
| `packages/reforge/src/battle-trial-assets.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 实际项目登记、MIDI 字节、曲目与音色库的读取路径、静音对照与版本漂移。以快照后的实际关闭观察资源所有权。 |
| `packages/reforge/src/battle-trial-assets.ts` | product | 保留 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 保留当前职责及调用。版本、八维与复核边界见原路径索引。 |
| `packages/reforge/src/battle-trial-config.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 按合法试打配置与字段路径检查资源、成员、装备及数组中间非法例；正反向输入独立。 |
| `packages/reforge/src/battle-trial-config.ts` | product | 保留 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 保留当前职责及调用。版本、八维与复核边界见原路径索引。 |
| `packages/reforge/src/battle-trial-host.lifecycle.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 真实胜利结果、取消后重开、读锁后拒绝／取消时的位图释放。宿主端口精确断言。 |
| `packages/reforge/src/battle-trial-host.ts` | product | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 读锁最后校验抛错或取消时都释放已解码图像，真实宿主红例后修；清理由单一试打 owner 持有。 |
| `packages/reforge/src/battle-trial-issues.test.ts` | test | 已验证 | [留审复核](../cards/QUALITY-REFORGE-BATTLE-1.md#合并后的留审复核) | 承接试打诊断的五个用例，按实际路径、级别及错误文本核正反控。 |
| `packages/reforge/src/battle-trial-party-preview.test.ts` | test | 已验证 | [留审复核](../cards/QUALITY-REFORGE-BATTLE-1.md#合并后的留审复核) | 承接队伍预览两例，用真实初始装备证明脱装失去授技，核三档池和共用输入隔离。 |
| `packages/reforge/src/battle-trial-prepare.ts` | product | 保留 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 保留当前职责及调用。版本、八维与复核边界见原路径索引。 |
| `packages/reforge/src/battle-trial-session.ts` | product | 保留 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 保留当前职责及调用。版本、八维与复核边界见原路径索引。 |
| `packages/reforge/src/battle-trial-snapshot.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 合法路径上普通错误和 abort 的相邻区别，处理迟到字节；精准取回缓存文本与 JSON。 |
| `packages/reforge/src/battle/battle-action-presentation-scheduler.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | 按帧时钟、队列节拍、脚本生命周期各自消费归组；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-action-presentation-scheduler.ts` | product | 保留 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 保留当前职责及调用。版本、八维与复核边界见原路径索引。 |
| `packages/reforge/src/battle/battle-anim.attack-all.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 公开构建函数给多敌不同偏移，核受击与归位，去重复静音轴。 |
| `packages/reforge/src/battle/battle-anim.cooperative-cast.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 合法参与者、目标与手动画帧，正向核等待节拍。反控区分编队中的实际施法者。 |
| `packages/reforge/src/battle/battle-anim.enemy-cast.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 从真实敌人底锚核攻击段、零 FIRE 延迟及群攻落点。 |
| `packages/reforge/src/battle/battle-anim.player-cast.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 以合法火焰帧及敌我位置构造时间线，核目标槽、底锚与色偏字段。 |
| `packages/reforge/src/battle/battle-anim.summon.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 核两段登场、槽位闲站相位与色调，以及召唤中的飘字和受击位移。 |
| `packages/reforge/src/battle/battle-anim.ts` | product | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | 统一施法展开、攻友复位默认和投掷产物字段。 |
| `packages/reforge/src/battle/battle-casualty-presentation.ts` | product | 保留 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 保留当前职责及调用。版本、八维与复核边界见原路径索引。 |
| `packages/reforge/src/battle/battle-casualty.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | 改正触发源、守护阈值和毒扣血说明，负攻假反例改为真实队友动作；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-command-selection.lists-and-targets.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 合法槽位、动作提交和取消回退；范围、魔法费用与消费的生产职责各自核。 |
| `packages/reforge/src/battle/battle-command-selection.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | 按按键先后和真实 action 对象断言；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-command-selection.ts` | product | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 同帧取消优先经真实会话红绿；相位派发按菜单、列表和目标的职责分段。 |
| `packages/reforge/src/battle/battle-core.equivalent-status.test.ts` | test | 保留 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 保留当前职责及调用。版本、八维与复核边界见原路径索引。 |
| `packages/reforge/src/battle/battle-core.lifecycle.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 容量和真实结束状态的边界；只为特定规则提供可达前态。 |
| `packages/reforge/src/battle/battle-core.rng-order.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | 引用当前 PAL 灯笼敌定义，去手抄统计；按毒与命中持久生命周期分开；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-core.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | 核心回合、敌决策、施法、物品、投掷、毒与指令效果选用独立文件名；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-core.ts` | product | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | 消除目标被动函数无用 view/rng，区分初始化和派生分身。 |
| `packages/reforge/src/battle/battle-enemy-confused.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | 分支入口与敌槽所有权均按现用名字和有界重抽说明；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-enemy-decisions.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 遵循合法 AI 周期条件、目标规则并核固定随机选择输出。 |
| `packages/reforge/src/battle/battle-enemy-effects.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 合法定义和命中目标保证召唤受生命值边界控制；独立观察实际状态。 |
| `packages/reforge/src/battle/battle-enemy-spells.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 真实受击对象与精确 HP 阈值，已用阈值单点反控。 |
| `packages/reforge/src/battle/battle-entry-presentation.ts` | product | 保留 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 保留当前职责及调用。版本、八维与复核边界见原路径索引。 |
| `packages/reforge/src/battle/battle-finalization.world-result.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | 修正旧迁移卡和重复断言宣称，装配失败复原浏览器；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-fire-readiness.test.ts` | test | 已验证 | [留审复核](../cards/QUALITY-REFORGE-BATTLE-1.md#合并后的留审复核) | 迁入敌施法四条 FIRE 来源，移除 hook fallback 时只触发相应用例。原玩家、合击、敌方覆写和实读覆盖保留。 |
| `packages/reforge/src/battle/battle-host.finalization.test.ts` | test | 保留 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 保留当前职责及调用。版本、八维与复核边界见原路径索引。 |
| `packages/reforge/src/battle/battle-host.test.ts` | test | 保留 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 保留当前职责及调用。版本、八维与复核边界见原路径索引。 |
| `packages/reforge/src/battle/battle-host.ts` | product | 保留 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 保留当前职责及调用。版本、八维与复核边界见原路径索引。 |
| `packages/reforge/src/battle/battle-icon-color.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 独立索引色样本与明确灰阶／偏移，反控变更给定像素即红。 |
| `packages/reforge/src/battle/battle-last-action.ts` | product | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 业务分型继续服务规则与演出，移除仅包内的未读类型；目标和伤害字段用 tsc 独立断言。 |
| `packages/reforge/src/battle/battle-launch-preparation.assets.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 登记的遭遇／默认配乐互斥，场地效果、背景与投掷资产通过真实准备读取。 |
| `packages/reforge/src/battle/battle-launch-preparation.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 承接旧错误分类，保留库存快照、限域准备顺序和故障的分离判据。 |
| `packages/reforge/src/battle/battle-launch-preparation.ts` | product | 保留 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 保留当前职责及调用。版本、八维与复核边界见原路径索引。 |
| `packages/reforge/src/battle/battle-off-magic.ts` | product | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | activeFrames 区别于末尾保持和实际总帧。 |
| `packages/reforge/src/battle/battle-player-input.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 真实 buildWorld 与 createBattlePlayers 的装备、技能、关系及显式状态在独立快照验证。 |
| `packages/reforge/src/battle/battle-player-input.ts` | product | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | 角色模板/实例、技能列表和守护关系统一通过真实输入目的命名。 |
| `packages/reforge/src/battle/battle-player-recovery.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 复活函数独立处理上限 9 和 10 的倒下队员，验证十分一向下取整。 |
| `packages/reforge/src/battle/battle-positions.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 以 SDLPal 表核固定坐标。错误限制队伍上限时指定反例失败。 |
| `packages/reforge/src/battle/battle-positions.ts` | product | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 按原始坐标与实际敌槽核注释，保留锚点轴、越界钳制及平台坐标正例。 |
| `packages/reforge/src/battle/battle-result.ts` | product | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 获批退役四个无生产消费者的函数；结果联合类型与会话、脚本的真实处理保留。 |
| `packages/reforge/src/battle/battle-round-effects.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 真实回合观察毒伤、授物、装备恢复体力／真气和封顶。 |
| `packages/reforge/src/battle/battle-session.action-flows.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | 按纯操作、物攻、仙术、物品、毒画面分出职责和真实像素标记；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-session.assembly.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 正常会话先装好两员。每例只变一个长度或未登记定义，逐个断言固定错误。 |
| `packages/reforge/src/battle/battle-session.choreography.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 合法目标和真实执行指令。取消后不再重派声音经关闭守卫反控，非法重复终态走真实校验。 |
| `packages/reforge/src/battle/battle-session.round-flows.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | F 验真实攻击与单轮次数；R 用死亡与存活敌的不同 ID 证实目标替换。 |
| `packages/reforge/src/battle/battle-session.round-outcomes.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 真输入驱动毒、逃跑与物品，零额外输入取得胜败、战果准确且不准备额外回合。 |
| `packages/reforge/src/battle/battle-session.script-flows.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | 场景动作、跨回合和取消的检验入口直接对应声明；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-session.selection-flows.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | 列表可用性、光标、取消和动作实际提交分别命名；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-session.terminal-flows.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 真实三类结算页、明确逃跑后声音、终止与对象写回拷贝，不靠伪造的重复经验页。 |
| `packages/reforge/src/battle/battle-session.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | 按回合音、敌钩子、退场、外观、旁白和敌伤演出拆出，普通逃 16 帧后兑现；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-session.ts` | product | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | 主控制器仍串联相位，读取按准备、动作、终结、写回定位。 |
| `packages/reforge/src/battle/battle-session.writeback-flows.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | 说明独立世界写入，与相邻实际奖励按职责分工；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-settlement-presentation.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 用真实可能的奖励、隐藏成长和习得序列验证时钟、接受键和终态。 |
| `packages/reforge/src/battle/battle-settlement-presentation.ts` | product | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 结算页时间与退场由单一对象维护；世界与试打的不同交接约束由真实画页帧判别。 |
| `packages/reforge/src/battle/battle-settlement-render.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 真实 drawSettlementScreen 与独立布局坐标，文字、语义着色和数字图集同一页观察。 |
| `packages/reforge/src/battle/battle-settlement-screens.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 真实 buildSettlementScreens 的合法成长和习得，按原角色次序和空输入核页序。 |
| `packages/reforge/src/battle/battle-sprite-readiness.test.ts` | test | 已验证 | [留审复核](../cards/QUALITY-REFORGE-BATTLE-1.md#合并后的留审复核) | 正常建队、内容校验、资源解析和真实解码。完整依赖与像素用实际输出裁定，旧四用例逐项迁移或合并。 |
| `packages/reforge/src/battle/battle-sprite-readiness.ts` | product | 保留 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 保留当前职责及调用。版本、八维与复核边界见原路径索引。 |
| `packages/reforge/src/battle/battle-steal.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 合法行动、正负结果与独立的库存观测。 |
| `packages/reforge/src/battle/battle-turn-readiness.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | 用构造 API 和可见运行结果替换旧的裸接口伪造；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-turn-readiness.ts` | product | 保留 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 保留当前职责及调用。版本、八维与复核边界见原路径索引。 |
| `packages/reforge/src/battle/battle-ui.command-layout.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 捕获真实绘制入口派发的矩形、文字位置和颜色、图集游标及选中态。 |
| `packages/reforge/src/battle/battle-ui.status-portraits.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 核阵亡与中毒头像生成、已声明状态字的绘制和省略状态。 |
| `packages/reforge/src/battle/battle-ui.ts` | product | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 明确职责与坐标；删内部宽度回传、未读 roleId 和固定色偏参数，实际绘制均有独立观测。 |
| `packages/reforge/src/battle/battle-world-result.ts` | product | 保留 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 保留当前职责及调用。版本、八维与复核边界见原路径索引。 |
| `packages/reforge/src/battle/enemy-closure.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 直接观察变身、召唤、周期及默认自指的投影，合法配置与显式缺键分开。 |
| `packages/reforge/src/battle/enemy-closure.ts` | product | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | collectBattleEnemyDependencies 表达确切产物，actions 使用 yield 支持逐条推导而非拷贝全树。 |
| `packages/reforge/src/battle/enemy-hook-runtime.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 真实两个权重边界、零抽样路径以及非初始游标重启；隔离故障回退。 |
| `packages/reforge/src/battle/enemy-hook-runtime.ts` | product | 保留 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 保留当前职责及调用。版本、八维与复核边界见原路径索引。 |
| `packages/reforge/src/battle/pal-cure-status-corrections.test.ts` | test | 保留 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 保留当前职责及调用。版本、八维与复核边界见原路径索引。 |
| `packages/reforge/src/battle/present-battle.composition.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 在 drawImage 调用时读取 alpha 和平滑状态；单独核 scale 指令与状态复原。 |
| `packages/reforge/src/battle/present-battle.test.ts` | test | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 使用真实合成入口，按绘制内容核顺序与恢复状态。现行旧淡出实现另保留留审。 |
| `packages/reforge/src/battle/present-battle.ts` | product | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | 敌我分组、深度排序与填充画布保持普通调用路径。 |
| `packages/reforge/src/battle/settlement.ts` | product | 已验证 | [逐文件八维与判据](../cards/QUALITY-REFORGE-BATTLE-1.md#逐文件裁定) | 消除重复标注与无效常量防御；按真实成长和画面指令分别验证页序及数值布局。 |
| `packages/reforge/src/__tests__/runtime-shell/audio-host.ts` | fixture | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 配套升级后仍用外部音频端口替身，按安装版本识别处理器请求。 |
| `packages/reforge/src/assets.ts` | product | 已验证 | [Q2 后逐文件复审](../cards/QUALITY-REFORGE-PRESENTATION-1.md#q2-后音频复审) | 标准色彩 JSON 对非法根给出领域错误。两种公开解码由编辑器真实读/写及命名帧路径消费。 |
| `packages/reforge/src/audio/bgm.dispose.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/audio/bgm.runtime-boundaries.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 全文八维及相关调用、输入、命名和测试合同见逐路径证据。 |
| `packages/reforge/src/audio/bgm.test.ts` | test | 已验证 | [回溯整改](../cards/QUALITY-POST-GAME-ACCEPTANCE-AUDIT-1.md#扩查结果与本轮整改) | 排尽播放续体再核唯一现行曲目。取消守卫移除只触发指定新断言。 |
| `packages/reforge/src/audio/midi-preview.lifecycle-boundaries.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 全文八维及相关调用、输入、命名和测试合同见逐路径证据。 |
| `packages/reforge/src/audio/midi-preview.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/audio/bgm.browser-runtime.test.ts` | test | 已验证 | [Q2 后逐文件复审](../cards/QUALITY-REFORGE-PRESENTATION-1.md#q2-后音频复审) | 从真实 BGM 工厂观察 WorkletSynthesizer 与浏览器上下文先后释放，区分就绪和在途。 |
| `packages/reforge/src/__tests__/browser-midi-fixture.ts` | fixture | 已验证 | [Q2 后逐文件复审](../cards/QUALITY-REFORGE-PRESENTATION-1.md#q2-后音频复审) | 共用合法 MIDI/RIFF 边界与浏览器端口替身，正例和受控取消互不依赖。 |
| `packages/reforge/src/audio/midi-preview.ts` | product | 已验证 | [配套升级与真实退出](../cards/QUALITY-REFORGE-PRESENTATION-1.md#spessasynth-配套升级与真实退出) | 同页两次真实试听均发声，分别销毁 Worklet 后关闭上下文，窗口监听残留由 2 降为 0。 |
| `packages/reforge/src/audio/sfx-readiness.collections.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 全文八维及相关调用、输入、命名和测试合同见逐路径证据。 |
| `packages/reforge/src/audio/sfx-readiness.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 全文八维及相关调用、输入、命名和测试合同见逐路径证据。 |
| `packages/reforge/src/audio/sfx-readiness.ts` | product | 已验证 | [Q2 后逐文件复审](../cards/QUALITY-REFORGE-PRESENTATION-1.md#q2-后音频复审) | 消费实际活动页，保留 canonical 脚本根。真实预检恢复入口与合法命名默认页都有判别回归。 |
| `packages/reforge/src/audio/sfx.staged-failures.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 全文八维及相关调用、输入、命名和测试合同见逐路径证据。 |
| `packages/reforge/src/audio/sfx.test.ts` | test | 已验证 | [合入后复审](../cards/QUALITY-POST-GAME-ACCEPTANCE-AUDIT-1.md#q2-合入后的文件收口) | 非法解码预算的错误、零浏览器分配及零资产访问有直接反例。 |
| `packages/reforge/src/audio/sfx.ts` | product | 已验证 | [合入后复审](../cards/QUALITY-POST-GAME-ACCEPTANCE-AUDIT-1.md#q2-合入后的文件收口) | 无效解码预算先拒绝，默认浏览器上下文无分配。 |
| `packages/reforge/src/audio/spessa-browser-runtime.ts` | product | 已验证 | [配套升级与真实退出](../cards/QUALITY-REFORGE-PRESENTATION-1.md#spessasynth-配套升级与真实退出) | 试打和试听共用初始化与失败清理。请求按安装版本隔离旧处理器缓存，成功后将合成器交回调用方。 |
| `packages/reforge/src/dialog/dialog-box.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 全文八维及相关调用、输入、命名和测试合同见逐路径证据。 |
| `packages/reforge/src/dialog/layout.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 全文八维及相关调用、输入、命名和测试合同见逐路径证据。 |
| `packages/reforge/src/dialog/layout.ts` | product | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 实际字模宽度逐字折行，保留源行、显式空行和缩进。 |
| `packages/reforge/src/dialog/narration-scroll.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 全文八维及相关调用、输入、命名和测试合同见逐路径证据。 |
| `packages/reforge/src/dialog/narration-scroll.ts` | product | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 全文八维及相关调用、输入、命名和测试合同见逐路径证据。 |
| `packages/reforge/src/dialog/dialog-box.slot-ownership.test.ts` | test | 已验证 | [Q2 后逐文件复审](../cards/QUALITY-REFORGE-PRESENTATION-1.md#q2-后音频复审) | 原槽位行为由实际 DialogBox 承接。默认和显式槽、同槽覆盖、异槽保留以绘制状态验证。 |
| `packages/reforge/src/engine-chrome/assets/dialog-icons-raw.json` | generated | 保留 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 与 DATA.MKF 固定段 282 字节逐项相等；仅验生成物及运行消费合同。 |
| `packages/reforge/src/engine-chrome/registry.lifecycle.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/engine-chrome/registry.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 全文八维及相关调用、输入、命名和测试合同见逐路径证据。 |
| `packages/reforge/src/engine-chrome/registry.ts` | product | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 全文八维及相关调用、输入、命名和测试合同见逐路径证据。 |
| `packages/reforge/src/gameplay-clock.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/gameplay-clock.ts` | product | 已验证 | [合入后复审](../cards/QUALITY-POST-GAME-ACCEPTANCE-AUDIT-1.md#q2-合入后的文件收口) | 核生产帧会话首步消费等待毫秒；冻结、回退与后续步长合同保留。 |
| `packages/reforge/src/input.keyboard-boundaries.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 全文八维及相关调用、输入、命名和测试合同见逐路径证据。 |
| `packages/reforge/src/input.ts` | product | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 全文八维及相关调用、输入、命名和测试合同见逐路径证据。 |
| `packages/reforge/src/menu/item-list.ts` | product | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 全文八维及相关调用、输入、命名和测试合同见逐路径证据。 |
| `packages/reforge/src/menu/item-use-session.test.ts` | test | 已验证 | [合入后复审](../cards/QUALITY-POST-GAME-ACCEPTANCE-AUDIT-1.md#q2-合入后的文件收口) | 双实例同时在途的独立取消和占位释放；原发布范围经字节同一检查。 |
| `packages/reforge/src/menu/item-use-session.ts` | product | 保留 | [回溯整改](../cards/QUALITY-POST-GAME-ACCEPTANCE-AUDIT-1.md#扩查结果与本轮整改) | 占位与取消权的生命周期已对账。真实菜单与隔离双实例反控支持原实现。 |
| `packages/reforge/src/menu/magic-box.ts` | product | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 全文八维及相关调用、输入、命名和测试合同见逐路径证据。 |
| `packages/reforge/src/menu/menu-box.ts` | product | 已验证 | [Q2 后逐文件复审](../cards/QUALITY-REFORGE-PRESENTATION-1.md#q2-后音频复审) | 装备槽只用 canonical 槽 ID，单位、实际画序及 Q2 数值样式来源已核。 |
| `packages/reforge/src/menu/reward-gain-queue.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 全文八维及相关调用、输入、命名和测试合同见逐路径证据。 |
| `packages/reforge/src/menu/reward-gain-queue.ts` | product | 已验证 | [Q2 后逐文件复审](../cards/QUALITY-REFORGE-PRESENTATION-1.md#q2-后音频复审) | 先后条目同属一个序列，条目交棒期间保持唯一 owner。以能覆盖旧结果的重复提交作为红例。 |
| `packages/reforge/src/menu/reward-gain.ts` | product | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 全文八维及相关调用、输入、命名和测试合同见逐路径证据。 |
| `packages/reforge/src/menu/save-browser-box.ts` | product | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 全文八维及相关调用、输入、命名和测试合同见逐路径证据。 |
| `packages/reforge/src/menu/shop-box.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/menu/shop-box.ts` | product | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 依据实际定义进入确认与绘制；合法同名购买和缺失回归独立。 |
| `packages/reforge/src/menu/system-box.ts` | product | 已验证 | [Q2 后逐文件复审](../cards/QUALITY-REFORGE-PRESENTATION-1.md#q2-后音频复审) | 系统状态和绘制各有 owner。删除从无有值的占位接线，现行开关选择及绘制由正式入口证明。 |
| `packages/reforge/src/project-loader.image-cache-binding.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 全文八维及相关调用、输入、命名和测试合同见逐路径证据。 |
| `packages/reforge/src/project-loader.reference-boundaries.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/project-loader.ts` | product | 已验证 | [执行表第 19 行](../cards/QUALITY-PAL-REIMPORT-1.md#打开与保存校验) | 读取技能与角色后才建索引，入口拒绝错误类型和重号；可选气氛缺省仍空。 |
| `packages/reforge/src/quantize.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/quantize.ts` | product | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 全文八维及相关调用、输入、命名和测试合同见逐路径证据。 |
| `packages/reforge/src/render-occlusion.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 全文八维及相关调用、输入、命名和测试合同见逐路径证据。 |
| `packages/reforge/src/render-scene.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 全文八维及相关调用、输入、命名和测试合同见逐路径证据。 |
| `packages/reforge/src/render-scene.ts` | product | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 相机和状态由游戏／编辑器宿主持有，帧绘制遇错恢复 Canvas。 |
| `packages/reforge/src/render.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 全文八维及相关调用、输入、命名和测试合同见逐路径证据。 |
| `packages/reforge/src/render.ts` | product | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 真实 Canvas 像素顺序、透明度和失败恢复，坐标与素材归属分别校验。 |
| `packages/reforge/src/sprite-anim.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 全文八维及相关调用、输入、命名和测试合同见逐路径证据。 |
| `packages/reforge/src/sprite-anim.ts` | product | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 全文八维及相关调用、输入、命名和测试合同见逐路径证据。 |
| `packages/reforge/src/startup-entry.test.ts` | test | 已验证 | [Q2 后逐文件复审](../cards/QUALITY-REFORGE-PRESENTATION-1.md#q2-后音频复审) | 保留四个入口／查询合同，intro 判据迁真实宿主。选新局播放、带 intro 的直达和标题读档走实际启动路由。 |
| `packages/reforge/src/startup-entry.ts` | product | 已验证 | [Q2 后逐文件复审](../cards/QUALITY-REFORGE-PRESENTATION-1.md#q2-后音频复审) | 保留真实清单、默认入口和直达优先级。intro 归标题确认分支，退役测试用路由枚举。 |
| `packages/reforge/src/text/glyph.ts` | product | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 字形实例隔离跨字库缓存，直接像素与 BDF 字节为 oracle。 |
| `packages/reforge/src/text/palette-color.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 全文八维及相关调用、输入、命名和测试合同见逐路径证据。 |
| `packages/reforge/src/text/palette-color.ts` | product | 已验证 | [合入后复审](../cards/QUALITY-POST-GAME-ACCEPTANCE-AUDIT-1.md#q2-合入后的文件收口) | 改名准确表达三通道，按原盘核对完整固定色及绘制端。 |
| `packages/reforge/src/text/text-render.ts` | product | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 全文八维及相关调用、输入、命名和测试合同见逐路径证据。 |
| `packages/reforge/src/text/typewriter.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 全文八维及相关调用、输入、命名和测试合同见逐路径证据。 |
| `packages/reforge/src/text/typewriter.ts` | product | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 用同一 Unicode 码点计数推进实际对白，不留无消费者的判断出口。 |
| `packages/reforge/src/__tests__/asset-rle-fixtures.ts` | fixture | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 为 RLE 解码套件构造定长像素、真实 gzip 和登记摘要。输入与解码 oracle 分离，PNG 另保留真实位图路径。 |
| `packages/reforge/src/__tests__/project-loading-boundaries/startup-fixture.ts` | fixture | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 真实启动工程 fixture 只提供 manifest、raw author tables 和显式场景索引。复用既有内存 FileSource，按调用消费者范围验证。 |
| `packages/reforge/src/assets.battle-background.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/assets.battle-sprite.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/assets.effect-sprite.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/assets.gzip.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/assets.project-json.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/assets.tileset.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/assets.world-sprite.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/audio/bgm.playback-lifecycle.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/audio/bgm.runtime-availability.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/audio/midi-note-activity.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/audio/midi-preview.browser-runtime.test.ts` | test | 已验证 | [配套升级与真实退出](../cards/QUALITY-REFORGE-PRESENTATION-1.md#spessasynth-配套升级与真实退出) | 正式试听浏览器工厂锁定带版本的请求及既有初始化、失败和取消合同，移除版本参数只红指定断言。 正式预览入口补核序列器构造失败时释放、重试与关闭。 |
| `packages/reforge/src/audio/midi-preview.playback-guards.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/audio/midi-preview.track-replacement.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/audio/midi-preview.unavailable-runtime.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/audio/sfx-readiness.cancellation.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/menu/item-list.rendering.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/menu/magic-box.rendering.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/menu/menu-box.frame-rendering.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/menu/menu-box.number-and-confirm.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/menu/menu-box.status-rendering.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/menu/menu-session.panel-transitions.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/menu/reward-gain.rendering.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/menu/save-browser-box.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/menu/shop-box.rendering.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/menu/system-box.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/project-loader.admission.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 增量见[执行表第 124 行](../cards/QUALITY-PAL-REIMPORT-1.md#打开与保存校验)。 |
| `packages/reforge/src/project-loader.map-loading.test.ts` | test | 已验证 | [退役与测试迁移](../cards/QUALITY-REFORGE-PRESENTATION-1.md#地图和-midi-旧出口退役) | 两条批读合同迁到现用入口，验证乱序时的稳定地图身份、单次失败和另图成功。 |
| `packages/reforge/src/project-loader.projection.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/project-loader.scene-loading.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/project-loader.stamps.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/quantize-atlas.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/render.primitives.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/text/glyph-bdf.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/text/glyph-bitmap.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/reforge/src/text/text-render.test.ts` | test | 已验证 | [八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收) | 按实际职责承接既有专测。原路径、测试身份与独立定向原件见窗口证据。 |
| `packages/migrate/src/bake-engine-chrome.pal.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md) | 真实 CLI 六个写前拒绝各核字节，完整重建作合法对照。 |
| `packages/migrate/src/pal-item-scheme-ordinal.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md) | 三个合法输入只改变标签，精确定位物品根或孤儿。 |
| `packages/migrate/src/pal-world-sprite-layout-order.pal.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md) | 实际有效 PAL 发布对照，同一方向布局只交换键。 |
| `packages/reforge/src/dialog/dialog-box.lifecycle.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#对白关闭生命周期专测) | 原按作者命名的两条专测，按实际留显、清理和重开后的绘制位置迁移。 |
| `packages/content/src/__tests__/item-world-fixtures.ts` | test | 已验证 | [合入后复审](../cards/QUALITY-POST-GAME-ACCEPTANCE-AUDIT-1.md#q2-合入后的文件收口) | 归属物品与世界的合法夹具，默认简述与角色定义每次独立创建。 |
| `packages/content/src/battle-rewards-casualties.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 原路径 `packages/content/src/rewards.cursor-pure-wave2.test.ts` 的有效合同按职责迁移。 |
| `packages/content/src/hidden-experience.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 原路径 `packages/content/src/hidden-exp-grid.glm-o.test.ts` 的有效合同按职责迁移。 增量见[执行表第 81 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#经验与战场装备)。 增量见[执行表第 112 行](../cards/QUALITY-PAL-REIMPORT-1.md#成长边界)。 |
| `packages/content/src/item-equipment-effects.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 原路径 `packages/content/src/item.derived.background.test.ts` 的有效合同按职责迁移。 |
| `packages/content/src/item-inventory-equipment.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 原路径 `packages/content/src/item.inventory.background.test.ts` 的有效合同按职责迁移。 |
| `packages/content/src/item-ownership-and-resources.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 原路径 `packages/content/src/item.ownership.background.test.ts` 的有效合同按职责迁移。 |
| `packages/content/src/item-resource-pool.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 原路径 `packages/content/src/item.cursor-pure-wave2.test.ts` 的有效合同按职责迁移。 |
| `packages/content/src/item-world-effects.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 原路径 `packages/content/src/item-effects.glm-o.test.ts` 的有效合同按职责迁移。 增量见[执行表第 115 行](../cards/QUALITY-PAL-REIMPORT-1.md#成长边界)。 |
| `packages/content/src/item-world-external-use.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 原路径 `packages/content/src/item.external.background.test.ts` 的有效合同按职责迁移。 |
| `packages/content/src/item-world-preflight.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 原路径 `packages/content/src/item.preflight.background.test.ts` 的有效合同按职责迁移。 |
| `packages/content/src/level-growth.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 原路径 `packages/content/src/rewards-lifecycle.glm-o.test.ts` 的有效合同按职责迁移。 增量见[执行表第 80 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#经验与战场装备)。 |
| `packages/migrate/package.json` | product | 保留 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 实际 tsx、Unit/PAL 入口，以及 CI scope。 |
| `packages/migrate/scripts/audit-project-maps.mts` | product | 保留 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 真实命令并与独立计数对照。 |
| `packages/migrate/scripts/bake-assets.mts` | product | 已验证 | [逐文件证据](../cards/MIGRATION-CHROME-BAKE-PREFLIGHT-1.md) | 输入或完整性校验失败、链接输出均写前拒绝；隔离成功逐字节重建。 |
| `packages/migrate/scripts/generate-project-battle-placeholders.mts` | product | 已验证 | [输出所有权](../cards/MIGRATION-BATTLE-PLACEHOLDER-OUTPUT-OWNERSHIP-1.md) | 两目标写前预检。目录和文件链接先红后绿，正常输出与跟踪字节一致。 |
| `packages/migrate/src/battle-placeholder-generator.test.ts` | test | 已验证 | [输出所有权](../cards/MIGRATION-BATTLE-PLACEHOLDER-OUTPUT-OWNERSHIP-1.md) | 真实命令分别核第二目的地目录或文件链接、第一目标未变及两份正常产物。 |
| `packages/migrate/src/preview-fbp.test.ts` | test | 已验证 | [输出所有权](../cards/MIGRATION-BATTLE-PLACEHOLDER-OUTPUT-OWNERSHIP-1.md) | 真实命令的缺省目标链接反例和两种正常目标的像素正控。 |
| `packages/migrate/src/__tests__/migration-cli-fixture.ts` | test | 已验证 | [输出所有权](../cards/MIGRATION-BATTLE-PLACEHOLDER-OUTPUT-OWNERSHIP-1.md) | 两处维护工具专测共用真实 tsx 入口、独立目录与退出状态，无产品调用。 |
| `packages/migrate/scripts/migrate-content.mts` | product | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 子进程真入口。发布由既有 PAL 隔离测试覆盖。 增量见[执行表第 187 行](../cards/QUALITY-PAL-REIMPORT-1.md#资源读取和发布)。 |
| `packages/migrate/scripts/preview-fbp.mts` | product | 已验证 | [输出所有权](../cards/MIGRATION-BATTLE-PLACEHOLDER-OUTPUT-OWNERSHIP-1.md) | 缺省输出拒绝链接，缺省及显式目的地的实像素通过。 |
| `packages/migrate/src/__tests__/item-scheme-fixtures.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 为物品选择分支专测构造合法且独立的类型化输入，输出由实际图入口及固定地址集合验证。 |
| `packages/migrate/src/__tests__/pal-asset-fixtures.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 真 `validateAssetCatalog` 加独立 bytes/sha + 唯一 ID。 增量见[执行表第 126 行](../cards/QUALITY-PAL-REIMPORT-1.md#资源读取和发布)。 |
| `packages/migrate/src/__tests__/pal-casualty-fixture.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 原路径 `packages/migrate/src/__tests__/coverage-wave2/f-casualty-overlays.ts` 的有效合同按职责迁移。 |
| `packages/migrate/src/__tests__/pal-source-fixtures.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 原路径 `packages/migrate/src/__tests__/pure-migration-fixtures.ts` 的有效合同按职责迁移。 |
| `packages/migrate/src/bake-indexed-rgba.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 1 与 255 都变成不透明；透明与黑区分。 |
| `packages/migrate/src/bake-indexed-rgba.ts` | product | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 颜色、alpha=1/255、透明、缺索引分开。 |
| `packages/migrate/src/engine-chrome-assets.test.ts` | test | 保留 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 增删、改名、字节漂移改变固定结果。 |
| `packages/migrate/src/index.ts` | product | 保留 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 已查禁用旧符号与实际三路径。 |
| `packages/migrate/src/migrate-content-cli.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 原路径 `packages/migrate/src/migrate-content-script.kimi-r1.test.ts` 的有效合同按职责迁移。 |
| `packages/migrate/src/migration-plan.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 完整 conflict path、动作与讲述目标，清理假绿 obsolete schema；45局部零诊断。 |
| `packages/migrate/src/migration-write-plan.publication.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 原路径 `packages/migrate/src/migration-write-plan.test.ts` 的有效合同按职责迁移。 增量见[执行表第 140 行](../cards/QUALITY-PAL-REIMPORT-1.md#托管输入归属)。 |
| `packages/migrate/src/migration-write-plan.ts` | product | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 邻近验实际 target/hash/排序，真实事务执行另验。 增量见[执行表第 141 行](../cards/QUALITY-PAL-REIMPORT-1.md#托管输入归属)。 |
| `packages/migrate/src/pal-assets-paths.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | out-of-bound path/预检目录/after write/replacement inode 不会被删。 增量见[执行表第 145 行](../cards/QUALITY-PAL-REIMPORT-1.md#资源读取和发布)。 |
| `packages/migrate/src/pal-assets.backgrounds.test.ts` | test | 保留 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 每一非法形状独立，52 精确 ID/字节。 |
| `packages/migrate/src/pal-assets.items.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 顺序反转与精确库目标，原6类bad保留。 增量见[执行表第 146 行](../cards/QUALITY-PAL-REIMPORT-1.md#资源读取和发布)。 |
| `packages/migrate/src/pal-assets.ownership.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 不同源颜色排除串写、两路+接管、精确 preflight，并保留写点观察。 增量见[执行表第 147 行](../cards/QUALITY-PAL-REIMPORT-1.md#资源读取和发布)。 |
| `packages/migrate/src/pal-assets.palette.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 首尾正色及各数值类型、shape 反例；合成378结果 exact。 增量见[执行表第 148 行](../cards/QUALITY-PAL-REIMPORT-1.md#资源读取和发布)。 |
| `packages/migrate/src/pal-assets.portraits.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 002与089来源及首尾编号、正负边界。 增量见[执行表第 149 行](../cards/QUALITY-PAL-REIMPORT-1.md#资源读取和发布)。 |
| `packages/migrate/src/pal-assets.retirements.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 异长与等长异内容、复用路径、多旧 alias、真实三非迁移类型。 增量见[执行表第 150 行](../cards/QUALITY-PAL-REIMPORT-1.md#资源读取和发布)。 |
| `packages/migrate/src/pal-assets.sound-closure.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 两独立重复、仅额外变体、完整尺寸和头部错误。 增量见[执行表第 151 行](../cards/QUALITY-PAL-REIMPORT-1.md#资源读取和发布)。 |
| `packages/migrate/src/pal-assets.sound-metadata.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 2非空/0非空精确 report；shape, size, off-by-one, flag 各失败见证。 增量见[执行表第 152 行](../cards/QUALITY-PAL-REIMPORT-1.md#资源读取和发布)。 |
| `packages/migrate/src/pal-authored-overlays.boundaries.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 第二位有消息、源顺序反转、父字段与两实参未改、返回对象隔离。 增量见[执行表第 153 行](../cards/QUALITY-PAL-REIMPORT-1.md#发布约束与角色)。 |
| `packages/migrate/src/pal-authored-overlays.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 固定完整产物与差异文本，确切原因，覆盖缺项/漂移并加上源对象快照。 增量见[执行表第 154 行](../cards/QUALITY-PAL-REIMPORT-1.md#发布约束与角色)。 |
| `packages/migrate/src/pal-authored-overlays.ts` | product | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 单条/多条效果标识、真原盘提示和重放。 增量见[执行表第 155 行](../cards/QUALITY-PAL-REIMPORT-1.md#发布约束与角色)。 |
| `packages/migrate/src/pal-battle-sprites.ts` | product | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 两段端点、连续边界与原 6 角色回归。 |
| `packages/migrate/src/pal-casualty-overlay.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 原路径 `packages/migrate/src/pal-casualty-scripts.wave2.test.ts` 的有效合同按职责迁移。 增量见[执行表第 156 行](../cards/QUALITY-PAL-REIMPORT-1.md#发布约束与角色)。 |
| `packages/migrate/src/pal-casualty-scripts.pal.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 实际原盘四条伤亡命令、具名角色与发布结构，和纯句法及作者覆盖测试各有独立输入。 增量见[执行表第 157 行](../cards/QUALITY-PAL-REIMPORT-1.md#发布约束与角色)。 |
| `packages/migrate/src/pal-casualty-scripts.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 精确完整输出；明确合法 redraw、其余六个定向坏形状，未知 opcode 重复去除。 增量见[执行表第 158 行](../cards/QUALITY-PAL-REIMPORT-1.md#发布约束与角色)。 |
| `packages/migrate/src/pal-casualty-scripts.ts` | product | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 短输入错误仍由原残余 suite 拿正式错误，PAL 真实 C 等价证据连到结构层。 |
| `packages/migrate/src/pal-content-supply-io.pal.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 13例确切实际路径 ENOENT 或缺295帧源诊断，避免错原因绿灯。 |
| `packages/migrate/src/pal-content-supply-io.ts` | product | 保留 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 真实 guard 和 PAL 只读。 |
| `packages/migrate/src/pal-content-supply.pal.test.ts` | test | 已验证 | [回溯整改](../cards/QUALITY-POST-GAME-ACCEPTANCE-AUDIT-1.md#扩查结果与本轮整改) | 全量内存来源摘要与独立基线快照，保留合法发布与错误轴。 |
| `packages/migrate/src/pal-content-supply.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 原路径 `packages/migrate/src/pal-content-supply.glm-o.test.ts` 的有效合同按职责迁移。 增量见[执行表第 159 行](../cards/QUALITY-PAL-REIMPORT-1.md#发布约束与角色)。 |
| `packages/migrate/src/pal-content-supply.ts` | product | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 真实隔离回放；同实体/tileset/无 sprite 都有独立验证。 增量见[执行表第 160 行](../cards/QUALITY-PAL-REIMPORT-1.md#发布约束与角色)。 |
| `packages/migrate/src/pal-current-publication.asset-preconditions.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 原路径 `packages/migrate/src/pal-current-publication.glm-next-wave.test.ts` 的有效合同按职责迁移。 |
| `packages/migrate/src/pal-current-publication.equipment.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 原路径 `packages/migrate/src/pal-content-supply.glm-o.test.ts` 的有效合同按职责迁移。 增量见[执行表第 161 行](../cards/QUALITY-PAL-REIMPORT-1.md#发布约束与角色)。 |
| `packages/migrate/src/pal-frame-animation-input.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 原路径 `packages/migrate/src/pal-assets-loaders.kimi-r1.test.ts` 的有效合同按职责迁移。 增量见[执行表第 165 行](../cards/QUALITY-PAL-REIMPORT-1.md#资源读取和发布)。 |
| `packages/migrate/src/pal-inparty-actor-id-invariant.pal.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 独立 scene/stage/command 地址及四个固定 ID，能辨正文漂移。 |
| `packages/migrate/src/pal-inparty-actor-id-invariant.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 两个确认臂、嵌套条件、setParty 过滤，两个带位置信息的拒绝。 |
| `packages/migrate/src/pal-inparty-actor-id-invariant.ts` | product | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 法定正负输入与基线/项目实证。 |
| `packages/migrate/src/pal-item-message-source.pal.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 炼蛊皿五配方和灵葫九档固定独立期望、失败原文精确。 |
| `packages/migrate/src/pal-item-message-source.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 23 项通过，覆盖依序奖励、配方、缺命令/漂移/重复等。 增量见[执行表第 168 行](../cards/QUALITY-PAL-REIMPORT-1.md#发布约束与角色)。 |
| `packages/migrate/src/pal-item-message-source.ts` | product | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 原盘两件 + 合成 SP 地址/缺分支/特殊标签拒绝。 增量见[执行表第 169 行](../cards/QUALITY-PAL-REIMPORT-1.md#发布约束与角色)。 |
| `packages/migrate/src/pal-item-scheme-labels.boundaries.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 完整路径/两个不同 item、同节点去重。 |
| `packages/migrate/src/pal-item-scheme-labels.selection-paths.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 原路径 `packages/migrate/src/pal-item-scheme-labels.kimi-r1.test.ts` 的有效合同按职责迁移。 |
| `packages/migrate/src/pal-manifest.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 入口、角色、钱、背包、开场精确，验证可选角色不串实例。 增量见[执行表第 170 行](../cards/QUALITY-PAL-REIMPORT-1.md#发布约束与角色)。 |
| `packages/migrate/src/pal-manifest.ts` | product | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 真实启动验证、缺资源、错误类型、跨实例。 增量见[执行表第 171 行](../cards/QUALITY-PAL-REIMPORT-1.md#发布约束与角色)。 |
| `packages/migrate/src/pal-map-name-boundary.test.ts` | test | 保留 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 断言实际三消费者字面边界和跨包反向依赖；人为动态构造字符串不是这项证据。 |
| `packages/migrate/src/pal-map-names.pal.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 独立实际物理编号/已考据名集合，精确两条动态操作数与固定命名代表。去掉 equality 已含的子集断言。 |
| `packages/migrate/src/pal-map-names.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 固定六名称、四种拒绝输入，独立期望与真实 caller 验证各自边界。 |
| `packages/migrate/src/pal-map-names.ts` | product | 保留 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 单测固定名称、两个兜底和非法域。PAL 全量测试与源地图集对账。 |
| `packages/migrate/src/pal-player-battle-sprite-ids.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 原路径 `packages/migrate/src/pal-battle-sprites.glm-runtime-resource.test.ts` 的有效合同按职责迁移。 |
| `packages/migrate/src/pal-role-mapping.pal.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 逐角色 battleSprite 精确断言取代正则。错资源/旧号多义与单测证据排重。 |
| `packages/migrate/src/pal-role-mapping.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 输出对象独立固定，exp/magic 变动证明无共享，错误资源与多义精确。 |
| `packages/migrate/src/pal-role-mapping.ts` | product | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 单测精确对象和错误，真实 PAL+demo 证据。 |
| `packages/migrate/src/pal-scene-index.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 固定目录、完整 path、重复标题增长、同名/同路径不同 id 拒绝。作者可改的对照保留。 |
| `packages/migrate/src/pal-scene-index.ts` | product | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 归属的同名同路径/不同 id 反例区别缺项与显示名。 |
| `packages/migrate/src/pal-shop-projection.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 原路径 `packages/migrate/src/pal-derived-content.test.ts` 的有效合同按职责迁移。 |
| `packages/migrate/src/pal-shop-projection.ts` | product | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 原路径 `packages/migrate/src/pal-derived-content.ts` 的有效合同按职责迁移。 |
| `packages/migrate/src/pal-sound-assets.pal.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 原路径 `packages/migrate/src/pal-assets.test.ts` 的有效合同按职责迁移。 增量见[执行表第 174 行](../cards/QUALITY-PAL-REIMPORT-1.md#资源读取和发布)。 |
| `packages/migrate/src/pal-sound-assets.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | A 有、B 无、重返 A 能识别串用状态。 |
| `packages/migrate/src/pal-sound-assets.ts` | product | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 双目录隔离、缺失、错 kind。 |
| `packages/migrate/src/pal-source-types.ts` | product | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | .pal 原盘来源和真调用类型检查。 |
| `packages/migrate/src/pal-sprite-assets.pal.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 原路径 `packages/migrate/src/pal-assets.test.ts` 的有效合同按职责迁移。 增量见[执行表第 177 行](../cards/QUALITY-PAL-REIMPORT-1.md#资源读取和发布)。 |
| `packages/migrate/src/pal-sprite-loaders.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 原路径 `packages/migrate/src/pal-assets-loaders.kimi-r1.test.ts` 的有效合同按职责迁移。 增量见[执行表第 179 行](../cards/QUALITY-PAL-REIMPORT-1.md#资源读取和发布)。 |
| `packages/migrate/src/pal-static-images.pal.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 原路径 `packages/migrate/src/pal-assets.test.ts` 的有效合同按职责迁移。 增量见[执行表第 180 行](../cards/QUALITY-PAL-REIMPORT-1.md#资源读取和发布)。 |
| `packages/migrate/src/pal-store-boundary.ts` | product | 已验证 | [逐文件证据](../cards/MIGRATION-STORE-COMMAND-SCAN-RETIREMENT-1.md) | 退役无生产消费者计数，保留来源 20 店、Store0 和炼化。 |
| `packages/migrate/src/pal-world-sprite-identity-boundary.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 双操作数、跨行、括号、注释/字符串，固定输出行。 增量见[执行表第 182 行](../cards/QUALITY-PAL-REIMPORT-1.md#专测迁移与反控)。 |
| `packages/migrate/src/pal-world-sprite-layouts.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 13修复实际成为 static、27完整名单、截断及实际 534 缺帧诊断。 |
| `packages/migrate/src/pal-world-sprite-layouts.ts` | product | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 真实供给与冻结需求漂移各自实跑。 |
| `packages/migrate/src/pal-world-sprite-registry.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 12 个本体用例，输出真假采用真实布局/资源 ID。 增量见[执行表第 183 行](../cards/QUALITY-PAL-REIMPORT-1.md#发布约束与角色)。 |
| `packages/migrate/src/pal-world-sprite-registry.ts` | product | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 角色授权/无授权/错误 asset、主次场景、未登记、报告。 |
| `packages/migrate/src/pal-world-sprite-semantic-alias.boundaries.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 原路径 `packages/migrate/src/pal-world-sprites.glm-o.test.ts` 的有效合同按职责迁移。 |
| `packages/migrate/src/pal-world-sprite-semantic-alias.pal.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 准确角色计数与完整资源无旧定义，从实际实体看视觉赋值。 |
| `packages/migrate/src/pal-world-sprite-semantic-alias.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 全实体字段、原封显示朝向、无 actor、确切冲突报告。 |
| `packages/migrate/src/pal-world-sprite-semantic-alias.ts` | product | 已验证 | [逐文件证据](../cards/MIGRATION-SPRITE-DEFINITION-OBJECT-ORDER-1.md) | 实际发布结构等价忽略对象键顺序，布局和有序动作仍严格。 |
| `packages/migrate/src/project-map-audit.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 精确坐标/word、同瓦片的异高计数、同名输入拒绝。两图实际 UTF-8 报告和零分母不互相替代。 |
| `packages/migrate/src/project-map-audit.ts` | product | 已验证 | [逐文件证据](../cards/MIGRATION-MAP-SOURCE-WORD-DOMAIN-1.md) | 直接审计已校验来源字，从地图实际入口传播错误。 |
| `packages/migrate/src/project-map-converter.boundaries.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 第二行交换只打红对应一例。直接断言原始输入不变，两个碰撞值和空/0 均有正反对照。 增量见[执行表第 184 行](../cards/QUALITY-PAL-REIMPORT-1.md#专测迁移与反控)。 |
| `packages/migrate/src/project-map-converter.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 独立的 0x1fff3fff 与固定两层数组，平地全零、三位 id 和错误消息分开。 增量见[执行表第 185 行](../cards/QUALITY-PAL-REIMPORT-1.md#专测迁移与反控)。 |
| `packages/migrate/src/project-map-converter.ts` | product | 已验证 | [逐文件证据](../cards/MIGRATION-MAP-SOURCE-WORD-DOMAIN-1.md) | 拒绝来源字非 u32，最大合法值及残差保留。 |
| `packages/migrate/src/script-conversion-retirement.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 原 regex 的无绑定 import 单红；注释和字符串不作为依赖。旧三证据身份保留。 增量见[执行表第 186 行](../cards/QUALITY-PAL-REIMPORT-1.md#专测迁移与反控)。 |
| `packages/migrate/src/sound-migration.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 原路径 `packages/migrate/src/sound-migration.glm-next-wave.test.ts` 的有效合同按职责迁移。 |
| `packages/migrate/src/sound-migration.ts` | product | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 无 resolver、非法、覆写、明确缺失。 |
| `packages/migrate/src/source-facts.boundaries.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 可观察三个直接结果，编号相同与最小位数不会从实现推导。 |
| `packages/migrate/src/source-facts.ts` | product | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 固定场景 id、真实头像帧、角色映射和退役接口已有分层证据。 |
| `packages/migrate/vitest.config.ts` | product | 保留 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 单元和真实路径都有 native 结果。 |
| `packages/content/src/script-library.ts` | product | 已验证 | [后继验收](../cards/CONTENT-SHARD-RETIREMENT-BOUNDARY-1.md) | 保留内存引用与目录校验，拒绝伪登记和数组字典。四个旧写入导出退役，测试身份已映射。 增量见[执行表第 94 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#投影指令和作者入口)。 |
| `packages/content/src/script-chunk-validation.test.ts` | test | 已验证 | [读取和测试迁移验收](../cards/CONTENT-SHARD-RETIREMENT-BOUNDARY-1.md) | 内存分片专测，保留原结构、归属、闭包和稳定 id 观察。Unicode 路径的字节及 hash 由固定独立值验收。 |
| `packages/content/src/script-command-validation.test.ts` | test | 已验证 | [读取和测试迁移验收](../cards/CONTENT-SHARD-RETIREMENT-BOUNDARY-1.md) | 生产命令和页守卫入口。迁移原投影、场景入口与已退出字段的独有断言，测试结果按完整身份映射。 增量见[执行表第 350 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#投影指令和作者入口)。 |
| `packages/editor/src/__tests__/project-map-fixtures.ts` | fixture | 已验证 | [退役与测试迁移](../cards/QUALITY-REFORGE-PRESENTATION-1.md#地图和-midi-旧出口退役) | 测试态按稳定 ID 装配真实单图读取结果；默认图、多图及相邻编辑会话定向通过。 |
| `packages/reforge/src/runnable-project-loader.test.ts` | test | 已验证 | [启动与光标 A–H](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-启动准入与内置对白光标) | 旧执行身份迁移，裸 FileSource、HTTP 及真实启动场景。合并门待整批。 |
| `packages/reforge/src/runnable-project-loader.ts` | product | 已验证 | [启动与光标 A–H](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-启动准入与内置对白光标) | 独立入口当前内容准入与现行装配，产品字节不变。合并门待整批。 |
| `packages/reforge/src/dialog/dialog-assets.test.ts` | test | 已验证 | [启动与光标 A–H](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-启动准入与内置对白光标) | 真实光标资产、HTTP 错因与透明／不透明零值的像素反控。合并门待整批。 |
| `packages/reforge/src/dialog/dialog-assets.ts` | product | 已验证 | [启动与光标 A–H](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-启动准入与内置对白光标) | 内置对白光标来源、掩码与着色宿主；仅校正文案。合并门待整批。 |
| `packages/reforge/src/project-image-cache.test.ts` | test | 已验证 | [图片缓存八维](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-静态图片缓存) | 三原专测普通复用、不同 kind、解码及结束释放；MIME 指定单红与相邻定向。 |
| `packages/reforge/src/project-image-cache.ts` | product | 已验证 | [后继验收](../cards/REFORGE-IMAGE-CACHE-DISPOSAL-1.md) | 失效请求关闭晚到位图并报告 AbortError。重读和同键新请求不受旧完成影响。 |
| `packages/content/src/project-startup-validation.test.ts` | test | 已验证 | [载入专测迁移](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#content-工程载入专测按职责拆分) | 现行启动 manifest 的独立保存版本和入口字段；具体错误、有效入口及输入原样。 |
| `packages/content/src/sprite-definition-validation.test.ts` | test | 已验证 | [载入专测迁移](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#content-工程载入专测按职责拆分) | 实际目录准入、世界精灵布局和动作音频；精确字段与不同资产 kind。 |
| `packages/editor/src/core/load-play-project.ts` | product | 已验证 | [读取准入八维](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#工程试玩来源与保存读取护栏) | 锁内调用现行 loader；失败保留原异常，成功保留惰性读能力。 |
| `packages/editor/src/core/load-play-project.test.ts` | test | 已验证 | [读取准入八维](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#工程试玩来源与保存读取护栏) | 真实 HTTP／目录加载，合法工程与失败释放；原 3 项逐条映射。 |
| `packages/reforge/src/project-save-state.ts` | product | 已验证 | [读取准入八维](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#工程试玩来源与保存读取护栏) | 只有 NotFound 表示缺失；副文件校验、错误原因与单次读取的 token 防护。 |
| `packages/reforge/src/project-save-state.test.ts` | test | 已验证 | [读取准入八维](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#工程试玩来源与保存读取护栏) | 独立字段与实际读准入；消除空数组误参，保持 plan hash 变化单红证据。 |
| `packages/content/src/__tests__/actor-fixtures.ts` | test | 已验证 | [目录与夹具证据](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#content-目录进入点的校验专测) | 角色、引用及奖励三处真实输入；保持 114 个定向身份，其他不同职责的数据不共享。 |
| `packages/reforge/src/asset-resolver.ts` | product | 已验证 | [资源解析八维](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-资源解析) | 实际登记键校验先于 kind 与源读取，正式 Loader 和缓存合同已核。 |
| `packages/reforge/src/asset-resolver.test.ts` | test | 已验证 | [资源解析八维](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-资源解析) | 合法目录、真实失败与同源恢复；旧身份全部承接，回换旧实现指定一红。 |
| `packages/content/src/projected-script-validation.test.ts` | test | 已验证 | [脚本测试八维](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#content-现行脚本投影专测) | 按命令与投影结构的正式守卫；同一合法命令仅改变指定字段，保留旧精确路径。 |
| `packages/content/src/scene-entry-preparation.test.ts` | test | 已验证 | [脚本测试八维](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#content-现行脚本投影专测) | 实际场景入场守卫与精确诊断；开店反控旧绿、后继指定一红。 |
| `packages/reforge/src/file-source.ts` | product | 已验证 | [读取与错误合同](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-http-与本地工程读取) | HTTP 普通读、404、保存状态 cache、信号与纯 URL；生产逻辑字节未改。 增量见[执行表第 158 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑器可选配置)。 |
| `packages/reforge/src/file-source.test.ts` | test | 已验证 | [原身份与 HTTP 回归](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-http-与本地工程读取) | 真实 Response、精确字节、错误分流和全局清理，两原专测合并。 增量见[执行表第 159 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑器可选配置)。 |
| `packages/reforge/src/fsa-source.test.ts` | test | 已验证 | [原身份与本地读取验收](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-http-与本地工程读取) | 合法路径、多个受控取消点、原生 File 和可读 blob URL；不覆盖并发泄漏修复。 |
| `packages/reforge/src/fsa-source.ts` | product | 已验证 | [后继验收](../cards/REFORGE-FSA-URL-OWNERSHIP-1.md) | 同键并发只分配一个原生 URL，dispose 拒绝未发布旧请求并回收它已发布的 URL。Chrome 目录句柄复验。 |
| `packages/editor/src/core/asset-catalog-commands.test.ts` | test | 已验证 | [回溯整改](../cards/QUALITY-POST-GAME-ACCEPTANCE-AUDIT-1.md#扩查结果与本轮整改) | 用真实工程快照核删除失败的原地写入，保留历史与身份断言。 增量见[执行表第 283 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑命令的撤销和准入)。 |
| `packages/editor/src/core/__tests__/portrait-bytes.ts` | fixture | 已验证 | [编辑器资产命令和复制八维](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#editor-资产命令与复制源快照) | 两枚真实可辨像素字节供作者命令和复制复用；不计原主体。 |
| `packages/editor/src/core/project-copy-source.ts` | product | 已验证 | [编辑器资产命令和复制八维](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#editor-资产命令与复制源快照) | 观察路径、缺失和 epoch，生产语句不变。 |
| `packages/editor/src/core/project-copy.test.ts` | test | 已验证 | [编辑器资产命令和复制八维](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#editor-资产命令与复制源快照) | 现行保存和复制合法夹具，区分三种源失配，另核缺失文件出现。 |
| `packages/editor/src/core/fsa-copy.ts` | product | 已验证 | [目录清单与克隆八维](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#editor-本地目录清单与-pal-克隆) | 独立读取清单、私有路径、惰性读与源漂移验证；保留接口。 |
| `packages/editor/src/core/fsa-copy.test.ts` | test | 已验证 | [目录清单与克隆八维](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#editor-本地目录清单与-pal-克隆) | 原十身份及独立的别名清单断言；反控有业务分辨力。 |
| `packages/editor/src/core/clone.ts` | product | 已验证 | [目录清单与克隆八维](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#editor-本地目录清单与-pal-克隆) | 合法目标及种子逐文件准备和授权提交；保留顺序、签名和报错。 |
| `packages/editor/src/core/clone.test.ts` | test | 已验证 | [目录清单与克隆八维](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#editor-本地目录清单与-pal-克隆) | 七条真实克隆路径，完整 PNG 字节和实际失败恢复。 |
| `packages/editor/src/core/command-asset-record.ts` | product | 已验证 | [RLE 记录与资产读取八维](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#editor-rle-命令记录与实际资源读取) · [删除修订边界](../cards/EDITOR-SPRITE-DELETE-REVISION-1.md) | 三种 RLE 入参守卫及双精灵库删除前的当前修订校验。 增量见[执行表第 290 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑命令的撤销和准入)。 |
| `packages/editor/src/core/command-asset-record.test.ts` | test | 已验证 | [RLE 记录与资产读取八维](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#editor-rle-命令记录与实际资源读取) | 合法二进制、各真实错误、来源 ref 精确反控；旧混杂用例有映射。 |
| `packages/editor/src/core/editor-asset-reader.test.ts` | test | 已验证 | [RLE 记录与资产读取八维](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#editor-rle-命令记录与实际资源读取) | 正式装配、会话切换及角色、未保存数据独立副本的真字节反控。 |
| `packages/editor/src/core/frame-animation-worker-client.test.ts` | test | 已验证 | [过场 Worker 八维](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#editor-过场帧动画-worker-传输) | 两份旧专测身份齐；原生转移、并发应答与具体字节的定向反控。 |
| `packages/editor/src/core/frame-animation-worker-client.ts` | product | 已验证 | [后继验收](../cards/EDITOR-FRAME-WORKER-POST-CLEANUP-1.md) | 编码和量化发送失败释放单次 Worker，原错误传播。Chrome 的真实 Vite Worker 编码通过。 |
| `packages/editor/src/core/audio-preview-session.ts` | product | 已验证 | [音频试听所有权八维](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#editor-音频试听所有权) | 生产四入口和全局停止；单一身份，设备资源仍归各调用方。 |
| `packages/editor/src/core/audio-preview-session.test.ts` | test | 已验证 | [音频试听所有权八维](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#editor-音频试听所有权) | 原十一身份完整映射；跨试听迟到释放单点反控。 |
| `packages/editor/src/core/frame-animation-codec.worker.test.ts` | test | 已验证 | [帧编码 Worker 八维](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#editor-帧编码-worker-处理器) | 原十三身份收成五个处理器合同，区别实际抖动像素并反控。 |
| `packages/editor/src/core/frame-animation-codec.ts` | product | 已验证 | [帧容器编解码缓存](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#editor-帧容器编解码缓存) | 真实逐帧 provider 与双块缓存，两条独立轨迹及字节反控。 |
| `packages/editor/src/core/frame-animation-codec.test.ts` | test | 已验证 | [帧容器编解码缓存](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#editor-帧容器编解码缓存) | 三原测试文件十八身份保全，定稿与缓存反控归档。 |
| `packages/editor/src/core/frame-animation-images.test.ts` | test | 已验证 | [帧图片导入八维](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#editor-帧图片导入) | 三旧文件真实像素、位图释放、停止与排序完整对照，同缓冲反控。 |
| `packages/editor/src/core/frame-animation-draft.test.ts` | test | 已验证 | [草稿和像素八维](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#editor-帧草稿历史与像素量化) | 时长、帧身份、历史分支和真实读端，按合同归并三组原文件。 |
| `packages/editor/src/core/frame-quantization.test.ts` | test | 已验证 | [草稿和像素八维](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#editor-帧草稿历史与像素量化) | 两种量化区分跨行实际像素，保持透明和 alpha。 |
| `packages/editor/src/core/asset-diagnostics.test.ts` | test | 已验证 | [实际登记查询与验证](../cards/CONTENT-ASSET-RECORD-OWNERSHIP-1.md#状态与交接) | 合法作者角色、同名目录记录、类型错误与位置碰撞来源。 |
| `packages/editor/src/core/video-metadata.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#editor-诊断与视频元数据专测) | 真实盒边界、三态、错误字段重组；零长度前缀变体旧14绿，后继指定1红。 |
| `packages/editor/src/core/asset-diagnostics.ts` | product | 已验证 | [实际登记查询与验证](../cards/CONTENT-ASSET-RECORD-OWNERSHIP-1.md#状态与交接) | 引用与诊断投影使用同一个实际目录查询，保留同位置不同引用的来源。 |
| `packages/content/src/asset-catalog.contracts.test.ts` | test | 已验证 | [实际登记查询与验证](../cards/CONTENT-ASSET-RECORD-OWNERSHIP-1.md#状态与交接) | 路径、角色校验与真实字段输入；验证实际同名登记及缺记录。 |
| `packages/content/src/asset-closure.contracts.test.ts` | test | 已验证 | [资产八维和用例映射](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#逐文件审核) | 当前作者引用与物理闭包；已核单红、摘要与未引用并行诊断、失败传播和隔离。 |
| `packages/content/src/asset-command-references.test.ts` | test | 已验证 | [资产八维和用例映射](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#逐文件审核) | 作者单命令、整树访问、对白资产及未知边界；合法输入、位置和不写入的精确 oracle。 |
| `packages/content/src/asset-project-references.test.ts` | test | 已验证 | [资产八维和用例映射](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#逐文件审核) | 工程图原职责承接；合法敌人、人物、入场、物品、瓦片集及世界引用。 |
| `packages/content/src/pal-asset-ids.test.ts` | test | 已验证 | [资产八维和用例映射](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#逐文件审核) | PAL 来源到稳定资产键的实际合同；按领域和玩家/敌人最小索引覆盖。 |
| `packages/game/src/analytics/analytics-consent-ui.localization.test.ts` | test | 已验证 | [语言资源与展示八维/身份/反控](../evidence/QUALITY-GAME-LOCALIZATION-1/README.md) | 逐文件A–H与职责组织接受；54旧身份映射/10新合同，旧绿新单红；168相邻、全check、官方20205及同报告ratchet/protected0诊断；七产品执行AST不变。 |
| `packages/game/src/assets/language-pack.test.ts` | test | 已验证 | [语言资源与展示八维/身份/反控](../evidence/QUALITY-GAME-LOCALIZATION-1/README.md) | 逐文件A–H与职责组织接受；54旧身份映射/10新合同，旧绿新单红；168相邻、全check、官方20205及同报告ratchet/protected0诊断；七产品执行AST不变。 |
| `packages/game/src/assets/language-pack.ts` | product | 已验证 | [语言资源与展示八维/身份/反控](../evidence/QUALITY-GAME-LOCALIZATION-1/README.md) | 逐文件A–H与职责组织接受；54旧身份映射/10新合同，旧绿新单红；168相邻、全check、官方20205及同报告ratchet/protected0诊断；七产品执行AST不变。 |
| `packages/game/src/core/battle/battle-steal-localization.test.ts` | test | 已验证 | [语言资源与展示八维/身份/反控](../evidence/QUALITY-GAME-LOCALIZATION-1/README.md) | 逐文件A–H与职责组织接受；54旧身份映射/10新合同，旧绿新单红；168相邻、全check、官方20205及同报告ratchet/protected0诊断；七产品执行AST不变。 |
| `packages/game/src/core/word-lookup.test.ts` | test | 已验证 | [语言资源与展示八维/身份/反控](../evidence/QUALITY-GAME-LOCALIZATION-1/README.md) | 逐文件A–H与职责组织接受；54旧身份映射/10新合同，旧绿新单红；168相邻、全check、官方20205及同报告ratchet/protected0诊断；七产品执行AST不变。 |
| `packages/game/src/localization/dialog-playback.test.ts` | test | 已验证 | [语言资源与展示八维/身份/反控](../evidence/QUALITY-GAME-LOCALIZATION-1/README.md) | 逐文件A–H与职责组织接受；54旧身份映射/10新合同，旧绿新单红；168相邻、全check、官方20205及同报告ratchet/protected0诊断；七产品执行AST不变。 |
| `packages/game/src/localization/dialog-wrap.test.ts` | test | 已验证 | [语言资源与展示八维/身份/反控](../evidence/QUALITY-GAME-LOCALIZATION-1/README.md) | 逐文件A–H与职责组织接受；54旧身份映射/10新合同，旧绿新单红；168相邻、全check、官方20205及同报告ratchet/protected0诊断；七产品执行AST不变。 |
| `packages/game/src/localization/language.test-fixtures.ts` | fixture | 已验证 | [语言资源与展示八维/身份/反控](../evidence/QUALITY-GAME-LOCALIZATION-1/README.md) | 逐文件A–H与职责组织接受；54旧身份映射/10新合同，旧绿新单红；168相邻、全check、官方20205及同报告ratchet/protected0诊断；七产品执行AST不变。 |
| `packages/game/src/localization/language.test.ts` | test | 已验证 | [语言资源与展示八维/身份/反控](../evidence/QUALITY-GAME-LOCALIZATION-1/README.md) | 逐文件A–H与职责组织接受；54旧身份映射/10新合同，旧绿新单红；168相邻、全check、官方20205及同报告ratchet/protected0诊断；七产品执行AST不变。 |
| `packages/game/src/localization/language.ts` | product | 已验证 | [语言资源与展示八维/身份/反控](../evidence/QUALITY-GAME-LOCALIZATION-1/README.md) | 逐文件A–H与职责组织接受；54旧身份映射/10新合同，旧绿新单红；168相邻、全check、官方20205及同报告ratchet/protected0诊断；七产品执行AST不变。 |
| `packages/game/src/localization/layout.test.ts` | test | 已验证 | [语言资源与展示八维/身份/反控](../evidence/QUALITY-GAME-LOCALIZATION-1/README.md) | 逐文件A–H与职责组织接受；54旧身份映射/10新合同，旧绿新单红；168相邻、全check、官方20205及同报告ratchet/protected0诊断；七产品执行AST不变。 |
| `packages/game/src/localization/layout.ts` | product | 已验证 | [语言资源与展示八维/身份/反控](../evidence/QUALITY-GAME-LOCALIZATION-1/README.md) | 逐文件A–H与职责组织接受；54旧身份映射/10新合同，旧绿新单红；168相邻、全check、官方20205及同报告ratchet/protected0诊断；七产品执行AST不变。 |
| `packages/game/src/localization/messages.test.ts` | test | 已验证 | [语言资源与展示八维/身份/反控](../evidence/QUALITY-GAME-LOCALIZATION-1/README.md) | 逐文件A–H与职责组织接受；54旧身份映射/10新合同，旧绿新单红；168相邻、全check、官方20205及同报告ratchet/protected0诊断；七产品执行AST不变。 |
| `packages/game/src/localization/messages.ts` | product | 已验证 | [语言资源与展示八维/身份/反控](../evidence/QUALITY-GAME-LOCALIZATION-1/README.md) | 逐文件A–H与职责组织接受；54旧身份映射/10新合同，旧绿新单红；168相邻、全check、官方20205及同报告ratchet/protected0诊断；七产品执行AST不变。 |
| `packages/game/src/localization/static-shell.test.ts` | test | 已验证 | [语言资源与展示八维/身份/反控](../evidence/QUALITY-GAME-LOCALIZATION-1/README.md) | 逐文件A–H与职责组织接受；54旧身份映射/10新合同，旧绿新单红；168相邻、全check、官方20205及同报告ratchet/protected0诊断；七产品执行AST不变。 |
| `packages/game/src/localization/static-shell.ts` | product | 已验证 | [语言资源与展示八维/身份/反控](../evidence/QUALITY-GAME-LOCALIZATION-1/README.md) | 逐文件A–H与职责组织接受；54旧身份映射/10新合同，旧绿新单红；168相邻、全check、官方20205及同报告ratchet/protected0诊断；七产品执行AST不变。 |
| `packages/game/src/present/menu/draw-description.test.ts` | test | 已验证 | [语言资源与展示八维/身份/反控](../evidence/QUALITY-GAME-LOCALIZATION-1/README.md) | 逐文件A–H与职责组织接受；54旧身份映射/10新合同，旧绿新单红；168相邻、全check、官方20205及同报告ratchet/protected0诊断；七产品执行AST不变。 |
| `packages/game/src/present/menu/draw-description.ts` | product | 已验证 | [语言资源与展示八维/身份/反控](../evidence/QUALITY-GAME-LOCALIZATION-1/README.md) | 逐文件A–H与职责组织接受；54旧身份映射/10新合同，旧绿新单红；168相邻、全check、官方20205及同报告ratchet/protected0诊断；七产品执行AST不变。 |
| `packages/game/src/present/menu/draw-equip.localization.test.ts` | test | 已验证 | [语言资源与展示八维/身份/反控](../evidence/QUALITY-GAME-LOCALIZATION-1/README.md) | 逐文件A–H与职责组织接受；54旧身份映射/10新合同，旧绿新单红；168相邻、全check、官方20205及同报告ratchet/protected0诊断；七产品执行AST不变。 |
| `packages/game/src/tools/map-names.test.ts` | test | 已验证 | [语言资源与展示八维/身份/反控](../evidence/QUALITY-GAME-LOCALIZATION-1/README.md) | 逐文件A–H与职责组织接受；54旧身份映射/10新合同，旧绿新单红；168相邻、全check、官方20205及同报告ratchet/protected0诊断；七产品执行AST不变。 |
| `packages/shared/src/localization.ts` | product | 已验证 | [语言资源与展示八维/身份/反控](../evidence/QUALITY-GAME-LOCALIZATION-1/README.md) | 逐文件A–H与职责组织接受；54旧身份映射/10新合同，旧绿新单红；168相邻、全check、官方20205及同报告ratchet/protected0诊断；七产品执行AST不变。 |
| `packages/game/src/core/battle-world-opcodes.test.ts` | test | 已验证 | [Five-file A-H and identities](../evidence/QUALITY-NAMING-ORGANIZATION-1/remaining-five/README.md) | A-H and responsibility mapping accepted;177 survivors/4 proven subsumed,950 adjacent; consolidated20,544/fast20,195/protected and repaired static gates0. No product change. |
| `packages/game/src/core/battle/battle-opcode.test-fixtures.ts` | fixture | 已验证 | [Five-file A-H and identities](../evidence/QUALITY-NAMING-ORGANIZATION-1/remaining-five/README.md) | A-H and responsibility mapping accepted;177 survivors/4 proven subsumed,950 adjacent; consolidated20,544/fast20,195/protected and repaired static gates0. No product change. |
| `packages/game/src/core/battle/battle-opcodes.control.test.ts` | test | 已验证 | [Five-file A-H and identities](../evidence/QUALITY-NAMING-ORGANIZATION-1/remaining-five/README.md) | A-H and responsibility mapping accepted;177 survivors/4 proven subsumed,950 adjacent; consolidated20,544/fast20,195/protected and repaired static gates0. No product change. |
| `packages/game/src/core/battle/battle-opcodes.damage.test.ts` | test | 已验证 | [Five-file A-H and identities](../evidence/QUALITY-NAMING-ORGANIZATION-1/remaining-five/README.md) | A-H and responsibility mapping accepted;177 survivors/4 proven subsumed,950 adjacent; consolidated20,544/fast20,195/protected and repaired static gates0. No product change. |
| `packages/game/src/core/battle/battle-opcodes.status.test.ts` | test | 已验证 | [Five-file A-H and identities](../evidence/QUALITY-NAMING-ORGANIZATION-1/remaining-five/README.md) | A-H and responsibility mapping accepted;177 survivors/4 proven subsumed,950 adjacent; consolidated20,544/fast20,195/protected and repaired static gates0. No product change. |
| `packages/game/src/core/battle/battle-start.test-fixtures.ts` | fixture | 已验证 | [Five-file A-H and identities](../evidence/QUALITY-NAMING-ORGANIZATION-1/remaining-five/README.md) | A-H and responsibility mapping accepted;177 survivors/4 proven subsumed,950 adjacent; consolidated20,544/fast20,195/protected and repaired static gates0. No product change. |
| `packages/game/src/core/battle/battle-system.lifecycle.test.ts` | test | 已验证 | [Five-file A-H and identities](../evidence/QUALITY-NAMING-ORGANIZATION-1/remaining-five/README.md) | A-H and responsibility mapping accepted;177 survivors/4 proven subsumed,950 adjacent; consolidated20,544/fast20,195/protected and repaired static gates0. No product change. |
| `packages/game/src/core/battle/enemy-idle.test.ts` | test | 已验证 | [Five-file A-H and identities](../evidence/QUALITY-NAMING-ORGANIZATION-1/remaining-five/README.md) | A-H and responsibility mapping accepted;177 survivors/4 proven subsumed,950 adjacent; consolidated20,544/fast20,195/protected and repaired static gates0. No product change. |
| `packages/game/src/core/event-opcode-player.attributes.test.ts` | test | 已验证 | [Five-file A-H and identities](../evidence/QUALITY-NAMING-ORGANIZATION-1/remaining-five/README.md) | A-H and responsibility mapping accepted;177 survivors/4 proven subsumed,950 adjacent; consolidated20,544/fast20,195/protected and repaired static gates0. No product change. |
| `packages/game/src/core/event-opcode-player.equipment.test.ts` | test | 已验证 | [Five-file A-H and identities](../evidence/QUALITY-NAMING-ORGANIZATION-1/remaining-five/README.md) | A-H and responsibility mapping accepted;177 survivors/4 proven subsumed,950 adjacent; consolidated20,544/fast20,195/protected and repaired static gates0. No product change. |
| `packages/game/src/core/event-opcode-player.status.test.ts` | test | 已验证 | [Five-file A-H and identities](../evidence/QUALITY-NAMING-ORGANIZATION-1/remaining-five/README.md) | A-H and responsibility mapping accepted;177 survivors/4 proven subsumed,950 adjacent; consolidated20,544/fast20,195/protected and repaired static gates0. No product change. |
| `packages/game/src/core/event-party.equipment-refresh.test.ts` | test | 已验证 | [Five-file A-H and identities](../evidence/QUALITY-NAMING-ORGANIZATION-1/remaining-five/README.md) | A-H and responsibility mapping accepted;177 survivors/4 proven subsumed,950 adjacent; consolidated20,544/fast20,195/protected and repaired static gates0. No product change. |
| `packages/game/src/core/menu/menu-driver.inventory.test.ts` | test | 已验证 | [Five-file A-H and identities](../evidence/QUALITY-NAMING-ORGANIZATION-1/remaining-five/README.md) | A-H and responsibility mapping accepted;177 survivors/4 proven subsumed,950 adjacent; consolidated20,544/fast20,195/protected and repaired static gates0. No product change. |
| `packages/game/src/core/menu/menu-driver.magic.test.ts` | test | 已验证 | [Five-file A-H and identities](../evidence/QUALITY-NAMING-ORGANIZATION-1/remaining-five/README.md) | A-H and responsibility mapping accepted;177 survivors/4 proven subsumed,950 adjacent; consolidated20,544/fast20,195/protected and repaired static gates0. No product change. |
| `packages/game/src/core/menu/menu-driver.system.test.ts` | test | 已验证 | [Five-file A-H and identities](../evidence/QUALITY-NAMING-ORGANIZATION-1/remaining-five/README.md) | A-H and responsibility mapping accepted;177 survivors/4 proven subsumed,950 adjacent; consolidated20,544/fast20,195/protected and repaired static gates0. No product change. |
| `packages/game/src/core/menu/menu-driver.test-fixtures.ts` | fixture | 已验证 | [Five-file A-H and identities](../evidence/QUALITY-NAMING-ORGANIZATION-1/remaining-five/README.md) | A-H and responsibility mapping accepted;177 survivors/4 proven subsumed,950 adjacent; consolidated20,544/fast20,195/protected and repaired static gates0. No product change. |
| `packages/game/src/core/menu/menu-driver.trading.test.ts` | test | 已验证 | [Five-file A-H and identities](../evidence/QUALITY-NAMING-ORGANIZATION-1/remaining-five/README.md) | A-H and responsibility mapping accepted;177 survivors/4 proven subsumed,950 adjacent; consolidated20,544/fast20,195/protected and repaired static gates0. No product change. |
| `packages/content/package.json` | product | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/content/src/stamp.test.ts` | test | 已验证 | [Terrain tests A-H and identities](../evidence/QUALITY-PENDING-100-3/organization-content-terrain.json) | 2 historical subjects,9 conserved identities; cohesive owner groups and scoped fixtures.41content+16editor/TC0. F/G accepted,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 2026-11-19：承接混合数据专测的独有断言，按[身份映射](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#content-目录进入点的校验专测)只验本次差异。 |
| `packages/content/src/tileset.test.ts` | test | 已验证 | [Terrain tests A-H and identities](../evidence/QUALITY-PENDING-100-3/organization-content-terrain.json) | 2 historical subjects,9 conserved identities; cohesive owner groups and scoped fixtures.41content+16editor/TC0. F/G accepted,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/content/src/author-dialogue.test.ts` | test | 已验证 | [Content projection A-H and identities](../evidence/QUALITY-PENDING-100-3/organization-content-projections.json) | 4 historical subjects,50 conserved identities; mixed file split by owner,1 independent literal oracle repair.122content+21runtime/TC0. F/G accepted,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/content/src/enemy-ai.test.ts` | test | 已验证 | [Content projection A-H and identities](../evidence/QUALITY-PENDING-100-3/organization-content-projections.json) | 4 historical subjects,50 conserved identities; mixed file split by owner,1 independent literal oracle repair.122content+21runtime/TC0. F/G accepted,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/content/src/shop.test.ts` | test | 已验证 | [Content projection A-H and identities](../evidence/QUALITY-PENDING-100-3/organization-content-projections.json) | 4 historical subjects,50 conserved identities; mixed file split by owner,1 independent literal oracle repair.122content+21runtime/TC0. F/G accepted,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/content/src/ambience.test.ts` | test | 已验证 | [Content projection A-H and identities](../evidence/QUALITY-PENDING-100-3/organization-content-projections.json) | 4 historical subjects,50 conserved identities; mixed file split by owner,1 independent literal oracle repair.122content+21runtime/TC0. F/G accepted,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 补核见[瓦片输入与跨包校验](../cards/QUALITY-PAL-REIMPORT-1.md#瓦片输入与跨包校验)。 |
| `packages/content/src/skill-execution.test.ts` | test | 已验证 | [Content projection A-H and identities](../evidence/QUALITY-PENDING-100-3/organization-content-projections.json) | 4 historical subjects,50 conserved identities; mixed file split by owner,1 independent literal oracle repair.122content+21runtime/TC0. F/G accepted,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/content/src/world-variable.test.ts` | test | 已验证 | [Content values A-H and native identities](../evidence/QUALITY-PENDING-100-3/organization-content-values.json) | 3 historical subjects,28 original identities; typed delta preserves bodies except2 duplicate overflow assertions.91neighbors/TC0. F/G accepted,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 2026-11-19：承接旧混装文件的独有合同，见[载入专测迁移](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#content-工程载入专测按职责拆分)。 |
| `packages/content/src/rich-text.test.ts` | test | 已验证 | [Content values A-H and native identities](../evidence/QUALITY-PENDING-100-3/organization-content-values.json) | 3 historical subjects,28 original identities; typed delta preserves bodies except2 duplicate overflow assertions.91neighbors/TC0. F/G accepted,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/content/src/frame-sequence.validation.test.ts` | test | 已验证 | [Content values A-H and native identities](../evidence/QUALITY-PENDING-100-3/organization-content-values.json) | 3 historical subjects,28 original identities; typed delta preserves bodies except2 duplicate overflow assertions.91neighbors/TC0. F/G accepted,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/content/src/__tests__/value-snapshot.ts` | test | 已验证 | [Content fixture A-H and import proof](../evidence/QUALITY-PENDING-100-3/organization-content-fixtures.json) | Snapshot and asset metadata separated;1unused test-only export removed.40consumer bodies preserved,59files513cases/TC0. F/G accepted,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/content/src/__tests__/asset-catalog-fixtures.ts` | test | 已验证 | [Content fixture A-H and import proof](../evidence/QUALITY-PENDING-100-3/organization-content-fixtures.json) | Snapshot and asset metadata separated;1unused test-only export removed.40consumer bodies preserved,59files513cases/TC0. F/G accepted,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 2026-11-19 新增目录角色夹具的窄验收见[资产任务](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#逐文件审核)。 |
| `packages/content/src/actor-condition.ts` | product | 已验证 | 直接读取 carried-status/condition shape guards 与 content contract tests | 稳定 status/poison 引用 |
| `packages/content/src/ambience.ts` | product | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 增量见[执行表第 104 行](../cards/QUALITY-PAL-REIMPORT-1.md#打开与保存校验)。 |
| `packages/content/src/asset.ts` | product | 已验证 | [实际登记查询与验证](../cards/CONTENT-ASSET-RECORD-OWNERSHIP-1.md#状态与交接) | 目录引用和角色共用实际记录查询，文件闭合继续复用原入口。 增量见[执行表第 105 行](../cards/QUALITY-PAL-REIMPORT-1.md#打开与保存校验)。 |
| `packages/content/src/author-dialogue.contracts.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/content/src/author-dialogue.field-guards.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/content/src/author-dialogue.ts` | product | 已验证 | [对话引用归属反例](../cards/QUALITY-DIALOGUE-REFERENCE-OWNERSHIP-1.md) | 两个正式引用守卫业务反例：未定义constructor冒充Actor/表情；2026-10-28撤回关闭，用户已批，正式两红后修；18相邻、20506全仓、official20157/809及同报protected均通过；仅恢复原关闭，新增信用0。 |
| `packages/content/src/battle-sprite-profile.contracts.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/content/src/battle-sprite.boundaries.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/content/src/battle-sprite.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/content/src/enemy-ai-condition-guard.ts` | product | 已验证 | 直接读取 AI condition recursive guard 与 content tests | 条件联合边界明确 |
| `packages/content/src/enemy-ai.ts` | product | 已验证 | [QUALITY-PENDING-100-2](../evidence/QUALITY-PENDING-100-2/README.md) | 八维代码接受；本地统一门零诊断；enemy-ai |
| `packages/content/src/enemy-team.ts` | product | 已验证 | 直接读取 stable enemy-team id/slot/reference validators 与 content tests | 不用数组位置当身份 |
| `packages/content/src/enemy-validation-shapes.leaf.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/content/src/enemy-validation-shapes.ts` | product | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/content/src/entity-lifecycle.ts` | product | 已验证 | 直接读取 lifecycle shape/reference closure/normalization 与 content tests | 缺 map 归一空表合同 |
| `packages/content/src/frame-sequence.contracts.test.ts` | test | 已验证 | [QUALITY-PENDING-100-2](../evidence/QUALITY-PENDING-100-2/README.md) | 八维代码接受；本地统一门零诊断；frame-map-tests |
| `packages/content/src/frame-sequence.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/content/src/grid.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/content/src/grid.ts` | product | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/content/src/index.ts` | product | 已验证 | QUALITY-REVIEW-52-CLOSEOUT-1 | 八维及已有源/调用/反控核用；BGM清timer2红到26绿，见phase2-reviewed；统一门待全52。 |
| `packages/content/src/locale.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 2026-11-19：承接旧混装文件的独有合同，见[载入专测迁移](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#content-工程载入专测按职责拆分)。 |
| `packages/content/src/locale.ts` | product | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/content/src/map-index.contracts.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 2026-11-19：承接混合数据专测的独有断言，按[身份映射](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#content-目录进入点的校验专测)只验本次差异。 |
| `packages/content/src/map-index.residual.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/content/src/map-index.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/content/src/map-index.ts` | product | 已验证 | 直接读取 stable map id/path/index guards 与 content tests | 路径 fail-closed |
| `packages/content/src/migration-diagnostic.boundaries.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/content/src/migration-diagnostic.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 2026-11-19：承接混合数据专测的独有断言，按[身份映射](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#content-目录进入点的校验专测)只验本次差异。 |
| `packages/content/src/migration-diagnostic.ts` | product | 已验证 | [后继验收](../cards/CONTENT-MIGRATION-DIAGNOSTIC-CAPABILITY-1.md) | 仅接受真实能力字符串。合法同结构与数组反例、当前加载及出版调用均复验。 |
| `packages/content/src/project-json-path.ts` | product | 已验证 | [逐项A–H/正文还原/当前门](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 两实际领域caller、相同输入/失败/寿命；不入公共barrel、不改路径政策，精确正文还原及路径矩阵、全仓/同报覆盖率门通过。 |
| `packages/content/src/project-map.contracts.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/content/src/project-map.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/content/src/project-map.ts` | product | 已验证 | 直接读取 canonical version 4/map matrix/stamp placement validator 与 content tests | 不改 schema |
| `packages/content/src/rich-text.ts` | product | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/content/src/runtime-scene.ts` | product | 已验证 | 直接读取 runtime hostile/chase/victory/flee policy guards 与 content tests | explicit policy contract |
| `packages/content/src/scene-index.boundaries.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/content/src/scene-index.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/content/src/scene-index.ts` | product | 已验证 | 直接读取 stable scene id/path/index validator 与 content tests | 路径 fail-closed |
| `packages/content/src/shop.ts` | product | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/content/src/stamp.ts` | product | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/content/src/tileset-stamp.contracts.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/content/src/tileset.ts` | product | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/content/src/validate-runtime.ts` | product | 已验证 | 直接读取 runtime scene/hooks/entities validator 与 content tests | 旧 cast 仅校验后 DTO 投影 |
| `packages/content/src/world-variable.ts` | product | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/content/tsconfig.json` | product | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/editor/src/ui/ItemTab.fields.test.tsx` | test | 已验证 | [Item field/placement A-H and identities](../evidence/QUALITY-PENDING-100-3/organization-editor-item-fields.json) | Actual host and lifecycle ownership;7 original identities/69 neighbors,editor and author TC0. F/G accepted,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/editor/src/ui/ItemUseEffectEditor.field-history.test.tsx` | test | 已验证 | [Item field/placement A-H and identities](../evidence/QUALITY-PENDING-100-3/organization-editor-item-fields.json) | Actual host and lifecycle ownership;7 original identities/69 neighbors,editor and author TC0. F/G accepted,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/editor/src/ui/ItemTab.entity-placement.test.tsx` | test | 已验证 | [Item field/placement A-H and identities](../evidence/QUALITY-PENDING-100-3/organization-editor-item-fields.json) | Actual host and lifecycle ownership;7 original identities/69 neighbors,editor and author TC0. F/G accepted,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/editor/src/ui/SpriteFrameWorkbench.animation-boundary.test.tsx` | test | 已验证 | [3c当前逐文件A–H与原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3c/closeout.json) | 原1身份/三有效反控及当前两完整门单例执行成立；精确同版复用，不附带整个Workbench或runner关闭 |
| `packages/editor/src/ui/SpriteFrameWorkbench.drag-payload.test.ts` | test | 已验证 | [Workbench responsibilities and pixel oracle](../evidence/QUALITY-PENDING-100-3/organization-editor-frame-workbench.json) | Actual parser/picker/canvas contracts and scoped cleanup;14 identities,21neighbors/TC0. F/G accepted,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/editor/src/ui/SpriteSourceFramePicker.keyboard.test.tsx` | test | 已验证 | [Workbench responsibilities and pixel oracle](../evidence/QUALITY-PENDING-100-3/organization-editor-frame-workbench.json) | Actual parser/picker/canvas contracts and scoped cleanup;14 identities,21neighbors/TC0. F/G accepted,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/editor/src/ui/SpriteFrameCanvas.pixels.test.tsx` | test | 已验证 | [Workbench responsibilities and pixel oracle](../evidence/QUALITY-PENDING-100-3/organization-editor-frame-workbench.json) | Actual parser/picker/canvas contracts and scoped cleanup;14 identities,21neighbors/TC0. F/G accepted,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/editor/src/ui/SpriteFrameWorkbench.focus-lifecycle.test.tsx` | test | 已验证 | [52工作台测试](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/workbench-reviewed.json) | 全文八维；合法RAF排队/原型与时钟隔离、卸载资源反例；完整原件可复验 |
| `packages/editor/src/ui/SpriteFrameWorkbench.test.tsx` | test | 已验证 | [Workbench responsibilities and pixel oracle](../evidence/QUALITY-PENDING-100-3/organization-editor-frame-workbench.json) | Actual parser/picker/canvas contracts and scoped cleanup;14 identities,21neighbors/TC0. F/G accepted,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 增量见[执行表第 161 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#滚动区域与文本)。 |
| `packages/editor/src/ui/SpriteFrameWorkbench.tsx` | product | 已验证 | [52剩余逐文件八维](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/approved-remaining-reviewed.json) | 有限用户批准与实际caller/oracle；原红/当前回归保留；统一门另核 增量见[执行表第 160 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#滚动区域与文本)。 |
| `packages/game/package.json` | product | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/game/src/__tests__/asset-fetch-fixture.ts` | fixture | 已验证 | [命名/职责与保全原件](../evidence/QUALITY-PENDING-100-3/organization-game-asset-fixtures.json) | 两历史主体F/G补审；7fixture及147asset consumer原身份/断言保全，共20文件154相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/__tests__/asset-fixtures.ts` | test | 已验证 | [QUALITY-PENDING-100-2](../evidence/QUALITY-PENDING-100-2/README.md) | 八维代码接受；本地统一门零诊断；cutscene-tests |
| `packages/game/src/__tests__/asset-load-scenario.ts` | fixture | 已验证 | [命名/职责与保全原件](../evidence/QUALITY-PENDING-100-3/organization-game-asset-fixtures.json) | 两历史主体F/G补审；7fixture及147asset consumer原身份/断言保全，共20文件154相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/__tests__/battle-fixture.test.ts` | test | 已验证 | [命名/职责与保全原件](../evidence/QUALITY-PENDING-100-3/organization-game-fixture-specs.json) | 两历史主体F/G补审；7fixture及147asset consumer原身份/断言保全，共20文件154相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/__tests__/battle-fixture.ts` | fixture | 已验证 | [战斗夹具职责/同版本原件](../evidence/QUALITY-PENDING-100-3/organization-game-battle-fixtures.json) | 原H一个历史主体按记录/装配/脚本随机分责；825相邻/TC0、38consumer仅随动。F/G补齐，统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/__tests__/battle-records.ts` | fixture | 已验证 | [战斗夹具职责/同版本原件](../evidence/QUALITY-PENDING-100-3/organization-game-battle-fixtures.json) | 原H一个历史主体按记录/装配/脚本随机分责；825相邻/TC0、38consumer仅随动。F/G补齐，统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/__tests__/canvas-host.ts` | test | 已验证 | [QUALITY-PENDING-100-2](../evidence/QUALITY-PENDING-100-2/README.md) | 八维代码接受；本地统一门零诊断；新增测试宿主叶不计101主体 |
| `packages/game/src/__tests__/dialog-fixtures.ts` | test | 已验证 | [对话模块当前八维与原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/dialog-quality/README.md) | 逐文件A–H与实际caller/typed输入/oracle/排重；105直接+427相邻，重叠刷新不相加；全仓/coverage/PR待全部pre94 |
| `packages/game/src/__tests__/menu-clock-fixture.ts` | fixture | 已验证 | [Menu state / A-H / exact identities / raw](../evidence/QUALITY-PENDING-100-3/organization-menu-text-clock.json) | 44state identities +161import-only renderer identities;251neighbors/TC0,unified gates pending;no newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/__tests__/menu-text-fixture.ts` | fixture | 已验证 | [Menu state / A-H / exact identities / raw](../evidence/QUALITY-PENDING-100-3/organization-menu-text-clock.json) | 44state identities +161import-only renderer identities;251neighbors/TC0,unified gates pending;no newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/__tests__/png-atlas.ts` | fixture | 已验证 | [命名/职责与保全原件](../evidence/QUALITY-PENDING-100-3/organization-game-asset-fixtures.json) | 两历史主体F/G补审；7fixture及147asset consumer原身份/断言保全，共20文件154相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/__tests__/precache-client-host.ts` | fixture | 已验证 | [预缓存八维／41身份／真实反控](../evidence/QUALITY-PENDING-100-3/organization-shell-precache.json) | client9/统一UI27/widget5；显式生命周期正文保全，三旧绿新红与ready失败清理，90相邻/TC0；统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/__tests__/precache-ui-host.ts` | fixture | 已验证 | [预缓存八维／41身份／真实反控](../evidence/QUALITY-PENDING-100-3/organization-shell-precache.json) | client9/统一UI27/widget5；显式生命周期正文保全，三旧绿新红与ready失败清理，90相邻/TC0；统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/__tests__/rgba-png.ts` | fixture | 已验证 | [真实职责与完整旧合同保全](../evidence/QUALITY-PENDING-100-3/organization-game-png-tests.json) | 历史F/G已补；PNG六合同、render38consumer253身份不变，统一门待，无新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/__tests__/rix-fixture.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/game/src/__tests__/scene-cache-fixtures.ts` | fixture | 已验证 | [模块职责/完整身份和旧证据链](../evidence/QUALITY-PENDING-100-3/organization-game-cache-tests.json) | F/G与必要helper/生命周期整改；三模块19/29/20原身份全保留，68共同相邻/TC0；统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/__tests__/scripted-rng.test.ts` | test | 已验证 | [命名/职责与保全原件](../evidence/QUALITY-PENDING-100-3/organization-game-fixture-specs.json) | 两历史主体F/G补审；7fixture及147asset consumer原身份/断言保全，共20文件154相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/__tests__/scripted-rng.ts` | fixture | 已验证 | [战斗夹具职责/同版本原件](../evidence/QUALITY-PENDING-100-3/organization-game-battle-fixtures.json) | 原H一个历史主体按记录/装配/脚本随机分责；825相邻/TC0、38consumer仅随动。F/G补齐，统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/analytics/analytics-consent-ui.test.ts` | test | 已验证 | [analytics逐文件A–H及集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/analytics-closeout.json) | 当前同窗生产caller/独立oracle；旧反控据版本复用，类型及测试隔离/判别力已整改；不附带实网/跨realm/广域main信用 |
| `packages/game/src/analytics/analytics-consent-ui.ts` | product | 已验证 | [本窗逐文件八维与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/game-actions-mobile/review.json) | 原合同与当前caller/源码绑定成立；必要结构/测试/授权重试返工及集中零诊断门已核；上下文、硬件或广域文件不附带关闭 |
| `packages/game/src/analytics/analytics-consent.boundaries.test.ts` | test | 已验证 | [analytics逐文件A–H及集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/analytics-closeout.json) | 当前同窗生产caller/独立oracle；旧反控据版本复用，类型及测试隔离/判别力已整改；不附带实网/跨realm/广域main信用 |
| `packages/game/src/analytics/analytics-consent.test.ts` | test | 已验证 | [analytics逐文件A–H及集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/analytics-closeout.json) | 当前同窗生产caller/独立oracle；旧反控据版本复用，类型及测试隔离/判别力已整改；不附带实网/跨realm/广域main信用 |
| `packages/game/src/analytics/analytics-consent.ts` | product | 已验证 | [analytics逐文件A–H及集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/analytics-closeout.json) | 当前同窗生产caller/独立oracle；旧反控据版本复用，类型及测试隔离/判别力已整改；不附带实网/跨realm/广域main信用 |
| `packages/game/src/analytics/google-analytics.boundaries.test.ts` | test | 已验证 | [analytics逐文件A–H及集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/analytics-closeout.json) | 当前同窗生产caller/独立oracle；旧反控据版本复用，类型及测试隔离/判别力已整改；不附带实网/跨realm/广域main信用 |
| `packages/game/src/analytics/google-analytics.install-failure.test.ts` | test | 已验证 | [analytics逐文件A–H及集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/analytics-closeout.json) | 当前同窗生产caller/独立oracle；旧反控据版本复用，类型及测试隔离/判别力已整改；不附带实网/跨realm/广域main信用 |
| `packages/game/src/analytics/google-analytics.test-fixtures.ts` | fixture | 已验证 | [analytics逐文件A–H及集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/analytics-closeout.json) | 当前同窗生产caller/独立oracle；旧反控据版本复用，类型及测试隔离/判别力已整改；不附带实网/跨realm/广域main信用 |
| `packages/game/src/analytics/google-analytics.test.ts` | test | 已验证 | [analytics逐文件A–H及集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/analytics-closeout.json) | 当前同窗生产caller/独立oracle；旧反控据版本复用，类型及测试隔离/判别力已整改；不附带实网/跨realm/广域main信用 |
| `packages/game/src/analytics/google-analytics.ts` | product | 已验证 | [analytics逐文件A–H及集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/analytics-closeout.json) | 当前同窗生产caller/独立oracle；旧反控据版本复用，类型及测试隔离/判别力已整改；不附带实网/跨realm/广域main信用 |
| `packages/game/src/analytics/install-analytics.test.ts` | test | 已验证 | [本窗逐文件八维与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/game-actions-mobile/review.json) | 原合同与当前caller/源码绑定成立；必要结构/测试/授权重试返工及集中零诊断门已核；上下文、硬件或广域文件不附带关闭 |
| `packages/game/src/analytics/install-analytics.ts` | product | 已验证 | [本窗逐文件八维与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/game-actions-mobile/review.json) | 原合同与当前caller/源码绑定成立；必要结构/测试/授权重试返工及集中零诊断门已核；上下文、硬件或广域文件不附带关闭 |
| `packages/game/src/assets/__tests__/snapshot-input.setup.ts` | fixture | 已验证 | [资产/渲染逐文件八维与原件](../evidence/QUALITY-TOOLS-CONTRACT-TESTS-1/asset-render/README.md) | 全文八维/caller/oracle及必要返工已核；本窗口统一门0诊断，发布另据受保护PR实际状态。 |
| `packages/game/src/assets/dialog-assets.lifecycle.test.ts` | test | 已验证 | [模块职责/完整身份和旧证据链](../evidence/QUALITY-PENDING-100-3/organization-game-dialog-tests.json) | F/G与必要helper/生命周期整改；三模块19/29/20原身份全保留，68共同相邻/TC0；统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/assets/dialog-assets.loading.test.ts` | test | 已验证 | [模块职责/完整身份和旧证据链](../evidence/QUALITY-PENDING-100-3/organization-game-dialog-tests.json) | F/G与必要helper/生命周期整改；三模块19/29/20原身份全保留，68共同相邻/TC0；统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/assets/dialog-assets.ts` | product | 已验证 | [blob/宿主/对话有限收口](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3h/blob-quality/README.md) | 逐文件A–H/真实caller与独立oracle、资源/全局清理及退休合同已核；当前单次统一门完成，未授完整可玩宿主或shared格式真值 |
| `packages/game/src/assets/fetch-palette.test.ts` | test | 已验证 | [caller/职责与31身份原件](../evidence/QUALITY-PENDING-100-3/organization-game-load-tests.json) | loadAll三职责与fetchPalette独立caller；31旧身份/断言保留，38相邻/TC0；统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/assets/load-all-ui-frame-identity.test.ts` | test | 已验证 | [3h有限收口](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3h/assets-quality/module-closeout.json) | 三真实PNG/消费像素与缺边框错误合同，正式旧1绿2业务红→绿；typed夹具补核，非浏览器视觉认证 |
| `packages/game/src/assets/load-all.assembly.test.ts` | test | 已验证 | [caller/职责与31身份原件](../evidence/QUALITY-PENDING-100-3/organization-game-load-tests.json) | loadAll三职责与fetchPalette独立caller；31旧身份/断言保留，38相邻/TC0；统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/assets/load-all.boundaries.test.ts` | test | 已验证 | [caller/职责与31身份原件](../evidence/QUALITY-PENDING-100-3/organization-game-load-tests.json) | loadAll三职责与fetchPalette独立caller；31旧身份/断言保留，38相邻/TC0；统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/assets/load-all.optional-assets.test.ts` | test | 已验证 | [caller/职责与31身份原件](../evidence/QUALITY-PENDING-100-3/organization-game-load-tests.json) | loadAll三职责与fetchPalette独立caller；31旧身份/断言保留，38相邻/TC0；统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/assets/loader.ts` | product | 已验证 | [3h有限收口](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3h/assets-quality/module-closeout.json) | 真实caller/生命周期与完整八维复用；缺帧按获批原编号，六实际GOP样本/固定输入，当前模块集中门完成；不外推shared格式真值 |
| `packages/game/src/assets/png.test.ts` | test | 已验证 | [真实职责与完整旧合同保全](../evidence/QUALITY-PENDING-100-3/organization-game-png-tests.json) | 历史F/G已补；PNG六合同、render38consumer253身份不变，统一门待，无新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/assets/png.ts` | product | 已验证 | [RLE／snapshot／启动取消逐文件收口](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3h/rle-boot-quality/README.md) | 既有关闭按当前指纹和逐项八维刷新；不增加新关闭数，不授shared格式或完整启动视觉信用 |
| `packages/game/src/assets/rle-decode.test.ts` | test | 已验证 | [模块职责/完整身份和旧证据链](../evidence/QUALITY-PENDING-100-3/organization-game-dialog-tests.json) | F/G与必要helper/生命周期整改；三模块19/29/20原身份全保留，68共同相邻/TC0；统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/assets/rle-decode.ts` | product | 已验证 | [RLE／snapshot／启动取消逐文件收口](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3h/rle-boot-quality/README.md) | 逐文件A–H、真实caller/独立oracle及ownership/排重去向已核；本窗口冻结后集中门完成，仅指定合同接受 |
| `packages/game/src/assets/rng-blob-snapshot.test.ts` | test | 已验证 | [资产/渲染逐文件八维与原件](../evidence/QUALITY-TOOLS-CONTRACT-TESTS-1/asset-render/README.md) | 全文八维/caller/oracle及必要返工已核；本窗口统一门0诊断，发布另据受保护PR实际状态。 |
| `packages/game/src/assets/scene-cache.callbacks.test.ts` | test | 已验证 | [模块职责/完整身份和旧证据链](../evidence/QUALITY-PENDING-100-3/organization-game-cache-tests.json) | F/G与必要helper/生命周期整改；三模块19/29/20原身份全保留，68共同相邻/TC0；统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/assets/scene-cache.eviction.test.ts` | test | 已验证 | [模块职责/完整身份和旧证据链](../evidence/QUALITY-PENDING-100-3/organization-game-cache-tests.json) | F/G与必要helper/生命周期整改；三模块19/29/20原身份全保留，68共同相邻/TC0；统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/assets/scene-cache.lifecycle.test.ts` | test | 已验证 | [模块职责/完整身份和旧证据链](../evidence/QUALITY-PENDING-100-3/organization-game-cache-tests.json) | F/G与必要helper/生命周期整改；三模块19/29/20原身份全保留，68共同相邻/TC0；统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/assets/snapshot-input-boundaries.test.ts` | test | 已验证 | [资产/渲染逐文件八维与原件](../evidence/QUALITY-TOOLS-CONTRACT-TESTS-1/asset-render/README.md) | 全文八维/caller/oracle及必要返工已核；本窗口统一门0诊断，发布另据受保护PR实际状态。 |
| `packages/game/src/assets/sprite-blob-snapshot.test.ts` | test | 已验证 | [资产/渲染逐文件八维与原件](../evidence/QUALITY-TOOLS-CONTRACT-TESTS-1/asset-render/README.md) | 全文八维/caller/oracle及必要返工已核；本窗口统一门0诊断，发布另据受保护PR实际状态。 |
| `packages/game/src/assets/tileset-blob-snapshot.test.ts` | test | 已验证 | [RLE／snapshot／启动取消逐文件收口](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3h/rle-boot-quality/README.md) | 逐文件A–H、真实caller/独立oracle及ownership/排重去向已核；本窗口冻结后集中门完成，仅指定合同接受 |
| `packages/game/src/assets/tileset-blob.fetch.test.ts` | test | 已验证 | [模块职责/完整身份和旧证据链](../evidence/QUALITY-PENDING-100-3/organization-game-blob-tests.json) | F/G与必要helper/生命周期整改；三模块19/29/20原身份全保留，68共同相邻/TC0；统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/assets/tileset-blob.frames.test.ts` | test | 已验证 | [模块职责/完整身份和旧证据链](../evidence/QUALITY-PENDING-100-3/organization-game-blob-tests.json) | F/G与必要helper/生命周期整改；三模块19/29/20原身份全保留，68共同相邻/TC0；统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/assets/tileset-blob.gzip.test.ts` | test | 已验证 | [模块职责/完整身份和旧证据链](../evidence/QUALITY-PENDING-100-3/organization-game-blob-tests.json) | F/G与必要helper/生命周期整改；三模块19/29/20原身份全保留，68共同相邻/TC0；统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/assets/tileset-blob.ts` | product | 已验证 | [blob/宿主/对话有限收口](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3h/blob-quality/README.md) | 逐文件A–H/真实caller与独立oracle、资源/全局清理及退休合同已核；当前单次统一门完成，未授完整可玩宿主或shared格式真值 |
| `packages/game/src/core/battle/battle-opcodes.summon-slots.test.ts` | test | 已验证 | [Summon slot A-H and full identity/fixture proof](../evidence/QUALITY-PENDING-100-3/organization-summon-slots.json) | Four contracts retained; complete callback/helper/data/import proof,226 neighbors/TC0. TS missing-table coordinates no longer misattributed to SDLPal. F/G accepted, unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/__tests__/stats/e1-effective-stats.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/game/src/core/__tests__/stats/e2-equipment-effects.test.ts` | test | 已验证 | QUALITY-REVIEW-52-CLOSEOUT-1 | 装备/工厂/法术pair八维及原件闭合；统一门待全52，见game-equipment-fixtures.json。 |
| `packages/game/src/core/__tests__/stats/e3-player-stat-rows.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/game/src/core/__tests__/stats/e4-run-equip-script.test.ts` | test | 已验证 | QUALITY-REVIEW-52-CLOSEOUT-1 | 装备/工厂/法术pair八维及原件闭合；统一门待全52，见game-equipment-fixtures.json。 |
| `packages/game/src/core/__tests__/stats/e5-update-all-equipments.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/game/src/core/__tests__/stats/e6-resync-battle-role-stats.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/game/src/core/__tests__/stats/i1-party-status-readouts.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/game/src/core/__tests__/stats/i2-enemy-field-readouts.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/game/src/core/__tests__/stats/stats-test-fixtures.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/game/src/core/battle-role-projection.ts` | product | 已验证 | [GS／导出错误逐文件八维](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/gamestate-save-closeout/README.md) | 纯runtime/effect快照及HPMP回写；原出口/类型/全函数相同，独立投影职责，两个冲突槽判别力 |
| `packages/game/src/core/battle/__tests__/attack-mate.test.ts` | test | 已验证 | [本窗逐文件八维与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/game-actions-mobile/review.json) | 原合同与当前caller/源码绑定成立；必要结构/测试/授权重试返工及集中零诊断门已核；上下文、硬件或广域文件不附带关闭 |
| `packages/game/src/core/battle/__tests__/battle-dialog.test.ts` | test | 已验证 | [3s／3t代码验收八维与原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/battle-host-opcode-closeout/README.md) | 全文八维，typed真实状态，13→12精确合同迁移；两有效旧绿新单红，零诊断253相邻；代码接受，统一门延后 |
| `packages/game/src/core/battle/__tests__/battle-levelup.test.ts` | test | 已验证 | [经验/成长八维与集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/game-progression-input/README.md) | 原合同逐文件接受；已批准WORD输入与TS属性偏离区分，真实红绿/旧反控/原盘表及集中门零诊断；不扩大相邻系统/存档整体信用 |
| `packages/game/src/core/battle/__tests__/battle-opcodes.test.ts` | test | 已验证 | [Opcode producer/state A-H and identities](../evidence/QUALITY-PENDING-100-3/organization-opcode-controls.json) | Dialogue producers separated from state values; all meaningful assertions retained,1 positive duplicate subsumed with real replacement counter,236 neighbors/TC0. F/G accepted; unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/battle/__tests__/battle-state.test.ts` | test | 已验证 | [Battle test A-H and identities](../evidence/QUALITY-PENDING-100-3/organization-battle-state.json) | Original contracts retained; responsibility grouping, full helper/body proof and shared234 neighbor/TC0. F/G accepted, unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/battle/__tests__/battle-system.test.ts` | test | 已验证 | [3s／3t代码验收八维与原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/battle-host-opcode-closeout/README.md) | 复用全文/差异补读，合法hydrate/资源Owner与14显式maxHP；真实fled收尾/79与16 oracle；186身份、266相邻/实际3合击与两业务单红；代码接受，统一门延后 |
| `packages/game/src/core/battle/__tests__/formulas.test.ts` | test | 已验证 | [获批数值／姓名窄修八维](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/approved-boundaries/README.md) | 继承完整八维，正式两红后131绿／TC0；极值速度按用户选择保留TS；不授统一门信用 |
| `packages/game/src/core/battle/__tests__/magic-animation-contracts.ts` | test | 已验证 | QUALITY-REVIEW-52-CLOSEOUT-1 | 新内部模块/编译合同A-H及226前后同集、7函数正文与TC反控，见magic-module-reviewed；原magic不代签。 |
| `packages/game/src/core/battle/__tests__/magic-damage.test.ts` | test | 已验证 | [获批数值／姓名窄修八维](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/approved-boundaries/README.md) | 继承完整八维，正式两红后131绿／TC0；极值速度按用户选择保留TS；不授统一门信用 |
| `packages/game/src/core/battle/__tests__/magic-numeric-assignment.test.ts` | test | 已验证 | [当前核心八维/反控与停止线](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/battle-core-closeout/README.md) | 具体八维/真实caller与有效旧反控复用；当前86核心+14状态构造及TC0；最终统一门延后 |
| `packages/game/src/core/battle/__tests__/magic-parity.test.ts` | test | 已验证 | QUALITY-REVIEW-52-CLOSEOUT-1 | 装备/工厂/法术pair八维及原件闭合；统一门待全52，见game-equipment-fixtures.json。 |
| `packages/game/src/core/battle/__tests__/status.test.ts` | test | 已验证 | [当前核心八维/反控与停止线](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/battle-core-closeout/README.md) | 具体八维/真实caller与有效旧反控复用；当前86核心+14状态构造及TC0；最终统一门延后 |
| `packages/game/src/core/battle/__tests__/turn-queue-parity.test.ts` | test | 已验证 | [当前核心八维/反控与停止线](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/battle-core-closeout/README.md) | 具体八维/真实caller与有效旧反控复用；当前86核心+14状态构造及TC0；最终统一门延后 |
| `packages/game/src/core/battle/__tests__/turn-queue.test.ts` | test | 已验证 | [当前核心八维/反控与停止线](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/battle-core-closeout/README.md) | 具体八维/真实caller与有效旧反控复用；当前86核心+14状态构造及TC0；最终统一门延后 |
| `packages/game/src/core/battle/action-availability.ts` | product | 已验证 | [3l当前八维及完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/battle-lifecycle-quality/README.md) | 规则/生命周期/测试合同按逐文件证据接受；统一门零诊断，整卡不外推核心广域或自然剧情。 |
| `packages/game/src/core/battle/actions/attack-mate.ts` | product | 已验证 | [本窗逐文件八维与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/game-actions-mobile/review.json) | 原合同与当前caller/源码绑定成立；必要结构/测试/授权重试返工及集中零诊断门已核；上下文、硬件或广域文件不附带关闭 |
| `packages/game/src/core/battle/actions/attack-effects.test.ts` | test | 已验证 | [Attack effect lookup A-H and identities](../evidence/QUALITY-PENDING-100-3/organization-attack-effects.json) | Real action lookup,2 identities retained; nonzero sprite/table discriminator, oldgreen/newbusinessred,208neighbors/TC0. F/G accepted; unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/battle/actions/attack.ts` | product | 已验证 | [本窗逐文件八维与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/game-actions-mobile/review.json) | 原合同与当前caller/源码绑定成立；必要结构/测试/授权重试返工及集中零诊断门已核；上下文、硬件或广域文件不附带关闭 |
| `packages/game/src/core/battle/actions/defend.ts` | product | 已验证 | [本窗逐文件八维与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/game-actions-mobile/review.json) | 原合同与当前caller/源码绑定成立；必要结构/测试/授权重试返工及集中零诊断门已核；上下文、硬件或广域文件不附带关闭 |
| `packages/game/src/core/battle/actions/flee.ts` | product | 已验证 | [本窗逐文件八维与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/game-actions-mobile/review.json) | 原合同与当前caller/源码绑定成立；必要结构/测试/授权重试返工及集中零诊断门已核；上下文、硬件或广域文件不附带关闭 |
| `packages/game/src/core/battle/actions/item-inventory-lifecycle.test.ts` | test | 已验证 | [52剩余逐文件八维](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/approved-remaining-reviewed.json) | 有限用户批准与实际caller/oracle；原红/当前回归保留；统一门另核 |
| `packages/game/src/core/battle/actions/item-poison-boundary.test.ts` | test | 已验证 | [物品上下文八维/原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/game-item-role-context-review.json) | 四旧case及其fixture/data守恒；四新身份核role0/4、all真实恢复与8D投影；289相邻/3724整包及集中门0诊断，不授完整战斗/视觉 |
| `packages/game/src/core/battle/actions/item.ts` | product | 已验证 | [52剩余逐文件八维](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/approved-remaining-reviewed.json) | 有限用户批准与实际caller/oracle；原红/当前回归保留；统一门另核 |
| `packages/game/src/core/battle/actions/magic-action-contract.ts` | product | 已验证 | QUALITY-REVIEW-52-CLOSEOUT-1 | 新内部模块/编译合同A-H及226前后同集、7函数正文与TC反控，见magic-module-reviewed；原magic不代签。 |
| `packages/game/src/core/battle/actions/magic-animation.ts` | product | 已验证 | QUALITY-REVIEW-52-CLOSEOUT-1 | 新内部模块/编译合同A-H及226前后同集、7函数正文与TC反控，见magic-module-reviewed；原magic不代签。 |
| `packages/game/src/core/battle/actions/magic.ts` | product | 已验证 | [52剩余逐文件八维](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/approved-remaining-reviewed.json) | 有限用户批准与实际caller/oracle；原红/当前回归保留；统一门另核 |
| `packages/game/src/core/battle/battle-dialog.ts` | product | 已验证 | [3s／3t代码验收八维与原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/battle-host-opcode-closeout/README.md) | 新叶全文八维，三个原函数体与薄公共委派守恒；3GS/5state依赖，精确35tick/文本反控；代码接受，统一门延后 |
| `packages/game/src/core/battle/battle-finalization-extra.test.ts` | test | 已验证 | [3w模块收口/逐文件八维与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3w-post-scripts/module-closeout.json) | 仅本文件明确合同；Extra/HPMP/默认role/逐敌等待反例与原生身份；全仓20443、official/protected及零诊断；不认证whole battle-system/event-system或视觉E2E |
| `packages/game/src/core/battle/battle-finalization.test.ts` | test | 已验证 | [结算成长窗口](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/battle-quality/README.md)；逐文件八维／实际caller及原生反控／当前模块门；详见review.json指定合同 | 仅本文件明确合同接受；3w非队员Extra／中间时序与3x WORD仍未闭合，未按包绿扩大信用 |
| `packages/game/src/core/battle/battle-finalization.ts` | product | 已验证 | [3w模块收口/逐文件八维与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3w-post-scripts/module-closeout.json) | 仅本文件明确合同；Extra/HPMP/默认role/逐敌等待反例与原生身份；全仓20443、official/protected及零诊断；不认证whole battle-system/event-system或视觉E2E |
| `packages/game/src/core/battle/battle-lifecycle.test-fixtures.ts` | test | 已验证 | [结算成长窗口](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/battle-quality/README.md)；逐文件八维／实际caller及原生反控／当前模块门；详见review.json指定合同 | 仅本文件明确合同接受；3w非队员Extra／中间时序与3x WORD仍未闭合，未按包绿扩大信用 |
| `packages/game/src/core/battle/battle-dialog.script.test.ts` | test | 已验证 | [Opcode producer/state A-H and identities](../evidence/QUALITY-PENDING-100-3/organization-opcode-controls.json) | Dialogue producers separated from state values; all meaningful assertions retained,1 positive duplicate subsumed with real replacement counter,236 neighbors/TC0. F/G accepted; unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/battle/battle-opcodes.ts` | product | 已验证 | [3s／3t代码验收八维与原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/battle-host-opcode-closeout/README.md) | 全文当前C–H/既有primary、真实caller与明确设计裁定；四私有依赖收窄及数字映射去断言，三源完整JS守恒；代码接受，不附带其它广域源/集成信用 |
| `packages/game/src/core/battle/battle-positions.ts` | product | 已验证 | [当前核心八维/反控与停止线](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/battle-core-closeout/README.md) | 具体八维/真实caller与有效旧反控复用；当前86核心+14状态构造及TC0；最终统一门延后 |
| `packages/game/src/core/battle/battle-progression.hidden-exp.test.ts` | test | 已验证 | [Battle growth/outcome A-H and identities](../evidence/QUALITY-PENDING-100-3/organization-battle-outcomes.json) | Numeric5/screens6/postscript8/terminal6 separated;all25 identities and helper bodies preserved,228neighbors/TC0. F/G accepted; unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/battle/battle-progression.ts` | product | 已验证 | [经验/成长八维与集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/game-progression-input/README.md) | 原合同逐文件接受；已批准WORD输入与TS属性偏离区分，真实红绿/旧反控/原盘表及集中门零诊断；不扩大相邻系统/存档整体信用 |
| `packages/game/src/core/battle/battle-runtime-context.test.ts` | test | 已验证 | [结算成长窗口](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/battle-quality/README.md)；逐文件八维／实际caller及原生反控／当前模块门；详见review.json指定合同 | 仅本文件明确合同接受；3w非队员Extra／中间时序与3x WORD仍未闭合，未按包绿扩大信用 |
| `packages/game/src/core/battle/battle-runtime-context.ts` | product | 已验证 | [结算成长窗口](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/battle-quality/README.md)；逐文件八维／实际caller及原生反控／当前模块门；详见review.json指定合同 | 仅本文件明确合同接受；3w非队员Extra／中间时序与3x WORD仍未闭合，未按包绿扩大信用 |
| `packages/game/src/core/battle/battle-settlement-data.ts` | product | 已验证 | [结算成长窗口](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/battle-quality/README.md)；逐文件八维／实际caller及原生反控／当前模块门；详见review.json指定合同 | 仅本文件明确合同接受；3w非队员Extra／中间时序与3x WORD仍未闭合，未按包绿扩大信用 |
| `packages/game/src/core/battle/battle-settlement.screens.test.ts` | test | 已验证 | [Battle growth/outcome A-H and identities](../evidence/QUALITY-PENDING-100-3/organization-battle-outcomes.json) | Numeric5/screens6/postscript8/terminal6 separated;all25 identities and helper bodies preserved,228neighbors/TC0. F/G accepted; unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/battle/battle-settlement.scripts.test.ts` | test | 已验证 | [Battle growth/outcome A-H and identities](../evidence/QUALITY-PENDING-100-3/organization-battle-outcomes.json) | Numeric5/screens6/postscript8/terminal6 separated;all25 identities and helper bodies preserved,228neighbors/TC0. F/G accepted; unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/battle/battle-settlement.test-fixtures.ts` | test | 已验证 | [Battle growth/outcome A-H and identities](../evidence/QUALITY-PENDING-100-3/organization-battle-outcomes.json) | Numeric5/screens6/postscript8/terminal6 separated;all25 identities and helper bodies preserved,228neighbors/TC0. F/G accepted; unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/battle/battle-settlement.ts` | product | 已验证 | [3w模块收口/逐文件八维与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3w-post-scripts/module-closeout.json) | 仅本文件明确合同；Extra/HPMP/默认role/逐敌等待反例与原生身份；全仓20443、official/protected及零诊断；不认证whole battle-system/event-system或视觉E2E |
| `packages/game/src/core/battle/battle-state.ts` | product | 已验证 | [结算成长窗口](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/battle-quality/README.md)；逐文件八维／实际caller及原生反控／当前模块门；详见review.json指定合同 | 仅本文件明确合同接受；3w非队员Extra／中间时序与3x WORD仍未闭合，未按包绿扩大信用 |
| `packages/game/src/core/battle/battle-system.script-boundaries.test.ts` | test | 已验证 | [Battle growth/outcome A-H and identities](../evidence/QUALITY-PENDING-100-3/organization-battle-outcomes.json) | Numeric5/screens6/postscript8/terminal6 separated;all25 identities and helper bodies preserved,228neighbors/TC0. F/G accepted; unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/battle/battle-system.ts` | product | 已验证 | [3s／3t代码验收八维与原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/battle-host-opcode-closeout/README.md) | 复用全文/primary、主测与dialog拆分八维；canonical magic/Map/21出口守恒，186身份与实际收尾/动作反控；phase与伤亡/选择职责裁定有据，代码接受，统一门延后 |
| `packages/game/src/core/battle/formulas.ts` | product | 已验证 | [获批数值／姓名窄修八维](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/approved-boundaries/README.md) | 继承完整八维，正式两红后131绿／TC0；极值速度按用户选择保留TS；不授统一门信用 |
| `packages/game/src/core/battle/magic-damage.ts` | product | 已验证 | [获批数值／姓名窄修八维](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/approved-boundaries/README.md) | 继承完整八维，正式两红后131绿／TC0；极值速度按用户选择保留TS；不授统一门信用 |
| `packages/game/src/core/battle/player-condition.ts` | product | 已验证 | [3l当前八维及完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/battle-lifecycle-quality/README.md) | 规则/生命周期/测试合同按逐文件证据接受；统一门零诊断，整卡不外推核心广域或自然剧情。 |
| `packages/game/src/core/battle/simulated-magic-target.ts` | product | 已验证 | QUALITY-REVIEW-52-CLOSEOUT-1 | 装备/工厂/法术pair八维及原件闭合；统一门待全52，见game-equipment-fixtures.json。 |
| `packages/game/src/core/battle/status.ts` | product | 已验证 | [当前核心八维/反控与停止线](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/battle-core-closeout/README.md) | 具体八维/真实caller与有效旧反控复用；当前86核心+14状态构造及TC0；最终统一门延后 |
| `packages/game/src/core/battle/turn-queue.ts` | product | 已验证 | [当前核心八维/反控与停止线](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/battle-core-closeout/README.md) | 具体八维/真实caller与有效旧反控复用；当前86核心+14状态构造及TC0；最终统一门延后 |
| `packages/game/src/core/command-bus.test.ts` | test | 已验证 | [52剩余逐文件八维](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/approved-remaining-reviewed.json) | 有限用户批准与实际caller/oracle；原红/当前回归保留；统一门另核 |
| `packages/game/src/core/command-bus.ts` | product | 已验证 | [52剩余逐文件八维](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/approved-remaining-reviewed.json) | 有限用户批准与实际caller/oracle；原红/当前回归保留；统一门另核 |
| `packages/game/src/core/cross-module-boundaries.test.ts` | test | 已验证 | [3n／3q／3r代码验收八维与原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/core-scene-event-closeout/README.md) | 原范围逐文件八维与当前输入/具体设计裁定接受；原全文与当前变化/调用/owner已核；具体JS或批准边界保持，单例依赖/清理按当前域；509联合相邻/69Node、TC/lint0；代码accept，最终统一门待全部pre94 |
| `packages/game/src/core/dependency-ownership.test.ts` | test | 已验证 | [3n／3q／3r代码验收八维与原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/core-scene-event-closeout/README.md)  [52接口版本桥](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/approved-remaining-reviewed.json) | 原范围逐文件八维与当前输入/具体设计裁定接受；原全文与当前变化/调用/owner已核；具体JS或批准边界保持，单例依赖/清理按当前域；509联合相邻/69Node、TC/lint0；代码accept，最终统一门待全部pre94  本窗仅有限协议/实参版本桥，原全文信用复用，不新增关闭 |
| `packages/game/src/core/dialog-history.test.ts` | test | 已验证 | [3o／3p逐文件代码验收](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/mode-player-closeout/README.md) | 容量50旧7绿/新2红，反转快照旧7绿/新1红；完整100条顺序、trim及非连续同文本保留。 |
| `packages/game/src/core/dialog-history.ts` | product | 已验证 | [3o／3p逐文件代码验收](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/mode-player-closeout/README.md) | 7例补trim、非连续重复、独立100条oracle和传入快照不变，容量/反转两变异旧绿新红。 |
| `packages/game/src/core/equip-effect.test.ts` | test | 已验证 | [3o／3p逐文件代码验收](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/mode-player-closeout/README.md) | 新规则改为slot0普通毒+原script，slot1清零；不是删除失败断言。其它35例只作相邻执行。 |
| `packages/game/src/core/equip-effect.ts` | product | 已验证 | QUALITY-REVIEW-52-CLOSEOUT-1 | 装备/工厂/法术pair八维及原件闭合；统一门待全52，见game-equipment-fixtures.json。 |
| `packages/game/src/core/equipment-state.ts` | product | 已验证 | QUALITY-REVIEW-52-CLOSEOUT-1 | 装备/工厂/法术pair八维及原件闭合；统一门待全52，见game-equipment-fixtures.json。 |
| `packages/game/src/core/event-dialogue-pagination.test.ts` | test | 已验证 | [全文八维与姓名速度正式红绿](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/approved-boundaries/README.md)  [52接口版本桥](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/approved-remaining-reviewed.json) | 原10身份保留，真实event caller新增1独立慢速合同；无核心mock，确定时钟/逐例GS隔离  本窗仅有限协议/实参版本桥，原全文信用复用，不新增关闭 |
| `packages/game/src/core/event-object-scope.ts` | product | 已验证 | [3n／3q／3r代码验收八维与原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/core-scene-event-closeout/README.md) | 原范围逐文件八维与当前输入/具体设计裁定接受；原全文与当前变化/调用/owner已核；具体JS或批准边界保持，单例依赖/清理按当前域；509联合相邻/69Node、TC/lint0；代码accept，最终统一门待全部pre94 |
| `packages/game/src/core/event-opcode-player.state-transitions.test.ts` | test | 已验证 | [Event transitions A-H and identities](../evidence/QUALITY-PENDING-100-3/organization-event-transitions.json) | Player14/layer1/map2 separated by responsibility;17identities preserved,41neighbor bodies exact;427neighbors/TC0. F/G accepted; unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/event-opcode-player.test-fixtures.ts` | fixture | 已验证 | [3o／3p逐文件代码验收](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/mode-player-closeout/README.md) | 由61专项、2生命周期及36装备合同调用；损坏字段仅在个别拒绝测试中显式覆写。 本片仅[header/current-reference勘误](../evidence/QUALITY-PENDING-100-3/organization-event-transitions.json)，完整typed正文不变；保留既有内容信用，不新增整文件或F/G信用。 |
| `packages/game/src/core/event-opcode-player.test.ts` | test | 已验证 | [3o／3p逐文件代码验收](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/mode-player-closeout/README.md) | ownership结构约束加实际HPMP/装备/毒同步/升级/法术状态，状态结果不是仅mock次数。 |
| `packages/game/src/core/event-opcode-player.ts` | product | 已验证 | [3o／3p逐文件代码验收](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/mode-player-closeout/README.md) | 四测61身份槽位保留，typed hydrate fixture、精确告警与全队成功标志false/true补强；2个指定业务反控成立。；本窗同值ID导入/出口增量由[核心全文还原](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/minimap-closeout/review.json)承接，既有整文件接受不因原严格hash快检STALE而撤回 |
| `packages/game/src/core/event-system.object-layer.test.ts` | test | 已验证 | [Event transitions A-H and identities](../evidence/QUALITY-PENDING-100-3/organization-event-transitions.json) | Player14/layer1/map2 separated by responsibility;17identities preserved,41neighbor bodies exact;427neighbors/TC0. F/G accepted; unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/event-system.map-change.test.ts` | test | 已验证 | [Event transitions A-H and identities](../evidence/QUALITY-PENDING-100-3/organization-event-transitions.json) | Player14/layer1/map2 separated by responsibility;17identities preserved,41neighbor bodies exact;427neighbors/TC0. F/G accepted; unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/event-system.test.ts` | test | 已验证 | [3n／3q／3r代码验收八维与原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/core-scene-event-closeout/README.md)  [52接口版本桥](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/approved-remaining-reviewed.json) | 原范围逐文件八维与当前输入/具体设计裁定接受；原全文与当前变化/调用/owner已核；具体JS或批准边界保持，单例依赖/清理按当前域；509联合相邻/69Node、TC/lint0；代码accept，最终统一门待全部pre94  本窗仅有限协议/实参版本桥，原全文信用复用，不新增关闭 增量见[执行表第 345 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#第一阶段宿主复核)。 |
| `packages/game/src/core/event-system.ts` | product | 已验证 | [当前逐文件八维与地图红绿](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/bootstrap-quality/README.md)  [52接口版本桥](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/approved-remaining-reviewed.json) | 实际0x99拒绝由caller精确记录，原Error保留，不改游标/NPC/调度；正式业务红后391相邻/真实平台故障绿，原整文件关闭恢复  本窗仅有限协议/实参版本桥，原全文信用复用，不新增关闭 |
| `packages/game/src/core/game-state.sprites.test.ts` | test | 已验证 | [State initialization and sprite A-H](../evidence/QUALITY-PENDING-100-3/organization-game-state-leaves.json) | Sprite3 separate; status factory1 joins initialization;56 other callbacks exact,60 identities retained, sealed ownership control reused. Unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/game-state.test.ts` | test | 已验证 | [State initialization and sprite A-H](../evidence/QUALITY-PENDING-100-3/organization-game-state-leaves.json) | Sprite3 separate; status factory1 joins initialization;56 other callbacks exact,60 identities retained, sealed ownership control reused. Unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/game-state.ts` | product | 已验证 | [GS／导出错误逐文件八维](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/gamestate-save-closeout/README.md) | canonical模型/工厂与纯投影分责；误导注释、合法夹具和精确退役／字段迁移补齐，类型及全部执行逻辑保持 |
| `packages/game/src/core/inspect/__tests__/readout-fixture.ts` | fixture | 已验证 | [Readout responsibilities/ownership and15identities](../evidence/QUALITY-PENDING-100-3/organization-inspect-readouts.json) | F/G accepted;party6/enemy6/field2/ownership1,fullrecords preserved,maxHp real counter,42neighbors/TC0. Unifiedheavygates pending;0newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/inspect/battle-inspect.enemy.test.ts` | test | 已验证 | [Readout responsibilities/ownership and15identities](../evidence/QUALITY-PENDING-100-3/organization-inspect-readouts.json) | F/G accepted;party6/enemy6/field2/ownership1,fullrecords preserved,maxHp real counter,42neighbors/TC0. Unifiedheavygates pending;0newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/inspect/battle-inspect.field.test.ts` | test | 已验证 | [Readout responsibilities/ownership and15identities](../evidence/QUALITY-PENDING-100-3/organization-inspect-readouts.json) | F/G accepted;party6/enemy6/field2/ownership1,fullrecords preserved,maxHp real counter,42neighbors/TC0. Unifiedheavygates pending;0newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/inspect/battle-inspect.ownership.test.ts` | test | 已验证 | [Readout responsibilities/ownership and15identities](../evidence/QUALITY-PENDING-100-3/organization-inspect-readouts.json) | F/G accepted;party6/enemy6/field2/ownership1,fullrecords preserved,maxHp real counter,42neighbors/TC0. Unifiedheavygates pending;0newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/inspect/battle-inspect.party.test.ts` | test | 已验证 | [Readout responsibilities/ownership and15identities](../evidence/QUALITY-PENDING-100-3/organization-inspect-readouts.json) | F/G accepted;party6/enemy6/field2/ownership1,fullrecords preserved,maxHp real counter,42neighbors/TC0. Unifiedheavygates pending;0newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/inspect/battle-inspect.ts` | product | 已验证 | [五卡逐文件A–H](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/five-cards/review.json) | 本轮逐文件八维/真实caller及oracle/整改与反控成立；指定未跑视觉不继承；统一门见回执 |
| `packages/game/src/core/menu/__tests__/inventory-fixture.ts` | fixture | 已验证 | [Inventory responsibility/oracle/ownership](../evidence/QUALITY-PENDING-100-3/organization-inventory-state.json) | F/G supplement accepted;40old ->39retained+1directduplicate;12wholeItemrecords/4roles,2realoldgreen/newbusinessred counters,9files129/TC0. Unifiedheavygates pending;0newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/menu/__tests__/magic-cost-fixture.ts` | fixture | 已验证 | [pre94菜单逐文件A–H](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/menu-core-closeout.json) | 原卡合同、当前依赖/合法typed输入、测试判别力/隔离与必要质量返工成立；相邻广域模块不附带关闭 |
| `packages/game/src/core/menu/__tests__/magic-menu-catalog.ts` | fixture | 已验证 | [仙术状态逐文件八维与身份](../evidence/QUALITY-PENDING-100-3/organization-magic-menu-state.json) | 旧37身份按选人／请求／导航／生命周期保全；完整记录与选ID反控成立，F/G已补，统一门待大批收尾；0新关闭。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/menu/__tests__/magic-menu-scenario.ts` | fixture | 已验证 | [仙术状态逐文件八维与身份](../evidence/QUALITY-PENDING-100-3/organization-magic-menu-state.json) | 旧37身份按选人／请求／导航／生命周期保全；完整记录与选ID反控成立，F/G已补，统一门待大批收尾；0新关闭。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/menu/__tests__/magic-script-fixture.ts` | fixture | 已验证 | [Magic script responsibilities/oracles/version](../evidence/QUALITY-PENDING-100-3/organization-magic-runner.json) | Test F/G supplement accepted;35identities,20/11/4responsibilities,fullprogram/statefactory and2realwarningcounters. 116neighbors/TC0;newOBJECTdelta bounded separately;unifiedheavygates pending,0newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/menu/__tests__/trading-fixture.ts` | fixture | 已验证 | [Trading state/flow/fixture ownership](../evidence/QUALITY-PENDING-100-3/organization-trading-state.json) | F/G accepted;30identities,14wholeItemrecords,two casts replaced byreal typedstate/stackidentity,flow-onlycleanup.91neighbors/TC0;productscomments only completeAST. Unifiedheavygates pending,0newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/menu/equip-menu.test.ts` | test | 已验证 | [Equipment state A-H /22identities / full raw](../evidence/QUALITY-PENDING-100-3/organization-menu-equip-state.json) | Legal7Itemrecords,actualcashownership counter oldgreen/newred;130neighbors/TC0,product header-only wholeAST exact,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/menu/equip-menu.ts` | product | 已验证 | [Equipment state A-H /22identities / full raw](../evidence/QUALITY-PENDING-100-3/organization-menu-equip-state.json) | Legal7Itemrecords,actualcashownership counter oldgreen/newred;130neighbors/TC0,product header-only wholeAST exact,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/menu/in-game-magic-menu.casters.test.ts` | test | 已验证 | [仙术状态逐文件八维与身份](../evidence/QUALITY-PENDING-100-3/organization-magic-menu-state.json) | 旧37身份按选人／请求／导航／生命周期保全；完整记录与选ID反控成立，F/G已补，统一门待大批收尾；0新关闭。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/menu/in-game-magic-menu.lifecycle.test.ts` | test | 已验证 | [仙术状态逐文件八维与身份](../evidence/QUALITY-PENDING-100-3/organization-magic-menu-state.json) | 旧37身份按选人／请求／导航／生命周期保全；完整记录与选ID反控成立，F/G已补，统一门待大批收尾；0新关闭。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/menu/in-game-magic-menu.navigation.test.ts` | test | 已验证 | [仙术状态逐文件八维与身份](../evidence/QUALITY-PENDING-100-3/organization-magic-menu-state.json) | 旧37身份按选人／请求／导航／生命周期保全；完整记录与选ID反控成立，F/G已补，统一门待大批收尾；0新关闭。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/menu/in-game-magic-menu.requests.test.ts` | test | 已验证 | [仙术状态逐文件八维与身份](../evidence/QUALITY-PENDING-100-3/organization-magic-menu-state.json) | 旧37身份按选人／请求／导航／生命周期保全；完整记录与选ID反控成立，F/G已补，统一门待大批收尾；0新关闭。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/menu/in-game-magic-menu.ts` | product | 已验证 | [仙术状态逐文件八维与身份](../evidence/QUALITY-PENDING-100-3/organization-magic-menu-state.json) | 旧37身份按选人／请求／导航／生命周期保全；完整记录与选ID反控成立，F/G已补，统一门待大批收尾；0新关闭。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/menu/in-game-menu.test.ts` | test | 已验证 | [Menu state / A-H / exact identities / raw](../evidence/QUALITY-PENDING-100-3/organization-menu-state.json) | 44state identities +161import-only renderer identities;251neighbors/TC0,unified gates pending;no newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/menu/in-game-menu.ts` | product | 已验证 | [pre94菜单逐文件A–H](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/menu-core-closeout.json) | 原卡合同、当前依赖/合法typed输入、测试判别力/隔离与必要质量返工成立；相邻广域模块不附带关闭 |
| `packages/game/src/core/menu/inventory-action-menu.test.ts` | test | 已验证 | [Menu choices A-H /26identities / full raw](../evidence/QUALITY-PENDING-100-3/organization-menu-choices.json) | Action8/slot-state12/metadata6;125neighbors/TC0,source swap oldgreen/newred restored;unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/menu/inventory-action-menu.ts` | product | 已验证 | [pre94菜单逐文件A–H](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/menu-core-closeout.json) | 原卡合同、当前依赖/合法typed输入、测试判别力/隔离与必要质量返工成立；相邻广域模块不附带关闭 |
| `packages/game/src/core/menu/inventory-menu.navigation.test.ts` | test | 已验证 | [Inventory responsibility/oracle/ownership](../evidence/QUALITY-PENDING-100-3/organization-inventory-state.json) | F/G supplement accepted;40old ->39retained+1directduplicate;12wholeItemrecords/4roles,2realoldgreen/newbusinessred counters,9files129/TC0. Unifiedheavygates pending;0newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/menu/inventory-menu.rules.test.ts` | test | 已验证 | [Inventory responsibility/oracle/ownership](../evidence/QUALITY-PENDING-100-3/organization-inventory-state.json) | F/G supplement accepted;40old ->39retained+1directduplicate;12wholeItemrecords/4roles,2realoldgreen/newbusinessred counters,9files129/TC0. Unifiedheavygates pending;0newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/menu/inventory-menu.target.test.ts` | test | 已验证 | [Inventory responsibility/oracle/ownership](../evidence/QUALITY-PENDING-100-3/organization-inventory-state.json) | F/G supplement accepted;40old ->39retained+1directduplicate;12wholeItemrecords/4roles,2realoldgreen/newbusinessred counters,9files129/TC0. Unifiedheavygates pending;0newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/menu/inventory-menu.test.ts` | test | 已验证 | [Inventory responsibility/oracle/ownership](../evidence/QUALITY-PENDING-100-3/organization-inventory-state.json) | F/G supplement accepted;40old ->39retained+1directduplicate;12wholeItemrecords/4roles,2realoldgreen/newbusinessred counters,9files129/TC0. Unifiedheavygates pending;0newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/menu/inventory-menu.ts` | product | 已验证 | [Inventory responsibility/oracle/ownership](../evidence/QUALITY-PENDING-100-3/organization-inventory-state.json) | F/G supplement accepted;40old ->39retained+1directduplicate;12wholeItemrecords/4roles,2realoldgreen/newbusinessred counters,9files129/TC0. Unifiedheavygates pending;0newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/menu/item-select.test.ts` | test | 已验证 | [Selection A-H /15identities / actual raw](../evidence/QUALITY-PENDING-100-3/organization-menu-selection.json) | 5item flags /10spell-list contracts;108neighbors/TC0;product comment-only wholeAST exact,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/menu/item-select.ts` | product | 已验证 | [94–102当前逐文件八维与统一原件](../evidence/CODE-QUALITY-94/approved-closeout/README.md) | 用户批准的接口退休/整数槽合同、连接ownership及测试判别力已闭合；实际caller/旧证据复用与本轮A–H逐项有据，统一门零诊断；不附带关闭相邻广域文件 |
| `packages/game/src/core/menu/magic-script.control.test.ts` | test | 已验证 | [Magic script responsibilities/oracles/version](../evidence/QUALITY-PENDING-100-3/organization-magic-runner.json) | Test F/G supplement accepted;35identities,20/11/4responsibilities,fullprogram/statefactory and2realwarningcounters. 116neighbors/TC0;newOBJECTdelta bounded separately;unifiedheavygates pending,0newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/menu/magic-script.test.ts` | test | 已验证 | [Approved magic API and exact call/body proof](../evidence/QUALITY-PENDING-100-3/organization-magic-api.json) | User approved removal of2 unused args;7 targets/payment/entry behavior conserved;163neighbors/TC0 and2 refreshed warning counters. Review until unified gates;0newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/menu/magic-script.ts` | product | 已验证 | [Approved magic API and exact call/body proof](../evidence/QUALITY-PENDING-100-3/organization-magic-api.json) | User approved removal of2 unused args;7 targets/payment/entry behavior conserved;163neighbors/TC0 and2 refreshed warning counters. Review until unified gates;0newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/menu/magic-script.vitals.test.ts` | test | 已验证 | [Magic script responsibilities/oracles/version](../evidence/QUALITY-PENDING-100-3/organization-magic-runner.json) | Test F/G supplement accepted;35identities,20/11/4responsibilities,fullprogram/statefactory and2realwarningcounters. 116neighbors/TC0;newOBJECTdelta bounded separately;unifiedheavygates pending,0newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/menu/magic-select.test.ts` | test | 已验证 | [Selection A-H /15identities / actual raw](../evidence/QUALITY-PENDING-100-3/organization-menu-selection.json) | 5item flags /10spell-list contracts;108neighbors/TC0;product comment-only wholeAST exact,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/menu/magic-select.ts` | product | 已验证 | [Selection A-H /15identities / actual raw](../evidence/QUALITY-PENDING-100-3/organization-menu-selection.json) | 5item flags /10spell-list contracts;108neighbors/TC0;product comment-only wholeAST exact,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/menu/menu-colors.ts` | product | 已验证 | [renderer逐文件A–H/合同迁移/集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/renderer-gates.json) | 明确原范围/共享叶/合法相邻fixture的八维与必要返工成立；无产品机制/存档/接口变化；宽域与未跑E2E不附带关闭 |
| `packages/game/src/core/menu/menu-driver.test.ts` | test | 已验证 | [94–102当前逐文件八维与统一原件](../evidence/CODE-QUALITY-94/approved-closeout/README.md) | 用户批准的接口退休/整数槽合同、连接ownership及测试判别力已闭合；实际caller/旧证据复用与本轮A–H逐项有据，统一门零诊断；不附带关闭相邻广域文件 |
| `packages/game/src/core/menu/menu-driver.ts` | product | 已验证 | [Approved magic API and exact call/body proof](../evidence/QUALITY-PENDING-100-3/organization-magic-api.json) | User approved removal of2 unused args;7 targets/payment/entry behavior conserved;163neighbors/TC0 and2 refreshed warning counters. Review until unified gates;0newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/menu/menu-mode.test.ts` | test | 已验证 | [pre94菜单逐文件A–H](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/menu-core-closeout.json) | 原卡合同、当前依赖/合法typed输入、测试判别力/隔离与必要质量返工成立；相邻广域模块不附带关闭 |
| `packages/game/src/core/menu/menu-mode.ts` | product | 已验证 | [pre94菜单逐文件A–H](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/menu-core-closeout.json) | 原卡合同、当前依赖/合法typed输入、测试判别力/隔离与必要质量返工成立；相邻广域模块不附带关闭 |
| `packages/game/src/core/menu/menu-stack.ts` | product | 已验证 | [pre94菜单逐文件A–H](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/menu-core-closeout.json) | 原卡合同、当前依赖/合法typed输入、测试判别力/隔离与必要质量返工成立；相邻广域模块不附带关闭 |
| `packages/game/src/core/menu/opening-menu.test.ts` | test | 已验证 | [Menu state / A-H / exact identities / raw](../evidence/QUALITY-PENDING-100-3/organization-menu-state.json) | 44state identities +161import-only renderer identities;251neighbors/TC0,unified gates pending;no newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/menu/opening-menu.ts` | product | 已验证 | [94–102当前逐文件八维与统一原件](../evidence/CODE-QUALITY-94/approved-closeout/README.md) | 用户批准的接口退休/整数槽合同、连接ownership及测试判别力已闭合；实际caller/旧证据复用与本轮A–H逐项有据，统一门零诊断；不附带关闭相邻广域文件 |
| `packages/game/src/core/menu/player-status.test.ts` | test | 已验证 | [94–102当前逐文件八维与统一原件](../evidence/CODE-QUALITY-94/approved-closeout/README.md) | 用户批准的接口退休/整数槽合同、连接ownership及测试判别力已闭合；实际caller/旧证据复用与本轮A–H逐项有据，统一门零诊断；不附带关闭相邻广域文件 |
| `packages/game/src/core/menu/player-status.ts` | product | 已验证 | [94–102当前逐文件八维与统一原件](../evidence/CODE-QUALITY-94/approved-closeout/README.md) | 用户批准的接口退休/整数槽合同、连接ownership及测试判别力已闭合；实际caller/旧证据复用与本轮A–H逐项有据，统一门零诊断；不附带关闭相邻广域文件 |
| `packages/game/src/core/menu/primitives.test.ts` | test | 已验证 | [Menu state / A-H / exact identities / raw](../evidence/QUALITY-PENDING-100-3/organization-menu-state.json) | 44state identities +161import-only renderer identities;251neighbors/TC0,unified gates pending;no newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/menu/primitives.ts` | product | 已验证 | [94–102当前逐文件八维与统一原件](../evidence/CODE-QUALITY-94/approved-closeout/README.md) | 用户批准的接口退休/整数槽合同、连接ownership及测试判别力已闭合；实际caller/旧证据复用与本轮A–H逐项有据，统一门零诊断；不附带关闭相邻广域文件 |
| `packages/game/src/core/menu/save-slot-menu.metadata.test.ts` | test | 已验证 | [Menu choices A-H /26identities / full raw](../evidence/QUALITY-PENDING-100-3/organization-menu-choices.json) | Action8/slot-state12/metadata6;125neighbors/TC0,source swap oldgreen/newred restored;unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/menu/save-slot-menu.test.ts` | test | 已验证 | [Menu choices A-H /26identities / full raw](../evidence/QUALITY-PENDING-100-3/organization-menu-choices.json) | Action8/slot-state12/metadata6;125neighbors/TC0,source swap oldgreen/newred restored;unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/menu/save-slot-menu.ts` | product | 已验证 | [CODE-QUALITY-100 Codex当前独立复核](../evidence/CODE-QUALITY-100/codex-current-review.md)；menu-driver 标题/系统 save-load caller、draw-menu SlotMeta oracle、Save API/IDB 边界、sdlpal uigame.c:169-242 | 选择状态、1-based/defaultSlot、非顺序 id、空表与异步元数据 ownership 逐文件核验；无 schema/写路径或直接产品缺陷 |
| `packages/game/src/core/menu/sell-menu.test.ts` | test | 已验证 | [Trading state/flow/fixture ownership](../evidence/QUALITY-PENDING-100-3/organization-trading-state.json) | F/G accepted;30identities,14wholeItemrecords,two casts replaced byreal typedstate/stackidentity,flow-onlycleanup.91neighbors/TC0;productscomments only completeAST. Unifiedheavygates pending,0newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/menu/sell-menu.ts` | product | 已验证 | [Trading state/flow/fixture ownership](../evidence/QUALITY-PENDING-100-3/organization-trading-state.json) | F/G accepted;30identities,14wholeItemrecords,two casts replaced byreal typedstate/stackidentity,flow-onlycleanup.91neighbors/TC0;productscomments only completeAST. Unifiedheavygates pending,0newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/menu/shop-menu.flow.test.ts` | test | 已验证 | [Trading state/flow/fixture ownership](../evidence/QUALITY-PENDING-100-3/organization-trading-state.json) | F/G accepted;30identities,14wholeItemrecords,two casts replaced byreal typedstate/stackidentity,flow-onlycleanup.91neighbors/TC0;productscomments only completeAST. Unifiedheavygates pending,0newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/menu/shop-menu.test.ts` | test | 已验证 | [Trading state/flow/fixture ownership](../evidence/QUALITY-PENDING-100-3/organization-trading-state.json) | F/G accepted;30identities,14wholeItemrecords,two casts replaced byreal typedstate/stackidentity,flow-onlycleanup.91neighbors/TC0;productscomments only completeAST. Unifiedheavygates pending,0newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/menu/shop-menu.ts` | product | 已验证 | [Trading state/flow/fixture ownership](../evidence/QUALITY-PENDING-100-3/organization-trading-state.json) | F/G accepted;30identities,14wholeItemrecords,two casts replaced byreal typedstate/stackidentity,flow-onlycleanup.91neighbors/TC0;productscomments only completeAST. Unifiedheavygates pending,0newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/core/mode.test.ts` | test | 已验证 | [3o／3p逐文件代码验收](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/mode-player-closeout/README.md)  [52接口版本桥](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/approved-remaining-reviewed.json) | 五gate与五fade/tail的触发/等待条件不同，两个一夜过去例分别防提前淡入和尾帧被吃，保留。  本窗仅有限协议/实参版本桥，原全文信用复用，不新增关闭 |
| `packages/game/src/core/mode.ts` | product | 已验证 | [3o／3p逐文件代码验收](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/mode-player-closeout/README.md)  [52接口版本桥](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/approved-remaining-reviewed.json) | 全文八维复用，获批scene接口清理有版本桥；不恢复不用bus  本窗仅有限协议/实参版本桥，原全文信用复用，不新增关闭 |
| `packages/game/src/core/npc-walk-frame.ts` | product | 已验证 | [3n／3q／3r代码验收八维与原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/core-scene-event-closeout/README.md) | 原范围逐文件八维与当前输入/具体设计裁定接受；原全文与当前变化/调用/owner已核；具体JS或批准边界保持，单例依赖/清理按当前域；509联合相邻/69Node、TC/lint0；代码accept，最终统一门待全部pre94 |
| `packages/game/src/core/palette-fade.test.ts` | test | 已验证 | [3n／3q／3r代码验收八维与原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/core-scene-event-closeout/README.md) | 原范围逐文件八维与当前输入/具体设计裁定接受；离散步骤/快照及C正常网格与TS展开域分清，既有四反控复用；509联合相邻/69Node、TC/lint0；代码accept，最终统一门待全部pre94 |
| `packages/game/src/core/palette-fade.ts` | product | 已验证 | [3n／3q／3r代码验收八维与原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/core-scene-event-closeout/README.md) | 原范围逐文件八维与当前输入/具体设计裁定接受；离散步骤/快照及C正常网格与TS展开域分清，既有四反控复用；509联合相邻/69Node、TC/lint0；代码accept，最终统一门待全部pre94 |
| `packages/game/src/core/player-poison-equipment-lifecycle.test.ts` | test | 已验证 | [3o／3p逐文件代码验收](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/mode-player-closeout/README.md) | 7合同与真实同步caller；嵌套／重复／自解毒／移位／异常，各有精确业务oracle |
| `packages/game/src/core/player-poison-state.ts` | product | 已验证 | [3o／3p逐文件代码验收](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/mode-player-closeout/README.md) | 获批入口先占槽／record续点及Wear前移；四业务红、单红反控、491相邻；全仓门待全部pre94 |
| `packages/game/src/core/rng.test.ts` | test | 已验证 | [当前核心八维/反控与停止线](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/battle-core-closeout/README.md) | 八身份保留；17000弱抽样改精确向量，两旧8绿→两新各7绿1指定业务红；旧弱信用不自动继承 |
| `packages/game/src/core/rng.ts` | product | 已验证 | [当前核心八维/反控与停止线](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/battle-core-closeout/README.md) | 具体八维/真实caller与有效旧反控复用；当前86核心+14状态构造及TC0；最终统一门延后 |
| `packages/game/src/core/save/__tests__/api.test.ts` | test | 已验证 | [94–102当前逐文件八维与统一原件](../evidence/CODE-QUALITY-94/approved-closeout/README.md) | 用户批准的接口退休/整数槽合同、连接ownership及测试判别力已闭合；实际caller/旧证据复用与本轮A–H逐项有据，统一门零诊断；不附带关闭相邻广域文件 |
| `packages/game/src/core/save/__tests__/indexed-db.test.ts` | test | 已验证 | [94–102当前逐文件八维与统一原件](../evidence/CODE-QUALITY-94/approved-closeout/README.md) | 用户批准的接口退休/整数槽合同、连接ownership及测试判别力已闭合；实际caller/旧证据复用与本轮A–H逐项有据，统一门零诊断；不附带关闭相邻广域文件 |
| `packages/game/src/core/save/__tests__/slot-domain.test.ts` | test | 已验证 | [94–102当前逐文件八维与统一原件](../evidence/CODE-QUALITY-94/approved-closeout/README.md) | 用户批准的接口退休/整数槽合同、连接ownership及测试判别力已闭合；实际caller/旧证据复用与本轮A–H逐项有据，统一门零诊断；不附带关闭相邻广域文件 |
| `packages/game/src/core/save/api.ts` | product | 已验证 | [94–102当前逐文件八维与统一原件](../evidence/CODE-QUALITY-94/approved-closeout/README.md) | 用户批准的接口退休/整数槽合同、连接ownership及测试判别力已闭合；实际caller/旧证据复用与本轮A–H逐项有据，统一门零诊断；不附带关闭相邻广域文件 |
| `packages/game/src/core/save/data.ts` | product | 已验证 | [CODE59/60逐文件A–H与冻结门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/save-v1-local.json) | 具体合同/红绿或有效既有反控、原生入口及全门零诊断；不附带关闭相邻广域源 |
| `packages/game/src/core/save/indexed-db.ts` | product | 已验证 | [94–102当前逐文件八维与统一原件](../evidence/CODE-QUALITY-94/approved-closeout/README.md) | 用户批准的接口退休/整数槽合同、连接ownership及测试判别力已闭合；实际caller/旧证据复用与本轮A–H逐项有据，统一门零诊断；不附带关闭相邻广域文件 |
| `packages/game/src/core/save/v1-battle.ts` | product | 已验证 | [CODE59/60逐文件A–H与冻结门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/save-v1-local.json) | 具体合同/红绿或有效既有反控、原生入口及全门零诊断；不附带关闭相邻广域源 |
| `packages/game/src/core/save/v1-shape.ts` | product | 已验证 | [CODE59/60逐文件A–H与冻结门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/save-v1-local.json) | 具体合同/红绿或有效既有反控、原生入口及全门零诊断；不附带关闭相邻广域源 |
| `packages/game/src/core/save/v1-world.ts` | product | 已验证 | [CODE59/60逐文件A–H与冻结门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/save-v1-local.json) | 具体合同/红绿或有效既有反控、原生入口及全门零诊断；不附带关闭相邻广域源 |
| `packages/game/src/core/save/v1.ts` | product | 已验证 | [经验/成长八维与集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/game-progression-input/README.md) | 原合同逐文件接受；已批准WORD输入与TS属性偏离区分，真实红绿/旧反控/原盘表及集中门零诊断；不扩大相邻系统/存档整体信用 |
| `packages/game/src/core/scene-collision.test.ts` | test | 已验证 | [3n／3q／3r代码验收八维与原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/core-scene-event-closeout/README.md) | 原范围逐文件八维与当前输入/具体设计裁定接受；获准清两脚本字段/未用bus，保留GS真实脚本及目录；107身份及既有合同迁移/反控复用；509联合相邻/69Node、TC/lint0；代码accept，最终统一门待全部pre94 |
| `packages/game/src/core/scene-collision.ts` | product | 已验证 | [3n／3q／3r代码验收八维与原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/core-scene-event-closeout/README.md) | 原范围逐文件八维与当前输入/具体设计裁定接受；获准清两脚本字段/未用bus，保留GS真实脚本及目录；107身份及既有合同迁移/反控复用；509联合相邻/69Node、TC/lint0；代码accept，最终统一门待全部pre94 |
| `packages/game/src/core/scene-context.ts` | product | 已验证 | [3n／3q／3r代码验收八维与原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/core-scene-event-closeout/README.md) | 原范围逐文件八维与当前输入/具体设计裁定接受；获准清两脚本字段/未用bus，保留GS真实脚本及目录；107身份及既有合同迁移/反控复用；509联合相邻/69Node、TC/lint0；代码accept，最终统一门待全部pre94 |
| `packages/game/src/core/scene-identity.ts` | product | 已验证 | [当前逐文件八维与地图红绿](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/bootstrap-quality/README.md) | 单一地图身份store，实际场景/历史/tools调用；仅注释同步新获批map-only writer，执行正文不变，7native输入复验 |
| `packages/game/src/core/scene-loading.test.ts` | test | 已验证 | [3n／3q／3r代码验收八维与原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/core-scene-event-closeout/README.md) | 原范围逐文件八维与当前输入/具体设计裁定接受；获准清两脚本字段/未用bus，保留GS真实脚本及目录；107身份及既有合同迁移/反控复用；509联合相邻/69Node、TC/lint0；代码accept，最终统一门待全部pre94 |
| `packages/game/src/core/scene-loading.ts` | product | 已验证 | [3n／3q／3r代码验收八维与原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/core-scene-event-closeout/README.md) | 原范围逐文件八维与当前输入/具体设计裁定接受；获准清两脚本字段/未用bus，保留GS真实脚本及目录；107身份及既有合同迁移/反控复用；509联合相邻/69Node、TC/lint0；代码accept，最终统一门待全部pre94 |
| `packages/game/src/core/scene-system-search.test.ts` | test | 已验证 | [3o／3p逐文件代码验收](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/mode-player-closeout/README.md) | 阈值内/外、隐藏/自动触碰排除、far末端与first-cell优先分别可判别；不声称覆盖全部朝向/同点竞争。 |
| `packages/game/src/core/scene-system-search.ts` | product | 已验证 | [3o／3p逐文件代码验收](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/mode-player-closeout/README.md) | 12例逐例核独立坐标/边界/首命中oracle；未变测试复用既有六旧绿新单红，不为未改代码重跑全部变异。 |
| `packages/game/src/core/scene-system.test.ts` | test | 已验证 | [3n／3q／3r代码验收八维与原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/core-scene-event-closeout/README.md)  [52接口版本桥](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/approved-remaining-reviewed.json) | 原范围逐文件八维与当前输入/具体设计裁定接受；获准清两脚本字段/未用bus，保留GS真实脚本及目录；107身份及既有合同迁移/反控复用；509联合相邻/69Node、TC/lint0；代码accept，最终统一门待全部pre94  本窗仅有限协议/实参版本桥，原全文信用复用，不新增关闭 |
| `packages/game/src/core/scene-system.ts` | product | 已验证 | [3n／3q／3r代码验收八维与原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/core-scene-event-closeout/README.md) | 原范围逐文件八维与当前输入/具体设计裁定接受；获准清两脚本字段/未用bus，保留GS真实脚本及目录；107身份及既有合同迁移/反控复用；509联合相邻/69Node、TC/lint0；代码accept，最终统一门待全部pre94 |
| `packages/game/src/core/scene.test-fixtures.ts` | fixture | 已验证 | [3n／3q／3r代码验收八维与原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/core-scene-event-closeout/README.md) | 原范围逐文件八维与当前输入/具体设计裁定接受；获准清两脚本字段/未用bus，保留GS真实脚本及目录；107身份及既有合同迁移/反控复用；509联合相邻/69Node、TC/lint0；代码accept，最终统一门待全部pre94 |
| `packages/game/src/core/script-catalog.ts` | product | 已验证 | [3n／3q／3r代码验收八维与原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/core-scene-event-closeout/README.md) | 原范围逐文件八维与当前输入/具体设计裁定接受；原全文与当前变化/调用/owner已核；具体JS或批准边界保持，单例依赖/清理按当前域；509联合相邻/69Node、TC/lint0；代码accept，最终统一门待全部pre94 |
| `packages/game/src/core/script-opcode-ids.ts` | product | 已验证 | [CODE56逐文件八维与绑定证明](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/minimap-closeout/README.md) | 原scope及内部纯叶明确代码接受；22直接/32相邻、330核心与TC；旧九反控复用、新成功缓存业务单红，身份保持；全仓/coverage/PR待全部pre94 |
| `packages/game/src/core/word-lookup.ts` | product | 已验证 | [3n／3q／3r代码验收八维与原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/core-scene-event-closeout/README.md) | 原范围逐文件八维与当前输入/具体设计裁定接受；原全文与当前变化/调用/owner已核；具体JS或批准边界保持，单例依赖/清理按当前域；509联合相邻/69Node、TC/lint0；代码accept，最终统一门待全部pre94 |
| `packages/game/src/dev/dev-indexed-image.test.ts` | test | 已验证 | [Dev逐文件八维](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/dev-panel-quality/README.md) | 完整Palette与真实Canvas；2x2独立16RGBA字面oracle，完全不透明变异单AssertionError，复原绿 |
| `packages/game/src/dev/dev-indexed-image.ts` | product | 已验证 | [Dev逐文件八维](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/dev-panel-quality/README.md) | 实际共享的索引色/alpha到Canvas适配；完整原函数/类型同，三个真实caller，RGBA字面oracle |
| `packages/game/src/dev/dev-panel-party-lifecycle.test.ts` | test | 已验证 | [Dev逐文件八维](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/dev-panel-quality/README.md) | 旧接受刷新：四身份不变，基点复现旧live-only断言冲突后核完整16记录；原HPMP/脚本/party断言保留 |
| `packages/game/src/dev/dev-panel-picker-lifecycle.test.ts` | test | 已验证 | [五卡逐文件A–H](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/five-cards/review.json) | 本轮逐文件八维/真实caller及oracle/整改与反控成立；指定未跑视觉不继承；统一门见回执 |
| `packages/game/src/dev/dev-panel.hotkeys.test.ts` | test | 已验证 | [DEV hotkeys A-H and identities](../evidence/QUALITY-PENDING-100-3/organization-dev-hotkeys.json) | Three original hotkey cases retained; per-case host ownership and close-prevention counter passed. F/G accepted; unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/dev/dev-panel.pure.test.ts` | test | 已验证 | [五卡逐文件A–H](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/five-cards/review.json) | 本轮逐文件八维/真实caller及oracle/整改与反控成立；指定未跑视觉不继承；统一门见回执 |
| `packages/game/src/dev/dev-panel.test.ts` | test | 已验证 | [五卡逐文件A–H](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/five-cards/review.json) | 本轮逐文件八维/真实caller及oracle/整改与反控成立；指定未跑视觉不继承；统一门见回执 |
| `packages/game/src/dev/dev-panel.ts` | product | 已验证 | [Dev逐文件八维](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/dev-panel-quality/README.md) | page/工具段装配清晰；完整执行/类型/出口还原、私有上下文收窄及键类型；明确DEV预设/文案限制，不授剧情真值 |
| `packages/game/src/dev/dev-party-panel.ts` | product | 已验证 | [Dev逐文件八维](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/dev-panel-quality/README.md) | 队伍编辑/战况读数职责；战中guard和装备重建走原入口，实际资源依赖收窄，原membership出口保留 |
| `packages/game/src/dev/dev-scene-panel.ts` | product | 已验证 | [Dev逐文件八维](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/dev-panel-quality/README.md) | 本picker的observer/generation/迟到写回清理，page缓存与场景选择委托明确；原五生命周期合同及完整还原 |
| `packages/game/src/e2e.test.ts` | test | 已验证 | [3n／3q／3r代码验收八维与原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/core-scene-event-closeout/README.md) | 原范围逐文件八维与当前输入/具体设计裁定接受；全文一例；装饰NPC/未注册脚本误绿已修，真实headless帧3入口/帧4文本及终态，旧绿新单红；非浏览器路线；509联合相邻/69Node、TC/lint0；代码accept，最终统一门待全部pre94 |
| `packages/game/src/main.ts` | product | 已验证 | QUALITY-REVIEW-52-CLOSEOUT-1 | 当前入口/来源合同八维闭合，旧boot证据限三保留callback；见entry-source-reviewed；统一门待全52。 |
| `packages/game/src/present/__tests__/battle-render-fixtures.ts` | fixture | 已验证 | [真实职责与完整旧合同保全](../evidence/QUALITY-PENDING-100-3/organization-game-render-fixtures.json) | 历史F/G已补；PNG六合同、render38consumer253身份不变，统一门待，无新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/__tests__/composition-colors.ts` | fixture | 已验证 | [真实职责与完整旧合同保全](../evidence/QUALITY-PENDING-100-3/organization-game-render-fixtures.json) | 历史F/G已补；PNG六合同、render38consumer253身份不变，统一门待，无新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/__tests__/dialog-state-fixtures.ts` | fixture | 已验证 | [Dialogue responsibilities / A-H /104identities / raw](../evidence/QUALITY-PENDING-100-3/organization-dialog-contracts.json) | Exactdefault-rate no-now setup;2realcallers,not clockoracle;108neighbors/TC0,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/__tests__/digit-frames.ts` | fixture | 已验证 | [3k／3l逐文件A–H与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/present-primitives-quality/README.md) | 当前八维、真实caller/ownership与测试合同已核；必要像素/生命周期补强及重复迁移见逐文件索引，统一门零诊断。 |
| `packages/game/src/present/__tests__/glyph-fixtures.ts` | fixture | 已验证 | [真实职责与完整旧合同保全](../evidence/QUALITY-PENDING-100-3/organization-game-render-fixtures.json) | 历史F/G已补；PNG六合同、render38consumer253身份不变，统一门待，无新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/__tests__/magic-menu-fixtures.ts` | fixture | 已验证 | [仙术八维／身份／原件](../evidence/QUALITY-PENDING-100-3/organization-menu-magic.json) | 同合同魔法/角色/状态输入8出口；四实际spec复用；80相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/__tests__/menu-state-fixtures.ts` | fixture | 已验证 | [真实职责与完整旧合同保全](../evidence/QUALITY-PENDING-100-3/organization-game-render-fixtures.json) | 历史F/G已补；PNG六合同、render38consumer253身份不变，统一门待，无新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/__tests__/menu-ui-fixtures.ts` | fixture | 已验证 | [物品八维／身份／原件](../evidence/QUALITY-PENDING-100-3/organization-menu-inventory.json) | 同体稀疏缺帧工厂3spec共享；旧19声明/import保持；103相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/__tests__/raster-fixtures.ts` | fixture | 已验证 | [职责／八维／身份与原件](../evidence/QUALITY-PENDING-100-3/organization-menu-box.json) | 原声明全部保持，仅迁入默认哨兵构造；旧混装helper仍pending；72相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/__tests__/render-input-snapshots.test.ts` | test | 已验证 | [仙术八维／身份／原件](../evidence/QUALITY-PENDING-100-3/organization-menu-magic.json) | 纯快照2例归实际工具SUT；不混入view；80相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/__tests__/render-input-snapshots.ts` | fixture | 已验证 | [真实职责与完整旧合同保全](../evidence/QUALITY-PENDING-100-3/organization-game-render-fixtures.json) | 历史F/G已补；PNG六合同、render38consumer253身份不变，统一门待，无新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/__tests__/scene-render-fixtures.ts` | fixture | 已验证 | [Present responsibilities / A-H /67identities / raw](../evidence/QUALITY-PENDING-100-3/organization-present.json) | 3exactfreshscene factories,4actualconsumers;114neighbors/TC0,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/__tests__/shop-state-fixtures.ts` | fixture | 已验证 | [商店八维／身份／原件](../evidence/QUALITY-PENDING-100-3/organization-menu-shop.json) | 同合同装备GS与Item seed，两个实际spec共享；70相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/__tests__/status-state-fixtures.ts` | fixture | 已验证 | [状态页八维／身份／原件](../evidence/QUALITY-PENDING-100-3/organization-menu-status.json) | 已hydrate状态工厂3spec共享；仅maxMP40→100纠正；63相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/__tests__/uniform-glyphs.ts` | fixture | 已验证 | [八维／身份／原件](../evidence/QUALITY-PENDING-100-3/organization-menu-title.json) | 31统一字形原数据／坐标守恒、去无用文本参数；71相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/__tests__/world-composition.test.ts` | test | 已验证 | [实际caller/生命周期/原19身份保全](../evidence/QUALITY-PENDING-100-3/organization-game-composition-tests.json) | 历史F/G补齐，19callback与8helper alpha-only；175相邻/TC0，原hook漏挂先拒后修；统一门待，无新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/__tests__/world-effects.test.ts` | test | 已验证 | [实际caller/生命周期/原19身份保全](../evidence/QUALITY-PENDING-100-3/organization-game-composition-tests.json) | 历史F/G补齐，19callback与8helper alpha-only；175相邻/TC0，原hook漏挂先拒后修；统一门待，无新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/__tests__/world-render-fixtures.ts` | fixture | 已验证 | [真实职责与完整旧合同保全](../evidence/QUALITY-PENDING-100-3/organization-game-render-fixtures.json) | 历史F/G已补；PNG六合同、render38consumer253身份不变，统一门待，无新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/battle/__tests__/battle-action-availability.test.ts` | test | 已验证 | [3l当前八维及完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/battle-lifecycle-quality/README.md) | 规则/生命周期/测试合同按逐文件证据接受；统一门零诊断，整卡不外推核心广域或自然剧情。 |
| `packages/game/src/present/battle/__tests__/battle-effects-composition.test.ts` | test | 已验证 | [实际caller/生命周期/原19身份保全](../evidence/QUALITY-PENDING-100-3/organization-game-composition-tests.json) | 历史F/G补齐，19callback与8helper alpha-only；175相邻/TC0，原hook漏挂先拒后修；统一门待，无新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/battle/__tests__/battle-feedback-composition.test.ts` | test | 已验证 | [实际caller/生命周期/原19身份保全](../evidence/QUALITY-PENDING-100-3/organization-game-composition-tests.json) | 历史F/G补齐，19callback与8helper alpha-only；175相邻/TC0，原hook漏挂先拒后修；统一门待，无新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/battle/__tests__/battle-present-lifecycle.test.ts` | test | 已验证 | [3l当前八维及完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/battle-lifecycle-quality/README.md) | 规则/生命周期/测试合同按逐文件证据接受；统一门零诊断，整卡不外推核心广域或自然剧情。 |
| `packages/game/src/present/battle/__tests__/battle-sprite-frames.ts` | test | 已验证 | [精灵八维/58身份及ownership反控](../evidence/QUALITY-PENDING-100-3/organization-game-battle-sprites.json) | pose/blit/renderer与state/pixel夹具分责，58case保留，1ownership原断言补强；87相邻/TC0，统一门待，无新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/battle/__tests__/battle-sprite-pose.test.ts` | test | 已验证 | [精灵八维/58身份及ownership反控](../evidence/QUALITY-PENDING-100-3/organization-game-battle-sprites.json) | pose/blit/renderer与state/pixel夹具分责，58case保留，1ownership原断言补强；87相邻/TC0，统一门待，无新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/battle/__tests__/battle-sprite-state.ts` | test | 已验证 | [精灵八维/58身份及ownership反控](../evidence/QUALITY-PENDING-100-3/organization-game-battle-sprites.json) | pose/blit/renderer与state/pixel夹具分责，58case保留，1ownership原断言补强；87相邻/TC0，统一门待，无新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/battle/__tests__/battle-ui-fixtures.ts` | test | 已验证 | [UI五职责/46合同与ownership反控](../evidence/QUALITY-PENDING-100-3/organization-game-battle-ui.json) | 头像纯规则/显隐/选择/菜单/信息框分责，输入默认与时钟归属保全；108相邻/TC0，统一门待，0新closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/battle/__tests__/blit-battle-frame.test.ts` | test | 已验证 | [精灵八维/58身份及ownership反控](../evidence/QUALITY-PENDING-100-3/organization-game-battle-sprites.json) | pose/blit/renderer与state/pixel夹具分责，58case保留，1ownership原断言补强；87相邻/TC0，统一门待，无新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/battle/__tests__/draw-battle-bg.test.ts` | test | 已验证 | [Battle screen A-H / identities / raw](../evidence/QUALITY-PENDING-100-3/organization-battle-screen.json) | Background5; full18pixel oracle and exact32inputbytes;57neighbors/TC0,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/battle/__tests__/draw-battle-effect.test.ts` | test | 已验证 | [反馈/结算八维与29身份保全](../evidence/QUALITY-PENDING-100-3/organization-game-battle-feedback.json) | 按effect/数字队列/结算分责，原29callback/80expect点位保全，4无关时钟包装退出；58相邻/TC0，统一门待，无新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/battle/__tests__/draw-battle-num.test.ts` | test | 已验证 | [反馈/结算八维与29身份保全](../evidence/QUALITY-PENDING-100-3/organization-game-battle-feedback.json) | 按effect/数字队列/结算分责，原29callback/80expect点位保全，4无关时钟包装退出；58相邻/TC0，统一门待，无新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/battle/__tests__/draw-battle-settlement.formula.test.ts` | test | 已验证 | [Battle screen A-H / identities / raw](../evidence/QUALITY-PENDING-100-3/organization-battle-screen.json) | Pure formula2; no Word/language/UI lifecycle;57neighbors/TC0,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/battle/__tests__/draw-battle-settlement.test.ts` | test | 已验证 | [Battle screen A-H / identities / raw](../evidence/QUALITY-PENDING-100-3/organization-battle-screen.json) | Settlement pixels/resources13; role4/0 and two glyph oracles distinct;57neighbors/TC0,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/battle/__tests__/draw-battle-sprites.test.ts` | test | 已验证 | [精灵八维/58身份及ownership反控](../evidence/QUALITY-PENDING-100-3/organization-game-battle-sprites.json) | pose/blit/renderer与state/pixel夹具分责，58case保留，1ownership原断言补强；87相邻/TC0，统一门待，无新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/battle/__tests__/draw-battle-ui.menu-pixels.test.ts` | test | 已验证 | [UI五职责/46合同与ownership反控](../evidence/QUALITY-PENDING-100-3/organization-game-battle-ui.json) | 头像纯规则/显隐/选择/菜单/信息框分责，输入默认与时钟归属保全；108相邻/TC0，统一门待，0新closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/battle/__tests__/draw-battle-ui.player-info.test.ts` | test | 已验证 | [UI五职责/46合同与ownership反控](../evidence/QUALITY-PENDING-100-3/organization-game-battle-ui.json) | 头像纯规则/显隐/选择/菜单/信息框分责，输入默认与时钟归属保全；108相邻/TC0，统一门待，0新closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/battle/__tests__/draw-battle-ui.selection-pixels.test.ts` | test | 已验证 | [UI五职责/46合同与ownership反控](../evidence/QUALITY-PENDING-100-3/organization-game-battle-ui.json) | 头像纯规则/显隐/选择/菜单/信息框分责，输入默认与时钟归属保全；108相邻/TC0，统一门待，0新closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/battle/__tests__/draw-battle-ui.test.ts` | test | 已验证 | [UI五职责/46合同与ownership反控](../evidence/QUALITY-PENDING-100-3/organization-game-battle-ui.json) | 头像纯规则/显隐/选择/菜单/信息框分责，输入默认与时钟归属保全；108相邻/TC0，统一门待，0新closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/battle/__tests__/player-face-color.test.ts` | test | 已验证 | [UI五职责/46合同与ownership反控](../evidence/QUALITY-PENDING-100-3/organization-game-battle-ui.json) | 头像纯规则/显隐/选择/菜单/信息框分责，输入默认与时钟归属保全；108相邻/TC0，统一门待，0新closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/battle/__tests__/present-battle.test.ts` | test | 已验证 | [3l当前八维及完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/battle-lifecycle-quality/README.md)  [52接口版本桥](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/approved-remaining-reviewed.json) | 规则/生命周期/测试合同按逐文件证据接受；统一门零诊断，整卡不外推核心广域或自然剧情。  本窗仅有限协议/实参版本桥，原全文信用复用，不新增关闭 |
| `packages/game/src/present/battle/blit-ui-frame.ts` | product | 已验证 | [3l四片逐文件A–H／完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/battle-present-quality/README.md) | 当前八维、caller、像素合同与必要反控已核；测试去重／纯重构分提交，集中门零诊断，具体范围与限制见索引。 |
| `packages/game/src/present/battle/draw-battle-bg.ts` | product | 已验证 | [3k／3l逐文件A–H与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/present-primitives-quality/README.md) | 当前八维、真实caller/ownership与测试合同已核；必要像素/生命周期补强及重复迁移见逐文件索引，统一门零诊断。 |
| `packages/game/src/present/battle/draw-battle-effect.ts` | product | 已验证 | [3k／3l逐文件A–H与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/present-primitives-quality/README.md) | 当前八维、真实caller/ownership与测试合同已核；必要像素/生命周期补强及重复迁移见逐文件索引，统一门零诊断。 |
| `packages/game/src/present/battle/draw-battle-num.ts` | product | 已验证 | [3k／3l逐文件A–H与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/present-primitives-quality/README.md) | 当前八维、真实caller/ownership与测试合同已核；必要像素/生命周期补强及重复迁移见逐文件索引，统一门零诊断。 |
| `packages/game/src/present/battle/draw-battle-settlement.ts` | product | 已验证 | [3l四片逐文件A–H／完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/battle-present-quality/README.md) | 当前八维、caller、像素合同与必要反控已核；测试去重／纯重构分提交，集中门零诊断，具体范围与限制见索引。 |
| `packages/game/src/present/battle/draw-battle-sprites.ts` | product | 已验证 | [3l四片逐文件A–H／完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/battle-present-quality/README.md) | 当前八维、caller、像素合同与必要反控已核；测试去重／纯重构分提交，集中门零诊断，具体范围与限制见索引。 |
| `packages/game/src/present/battle/draw-battle-ui.ts` | product | 已验证 | [3l当前八维及完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/battle-lifecycle-quality/README.md) | 规则/生命周期/测试合同按逐文件证据接受；统一门零诊断，整卡不外推核心广域或自然剧情。 |
| `packages/game/src/present/battle/present-battle.ts` | product | 已验证 | [3l当前八维及完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/battle-lifecycle-quality/README.md)  [52接口版本桥](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/approved-remaining-reviewed.json) | 规则/生命周期/测试合同按逐文件证据接受；统一门零诊断，整卡不外推核心广域或自然剧情。  本窗仅有限协议/实参版本桥，原全文信用复用，不新增关闭 |
| `packages/game/src/present/blit-indexed-sprite.ts` | product | 已验证 | [renderer逐文件A–H/合同迁移/集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/renderer-gates.json) | 明确原范围/共享叶/合法相邻fixture的八维与必要返工成立；无产品机制/存档/接口变化；宽域与未跑E2E不附带关闭 |
| `packages/game/src/present/dialog-box.composition.test.ts` | test | 已验证 | [实际caller/生命周期/原19身份保全](../evidence/QUALITY-PENDING-100-3/organization-game-composition-tests.json) | 历史F/G补齐，19callback与8helper alpha-only；175相邻/TC0，原hook漏挂先拒后修；统一门待，无新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/dialog-box.test.ts` | test | 已验证 | [Dialogue responsibilities / A-H /104identities / raw](../evidence/QUALITY-PENDING-100-3/organization-dialog-contracts.json) | State/clock32;fixedindependent481boundary and3counterpairsoverall;108neighbors/TC0,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/dialog-box.ts` | product | 已验证 | [获批数值／姓名窄修八维](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/approved-boundaries/README.md) | 继承完整八维，正式两红后131绿／TC0；极值速度按用户选择保留TS；不授统一门信用 |
| `packages/game/src/present/dialog-draw.canvas.test.ts` | test | 已验证 | [Dialogue rendering A-H /23identities/raw](../evidence/QUALITY-PENDING-100-3/organization-dialog-render.json) | TrueCanvasRGBA/PNGreadback1,await/diskwitness retained;108neighbors/TC0,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/dialog-draw.layout.test.ts` | test | 已验证 | [Dialogue responsibilities / A-H /104identities / raw](../evidence/QUALITY-PENDING-100-3/organization-dialog-contracts.json) | Geometry14;literalnarration points,not visiblepaint;108neighbors/TC0,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/dialog-draw.test.ts` | test | 已验证 | [Dialogue responsibilities / A-H /104identities / raw](../evidence/QUALITY-PENDING-100-3/organization-dialog-contracts.json) | Indexed36;realpixel5style strongerthan notThrow;108neighbors/TC0,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/dialog-draw.ts` | product | 已验证 | [对话模块当前八维与原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/dialog-quality/README.md) | 逐文件A–H与实际caller/typed输入/oracle/排重；105直接+427相邻，重叠刷新不相加；全仓/coverage/PR待全部pre94 |
| `packages/game/src/present/dialog-text.test.ts` | test | 已验证 | [Dialogue responsibilities / A-H /104identities / raw](../evidence/QUALITY-PENDING-100-3/organization-dialog-contracts.json) | Pure text/name22;exactcolor counts and narrationtiming scope;108neighbors/TC0,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/dialog-text.ts` | product | 已验证 | [对话模块当前八维与原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/dialog-quality/README.md) | 逐文件A–H与实际caller/typed输入/oracle/排重；105直接+427相邻，重叠刷新不相加；全仓/coverage/PR待全部pre94 |
| `packages/game/src/present/dither-fade.test.ts` | test | 已验证 | [帧特效八维/34身份与生命周期](../evidence/QUALITY-PENDING-100-3/organization-game-frame-effects.json) | 七spec按三个真实实现聚合；原34callback/所有断言和hook保全，49相邻/TC0；原主测随重组review等集中门，无新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/dither-fade.ts` | product | 已验证 | [3k／3l逐文件A–H与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/present-primitives-quality/README.md) | 当前八维、真实caller/ownership与测试合同已核；必要像素/生命周期补强及重复迁移见逐文件索引，统一门零诊断。 |
| `packages/game/src/present/draw-number-nonfinite.test.ts` | test | 已验证 | [3k数字当前八维与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3k-number-quality/README.md) | 当前逐文件合同、用户批准数值失败隔离与实际caller像素已核；自然剧情极值可达性未证，不外推Save或公式。 |
| `packages/game/src/present/draw-number.test.ts` | test | 已验证 | [Pixel primitives A-H /32identities/raw](../evidence/QUALITY-PENDING-100-3/organization-pixel-primitives.json) | Number layout/mask/slots13,fullpixel oracles;58neighbors/TC0,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/draw-number.ts` | product | 已验证 | [3k数字当前八维与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3k-number-quality/README.md) | 当前逐文件合同、用户批准数值失败隔离与实际caller像素已核；自然剧情极值可达性未证，不外推Save或公式。 |
| `packages/game/src/present/draw-sprite.test.ts` | test | 已验证 | [字体/像素八维与46原合同](../evidence/QUALITY-PENDING-100-3/organization-game-font-pixels.json) | IO/静态布局/绘制分责；Framebuffer/精灵按真实实现聚合，46callbacks/所有断言保留，66相邻/TC0；统一门待，无新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/draw-sprite.ts` | product | 已验证 | [Current A-H, evidence and gates](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/present-leaves-gates.json) | Original explicit scope/current callers and version, necessary rework or same-byte evidence; no broad/adjacent/visual credit |
| `packages/game/src/present/draw-tilemap-seams.test.ts` | test | 已验证 | [Pixel primitives A-H /32identities/raw](../evidence/QUALITY-PENDING-100-3/organization-pixel-primitives.json) | TS seam heuristic5,coveragemask/neighborpriority/passbudget;58neighbors/TC0,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/draw-tilemap.test.ts` | test | 已验证 | [Pixel primitives A-H /32identities/raw](../evidence/QUALITY-PENDING-100-3/organization-pixel-primitives.json) | Base map14,fencefullframe/real1pxsource counter,privateunusedparameter removed;58neighbors/TC0,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/draw-tilemap.ts` | product | 已验证 | [renderer逐文件A–H/合同迁移/集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/renderer-gates.json) | 明确原范围/共享叶/合法相邻fixture的八维与必要返工成立；无产品机制/存档/接口变化；宽域与未跑E2E不附带关闭 |
| `packages/game/src/present/follower-pos.test.ts` | test | 已验证 | [Followers A-H /25identities/raw](../evidence/QUALITY-PENDING-100-3/organization-followers.json) | Party-member positions/facing/cache16,distinct fresh fixturedefaults;34neighbors/TC0,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/follower-pos.ts` | product | 已验证 | [3k／3l逐文件A–H与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/present-primitives-quality/README.md) | 当前八维、真实caller/ownership与测试合同已核；必要像素/生命周期补强及重复迁移见逐文件索引，统一门零诊断。 |
| `packages/game/src/present/follower-render.test.ts` | test | 已验证 | [Followers A-H /25identities/raw](../evidence/QUALITY-PENDING-100-3/organization-followers.json) | Extra0x98NPC renderitems9,dense trail/chunk/step inputs;34neighbors/TC0,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/follower-render.ts` | product | 已验证 | [Current A-H, evidence and gates](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/present-leaves-gates.json) | Original explicit scope/current callers and version, necessary rework or same-byte evidence; no broad/adjacent/visual credit 增量见[执行表第 346 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#第一阶段宿主复核)。 |
| `packages/game/src/present/font-layout.test.ts` | test | 已验证 | [字体/像素八维与46原合同](../evidence/QUALITY-PENDING-100-3/organization-game-font-pixels.json) | IO/静态布局/绘制分责；Framebuffer/精灵按真实实现聚合，46callbacks/所有断言保留，66相邻/TC0；统一门待，无新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/font-loading.test.ts` | test | 已验证 | [字体/像素八维与46原合同](../evidence/QUALITY-PENDING-100-3/organization-game-font-pixels.json) | IO/静态布局/绘制分责；Framebuffer/精灵按真实实现聚合，46callbacks/所有断言保留，66相邻/TC0；统一门待，无新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/font.test.ts` | test | 已验证 | [字体/像素八维与46原合同](../evidence/QUALITY-PENDING-100-3/organization-game-font-pixels.json) | IO/静态布局/绘制分责；Framebuffer/精灵按真实实现聚合，46callbacks/所有断言保留，66相邻/TC0；统一门待，无新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/font.ts` | product | 已验证 | [Current A-H, evidence and gates](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/present-leaves-gates.json) | Original explicit scope/current callers and version, necessary rework or same-byte evidence; no broad/adjacent/visual credit |
| `packages/game/src/present/framebuffer.test.ts` | test | 已验证 | [Present responsibilities / A-H /67identities / raw](../evidence/QUALITY-PENDING-100-3/organization-present.json) | Framebuffer7,existing6plusUint8 index conversion;114neighbors/TC0,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/framebuffer.ts` | product | 已验证 | [3k／3l逐文件A–H与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/present-primitives-quality/README.md) | 当前八维、真实caller/ownership与测试合同已核；必要像素/生命周期补强及重复迁移见逐文件索引，统一门零诊断。 |
| `packages/game/src/present/menu/draw-box.test.ts` | test | 已验证 | [职责／八维／身份与原件](../evidence/QUALITY-PENDING-100-3/organization-menu-box.json) | 三spec21身份归真实入口，九槽完整与裁剪100像素补强，实际旧绿新红；72相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/menu/draw-box.ts` | product | 已验证 | [Current A-H, evidence and gates](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/present-leaves-gates.json) | Original explicit scope/current callers and version, necessary rework or same-byte evidence; no broad/adjacent/visual credit |
| `packages/game/src/present/menu/draw-confirm.test.ts` | test | 已验证 | [八维／身份／原件](../evidence/QUALITY-PENDING-100-3/organization-menu-title.json) | 确认框5例；两glyph输入语义分别保留；71相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/menu/draw-confirm.ts` | product | 已验证 | [Current A-H, evidence and gates](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/present-leaves-gates.json) | Original explicit scope/current callers and version, necessary rework or same-byte evidence; no broad/adjacent/visual credit |
| `packages/game/src/present/menu/draw-equip.test.ts` | test | 已验证 | [装备呈现八维／身份／原件](../evidence/QUALITY-PENDING-100-3/organization-menu-equip.json) | 三历史主体16身份保留；重复色与隐含反面精简、完整缓冲旧绿新红，107相邻/TC0；统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/menu/draw-equip.ts` | product | 已验证 | [renderer逐文件A–H/合同迁移/集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/renderer-gates.json) | 仅重新确认既有接受后的共享依赖delta，不重复计卡；无产品机制/存档/接口变化；宽域与未跑E2E不附带关闭 |
| `packages/game/src/present/menu/draw-inventory.canvas.test.ts` | test | 已验证 | [物品八维／身份／原件](../evidence/QUALITY-PENDING-100-3/organization-menu-inventory.json) | nativeCanvas/PNG读回1例；不附带视觉验收；103相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/menu/draw-inventory.description.test.ts` | test | 已验证 | [物品八维／身份／原件](../evidence/QUALITY-PENDING-100-3/organization-menu-inventory.json) | 脚本说明4例；catalog和文字窄生命周期；103相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/menu/draw-inventory.list.test.ts` | test | 已验证 | [物品八维／身份／原件](../evidence/QUALITY-PENDING-100-3/organization-menu-inventory.json) | 列表筛选数量17例；装备fixture合法化及独立固定点位oracle；103相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/menu/draw-inventory.target.test.ts` | test | 已验证 | [物品八维／身份／原件](../evidence/QUALITY-PENDING-100-3/organization-menu-inventory.json) | 目标层10例；缺参数仍画列表的真实反控补强；103相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/menu/draw-inventory.ts` | product | 已验证 | [renderer逐文件A–H/合同迁移/集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/renderer-gates.json) | 仅重新确认既有接受后的共享依赖delta，不重复计卡；无产品机制/存档/接口变化；宽域与未跑E2E不附带关闭 |
| `packages/game/src/present/menu/draw-magic.caster.test.ts` | test | 已验证 | [仙术八维／身份／原件](../evidence/QUALITY-PENDING-100-3/organization-menu-magic.json) | 施法人/底部框9例；两字形/时钟策略保留；80相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/menu/draw-magic.target.test.ts` | test | 已验证 | [仙术八维／身份／原件](../evidence/QUALITY-PENDING-100-3/organization-menu-magic.json) | 目标transition2例；窄caster记忆Owner；80相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/menu/draw-magic.test.ts` | test | 已验证 | [仙术八维／身份／原件](../evidence/QUALITY-PENDING-100-3/organization-menu-magic.json) | 仙术网格/说明/MP13例；空表ghost反控补强；80相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/menu/draw-magic.ts` | product | 已验证 | [pre94 present/speedrun逐文件A–H与集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/present-speedrun-gates.json) | 原卡合同/合法输入、caller/oracle、八维与必要整改成立；批准的显示修复有先红后绿，精简合同已映射；上下文文件不附带关闭 |
| `packages/game/src/present/menu/draw-menu.test.ts` | test | 已验证 | [装配与快照八维／身份／原件](../evidence/QUALITY-PENDING-100-3/organization-menu-stack.json) | 同菜单入口14例，职责/环境归属明确、断言保全；109相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/menu/draw-menu.ts` | product | 已验证 | [renderer逐文件A–H/合同迁移/集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/renderer-gates.json) | 明确原范围/共享叶/合法相邻fixture的八维与必要返工成立；无产品机制/存档/接口变化；宽域与未跑E2E不附带关闭 |
| `packages/game/src/present/menu/draw-opening-menu.test.ts` | test | 已验证 | [八维／身份／原件](../evidence/QUALITY-PENDING-100-3/organization-menu-title.json) | 开场13例；一重复四断言归强例、实际词条ownership旧绿新红；71相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/menu/draw-opening-menu.ts` | product | 已验证 | [renderer逐文件A–H/合同迁移/集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/renderer-gates.json) | 明确原范围/共享叶/合法相邻fixture的八维与必要返工成立；无产品机制/存档/接口变化；宽域与未跑E2E不附带关闭 |
| `packages/game/src/present/menu/draw-player-status.entry.test.ts` | test | 已验证 | [状态页八维／身份／原件](../evidence/QUALITY-PENDING-100-3/organization-menu-status.json) | 完整入口2例；双早退全帧/实际角色切换；63相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/menu/draw-player-status.equipment.test.ts` | test | 已验证 | [状态页八维／身份／原件](../evidence/QUALITY-PENDING-100-3/organization-menu-status.json) | 装备/立绘4例；三个装备输入补合法标志；63相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/menu/draw-player-status.poison.test.ts` | test | 已验证 | [状态页八维／身份／原件](../evidence/QUALITY-PENDING-100-3/organization-menu-status.json) | 毒行8例；真实文字协议/像素及spy归属；63相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/menu/draw-player-status.test.ts` | test | 已验证 | [状态页八维／身份／原件](../evidence/QUALITY-PENDING-100-3/organization-menu-status.json) | 运行态/数字资源11例；真实0和静态基线分离；63相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/menu/draw-player-status.ts` | product | 已验证 | [CODE53既有八维/当前布局桥及画面](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/status-tools-closeout/README.md) | 原文件关闭刷新，不新增计数；中英默认注释/运行态ownership更正，非import TS相同；中文runtime0/重复slot画面实核，英文包缺失不授视觉信用 |
| `packages/game/src/present/menu/draw-sell-overlay.test.ts` | test | 已验证 | [商店八维／身份／原件](../evidence/QUALITY-PENDING-100-3/organization-menu-shop.json) | 卖出overlay4例；精简被黄4蕴含的not黄8；70相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/menu/draw-shop.canvas.test.ts` | test | 已验证 | [商店八维／身份／原件](../evidence/QUALITY-PENDING-100-3/organization-menu-shop.json) | 真实Canvas/PNG读回1例；不附带视觉验收；70相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/menu/draw-shop.test.ts` | test | 已验证 | [物品八维／身份／原件](../evidence/QUALITY-PENDING-100-3/organization-menu-inventory.json) | 原买入14例仅缺帧helper迁共享；不重复计完成；103相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/menu/draw-shop.ts` | product | 已验证 | [renderer逐文件A–H/合同迁移/集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/renderer-gates.json) | 明确原范围/共享叶/合法相邻fixture的八维与必要返工成立；无产品机制/存档/接口变化；宽域与未跑E2E不附带关闭 |
| `packages/game/src/present/menu/magic-player-info.integration.test.ts` | test | 已验证 | [pre94 present/speedrun逐文件A–H与集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/present-speedrun-gates.json) | 原卡合同/合法输入、caller/oracle、八维与必要整改成立；批准的显示修复有先红后绿，精简合同已映射；上下文文件不附带关闭 |
| `packages/game/src/present/player-info-box.ts` | product | 已验证 | [pre94 present/speedrun逐文件A–H与集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/present-speedrun-gates.json) | 原卡合同/合法输入、caller/oracle、八维与必要整改成立；批准的显示修复有先红后绿，精简合同已映射；上下文文件不附带关闭 |
| `packages/game/src/present/present.canvas.test.ts` | test | 已验证 | [Present responsibilities / A-H /67identities / raw](../evidence/QUALITY-PENDING-100-3/organization-present.json) | NativeCanvas1,fullRGBA/transparent guards;114neighbors/TC0,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/present.fade.test.ts` | test | 已验证 | [Present responsibilities / A-H /67identities / raw](../evidence/QUALITY-PENDING-100-3/organization-present.json) | Palette/dither driver8,clock ownership distinct;114neighbors/TC0,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/present.palette.test.ts` | test | 已验证 | [Present responsibilities / A-H /67identities / raw](../evidence/QUALITY-PENDING-100-3/organization-present.json) | Dialoguepalette7,ownspy cleanup only;114neighbors/TC0,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/present.party.test.ts` | test | 已验证 | [Present responsibilities / A-H /67identities / raw](../evidence/QUALITY-PENDING-100-3/organization-present.json) | Partyframe/follower19,real raster observation;114neighbors/TC0,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/present.scene.test.ts` | test | 已验证 | [Present responsibilities / A-H /67identities / raw](../evidence/QUALITY-PENDING-100-3/organization-present.json) | NPCorder/cull/cover12,literal distinguishing pixels;114neighbors/TC0,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/present.test.ts` | test | 已验证 | [Present responsibilities / A-H /67identities / raw](../evidence/QUALITY-PENDING-100-3/organization-present.json) | Framehold13,wholebuffer sentinel stronger;114neighbors/TC0,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/present.ts` | product | 已验证 | [Present responsibilities / A-H /67identities / raw](../evidence/QUALITY-PENDING-100-3/organization-present.json) | 5comment corrections,wholeexecutableAST conserved;114neighbors/TC0,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 增量见[执行表第 347 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#第一阶段宿主复核)。 |
| `packages/game/src/present/screen-shake.test.ts` | test | 已验证 | [帧特效八维/34身份与生命周期](../evidence/QUALITY-PENDING-100-3/organization-game-frame-effects.json) | 七spec按三个真实实现聚合；原34callback/所有断言和hook保全，49相邻/TC0；原主测随重组review等集中门，无新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/screen-shake.ts` | product | 已验证 | [3k／3l逐文件A–H与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/present-primitives-quality/README.md) | 当前八维、真实caller/ownership与测试合同已核；必要像素/生命周期补强及重复迁移见逐文件索引，统一门零诊断。 |
| `packages/game/src/present/screen-wave.test.ts` | test | 已验证 | [帧特效八维/34身份与生命周期](../evidence/QUALITY-PENDING-100-3/organization-game-frame-effects.json) | 七spec按三个真实实现聚合；原34callback/所有断言和hook保全，49相邻/TC0；原主测随重组review等集中门，无新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/present/screen-wave.ts` | product | 已验证 | [3k／3l逐文件A–H与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/present-primitives-quality/README.md) | 当前八维、真实caller/ownership与测试合同已核；必要像素/生命周期补强及重复迁移见逐文件索引，统一门零诊断。 |
| `packages/game/src/shell/__tests__/boot-loading-host.ts` | fixture | 已验证 | [启动覆盖层八维／22身份／真实时钟反控](../evidence/QUALITY-PENDING-100-3/organization-shell-boot.json) | fetch9/DOM13，节点构造严格保全，早渲染旧绿新红；失败时恢复IO/clock/locale，48相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/__tests__/bootstrap-resource-load.ts` | fixture | 已验证 | [资源屏障／HTTP逐文件八维与收尾探针](../evidence/QUALITY-PENDING-100-3/organization-shell-resources.json) | 13原身份/断言保持，case Owner释放后await再恢复IO；54相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/__tests__/keyboard-events.ts` | test | 已验证 | [Shell八维/退休映射/真实反控](../evidence/QUALITY-PENDING-100-3/organization-shell-keyboard-recording.json) | 职责/输入/生命周期逐项核，49→48明确退休一重复；110相邻/当前TC0，统一门待，0新closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/__tests__/loop-context.ts` | fixture | 已验证 | [主循环八维／25身份／隔离与取消反控](../evidence/QUALITY-PENDING-100-3/organization-shell-loop.json) | kernel21/lifecycle4；显式地图Owner、真实构造器门控fixture，取消初帧/最新帧与68相邻/TC0；统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/__tests__/loop-tilemap.ts` | fixture | 已验证 | [主循环八维／25身份／隔离与取消反控](../evidence/QUALITY-PENDING-100-3/organization-shell-loop.json) | kernel21/lifecycle4；显式地图Owner、真实构造器门控fixture，取消初帧/最新帧与68相邻/TC0；统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/__tests__/opening-playback.ts` | test | 已验证 | [开场八维／14身份／生命周期与四反控](../evidence/QUALITY-PENDING-100-3/organization-shell-opening.json) | 商标／卷轴归责；标题和停点补强，有界收尾查真实监听；61相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/__tests__/rng-frames.ts` | test | 已验证 | [RNG八维／原生Canvas／真实反控与退休承接](../evidence/QUALITY-PENDING-100-3/organization-shell-rng.json) | 25旧例保24，明确退1重复；2旧绿新业务红、7精确诊断、finally收尾；47相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/audio-midi.fallback.test.ts` | test | 已验证 | [Shell八维/退休映射/真实反控](../evidence/QUALITY-PENDING-100-3/organization-shell-midi-fallback.json) | 职责/输入/生命周期逐项核，49→48明确退休一重复；110相邻/当前TC0，统一门待，0新closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/audio-midi.test.ts` | test | 已验证 | [shell当前逐文件与集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/shell-lifecycle-local.json) | 原合同沿用。新增合法相对 Worklet URL 保留配置查询值并携带配套版本，见[升级反控](../cards/QUALITY-REFORGE-PRESENTATION-1.md#spessasynth-配套升级与真实退出)。 |
| `packages/game/src/shell/audio-midi.ts` | product | 已验证 | [shell当前逐文件与集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/shell-lifecycle-local.json) | 原合同沿用。本次核定带版本的 Worklet URL、真实 MIDI 播放、RIX 切换及关闭，见[配套升级实测](../cards/QUALITY-REFORGE-PRESENTATION-1.md#spessasynth-配套升级与真实退出)。 |
| `packages/game/src/shell/audio-rix.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/game/src/shell/audio-rix.ts` | product | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/game/src/shell/audio-volume.boundaries.test.ts` | test | 已验证 | [CODE70边界与key ownership](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/70-audio-volume/README.md)；100行全文、NaN/0/default/key独立合同 | 改正共享键读写注释、去除重复静音状态机；忽略keyMute旧6绿新7绿1指定AssertionError，恢复8绿；不改生产API |
| `packages/game/src/shell/audio-volume.test.ts` | test | 已验证 | [Current A-H, evidence and gates](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/present-leaves-gates.json) | Original explicit scope/current callers and version, necessary rework or same-byte evidence; no broad/adjacent/visual credit |
| `packages/game/src/shell/audio-volume.ts` | product | 已验证 | CODE-QUALITY-3i；bootstrap 三通道 caller、storage/key tests、NaN negative control | 修复 NaN 音量进入 sink/localStorage；有限/0..1 合法行为不变 |
| `packages/game/src/shell/audio.test.ts` | test | 已验证 | [input/audio逐文件A–H与完整集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/input-audio-closeout.json) | CODE74原合同；用户批准缺口已处理，旧有效caller/oracle/反控按版本复用；不授广域上下文或听觉全流程信用 |
| `packages/game/src/shell/audio.ts` | product | 已验证 | [input/audio逐文件A–H与完整集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/input-audio-closeout.json) | CODE74原合同；用户批准缺口已处理，旧有效caller/oracle/反控按版本复用；不授广域上下文或听觉全流程信用 |
| `packages/game/src/shell/avi-player.async-lifecycle.test.ts` | test | 已验证 | [Modal媒体逐文件八维／身份与反控](../evidence/QUALITY-PENDING-100-3/organization-shell-modal-media.json) | 44旧合同均保留；2个负时序旧绿新业务红、3处warning精确断言；76相邻/TC0，统一门待，不增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/avi-player.autoplay.test.ts` | test | 已验证 | [Modal媒体逐文件八维／身份与反控](../evidence/QUALITY-PENDING-100-3/organization-shell-modal-media.json) | 44旧合同均保留；2个负时序旧绿新业务红、3处warning精确断言；76相邻/TC0，统一门待，不增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/avi-player.test.ts` | test | 已验证 | [Modal媒体逐文件八维／身份与反控](../evidence/QUALITY-PENDING-100-3/organization-shell-modal-media.json) | 44旧合同均保留；2个负时序旧绿新业务红、3处warning精确断言；76相邻/TC0，统一门待，不增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/avi-player.ts` | product | 已验证 | [本窗逐文件八维与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/game-actions-mobile/review.json) | 原合同与当前caller/源码绑定成立；必要结构/测试/授权重试返工及集中零诊断门已核；上下文、硬件或广域文件不附带关闭 |
| `packages/game/src/shell/avi-player.volume.test.ts` | test | 已验证 | [Modal媒体逐文件八维／身份与反控](../evidence/QUALITY-PENDING-100-3/organization-shell-modal-media.json) | 44旧合同均保留；2个负时序旧绿新业务红、3处warning精确断言；76相邻/TC0，统一门待，不增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/boot-loading.dom.test.ts` | test | 已验证 | [启动覆盖层八维／22身份／真实时钟反控](../evidence/QUALITY-PENDING-100-3/organization-shell-boot.json) | fetch9/DOM13，节点构造严格保全，早渲染旧绿新红；失败时恢复IO/clock/locale，48相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/boot-loading.test.ts` | test | 已验证 | [启动覆盖层八维／22身份／真实时钟反控](../evidence/QUALITY-PENDING-100-3/organization-shell-boot.json) | fetch9/DOM13，节点构造严格保全，早渲染旧绿新红；失败时恢复IO/clock/locale，48相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/boot-loading.ts` | product | 已验证 | [shell当前逐文件与集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/shell-lifecycle-local.json) | 原明确范围/75迁移、真实caller与八维证据；必要返工/同版原件复用；不附带广域或听感/剧情验收 |
| `packages/game/src/shell/bootstrap-audio.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/game/src/shell/bootstrap-load.test.ts` | test | 已验证 | [CODE57逐文件八维/完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/bootstrap-quality/README.md) | 原1身份保留，256色与实际tuple修改的源/恢复/黑屏隔离；两共享反控旧绿新单红；57相邻/TC0，统一门延后 |
| `packages/game/src/shell/bootstrap-resources.http.test.ts` | test | 已验证 | [资源屏障／HTTP逐文件八维与收尾探针](../evidence/QUALITY-PENDING-100-3/organization-shell-resources.json) | 13原身份/断言保持，case Owner释放后await再恢复IO；54相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/bootstrap-resources.test.ts` | test | 已验证 | [资源屏障／HTTP逐文件八维与收尾探针](../evidence/QUALITY-PENDING-100-3/organization-shell-resources.json) | 13原身份/断言保持，case Owner释放后await再恢复IO；54相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/bootstrap-resources.ts` | product | 已验证 | [RLE／snapshot／启动取消逐文件收口](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3h/rle-boot-quality/README.md) | 既有关闭按当前指纹和逐项八维刷新；不增加新关闭数，不授shared格式或完整启动视觉信用 |
| `packages/game/src/shell/bootstrap.error.test.ts` | test | 已验证 | [职责／八维／身份与原件](../evidence/QUALITY-PENDING-100-3/organization-shell-bootstrap-error.json) | 错误画布2例字节保持；混装相邻只改导读仍pending；共享96相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/bootstrap.ts` | product | 已验证 | [当前逐文件八维与地图红绿](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/bootstrap-quality/README.md) | root全文/职责与完整受限还原；两叶抽出、获批seam与map原子IO/身份缓存修复，7真实路径/391相邻/TC0；不授全剧情或统一门 |
| `packages/game/src/shell/dos-cutscenes.ts` | product | 已验证 | [CODE57逐文件八维/完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/bootstrap-quality/README.md) | 八个明确资源/端口、原有序音乐/渐变/等待/异常fallback完整TS还原；caller持有挂起和GS，实例早于注册；57相邻/TC0，统一门延后 |
| `packages/game/src/shell/ending-player.palette.test.ts` | test | 已验证 | [Modal媒体逐文件八维／身份与反控](../evidence/QUALITY-PENDING-100-3/organization-shell-modal-media.json) | 44旧合同均保留；2个负时序旧绿新业务红、3处warning精确断言；76相邻/TC0，统一门待，不增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/ending-player.test.ts` | test | 已验证 | [Modal媒体逐文件八维／身份与反控](../evidence/QUALITY-PENDING-100-3/organization-shell-modal-media.json) | 44旧合同均保留；2个负时序旧绿新业务红、3处warning精确断言；76相邻/TC0，统一门待，不增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/ending-player.wait-key.test.ts` | test | 已验证 | [Modal媒体逐文件八维／身份与反控](../evidence/QUALITY-PENDING-100-3/organization-shell-modal-media.json) | 44旧合同均保留；2个负时序旧绿新业务红、3处warning精确断言；76相邻/TC0，统一门待，不增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/fbp-player.scroll.test.ts` | test | 已验证 | [FBP逐文件八维与实际时点反控](../evidence/QUALITY-PENDING-100-3/organization-shell-fbp.json) | 13旧合同保留；2个只看timer参数的原例补真实中间帧判别；23相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/fbp-player.test.ts` | test | 已验证 | [FBP逐文件八维与实际时点反控](../evidence/QUALITY-PENDING-100-3/organization-shell-fbp.json) | 13旧合同保留；2个只看timer参数的原例补真实中间帧判别；23相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/fetch-retry.boundaries.test.ts` | test | 已验证 | [RLE／snapshot／启动取消逐文件收口](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3h/rle-boot-quality/README.md) | 逐文件A–H、真实caller/独立oracle及ownership/排重去向已核；本窗口冻结后集中门完成，仅指定合同接受 |
| `packages/game/src/shell/fetch-retry.cancellation.test.ts` | test | 已验证 | [RLE／snapshot／启动取消逐文件收口](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3h/rle-boot-quality/README.md) | 逐文件A–H、真实caller/独立oracle及ownership/排重去向已核；本窗口冻结后集中门完成，仅指定合同接受 |
| `packages/game/src/shell/fetch-retry.test.ts` | test | 已验证 | [网络重试八维／9回调／生命周期承接](../evidence/QUALITY-PENDING-100-3/organization-shell-network.json) | 卸载/重装与幂等安装归组，9身份及断言保持；53相邻/TC0，统一门待，不增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/fetch-retry.ts` | product | 已验证 | [Current A-H, evidence and gates](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/present-leaves-gates.json) | Original explicit scope/current callers and version, necessary rework or same-byte evidence; no broad/adjacent/visual credit |
| `packages/game/src/shell/game-shell.test.ts` | test | 已验证 | [QUALITY-PENDING-100-2](../evidence/QUALITY-PENDING-100-2/README.md) | 八维代码接受；本地统一门零诊断；controls |
| `packages/game/src/shell/game-shell.ts` | product | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/game/src/shell/gamepad-host.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/game/src/shell/gamepad-input.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/game/src/shell/gamepad-input.ts` | product | 已验证 | [QUALITY-PENDING-100-2](../evidence/QUALITY-PENDING-100-2/README.md) | 八维代码接受；本地统一门零诊断；controls |
| `packages/game/src/shell/input-direction.ts` | product | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/game/src/shell/input-rotation.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/game/src/shell/input-rotation.ts` | product | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/game/src/shell/input.keyboard.test.ts` | test | 已验证 | [Shell八维/退休映射/真实反控](../evidence/QUALITY-PENDING-100-3/organization-shell-keyboard-recording.json) | 职责/输入/生命周期逐项核，49→48明确退休一重复；110相邻/当前TC0，统一门待，0新closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/input.keymap-ownership.test.ts` | test | 已验证 | [真实查表与事件反例](../evidence/QUALITY-PENDING-100-3/input-keymap-own-key.json) | 两合法边界case指定业务红后绿；支持方向正控/held/pressed/finally保持，不计额外cohort。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/input.keymap.test.ts` | test | 已验证 | [Shell八维/退休映射/真实反控](../evidence/QUALITY-PENDING-100-3/organization-shell-keyboard-recording.json) | 职责/输入/生命周期逐项核，49→48明确退休一重复；110相邻/当前TC0，统一门待，0新closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/input.record-replay.test.ts` | test | 已验证 | [Shell八维/退休映射/真实反控](../evidence/QUALITY-PENDING-100-3/organization-shell-keyboard-recording.json) | 职责/输入/生命周期逐项核，49→48明确退休一重复；110相邻/当前TC0，统一门待，0新closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/input.ts` | product | 已验证 | [用户批准与2红2绿](../evidence/QUALITY-PENDING-100-3/input-keymap-own-key.json) | 仅已定义自有键可识别；34旧键值保留，类型/相邻成立，统一门待；旧其它维度按版本复用。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/main-loop.lifecycle.test.ts` | test | 已验证 | [主循环八维／25身份／隔离与取消反控](../evidence/QUALITY-PENDING-100-3/organization-shell-loop.json) | kernel21/lifecycle4；显式地图Owner、真实构造器门控fixture，取消初帧/最新帧与68相邻/TC0；统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/main-loop.menu-input.test.ts` | test | 已验证 | [Shell八维/退休映射/真实反控](../evidence/QUALITY-PENDING-100-3/organization-shell-loop-menu.json) | 职责/输入/生命周期逐项核，49→48明确退休一重复；110相邻/当前TC0，统一门待，0新closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/main-loop.test.ts` | test | 已验证 | [主循环八维／25身份／隔离与取消反控](../evidence/QUALITY-PENDING-100-3/organization-shell-loop.json) | kernel21/lifecycle4；显式地图Owner、真实构造器门控fixture，取消初帧/最新帧与68相邻/TC0；统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/main-loop.ts` | product | 已验证 | [shell当前逐文件与集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/shell-lifecycle-local.json) | 原明确范围/75迁移、真实caller与八维证据；必要返工/同版原件复用；不附带广域或听感/剧情验收 |
| `packages/game/src/shell/modal-input.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/game/src/shell/music-source.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/game/src/shell/music-source.ts` | product | 已验证 | [QUALITY-PENDING-100-2](../evidence/QUALITY-PENDING-100-2/README.md) | 八维代码接受；本地统一门零诊断；rix |
| `packages/game/src/shell/precache-client.test.ts` | test | 已验证 | [预缓存八维／41身份／真实反控](../evidence/QUALITY-PENDING-100-3/organization-shell-precache.json) | client9/统一UI27/widget5；显式生命周期正文保全，三旧绿新红与ready失败清理，90相邻/TC0；统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/precache-client.ts` | product | 已验证 | [CODE3i逐文件A–H/当前原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3i-dialog-precache/quality-closeout/README.md) | 当前caller/有限重构/合法输入、独立oracle和清理/排重已核；集中门通过，不附带广域宿主/离线/视觉信用 |
| `packages/game/src/shell/precache-ui.test.ts` | test | 已验证 | [预缓存八维／41身份／真实反控](../evidence/QUALITY-PENDING-100-3/organization-shell-precache.json) | client9/统一UI27/widget5；显式生命周期正文保全，三旧绿新红与ready失败清理，90相邻/TC0；统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/precache-ui.ts` | product | 已验证 | [CODE3i逐文件A–H/当前原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3i-dialog-precache/quality-closeout/README.md) | 当前caller/有限重构/合法输入、独立oracle和清理/排重已核；集中门通过，不附带广域宿主/离线/视觉信用 |
| `packages/game/src/shell/precache-widget.test.ts` | test | 已验证 | [预缓存八维／41身份／真实反控](../evidence/QUALITY-PENDING-100-3/organization-shell-precache.json) | client9/统一UI27/widget5；显式生命周期正文保全，三旧绿新红与ready失败清理，90相邻/TC0；统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/presentation.ts` | product | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/game/src/shell/rix-worklet.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/game/src/shell/rix-worklet.ts` | product | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/game/src/shell/rix/kernel.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/game/src/shell/rix/kernel.ts` | product | 已验证 | [QUALITY-PENDING-100-2](../evidence/QUALITY-PENDING-100-2/README.md) | 八维代码接受；本地统一门零诊断；rix |
| `packages/game/src/shell/rng-player.cache.test.ts` | test | 已验证 | [RNG八维／原生Canvas／真实反控与退休承接](../evidence/QUALITY-PENDING-100-3/organization-shell-rng.json) | 25旧例保24，明确退1重复；2旧绿新业务红、7精确诊断、finally收尾；47相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/rng-player.effects.test.ts` | test | 已验证 | [RNG八维／原生Canvas／真实反控与退休承接](../evidence/QUALITY-PENDING-100-3/organization-shell-rng.json) | 25旧例保24，明确退1重复；2旧绿新业务红、7精确诊断、finally收尾；47相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/rng-player.test.ts` | test | 已验证 | [RNG八维／原生Canvas／真实反控与退休承接](../evidence/QUALITY-PENDING-100-3/organization-shell-rng.json) | 25旧例保24，明确退1重复；2旧绿新业务红、7精确诊断、finally收尾；47相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/rng-player.ts` | product | 已验证 | [shell当前逐文件与集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/shell-lifecycle-local.json) | 原明确范围/75迁移、真实caller与八维证据；必要返工/同版原件复用；不附带广域或听感/剧情验收 |
| `packages/game/src/shell/scene-thumbnail.test.ts` | test | 已验证 | [CODE57原审](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/bootstrap-quality/README.md)；[CI并发合同修复/八维/完整原件](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/ci-repair.json) | 原5→6：4正文保留，复合并发拆两合同；真64×128/GOP/PNG、默认5秒；6插桩绿、去重单业务反控；game3754/TC0，生产与覆盖计数不变；旧整仓门按单测试delta复用 |
| `packages/game/src/shell/scene-thumbnail.ts` | product | 已验证 | [CODE57逐文件八维/完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/bootstrap-quality/README.md) | cache/inflight/并发/临时Canvas同一Owner，死private参数删除；已批透明细缝正式像素先红后修，静态色表/实际两caller宽度保持；57相邻/TC0，统一门延后 |
| `packages/game/src/shell/splash-fallback.test.ts` | test | 已验证 | [开场八维／14身份／生命周期与四反控](../evidence/QUALITY-PENDING-100-3/organization-shell-opening.json) | 商标／卷轴归责；标题和停点补强，有界收尾查真实监听；61相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/touch-controls.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/game/src/shell/touch-controls.ts` | product | 已验证 | [QUALITY-PENDING-100-2](../evidence/QUALITY-PENDING-100-2/README.md) | 八维代码接受；本地统一门零诊断；controls |
| `packages/game/src/shell/touch-preference.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/game/src/shell/touch-preference.ts` | product | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/game/src/shell/trademark-fallback.test.ts` | test | 已验证 | [开场八维／14身份／生命周期与四反控](../evidence/QUALITY-PENDING-100-3/organization-shell-opening.json) | 商标／卷轴归责；标题和停点补强，有界收尾查真实监听；61相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/shell/trademark-fallback.ts` | product | 已验证 | [CODE3i逐文件A–H/当前原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3i-dialog-precache/quality-closeout/README.md) | 当前caller/有限重构/合法输入、独立oracle和清理/排重已核；集中门通过，不附带广域宿主/离线/视觉信用 |
| `packages/game/src/styles.d.ts` | product | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/game/src/tools/__fixtures__/save-v1-store-v2-nested.json` | fixture | 已验证 | [CODE59/60逐文件A–H与冻结门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/save-v1-local.json) | 具体合同/红绿或有效既有反控、原生入口及全门零诊断；不附带关闭相邻广域源 |
| `packages/game/src/tools/__fixtures__/save-v1-store-v2.json` | fixture | 已验证 | [CODE59/60逐文件A–H与冻结门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/save-v1-local.json) | 具体合同/红绿或有效既有反控、原生入口及全门零诊断；不附带关闭相邻广域源 |
| `packages/game/src/tools/display-scale.test.ts` | test | 已验证 | [Display scale/FPS responsibilities and identity](../evidence/QUALITY-PENDING-100-3/organization-tools-display.json) | F/G accepted;22identities retained;module-scoped preference/DOM/fullscreen cleanup.34neighbors/TC0;unifiedheavygates pending,0newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/tools/display-scale.ts` | product | 已验证 | [CODE3j逐文件与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3j-tools-quality/README.md) | 逐文件A–H、真实caller/oracle、有效反控与集中零诊断门成立；上窗文件接受保留，整卡状态见最新局部校准；不外推路线或广域 |
| `packages/game/src/tools/fps-overlay.test.ts` | test | 已验证 | [Display scale/FPS responsibilities and identity](../evidence/QUALITY-PENDING-100-3/organization-tools-display.json) | F/G accepted;22identities retained;module-scoped preference/DOM/fullscreen cleanup.34neighbors/TC0;unifiedheavygates pending,0newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/tools/fps-overlay.ts` | product | 已验证 | [CODE3j逐文件与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3j-tools-quality/README.md) | 逐文件A–H、真实caller/oracle、有效反控与集中零诊断门成立；上窗文件接受保留，整卡状态见最新局部校准；不外推路线或广域 |
| `packages/game/src/tools/map-names.ts` | product | 已验证 | [CODE3j逐文件与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3j-tools-quality/README.md) | 逐文件A–H、真实caller/oracle、有效反控与集中零诊断门成立；上窗文件接受保留，整卡状态见最新局部校准；不外推路线或广域 |
| `packages/game/src/tools/minimap-draw.ts` | product | 已验证 | [CODE56逐文件八维与绑定证明](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/minimap-closeout/README.md) | 原scope及内部纯叶明确代码接受；22直接/32相邻、330核心与TC；旧九反控复用、新成功缓存业务单红，身份保持；全仓/coverage/PR待全部pre94 |
| `packages/game/src/tools/minimap-model.ts` | product | 已验证 | [CODE56逐文件八维与绑定证明](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/minimap-closeout/README.md) | 原scope及内部纯叶明确代码接受；22直接/32相邻、330核心与TC；旧九反控复用、新成功缓存业务单红，身份保持；全仓/coverage/PR待全部pre94 |
| `packages/game/src/tools/minimap.canvas.test.ts` | test | 已验证 | [Tools surface responsibilities/ownership and41identities](../evidence/QUALITY-PENDING-100-3/organization-tools-surfaces.json) | F/G accepted;model14/canvas2/controller6/display3/assembly16,real-oracle/host ownership;81neighbors/TC0. Unifiedheavygates pending;0newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/tools/minimap.controller.test.ts` | test | 已验证 | [Tools surface responsibilities/ownership and41identities](../evidence/QUALITY-PENDING-100-3/organization-tools-surfaces.json) | F/G accepted;model14/canvas2/controller6/display3/assembly16,real-oracle/host ownership;81neighbors/TC0. Unifiedheavygates pending;0newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/tools/minimap.model.test.ts` | test | 已验证 | [Tools surface responsibilities/ownership and41identities](../evidence/QUALITY-PENDING-100-3/organization-tools-surfaces.json) | F/G accepted;model14/canvas2/controller6/display3/assembly16,real-oracle/host ownership;81neighbors/TC0. Unifiedheavygates pending;0newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/tools/minimap.ts` | product | 已验证 | [CODE56逐文件八维与绑定证明](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/minimap-closeout/README.md) | 原scope及内部纯叶明确代码接受；22直接/32相邻、330核心与TC；旧九反控复用、新成功缓存业务单红，身份保持；全仓/coverage/PR待全部pre94 |
| `packages/game/src/tools/mobile-presentation.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/game/src/tools/quick-save.test.ts` | test | 已验证 | [CODE59/60逐文件A–H与冻结门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/save-v1-local.json) | 具体合同/红绿或有效既有反控、原生入口及全门零诊断；不附带关闭相邻广域源 |
| `packages/game/src/tools/quick-save.ts` | product | 已验证 | [CODE-QUALITY-102 Codex独立复核](../evidence/CODE-QUALITY-102/codex-current-review.md)；bootstrap setupQuickSave真实注入、Save API/IDB caller、quick-save/toast tests | F5/F9 时机门、preventDefault、错误反馈、SSR no-op、disposer 与依赖 ownership 逐文件核验；无直接缺陷 |
| `packages/game/src/tools/save-io.test.ts` | test | 已验证 | [经验/成长八维与集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/game-progression-input/README.md) | 既有关闭按当前变更刷新；保留原合同与身份，无退役/弱化，具体限制与原件见回执 |
| `packages/game/src/tools/save-io.ts` | product | 已验证 | [CODE59/60逐文件A–H与冻结门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/save-v1-local.json) | 具体合同/红绿或有效既有反控、原生入口及全门零诊断；不附带关闭相邻广域源 |
| `packages/game/src/tools/speedrun/checkpoints.test.ts` | test | 已验证 | [CODE3j逐文件与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3j-tools-quality/README.md) | 逐文件A–H、真实caller/oracle、有效反控与集中零诊断门成立；上窗文件接受保留，整卡状态见最新局部校准；不外推路线或广域 |
| `packages/game/src/tools/speedrun/checkpoints.ts` | product | 已验证 | [CODE3j局部校准与正文版本桥](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3j-route-calibration/README.md) | 七项缺口由真实输入/脚本/转场/计时器补证；原八维与测试复用，数据正文未变，不外推完整剧情路线 |
| `packages/game/src/tools/speedrun/countdown.test.ts` | test | 已验证 | [职责／八维／身份与原件](../evidence/QUALITY-PENDING-100-3/organization-speedrun-ui.json) | 倒计时4例，observer／无document独立轴保留；87相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/tools/speedrun/countdown.ts` | product | 已验证 | [CODE3j逐文件与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3j-tools-quality/README.md) | 逐文件A–H、真实caller/oracle、有效反控与集中零诊断门成立；上窗文件接受保留，整卡状态见最新局部校准；不外推路线或广域 |
| `packages/game/src/tools/speedrun/detectors.test.ts` | test | 已验证 | [职责／八维／身份与原件](../evidence/QUALITY-PENDING-100-3/organization-speedrun-data.json) | format14/detectors12/store9；新增离场判别力、四key与布局恢复；共享96相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/tools/speedrun/detectors.ts` | product | 已验证 | [pre94 present/speedrun逐文件A–H与集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/present-speedrun-gates.json) | 原卡合同/合法输入、caller/oracle、八维与必要整改成立；批准的显示修复有先红后绿，精简合同已映射；上下文文件不附带关闭 |
| `packages/game/src/tools/speedrun/index.test.ts` | test | 已验证 | [职责／八维／身份与原件](../evidence/QUALITY-PENDING-100-3/organization-speedrun-control.json) | 编排12例，F4重复三断言归强例、四key／自有DOM／布局／热键失败恢复；86相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/tools/speedrun/index.ts` | product | 已验证 | [pre94 present/speedrun逐文件A–H与集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/present-speedrun-gates.json) | 原卡合同/合法输入、caller/oracle、八维与必要整改成立；批准的显示修复有先红后绿，精简合同已映射；上下文文件不附带关闭 |
| `packages/game/src/tools/speedrun/overlay.test.ts` | test | 已验证 | [职责／八维／身份与原件](../evidence/QUALITY-PENDING-100-3/organization-speedrun-ui.json) | 覆盖层6例，真实同对象更新旧绿新红与语言／DOM失败恢复；87相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/tools/speedrun/overlay.ts` | product | 已验证 | [pre94 present/speedrun逐文件A–H与集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/present-speedrun-gates.json) | 原卡合同/合法输入、caller/oracle、八维与必要整改成立；批准的显示修复有先红后绿，精简合同已映射；上下文文件不附带关闭 |
| `packages/game/src/tools/speedrun/snapshot.test.ts` | test | 已验证 | [pre94 present/speedrun逐文件A–H与集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/present-speedrun-gates.json) | 原卡合同/合法输入、caller/oracle、八维与必要整改成立；批准的显示修复有先红后绿，精简合同已映射；上下文文件不附带关闭 |
| `packages/game/src/tools/speedrun/snapshot.ts` | product | 已验证 | [pre94 present/speedrun逐文件A–H与集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/present-speedrun-gates.json) | 原卡合同/合法输入、caller/oracle、八维与必要整改成立；批准的显示修复有先红后绿，精简合同已映射；上下文文件不附带关闭 |
| `packages/game/src/tools/speedrun/store.test.ts` | test | 已验证 | [职责／八维／身份与原件](../evidence/QUALITY-PENDING-100-3/organization-speedrun-data.json) | format14/detectors12/store9；新增离场判别力、四key与布局恢复；共享96相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/tools/speedrun/store.ts` | product | 已验证 | [本窗逐文件八维与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/game-actions-mobile/review.json) | 原合同与当前caller/源码绑定成立；必要结构/测试/授权重试返工及集中零诊断门已核；上下文、硬件或广域文件不附带关闭 |
| `packages/game/src/tools/speedrun/time-format.test.ts` | test | 已验证 | [职责／八维／身份与原件](../evidence/QUALITY-PENDING-100-3/organization-speedrun-data.json) | format14/detectors12/store9；新增离场判别力、四key与布局恢复；共享96相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/tools/speedrun/time-format.ts` | product | 已验证 | [CODE3j逐文件与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3j-tools-quality/README.md) | 逐文件A–H、真实caller/oracle、有效反控与集中零诊断门成立；上窗文件接受保留，整卡状态见最新局部校准；不外推路线或广域 |
| `packages/game/src/tools/speedrun/timer.test.ts` | test | 已验证 | [职责／八维／身份与原件](../evidence/QUALITY-PENDING-100-3/organization-speedrun-control.json) | 纯计时状态机19例，非空PB reset oracle真实旧绿新红、时钟／记忆／通知分组；86相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/tools/speedrun/timer.ts` | product | 已验证 | [pre94 present/speedrun逐文件A–H与集中门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/present-speedrun-gates.json) | 原卡合同/合法输入、caller/oracle、八维与必要整改成立；批准的显示修复有先红后绿，精简合同已映射；上下文文件不附带关闭 |
| `packages/game/src/tools/toast.test.ts` | test | 已验证 | [CODE3j逐文件与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3j-tools-quality/README.md) | 逐文件A–H、真实caller/oracle、有效反控与集中零诊断门成立；上窗文件接受保留，整卡状态见最新局部校准；不外推路线或广域 |
| `packages/game/src/tools/toast.ts` | product | 已验证 | [CODE3j逐文件与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3j-tools-quality/README.md) | 逐文件A–H、真实caller/oracle、有效反控与集中零诊断门成立；上窗文件接受保留，整卡状态见最新局部校准；不外推路线或广域 |
| `packages/game/src/tools/tools-panel-dom.ts` | product | 已验证 | [CODE58逐文件八维](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/tools-panel-closeout/README.md) | 三个真实共用基础DOM函数；根与IO叶两caller、无状态/模块时副作用，完整TS还原；统一门延后 |
| `packages/game/src/tools/tools-panel-save.ts` | product | 已验证 | [CODE58逐文件八维](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/tools-panel-closeout/README.md) | Save文件操作唯一叶；两IO方法、原生读错/真实恢复、URL finally，完整TS还原，无反向依赖；统一门延后 |
| `packages/game/src/tools/tools-panel-style.ts` | product | 已验证 | [静态样式Owner与完整JS重建](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/status-tools-closeout/README.md) | 全文件A–H、完整原CSS/幂等DOM函数等价，root原出口保留；真实DOM setup/idempotence相邻，统一门未跑 |
| `packages/game/src/tools/tools-panel.display.test.ts` | test | 已验证 | [Tools surface responsibilities/ownership and41identities](../evidence/QUALITY-PENDING-100-3/organization-tools-surfaces.json) | F/G accepted;model14/canvas2/controller6/display3/assembly16,real-oracle/host ownership;81neighbors/TC0. Unifiedheavygates pending;0newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/tools/tools-panel.mobile.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/game/src/tools/tools-panel.save-io.test.ts` | test | 已验证 | [CODE58文件IO真实红绿](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/tools-panel-closeout/README.md) | 原4导出断言不减、新3导入合同；真实Reader/codec/DOM、正式单红和原生Chrome、同名重选/失败不写；102相关 |
| `packages/game/src/tools/tools-panel.test-fixtures.ts` | fixture | 已验证 | [Tools surface responsibilities/ownership and41identities](../evidence/QUALITY-PENDING-100-3/organization-tools-surfaces.json) | F/G accepted;model14/canvas2/controller6/display3/assembly16,real-oracle/host ownership;81neighbors/TC0. Unifiedheavygates pending;0newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/tools/tools-panel.test.ts` | test | 已验证 | [Tools surface responsibilities/ownership and41identities](../evidence/QUALITY-PENDING-100-3/organization-tools-surfaces.json) | F/G accepted;model14/canvas2/controller6/display3/assembly16,real-oracle/host ownership;81neighbors/TC0. Unifiedheavygates pending;0newclosed. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/game/src/tools/tools-panel.ts` | product | 已验证 | [CODE58完整八维与TS还原](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/tools-panel-closeout/README.md) | 原tab/页面ownership与FileReader停止线闭合；IO单独持窄依赖、公共字段不变；102相关/TC0，统一门延后 |
| `packages/game/src/worker-url.d.ts` | product | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/game/tsconfig.json` | product | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/game/vitest.config.ts` | product | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/game/vitest.setup.ts` | product | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/migrate/src/__tests__/migration-guard-fixture.ts` | fixture | 已验证 | [第三窗口逐文件八维与原件](../evidence/QUALITY-PENDING-100-3/review.json) | 本片代码审查接受，统一门留稳定窗口；不据定向全绿提前关闭。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/migrate/src/__tests__/migration-journal-fixture.ts` | fixture | 已验证 | [第三窗口逐文件八维与原件](../evidence/QUALITY-PENDING-100-3/review.json) | 两consumer共享合法raw输入，Owner先登记、正控/全树保全；辅助不计主体，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/migrate/src/__tests__/planned-changes-fixture.ts` | fixture | 已验证 | [第三窗口逐文件八维与原件](../evidence/QUALITY-PENDING-100-3/review.json) | 全文及13当前consumer调用已核，限定无竞态测试桥，未改正文；统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/migrate/src/__tests__/transaction-contracts.ts` | fixture | 已验证 | [第三窗口逐文件八维与原件](../evidence/QUALITY-PENDING-100-3/review.json) | 7条compiler-only真实类型合同，不计runtime或主体；TC0、统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/migrate/src/migration-baseline-paths.test.ts` | test | 已验证 | [第三窗口逐文件八维与原件](../evidence/QUALITY-PENDING-100-3/review.json) | 获批10红→10绿路径专测独立八维，新辅助不凑主体；统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/migrate/src/migration-baseline.io.test.ts` | test | 已验证 | [当前职责重组/合同闭包与原件](../evidence/QUALITY-PENDING-100-3/organization-current.json) | Disk baseline loading, persisted hashes, drift rejection and write projection. 旧→新131身份完整保全；代码接受，统一门待，不按搬移计数。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 增量见[执行表第 131 行](../cards/QUALITY-PAL-REIMPORT-1.md#托管输入归属)。 |
| `packages/migrate/src/migration-baseline.snapshot.test.ts` | test | 已验证 | [当前职责重组/合同闭包与原件](../evidence/QUALITY-PENDING-100-3/organization-current.json) | Pure baseline snapshot encoding, path classification and content identity. 旧→新131身份完整保全；代码接受，统一门待，不按搬移计数。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 增量见[执行表第 132 行](../cards/QUALITY-PAL-REIMPORT-1.md#托管输入归属)。 |
| `packages/migrate/src/migration-baseline.ts` | product | 已验证 | [第三窗口逐文件八维与原件](../evidence/QUALITY-PENDING-100-3/review.json) | 纯包装/SHA窄拆与获批路径输入修复分别有据；统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 增量见[执行表第 133 行](../cards/QUALITY-PAL-REIMPORT-1.md#托管输入归属)。 |
| `packages/migrate/src/migration-control-paths.test.ts` | test | 已验证 | [第三窗口逐文件八维与原件](../evidence/QUALITY-PENDING-100-3/review.json) | 本片代码审查接受，统一门留稳定窗口；不据定向全绿提前关闭。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/migrate/src/migration-files.ts` | product | 已验证 | [第三窗口逐文件八维与原件](../evidence/QUALITY-PENDING-100-3/review.json) | 五主体baseline切片代码接受，统一门留稳定窗口；不据相邻绿提前关闭。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 增量见[执行表第 134 行](../cards/QUALITY-PAL-REIMPORT-1.md#托管输入归属)。 |
| `packages/migrate/src/migration-hash.ts` | product | 已验证 | [第三窗口逐文件八维与原件](../evidence/QUALITY-PENDING-100-3/review.json) | 新辅助叶独立八维，不凑原pending主体；统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/migrate/src/migration-merge.arrays.test.ts` | test | 已验证 | [原44身份与职责重组证明](../evidence/QUALITY-PENDING-100-3/organization.json) | 三旧文件多对多承接；无用例增删/行为变化，29主体不重复加数；统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/migrate/src/migration-merge.content-records.test.ts` | test | 已验证 | [原44身份与职责重组证明](../evidence/QUALITY-PENDING-100-3/organization.json) | 三旧文件多对多承接；无用例增删/行为变化，29主体不重复加数；统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/migrate/src/migration-merge.json.test.ts` | test | 已验证 | [原44身份与职责重组证明](../evidence/QUALITY-PENDING-100-3/organization.json) | 三旧文件多对多承接；无用例增删/行为变化，29主体不重复加数；统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/migrate/src/migration-merge.test.ts` | test | 已验证 | [第三窗口八维与合同映射](../evidence/QUALITY-PENDING-100-3/review.json) | 完整结果/三侧快照、去核心cast/重复自比与指定反控；代码接受，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/migrate/src/migration-merge.ts` | product | 已验证 | [第三窗口八维/获批红绿与版本桥](../evidence/QUALITY-PENDING-100-3/review.json) | 私有清理与两项获批修复分离；6正式红→37/215绿、TC0，代码接受，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/migrate/src/migration-path.test.ts` | test | 已验证 | [第三窗口逐文件八维与原件](../evidence/QUALITY-PENDING-100-3/review.json) | 本片代码审查接受，统一门留稳定窗口；不据定向全绿提前关闭。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/migrate/src/migration-path.ts` | product | 已验证 | [第三窗口逐文件八维与原件](../evidence/QUALITY-PENDING-100-3/review.json) | 本片代码审查接受，统一门留稳定窗口；不据定向全绿提前关闭。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 增量见[执行表第 135 行](../cards/QUALITY-PAL-REIMPORT-1.md#托管输入归属)。 |
| `packages/migrate/src/migration-plan.files.test.ts` | test | 已验证 | [当前职责重组/合同闭包与原件](../evidence/QUALITY-PENDING-100-3/organization-current.json) | Ordinary managed files, merge classification, publication stop and input ownership. 旧→新131身份完整保全；代码接受，统一门待，不按搬移计数。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/migrate/src/migration-plan.maps.test.ts` | test | 已验证 | [当前职责重组/合同闭包与原件](../evidence/QUALITY-PENDING-100-3/organization-current.json) | Atomic map version selection, missing bodies and canonical snapshot hashes. 旧→新131身份完整保全；代码接受，统一门待，不按搬移计数。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/migrate/src/migration-plan.ts` | product | 已验证 | [第三窗口逐文件八维与原件](../evidence/QUALITY-PENDING-100-3/review.json) | 纯命名/别名重构及ownership注释、三方计划逐段核；统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/migrate/src/migration-project-io.discovery.test.ts` | test | 已验证 | [当前职责重组/合同闭包与原件](../evidence/QUALITY-PENDING-100-3/organization-current.json) | Managed-file discovery from current indexes and explicit ownership boundaries. 旧→新131身份完整保全；代码接受，统一门待，不按搬移计数。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 增量见[执行表第 136 行](../cards/QUALITY-PAL-REIMPORT-1.md#托管输入归属)。 |
| `packages/migrate/src/migration-project-io.snapshot.test.ts` | test | 已验证 | [当前职责重组/合同闭包与原件](../evidence/QUALITY-PENDING-100-3/organization-current.json) | Observed project bytes, parse errors, snapshot ownership and TOCTOU checks. 旧→新131身份完整保全；代码接受，统一门待，不按搬移计数。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 增量见[执行表第 137 行](../cards/QUALITY-PAL-REIMPORT-1.md#托管输入归属)。 |
| `packages/migrate/src/migration-project-io.ts` | product | 已验证 | [第三窗口重开依据与当前八维](../evidence/QUALITY-PENDING-100-3/review.json) | 旧D/G当前caller反证后获批退役；现用签名/正文未变，代码接受，统一门待；不重复计主体。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 增量见[执行表第 138 行](../cards/QUALITY-PAL-REIMPORT-1.md#托管输入归属)。 |
| `packages/migrate/src/migration-transaction-ownership.test.ts` | test | 已验证 | [第三窗口逐文件八维与原件](../evidence/QUALITY-PENDING-100-3/review.json) | 合法journal/整树保全/生命周期真实观察；新增辅助不计主体，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/migrate/src/migration-transaction.inputs.test.ts` | test | 已验证 | [当前职责重组/合同闭包与原件](../evidence/QUALITY-PENDING-100-3/organization-current.json) | Typed commit preflight; raw persisted journal fields belong to the journal spec. 旧→新131身份完整保全；代码接受，统一门待，不按搬移计数。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/migrate/src/migration-transaction.journal.test.ts` | test | 已验证 | [当前职责重组/合同闭包与原件](../evidence/QUALITY-PENDING-100-3/organization-current.json) | Persisted journal rejection, staging integrity and recovery ownership. 旧→新131身份完整保全；代码接受，统一门待，不按搬移计数。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/migrate/src/migration-transaction.lifecycle.test.ts` | test | 已验证 | [当前职责重组/合同闭包与原件](../evidence/QUALITY-PENDING-100-3/organization-current.json) | Publication order, interrupted commits, closure repair and caller-owned changes. 旧→新131身份完整保全；代码接受，统一门待，不按搬移计数。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/migrate/src/migration-transaction.ts` | product | 已验证 | 直接读取 journal v2/path/scope/precondition/atomic rename/recovery；migrate 95/723 与 transaction boundary suites | 事务写盘 ownership 已有反控 |
| `packages/migrate/src/migration-write-guard.test.ts` | test | 已验证 | [第三窗口逐文件八维与原件](../evidence/QUALITY-PENDING-100-3/review.json) | 独立字节、明确pending/恢复断言，去非法typed重复例；代码接受、统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/migrate/src/migration-write-plan.baseline.test.ts` | test | 已验证 | [当前职责重组/合同闭包与原件](../evidence/QUALITY-PENDING-100-3/organization-current.json) | Baseline byte equality, removed ownership and retired hash-only map bodies. 旧→新131身份完整保全；代码接受，统一门待，不按搬移计数。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/migrate/src/migration-write-plan.ordering.test.ts` | test | 已验证 | [当前职责重组/合同闭包与原件](../evidence/QUALITY-PENDING-100-3/organization-current.json) | Deterministic transaction ordering for project, retirement and baseline changes. 旧→新131身份完整保全；代码接受，统一门待，不按搬移计数。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/migrate/src/migration-write-plan.project.test.ts` | test | 已验证 | [当前职责重组/合同闭包与原件](../evidence/QUALITY-PENDING-100-3/organization-current.json) | Project write/delete bytes, observed hashes and contradictory planning inputs. 旧→新131身份完整保全；代码接受，统一门待，不按搬移计数。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/migrate/src/pal-source-io.guards.test.ts` | test | 已验证 | QUALITY-REVIEW-52-CLOSEOUT-1 | 五负例精确前置guard/音色库ENOENT；真实PAL正控另据；A-H见entry-source-reviewed.extra。 |
| `packages/migrate/src/pal-source-io.ts` | product | 已验证 | QUALITY-REVIEW-52-CLOSEOUT-1 | 当前入口/来源合同八维闭合，旧boot证据限三保留callback；见entry-source-reviewed；统一门待全52。 增量见[执行表第 176 行](../cards/QUALITY-PAL-REIMPORT-1.md#资源读取和发布)。 |
| `packages/pal-extract/audit-data-mkf.mjs` | product | 已验证 | [pre94原卡合同正式验收](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/completion.json) | 原逐文件八维/真实caller与有效反控复用；当前源码及门版本匹配；未授全输入域/未来设计信用 |
| `packages/pal-extract/package.json` | product | 已验证 | package scripts/dependency boundary；pal-extract check/full gates | 无运行时逻辑 |
| `packages/pal-extract/scripts/extract-videos.ts` | product | 已验证 | [本窗逐文件八维/先红后修/退役映射](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/README.md) | 整文件代码接受；真实caller/输入/责任与八维补齐，原生110/27与必要TC0；重门及发布等固定52阶段稳定，不外推资产格式/相邻范围 |
| `packages/pal-extract/scripts/find-scenes-without-setpartypos.mjs` | product | 已验证 | [本窗逐文件八维/先红后修/退役映射](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/README.md) | 整文件代码接受；真实caller/输入/责任与八维补齐，原生110/27与必要TC0；重门及发布等固定52阶段稳定，不外推资产格式/相邻范围 |
| `packages/pal-extract/scripts/grep-sdlpal-chunks.ts` | product | 已验证 | execFile 参数数组、reference-only read helper | 无写盘 |
| `packages/pal-extract/src/__tests__/binary-fixtures.ts` | fixture | 已验证 | [夹具职责/声明/consumer证据](../evidence/QUALITY-PENDING-100-3/organization-extract-fixtures.json) | 原A–E/H复用；按二进制/角色布局/Words/文本/SSS/资源表职责重组，58身份保留、134相邻/TC0；统一门待集中收口，不增加全文关闭。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/__tests__/cli-global-entry-inputs.ts` | fixture | 已验证 | [CLI职责/输入字节/consumer守恒](../evidence/QUALITY-PENDING-100-3/organization-extract-literals.json) | 原有效A–E/H复用，F/G及必要复用整改已补；30原身份/42相邻、TC0，统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/__tests__/cli-host.test.ts` | test | 已验证 | [当前逐文件A–H与四卡全门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3g/closeout/review.json) | 完整caller/输入/oracle/隔离与具体质量缺口成立；20390check及ratchet/protected各19992零诊断；不是包绿批量关闭或相邻广域信用 |
| `packages/pal-extract/src/__tests__/cli-host.ts` | fixture | 已验证 | [当前逐文件A–H与四卡全门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3g/closeout/review.json) | 完整caller/输入/oracle/隔离与具体质量缺口成立；20390check及ratchet/protected各19992零诊断；不是包绿批量关闭或相邻广域信用 |
| `packages/pal-extract/src/__tests__/cli-pipeline-inputs.ts` | fixture | 已验证 | [CLI职责/输入字节/consumer守恒](../evidence/QUALITY-PENDING-100-3/organization-extract-literals.json) | 原有效A–E/H复用，F/G及必要复用整改已补；30原身份/42相邻、TC0，统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/__tests__/parser-diagnostics.ts` | test | 已验证 | [同步诊断helper全文八维](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/code1-closeout/pal-source-fix/README.md) | 原消息/完整记录精确校验，真实三层栈core→PAL→parser；finally恢复Console/清流，未静音或放宽 |
| `packages/pal-extract/src/__tests__/player-role-layout.ts` | fixture | 已验证 | [夹具职责/声明/consumer证据](../evidence/QUALITY-PENDING-100-3/organization-extract-fixtures.json) | 原A–E/H复用；按二进制/角色布局/Words/文本/SSS/资源表职责重组，58身份保留、134相邻/TC0；统一门待集中收口，不增加全文关闭。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/__tests__/sss-fixtures.ts` | fixture | 已验证 | [夹具职责/声明/consumer证据](../evidence/QUALITY-PENDING-100-3/organization-extract-fixtures.json) | 原A–E/H复用；按二进制/角色布局/Words/文本/SSS/资源表职责重组，58身份保留、134相邻/TC0；统一门待集中收口，不增加全文关闭。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/__tests__/table-records.ts` | fixture | 已验证 | [夹具职责/声明/consumer证据](../evidence/QUALITY-PENDING-100-3/organization-extract-fixtures.json) | 原A–E/H复用；按二进制/角色布局/Words/文本/SSS/资源表职责重组，58身份保留、134相邻/TC0；统一门待集中收口，不增加全文关闭。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/__tests__/text-fixtures.ts` | fixture | 已验证 | [夹具职责/声明/consumer证据](../evidence/QUALITY-PENDING-100-3/organization-extract-fixtures.json) | 原A–E/H复用；按二进制/角色布局/Words/文本/SSS/资源表职责重组，58身份保留、134相邻/TC0；统一门待集中收口，不增加全文关闭。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/__tests__/words-table.ts` | fixture | 已验证 | [夹具职责/声明/consumer证据](../evidence/QUALITY-PENDING-100-3/organization-extract-fixtures.json) | 原A–E/H复用；按二进制/角色布局/Words/文本/SSS/资源表职责重组，58身份保留、134相邻/TC0；统一门待集中收口，不增加全文关闭。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/__tests__/yj2-literals.ts` | fixture | 已验证 | [CLI职责/输入字节/consumer守恒](../evidence/QUALITY-PENDING-100-3/organization-extract-literals.json) | 原有效A–E/H复用，F/G及必要复用整改已补；30原身份/42相邻、TC0，统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/__tests__/yj2-sprite-vector.ts` | fixture | 已验证 | [职责/身份与原件](../evidence/QUALITY-PENDING-100-3/organization-extract-vector.json) | 原A–E/H按准确版本复用，F/G本片补齐；身份/字节及生命周期保全，统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/audit-data-mkf.test.ts` | test | 已验证 | [pre94原卡合同正式验收](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/completion.json) | 原逐文件八维/真实caller与有效反控复用；当前源码及门版本匹配；未授全输入域/未来设计信用 |
| `packages/pal-extract/src/cli-battle-assets.test.ts` | test | 已验证 | [职责/33身份与实际CLI原件](../evidence/QUALITY-PENDING-100-3/organization-extract-cli.json) | F/G及必要输入复用/错注整改已补；33原身份与断言/清理闭包保全，52相邻/TC0。统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/cli-entrypoint-paths.test.ts` | test | 已验证 | [CLI IO逐文件八维与全门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/cli-io-closeout/review.json) | 6真实进程/链接/import/默认根合同；错误cwd仅该例红，fake仅替编码器 |
| `packages/pal-extract/src/cli-font-lookup.test.ts` | test | 已验证 | [职责/33身份与实际CLI原件](../evidence/QUALITY-PENDING-100-3/organization-extract-cli.json) | F/G及必要输入复用/错注整改已补；33原身份与断言/清理闭包保全，52相邻/TC0。统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/cli-global-entries.test.ts` | test | 已验证 | [职责/33身份与实际CLI原件](../evidence/QUALITY-PENDING-100-3/organization-extract-cli.json) | F/G及必要输入复用/错注整改已补；33原身份与断言/清理闭包保全，52相邻/TC0。统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/cli-pipeline.test.ts` | test | 已验证 | [职责/33身份与实际CLI原件](../evidence/QUALITY-PENDING-100-3/organization-extract-cli.json) | F/G及必要输入复用/错注整改已补；33原身份与断言/清理闭包保全，52相邻/TC0。统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/cli-preflight.test.ts` | test | 已验证 | [职责/33身份与实际CLI原件](../evidence/QUALITY-PENDING-100-3/organization-extract-cli.json) | F/G及必要输入复用/错注整改已补；33原身份与断言/清理闭包保全，52相邻/TC0。统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/cli.ts` | product | 已验证 | [CLI阶段八维与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/cli-stages-closeout/README.md) | 实际caller/窄根/顺序与错误合同核清；纯重构、39真实CLI及有限原盘等价；最终pre94统一门另待 |
| `packages/pal-extract/src/events/__tests__/bytecode-fixtures.ts` | fixture | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/pal-extract/src/events/annotate.commands.test.ts` | test | 已验证 | [注释/入口职责与初始化桥](../evidence/QUALITY-PENDING-100-3/organization-extract-commands.json) | 四旧文件按命令注释/symbols校验/入口归属归三文件；30身份保留，114相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/events/annotate.symbols.test.ts` | test | 已验证 | [注释/入口职责与初始化桥](../evidence/QUALITY-PENDING-100-3/organization-extract-commands.json) | 四旧文件按命令注释/symbols校验/入口归属归三文件；30身份保留，114相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/events/annotate.ts` | product | 已验证 | [CODE3/world逐文件代码裁定](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/extract-scene-closeout/README.md) | 复用3f完整八维/同版源码与oracle；CLI世界阶段搬移不影响注记，未重复计新关闭 |
| `packages/pal-extract/src/events/disasm.boundaries.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/pal-extract/src/events/disasm.labels.test.ts` | test | 已验证 | [事件codec命名/职责与反控](../evidence/QUALITY-PENDING-100-3/organization-extract-codec.json) | 六旧专测归四职责文件，21身份保持，view独立oracle补强；62相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/events/disasm.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/pal-extract/src/events/disasm.ts` | product | 已验证 | [本窗逐文件八维/先红后修/退役映射](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/README.md) | 整文件代码接受；真实caller/输入/责任与八维补齐，原生110/27与必要TC0；重门及发布等固定52阶段稳定，不外推资产格式/相邻范围 |
| `packages/pal-extract/src/events/event-codec.fidelity.test.ts` | test | 已验证 | [事件codec命名/职责与反控](../evidence/QUALITY-PENDING-100-3/organization-extract-codec.json) | 六旧专测归四职责文件，21身份保持，view独立oracle补强；62相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/events/opcodes.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/pal-extract/src/events/opcodes.ts` | product | 已验证 | [本窗逐文件八维/先红后修/退役映射](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/README.md) | 整文件代码接受；真实caller/输入/责任与八维补齐，原生110/27与必要TC0；重门及发布等固定52阶段稳定，不外推资产格式/相邻范围 |
| `packages/pal-extract/src/events/recompile.commands.test.ts` | test | 已验证 | [事件codec命名/职责与反控](../evidence/QUALITY-PENDING-100-3/organization-extract-codec.json) | 六旧专测归四职责文件，21身份保持，view独立oracle补强；62相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/events/recompile.ts` | product | 已验证 | roundtrip inverse 与全量 bytecode digest | 结构命令 fail-loud |
| `packages/pal-extract/src/events/roundtrip.report.test.ts` | test | 已验证 | [事件codec命名/职责与反控](../evidence/QUALITY-PENDING-100-3/organization-extract-codec.json) | 六旧专测归四职责文件，21身份保持，view独立oracle补强；62相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/events/roundtrip.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/pal-extract/src/events/roundtrip.ts` | product | 已验证 | parseSss/parseMessages/disasm/recompile 真实入口 | mismatch 报告合同 |
| `packages/pal-extract/src/events/script-entries.test.ts` | test | 已验证 | [CLI/事件当前逐文件依据](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/cli-slice-closeout/review.json) | 明确五文件范围逐项A–H、旧绿新红与完整冻结门；不附带关闭CLI或其它slice测试 |
| `packages/pal-extract/src/events/script-entries.ts` | product | 已验证 | [CLI/事件当前逐文件依据](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/cli-slice-closeout/review.json) | 明确五文件范围逐项A–H、旧绿新红与完整冻结门；不附带关闭CLI或其它slice测试 |
| `packages/pal-extract/src/events/slice.boundaries.test.ts` | test | 已验证 | [CODE3/world逐文件代码裁定](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/extract-scene-closeout/README.md) | 三批准控制流修复、旧有效反控及本窗35真实身份；全end误绿补精确地址，默认快检按原件/版本桥核 |
| `packages/pal-extract/src/events/slice.entries.test.ts` | test | 已验证 | [注释/入口职责与初始化桥](../evidence/QUALITY-PENDING-100-3/organization-extract-commands.json) | 四旧文件按命令注释/symbols校验/入口归属归三文件；30身份保留，114相邻/TC0，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/events/slice.test.ts` | test | 已验证 | [CODE3/world逐文件代码裁定](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/extract-scene-closeout/README.md) | 三批准控制流修复、旧有效反控及本窗35真实身份；全end误绿补精确地址，默认快检按原件/版本桥核 |
| `packages/pal-extract/src/events/slice.ts` | product | 已验证 | [CODE3/world逐文件代码裁定](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/extract-scene-closeout/README.md) | 三批准控制流修复、旧有效反控及本窗35真实身份；全end误绿补精确地址，默认快检按原件/版本桥核 |
| `packages/pal-extract/src/font/bdf-to-json.inputs.test.ts` | test | 已验证 | [命名职责/逐例保全](../evidence/QUALITY-PENDING-100-3/organization-extract-formats.json) | 原A–E/H与精确版本证据复用，按公开合同/IO生命周期重组；完整身份与必要oracle反控保全，统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/font/bdf-to-json.test.ts` | test | 已验证 | [命名职责/逐例保全](../evidence/QUALITY-PENDING-100-3/organization-extract-formats.json) | 原A–E/H与精确版本证据复用，按公开合同/IO生命周期重组；完整身份与必要oracle反控保全，统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/font/bdf-to-json.ts` | product | 已验证 | [本窗逐文件八维/先红后修/退役映射](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/README.md) | 整文件代码接受；真实caller/输入/责任与八维补齐，原生110/27与必要TC0；重门及发布等固定52阶段稳定，不外推资产格式/相邻范围 |
| `packages/pal-extract/src/io/mkf.ts` | product | 已验证 | shared MKF re-export、2,373 raw chunks、shared check | 无重复 codec |
| `packages/pal-extract/src/io/msg.boundaries.test.ts` | test | 已验证 | [当前逐文件A–H与四卡全门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3b/closeout/evidence.json) | 完整caller/输入/oracle/隔离与具体质量缺口成立；20390check及ratchet/protected各19992零诊断；不是包绿批量关闭或相邻广域信用 |
| `packages/pal-extract/src/io/msg.test.ts` | test | 已验证 | [当前逐文件A–H与四卡全门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3b/closeout/evidence.json) | 完整caller/输入/oracle/隔离与具体质量缺口成立；20390check及ratchet/protected各19992零诊断；不是包绿批量关闭或相邻广域信用 |
| `packages/pal-extract/src/io/msg.ts` | product | 已验证 | [当前逐文件A–H与四卡全门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3b/closeout/evidence.json) | 完整caller/输入/oracle/隔离与具体质量缺口成立；20390check及ratchet/protected各19992零诊断；不是包绿批量关闭或相邻广域信用 |
| `packages/pal-extract/src/io/read.ts` | product | 已验证 | [CLI阶段八维与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/cli-stages-closeout/README.md) | 实际caller/窄根/顺序与错误合同核清；纯重构、39真实CLI及有限原盘等价；最终pre94统一门另待 |
| `packages/pal-extract/src/io/rle.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/pal-extract/src/io/rle.ts` | product | 已验证 | shared RLE re-export、extractor callers | 无重复 codec |
| `packages/pal-extract/src/io/sss.boundaries.test.ts` | test | 已验证 | [当前逐文件A–H与四卡全门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3b/closeout/evidence.json) | 完整caller/输入/oracle/隔离与具体质量缺口成立；20390check及ratchet/protected各19992零诊断；不是包绿批量关闭或相邻广域信用 |
| `packages/pal-extract/src/io/sss.test.ts` | test | 已验证 | [当前逐文件A–H与四卡全门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3b/closeout/evidence.json) | 完整caller/输入/oracle/隔离与具体质量缺口成立；20390check及ratchet/protected各19992零诊断；不是包绿批量关闭或相邻广域信用 |
| `packages/pal-extract/src/io/sss.ts` | product | 已验证 | [当前逐文件A–H与四卡全门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/3b/closeout/evidence.json) | 完整caller/输入/oracle/隔离与具体质量缺口成立；20390check及ratchet/protected各19992零诊断；不是包绿批量关闭或相邻广域信用 |
| `packages/pal-extract/src/io/word.boundaries.test.ts` | test | 已验证 | [本窗八维、版本桥接与完整原件](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/README.md) | 整文件代码接受；注释窄修/旧反控有效、136相关与两TC零诊断；统一门及发布等固定52阶段收尾，不继承相邻文件信用 |
| `packages/pal-extract/src/io/word.test.ts` | test | 已验证 | [本窗八维、版本桥接与完整原件](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/README.md) | 整文件代码接受；注释窄修/旧反控有效、136相关与两TC零诊断；统一门及发布等固定52阶段收尾，不继承相邻文件信用 |
| `packages/pal-extract/src/io/word.ts` | product | 已验证 | [本窗八维、版本桥接与完整原件](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/README.md) | 整文件代码接受；注释窄修/旧反控有效、136相关与两TC零诊断；统一门及发布等固定52阶段收尾，不继承相邻文件信用 |
| `packages/pal-extract/src/io/write.ts` | product | 已验证 | [CLI IO逐文件八维与全门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/cli-io-closeout/review.json) | 原writer正文不变；显式路径/同步错误传播与真实CLI证据，非目录事务或路径confinement |
| `packages/pal-extract/src/io/yj2.test.ts` | test | 已验证 | [CODE2/2b当前逐文件八维与全门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/shared-codecs/evidence.json) | 有效native/反控复用、归约独立单红及必要精简成立；不扩展RLE/任意外部输入安全或广域caller |
| `packages/pal-extract/src/io/yj2.ts` | product | 已验证 | [CODE2/2b当前逐文件八维与全门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/shared-codecs/evidence.json) | 有效native/反控复用、归约独立单红及必要精简成立；不扩展RLE/任意外部输入安全或广域caller |
| `packages/pal-extract/src/output-boundary.test.ts` | test | 已验证 | [CLI IO逐文件八维与全门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/cli-io-closeout/review.json) | 5真实自有路径合同；宽吞errno恰1业务红，临时根立即登记清理 |
| `packages/pal-extract/src/output-boundary.ts` | product | 已验证 | [CLI IO逐文件八维与全门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/cli-io-closeout/review.json) | 仅两个输出节点symlink与lstat传播合同；原生ENOENT/ENOTDIR，不认证子项/TOCTOU |
| `packages/pal-extract/src/resources/__tests__/scene-fixtures.ts` | fixture | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/pal-extract/src/resources/animation-assets.fire.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/pal-extract/src/resources/animation-assets.rng.pal.test.ts` | test | 已验证 | [原盘合同逐字节迁移](../evidence/QUALITY-TOOLS-CONTRACT-TESTS-1/uniform/ci-rng/README.md) | 原12chunk/1464帧与读回断言全文保留；当前413完整包实际执行；相邻桥接不凑第101主体。 |
| `packages/pal-extract/src/resources/animation-assets.rng.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/pal-extract/src/resources/animation-assets.ts` | product | 已验证 | [CLI阶段八维与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/cli-stages-closeout/README.md) | 实际caller/窄根/顺序与错误合同核清；纯重构、39真实CLI及有限原盘等价；最终pre94统一门另待 |
| `packages/pal-extract/src/resources/asset-manifest.io.test.ts` | test | 已验证 | [命名职责/逐例保全](../evidence/QUALITY-PENDING-100-3/organization-extract-formats.json) | 原A–E/H与精确版本证据复用，按公开合同/IO生命周期重组；完整身份与必要oracle反控保全，统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/resources/asset-manifest.test.ts` | test | 已验证 | [命名职责/逐例保全](../evidence/QUALITY-PENDING-100-3/organization-extract-formats.json) | 原A–E/H与精确版本证据复用，按公开合同/IO生命周期重组；完整身份与必要oracle反控保全，统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/resources/asset-manifest.ts` | product | 已验证 | manifest determinism/DS_Store/self exclusion tests、CLI caller | path/version pure contract |
| `packages/pal-extract/src/resources/bitmap-assets.ts` | product | 已验证 | [CLI阶段八维与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/cli-stages-closeout/README.md) | 实际caller/窄根/顺序与错误合同核清；纯重构、39真实CLI及有限原盘等价；最终pre94统一门另待 |
| `packages/pal-extract/src/resources/data-assets.ts` | product | 已验证 | [CLI阶段八维与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/cli-stages-closeout/README.md) | 实际caller/窄根/顺序与错误合同核清；纯重构、39真实CLI及有限原盘等价；最终pre94统一门另待 |
| `packages/pal-extract/src/resources/enemy-pos.boundaries.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/pal-extract/src/resources/enemy-pos.ts` | product | 已验证 | 100B fixed table/signed layout boundary tests、CLI caller | layout transpose explicit |
| `packages/pal-extract/src/resources/lookup-assets.ts` | product | 已验证 | [CLI阶段八维与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/cli-stages-closeout/README.md) | 实际caller/窄根/顺序与错误合同核清；纯重构、39真实CLI及有限原盘等价；最终pre94统一门另待 |
| `packages/pal-extract/src/resources/map.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/pal-extract/src/resources/map.ts` | product | 已验证 | 65536B map guard、real MAP/GOP decode、CLI caller | raw tilemap output |
| `packages/pal-extract/src/resources/music.ts` | product | 已验证 | [CLI IO逐文件八维与全门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/cli-io-closeout/review.json) | 旧音乐块alpha守恒；opaque MIDI/OGG全字节及RIX原始字节，未认证音视频codec |
| `packages/pal-extract/src/resources/palette.test.ts` | test | 已验证 | [命名职责/逐例保全](../evidence/QUALITY-PENDING-100-3/organization-extract-formats.json) | 原A–E/H与精确版本证据复用，按公开合同/IO生命周期重组；完整身份与必要oracle反控保全，统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/resources/palette.ts` | product | 已验证 | VGA/night color pins、short-input宽容既有合同、CLI caller | 不改变 palette mapping |
| `packages/pal-extract/src/resources/parsers/__tests__/data-misc.boundaries.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/pal-extract/src/resources/parsers/__tests__/data-misc.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/pal-extract/src/resources/parsers/__tests__/enemies.boundaries.test.ts` | test | 已验证 | [本窗八维、版本桥接与完整原件](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/README.md) | 整文件代码接受；注释窄修/旧反控有效、136相关与两TC零诊断；统一门及发布等固定52阶段收尾，不继承相邻文件信用 |
| `packages/pal-extract/src/resources/parsers/__tests__/indexed-frame-digest.ts` | fixture | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/pal-extract/src/resources/parsers/__tests__/misc-mkf.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/pal-extract/src/resources/parsers/__tests__/player-roles.boundaries.test.ts` | test | 已验证 | [本窗八维、版本桥接与完整原件](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/README.md) | 整文件代码接受；注释窄修/旧反控有效、136相关与两TC零诊断；统一门及发布等固定52阶段收尾，不继承相邻文件信用 |
| `packages/pal-extract/src/resources/parsers/__tests__/player-roles.event-boundaries-1.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/pal-extract/src/resources/parsers/__tests__/rix.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/pal-extract/src/resources/parsers/__tests__/sounds.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/pal-extract/src/resources/parsers/__tests__/spells.boundaries.test.ts` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/pal-extract/src/resources/parsers/_utils.ts` | product | 已验证 | 直接读取 layout 常量与 u16/s16 helper；所有 parser callers、typecheck | 纯布局 helper |
| `packages/pal-extract/src/resources/parsers/ball.test.ts` | test | 已验证 | [命名职责/逐例保全](../evidence/QUALITY-PENDING-100-3/organization-extract-images.json) | 原A–E/H与精确版本证据复用，按公开合同/IO生命周期重组；完整身份与必要oracle反控保全，统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/resources/parsers/ball.ts` | product | 已验证 | RLE header/坏帧 skip、BALL caller 与 parser tests；全包通过 | 保留空 chunk skip |
| `packages/pal-extract/src/resources/parsers/battle-fields.test.ts` | test | 已验证 | [三表命名/职责与独立oracle](../evidence/QUALITY-PENDING-100-3/organization-extract-tables.json) | 六旧归三公开parser合同，15身份保留；三view独立字面值和旧绿新指定业务红，88相邻/TC0；集中门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/resources/parsers/battle-fields.ts` | product | 已验证 | 12B fixed record/signed effects guard、真实 DATA caller 与 tests | 非整除显式失败 |
| `packages/pal-extract/src/resources/parsers/data-misc.ts` | product | 已验证 | level-up/effect table contracts、现有短输入宽容测试与 real DATA caller | 宽容截断合同有直接测试，未擅改 |
| `packages/pal-extract/src/resources/parsers/enemies.ts` | product | 已验证 | [本窗八维、版本桥接与完整原件](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/README.md) | 整文件代码接受；注释窄修/旧反控有效、136相关与两TC零诊断；统一门及发布等固定52阶段收尾，不继承相邻文件信用 |
| `packages/pal-extract/src/resources/parsers/enemy-teams.test.ts` | test | 已验证 | [三表命名/职责与独立oracle](../evidence/QUALITY-PENDING-100-3/organization-extract-tables.json) | 六旧归三公开parser合同，15身份保留；三view独立字面值和旧绿新指定业务红，88相邻/TC0；集中门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/resources/parsers/enemy-teams.ts` | product | 已验证 | 10B team record、slot sentinel/translation/name map tests | 0/FFFF 语义保真 |
| `packages/pal-extract/src/resources/parsers/items.test.ts` | test | 已验证 | [命名职责/逐例保全](../evidence/QUALITY-PENDING-100-3/organization-extract-images.json) | 原A–E/H与精确版本证据复用，按公开合同/IO生命周期重组；完整身份与必要oracle反控保全，统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/resources/parsers/items.ts` | product | 已验证 | OBJECT item range/truncation guard、wObjectID/MengShe split 与 tests | 稳定全局 ID |
| `packages/pal-extract/src/resources/parsers/player-roles.ts` | product | 已验证 | [本窗八维、版本桥接与完整原件](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/README.md) | 整文件代码接受；注释窄修/旧反控有效、136相关与两TC零诊断；统一门及发布等固定52阶段收尾，不继承相邻文件信用 |
| `packages/pal-extract/src/resources/parsers/rgm.test.ts` | test | 已验证 | [命名职责/逐例保全](../evidence/QUALITY-PENDING-100-3/organization-extract-images.json) | 原A–E/H与精确版本证据复用，按公开合同/IO生命周期重组；完整身份与必要oracle反控保全，统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/resources/parsers/rgm.ts` | product | 已验证 | RGM header/RLE/PNG caller 与 tests | 空 chunk skip |
| `packages/pal-extract/src/resources/parsers/rix.ts` | product | 已验证 | [本窗逐文件八维/先红后修/退役映射](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/README.md) | 整文件代码接受；真实caller/输入/责任与八维补齐，原生110/27与必要TC0；重门及发布等固定52阶段稳定，不外推资产格式/相邻范围 |
| `packages/pal-extract/src/resources/parsers/sounds.ts` | product | 已验证 | [本窗逐文件八维/先红后修/退役映射](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/README.md) | 整文件代码接受；真实caller/输入/责任与八维补齐，原生110/27与必要TC0；重门及发布等固定52阶段稳定，不外推资产格式/相邻范围 |
| `packages/pal-extract/src/resources/parsers/spells.ts` | product | 已验证 | OBJECT magic/union fields、DATA magic callers/tests | 保持 scriptDesc offset contract |
| `packages/pal-extract/src/resources/parsers/stores.test.ts` | test | 已验证 | [三表命名/职责与独立oracle](../evidence/QUALITY-PENDING-100-3/organization-extract-tables.json) | 六旧归三公开parser合同，15身份保留；三view独立字面值和旧绿新指定业务红，88相邻/TC0；集中门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/resources/parsers/stores.ts` | product | 已验证 | 18B STORE guard、zero sentinel/real DATA tests | 不改 store IDs |
| `packages/pal-extract/src/resources/scene.test.ts` | test | 已验证 | [职责/身份与原件](../evidence/QUALITY-PENDING-100-3/organization-extract-scene-sprite.json) | 原A–E/H按准确版本复用，F/G本片补齐；身份/字节及生命周期保全，统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/resources/scene.ts` | product | 已验证 | scene range dump/real resource tests、CLI caller | dense scene bounds |
| `packages/pal-extract/src/resources/sound-assets.ts` | product | 已验证 | [CLI阶段八维与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/cli-stages-closeout/README.md) | 实际caller/窄根/顺序与错误合同核清；纯重构、39真实CLI及有限原盘等价；最终pre94统一门另待 |
| `packages/pal-extract/src/resources/sprite-assets.ts` | product | 已验证 | [CLI阶段八维与完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/cli-stages-closeout/README.md) | 实际caller/窄根/顺序与错误合同核清；纯重构、39真实CLI及有限原盘等价；最终pre94统一门另待 |
| `packages/pal-extract/src/resources/sprite.artifacts.pal.test.ts` | test | 已验证 | [职责/身份与原件](../evidence/QUALITY-PENDING-100-3/organization-extract-scene-sprite.json) | 原A–E/H按准确版本复用，F/G本片补齐；身份/字节及生命周期保全，统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/resources/sprite.png.test.ts` | test | 已验证 | [职责/身份与原件](../evidence/QUALITY-PENDING-100-3/organization-extract-scene-sprite.json) | 原A–E/H按准确版本复用，F/G本片补齐；身份/字节及生命周期保全，统一门待，不新增closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/pal-extract/src/resources/sprite.ts` | product | 已验证 | [本窗逐文件八维/先红后修/退役映射](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/README.md) | 整文件代码接受；真实caller/输入/责任与八维补齐，原生110/27与必要TC0；重门及发布等固定52阶段稳定，不外推资产格式/相邻范围 |
| `packages/pal-extract/src/resources/tables.test.ts` | test | 已验证 | [原盘表八维与逐例映射](../evidence/QUALITY-TOOLS-CONTRACT-TESTS-1/review.json) | 全文八维/caller/oracle及必要返工已核；本窗口统一门0诊断，发布另据受保护PR实际状态。 |
| `packages/pal-extract/src/resources/tables.ts` | product | 已验证 | parser barrel exports、all table callers/typecheck | 无运行时实现 |
| `packages/pal-extract/src/resources/world-assets.ts` | product | 已验证 | [当前IO同义版本桥与前窗八维](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/cli-stages-closeout/review.json) | 原world整文件接受继承；新owned-byte叶展开与全world正文相同，当前39真实CLI恢复；仅刷新，不算新关闭 |
| `packages/pal-extract/src/scene-position-audit.test.ts` | test | 已验证 | [真实CLI三合同与双正式红](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/README.md) | 新增相邻库存1；真实脚本/文件IO、完整orphan/caller字面oracle与独占资源清理，不计入固定52分母 |
| `packages/pal-extract/src/utils/gbk.test.ts` | test | 已验证 | [本窗八维、版本桥接与完整原件](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/README.md) | 整文件代码接受；注释窄修/旧反控有效、136相关与两TC零诊断；统一门及发布等固定52阶段收尾，不继承相邻文件信用 |
| `packages/pal-extract/src/utils/gbk.ts` | product | 已验证 | [本窗八维、版本桥接与完整原件](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/README.md) | 整文件代码接受；注释窄修/旧反控有效、136相关与两TC零诊断；统一门及发布等固定52阶段收尾，不继承相邻文件信用 |
| `packages/pal-extract/tsconfig.json` | product | 已验证 | source/scripts include 与 typecheck | 无产品行为 |
| `packages/pal-extract/vitest.config.ts` | product | 已验证 | [3l当前八维及完整原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/battle-lifecycle-quality/README.md) | 规则/生命周期/测试合同按逐文件证据接受；统一门零诊断，整卡不外推核心广域或自然剧情。 |
| `packages/reforge/src/audio/bgm.ts` | product | 已验证 | [配套升级与真实退出](../cards/QUALITY-REFORGE-PRESENTATION-1.md#spessasynth-配套升级与真实退出) | 试打发声后按既有所有权先销毁 Worklet 再关闭上下文，窗口监听残留由 1 降为 0。 |
| `packages/reforge/src/menu/menu-box.layout.test.ts` | test | 已验证 | [Menu layout A-H and typed lifecycle](../evidence/QUALITY-PENDING-100-3/organization-menu-layout.json) | 5 identities/assertions preserved;typed per-case passthrough spy and restoration,33menu+7text/TC0. F/G accepted,unified gates pending. 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 本窗口增量复核与迁移身份见[八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收)。 |
| `packages/reforge/src/menu/reward-gain-queue.boundaries.test.ts` | test | 已验证 | QUALITY-REVIEW-52-CLOSEOUT-1 | 八维及已有源/调用/反控核用；BGM清timer2红到26绿，见phase2-reviewed；统一门待全52。 |
| `packages/shared/package.json` | product | 已验证 | shared check/typecheck；仅 workspace 元数据 | 无运行时逻辑 |
| `packages/shared/src/__tests__/mkf-container.ts` | fixture | 已验证 | [shared命名/职责与原合同桥](../evidence/QUALITY-PENDING-100-3/organization-shared.json) | 历史F/G补审接受，39身份/向量/constructor保持；统一门待，不作新增主体或closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/shared/src/__tests__/public-contracts.ts` | test | 已验证 | [本窗八维、版本桥接与完整原件](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/README.md) | 整文件代码接受；注释窄修/旧反控有效、136相关与两TC零诊断；统一门及发布等固定52阶段收尾，不继承相邻文件信用 |
| `packages/shared/src/__tests__/rle-bytes.ts` | test | 已验证 | [CODE1 RLE测试质量逐文件收口](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/rle/quality-closeout/README.md) | test-only字节夹具，两真实consumer；新叶按A–H接受，不含生产codec |
| `packages/shared/src/__tests__/yj2-rescale.json` | fixture | 已验证 | [CODE2/2b当前逐文件八维与全门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/shared-codecs/evidence.json) | 有效native/反控复用、归约独立单红及必要精简成立；不扩展RLE/任意外部输入安全或广域caller |
| `packages/shared/src/__tests__/yj2-vectors.ts` | fixture | 已验证 | [shared命名/职责与原合同桥](../evidence/QUALITY-PENDING-100-3/organization-shared.json) | 历史F/G补审接受，39身份/向量/constructor保持；统一门待，不作新增主体或closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/shared/src/events.ts` | product | 已验证 | [本窗八维、版本桥接与完整原件](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/README.md) | 整文件代码接受；注释窄修/旧反控有效、136相关与两TC零诊断；统一门及发布等固定52阶段收尾，不继承相邻文件信用 |
| `packages/shared/src/index.test.ts` | test | 已验证 | timing constants contract | 公共常量 oracle |
| `packages/shared/src/index.ts` | product | 已验证 | 直接读取 barrel exports；shared typecheck | 公共出口保持 |
| `packages/shared/src/input.ts` | product | 已验证 | 直接读取 AbstractKey/InputSource；input type contract | 类型 schema，未改输入语义 |
| `packages/shared/src/mkf.boundaries.test.ts` | test | 已验证 | [CODE2/2b当前逐文件八维与全门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/shared-codecs/evidence.json) | 有效native/反控复用、归约独立单红及必要精简成立；不扩展RLE/任意外部输入安全或广域caller |
| `packages/shared/src/mkf.ts` | product | 已验证 | [CODE2/2b当前逐文件八维与全门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/shared-codecs/evidence.json) | 有效native/反控复用、归约独立单红及必要精简成立；不扩展RLE/任意外部输入安全或广域caller |
| `packages/shared/src/pal-authored-map-names.ts` | product | 已验证 | authored fixture hash/222 entries 测试 | 缺名显式 undefined，无 fallback |
| `packages/shared/src/pal-map-names.test.ts` | test | 已验证 | 222 entries/hash/undefined gaps | authored fixture oracle |
| `packages/shared/src/pal-rle.test.ts` | test | 已验证 | [四来源合同与精确旧源反控](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/code1-closeout/pal-source-fix/README.md) | 两PAL反例与两author正控，完整pixels/mask/metadata；最终同spec旧源加名字alias两业务红，清理并恢复63绿 |
| `packages/shared/src/resources.ts` | product | 已验证 | [本窗八维、版本桥接与完整原件](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/README.md) | 整文件代码接受；注释窄修/旧反控有效、136相关与两TC零诊断；统一门及发布等固定52阶段收尾，不继承相邻文件信用 |
| `packages/shared/src/rle-encode.bytes.test.ts` | test | 已验证 | [shared命名/职责与原合同桥](../evidence/QUALITY-PENDING-100-3/organization-shared.json) | 历史F/G补审接受，39身份/向量/constructor保持；统一门待，不作新增主体或closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/shared/src/rle-encode.test.ts` | test | 已验证 | [CODE1 RLE测试质量逐文件收口](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/rle/quality-closeout/README.md) | 独立oracle／精确排重／八维与三有效反控有据；产品格式和全部pre94统一门另计，不授整卡完成 |
| `packages/shared/src/rle-encode.ts` | product | 已验证 | [CODE1当前注释版本桥](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/code1-closeout/README.md) | 作者codec既有合同保留；仅修注释／整体大小策略，imports／类型／执行AST同基点，非PAL全域等价 |
| `packages/shared/src/rle.containers.test.ts` | test | 已验证 | [shared命名/职责与原合同桥](../evidence/QUALITY-PENDING-100-3/organization-shared.json) | 历史F/G补审接受，39身份/向量/constructor保持；统一门待，不作新增主体或closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/shared/src/rle.frames.test.ts` | test | 已验证 | [shared命名/职责与原合同桥](../evidence/QUALITY-PENDING-100-3/organization-shared.json) | 历史F/G补审接受，39身份/向量/constructor保持；统一门待，不作新增主体或closed。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `packages/shared/src/rle.test.ts` | test | 已验证 | [CODE1 RLE测试质量逐文件收口](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/rle/quality-closeout/README.md) | 独立oracle／精确排重／八维与三有效反控有据；产品格式和全部pre94统一门另计，不授整卡完成 |
| `packages/shared/src/rle.ts` | product | 已验证 | [PAL来源与canonical分域八维](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/code1-closeout/pal-source-fix/README.md) | 用户批准原盘规则，两业务红后164相关绿／四TC0，1428源仅571多一帧、Chrome对原C相同；作者与资源字节不变 |
| `packages/shared/src/rng.boundaries.test.ts` | test | 已验证 | [CODE2/2b当前逐文件八维与全门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/shared-codecs/evidence.json) | 有效native/反控复用、归约独立单红及必要精简成立；不扩展RLE/任意外部输入安全或广域caller |
| `packages/shared/src/rng.test.ts` | test | 已验证 | [CODE2/2b当前逐文件八维与全门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/shared-codecs/evidence.json) | 有效native/反控复用、归约独立单红及必要精简成立；不扩展RLE/任意外部输入安全或广域caller ；本窗仅[退役后注释版本桥](../evidence/QUALITY-TOOLS-CONTRACT-TESTS-1/review.json)，发射JS不变、0新信用 |
| `packages/shared/src/rng.ts` | product | 已验证 | [CODE2/2b当前逐文件八维与全门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/shared-codecs/evidence.json) | 有效native/反控复用、归约独立单红及必要精简成立；不扩展RLE/任意外部输入安全或广域caller |
| `packages/shared/src/tables.ts` | product | 已验证 | [本窗八维、版本桥接与完整原件](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/README.md) | 整文件代码接受；注释窄修/旧反控有效、136相关与两TC零诊断；统一门及发布等固定52阶段收尾，不继承相邻文件信用 |
| `packages/shared/src/yj2.boundaries.test.ts` | test | 已验证 | [CODE2/2b当前逐文件八维与全门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/shared-codecs/evidence.json) | 有效native/反控复用、归约独立单红及必要精简成立；不扩展RLE/任意外部输入安全或广域caller |
| `packages/shared/src/yj2.ts` | product | 已验证 | [CODE2/2b当前逐文件八维与全门](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/shared-codecs/evidence.json) | 有效native/反控复用、归约独立单红及必要精简成立；不扩展RLE/任意外部输入安全或广域caller |
| `packages/shared/tsconfig.json` | product | 已验证 | shared typecheck；编译边界 | 无产品行为 |
| `scripts/coverage/approved-baseline-adjustments.mjs` | tool | 已验证 | [52工具八维与原件](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/tools-reviewed.json) | 实际caller/完整算法与有限表复核；新调度两红后修，规则/数据未放宽；统一门另核；2026-11-01仅核[语言模块精确数据增量](../evidence/QUALITY-GAME-LOCALIZATION-1/coverage-recount.json)，不新增整文件信用 |
| `scripts/coverage/approved-baseline-adjustments.test.mjs` | test | 已验证 | [52工具八维与原件](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/tools-reviewed.json) | 实际caller/完整算法与有限表复核；新调度两红后修，规则/数据未放宽；统一门另核 |
| `scripts/coverage/approved-test-retirements.mjs` | tool | 已验证 | [52工具八维与原件](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/tools-reviewed.json) | 实际caller/完整算法与有限表复核；新调度两红后修，规则/数据未放宽；统一门另核；2026-11-01仅核[语言模块精确数据增量](../evidence/QUALITY-GAME-LOCALIZATION-1/coverage-recount.json)，不新增整文件信用 增量见[执行表第 352 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#测试迁移和验收边界)。 |
| `scripts/coverage/approved-test-retirements.test.mjs` | test | 已验证 | [52工具八维与原件](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/tools-reviewed.json) | 实际caller/完整算法与有限表复核；新调度两红后修，规则/数据未放宽；统一门另核；2026-11-01仅核[语言模块精确数据增量](../evidence/QUALITY-GAME-LOCALIZATION-1/coverage-recount.json)，不新增整文件信用 增量见[执行表第 353 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#测试迁移和验收边界)。 |
| `scripts/coverage/config.mjs` | tool | 已验证 | [实际fast/full文件计划与A–H](../evidence/QUALITY-PENDING-100-3/organization-extract-scene-sprite.json) | 仅去已删除旧产物测试路径的精确项，已有.pal规则保持分流；五config测试/实际计划通过，统一门待。 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 复核增量见[测试身份](../cards/QUALITY-FAST-TEST-IDENTITIES-1.md#逐文件核对)。 |
| `scripts/coverage/config.test.mjs` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `scripts/coverage/environment.mjs` | tool | 已验证 | compile-cache disabled child environment contract | 保留无关环境 |
| `scripts/coverage/environment.test.mjs` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `scripts/coverage/fixtures/initializers/call.client.test.ts` | fixture | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `scripts/coverage/fixtures/initializers/call.test.ts` | fixture | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `scripts/coverage/fixtures/initializers/capture.mjs` | fixture | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `scripts/coverage/fixtures/initializers/import-one.client.test.ts` | fixture | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `scripts/coverage/fixtures/initializers/import-one.test.ts` | fixture | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `scripts/coverage/fixtures/initializers/import-two.client.test.ts` | fixture | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `scripts/coverage/fixtures/initializers/import-two.test.ts` | fixture | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `scripts/coverage/fixtures/initializers/native-subject.mjs` | fixture | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `scripts/coverage/fixtures/initializers/subject.ts` | fixture | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `scripts/coverage/full-inputs.mjs` | tool | 已验证 | [百文件窗口首组八维](../evidence/QUALITY-TOOLS-CONTRACT-TESTS-1/review.json) | 全文八维/caller/oracle及必要返工已核；本窗口统一门0诊断，发布另据受保护PR实际状态。 |
| `scripts/coverage/full-inputs.test.mjs` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `scripts/coverage/inventory.mjs` | tool | 已验证 | source/test scope diff and removal contracts | 不静默缩窄范围 |
| `scripts/coverage/inventory.test.mjs` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `scripts/coverage/merge-initializers.test.mjs` | test | 已验证 | [百文件窗口首组八维](../evidence/QUALITY-TOOLS-CONTRACT-TESTS-1/review.json) | 全文八维/caller/oracle及必要返工已核；本窗口统一门0诊断，发布另据受保护PR实际状态。 |
| `scripts/coverage/metrics.mjs` | tool | 已验证 | exact integer ratio/aggregate comparison tests | 不用 pct 四舍五入 |
| `scripts/coverage/metrics.test.mjs` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `scripts/coverage/package-collection.mjs` | tool | 已验证 | [52工具八维与原件](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/tools-reviewed.json) | 实际caller/完整算法与有限表复核；新调度两红后修，规则/数据未放宽；统一门另核 |
| `scripts/coverage/package-collection.test.mjs` | test | 已验证 | [52工具八维与原件](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/tools-reviewed.json) | 实际caller/完整算法与有限表复核；新调度两红后修，规则/数据未放宽；统一门另核 |
| `scripts/coverage/protected-baseline.mjs` | tool | 已验证 | protected baseline bootstrap/compare fail-closed tests | 无 baseline 不 fail-open |
| `scripts/coverage/protected-baseline.test.mjs` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `scripts/coverage/run.mjs` | tool | 已验证 | [52工具八维与原件](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/tools-reviewed.json) | 实际caller/完整算法与有限表复核；新调度两红后修，规则/数据未放宽；统一门另核 |
| `scripts/docs/check.mjs` | tool | 已验证 | [52工具八维与原件](../evidence/QUALITY-REVIEW-52-CLOSEOUT-1/tools-reviewed.json) | 实际caller/完整算法与有限表复核；新调度两红后修，规则/数据未放宽；统一门另核 |
| `scripts/docs/classify-governed-documents.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-DOC-GOVERNANCE-TOOLS-1.md#逐文件验收) | 实际入口、原生合同和八维见本窗归档。 |
| `scripts/docs/config.mjs` | tool | 已验证 | current docs versions/sections/exceptions source | 不改历史格式 |
| `scripts/docs/deepen-testing-records.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-DOC-GOVERNANCE-TOOLS-1.md#逐文件验收) | 实际入口、原生合同和八维见本窗归档。 |
| `scripts/docs/document-registry-migration.test.mjs` | test | 已验证 | [逐文件验收](../cards/QUALITY-DOC-GOVERNANCE-TOOLS-1.md#逐文件验收) | 冻结迁移和并发后的首份映射。 |
| `scripts/docs/document-registry-publication.test.mjs` | test | 已验证 | [逐文件验收](../cards/QUALITY-DOC-GOVERNANCE-TOOLS-1.md#逐文件验收) | 锁持有、正常写回和中断恢复。 |
| `scripts/docs/document-registry.mjs` | tool | 已验证 | [逐文件验收](../cards/QUALITY-DOC-GOVERNANCE-TOOLS-1.md#逐文件验收) | 普通分片读界、发布所有权及待写回候选。 |
| `scripts/docs/document-registry.test.mjs` | test | 已验证 | [逐文件验收](../cards/QUALITY-DOC-GOVERNANCE-TOOLS-1.md#逐文件验收) | 实际读取、两消费者、结构与字节拒绝。 |
| `scripts/docs/document-retirement-declaration.mjs` | tool | 已验证 | [逐文件验收](../cards/QUALITY-DOC-GOVERNANCE-TOOLS-1.md#逐文件验收) | 实际引用前的纯声明结构检查。 |
| `scripts/docs/document-retirements.mjs` | tool | 已验证 | [逐文件验收](../cards/QUALITY-DOC-GOVERNANCE-TOOLS-1.md#逐文件验收) | 授权空账本处置、历史引用和读取世代。 |
| `scripts/docs/document-retirements.test.mjs` | test | 保留 | [逐文件验收](../cards/QUALITY-DOC-GOVERNANCE-TOOLS-1.md#逐文件验收) | 真实 Git、组扩张和进度拒绝。 |
| `scripts/docs/enrich-review-metadata.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-DOC-GOVERNANCE-TOOLS-1.md#逐文件验收) | 实际入口、原生合同和八维见本窗归档。 |
| `scripts/docs/frozen-document-source.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-DOC-GOVERNANCE-TOOLS-1.md#逐文件验收) | 实际入口、原生合同和八维见本窗归档。 |
| `scripts/docs/generate-structured-content-reviews.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-DOC-GOVERNANCE-TOOLS-1.md#逐文件验收) | 实际入口、原生合同和八维见本窗归档。 |
| `scripts/docs/generate-testing-tools-readmes.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-DOC-GOVERNANCE-TOOLS-1.md#逐文件验收) | 实际入口、原生合同和八维见本窗归档。 |
| `scripts/docs/migrate-document-registry.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-DOC-GOVERNANCE-TOOLS-1.md#逐文件验收) | 实际入口、原生合同和八维见本窗归档。 |
| `scripts/docs/migrate-receipt-review-storage.mjs` | tool | 已验证 | [逐文件验收](../cards/QUALITY-DOC-GOVERNANCE-TOOLS-1.md#逐文件验收) | 实际入口、原生合同和八维见本窗归档。 |
| `scripts/docs/migrate-review-record-storage.mjs` | tool | 已验证 | [逐文件验收](../cards/QUALITY-DOC-GOVERNANCE-TOOLS-1.md#逐文件验收) | 实际入口、原生合同和八维见本窗归档。 |
| `scripts/docs/native-artifact-retirements.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-DOC-GOVERNANCE-TOOLS-1.md#逐文件验收) | 实际入口、原生合同和八维见本窗归档。 |
| `scripts/docs/native-artifact-retirements.test.mjs` | test | 已验证 | [逐文件验收](../cards/QUALITY-DOC-GOVERNANCE-TOOLS-1.md#逐文件验收) | 实际入口、原生合同和八维见本窗归档。 |
| `scripts/docs/receipt-review-storage-writer.mjs` | tool | 已验证 | [逐文件验收](../cards/QUALITY-DOC-GOVERNANCE-TOOLS-1.md#逐文件验收) | 四位回执所有者、级联和失败恢复。 |
| `scripts/docs/receipt-review-storage-writer.test.mjs` | test | 已验证 | [逐文件验收](../cards/QUALITY-DOC-GOVERNANCE-TOOLS-1.md#逐文件验收) | 实际入口、原生合同和八维见本窗归档。 [输入与拒绝原因增量](../cards/QUALITY-PAL-REIMPORT-1.md#文档收据专测的输入与断言)。 |
| `scripts/docs/retired-document-writers.test.mjs` | test | 已验证 | [逐文件验收](../cards/QUALITY-DOC-GOVERNANCE-TOOLS-1.md#逐文件验收) | 实际入口、原生合同和八维见本窗归档。 |
| `scripts/docs/sync-governed-document-registry.mjs` | tool | 已验证 | [逐文件验收](../cards/QUALITY-DOC-GOVERNANCE-TOOLS-1.md#逐文件验收) | 目录路径及唯一评审来源。 |
| `scripts/docs/sync-governed-document-registry.test.mjs` | test | 已验证 | [逐文件验收](../cards/QUALITY-DOC-GOVERNANCE-TOOLS-1.md#逐文件验收) | 同步命令的实际写回及拒绝零写入。 |
| `scripts/docs/testing-catalog-template-compatibility.test.mjs` | test | 已验证 | [逐文件验收](../cards/QUALITY-DOC-GOVERNANCE-TOOLS-1.md#逐文件验收) | 固定测试目录出版与两类模板校验。 |
| `scripts/docs/build-rollforward-document-candidates.mjs` | tool | 已验证 | [逐文件验收](../cards/QUALITY-ROLLFORWARD-PUBLICATION-1.md#逐文件验收) | 实际入口、历史约束、逐文件八维与定向验证见本窗归档。 |
| `scripts/docs/document-rollforward-candidates.mjs` | tool | 已验证 | [逐文件验收](../cards/QUALITY-ROLLFORWARD-PUBLICATION-1.md#逐文件验收) | 实际入口、历史约束、逐文件八维与定向验证见本窗归档。 |
| `scripts/docs/document-rollforward-candidates.test.mjs` | test | 已验证 | [逐文件验收](../cards/QUALITY-ROLLFORWARD-PUBLICATION-1.md#逐文件验收) | 实际入口、历史约束、逐文件八维与定向验证见本窗归档。 |
| `scripts/docs/prepare-rollforward-review-plan.mjs` | tool | 已验证 | [逐文件验收](../cards/QUALITY-ROLLFORWARD-PUBLICATION-1.md#逐文件验收) | 实际入口、历史约束、逐文件八维与定向验证见本窗归档。 |
| `scripts/docs/publish-rollforward-documents.mjs` | tool | 已验证 | [逐文件验收](../cards/QUALITY-ROLLFORWARD-PUBLICATION-1.md#逐文件验收) | 实际入口、历史约束、逐文件八维与定向验证见本窗归档。 |
| `scripts/docs/rehearse-rollforward-storage.mjs` | tool | 已验证 | [逐文件验收](../cards/QUALITY-ROLLFORWARD-PUBLICATION-1.md#逐文件验收) | 规划与发布先逆推再比较，范围及失败见证据。 |
| `scripts/docs/rollforward-control-plan.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-ROLLFORWARD-PUBLICATION-1.md#逐文件验收) | 实际入口、历史约束、逐文件八维与定向验证见本窗归档。 |
| `scripts/docs/rollforward-control-view.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-ROLLFORWARD-PUBLICATION-1.md#逐文件验收) | 实际入口、历史约束、逐文件八维与定向验证见本窗归档。 |
| `scripts/docs/rollforward-document-contract.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-ROLLFORWARD-PUBLICATION-1.md#逐文件验收) | 实际入口、历史约束、逐文件八维与定向验证见本窗归档。 |
| `scripts/docs/rollforward-history-publication.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-ROLLFORWARD-PUBLICATION-1.md#逐文件验收) | 实际入口、历史约束、逐文件八维与定向验证见本窗归档。 |
| `scripts/docs/rollforward-publication-history.test.mjs` | test | 已验证 | [逐文件验收](../cards/QUALITY-ROLLFORWARD-PUBLICATION-1.md#逐文件验收) | 实际入口、历史约束、逐文件八维与定向验证见本窗归档。 |
| `scripts/docs/rollforward-publication.mjs` | tool | 已验证 | [逐文件验收](../cards/QUALITY-ROLLFORWARD-PUBLICATION-1.md#逐文件验收) | 实际准备对历史发布输出逐件复验。 |
| `scripts/docs/rollforward-publication.test-support.mjs` | fixture | 保留 | [逐文件验收](../cards/QUALITY-ROLLFORWARD-PUBLICATION-1.md#逐文件验收) | 实际入口、历史约束、逐文件八维与定向验证见本窗归档。 |
| `scripts/docs/rollforward-review-plan.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-ROLLFORWARD-PUBLICATION-1.md#逐文件验收) | 实际入口、历史约束、逐文件八维与定向验证见本窗归档。 |
| `scripts/docs/rollforward-review-plan.test.mjs` | test | 保留 | [逐文件验收](../cards/QUALITY-ROLLFORWARD-PUBLICATION-1.md#逐文件验收) | 实际入口、历史约束、逐文件八维与定向验证见本窗归档。 |
| `scripts/docs/rollforward-review.mjs` | tool | 已验证 | [逐文件验收](../cards/QUALITY-ROLLFORWARD-PUBLICATION-1.md#逐文件验收) | 实际入口、历史约束、逐文件八维与定向验证见本窗归档。 |
| `scripts/docs/rollforward-transaction-boundary.mjs` | tool | 已验证 | [逐文件验收](../cards/QUALITY-ROLLFORWARD-PUBLICATION-1.md#逐文件验收) | 实际入口、历史约束、逐文件八维与定向验证见本窗归档。 |
| `scripts/docs/testing-revisions.mjs` | tool | 已验证 | TESTING-EVIDENCE-REVISION-1；版本/source只读比较，missing不当matching | 辅助政策工具，不计174主体；统一代码门待集中 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `scripts/docs/testing-revisions.test.mjs` | test | 已验证 | TESTING-EVIDENCE-REVISION-1；相关差异/缺失/无关HEAD/真实CLI只读合同 | 辅助专测，不计174主体；统一代码门待集中 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 |
| `scripts/e2e/meal-item-dispatch.test.mjs` | test | 已验证 | [3n／3q／3r代码验收八维与原件](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/core-scene-event-closeout/README.md) | 原范围逐文件八维与当前输入/具体设计裁定接受；实际Node分派/合法输入/副作用反控已核，69当前工具通过；不授浏览器路线；509联合相邻/69Node、TC/lint0；代码accept，最终统一门待全部pre94 |
| `scripts/quality/code-quality-inventory.mjs` | tool | 已验证 | [pre94原卡合同正式验收](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/completion.json) | 原逐文件八维/真实caller与有效反控复用；当前源码及门版本匹配；未授全输入域/未来设计信用 |
| `scripts/quality/code-quality-inventory.test.mjs` | test | 已验证 | [pre94原卡合同正式验收](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/completion.json) | 原逐文件八维/真实caller与有效反控复用；当前源码及门版本匹配；未授全输入域/未来设计信用 |
| `scripts/quality/code-quality-ledger.mjs` | tool | 已验证 | [pre94原卡合同正式验收](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/completion.json) | 原逐文件八维/真实caller与有效反控复用；当前源码及门版本匹配；未授全输入域/未来设计信用 |
| `scripts/quality/code-quality-ledger.test.mjs` | test | 已验证 | [pre94原卡合同正式验收](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/completion.json) | 原逐文件八维/真实caller与有效反控复用；当前源码及门版本匹配；未授全输入域/未来设计信用 |
| `scripts/quality/lint-zero.mjs` | tool | 已验证 | whole-repository Biome JSON report/fail-closed wrapper；3198-file zero-diagnostic runs | 不接受过滤参数 |
| `scripts/quality/lint-zero.test.mjs` | test | 已验证 | [本轮逐文件A–H与原件](../evidence/QUALITY-RECENT-200-CONTENT-AUDIT-2/audit.json) | 既有关闭经当前153主体复核；具体caller/oracle/结构取舍及未修相邻风险逐项记录，不重复增加closed；统一门另核。 |
| `packages/game/public/spessasynth_processor.min.js` | vendor/reference | 保留 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 用户批准按第三方生成物合同接收：供应者字节/锁定版本/许可证/原生加载失败与销毁；不授上游算法全文审查。 |
| `packages/game/public/sw.js` | product | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/__tests__/action.test-fixtures.ts` | fixture | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/__tests__/battle-anim-driver.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/__tests__/battle-anim-integration.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/__tests__/battle-auto-selection.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/__tests__/casualty-sounds.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/__tests__/coop-magic.animation.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/__tests__/coop-magic.test-fixtures.ts` | fixture | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/__tests__/coop-magic.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/__tests__/death-fade.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/__tests__/defend.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/__tests__/enemy-ai.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/__tests__/enemy-confused-attack.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/__tests__/enemy-magic.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/__tests__/flee.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/__tests__/item-use.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/__tests__/magic-action.test-fixtures.ts` | fixture | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/__tests__/magic-action.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/__tests__/magic-inline-damage.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/__tests__/magic-input.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/__tests__/magic-scripts.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/__tests__/object-script-progress.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/__tests__/physical-attack.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/__tests__/player-magic-animation.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/__tests__/runscript-rearm.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/__tests__/status-action-effects.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/__tests__/summon-loop-render.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/__tests__/throw-item.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/actions/coop-magic.ts` | product | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/actions/throw-item.ts` | product | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/anim-timeline.ts` | product | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/animation/action-gestures.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/animation/action-gestures.ts` | product | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/animation/cooperative-magic.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/animation/cooperative-magic.ts` | product | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/animation/enemy-transformation.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/animation/enemy-transformation.ts` | product | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/animation/frames.ts` | product | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/animation/hit-reaction.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/animation/hit-reaction.ts` | product | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/animation/magic-effects.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/animation/magic-effects.ts` | product | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/animation/physical-attack.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/animation/physical-attack.ts` | product | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/animation/summon.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/animation/summon.ts` | product | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/battle-action-wiring.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/battle-anim-driver.ts` | product | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/battle-escape.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/battle-flow.pal.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/battle-progression.level-up.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/battle-round-lifecycle.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/battle-round-order.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/battle-round.test-fixtures.ts` | fixture | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/enemy-ai.ts` | product | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/battle/magic-object.ts` | product | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/equip-effect.status.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/equipment-state.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/event-dialogue-lifecycle.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/event-rng-scene-restore.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/event-scene-fade.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/event-scene-state.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/event-script.auto.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/event-script.battle.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/event-script.lifecycle.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/event-script.resume.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/event-script.wait.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/inventory-state.ts` | product | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/menu/save-slot-menu.flow.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/menu/script-desc.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/menu/script-desc.ts` | product | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/object-script-progress.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/object-script-state.ts` | product | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/overworld-item-script.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/player-poison-entry.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/player-poison-state.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/scene-supplemental-objects.pal.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/scene-supplemental-objects.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/scene-supplemental-objects.ts` | product | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/script-corrections.pal.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/script-story-corrections.pal.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/core/script-topology-corrections.pal.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/dev/fixtures/battle-fixtures.json` | fixture | 保留 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/dev/fixtures/scene-jumps.json` | fixture | 保留 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/dev/fixtures/scene-names.json` | fixture | 保留 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/dev/scene-jumps.pal.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/dev/state-dump.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/dev/state-dump.ts` | product | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/localization/map-names-en.ts` | product | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/localization/settlement-language.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/localization/ui-text.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/localization/ui-text.ts` | product | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/present/menu/localized-background.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/present/menu/localized-background.ts` | product | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/present/palette-brightness.ts` | product | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/present/small-font.ts` | product | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/shell/ending-player.ts` | product | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/shell/fbp-player.ts` | product | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/shell/splash-fallback.ts` | product | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/src/tools/tools-panel.english.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/vendor/rix/source-manifest.json` | vendor/reference | 保留 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/game/vite.config.ts` | product | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/pal-extract/src/cli-localization.pal.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/pal-extract/src/cli-localization.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/pal-extract/src/cli-script-corrections.pal.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/pal-extract/src/events/script-corrections.pal.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/pal-extract/src/events/script-corrections.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/pal-extract/src/events/script-corrections.ts` | product | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/pal-extract/src/events/win-script-corrections.json` | product | 保留 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/pal-extract/src/io/slf.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/pal-extract/src/io/slf.ts` | product | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/pal-extract/src/localization/build-language-pack.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/pal-extract/src/localization/build-language-pack.ts` | product | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/pal-extract/src/localization/english-message-revisions.json` | product | 保留 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/pal-extract/src/localization/english-revisions.ts` | product | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/pal-extract/src/localization/english-word-revisions.json` | product | 保留 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `packages/pal-extract/src/resources/scene-supplemental.test.ts` | test | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `scripts/quality/fixtures/asset-server.mjs` | fixture | 已验证 | [93主体逐文件审查](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md) | 逐文件A–H/实际caller/oracle及职责映射见唯一审查；文件层接收，集中门/交付仍取父卡，不借包绿外推。 |
| `scripts/quality/midi-worklet.test.mjs` | test | 已验证 | [配套升级与真实退出](../cards/QUALITY-REFORGE-PRESENTATION-1.md#spessasynth-配套升级与真实退出) | 原 Game 供应专测承接为两端共同合同，按发布字节、Core 与解码器源图和许可证核对。 |
| `scripts/docs/testing-source-bridge.mjs` | tool | 已验证 | [必要门工具A–H/当前96/接线反控](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md#必要的现行文档接入工具不增加原93分子) | 限定JSON来源维护/共享校验/专测全文接受；不授旧原件、新runtime或全仓完成；不增加原93分子。 |
| `scripts/docs/testing-source-bridge.test.mjs` | test | 已验证 | [必要门工具A–H/当前96/接线反控](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md#必要的现行文档接入工具不增加原93分子) | 限定JSON来源维护/共享校验/专测全文接受；不授旧原件、新runtime或全仓完成；不增加原93分子。 |
| `scripts/docs/testing-source-refs.mjs` | tool | 已验证 | [必要门工具A–H/当前96/接线反控](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md#必要的现行文档接入工具不增加原93分子) | 限定JSON来源维护/共享校验/专测全文接受；不授旧原件、新runtime或全仓完成；不增加原93分子。 |
| `packages/content/src/command-target-reference.ts` | product | 已验证 | [QUALITY-CONTENT-REFERENCES-1](../cards/QUALITY-CONTENT-REFERENCES-1.md) | 共享场景类型表，保留完整树与单条指令的引用分工 |
| `packages/content/src/command-target-reference.test.ts` | test | 已验证 | [QUALITY-CONTENT-REFERENCES-1](../cards/QUALITY-CONTENT-REFERENCES-1.md) | 合法作者流及只读分片的完整目标和路径 |
| `packages/content/src/scene-reference-rewrite.test.ts` | test | 已验证 | [QUALITY-CONTENT-REFERENCES-1](../cards/QUALITY-CONTENT-REFERENCES-1.md) | 独立副本字面预期与行对象隔离反控 |
| `packages/content/src/actor-reference.ts` | product | 已验证 | [QUALITY-CONTENT-REFERENCES-1](../cards/QUALITY-CONTENT-REFERENCES-1.md) | 共享对白定位，扫描和改名保留原有角色键合同 |
| `packages/content/src/actor-reference.test.ts` | test | 已验证 | [QUALITY-CONTENT-REFERENCES-1](../cards/QUALITY-CONTENT-REFERENCES-1.md) | 队员和战斗编排角色引用及精确路径 |
| `packages/content/src/dialogue-portrait-reference.test.ts` | test | 已验证 | [QUALITY-CONTENT-REFERENCES-1](../cards/QUALITY-CONTENT-REFERENCES-1.md) | 实际角色表情的改名与副本隔离 |
| `packages/content/src/battle-command-references.test.ts` | test | 已验证 | [QUALITY-CONTENT-REFERENCES-1](../cards/QUALITY-CONTENT-REFERENCES-1.md) | 正式入口保留战场和敌队独立位置及草稿输入边界 |
| `packages/content/src/scene-target-validation.test.ts` | test | 已验证 | [CONTENT-SCENE-REFERENCE-OWN-KEY-1](../cards/CONTENT-SCENE-REFERENCE-OWN-KEY-1.md) | 正式作者结构与引用校验，指定缺名红例、普通缺名及真实同名双对照 |
| `packages/content/src/project-data-references.test.ts` | test | 已验证 | [工程数据引用专测](../cards/QUALITY-CONTENT-REFERENCES-1.md#工程数据引用专测) | 合法项目夹具与独立字面诊断，保留实体回补、世界精灵、货单及升级轴 |
| `packages/content/src/validate-refs.ts` | product | 已验证 | [后继逐文件复核](../cards/CONTENT-DEFEATED-REFERENCE-DIAGNOSTICS-1.md) | 战后场景、实体和 hook 角色诊断归唯一负责处，两个真实引用各报一次 增量见[执行表第 121 行](../cards/QUALITY-PAL-REIMPORT-1.md#打开与保存校验)。 |
| `packages/content/src/sprite-references.ts` | product | 已验证 | [精灵扫描](../cards/QUALITY-CONTENT-REFERENCES-1.md#引用校验主入口与精灵扫描) | 原精灵引用移动实现，经实际出入口回归；计原文件一次 增量见[执行表第 120 行](../cards/QUALITY-PAL-REIMPORT-1.md#打开与保存校验)。 |
| `packages/content/src/startup-reference-validation.test.ts` | test | 已验证 | [引用诊断专测分组](../cards/QUALITY-CONTENT-REFERENCES-1.md#引用诊断专测分组) | 开局队伍、播种、库存与角色战斗配置的精确诊断 |
| `packages/content/src/enemy-reference-validation.test.ts` | test | 已验证 | [引用诊断专测分组](../cards/QUALITY-CONTENT-REFERENCES-1.md#引用诊断专测分组) | 敌条件、编队、变更和物品诊断的精确顺序及严重性反控 |
| `packages/content/src/__tests__/reference-project.ts` | test | 已验证 | [引用诊断专测分组](../cards/QUALITY-CONTENT-REFERENCES-1.md#引用诊断专测分组) | 独立合法工程测试种子、真实结构用法和所有权 |
| `packages/content/src/project-reference-closure.test.ts` | test | 已验证 | [工程引用闭包](../cards/QUALITY-CONTENT-REFERENCES-1.md#工程引用闭包与精灵专测) | 合法输入的跨表缺失、严重性、完整路径及回补 |
| `packages/content/src/sprite-reference-validation.test.ts` | test | 已验证 | [精灵专测](../cards/QUALITY-CONTENT-REFERENCES-1.md#工程引用闭包与精灵专测) | 精灵定义、动作、运行快照和不同战斗 profile 的真实合同 |
| `packages/content/src/enemy.ts` | product | 已验证 | [敌队与作者投影片](../cards/QUALITY-CONTENT-REFERENCES-1.md#敌队精灵帧与作者投影) | 敌人、敌队、战场数据的稳定身份与战斗生命周期 |
| `packages/content/src/enemy-team.test.ts` | test | 已验证 | [敌队与作者投影片](../cards/QUALITY-CONTENT-REFERENCES-1.md#敌队精灵帧与作者投影) | 编队槽序、条件注册表、复制所有权及精确拒绝 |
| `packages/content/src/sprite.ts` | product | 已验证 | [后继逐文件复核](../cards/CONTENT-SPRITE-FRAME-BOUNDARY-1.md) | 实资源与声明区间区分，历史缺帧可收缩，精确比较新增槽位 |
| `packages/content/src/sprite-frames.test.ts` | test | 已验证 | [敌队与作者投影片](../cards/QUALITY-CONTENT-REFERENCES-1.md#敌队精灵帧与作者投影) | 当前作者定义和内存 loop 输入的精确索引与容量 |
| `packages/content/src/battle-sprite.ts` | product | 已验证 | [后继逐文件复核](../cards/CONTENT-SPRITE-FRAME-BOUNDARY-1.md) | 真实编辑和运行容量，敌人段边界、召唤证明及实际帧连续性 |
| `packages/content/src/author-enemy.ts` | product | 已验证 | [敌队与作者投影片](../cards/QUALITY-CONTENT-REFERENCES-1.md#敌队精灵帧与作者投影) | 作者敌人范围、stable 引用和实际对话投影 |
| `packages/content/src/author-item.ts` | product | 已验证 | [敌队与作者投影片](../cards/QUALITY-CONTENT-REFERENCES-1.md#敌队精灵帧与作者投影) | 作者和运行脚本表示、加载消费 |
| `packages/content/src/author-item-core.ts` | product | 已验证 | [敌队与作者投影片](../cards/QUALITY-CONTENT-REFERENCES-1.md#敌队精灵帧与作者投影) | 物品能力、合法 effect 组合与世界／战斗分域 |
| `packages/content/src/author-scene.ts` | product | 已验证 | [敌队与作者投影片](../cards/QUALITY-CONTENT-REFERENCES-1.md#敌队精灵帧与作者投影) | 作者实体联合和行为、方向、入场／传送方案的稳定形状 |
| `packages/content/src/scene-core.ts` | product | 已验证 | [敌队与作者投影片](../cards/QUALITY-CONTENT-REFERENCES-1.md#敌队精灵帧与作者投影) | 明雷胜利和逃跑输入、当前基底场景及过渡判定 |
| `packages/content/src/command-validation-options.ts` | product | 已验证 | [敌队与作者投影片](../cards/QUALITY-CONTENT-REFERENCES-1.md#敌队精灵帧与作者投影) | 根词法、方言、循环祖先、stage 与前台限制 |
| `packages/content/src/item-script-runtime-ref.ts` | product | 已验证 | [敌队与作者投影片](../cards/QUALITY-CONTENT-REFERENCES-1.md#敌队精灵帧与作者投影) | 不解析用户 ID，按运行态来源分派私有脚本 |
| `packages/content/src/acquisition-preview-stages.ts` | product | 已验证 | [敌队与作者投影片](../cards/QUALITY-CONTENT-REFERENCES-1.md#敌队精灵帧与作者投影) | 正式取物结构的一个或两个有序阶段，Node 与 Editor 共用 |
| `packages/content/src/validate-author.ts` | product | 已验证 | [作者与运行态专测](../cards/QUALITY-CONTENT-REFERENCES-1.md#作者与运行态校验专测) | 现行形状守卫、人物和表情跨根引用及实际保存入口 |
| `packages/content/src/author-scene-validation.test.ts` | test | 已验证 | [作者与运行态专测](../cards/QUALITY-CONTENT-REFERENCES-1.md#作者与运行态校验专测) | 正式作者场景、标签和局部行为关系 2026-11-19：承接旧混装文件的独有合同，见[载入专测迁移](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#content-工程载入专测按职责拆分)。 |
| `packages/content/src/author-item-validation.test.ts` | test | 已验证 | [作者与运行态专测](../cards/QUALITY-CONTENT-REFERENCES-1.md#作者与运行态校验专测) | 作者物品脚本所有权、空编辑和使用域 增量见[执行表第 84 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#经验与战场装备)。 增量见[执行表第 107 行](../cards/QUALITY-PAL-REIMPORT-1.md#打开与保存校验)。 |
| `packages/content/src/runtime-hostile-policy.test.ts` | test | 已验证 | [作者与运行态专测](../cards/QUALITY-CONTENT-REFERENCES-1.md#作者与运行态校验专测) | 明雷败北指令与胜利、逃跑、追逐政策 |
| `packages/content/src/validate-runtime.test.ts` | test | 已验证 | [作者与运行态专测](../cards/QUALITY-CONTENT-REFERENCES-1.md#作者与运行态校验专测) | 场景外层结构、动态实体和精确 hook 路径 |
| `packages/content/src/author-battle-dialogue-boundary.test.ts` | test | 已验证 | [作者与运行态专测](../cards/QUALITY-CONTENT-REFERENCES-1.md#作者与运行态校验专测) | 作者／运行方言通过真实演出调用入口的嵌套对白 |
| `packages/content/src/enemy-script.ts` | product | 已验证 | [后继逐文件复核](../cards/CONTENT-ENEMY-COMMAND-DOMAINS-1.md) | 实际作者校验拒绝数组及未登记命令，战后台词报真实下标 |
| `packages/content/src/battle-choreography.ts` | product | 已验证 | [后继逐文件复核](../cards/CONTENT-ENEMY-COMMAND-DOMAINS-1.md) | 实际字符串枚举，旧合法三态与原诊断文本保留 |
| `packages/content/src/enemy-script.test.ts` | test | 已验证 | [敌人脚本与政策](../cards/QUALITY-CONTENT-REFERENCES-1.md#敌人脚本与政策专测) | 实际作者守卫、图终止及 64 步边界反控 |
| `packages/content/src/enemy-ai-validation.test.ts` | test | 已验证 | [敌人脚本与政策](../cards/QUALITY-CONTENT-REFERENCES-1.md#敌人脚本与政策专测) | 敌 AI 规则、命令目标、fallback 概率及真实参数错误 |
| `packages/content/src/enemy-hook-validation.test.ts` | test | 已验证 | [敌人脚本与政策](../cards/QUALITY-CONTENT-REFERENCES-1.md#敌人脚本与政策专测) | hook 流形状、局部 effect 和跨状态边界 |
| `packages/content/src/enemy-defeated-commands.test.ts` | test | 已验证 | [敌人脚本与政策](../cards/QUALITY-CONTENT-REFERENCES-1.md#敌人脚本与政策专测) | 战后叶、双臂条件、拒绝精确定位与输入不变 |
| `packages/content/src/enemy-ai-condition-guard.test.ts` | test | 已验证 | [敌人脚本与政策](../cards/QUALITY-CONTENT-REFERENCES-1.md#敌人脚本与政策专测) | 条件叶、百分比范围、合取和嵌套根 |
| `packages/content/src/battle-choreography.test.ts` | test | 已验证 | [敌人脚本与政策](../cards/QUALITY-CONTENT-REFERENCES-1.md#敌人脚本与政策专测) | 演出动作形状、多 hook 和原 cue 保真 |
| `packages/content/src/world-variable.boundaries.test.ts` | test | 已验证 | [敌人脚本与政策](../cards/QUALITY-CONTENT-REFERENCES-1.md#敌人脚本与政策专测) | 变量名边界、初值、保留前缀、对象隔离 2026-11-19：承接混合数据专测的独有断言，按[身份映射](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#content-目录进入点的校验专测)只验本次差异。 |
| `packages/content/src/enemy-dialogue-validation.test.ts` | test | 已验证 | [敌人脚本与政策](../cards/QUALITY-CONTENT-REFERENCES-1.md#敌人脚本与政策专测) | 实际作者四个敌脚本入口识别嵌套对白 |
| `packages/content/src/actor.ts` | product | 已验证 | [角色与状态](../cards/QUALITY-CONTENT-REFERENCES-1.md#角色异常状态和对白行) | 角色定义、视觉实体和战斗数据引用 增量见[执行表第 103 行](../cards/QUALITY-PAL-REIMPORT-1.md#打开与保存校验)。 |
| `packages/content/src/actor.test.ts` | test | 已验证 | [角色与状态](../cards/QUALITY-CONTENT-REFERENCES-1.md#角色异常状态和对白行) | 角色、静物、区域与无定义时的真实视觉引用 |
| `packages/content/src/actor-condition.test.ts` | test | 已验证 | [角色与状态](../cards/QUALITY-CONTENT-REFERENCES-1.md#角色异常状态和对白行) | 播种原子性、已死条件、毒恢复与时序 |
| `packages/content/src/actor-condition-validation.test.ts` | test | 已验证 | [角色与状态](../cards/QUALITY-CONTENT-REFERENCES-1.md#角色异常状态和对白行) | 开局状态及实际命令的精确形状错误 |
| `packages/content/src/poison.ts` | product | 已验证 | [角色与状态](../cards/QUALITY-CONTENT-REFERENCES-1.md#角色异常状态和对白行) | 相克、致死、抗性与实际毒游标 |
| `packages/content/src/poison.test.ts` | test | 已验证 | [角色与状态](../cards/QUALITY-CONTENT-REFERENCES-1.md#角色异常状态和对白行) | 正式毒关系、可解排序、状态副作用与回合游标 |
| `packages/content/src/dialogue-row.ts` | product | 已验证 | [角色与状态](../cards/QUALITY-CONTENT-REFERENCES-1.md#角色异常状态和对白行) | 作者质检、运行对白、预览共享行模型 |
| `packages/content/src/dialogue-row.test.ts` | test | 已验证 | [角色与状态](../cards/QUALITY-CONTENT-REFERENCES-1.md#角色异常状态和对白行) | 字面显示、双解析器和正式作者校验 |
| `packages/content/src/runtime-script.ts` | product | 已验证 | [运行脚本与生命周期](../cards/QUALITY-CONTENT-REFERENCES-1.md#运行脚本与生命周期校验) | 运行方言、递归作用域与生命周期形状 |
| `packages/content/src/runtime-script.test.ts` | test | 已验证 | [运行脚本与生命周期](../cards/QUALITY-CONTENT-REFERENCES-1.md#运行脚本与生命周期校验) | 词表、回调、变体与合法根边界 |
| `packages/content/src/frame-animation-control.test.ts` | test | 已验证 | [运行脚本与生命周期](../cards/QUALITY-CONTENT-REFERENCES-1.md#运行脚本与生命周期校验) | 当前动画命令的 hold、fade、clear 与精确诊断 |
| `packages/content/src/run-entity-trigger.test.ts` | test | 已验证 | [运行脚本与生命周期](../cards/QUALITY-CONTENT-REFERENCES-1.md#运行脚本与生命周期校验) | 实体地址及前台调用范围 |
| `packages/content/src/entity-lifecycle.test.ts` | test | 已验证 | [回溯整改](../cards/QUALITY-POST-GAME-ACCEPTANCE-AUDIT-1.md#扩查结果与本轮整改) | 失败场景和实体的错误路径及状态分别核实，合法归一副本单列。 |
| `packages/content/src/entities-near-condition.test.ts` | test | 已验证 | [运行脚本与生命周期](../cards/QUALITY-CONTENT-REFERENCES-1.md#运行脚本与生命周期校验) | 两地址解析、阈值结构、精确诊断与回补 |
| `packages/content/src/auto-script-continuation.test.ts` | test | 已验证 | [运行脚本与生命周期](../cards/QUALITY-CONTENT-REFERENCES-1.md#运行脚本与生命周期校验) | SAVE12 续跑帧形状、精确错误路径及不可污染 |
| `packages/content/src/author-script.ts` | product | 已验证 | [本片核验](../cards/QUALITY-CONTENT-REFERENCES-1.md#作者流程投影与保存边界) | 作者命令、所属实体与对白投影边界 |
| `packages/content/src/author-script-core.ts` | product | 已验证 | [执行表第 18 行](../cards/QUALITY-PAL-REIMPORT-1.md#打开与保存校验) | 指令显式核动作资源、开关、开始时间和等待，等待无限循环无终点。 |
| `packages/content/src/rewards.ts` | product | 已验证 | [执行表第 17 行](../cards/QUALITY-PAL-REIMPORT-1.md#成长边界) | 主经验满级只算余数，先为存活成员按每池核次数，再顺序结算并逐次掷点。 |
| `packages/content/src/author-flow-validation.test.ts` | test | 已验证 | [本片核验](../cards/QUALITY-CONTENT-REFERENCES-1.md#作者流程投影与保存边界) | 入场策略、步骤身份、非法正文和有效作用域 |
| `packages/content/src/author-script-projection.test.ts` | test | 已验证 | [本片核验](../cards/QUALITY-CONTENT-REFERENCES-1.md#作者流程投影与保存边界) | 作者对白投影、嵌套位置与原输入保全 |
| `packages/content/src/author-command-validation.test.ts` | test | 已验证 | [本片核验](../cards/QUALITY-CONTENT-REFERENCES-1.md#作者流程投影与保存边界) | 作者和运行方言、命令叶、实体和场景选择 增量见[执行表第 106 行](../cards/QUALITY-PAL-REIMPORT-1.md#打开与保存校验)。 |
| `packages/content/src/world-script-state.test.ts` | test | 已验证 | [本片核验](../cards/QUALITY-CONTENT-REFERENCES-1.md#作者流程投影与保存边界) | 保存世界脚本叶、游标归属、地图覆写和快照 |
| `packages/content/src/author-unified-control.test.ts` | test | 已验证 | [本片核验](../cards/QUALITY-CONTENT-REFERENCES-1.md#作者流程投影与保存边界) | 步骤与词法循环作用域、准备段和旧游标字段拒绝 |
| `packages/content/src/__tests__/validation-assertions.ts` | test | 已验证 | [本片核验](../cards/QUALITY-CONTENT-REFERENCES-1.md#作者流程投影与保存边界) | 真实校验函数的精确错误和独立输入快照 |
| `packages/content/src/project-map-validation.test.ts` | test | 已验证 | [本片核验](../cards/QUALITY-CONTENT-REFERENCES-1.md#地图与角色校验) | 格点形状、来源索引、密集与 nullable 碰撞及原始输入 |
| `packages/content/src/project-map-authoring.test.ts` | test | 已验证 | [本片核验](../cards/QUALITY-CONTENT-REFERENCES-1.md#地图与角色校验) | 稳定放置排序、视觉和碰撞所有权及深复制 |
| `packages/content/src/character.test.ts` | test | 已验证 | [本片核验](../cards/QUALITY-CONTENT-REFERENCES-1.md#地图与角色校验) | 角色实例化、入口默认及队伍移动的真实对象／事务边界 |
| `packages/content/src/actor-validation.test.ts` | test | 已验证 | [本片核验](../cards/QUALITY-CONTENT-REFERENCES-1.md#地图与角色校验) | 作者角色正反例的当前字段、表情和伤亡对白 增量见[执行表第 102 行](../cards/QUALITY-PAL-REIMPORT-1.md#打开与保存校验)。 |
| `packages/content/src/world-reference-collection.test.ts` | test | 已验证 | [本片核验](../cards/QUALITY-CONTENT-REFERENCES-1.md#地图与角色校验) | 真实开局与 reserve 后的角色、仙术及毒关系 |
| `packages/content/src/character.ts` | product | 已验证 | [后继逐文件复核](../cards/CONTENT-ACTOR-WORLD-INITIAL-SKILLS-1.md) | 真实合法角色首次开局与入队按自有键播种，不丢已有进度 |
| `packages/content/src/frame-sequence.ts` | product | 已验证 | [本片核验](../cards/QUALITY-CONTENT-REFERENCES-1.md#取物与帧资源合同) | TPFS 宽高、时长、借用边界与同序元数据检查 |
| `packages/content/src/frame-sequence-provider.test.ts` | test | 已验证 | [本片核验](../cards/QUALITY-CONTENT-REFERENCES-1.md#取物与帧资源合同) | 真实 zlib、工作读取顺序、失败传播和像素所有权 |
| `packages/content/src/frame-sequence-index.test.ts` | test | 已验证 | [本片核验](../cards/QUALITY-CONTENT-REFERENCES-1.md#取物与帧资源合同) | 逐字段空间、结构、独立 UTF-8 和非法索引无 IO |
| `packages/content/src/frame-sequence-encoding.test.ts` | test | 已验证 | [本片核验](../cards/QUALITY-CONTENT-REFERENCES-1.md#取物与帧资源合同) | 编码器输入拒绝、真实压缩端口与时长/像素 |
| `packages/content/src/__tests__/frame-sequence-test-codecs.mjs` | test | 已验证 | [本片核验](../cards/QUALITY-CONTENT-REFERENCES-1.md#取物与帧资源合同) | 测试宿主原生 zlib 与 UTF-8 编码 oracle |
| `packages/content/src/__tests__/frame-sequence-test-codecs.d.mts` | test | 已验证 | [本片核验](../cards/QUALITY-CONTENT-REFERENCES-1.md#取物与帧资源合同) | 原生测试边界的 Uint8Array 类型声明 |
| `packages/content/src/item-acquisition.ts` | product | 已验证 | [后继逐文件复核](../cards/CONTENT-ACQUISITION-CHEST-FACING-1.md) | 完整作者场景拒绝方向数组，合法标量继续进入展开 |
| `packages/content/src/item-acquisition-expansion.test.ts` | test | 已验证 | [本片核验](../cards/QUALITY-CONTENT-REFERENCES-1.md#取物与帧资源合同) | 流程执行展开、展示顺序、所属实体和独立拷贝 |
| `packages/content/src/item-acquisition-validation.test.ts` | test | 已验证 | [本片核验](../cards/QUALITY-CONTENT-REFERENCES-1.md#取物与帧资源合同) | 作者参数、奖励、步骤和归属的独立合法对照 |
| `packages/content/src/acquisition-reference-validation.test.ts` | test | 已验证 | [本片核验](../cards/QUALITY-CONTENT-REFERENCES-1.md#取物与帧资源合同) | 可编辑参数及角色、声音、物品和文案引用 |
| `packages/content/src/__tests__/item-acquisition-fixtures.ts` | test | 已验证 | [本片核验](../cards/QUALITY-CONTENT-REFERENCES-1.md#取物与帧资源合同) | 取物流程与作者场景的最小合法 fixture |
| `packages/content/src/author-scene-flow-validation.test.ts` | test | 已验证 | [本片核验](../cards/QUALITY-CONTENT-REFERENCES-1.md#作者入口与运行资料) | 作者实体页及初始入场方案、精确归属和入口限制 增量见[执行表第 108 行](../cards/QUALITY-PAL-REIMPORT-1.md#打开与保存校验)。 |
| `packages/content/src/author-condition-validation.test.ts` | test | 已验证 | [本片核验](../cards/QUALITY-CONTENT-REFERENCES-1.md#作者入口与运行资料) | 当前作者条件的值域、嵌套路径和合法输入 |
| `packages/content/src/author-shared-script-validation.test.ts` | test | 已验证 | [本片核验](../cards/QUALITY-CONTENT-REFERENCES-1.md#作者入口与运行资料) | 当前作者共享脚本元数据及调用指令 |
| `packages/content/src/world-start-validation.test.ts` | test | 已验证 | [本片核验](../cards/QUALITY-CONTENT-REFERENCES-1.md#作者入口与运行资料) | 开局记录字段、数值、空队伍的形状与运行期分工 2026-11-19：承接旧混装文件的独有合同，见[载入专测迁移](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#content-工程载入专测按职责拆分)。 |
| `packages/content/src/poison-validation.test.ts` | test | 已验证 | [本片核验](../cards/QUALITY-CONTENT-REFERENCES-1.md#作者入口与运行资料) | 毒定义关系、tick 叶和去重错误 |
| `packages/content/src/skill-validation.test.ts` | test | 已验证 | [原逐文件核验](../cards/QUALITY-CONTENT-REFERENCES-1.md#作者入口与运行资料) · [动画帧参数裁决](../cards/REFORGE-BATTLE-ANIMATION-TIMING-1.md) | 仙术作者文档和效果字段。新增基础动画、敌我覆写的实际帧时长与帧计数反例。 增量见[执行表第 351 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#物品与技能校验分工)。 增量见[执行表第 119 行](../cards/QUALITY-PAL-REIMPORT-1.md#打开与保存校验)。 补核见[瓦片输入与跨包校验](../cards/QUALITY-PAL-REIMPORT-1.md#瓦片输入与跨包校验)。 |
| `packages/content/src/item-use-context.test.ts` | test | 已验证 | [本片核验](../cards/QUALITY-CONTENT-REFERENCES-1.md#作者入口与运行资料) | 物品状态可进入的实际世界/战斗上下文 |
| `packages/editor/src/core/sprite-frame-capacity.test.ts` | test | 已验证 | [帧容量专测复核](../cards/CONTENT-SPRITE-FRAME-BOUNDARY-1.md) | 真实解码帧数、实际命令容量诊断和历史布局撤销 |
| `packages/reforge/src/frame-animation-presentation.ts` | product | 已验证 | [逐文件核验](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-过场帧呈现所有权) | 同一 token 结束后不再写帧，持有帧保留到当前所有者释放 |
| `packages/reforge/src/frame-animation-presentation.test.ts` | test | 已验证 | [逐文件核验](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-过场帧呈现所有权) | 同时检查晚到成功／失败与新旧所有者，实际宿主为相邻证据 |
| `packages/reforge/src/scene-resources.ts` | product | 已验证 | [逐文件核验](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-场景资源缓存) | 三个缓存作用域分开、只写成功数据，地图命中刷新淘汰次序 |
| `packages/reforge/src/scene-resources.test.ts` | test | 已验证 | [逐文件核验](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-场景资源缓存) | 真实 17 项序列、被驱逐 key 重读、失败后返回有效领域数据 |
| `packages/reforge/src/scene-map.ts` | product | 已验证 | [逐文件核验](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-地图与瓦片装配) | 地图索引、引用登记、路径、解码只走现行链 |
| `packages/reforge/src/scene-map.test.ts` | test | 已验证 | [逐文件核验](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-地图与瓦片装配) | 两源同帧位不同的已解码像素及阶段特定拒绝 |
| `packages/reforge/src/scene-preparer.ts` | product | 已验证 | [逐文件核验](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-场景提交前准备) | 本地世界与换装快照、真实资源等待与宿主边界 |
| `packages/reforge/src/scene-preparer.test.ts` | test | 已验证 | [逐文件核验](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-场景提交前准备) | 同一次换装后变化反控，等待与落点结果有具体见证 |
| `packages/reforge/src/__tests__/scene-preparation-fixture.ts` | test | 已验证 | [逐文件核验](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-场景提交前准备) | 读取受检当前工程、不同已登记 sprite asset 与场景端口 |
| `packages/reforge/src/frame-animation-player.test.ts` | test | 已验证 | [逐文件核验](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-帧读取与播放专测) | 实际帧、时间、三处取消以及预览键释放 |
| `packages/reforge/src/frame-sequence-reader.test.ts` | test | 已验证 | [逐文件核验](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-帧读取与播放专测) | 当前真实容器、并发查找、拒绝重试、LRU及完成后刷新 |
| `packages/reforge/src/__tests__/frame-sequence-fixture.ts` | test | 已验证 | [逐文件核验](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-帧读取与播放专测) | 当前资产目录与原生 deflate 的双专测合同 |
| `packages/reforge/src/frame-animation-player.ts` | product | 已验证 | [后继验收](../cards/REFORGE-FRAME-SEQUENCE-INVALIDATION-1.md) | 旧读取与 inflate 均按本版完成，不能污染新版。真实 Worker 编码和 Canvas 像素复验。 |
| `packages/reforge/src/async-intent.ts` | product | 已验证 | [逐文件核验](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-异步提交令牌) | 每实例身份，区分捕获、开始、失效与实际取消 |
| `packages/reforge/src/async-intent.test.ts` | test | 已验证 | [逐文件核验](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-异步提交令牌) | 捕获反控、旧异步禁写、真实相邻战斗启动合同 |
| `packages/reforge/src/cutscene-controller.ts` | product | 已验证 | [逐文件核验](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-活动场景与过场分派) | 演出顺序、取消和原错误传播 |
| `packages/reforge/src/cutscene-controller.test.ts` | test | 已验证 | [逐文件核验](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-活动场景与过场分派) | 合法演出参数、按职责专测与显式 false 反控 |
| `packages/reforge/src/presentation-intent.ts` | product | 已验证 | [逐文件核验](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-活动场景与过场分派) | 类型职责、Content 单向依赖以及分派 oracle |
| `packages/reforge/src/video-player.ts` | product | 已验证 | [后继验收](../cards/REFORGE-VIDEO-PLAY-RETRY-1.md) | 受控两次拒绝后真实点击仍可开始播放，结束清理提示、键监听与延时。 |
| `packages/reforge/src/video-player.test.ts` | test | 已验证 | [逐文件核验](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-视频播放专测) | DOM 监听和按键消费、真实计时界限、异常释放 本窗口增量复核与迁移身份见[八维与复验证据](../cards/QUALITY-REFORGE-PRESENTATION-1.md#本窗口八维验收)。 |
| `packages/reforge/src/screen-hold-transaction.ts` | product | 已验证 | [逐文件核验](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-黑屏切场和渐变交接) | 按持有者收口，按脚本 token 恢复，渲染错误沿同步收尾传播 |
| `packages/reforge/src/screen-hold-transaction.test.ts` | test | 已验证 | [逐文件核验](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-黑屏切场和渐变交接) | 同 token 不同 owner 的反控；空 token、正确恢复及渲染完成 |
| `packages/reforge/src/scene-switch-transaction.ts` | product | 已验证 | [逐文件核验](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-黑屏切场和渐变交接) | 冻结场景预检依赖、后置校验、仅当前视觉归属清理 |
| `packages/reforge/src/scene-switch-transaction.test.ts` | test | 已验证 | [逐文件核验](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-黑屏切场和渐变交接) | 真实 fade/dither 归属，预检失败和两个接管时点 |
| `packages/reforge/src/scene-switch-dependencies.test.ts` | test | 已验证 | [逐文件核验](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-黑屏切场和渐变交接) | 与运行者一致的依赖变更、显式预览过滤与无关状态对照 |
| `packages/reforge/src/scene-preflight.chain.test.ts` | test | 已验证 | [回溯整改](../cards/QUALITY-POST-GAME-ACCEPTANCE-AUDIT-1.md#扩查结果与本轮整改) | 真实无脚本预检通过，完整 WorldState 快照反控捕捉额外写入。 |
| `packages/reforge/src/scene-transition.test.ts` | test | 已验证 | [逐文件核验](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-黑屏切场和渐变交接) | 正常入口的三种位置、方向优先级与解码不合法组合 |
| `packages/reforge/src/fade-driver.ts` | product | 已验证 | [逐文件核验](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-黑屏切场和渐变交接) | tick、接管、取消及已完成幕布的持有者 |
| `packages/reforge/src/fade-driver.test.ts` | test | 已验证 | [逐文件核验](../cards/QUALITY-CONTENT-ASSET-CONTRACTS-1.md#reforge-黑屏切场和渐变交接) | 确定性时间轴、旧与新 signal、完成后复位 |
| `packages/reforge/src/scene-transition.ts` | product | 已验证 | [后继验收](../cards/REFORGE-SCENE-NAMED-ENTRY-OWNERSHIP-1.md) | 实际登记存在才取命名落点，缺失走原错误；保留同名正控坐标和方向。 |
| `packages/reforge/src/__tests__/battle-workflows/animation-observer.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | 实际 AnimPlayer 回调记录完整帧动作，避免重复自己消耗 AnimFrame；用例标题按角色或业务动作。 |
| `packages/reforge/src/__tests__/battle-workflows/core-driver.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | headless 的正式步进；真实等待选择、最后允许一步与未完结错误分别受测；用例标题按角色或业务动作。 |
| `packages/reforge/src/__tests__/battle-workflows/pal-skill-driver.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | 读取 PAL 已声明技能；按所属侧走真实一轮，而非模拟配置或直接填伤害；用例标题按角色或业务动作。 |
| `packages/reforge/src/__tests__/battle-workflows/render-io.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | 真实 2D context、位图和像素辨识，不提供业务结论；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-anim.appearance-transitions.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | battle-anim.appearance-transitions；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-anim.cast-staging.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | battle-anim.cast-staging；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-anim.fire-loop.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | battle-anim.fire-loop；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-anim.item-actions.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | battle-anim.item-actions；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-anim.physical-attacks.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | battle-anim.physical-attacks；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-anim.retreat-and-steal.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | battle-anim.retreat-and-steal；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-animation-player.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | 精确帧边界与仅一次资源清理或派发；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-animation-player.ts` | product | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | 以实际效果/所有权命名函数及文件。 |
| `packages/reforge/src/battle/battle-core.enemy-actions.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | battle-core.enemy-actions；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-core.item-actions.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | battle-core.item-actions；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-core.poison.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | battle-core.poison；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-core.skill-effects.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | battle-core.skill-effects；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-core.spell-actions.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | battle-core.spell-actions；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-core.throw-actions.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | battle-core.throw-actions；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-fire-readiness.ts` | product | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | 以实际效果/所有权命名函数及文件。 |
| `packages/reforge/src/battle/battle-poison.rng-order.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | battle-poison.rng-order；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-session.action-audio.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | battle-session.action-audio；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-session.appearances.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | 当前真的梦蛇／死亡／复活与新场不继承；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-session.attack-presentation.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | battle-session.attack-presentation；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-session.enemy-hooks.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | battle-session.enemy-hooks；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-session.enemy-mate-presentation.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | 真实乱敌空槽后的敲击与 223 完整数字、无普通音；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-session.item-presentation.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | battle-session.item-presentation；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-session.poison-presentation.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | battle-session.poison-presentation；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-session.sound-readiness.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | battle-session.sound-readiness；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-session.spell-feedback.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | 鬼降特效落下才抖动，毒死终局先收旁白；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-session.spell-presentation.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | battle-session.spell-presentation；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-skill-caster-variants.pal.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | PAL 303/304/305 双方现行内容的实际状态与终态；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-skill-uses.ts` | product | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | 以实际效果/所有权命名函数及文件。 |
| `packages/reforge/src/battle/battle-wine-god.pal.test.ts` | test | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | PAL 370 真气、库存、逐战累积计数；用例标题按角色或业务动作。 |
| `packages/reforge/src/battle/battle-world-mutations.ts` | product | 已验证 | [留审关闭](../cards/QUALITY-REFORGE-BATTLE-1.md#剩余留审收口) | 以实际效果/所有权命名函数及文件。 |
| `packages/reforge/src/scene-entity-values.ts` | product | 已验证 | [脚本宿主与执行关口](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本宿主与执行关口) | 自有查表、两级作用域写入及快照复制的所有权。 |
| `packages/reforge/src/main.entity-host-flows.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#逐文件裁定) | 真实脚本、实体持久状态及换场姿态回归。原用例去向见窗口。 增量见[执行表第 123 行](../cards/QUALITY-PAL-REIMPORT-1.md#剧情交互和进度恢复)。 |
| `packages/reforge/src/runtime-project-view.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#逐文件裁定) | 页面、物品和临时世界投影；真实承接和只读边界。 增量见[执行表第 92 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#脚本游标与呈现副本)。 |
| `packages/reforge/src/runtime-project-view.scene.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#逐文件裁定) | 业务职责、合法输入、原用例去向和完整定向结果见窗口索引。 |
| `packages/reforge/src/runtime-project-view.items.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#逐文件裁定) | 业务职责、合法输入、原用例去向和完整定向结果见窗口索引。 |
| `packages/reforge/src/runtime-project-view.scratch.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#逐文件裁定) | 业务职责、合法输入、原用例去向和完整定向结果见窗口索引。 增量见[执行表第 93 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#脚本游标与呈现副本)。 |
| `packages/reforge/src/script-compiler-core.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#逐文件裁定) | 业务职责、合法输入、原用例去向和完整定向结果见窗口索引。 |
| `packages/reforge/src/script-compiler-core.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#逐文件裁定) | 业务职责、合法输入、原用例去向和完整定向结果见窗口索引。 |
| `packages/reforge/src/runtime-script-compiler.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#逐文件裁定) | 业务职责、合法输入、原用例去向和完整定向结果见窗口索引。 |
| `packages/reforge/src/script-work-queue.ts` | product | 保留 | [逐文件裁定](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#逐文件裁定) | 重复开始和在途等待，实际帧交接、冷 IO 及取消。 |
| `packages/reforge/src/script-work-queue.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#逐文件裁定) | 业务职责、合法输入、原用例去向和完整定向结果见窗口索引。 |
| `packages/reforge/src/script-activity-lineage.ts` | product | 保留 | [逐文件裁定](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#逐文件裁定) | 真实 lease、保存屏障与活动登记，分开清理。 |
| `packages/reforge/src/script-activity-lineage.test.ts` | test | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#逐文件裁定) | 业务职责、合法输入、原用例去向和完整定向结果见窗口索引。 |
| `packages/reforge/src/script-execution-budget.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#逐文件裁定) | 按自动任务和场景会话重用预算，真实进展后重置。 |
| `packages/reforge/src/runtime-script-compiler.ts` | product | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#逐文件裁定) | 正式编译根与共享解析用于真实运行，用户批准退役旧测试出口。 |
| `packages/reforge/src/runtime-script-project.test.ts` | test | 已验证 | [脚本宿主与执行关口](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本宿主与执行关口) | 保留真实加载、实体生命周期及取消，追加登记定义、地址和条件的正式回归。 |
| `packages/reforge/src/__tests__/script-host-adapter-input.ts` | fixture | 已验证 | [逐文件裁定](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#逐文件裁定) | 派发专测通过实际命令根校验，保持与基础宿主的类型边界。 |
| `packages/reforge/src/script-host-adapter.ts` | product | 已验证 | [脚本宿主与执行关口](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本宿主与执行关口) | 编译后的叶子按宿主能力派发，场景投影与持久写入分开。 |
| `packages/reforge/src/__tests__/script-host-adapter-fixture.ts` | fixture | 已验证 | [脚本宿主与执行关口](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本宿主与执行关口) | 完整类型化宿主替身，真实命令根与可控异步副作用。 增量见[执行表第 266 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#预览播放与宿主)。 |
| `packages/reforge/src/script-host-adapter.commands.test.ts` | test | 已验证 | [脚本宿主与执行关口](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本宿主与执行关口) | 商店、物品、队伍及会话端口，检查等待期间的后续效果。 |
| `packages/reforge/src/script-host-adapter.entities.test.ts` | test | 已验证 | [脚本宿主与执行关口](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本宿主与执行关口) | 真实共享脚本的调用身份、不同场景同名目标、姿态和动态权限。 |
| `packages/reforge/src/script-host-adapter.entity-action.test.ts` | test | 已验证 | [脚本宿主与执行关口](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本宿主与执行关口) | 实际动作时钟、最终画帧之前无奖励、取消与后台错误。 |
| `packages/reforge/src/script-host-adapter.presentation.test.ts` | test | 已验证 | [脚本宿主与执行关口](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本宿主与执行关口) | 落点、地图提交、镜头帧选项和视频失败传播。 |
| `packages/reforge/src/script-execution-gate.ts` | product | 已验证 | [脚本宿主与执行关口](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本宿主与执行关口) | 终止游标与保存写许可的时序，提交前重验宿主状态。 |
| `packages/reforge/src/script-wake-gate.ts` | product | 已验证 | [脚本宿主与执行关口](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本宿主与执行关口) | 宿主通知触发资格复核，成功、取消与失败释放登记。 |
| `packages/reforge/src/automatic-target-command.ts` | product | 已验证 | [脚本宿主与执行关口](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本宿主与执行关口) | 保存许可之后重验目标权，等待动作结束后再准入尾部。 |
| `packages/reforge/src/automatic-target-command.test.ts` | test | 已验证 | [脚本宿主与执行关口](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本宿主与执行关口) | 真实许可等待、目标换权反控、取消与存档后的奖励。 |
| `packages/reforge/src/script-confirm-modal.ts` | product | 已验证 | [脚本宿主与执行关口](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本宿主与执行关口) | 两帧门、抓帧失败的原错误、监听与排队请求的所有权。 |
| `packages/reforge/src/script-confirm-modal.test.ts` | test | 已验证 | [脚本宿主与执行关口](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本宿主与执行关口) | 正常绘制、默认答案、按键收束与活动视图。 |
| `packages/reforge/src/script-confirm-modal.cancellation.test.ts` | test | 已验证 | [脚本宿主与执行关口](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本宿主与执行关口) | 原生取消信号、同一监听释放、抓帧失败及后继提示可用。 |
| `packages/reforge/src/script-world.ts` | product | 已验证 | [脚本绑定与保存屏障](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本绑定与保存屏障) | 租约、epoch 和保存屏障在同一状态所有者；现行观测入口与包出口经过复验。 |
| `packages/reforge/src/script-flow-bindings.ts` | product | 已验证 | [脚本绑定与保存屏障](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本绑定与保存屏障) | 具名实体页和钩子绑定、游标校验和持久提交分属一个模块。 |
| `packages/reforge/src/script-conditions.ts` | product | 已验证 | [脚本绑定与保存屏障](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本绑定与保存屏障) | 纯条件计算复用真实世界查询，保持复合地址、缺项与概率边界。 |
| `packages/reforge/src/script-flow-bindings.test.ts` | test | 已验证 | [脚本绑定与保存屏障](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本绑定与保存屏障) | 按合法定义观察选择、游标变化与失效租约，17 个业务用例。 |
| `packages/reforge/src/script-world.save-barrier.test.ts` | test | 已验证 | [脚本绑定与保存屏障](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本绑定与保存屏障) | 区分在途、保存就绪与释放，覆盖取消和过时句柄，9 个业务用例。 |
| `packages/reforge/src/script-conditions.test.ts` | test | 已验证 | [脚本绑定与保存屏障](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本绑定与保存屏障) | 复合目标、等值阈点及可区分的库存、实体与队伍查询，6 个业务用例。 |
| `packages/reforge/src/script-continuation.ts` | product | 保留 | [脚本续跑与挂起操作](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本续跑与挂起操作) | 正式 SAVE12 输入在冻结编译树上解析，复制控制与实体上下文，尊重取消。 |
| `packages/reforge/src/script-continuation.test.ts` | test | 已验证 | [脚本续跑与挂起操作](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本续跑与挂起操作) | 24 个旧合同的合法编译帧、拒绝、读侧隔离和真实在途取消。 |
| `packages/reforge/src/latest-snapshot-transaction.ts` | product | 保留 | [脚本续跑与挂起操作](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本续跑与挂起操作) | 队伍真实写入在保存许可下重新取样，准备完成及提交前核验所有者。 |
| `packages/reforge/src/latest-snapshot-transaction.test.ts` | test | 已验证 | [脚本续跑与挂起操作](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本续跑与挂起操作) | 在途预载、资源重选、许可后快照与两个独立取消路径。 |
| `packages/reforge/src/deferred-trigger.test.ts` | test | 已验证 | [脚本续跑与挂起操作](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本续跑与挂起操作) | 挂起落点交付及其清除，按场景会话和绑定版本验证，旧合同逐项映射。 |
| `packages/reforge/src/__tests__/runtime-frame-fixture.ts` | fixture | 已验证 | [宿主夹具和存档操作](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本宿主夹具和存档操作) | 帧时钟端口按真实消费者保留，唯一输入夹具归专测。 |
| `packages/reforge/src/__tests__/checkpoint-export-fixture.ts` | fixture | 已验证 | [宿主夹具和存档操作](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本宿主夹具和存档操作) | 实际 DEV、保存、预检和恢复绑定使用当前生产代码，原有运行态编解码保留。 增量见[执行表第 69 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#调试预设与世界归属)。 |
| `packages/reforge/src/checkpoint-export.chain.test.ts` | test | 已验证 | [宿主夹具和存档操作](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本宿主夹具和存档操作) | 真实屏障已进入、合法游标、摘要、槽位调度、缩略图、失败及后继回收。 增量见[执行表第 70 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#调试预设与世界归属)。 |
| `packages/reforge/src/save-lineage.chain.test.ts` | test | 已验证 | [宿主夹具和存档操作](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本宿主夹具和存档操作) | 主壳传递 exact signal，两个后继活动保持保存挂起，结束后清租约。 |
| `packages/reforge/src/__tests__/save-lineage-fixture.ts` | fixture | 已验证 | [宿主夹具和存档操作](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本宿主夹具和存档操作) | 真实世界构造及当前场景校验，通过同一作用域的完整宿主入口。 |
| `packages/reforge/src/save/scope.ts` | product | 保留 | [宿主夹具和存档操作](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本宿主夹具和存档操作) | 实际 boot、项目和工作区存储范围统一，精确身份与带标签数据库名。 |
| `packages/reforge/src/save/scope.test.ts` | test | 保留 | [宿主夹具和存档操作](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本宿主夹具和存档操作) | 覆盖根形状、非法字段、合法身份冻结与分隔符碰撞。 |
| `packages/reforge/src/save/ops.ts` | product | 保留 | [宿主夹具和存档操作](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本宿主夹具和存档操作) | 当前存档聚合、读档曲目选择及缩略图端口单独归属。 |
| `packages/reforge/src/save/ops.test.ts` | test | 已验证 | [宿主夹具和存档操作](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本宿主夹具和存档操作) | 独立角色摘要、当前 payload、显式静音及合法画布失败。 |
| `packages/reforge/src/scene-runtime-state.ts` | product | 保留 | [宿主夹具和存档操作](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本宿主夹具和存档操作) | SAVE12 引擎现场只保留持久数据，坐标唯一归 WorldScriptState。 |
| `packages/reforge/src/__tests__/main-binding-fixture.ts` | fixture | 已验证 | [宿主夹具和存档操作](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本宿主夹具和存档操作) | 现行主壳具名 AST 编译，缺失或不唯一直接失败，环境独占。 |
| `packages/reforge/src/__tests__/script-world-fixture.ts` | fixture | 已验证 | [宿主夹具和存档操作](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本宿主夹具和存档操作) | 现行场景、队伍与脚本宿主输入，通过正式 guard。 |
| `packages/reforge/src/__tests__/main-binding-fixture.test.ts` | test | 已验证 | [宿主夹具和存档操作](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本宿主夹具和存档操作) | 闭包隔离、源码变化和不合法绑定三项原约束。 |
| `packages/reforge/src/main.map-override-commit.test.ts` | test | 已验证 | [宿主夹具和存档操作](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本宿主夹具和存档操作) | 真实地图资源／状态提交，晚错误、取消、替代与同步提交合同。 |
| `packages/reforge/src/runtime-script-project.binding-commit.test.ts` | test | 已验证 | [宿主夹具和存档操作](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#脚本宿主夹具和存档操作) | 四类绑定合法输入，真正等待后的拒绝与精确写入正控。 |
| `packages/reforge/src/boot.ts` | product | 保留 | [页面入口和浏览器宿主](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#页面入口和浏览器宿主) | 独立页面加载和主壳装配，默认／显式入口与失败画屏。 |
| `packages/reforge/src/vite-env.d.ts` | product | 保留 | [页面入口和浏览器宿主](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#页面入口和浏览器宿主) | Vite import.meta.env 和资源模块类型入口，无运行时分支。 |
| `packages/reforge/src/main.boot-flows.test.ts` | test | 已验证 | [页面入口和浏览器宿主](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#页面入口和浏览器宿主) | 真实世界、标题选入口、预检错误、重试和内存保存。 增量见[执行表第 58 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#页面启动与回滚)。 |
| `packages/reforge/src/main.observation.test.ts` | test | 已验证 | [页面入口和浏览器宿主](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#页面入口和浏览器宿主) | 只读观测、合法检查点加载、运动目标身份与宿主清理。 增量见[执行表第 65 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#页面启动与回滚)。 |
| `packages/reforge/src/main.scene-flows.test.ts` | test | 已验证 | [页面入口和浏览器宿主](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#页面入口和浏览器宿主) | 正式换场、资源失败后保留原世界，以及过晚的旧请求。 |
| `packages/reforge/src/__tests__/runtime-shell/dom-host.test.ts` | test | 已验证 | [页面入口和浏览器宿主](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#页面入口和浏览器宿主) | 真事务后继与位图释放，以及失败帧的按键配对。 |
| `packages/reforge/src/__tests__/runtime-shell/dom-host.ts` | fixture | 已验证 | [页面入口和浏览器宿主](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#页面入口和浏览器宿主) | 实际浏览器外部资源、只读观测、RAF 和存储测试端口按作用域释放。 增量见[执行表第 61 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#页面启动与回滚)。 |
| `packages/reforge/src/__tests__/runtime-shell/driver.ts` | fixture | 已验证 | [页面入口和浏览器宿主](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#页面入口和浏览器宿主) | 真实输入帧观测与事件配对，不遗留按住键。 |
| `packages/reforge/src/__tests__/runtime-shell/project.ts` | fixture | 已验证 | [页面入口和浏览器宿主](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#页面入口和浏览器宿主) | 真实加载和字节校验的合法项目，资源准备与读取可独立控制。 |
| `packages/reforge/src/__tests__/runtime-shell/scenarios.ts` | fixture | 保留 | [页面入口和浏览器宿主](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#页面入口和浏览器宿主) | 从合法工程加载可启动场景，保存真实交付数据的独立副本。 |
| `packages/reforge/src/boot.test.ts` | test | 已验证 | [页面入口和浏览器宿主](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#页面入口和浏览器宿主) | 页面入口六个原生身份迁移，选择、正常启动及失败回执。 |
| `packages/reforge/src/main.boot-audio.test.ts` | test | 已验证 | [页面入口和浏览器宿主](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#页面入口和浏览器宿主) | 真实偏好接线和两个播放适配器的实际手势恢复。 增量见[执行表第 57 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#页面启动与回滚)。 |
| `packages/reforge/src/main.sprite-gallery.test.ts` | test | 已验证 | [页面入口和浏览器宿主](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#页面入口和浏览器宿主) | 坏资源在真实图册上的标签与绘制边界。 增量见[执行表第 60 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#页面启动与回滚)。 |
| `packages/reforge/src/save/types.ts` | product | 保留 | [存档与移动](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#存档与移动运行时) | 浏览专测使用独立槽号与页长 oracle，结构与运行浏览链另验。 |
| `packages/reforge/src/save/browser-state.ts` | product | 保留 | [存档与移动](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#存档与移动运行时) | 独立阶位、位置与写意图，前次会话刷新回归检查真实连线。 |
| `packages/reforge/src/save/browser-state.test.ts` | test | 已验证 | [存档与移动](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#存档与移动运行时) | 独立 30 槽、第二格和末格 oracle。覆盖确认通过真实上一步进入，确认结束还清旗标。 |
| `packages/reforge/src/save/current-codec.contracts.test.ts` | test | 已验证 | [存档与移动](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#存档与移动运行时) | 8 项依实际 preflight 后归一，拒绝断言命中独立路径；两类缺省各自查 input 自有键。 |
| `packages/reforge/src/save/current-save.current-characterization.test.ts` | test | 保留 | [存档与移动](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#存档与移动运行时) | 同输入值、身份隔离和现行版本分轴判别；未将历史 E2E 信用授予本轮。 |
| `packages/reforge/src/save/current-structure.test.ts` | test | 已验证 | [存档与移动](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#存档与移动运行时) | 动作速度与步态数组直接校验。恢复完整追逐认领数组，断言精确失败字段，稀疏库存和重复目标各有反控。 |
| `packages/reforge/src/save/store.test.ts` | test | 已验证 | [存档与移动](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#存档与移动运行时) | 比较完整载荷、缩略图内容和元数据；修改读取副本后再次读取固定坐标。 |
| `packages/reforge/src/save/store.isolation.test.ts` | test | 已验证 | [存档与移动](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#存档与移动运行时) | 真实 DataCloneError 从第三条记录抛出，三条旧记录留存；移除无效 Blob 型桥。Scope 非法对象走 Reflect 构造。 |
| `packages/reforge/src/runtime-save-lineage.test.ts` | test | 已验证 | [存档与移动](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#存档与移动运行时) | 直接查保存返回对象的 flags；先观察已进关口再取消，10 秒时间可控。 |
| `packages/reforge/src/runtime-scene-continuation.test.ts` | test | 已验证 | [存档与移动](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#存档与移动运行时) | 破坏速度、目标、页等只命中特定错误。正例无执行副作用。循环动作、停止收据及背景动作保持独立判别。 |
| `packages/reforge/src/entity-walk.ts` | product | 保留 | [存档与移动](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#存档与移动运行时) | 停步／目标面向／交互触发面向三类判别，半速反控命中特定字面判据。 |
| `packages/reforge/src/entity-walk.test.ts` | test | 已验证 | [存档与移动](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#存档与移动运行时) | 四种速度实际步长而非仅上界。移除不推进宿主任一拍的暂停弱例；受控中途续跑另有真正暂停证据。 |
| `packages/reforge/src/motion-runtime-coordinator.ts` | product | 保留 | [存档与移动](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#存档与移动运行时) | ABA 反例和撤销后的 owner 过滤是真实 coordinator；两源 teardown 在后继专测有原生命令。 |
| `packages/reforge/src/motion-runtime-coordinator.test.ts` | test | 保留 | [存档与移动](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#存档与移动运行时) | 正反分别核暂停 move、一次性 drop、旧 owner、release 和有序重开。Mock 仅观察取消端口，另验实际 map。 |
| `packages/reforge/src/motion-runtime-wiring.test.ts` | test | 已验证 | [存档与移动](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#存档与移动运行时) | 23 项到 18 项，三处标签未进入生产。补 owner 的单红，旧场景使用真实 gate，触达先有 authority 再唤醒。 |
| `packages/reforge/src/world-motion-runtime.ts` | product | 保留 | [存档与移动](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#存档与移动运行时) | 入口真实源有四组专测和真实 shell 相邻执行，一组旧 E2E 固定来源。 |
| `packages/reforge/src/world-motion-runtime.test.ts` | test | 已验证 | [存档与移动](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#存档与移动运行时) | 归来和强停分别观察 listener / result；发布 oracle 行未变，其整文件指纹回绑。 |
| `packages/reforge/src/main.party-pose.test.ts` | test | 保留 | [存档与移动](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#存档与移动运行时) | 固定像素和脚点，队员 id 在切换两侧独立核对。 |
| `packages/reforge/src/main.ride-presentation.test.ts` | test | 已验证 | [存档与移动](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#存档与移动运行时) | 看到确切帧、每段脚点、队伍与骑乘者同步；普通步态不侵入 rider。 |
| `packages/reforge/src/main.entity-proximity.test.ts` | test | 已验证 | [存档与移动](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#存档与移动运行时) | 独立结果为 53→60 一次性增值，正反位置、空跑多帧与输入原样都观测。 |
| `packages/reforge/src/world-motion-runtime.commands.test.ts` | test | 已验证 | [存档与移动](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#存档与移动运行时) | 分开两类注册和取消，迟到回执及场景清理有实际命令票据。 |
| `packages/reforge/src/world-motion-runtime.contention.test.ts` | test | 已验证 | [存档与移动](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#存档与移动运行时) | 按独立 epoch 值核竞争状态，检查保留及移出的侧避记录。 |
| `packages/reforge/src/world-motion-runtime.presentation.test.ts` | test | 已验证 | [存档与移动](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#存档与移动运行时) | 十条步态交接条件核真实移动注册与相位值。 |
| `packages/reforge/src/world-motion-runtime.trace.test.ts` | test | 已验证 | [存档与移动](../cards/QUALITY-REFORGE-SCENE-OWNERSHIP-1.md#存档与移动运行时) | 诊断观察真实位移、让行、阻挡归因和限长。 |
| `packages/reforge/src/save/current-codec.ts` | product | 已验证 | [读档留审](../cards/REFORGE-SAVE-CURSOR-IDENTITY-1.md#本轮验收) | 等义游标、实际内容分歧与真实实体记录在 SAVE12 正式入口通过。 |
| `packages/editor/src/core/actor-commands.test.ts` | test | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/actor-commands.ts` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 增量见[执行表第 189 行](../cards/QUALITY-PAL-REIMPORT-1.md#打开与保存校验)。 |
| `packages/editor/src/core/actor-dialogue-commands.test.ts` | test | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 [合法起点与编辑反例](../cards/QUALITY-PAL-REIMPORT-1.md#本批验收)。 |
| `packages/editor/src/core/actor-dialogue-commands.ts` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/ambience-commands.test.ts` | test | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/ambience-commands.ts` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/asset-commands.ts` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/asset-label-command.ts` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/battle-data-command-errors.ts` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/battle-field-commands.test.ts` | test | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 增量见[执行表第 275 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑命令的撤销和准入)。 |
| `packages/editor/src/core/battle-field-commands.ts` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 增量见[执行表第 274 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑命令的撤销和准入)。 |
| `packages/editor/src/core/binary-signature.test.ts` | test | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/binary-signature.ts` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/command-contract.ts` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/command-scene-state.ts` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/commands.ts` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/composite-command.test.ts` | test | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 后继路径单列，按当前合同完成八维复核。 |
| `packages/editor/src/core/composite-command.ts` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/definition-patch.ts` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 后继路径单列，按当前合同完成八维复核。 |
| `packages/editor/src/core/editor-asset-reader.ts` | product | 已验证 | [本窗后继复验](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#留审验收) | 实际 pending/disk byte 合同，退役未用 URL 路径。 |
| `packages/editor/src/core/enemy-commands.test.ts` | test | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 增量见[执行表第 282 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑命令的撤销和准入)。 |
| `packages/editor/src/core/enemy-commands.ts` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/enemy-team-commands.ts` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/enemy-team-history.test.ts` | test | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 后继路径单列，按当前合同完成八维复核。 |
| `packages/editor/src/core/entity-display.test.ts` | test | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 增量见[执行表第 244 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#初态编排与返回地址)。 |
| `packages/editor/src/core/entity-display.ts` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 增量见[执行表第 243 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#初态编排与返回地址)。 |
| `packages/editor/src/core/entity-move-history.test.ts` | test | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 后继路径单列，按当前合同完成八维复核。 |
| `packages/editor/src/core/frame-animation-images.ts` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/image-import-catalog.test.ts` | test | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 后继路径单列，按当前合同完成八维复核。 |
| `packages/editor/src/core/image-import.cleanup.test.ts` | test | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/image-import.stages.test.ts` | test | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/image-import.test.ts` | test | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/image-import.ts` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/isometric-brush.test.ts` | test | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/isometric-brush.ts` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/isometric-fill.test.ts` | test | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/isometric-fill.ts` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/item-alchemy.test.ts` | test | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/item-alchemy.ts` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/item-authoring.test.ts` | test | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/item-authoring.ts` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/item-commands.test.ts` | test | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/item-commands.ts` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/level-up-commands.test.ts` | test | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 后继路径单列，按当前合同完成八维复核。 增量见[执行表第 280 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑命令的撤销和准入)。 |
| `packages/editor/src/core/level-up-commands.ts` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/locale-commands.test.ts` | test | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/locale-commands.ts` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/poison-commands.test.ts` | test | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 增量见[执行表第 281 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑命令的撤销和准入)。 |
| `packages/editor/src/core/poison-commands.ts` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/project-battle-settings-command.ts` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/project-name-command.ts` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/shop-commands.ts` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/shop-lifecycle.test.ts` | test | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/skill-commands.test.ts` | test | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/skill-commands.ts` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/sprite-action-steps.ts` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#逐文件验收) | 动作步骤序号、帧关联及循环起点的不可变规则。 |
| `packages/editor/src/core/sprite-reference-commands.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#逐文件验收) | 合法作者场景、真实精灵字节和当前脚本引用，验证删除、换型及重做复核。 |
| `packages/editor/src/core/sprite-commands.ts` | product | 已验证 | [精灵命令证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#精灵定义和资产命令) | 语义用途、布局证明及引用拦截，核对真实上传和编辑事务。 增量见[执行表第 284 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑命令的撤销和准入)。 增量见[执行表第 192 行](../cards/QUALITY-PAL-REIMPORT-1.md#帧引用与编辑)。 |
| `packages/editor/src/core/sprite-asset-commands.ts` | product | 已验证 | [执行表第 23 行](../cards/QUALITY-PAL-REIMPORT-1.md#帧引用与编辑) | 替换动作集合时核被删项，引用检查在写入前完成。 |
| `packages/editor/src/core/sprite-asset-commands.test.ts` | test | 已验证 | [精灵命令证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#精灵定义和资产命令) | 已编入可合法加载的原资源，分开验证磁盘和待写字节。 增量见[执行表第 293 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑命令的撤销和准入)。 |
| `packages/editor/src/core/sprite-asset-replacement.test.ts` | test | 已验证 | [精灵命令证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#精灵定义和资产命令) | 验证全体共享用途原子替换、过期拦截及撤销重读。 增量见[执行表第 294 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑命令的撤销和准入)。 增量见[执行表第 191 行](../cards/QUALITY-PAL-REIMPORT-1.md#帧引用与编辑)。 |
| `packages/editor/src/core/sprite-definition-commands.test.ts` | test | 已验证 | [精灵命令证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#精灵定义和资产命令) | 合法布局、真实帧域、有效引用和不写入反例。 增量见[执行表第 285 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑命令的撤销和准入)。 |
| `packages/editor/src/__tests__/world-sprite-command-fixture.ts` | test | 已验证 | [精灵命令证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#精灵定义和资产命令) | 来源证明读取真实压缩资源，用合法字节构造独立修订。 |
| `packages/editor/src/ui/design-system/draft-input-state.ts` | product | 已验证 | [连续文本字段证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#连续文本字段) | 核实际字段变更、外部历史同步和提交归属；删除不可达分支。 |
| `packages/editor/src/ui/design-system/draft-text-inputs.tsx` | product | 已验证 | [连续文本字段证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#连续文本字段) | 核单行、多行、输入法与原生键盘边界。 |
| `packages/editor/src/ui/design-system/draft-text-inputs.test.tsx` | test | 已验证 | [连续文本字段证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#连续文本字段) | 在 canonical 文本不变时反控历史同步，保留真实提交和取消结果。 |
| `packages/editor/src/ui/design-system/field-controls.tsx` | product | 已验证 | [连续文本字段证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#连续文本字段) | 核真实上传和作者字段，保留外壳与输入生命周期的职责。 |
| `packages/editor/src/ui/design-system/field-controls.test.tsx` | test | 已验证 | [连续文本字段证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#连续文本字段) | 对照实际原生控制、合并说明与错误语义。 |
| `packages/editor/src/core/battle-sprite-commands.ts` | product | 已验证 | [战斗精灵命令证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#战斗精灵命令) | 定义、配置证明、引用和敌人绑定按当前会话核验。 |
| `packages/editor/src/core/battle-sprite-asset-commands.ts` | product | 已验证 | [战斗精灵命令证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#战斗精灵命令) | 源帧事务与撤销，重做拥有导入时的记录和原字节。 增量见[执行表第 292 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑命令的撤销和准入)。 |
| `packages/editor/src/core/battle-sprite-definition-commands.test.ts` | test | 已验证 | [战斗精灵命令证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#战斗精灵命令) | 真实项目核对过期证明、引用换型、用途移除与敌人选择。 增量见[执行表第 296 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑命令的撤销和准入)。 |
| `packages/editor/src/core/battle-sprite-asset-commands.test.ts` | test | 已验证 | [战斗精灵命令证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#战斗精灵命令) | 真实资源的共享、替换条件、删除撤销与两条重做回归。 增量见[执行表第 295 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑命令的撤销和准入)。 |
| `packages/editor/src/core/world-sprite-behavior.ts` | product | 已验证 | [精灵预览证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#大世界精灵自动脚本预览) | 引用展示和可定位实例独立，按裁决退役旧汇总及包装。 |
| `packages/editor/src/core/sprite-script-preview-projection.ts` | product | 已验证 | [精灵预览证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#大世界精灵自动脚本预览) | 按完整场景地址编译支持的视觉指令，不可安全投影时保留实例定位。 |
| `packages/editor/src/core/sprite-script-frame-preview.ts` | product | 已验证 | [精灵预览证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#大世界精灵自动脚本预览) | 实际素材帧界、时间单位、调用返回、分支与截断由有界采样处理。 |
| `packages/editor/src/core/sprite-script-projected-frames.test.ts` | test | 已验证 | [精灵预览证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#大世界精灵自动脚本预览) | 真实解码容器及引用边，保留稳定循环、首次前缀和预算。 |
| `packages/editor/src/core/sprite-script-canonical-sampling.test.ts` | test | 已验证 | [精灵预览证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#大世界精灵自动脚本预览) | 当前作者载入、共享作用域、分支帧与回返单红反控。 |
| `packages/editor/src/core/world-sprite-reference-behavior.test.ts` | test | 已验证 | [精灵预览证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#大世界精灵自动脚本预览) | 当前初始页、实例定位、只读所有权和实际帧证明。 |
| `packages/editor/src/core/__tests__/scripted-sprite-preview-fixture.ts` | fixture | 已验证 | [精灵预览证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#大世界精灵自动脚本预览) | 加载可保存场景、实际索引和解码帧证明，保留作者态。 |
| `packages/editor/src/ui/design-system/field-layout.tsx` | product | 已验证 | [字段和公共出口](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#字段和公共出口) | 表单列轨、可访问说明与动作槽，各自核对实际生产接入。 |
| `packages/editor/src/ui/design-system/text-inputs.tsx` | product | 已验证 | [字段和公共出口](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#字段和公共出口) | 原生输入与多行文本保留真实 label、ref、状态及提交边界。 |
| `packages/editor/src/ui/design-system/control-utils.ts` | product | 已验证 | [字段和公共出口](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#字段和公共出口) | 现用样式组合及说明 ID 的边界与空输入语义。 |
| `packages/editor/src/ui/design-system/control-utils.test.ts` | test | 已验证 | [字段和公共出口](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#字段和公共出口) | 分开核样式顺序与两源可访问说明，检查缺省输出。 |
| `packages/editor/src/ui/design-system/control-types.ts` | product | 已验证 | [字段和公共出口](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#字段和公共出口) | 按密度、图标及常规操作限制做编译层隔离。 |
| `packages/editor/src/ui/design-system/controls.tsx` | product | 已验证 | [字段和公共出口](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#字段和公共出口) | 真实场景控件所在分层，保留公共构件及现用 aliases。 |
| `packages/editor/src/ui/design-system/index.ts` | product | 已验证 | [字段和公共出口](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#字段和公共出口) | 动作、帧工作区和 DesignLab 使用现行公共出口。 |
| `packages/editor/src/ui/design-system/buttons.tsx` | product | 已验证 | [原生操作控件](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#原生操作控件) | 统一按钮和链接的共享样式组合，保留原生焦点、提交和 busy 语义。 |
| `packages/editor/src/ui/design-system/buttons.test.tsx` | test | 已验证 | [原生操作控件](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#原生操作控件) | 通过真实表单事件核对按键提交与非提交动作，并检查可导航链接。 |
| `packages/editor/src/ui/design-system/icon-button.tsx` | product | 已验证 | [原生操作控件](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#原生操作控件) | 核动作步骤移动及帧导航调用，图标与按钮的可访问语义分离。 |
| `packages/editor/src/ui/design-system/icon-button.test.tsx` | test | 已验证 | [原生操作控件](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#原生操作控件) | 以真实播放图标核受控按钮的名称、提示及装饰 SVG。 |
| `packages/editor/src/ui/design-system/icons.tsx` | product | 已验证 | [原生操作控件](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#原生操作控件) | 闭合集合与图标映射核对现用动作、定位与预览出口。 |
| `packages/editor/src/ui/design-system/native-inputs.tsx` | product | 已验证 | [原生操作控件](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#原生操作控件) | 隐藏上传与原生可用文件选择职责独立，保留单位和边界。 |
| `packages/editor/src/ui/design-system/native-inputs.test.tsx` | test | 已验证 | [原生操作控件](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#原生操作控件) | 原生文件、范围和颜色控件按实际属性与 HTML 关系验证。 |
| `packages/editor/src/ui/design-system/choice-controls.tsx` | product | 已验证 | [原生操作控件](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#原生操作控件) | 原生混合、单选及开关逻辑，开关受控和默认态各自正确表达。 |
| `packages/editor/src/ui/design-system/choice-controls.test.tsx` | test | 已验证 | [原生操作控件](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#原生操作控件) | 真实 label 点击、禁用选项、混合状态恢复且有原红例。 |
| `packages/editor/tests/world-sprite-behavior.pal.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/text-overflow-adoption.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 增量见[执行表第 180 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#滚动区域与文本)。 |
| `packages/editor/src/ui/design-system/label-association.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/virtual-listbox.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/virtual-list.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/virtual-listbox.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 独立列表焦点与操作提交，经正式红绿和相邻生产入口验收。 |
| `packages/editor/src/ui/design-system/virtual-window.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/virtual-list.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 独立列表焦点与操作提交，经正式红绿和相邻生产入口验收。 |
| `packages/editor/src/ui/design-system/list-header.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/list-header.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/toolbar.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/toolbar.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/menu-bar.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/navigation.tsx` | product | 已验证 | [留审收口](../cards/QUALITY-EDITOR-NAVIGATION-MAP-REVIEWS-1.md#逐文件八维) | DS-L.6 字符定位与窄屏焦点实页通过。 |
| `packages/editor/src/ui/design-system/media.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/media.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/tooltip-dismissal.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/floating-layer.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/floating-layer.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/overflow-text.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/overflow-text.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/help-tips.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/help-tips.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/status-values.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/status-values.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/feedback.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/feedback.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/card.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/card.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/tabs.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/tabs.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/multi-select.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/multi-select.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/add-picker.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 独立列表焦点与操作提交，经正式红绿和相邻生产入口验收。 |
| `packages/editor/src/ui/design-system/add-picker.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 独立列表焦点与操作提交，经正式红绿和相邻生产入口验收。 增量见[执行表第 226 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#世界变量和开局选择)。 |
| `packages/editor/src/ui/design-system/collection-search.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/collection-search.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/select.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/select.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/overlays.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/overlays.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/draft-number-inputs.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/number-inputs.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/ui/design-system/number-inputs.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#共享控件与测试组织) | 对应路径、八维、当前调用及测试承接见冻结执行归档。 |
| `packages/editor/src/core/sprite-actions.test.ts` | test | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/sprite-actions.ts` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/sprite-assets.test.ts` | test | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 后继路径单列，按当前合同完成八维复核。 |
| `packages/editor/src/core/sprite-assets.ts` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/static-image.ts` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/world-variable-commands.test.ts` | test | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/core/world-variable-commands.ts` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/ui/ActorMode.growth-history.test.tsx` | test | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 后继路径单列，按当前合同完成八维复核。 |
| `packages/editor/src/ui/ActorMode.tsx` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/ui/MediaAssetLifecycle.test.tsx` | test | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/ui/MediaAssetLifecycle.tsx` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/ui/VarsTab.test.tsx` | test | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 增量见[执行表第 220 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#世界变量和开局选择)。 |
| `packages/editor/src/ui/VarsTab.tsx` | product | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 八维依据、真实 caller 和必要执行身份见本批归档。 |
| `packages/editor/src/ui/image-asset-catalog.test.ts` | test | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 后继路径单列，按当前合同完成八维复核。 |
| `packages/reforge/src/save/automatic-cursor-consistency.test.ts` | test | 已验证 | [QUALITY-EDITOR-AUTHOR-COMMANDS-1](../cards/QUALITY-EDITOR-AUTHOR-COMMANDS-1.md#逐文件验收) | 后继路径单列，按当前合同完成八维复核。 |
| `packages/editor/src/__tests__/audio-fixtures.ts` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/__tests__/audio-ports.ts` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 增量见[执行表第 120 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#图层排序)。 |
| `packages/editor/src/__tests__/canvas-test-ports.ts` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/__tests__/node-test-ports.d.ts` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/core/audio-preview-cache.test.ts` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/core/audio-preview-cache.ts` | product | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/core/audio-preview.test.ts` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 原 pending 路径按真实 caller 和八维依据核验。 |
| `packages/editor/src/core/audio-preview.ts` | product | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 原 pending 路径按真实 caller 和八维依据核验。 |
| `packages/editor/src/core/experience-curve.test.ts` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/core/experience-curve.ts` | product | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/core/frame-animation-codec.worker.ts` | product | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 原 pending 路径按真实 caller 和八维依据核验。 |
| `packages/editor/src/core/frame-animation-draft.ts` | product | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 原 pending 路径按真实 caller 和八维依据核验。 |
| `packages/editor/src/core/music-picker-preview.ts` | product | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/core/pcm-preview-peaks.test.ts` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/core/pcm-preview-peaks.ts` | product | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/core/sound-picker-preview.ts` | product | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/core/video-metadata.ts` | product | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 原 pending 路径按真实 caller 和八维依据核验。 |
| `packages/editor/src/ui/AudioAssetPlayer.tsx` | product | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/AudioAssetWorkbench.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 原 pending 路径按真实 caller 和八维依据核验。 |
| `packages/editor/src/ui/AudioAssetWorkbench.tsx` | product | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 原 pending 路径按真实 caller 和八维依据核验。 |
| `packages/editor/src/ui/CutsceneTab.frame-import.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/CutsceneTab.lifecycle.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/CutsceneTab.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 原 pending 路径按真实 caller 和八维依据核验。 |
| `packages/editor/src/ui/CutsceneTab.tsx` | product | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 原 pending 路径按真实 caller 和八维依据核验。 |
| `packages/editor/src/ui/CutsceneTab.video-preview.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/FrameAnimationEditor.async-ownership.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 原 pending 路径按真实 caller 和八维依据核验。 |
| `packages/editor/src/ui/FrameAnimationEditor.editing.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 原 pending 路径按真实 caller 和八维依据核验。 |
| `packages/editor/src/ui/FrameAnimationEditor.image-import.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/FrameAnimationEditor.loading.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 原 pending 路径按真实 caller 和八维依据核验。 |
| `packages/editor/src/ui/FrameAnimationEditor.playback.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 原 pending 路径按真实 caller 和八维依据核验。 |
| `packages/editor/src/ui/FrameAnimationEditor.reorder.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 原 pending 路径按真实 caller 和八维依据核验。 |
| `packages/editor/src/ui/FrameAnimationEditor.save.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 原 pending 路径按真实 caller 和八维依据核验。 |
| `packages/editor/src/ui/FrameAnimationEditor.tsx` | product | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 原 pending 路径按真实 caller 和八维依据核验。 |
| `packages/editor/src/ui/FrameAnimationEditor.viewport.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 原 pending 路径按真实 caller 和八维依据核验。 |
| `packages/editor/src/ui/ImageAssetPicker.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/ImageAssetPicker.tsx` | product | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 原 pending 路径按真实 caller 和八维依据核验。 |
| `packages/editor/src/ui/ImageAssetThumbnail.lifecycle.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/ImageTab.battle-background.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 增量见[执行表第 115 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#表单关联与缩略图)。 |
| `packages/editor/src/ui/ImageTab.catalog.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/ImageTab.import.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/ImageTab.preview.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/ImageTab.references.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/ImageTab.replacement-ownership.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/ImageTab.tsx` | product | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 原 pending 路径按真实 caller 和八维依据核验。 |
| `packages/editor/src/ui/ImageWorkspacePreview.tsx` | product | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/LevelCurveEditor.field-commit.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/LevelCurveEditor.interaction.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/LevelCurveEditor.tsx` | product | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 原 pending 路径按真实 caller 和八维依据核验。 |
| `packages/editor/src/ui/LevelingEditor.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 原 pending 路径按真实 caller 和八维依据核验。 |
| `packages/editor/src/ui/LevelingEditor.tsx` | product | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 原 pending 路径按真实 caller 和八维依据核验。 |
| `packages/editor/src/ui/MusicPicker.lifecycle.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/MusicPicker.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 原 pending 路径按真实 caller 和八维依据核验。 |
| `packages/editor/src/ui/MusicPicker.tsx` | product | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 原 pending 路径按真实 caller 和八维依据核验。 |
| `packages/editor/src/ui/MusicTab.tsx` | product | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 原 pending 路径按真实 caller 和八维依据核验。 |
| `packages/editor/src/ui/MusicTab.workbench.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/PortraitEditor.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 原 pending 路径按真实 caller 和八维依据核验。 |
| `packages/editor/src/ui/PortraitEditor.tsx` | product | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 原 pending 路径按真实 caller 和八维依据核验。 |
| `packages/editor/src/ui/ProjectAudioPreviewButton.playback.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/ProjectAudioPreviewButton.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 原 pending 路径按真实 caller 和八维依据核验。 |
| `packages/editor/src/ui/ProjectAudioPreviewButton.tsx` | product | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 原 pending 路径按真实 caller 和八维依据核验。 |
| `packages/editor/src/ui/SoundPicker.preview-ownership.test.ts` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/SoundPicker.selection.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/SoundPicker.tsx` | product | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 原 pending 路径按真实 caller 和八维依据核验。 |
| `packages/editor/src/ui/SoundTab.catalog.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/SoundTab.delete.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/SoundTab.import.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/SoundTab.playback.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/SoundTab.preview-ownership.test.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/SoundTab.tsx` | product | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 原 pending 路径按真实 caller 和八维依据核验。 |
| `packages/editor/src/ui/VideoAssetPreview.tsx` | product | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/__tests__/audio-workbench-harness.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/__tests__/cutscene-resource-fixtures.ts` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/__tests__/cutscene-test-host.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/__tests__/frame-editor-fixture.ts` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 原 pending 路径按真实 caller 和八维依据核验。 |
| `packages/editor/src/ui/__tests__/image-preview-ports.ts` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/__tests__/image-workbench-test-host.tsx` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/__tests__/level-curve-pointer-ports.ts` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/__tests__/static-image-fixtures.ts` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/audio-import-contract.test.ts` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/indexed-battle-preview.ts` | product | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/media-asset-readout.ts` | product | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/media-preview-viewport.test.ts` | test | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/media-preview-viewport.ts` | product | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 原 pending 路径按真实 caller 和八维依据核验。 |
| `packages/editor/src/ui/use-frame-preview-canvas.ts` | product | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/ui/use-owned-audio-transport.ts` | product | 已验证 | [QUALITY-EDITOR-PREVIEW-LIFECYCLES-1](../cards/QUALITY-EDITOR-PREVIEW-LIFECYCLES-1.md#逐文件验收) | 后继路径单列，逐文件查 A–H 和实际 caller。 |
| `packages/editor/src/__tests__/battle-inline-test-host.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/__tests__/battle-sprite-import-test-host.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/__tests__/battle-sprite-library-gestures.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/__tests__/battle-sprite-library-test-host.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/__tests__/battle-sprite-pixel-oracle.ts` | generated | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/__tests__/battle-sprite-project.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/__tests__/bitmap-test-port.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 增量见[执行表第 112 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑器文件端口与表单)。 |
| `packages/editor/src/__tests__/drag-test-ports.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/__tests__/enemy-animation-test-host.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/__tests__/fire-effect-fixture.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/__tests__/gated-file-source.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/__tests__/png-fixtures.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/__tests__/react-host-cleanup.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/__tests__/sprite-import-test-ports.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/__tests__/sprite-palette-read-observer.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/__tests__/sprite-source-test-gestures.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/__tests__/test-promises.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/__tests__/video-fixtures.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/__tests__/world-sprite-import-gestures.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/__tests__/world-sprite-import-test-host.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/__tests__/world-sprite-library-gestures.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/__tests__/world-sprite-library-test-host.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/__tests__/world-sprite-project.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/__tests__/world-sprite-viewer-test-host.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 增量见[执行表第 188 行](../cards/QUALITY-PAL-REIMPORT-1.md#帧引用与编辑)。 |
| `packages/editor/src/core/battle-sprite-frame-deletion.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 增量见[执行表第 289 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑命令的撤销和准入)。 |
| `packages/editor/src/core/battle-sprite-frame-deletion.ts` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 增量见[执行表第 287 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑命令的撤销和准入)。 |
| `packages/editor/src/core/battle-sprite-import.boundaries.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 真实调用、八维依据及可复验执行见逐文件归档。 |
| `packages/editor/src/core/battle-sprite-import.ts` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 真实调用、八维依据及可复验执行见逐文件归档。 |
| `packages/editor/src/core/sprite-image-pixels.ts` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/core/world-sprite-frame-deletion.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 增量见[执行表第 288 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑命令的撤销和准入)。 |
| `packages/editor/src/core/world-sprite-frame-deletion.ts` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 增量见[执行表第 286 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑命令的撤销和准入)。 |
| `packages/editor/src/ui/BattleSpriteInlinePreview.playback.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/ui/BattleSpriteInlinePreview.resources.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/ui/BattleSpriteInlinePreview.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 真实调用、八维依据及可复验执行见逐文件归档。 |
| `packages/editor/src/ui/BattleSpriteInlinePreview.tsx` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 真实调用、八维依据及可复验执行见逐文件归档。 |
| `packages/editor/src/ui/BattleSpriteLibrary.action-editing.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/ui/BattleSpriteLibrary.asset-deletion.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/ui/BattleSpriteLibrary.frame-revision.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/ui/BattleSpriteLibrary.frame-source-editing.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/ui/BattleSpriteLibrary.history.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/ui/BattleSpriteLibrary.import.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/ui/BattleSpriteLibrary.keyboard.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/ui/BattleSpriteLibrary.proof-ownership.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/ui/BattleSpriteLibrary.selection.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/ui/BattleSpriteLibrary.catalog.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#逐文件验收) | 按已登记的实际帧资源核目录、过滤和选择。 |
| `packages/editor/src/ui/BattleSpriteLibrary.references.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#逐文件验收) | 真实命令、引用快照与拒绝提交具备反证。 |
| `packages/editor/src/ui/BattleSpriteLibrary.workspace.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#逐文件验收) | 正式解码、上传和空态复用唯一工作区合同。 |
| `packages/editor/src/ui/BattleSpriteLibrary.tsx` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) · [删除修订边界](../cards/EDITOR-SPRITE-DELETE-REVISION-1.md) | 增量实测过期删除保留新版和历史，既有工作区证据继续使用。 |
| `packages/editor/src/ui/BattleSpritePicker.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 真实调用、八维依据及可复验执行见逐文件归档。 |
| `packages/editor/src/ui/BattleSpritePicker.tsx` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 真实调用、八维依据及可复验执行见逐文件归档。 |
| `packages/editor/src/ui/BattleSpriteUploader.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/ui/BattleSpriteUploader.tsx` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 真实调用、八维依据及可复验执行见逐文件归档。 |
| `packages/editor/src/ui/EnemyAnimPreview.draft.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/ui/EnemyAnimPreview.playback.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/ui/EnemyAnimPreview.resources.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/ui/EnemyAnimPreview.tsx` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 真实调用、八维依据及可复验执行见逐文件归档。 |
| `packages/editor/src/ui/EnemyBattleSpriteThumbnail.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 真实调用、八维依据及可复验执行见逐文件归档。 |
| `packages/editor/src/ui/EnemyBattleSpriteThumbnail.tsx` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 真实调用、八维依据及可复验执行见逐文件归档。 |
| `packages/editor/src/ui/FireEffectPreview.audio.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/ui/FireEffectPreview.frames.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/ui/FireEffectPreview.resources.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/ui/FireEffectPreview.tsx` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 真实调用、八维依据及可复验执行见逐文件归档。 |
| `packages/editor/src/ui/SkillAnimationEditor.preview-draft.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/ui/SkillAnimationEditor.tsx` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 真实调用、八维依据及可复验执行见逐文件归档。 |
| `packages/editor/src/ui/SpriteFrames.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 真实调用、八维依据及可复验执行见逐文件归档。 |
| `packages/editor/src/ui/SpriteFrames.tsx` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 真实调用、八维依据及可复验执行见逐文件归档。 |
| `packages/editor/src/ui/SpriteResourceViewer.frame-editing.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 增量见[执行表第 198 行](../cards/QUALITY-PAL-REIMPORT-1.md#帧引用与编辑)。 |
| `packages/editor/src/ui/SpriteResourceViewer.frame-revision.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/ui/SpriteResourceViewer.navigation.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 增量见[执行表第 162 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#滚动区域与文本)。 |
| `packages/editor/src/ui/SpriteResourceViewer.resources.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/ui/SpriteResourceViewer.tsx` | product | 已验证 | [执行表第 22 行](../cards/QUALITY-PAL-REIMPORT-1.md#帧引用与编辑) | 唯一帧删除会使动作消失，绑定仍在时须阻止，编辑前图保留。 |
| `packages/editor/src/ui/SpriteThumb.tsx` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 真实调用、八维依据及可复验执行见逐文件归档。 |
| `packages/editor/src/ui/SpriteUploadWizard.authorable-layout.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/ui/SpriteUploadWizard.import-layout.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/ui/SpriteUploadWizard.lifecycle.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/ui/SpriteUploadWizard.registration.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/ui/SpriteUploadWizard.selection.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 真实调用、八维依据及可复验执行见逐文件归档。 |
| `packages/editor/src/ui/SpriteUploadWizard.tsx` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 真实调用、八维依据及可复验执行见逐文件归档。 |
| `packages/editor/src/ui/SpriteActionEditorDialog.draft.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#逐文件验收) | 经真实精灵库、素材和编辑会话承接动作对话框合同。 |
| `packages/editor/src/ui/SpriteActionEditorDialog.guards.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#逐文件验收) | 经真实精灵库、素材和编辑会话承接动作对话框合同。 |
| `packages/editor/src/__tests__/sprite-action-workspace.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#逐文件验收) | 真实作者素材、当前库入口和焦点时序共用测试。 |
| `packages/editor/src/ui/SpriteActionEditor.catalog.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#逐文件验收) | 实际目录筛选、排序、选择与删除合同。 |
| `packages/editor/src/ui/SpriteActionEditor.timeline.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#逐文件验收) | 实际帧素材、循环、拖放、字段与音效事务合同。 |
| `packages/editor/src/ui/WorldSpriteLibrary.action-navigation.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#逐文件验收) | 实际精灵工作区入口、外部深链及动作草稿隔离。 |
| `packages/editor/src/ui/SpriteActionEditor.tsx` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#逐文件验收) | 组件负责动作选择、目录和时间线；对话框持有全部会话写入。 |
| `packages/editor/src/ui/SpriteActionEditorDialog.tsx` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#逐文件验收) | 创建草稿、作用域证明、保存屏障、明确放弃和单次命令。 |
| `packages/editor/src/ui/SpriteActionEditor.layout.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#逐文件验收) | 真实资源、52 动作、窄屏详情及键盘焦点。 增量见[执行表第 122 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#图层排序)。 |
| `packages/editor/src/ui/SpriteLibraries.asset-deletion-revision.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#逐文件验收) | 真实双库入口核对删除在途换版、当前字节和撤销历史。 |
| `packages/editor/src/ui/WorldSpriteLibrary.references.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#逐文件验收) | 真实场景和 runtime 来源，引用失效、删除与精确定位。 |
| `packages/editor/src/ui/WorldSpriteLibrary.scripted-usage.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#逐文件验收) | 作者自动脚本的深度状态及与预制动作的独立筛选。 |
| `packages/editor/src/ui/WorldSpriteLibrary.asset-deletion.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/ui/WorldSpriteLibrary.catalog.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/ui/WorldSpriteLibrary.definition-editing.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/ui/WorldSpriteLibrary.inspector.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/ui/WorldSpriteLibrary.resource-proof.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/ui/WorldSpriteLibrary.tsx` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-SPRITE-AUTHORING-1.md#逐文件验收) | 地址、删除修订、资源证明及作者显式动作 ID 合同，复用媒体证据。 增量见[执行表第 199 行](../cards/QUALITY-PAL-REIMPORT-1.md#帧引用与编辑)。 |
| `packages/editor/src/ui/__tests__/authoring-project-fixture.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 增量见[执行表第 113 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑器文件端口与表单)。 |
| `packages/editor/src/ui/__tests__/authoring-session-fixture.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/ui/__tests__/dom-gestures.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 增量见[执行表第 114 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#表单关联与缩略图)。 |
| `packages/editor/src/ui/__tests__/preview-cache-fixture.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 真实调用、八维依据及可复验执行见逐文件归档。 |
| `packages/editor/src/ui/battle-sprite-action-preview.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/ui/battle-sprite-action-preview.ts` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 真实调用、八维依据及可复验执行见逐文件归档。 |
| `packages/editor/src/ui/preview-cache-boundaries.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 真实调用、八维依据及可复验执行见逐文件归档。 |
| `packages/editor/src/ui/sprite-frame-canvas.ts` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/ui/use-fire-preview-playback.ts` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/ui/world-sprite-action-preview.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 按现行职责验收接替路径，迁移以原合同映射为准。 |
| `packages/editor/src/ui/world-sprite-action-preview.ts` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-COMBAT-SPRITE-PREVIEWS-1.md#逐文件验收) | 真实调用、八维依据及可复验执行见逐文件归档。 |
| `packages/editor/scripts/audit-legacy-controls.mjs` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 增量见[执行表第 202 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#控件与工作区边界)。 |
| `packages/editor/scripts/author-project-source.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `scripts/author-project-source.ts` | tool | 已验证 | [执行表第 67 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#场景对白和声音审计) | 共用 Node 只读工程端口 |
| `packages/editor/scripts/check-project.mts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/scripts/design-system-audit-ast.test.mjs` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 增量见[执行表第 154 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#滚动区域与文本)。 |
| `packages/editor/scripts/design-system-audit-layering.test.mjs` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 [远端失败与复验](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#pr-111-远端复验)。 |
| `packages/editor/scripts/design-system-audit-report.mjs` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/scripts/design-system-audit-rules.mjs` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/scripts/design-system-audit-rules.test.mjs` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 增量见[执行表第 176 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#效果链与页面归属)。 |
| `packages/editor/scripts/design-system-audit.d.mts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 增量见[执行表第 178 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#效果链与页面归属)。 |
| `packages/editor/scripts/design-system-navigation-glyph.test.mjs` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 增量见[执行表第 177 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#效果链与页面归属)。 |
| `packages/editor/scripts/editor-sidecar-http.test.mjs` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/scripts/selector-prefilter.d.mts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/scripts/selector-prefilter.mjs` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/scripts/tsconfig.author-check.json` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/__tests__/battle-field-workspace-fixture.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/__tests__/catalog-project-fixture.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/core/editor-history-participant.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/core/play-url.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/core/play-url.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/core/stamp-ownership.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/core/stamp-ownership.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/core/stamp-placement-command.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/core/stamp-placement-command.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/core/stamp-placement-mutation.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/core/stamp-placement-mutation.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/BattleFieldPicker.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/BattleFieldTab.authoring.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 增量见[执行表第 276 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑命令的撤销和准入)。 增量见[执行表第 194 行](../cards/QUALITY-PAL-REIMPORT-1.md#检查器和面板)。 |
| `packages/editor/src/ui/BattleFieldTab.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/BattleFieldTab.tsx` | product | 已验证 | [执行表第 21 行](../cards/QUALITY-PAL-REIMPORT-1.md#检查器和面板) | 打开既有最大编号不求下一号，新建可用空缺，复制无号时报错。 |
| `packages/editor/src/ui/EditorAppHeader.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/EntityNameField.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/EntityNameField.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/EventLibTab.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 增量见[执行表第 300 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#指令手册与作者表单)。 |
| `packages/editor/src/ui/EventLibTab.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/IsometricEditorCanvas.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/IsometricEditorSurface.tsx` | product | 已验证 | [留审收口](../cards/QUALITY-EDITOR-NAVIGATION-MAP-REVIEWS-1.md#逐文件八维) | 保留两个现行地图宿主，退役无调用的两个布局槽。 |
| `packages/editor/src/ui/IsometricEditorToolbar.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/IsometricEditorToolbar.tsx` | product | 已验证 | [留审收口](../cards/QUALITY-EDITOR-NAVIGATION-MAP-REVIEWS-1.md#逐文件八维) | 重开时取消前次聚焦帧，正式焦点事件回归通过。 |
| `packages/editor/src/ui/IsometricViewportStatus.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/LayerStackControls.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 增量见[执行表第 150 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#设计系统登记)。 |
| `packages/editor/src/ui/LayerStackControls.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/MapContentSelectionPreview.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/MapContentSelectionPreview.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/MapStampPalette.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/MapStampPalette.tsx` | product | 已验证 | [留审收口](../cards/QUALITY-EDITOR-NAVIGATION-MAP-REVIEWS-1.md#逐文件八维) | 合法 all 分类独立筛选并保留分页。 |
| `packages/editor/src/ui/NamedIdPicker.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/NamedIdPicker.tsx` | product | 已验证 | [留审收口](../cards/QUALITY-EDITOR-NAVIGATION-MAP-REVIEWS-1.md#逐文件八维) | 旧格式化出口退出，真实选择与引用诊断合同保留。 |
| `packages/editor/src/ui/PanelResizeHandle.tsx` | product | 已验证 | [留审收口](../cards/QUALITY-EDITOR-NAVIGATION-MAP-REVIEWS-1.md#逐文件八维) | 拖动归捕获手柄，过时折叠出口及专测退役。 |
| `packages/editor/src/ui/ProjectLeaveDialog.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/ProjectPicker-recovery.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/ProjectPicker.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/ProjectSaveDialog.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/ProjectSaveDialog.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/app-command-registry.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/app-command-registry.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/app-layout-commands.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 增量见[执行表第 326 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#引用定位和场景工作区)。 |
| `packages/editor/src/ui/app-layout-commands.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 增量见[执行表第 325 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#引用定位和场景工作区)。 |
| `packages/editor/src/ui/app-session-ownership.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/catalog-controls-test-utils.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/catalog-workspace-test-utils.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/design-system/add-picker-adoption.json` | generated | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 增量见[执行表第 227 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#世界变量和开局选择)。 |
| `packages/editor/src/ui/design-system/add-picker-adoption.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/design-system/audit-performance-adoption.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/design-system/catalog-row-content-adoption.json` | generated | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/design-system/catalog-row-content-adoption.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/design-system/catalog.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/design-system/catalog.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/design-system/design-system-allowlist.json` | generated | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 增量见[执行表第 203 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#控件与工作区边界)。 |
| `packages/editor/src/ui/design-system/diagnostic-panel.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/design-system/diagnostic-panel.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/design-system/effect-card-adoption.json` | generated | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/design-system/effect-card-adoption.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 增量见[执行表第 164 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#效果链与页面归属)。 |
| `packages/editor/src/ui/design-system/field-layout.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/design-system/locator-row.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/design-system/reference-panel.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/design-system/reference-panel.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/design-system/reorder-allowlist.json` | generated | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 增量见[执行表第 256 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#场景预览绘制与控制)。 |
| `packages/editor/src/ui/design-system/reorder-surface-adoption.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 增量见[执行表第 149 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#设计系统登记)。 |
| `packages/editor/src/ui/design-system/selector-prefilter.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/design-system/workbench.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/design-system/workbench.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/editor-navigation.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/editor-navigation.ts` | product | 已验证 | [留审收口](../cards/QUALITY-EDITOR-NAVIGATION-MAP-REVIEWS-1.md#逐文件八维) | 等价旧出口退役，定义定位断言归实际生产入口。 |
| `packages/editor/src/ui/editor-target.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/editor-target.ts` | product | 已验证 | [留审收口](../cards/QUALITY-EDITOR-NAVIGATION-MAP-REVIEWS-1.md#逐文件八维) | 当前共享脚本存在性只取合法作者表。 |
| `packages/editor/src/ui/inspector-tabs-test-utils.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/map-pointer-gesture-session.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/map-pointer-gesture-session.ts` | product | 已验证 | [留审收口](../cards/QUALITY-EDITOR-NAVIGATION-MAP-REVIEWS-1.md#逐文件八维) | 同一发起指针拥有选择、移动和完成，真实编辑历史回归。 |
| `packages/editor/src/ui/map-selection-overlay.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/map-selection-overlay.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/map-stamp-structure-session.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/map-stamp-structure-session.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/map-transform-session.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/map-transform-session.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/map-workspace-view-session.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/map-workspace-view-session.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/object-workspace-test-utils.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/panel-layout.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/panel-layout.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/project-asset-roles.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 增量见[执行表第 229 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#世界变量和开局选择)。 |
| `packages/editor/src/ui/project-asset-roles.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/session-selector.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/session-selector.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/stamp-placement-overlay.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/stamp-placement-overlay.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/stamp-placement-selection-overlay.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/stamp-placement-selection-overlay.ts` | product | 已验证 | [留审收口](../cards/QUALITY-EDITOR-NAVIGATION-MAP-REVIEWS-1.md#逐文件八维) | 清空成员仍保留整组轮廓，实际像素及绘制命令验证。 |
| `packages/editor/src/ui/use-editor-navigation-session.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/ui/use-editor-navigation-session.ts` | product | 已验证 | [留审收口](../cards/QUALITY-EDITOR-NAVIGATION-MAP-REVIEWS-1.md#逐文件八维) | 读取实际设计系统滚动视口，实页返回恢复 480px。 |
| `packages/editor/src/ui/use-project-leave-guard.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-CATALOG-RECIPES-1.md#逐文件验收) | 逐文件八维、现实调用、断言及核验入口见本轮归档。 |
| `packages/editor/src/core/__tests__/map-reference-project.ts` | test | 已验证 | [地图命令首模块](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#逐文件八维) | 按职责核验真实入口、状态归属、命名和测试，源码与原件有固定身份。 |
| `packages/editor/src/core/map-asset-commands.test.ts` | test | 已验证 | [地图命令首模块](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#逐文件八维) | 按职责核验真实入口、状态归属、命名和测试，源码与原件有固定身份。 |
| `packages/editor/src/core/map-asset-commands.ts` | product | 已验证 | [地图命令首模块](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#逐文件八维) | 按职责核验真实入口、状态归属、命名和测试，源码与原件有固定身份。 |
| `packages/editor/src/core/map-document-lookup.test.ts` | test | 已验证 | [地图命令首模块](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#逐文件八维) | 按职责核验真实入口、状态归属、命名和测试，源码与原件有固定身份。 |
| `packages/editor/src/core/map-documents.ts` | product | 已验证 | [地图命令首模块](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#逐文件八维) | 按职责核验真实入口、状态归属、命名和测试，源码与原件有固定身份。 |
| `packages/editor/src/core/map-patch-command.test.ts` | test | 已验证 | [地图命令首模块](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#逐文件八维) | 按职责核验真实入口、状态归属、命名和测试，源码与原件有固定身份。 |
| `packages/editor/src/core/map-patch-command.ts` | product | 已验证 | [地图命令首模块](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#逐文件八维) | 按职责核验真实入口、状态归属、命名和测试，源码与原件有固定身份。 |
| `packages/editor/src/core/map-patch-validation.test.ts` | test | 已验证 | [地图命令首模块](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#逐文件八维) | 按职责核验真实入口、状态归属、命名和测试，源码与原件有固定身份。 |
| `packages/editor/src/core/map-patch.test.ts` | test | 已验证 | [地图命令首模块](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#逐文件八维) | 按职责核验真实入口、状态归属、命名和测试，源码与原件有固定身份。 |
| `packages/editor/src/core/map-patch.ts` | product | 已验证 | [地图命令首模块](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#逐文件八维) | 按职责核验真实入口、状态归属、命名和测试，源码与原件有固定身份。 |
| `packages/editor/src/core/map-reference-facts.ts` | product | 已验证 | [地图命令首模块](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#逐文件八维) | 按职责核验真实入口、状态归属、命名和测试，源码与原件有固定身份。 |
| `packages/editor/src/core/map-reference-session.test.ts` | test | 已验证 | [地图命令首模块](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#逐文件八维) | 按职责核验真实入口、状态归属、命名和测试，源码与原件有固定身份。 |
| `packages/editor/src/core/map-structure-commands.test.ts` | test | 已验证 | [地图命令首模块](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#逐文件八维) | 按职责核验真实入口、状态归属、命名和测试，源码与原件有固定身份。 |
| `packages/editor/src/core/map-structure-commands.ts` | product | 已验证 | [地图命令首模块](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#逐文件八维) | 按职责核验真实入口、状态归属、命名和测试，源码与原件有固定身份。 |
| `packages/editor/src/core/stamp-lifecycle.test.ts` | test | 已验证 | [地图命令首模块](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#逐文件八维) | 按职责核验真实入口、状态归属、命名和测试，源码与原件有固定身份。 |
| `packages/editor/src/core/stamp-lifecycle.ts` | product | 已验证 | [地图命令首模块](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#逐文件八维) | 按职责核验真实入口、状态归属、命名和测试，源码与原件有固定身份。 |
| `packages/editor/src/core/__tests__/map-authoring-fixtures.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/core/__tests__/tileset-authoring-project.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/core/__tests__/tileset-reference-project.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/core/map-content-hit.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/core/map-content-hit.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/core/map-lattice-transform.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 复核增量见[测试身份](../cards/QUALITY-FAST-TEST-IDENTITIES-1.md#逐文件核对)。 |
| `packages/editor/src/core/map-lattice-transform.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/core/map-paste-conflicts.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/core/map-reference-hydration.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/core/map-selection.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/core/map-selection.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/core/map-transform.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/core/map-transform.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/core/map-workspace-selection.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/core/stamp-commands.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/core/stamp-commands.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/core/stamp-draft.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/core/stamp-draft.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/core/stamp-group-clipboard.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/core/stamp-group-clipboard.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/core/stamp-group-command.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/core/stamp-group-command.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/core/stamp-group-transform.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/core/stamp-group-transform.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/core/stamp-identity.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/core/stamp-placement.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/core/stamp-placement.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/core/stamp-template-scale.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/core/stamp-template.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/core/stamp-template.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/core/tileset-commands.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/core/tileset-lifecycle.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/core/tileset-metadata.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/core/tileset-references.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/core/tileset-references.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/core/tileset-snapshots.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/ui/MapMode.gesture-lifecycle.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/ui/MapSelectionInspector.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/ui/MapSelectionInspector.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/ui/StampContentEditor.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 增量见[执行表第 186 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#字段提交与排版)。 |
| `packages/editor/src/ui/StampContentEditor.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 增量见[执行表第 185 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#字段提交与排版)。 |
| `packages/editor/src/ui/StampLibraryTab.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/ui/StampLibraryTab.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/ui/StampMiniPreview.lifecycle.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/ui/StampPlacementInspector.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/ui/StampPlacementInspector.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/ui/StampPlacementSelectionInspector.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/ui/StampPlacementSelectionInspector.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/ui/StampPreviewCanvas.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/ui/StampTemplateDialog.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/ui/StampTemplateDialog.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/ui/TilePickerGrid.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/ui/TilesetTab.authoring.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/ui/TilesetTab.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/ui/TilesetTab.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/ui/isometric-map-render.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/ui/isometric-map-render.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/ui/stamp-preview-assets.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-AUTHORING-COMMANDS-1.md#集中窗口逐文件验收) | 逐文件八维、真实调用、原件和承接路径见归档。 |
| `packages/editor/src/ui/MapMode.tsx` | product | 已验证 | [本窗后继复验](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#留审验收) | 复核舞台适应与实际绘制的地图来源，原全文证据复用。 |
| `packages/editor/src/ui/AmbienceScenePreview.tsx` | product | 已验证 | [本窗后继复验](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#留审验收) | 核当前地图和隔离平移，连续换色不写作者状态。 |
| `packages/editor/src/core/startup-entries.ts` | product | 已验证 | [本窗后继复验](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#留审验收) | 保留正式默认入口解析，退役未用内部出口。 |
| `packages/editor/src/core/handle-store.ts` | product | 已验证 | [本窗后继复验](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#留审验收) | 最近项目连接释放，原生浏览器按实际工作流核对。 |
| `packages/editor/src/ui/SceneCanvas.tsx` | product | 已验证 | [本窗后继复验](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#留审验收) | 场景拖动与放置归起始触点，场景及捕获变更释放。 |
| `packages/editor/src/ui/scene-stage.ts` | product | 已验证 | [本窗后继复验](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#留审验收) | 首个 ready 应用当前地图，过时素材读取受原发布边界保护。 增量见[执行表第 254 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#场景预览绘制与控制)。 |
| `packages/editor/src/ui/use-scene-workspace-session.ts` | product | 已验证 | [本窗后继复验](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#留审验收) | 未选中场景的类型和实际 App 恢复分支一致。 |
| `packages/editor/src/__tests__/canvas-stage-test-ports.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/__tests__/current-project-reference-fixture.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/__tests__/react-io-wait.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/__tests__/author-save-fixture.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/__tests__/author-save-store-fixture.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/__tests__/battle-trial-project.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/__tests__/movement-preview-fixture.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/core/__tests__/scene-reference-fixture.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/__tests__/script-preview-fixture.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/__tests__/workspace-record-test-port.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/core/__tests__/zip-archive-reader.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/core/author-disk-baseline.consistency.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/core/author-disk-baseline.pal.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/author-disk-baseline.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/author-project-check.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/author-save-connection.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/core/author-save-connection.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/author-save-copy-batch.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/author-save-plan.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/author-save-plan.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/author-save-prefix.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/author-save-prefix.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/author-save-store.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 复核增量见[测试身份](../cards/QUALITY-FAST-TEST-IDENTITIES-1.md#逐文件核对)。 |
| `packages/editor/src/core/author-save-store.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/blank-project-seed.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/core/clone-seed-files.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/core/clone-seed-files.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/core/current-project-reference-provider.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/core/editor-history-coordinator.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/editor-history-coordinator.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/editor-history-foundations.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/export-zip.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/file-system-access.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/file-system-access.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/open-actions.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/open-local.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/open-local.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/play-workspace.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/play-workspace.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/project-io-admission.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/project-leave-guard.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/project-leave-guard.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/project-open-workflows.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/project-read-admission.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/project-read-lock.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/project-reference-scene-guards.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/project-save-progress.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/project-save-snapshot.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/project-transfer-validation.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/project-zip-export.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/core/save-as-boundaries.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/save-batch-open.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/save-performance.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/save-performance.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/save-read-pool.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/core/save-read-pool.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/scene-command-admission.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/core/scene-commands.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 增量见[执行表第 268 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑命令的撤销和准入)。 |
| `packages/editor/src/core/scene-lifecycle.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/scene-reference-deletion-workflow.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/script-editor-projection.boundaries.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/script-editor-projection.save.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/core/script-editor-projection.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/script-editor-projection.ts` | product | 已验证 | [本窗后继复验](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#留审验收) | 核实体页、场景钩子和战斗字段的实际作者归属，保存重开验证。 |
| `packages/editor/src/core/script-editor.hooks-session.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/script-flow-preview.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/script-flow-preview.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/script-movement-preview.route-boundaries.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/core/script-movement-preview.selection.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/core/seed-assets.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/seed.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/startup-commands.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/startup-configuration.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 增量见[执行表第 279 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑命令的撤销和准入)。 |
| `packages/editor/src/core/workspace-context-boundaries.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/workspace-context.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/workspace-final-boundaries.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/workspace-local-record.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/workspace-open-identity.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/zip.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/zip.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/ui/AmbienceScenePreview.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/ui/AmbienceTab.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/ui/AmbienceTab.tint-preview.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/ui/AmbienceTab.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/ui/AmbienceTintFields.tsx` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/ui/MapMode.catalog-references.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/ui/MapMode.catalog.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/ui/MapMode.layer-editing.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/ui/MapMode.selection-menu.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/ui/MapMode.selection.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/ui/MapMode.stamp-placement-lifecycle.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/ui/MapMode.stamp-placement-selection.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/ui/MapMode.stamp-placement-transforms.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/ui/MapMode.transform-history.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/ui/MapMode.workspace-layout.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/ui/SceneCanvas.authoring.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/ui/SceneCanvas.presentation.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/ui/__tests__/map-workspace-project.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/ui/__tests__/map-workspace-test-host.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/ui/__tests__/scene-stage-project-fixture.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/ui/__tests__/stage-test-coordinates.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/ui/map-workspace-picking.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/ui/map-workspace-selection-render.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/ui/scene-stage.assets.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 增量见[执行表第 255 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#场景预览绘制与控制)。 |
| `packages/editor/src/ui/scene-stage.overlays.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/ui/scene-stage.projection.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/ui/scene-stage.viewport.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/ui/use-editor-project-session.binding.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/ui/use-editor-project-session.incremental-save.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/ui/use-editor-project-session.save-conflicts.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 |
| `packages/editor/src/ui/use-editor-project-session.save-progress.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/ui/use-editor-project-session.ts` | product | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/ui/use-scene-workspace-session.test.tsx` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/tests/project-save-state-route.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 独立承接路径，具体八维和用例去向见归档。 增量见[执行表第 157 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑器可选配置)。 |
| `packages/editor/tests/scene-lifecycle.pal.test.ts` | test | 已验证 | [本窗逐文件证据](../cards/QUALITY-EDITOR-MAP-WORKSPACES-1.md#逐文件验收) | 逐文件八维、实际调用和验证原件见归档。 |
| `packages/editor/src/core/handle-store.connection.test.ts` | test | 已验证 | [本窗后继复验](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#留审验收) | 正常结束、中止和同步创建失败的连接释放。 |
| `packages/editor/src/core/handle-store.persistence.test.ts` | test | 已验证 | [本窗后继复验](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#留审验收) | 当前目录身份、v2 初装配及事务提交回滚。 |
| `packages/editor/src/core/handle-store.locks.test.ts` | test | 已验证 | [本窗后继复验](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#留审验收) | 浏览器锁协议与同 realm 回退的入口、队列及异常。 |
| `packages/editor/src/core/handle-store.permissions.test.ts` | test | 已验证 | [本窗后继复验](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#留审验收) | 按真实调用核 readwrite 手势和已授权的短路。 |
| `packages/editor/src/core/workspace-identity-authorization.test.ts` | test | 已验证 | [本窗后继复验](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#留审验收) | 真实句柄读取、失败 marker 与授权消费的写入合同。 |
| `packages/editor/src/ui/App.scene-page-actions.test.tsx` | test | 已验证 | [本窗后继复验](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#留审验收) | 真实场景控件、可撤销页动作与保存重开。 |
| `packages/editor/src/core/workspace-save-admission.test.ts` | test | 已验证 | [后继存储与保存](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#后继存储与保存) | 写入准入、最后一刻目录／字节变更及实际 PAL／沙盒恢复。 |
| `packages/editor/src/core/save-readback-boundaries.test.ts` | test | 已验证 | [后继存储与保存](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#后继存储与保存) | 原生边界上的恢复接线和完整读回，不模拟身份业务。 |
| `packages/editor/src/core/workspace-capability-lifecycle.test.ts` | test | 已验证 | [后继存储与保存](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#后继存储与保存) | 真实 capability 的登记、失效及中断，复用连接宿主端口。 |
| `packages/editor/src/core/workspace-open-locks.test.ts` | test | 已验证 | [后继存储与保存](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#后继存储与保存) | 真实打开期间的锁顺序、持有和结束回归。 |
| `packages/editor/src/core/project-write-set.test.ts` | test | 已验证 | [后继存储与保存](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#后继存储与保存) | 现行工程的写集、旁车输入和合法／坏资源实际预检及落盘守卫。 |
| `packages/editor/src/core/project-io.ts` | product | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#最近项目恢复与作者文件集) | 文件路径归属、作者顺序、发布与原页恢复经真实入口验证。 |
| `packages/editor/src/core/pal-save-identity.test.ts` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#最近项目恢复与作者文件集) | 真实最近项目连接下验证 PAL 目标、两次保存及指纹内外漂移。 |
| `packages/editor/src/core/project-io.author-data.test.ts` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#最近项目恢复与作者文件集) | 五条绑定保存、重命名、另存为及有序表实际回归。 |
| `packages/editor/src/core/project-author-tables.test.ts` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#最近项目恢复与作者文件集) | 项目作者表、图章、试打设置和原序投影。 |
| `packages/editor/src/core/project-file-diff.test.ts` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#最近项目恢复与作者文件集) | 标识和值变更、原文文件和同长异字节的输出比较。 |
| `packages/editor/src/core/project-save-commit.test.ts` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#最近项目恢复与作者文件集) | 保存标记、阶段、回读、停止、原页和恢复。 |
| `packages/editor/src/core/battle-simulator-commands.ts` | product | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#战斗试打预览旁车与项目回环) | 真实历史和当前预设依赖确认。 |
| `packages/editor/src/core/battle-simulator-library.ts` | product | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#战斗试打预览旁车与项目回环) | 草案解析、真实入口导入及共用路径占用校验。 |
| `packages/editor/src/core/battle-simulator-state.ts` | product | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#战斗试打预览旁车与项目回环) | 主工作台派生按记录归属收集问题，保留真实运行校验。 |
| `packages/editor/src/core/battle-simulator-library.test.ts` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#战斗试打预览旁车与项目回环) | 当前解析、预设找不到与真实源错误判别。 |
| `packages/editor/src/core/__tests__/battle-simulator-fixture.ts` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#战斗试打预览旁车与项目回环) | 保留合法作者草案工厂，实际战斗准入另证。 |
| `packages/editor/src/core/script-preview-library.ts` | product | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#战斗试打预览旁车与项目回环) | 预览绑定、条件投影与现行旁车路径契约。 |
| `packages/editor/src/core/battle-trial-launch.ts` | product | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#战斗试打预览旁车与项目回环) | 双端独立试打协议、重试、取消与 ACK 质量核验。 |
| `packages/editor/src/ui/use-battle-trial-session.ts` | product | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#战斗试打预览旁车与项目回环) | 真实会话及卸载会结束独占试打。 |
| `packages/editor/src/core/project-io.test.ts` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#战斗试打预览旁车与项目回环) | 真实 shop 操作后的重开及场景清单输出。 |
| `packages/editor/src/core/project-sidecar-path.ts` | product | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#战斗试打预览旁车与项目回环) | 共用两种当前作者旁车的路径归属。 |
| `packages/editor/src/core/battle-simulator-commands.test.ts` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#战斗试打预览旁车与项目回环) | 预设命令、编辑历史和依赖确认。 |
| `packages/editor/src/core/battle-simulator-state.test.ts` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#战斗试打预览旁车与项目回环) | 真实试打验证与工作台的派生草案、问题。 |
| `packages/editor/src/core/project-author-roundtrip.test.ts` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#战斗试打预览旁车与项目回环) | 真实作者脚本、地图与序列化回环。 |
| `packages/editor/src/core/editor-sidecar-persistence.test.ts` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#战斗试打预览旁车与项目回环) | 旁车保存、初始化、字节原样复制及任务恢复。 |
| `packages/editor/src/ui/use-battle-trial-session.transport.test.tsx` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#战斗试打预览旁车与项目回环) | 真实挂载和窗口端口，新增 ACK 判别力。 |
| `packages/editor/src/play.ts` | product | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#作者引用派生诊断和试玩) | 本地请求异常进入同源启动错误页，未开始读取项目。 |
| `packages/editor/src/play.permission-error.test.ts` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#作者引用派生诊断和试玩) | 真实授权接口拒绝、终结 UI 和未打开项目。 |
| `packages/editor/src/core/editor-asset-references.ts` | product | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#作者引用派生诊断和试玩) | 真实编辑与诊断共用作者引用输入。 |
| `packages/editor/src/core/editor-asset-references.test.ts` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#作者引用派生诊断和试玩) | 合法作者状态下按当前引用归属与报错。 |
| `packages/editor/src/core/entity-address-references.ts` | product | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#作者引用派生诊断和试玩) | 原始实体地址和缺失校验，删除由正式索引持有。 |
| `packages/editor/src/core/entity-address-references.test.ts` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#作者引用派生诊断和试玩) | 真实引用索引、删除守卫和合法项目重开。 |
| `packages/editor/src/core/script-reference-catalog.ts` | product | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#作者引用派生诊断和试玩) | 当前作者可选脚本，裁掉私有旧读路径。 |
| `packages/editor/src/core/script-reference-catalog.test.ts` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#作者引用派生诊断和试玩) | 合法标签、稳定排序、缺失和原位置。 |
| `packages/editor/src/core/script-preview-library.test.ts` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#作者引用派生诊断和试玩) | 真实投影、删除和精确边界诊断。 |
| `packages/editor/src/core/entity-placement.ts` | product | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#作者引用派生诊断和试玩) | 主投影和脚本作者态成对提交，核单位和默认。 |
| `packages/editor/src/core/editor-derived-contract.ts` | product | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#作者引用派生诊断和试玩) | Worker 和 UI 共享版本与消息合同。 |
| `packages/editor/src/core/editor-derived-core.ts` | product | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#作者引用派生诊断和试玩) | 正式派生数据与负例，基版与异常失败闭合。 |
| `packages/editor/src/core/editor-derived.worker.ts` | product | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#作者引用派生诊断和试玩) | Vite 唯一专用入口及运行核复验。 |
| `packages/editor/src/core/editor-derived-store.ts` | product | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#作者引用派生诊断和试玩) | 按当前版本发布，复核失败与卸载。 |
| `packages/editor/src/core/editor-derived-store.test.ts` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#作者引用派生诊断和试玩) | 真实会话与采样队列，分离语义扫描和保存门。 |
| `packages/editor/src/core/editor-derived-diagnostics.test.ts` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#作者引用派生诊断和试玩) | 正反诊断、同步对照和保存门按当前状态。 |
| `packages/editor/src/core/__tests__/editor-derived-worker-test-port.ts` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#作者引用派生诊断和试玩) | 共享受控 Worker 与正式运行核冷对照。 |
| `packages/editor/src/core/battle-data-references.ts` | product | 已验证 | [本窗逐文件复查](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#战斗数据人物与作者命令引用) | 静态战斗数据与正式命令、统一引用索引分别持有各自合同。 |
| `packages/editor/src/core/battle-data-references.test.ts` | test | 已验证 | [本窗逐文件复查](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#战斗数据人物与作者命令引用) | 正式工程和保存门承接扫描、重复敌槽和条件性范围。 |
| `packages/editor/src/core/battle-data-delete-commands.test.ts` | test | 已验证 | [本窗逐文件复查](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#战斗数据人物与作者命令引用) | 正式索引核阻断、随删、自引、撤销和异常不落历史。 |
| `packages/editor/src/core/actor-references.ts` | product | 已验证 | [本窗逐文件复查](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#战斗数据人物与作者命令引用) | 静态人物和立绘定位的不同调用，删除策略归统一索引。 |
| `packages/editor/src/core/actor-references.test.ts` | test | 已验证 | [本窗逐文件复查](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#战斗数据人物与作者命令引用) | 真实作者和运行态的精确位置、正式删除及恢复。 |
| `packages/editor/src/core/actor-portrait-reference-projection.test.ts` | test | 已验证 | [本窗逐文件复查](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#战斗数据人物与作者命令引用) | 新承接现行共享和敌人立绘定位，经实际保存门。 |
| `packages/editor/src/core/canonical-command-references.test.ts` | test | 已验证 | [本窗逐文件复查](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#战斗数据人物与作者命令引用) | 新承接正式索引的落点和共享脚本定位。 |
| `packages/editor/scripts/battle-trial-entry.test.ts` | test | 已验证 | [本窗逐文件复查](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#试玩入口与会话) | 正式试玩页、取消和迟到结果，真实通信端口。 |
| `packages/editor/scripts/battle-trial-launch.test.ts` | test | 已验证 | [本窗逐文件复查](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#试玩入口与会话) | 隔离协议、来源、ACK 和版本复验。 |
| `packages/editor/src/play.test.ts` | test | 已验证 | [本窗逐文件复查](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#试玩入口与会话) | 实际普通试玩页权限、身份、路径和失败。 |
| `packages/editor/src/__tests__/play-page-fixture.ts` | test | 已验证 | [本窗逐文件复查](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#试玩入口与会话) | 新承接真实 HTML，只有相符且断言的预期日志附归因。 |
| `packages/editor/src/core/world-variable-references.test.ts` | test | 已验证 | [本窗逐文件复查](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#作者世界变量) | 当前作者命令引用、类型与读写诊断合同。 |
| `packages/editor/src/core/ui-review-samples.ts` | product | 已验证 | [本窗逐文件复查](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#作者世界变量) | 现行 sandbox 样例选入，来源和作者内容归属。 |
| `packages/editor/src/core/ui-review-samples.test.ts` | test | 已验证 | [本窗逐文件复查](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#作者世界变量) | 合格样例、现行访客、幂等与无图块合同。 |
| `packages/editor/src/ui/EntityPageAnimationEditor.tsx` | product | 已验证 | [本窗逐文件复查](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#实体动作朝向和目标) | 正式属性网格与绑定，按稳定页处理草稿和提交。 |
| `packages/editor/src/ui/EntityPageAnimationEditor.test.tsx` | test | 已验证 | [本窗逐文件复查](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#实体动作朝向和目标) | 统一正式交互测试、异源绑定、切页相位及关闭。 |
| `packages/editor/src/ui/EntityFacingHelp.tsx` | product | 已验证 | [本窗逐文件复查](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#实体动作朝向和目标) | 真实等距朝向，生产 App 及共用表单入口。 |
| `packages/editor/src/ui/EntityStateSelect.tsx` | product | 已验证 | [本窗逐文件复查](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#实体动作朝向和目标) | 作者整数状态与正数阻挡合同，原值不抢写。 |
| `packages/editor/src/ui/ScriptEditor.entity-target-labels.test.tsx` | test | 已验证 | [本窗逐文件复查](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#实体动作朝向和目标) | 重命名后继，当前壳同名显示及真实地址提交。 |
| `packages/editor/src/core/world-variable-references.ts` | product | 已验证 | [本窗逐文件复查](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#作者世界变量) | 现行作者命令访客及实际登记校验，正式保存反例已恢复。 |
| `packages/editor/src/core/world-variable-save-diagnostics.test.ts` | test | 已验证 | [本窗逐文件复查](../cards/QUALITY-EDITOR-PROJECT-AUTHORING-1.md#作者世界变量) | 新承接正式保存合同，缺登记与合法同名均真实可判别。 |
| `packages/editor/scripts/benchmark-derived-reference-index.mts` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#快照查询与基准) | 原路径验证保留。读域、八维和真实调用见逐文件归档。 |
| `packages/editor/scripts/reference-index-benchmark.ts` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#快照查询与基准) | 承接实际职责。独立核输入、调用和判别力，未计原文件数。 |
| `packages/editor/src/core/__tests__/blank-command-project.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#引用适配与命令夹具) | 承接实际职责。独立核输入、调用和判别力，未计原文件数。 |
| `packages/editor/src/core/__tests__/enemy-command-project.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#引用适配与命令夹具) | 承接实际职责。独立核输入、调用和判别力，未计原文件数。 |
| `packages/editor/src/core/__tests__/shared-sprite-fixtures.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#引用适配与命令夹具) | 承接实际职责。独立核输入、调用和判别力，未计原文件数。 |
| `packages/editor/src/core/enemy-team-deletion-guards.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#引用适配与命令夹具) | 承接实际职责。独立核输入、调用和判别力，未计原文件数。 |
| `packages/editor/src/core/item-acquisition-authoring.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#商店炼化与取物工作台) | 原路径验证保留。读域、八维和真实调用见逐文件归档。 |
| `packages/editor/src/core/item-authoring-workflows.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#商店炼化与取物工作台) | 原路径验证保留。读域、八维和真实调用见逐文件归档。 |
| `packages/editor/src/core/item-data-references.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#物品引用切片) | 承接实际职责。独立核输入、调用和判别力，未计原文件数。 |
| `packages/editor/src/core/item-references.ts` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#物品引用切片) | 原路径验证保留。读域、八维和真实调用见逐文件归档。 |
| `packages/editor/src/core/item-script-references.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#物品引用切片) | 承接实际职责。独立核输入、调用和判别力，未计原文件数。 |
| `packages/editor/src/core/project-author-reference-locations.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#引用适配与命令夹具) | 承接实际职责。独立核输入、调用和判别力，未计原文件数。 |
| `packages/editor/src/core/project-readonly-reference-locations.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#引用适配与命令夹具) | 承接实际职责。独立核输入、调用和判别力，未计原文件数。 |
| `packages/editor/src/core/project-reference-adapters.ts` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#引用适配与命令夹具) | 原路径验证保留。读域、八维和真实调用见逐文件归档。 |
| `packages/editor/src/core/project-reference-index.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#快照查询与基准) | 承接实际职责。独立核输入、调用和判别力，未计原文件数。 |
| `packages/editor/src/core/project-reference-large-stock.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#快照查询与基准) | 承接实际职责。独立核输入、调用和判别力，未计原文件数。 |
| `packages/editor/src/core/project-reference-snapshot.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#快照查询与基准) | 承接实际职责。独立核输入、调用和判别力，未计原文件数。 |
| `packages/editor/src/core/project-reference.ts` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#快照查询与基准) | 原路径验证保留。读域、八维和真实调用见逐文件归档。 |
| `packages/editor/src/ui/DataMode.battle-routing.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#数据页与物品效果) | 承接实际职责。独立核输入、调用和判别力，未计原文件数。 |
| `packages/editor/src/ui/DataMode.item-alchemy.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#商店炼化与取物工作台) | 原路径验证保留。读域、八维和真实调用见逐文件归档。 |
| `packages/editor/src/ui/DataMode.resource-routing.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#数据页与物品效果) | 承接实际职责。独立核输入、调用和判别力，未计原文件数。 |
| `packages/editor/src/ui/DataMode.script-routing.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#数据页与物品效果) | 承接实际职责。独立核输入、调用和判别力，未计原文件数。 |
| `packages/editor/src/ui/DataMode.tsx` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#数据页与物品效果) | 原路径验证保留。读域、八维和真实调用见逐文件归档。 增量见[执行表第 307 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#指令手册与作者表单)。 |
| `packages/editor/src/ui/ItemAcquisitionEditor.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#商店炼化与取物工作台) | 原路径验证保留。读域、八维和真实调用见逐文件归档。 增量见[执行表第 144 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#设计系统登记)。 |
| `packages/editor/src/ui/ItemAcquisitionEditor.tsx` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#商店炼化与取物工作台) | 原路径验证保留。读域、八维和真实调用见逐文件归档。 增量见[执行表第 143 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#设计系统登记)。 |
| `packages/editor/src/ui/ItemAlchemyEditors.tsx` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#商店炼化与取物工作台) | 原路径验证保留。读域、八维和真实调用见逐文件归档。 |
| `packages/editor/src/ui/ItemAlchemyTab.recipe-editing.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#商店炼化与取物工作台) | 承接实际职责。独立核输入、调用和判别力，未计原文件数。 |
| `packages/editor/src/ui/ItemAlchemyTab.reference-state.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#商店炼化与取物工作台) | 承接实际职责。独立核输入、调用和判别力，未计原文件数。 |
| `packages/editor/src/ui/ItemAlchemyTab.reward-tiers.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#商店炼化与取物工作台) | 承接实际职责。独立核输入、调用和判别力，未计原文件数。 |
| `packages/editor/src/ui/ItemAlchemyTab.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#商店炼化与取物工作台) | 原路径验证保留。读域、八维和真实调用见逐文件归档。 |
| `packages/editor/src/ui/ItemAlchemyTab.tsx` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#商店炼化与取物工作台) | 原路径验证保留。读域、八维和真实调用见逐文件归档。 |
| `packages/editor/src/ui/ItemTab.capability-lifecycle.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#数据页与物品效果) | 承接实际职责。独立核输入、调用和判别力，未计原文件数。 |
| `packages/editor/src/ui/ItemTab.equipment-defaults.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#数据页与物品效果) | 承接实际职责。独立核输入、调用和判别力，未计原文件数。 |
| `packages/editor/src/ui/ItemTab.private-script-authoring.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#数据页与物品效果) | 承接实际职责。独立核输入、调用和判别力，未计原文件数。 |
| `packages/editor/src/ui/ItemTab.reference-forms.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#数据页与物品效果) | 承接实际职责。独立核输入、调用和判别力，未计原文件数。 |
| `packages/editor/src/ui/ItemTab.icon-import.test.tsx` | test | 已验证 | [物品工作台留审](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#物品工作台留审) | 真 PNG、迟到摘要控制、撤销与重做，独立承接。 |
| `packages/editor/src/ui/ItemTab.tsx` | product | 已验证 | [物品工作台留审](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#物品工作台留审) | 图标提交权、历史及开战表单已由真实作者入口闭合。 |
| `packages/editor/src/ui/ItemTab.use-summary.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#数据页与物品效果) | 承接实际职责。独立核输入、调用和判别力，未计原文件数。 |
| `packages/editor/src/ui/ItemUseEffectEditor.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#数据页与物品效果) | 原路径验证保留。读域、八维和真实调用见逐文件归档。 |
| `packages/editor/src/ui/ItemUseEffectEditor.throw-authoring.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#数据页与物品效果) | 承接实际职责。独立核输入、调用和判别力，未计原文件数。 |
| `packages/editor/src/ui/ItemUseEffectEditor.tsx` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#数据页与物品效果) | 原路径验证保留。读域、八维和真实调用见逐文件归档。 |
| `packages/editor/src/ui/ItemUseEffectEditor.use-authoring.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#数据页与物品效果) | 承接实际职责。独立核输入、调用和判别力，未计原文件数。 |
| `packages/editor/src/ui/ShopTab.lifecycle.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#商店炼化与取物工作台) | 承接实际职责。独立核输入、调用和判别力，未计原文件数。 |
| `packages/editor/src/ui/ShopTab.stock.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#商店炼化与取物工作台) | 承接实际职责。独立核输入、调用和判别力，未计原文件数。 |
| `packages/editor/src/ui/ShopTab.tsx` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#商店炼化与取物工作台) | 原路径验证保留。读域、八维和真实调用见逐文件归档。 增量见[执行表第 225 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#世界变量和开局选择)。 |
| `packages/editor/src/ui/__tests__/alchemy-workbench-fixture.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#商店炼化与取物工作台) | 承接实际职责。独立核输入、调用和判别力，未计原文件数。 |
| `packages/editor/src/ui/__tests__/data-mode-fixture.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#数据页与物品效果) | 承接实际职责。独立核输入、调用和判别力，未计原文件数。 |
| `packages/editor/src/ui/__tests__/item-authoring-project.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#数据页与物品效果) | 承接实际职责。独立核输入、调用和判别力，未计原文件数。 |
| `packages/editor/src/ui/__tests__/item-authoring-workbench.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#数据页与物品效果) | 承接实际职责。独立核输入、调用和判别力，未计原文件数。 |
| `packages/editor/src/ui/__tests__/shop-workbench-fixture.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-REFERENCE-INDEX-1.md#商店炼化与取物工作台) | 承接实际职责。独立核输入、调用和判别力，未计原文件数。 |
| `packages/editor/src/ui/EffectEditorCard.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#敌队毒效果共用测试工具) | 共享效果卡真实 DOM、焦点与播报；硬件宿主归还。 |
| `packages/editor/src/ui/EnemyTeamTab.tsx` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#敌队毒效果共用测试工具) | 五槽、唯一标签索引、实时删除与当前作者合同。 |
| `packages/editor/src/ui/EnemyTeamTab.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#敌队毒效果共用测试工具) | 正式工程、当前引用与真正撤销。 |
| `packages/editor/src/ui/PoisonTab.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#敌队毒效果共用测试工具) | 当前正式装载、关系引用、字段与删除行为。 |
| `packages/editor/src/ui/EnemyTeamTab.authoring.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#敌队毒效果共用测试工具) | 预制写入与宿主导航，接替路径。 |
| `packages/editor/src/ui/EnemyTab.navigation.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#敌队毒效果共用测试工具) | 正式数据路由复验未解析深链，接替路径。 |
| `packages/editor/src/ui/PoisonTab.tick-authoring.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#敌队毒效果共用测试工具) | 真实写入、重开、撤销及作者输入反例。 |
| `packages/editor/src/ui/__tests__/poison-authoring-project.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#敌队毒效果共用测试工具) | 正当 seed、实际 loader 与 writer 夹具。 |
| `packages/editor/src/ui/PoisonTab.tsx` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#敌队毒效果共用测试工具) | 奖励旁白事务和实际数字输入域均经正式红绿。 |
| `packages/editor/src/ui/BattleTrialDialog.tsx` | product | 已验证 | [试打对话框](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#试打对话框生命周期) | 启动结果限于当前对话框。 |
| `packages/editor/src/ui/BattleTrialDialog.lifecycle.test.tsx` | test | 已验证 | [试打对话框](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#试打对话框生命周期) | 正式试打方案和真实窗口状态，接替路径。 |
| `packages/editor/src/ui/CasualtyEditor.tsx` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#伤亡脚本与试打装配) | 样式、行序和删行维护实际作者续接，撤销完整恢复。 |
| `packages/editor/src/ui/CasualtyEditor.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#伤亡脚本与试打装配) | 合法角色状态，核保存、排序、撤销、肖像和草稿。 |
| `packages/editor/src/ui/EffectEditorCard.tsx` | product | 保留 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#伤亡脚本与试打装配) | 共享效果呈现与同步删除焦点，域提交由各工作台持有。 |
| `packages/editor/src/ui/BattleSimulatorForms.tsx` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#伤亡脚本与试打装配) | 收窄作者上下文，共用每页实际目录投影。 |
| `packages/editor/src/ui/BattleSimulatorWorkbench.tsx` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#伤亡脚本与试打装配) | 试打计划状态与作者命令分工，目录复用当前问题索引。 |
| `packages/editor/scripts/battle-simulator-ui.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#伤亡脚本与试打装配) | 正式作者工程及模态、列表和持久计划语义。 |
| `packages/editor/scripts/pal-simulator-presets.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#伤亡脚本与试打装配) | PAL 预设走当前作者命令，实测写入、重开和撤销。 |
| `packages/editor/src/ui/hostile-victory-options.ts` | product | 保留 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#伤亡脚本与试打装配) | 保留 App 与项目工作台共用的返回演出选项。 |
| `packages/editor/src/ui/enemy-defeated-events.ts` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#击败事件展示与奖励编辑) | 现行作者事件的解释和投影；核心奖励编辑已分离。 |
| `packages/editor/src/ui/enemy-defeated-events.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#击败事件展示与奖励编辑) | 分支终止、引用和顺序使用现行作者结构与独立预期。 |
| `packages/editor/src/ui/enemy-defeated-events.pal.test.mjs` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#击败事件展示与奖励编辑) | 实际 PAL 样本和双敌槽，保留四种概率与真实结果。 |
| `packages/editor/src/ui/enemy-defeated-conditions.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#击败事件展示与奖励编辑) | 接替条件展示，精确核实际路径、标签及引用异常。 |
| `packages/editor/src/core/enemy-defeated-item-reward.ts` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#击败事件展示与奖励编辑) | 由敌人工作台调用的纯作者奖励解析与替换。 |
| `packages/editor/src/core/enemy-defeated-item-reward.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#击败事件展示与奖励编辑) | 合法作者形状、区间保真和失败分支合同，承接旧专测。 |
| `packages/editor/src/ui/EnemyTab.tsx` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#敌人目录行动规则与战斗字段) | 目录和写入权边界明确，行动字段按作者范围验证。 |
| `packages/editor/src/ui/EnemyTab.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#敌人目录行动规则与战斗字段) | 真实当前工程、解码在途回归和引用事务。 |
| `packages/editor/src/ui/EnemyAiRuleRow.tsx` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#敌人目录行动规则与战斗字段) | 类型选择、数值域和允许的动作只管理一条作者规则。 |
| `packages/editor/src/ui/EnemyTab.ai.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#敌人目录行动规则与战斗字段) | 正式行动规则输入、目标引用和历史。 |
| `packages/editor/src/ui/EnemyTab.authoring.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#敌人目录行动规则与战斗字段) | 正式工作台预制、物品、音效和奖励编辑。 |
| `packages/editor/src/ui/__tests__/enemy-authoring-project.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#敌人目录行动规则与战斗字段) | 生产 loader、实际命令播种和真资源注册。 |
| `packages/editor/src/ui/__tests__/enemy-authoring-workbench.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#敌人目录行动规则与战斗字段) | 真实会话订阅与导航回灌保留，宿主采集关联结果。 |
| `packages/editor/src/ui/SkillTab.tsx` | product | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#技能作者字段与施法分支) | 现行作者限制、分支失败和实际帧资源。 |
| `packages/editor/src/ui/SkillTab.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#技能作者字段与施法分支) | 目录、动画、真实保存和两类帧预览。 |
| `packages/editor/src/ui/SkillTab.authoring.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#技能作者字段与施法分支) | 接续真实目录、引用、创建与获准错误边界。 |
| `packages/editor/src/ui/SkillTab.effect-authoring.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#技能作者字段与施法分支) | 接续当前基础、分支与作者效果字段。 [合法起点与编辑反例](../cards/QUALITY-PAL-REIMPORT-1.md#本批验收)。 |
| `packages/editor/src/ui/ItemTab.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#物品主专测与作者脚本) | 正式资源与目录状态，旧跨职责合同分流。 |
| `packages/editor/src/ui/ItemTab.references.test.tsx` | test | 已验证 | [逐文件证据](../cards/QUALITY-EDITOR-DATA-WORKBENCHES-1.md#物品主专测与作者脚本) | 引用时序、真实确认和场景落点的后继专测。 |
| `packages/editor/src/__tests__/packaged-soundfont.ts` | fixture | 已验证 | [角色和脚本表单治理](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收) | 实际职责、八维、原路径和测试承接见本窗证据。 |
| `packages/editor/src/core/author-command-edit.boundaries.test.ts` | test | 已验证 | [角色和脚本表单治理](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收) | 实际职责、八维、原路径和测试承接见本窗证据。 |
| `packages/editor/src/core/author-command-edit.test.ts` | test | 已验证 | [角色和脚本表单治理](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收) | 实际职责、八维、原路径和测试承接见本窗证据。 |
| `packages/editor/src/core/author-command-edit.ts` | product | 已验证 | [角色和脚本表单治理](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收) | 实际职责、八维、原路径和测试承接见本窗证据。 |
| `packages/editor/src/ui/ActorMode.appearance.test.tsx` | test | 已验证 | [角色和脚本表单治理](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收) | 实际职责、八维、原路径和测试承接见本窗证据。 |
| `packages/editor/src/ui/ActorMode.battler-setup.test.tsx` | test | 已验证 | [角色和脚本表单治理](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收) | 实际职责、八维、原路径和测试承接见本窗证据。 |
| `packages/editor/src/ui/ActorMode.catalog.test.tsx` | test | 已验证 | [角色和脚本表单治理](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收) | 实际职责、八维、原路径和测试承接见本窗证据。 |
| `packages/editor/src/ui/ActorMode.references.test.tsx` | test | 已验证 | [角色和脚本表单治理](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收) | 实际职责、八维、原路径和测试承接见本窗证据。 |
| `packages/editor/src/ui/CommandForm.acquisition-dialogue.test.tsx` | test | 已验证 | [角色和脚本表单治理](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收) | 实际职责、八维、原路径和测试承接见本窗证据。 |
| `packages/editor/src/ui/CommandForm.actor-appearance.test.tsx` | test | 已验证 | [角色和脚本表单治理](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收) | 实际职责、八维、原路径和测试承接见本窗证据。 |
| `packages/editor/src/ui/CommandForm.actor-conditions.test.tsx` | test | 已验证 | [角色和脚本表单治理](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收) | 实际职责、八维、原路径和测试承接见本窗证据。 |
| `packages/editor/src/ui/CommandForm.dialogue-cue.test.tsx` | test | 已验证 | [角色和脚本表单治理](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收) | 实际职责、八维、原路径和测试承接见本窗证据。 |
| `packages/editor/src/ui/CommandForm.dialogue-portraits.test.tsx` | test | 已验证 | [角色和脚本表单治理](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收) | 实际职责、八维、原路径和测试承接见本窗证据。 |
| `packages/editor/src/ui/CommandForm.dialogue-rows.test.tsx` | test | 已验证 | [角色和脚本表单治理](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收) | 实际职责、八维、原路径和测试承接见本窗证据。 |
| `packages/editor/src/ui/CommandForm.party-composition.test.tsx` | test | 已验证 | [角色和脚本表单治理](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收) | 实际职责、八维、原路径和测试承接见本窗证据。 |
| `packages/editor/src/ui/CommandForm.resource-commands.test.tsx` | test | 已验证 | [角色和脚本表单治理](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收) | 实际职责、八维、原路径和测试承接见本窗证据。 |
| `packages/editor/src/ui/CommandForm.scene-destination.test.tsx` | test | 已验证 | [角色和脚本表单治理](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收) | 实际职责、八维、原路径和测试承接见本窗证据。 增量见[执行表第 303 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#指令手册与作者表单)。 |
| `packages/editor/src/ui/CommandForm.scene-motion.test.tsx` | test | 已验证 | [角色和脚本表单治理](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收) | 实际职责、八维、原路径和测试承接见本窗证据。 |
| `packages/editor/src/ui/CommandForm.scene-orchestration.test.tsx` | test | 已验证 | [角色和脚本表单治理](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收) | 实际职责、八维、原路径和测试承接见本窗证据。 |
| `packages/editor/src/ui/CommandForm.tsx` | product | 已验证 | [本窗逐文件验收](../cards/QUALITY-EDITOR-SCRIPT-FORMS-1.md#逐文件验收) | 逐文件八维及旧合同去向见本窗复验归档。 增量见[执行表第 304 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#指令手册与作者表单)。 |
| `packages/editor/src/ui/CommandForm.world-state.test.tsx` | test | 已验证 | [角色和脚本表单治理](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收) | 实际职责、八维、原路径和测试承接见本窗证据。 |
| `packages/editor/src/ui/ScriptEditor.battle-properties.test.tsx` | test | 已验证 | [角色和脚本表单治理](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收) | 实际职责、八维、原路径和测试承接见本窗证据。 |
| `packages/editor/src/ui/ScriptEditor.command-insertion.test.tsx` | test | 已验证 | [角色和脚本表单治理](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收) | 实际职责、八维、原路径和测试承接见本窗证据。 增量见[执行表第 195 行](../cards/QUALITY-PAL-REIMPORT-1.md#指令与预览)。 |
| `packages/editor/src/ui/ScriptEditor.conditions.test.tsx` | test | 已验证 | [角色和脚本表单治理](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收) | 实际职责、八维、原路径和测试承接见本窗证据。 |
| `packages/editor/src/ui/ScriptEditor.entity-properties.test.tsx` | test | 已验证 | [角色和脚本表单治理](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收) | 实际职责、八维、原路径和测试承接见本窗证据。 增量见[执行表第 214 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#场景和实体脚本方案)。 增量见[执行表第 197 行](../cards/QUALITY-PAL-REIMPORT-1.md#指令与预览)。 |
| `packages/editor/src/ui/ScriptEditor.frame-animation.test.tsx` | test | 已验证 | [角色和脚本表单治理](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收) | 实际职责、八维、原路径和测试承接见本窗证据。 |
| `packages/editor/src/ui/ScriptEditor.interaction-boundaries.test.tsx` | test | 已验证 | [角色和脚本表单治理](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收) | 实际职责、八维、原路径和测试承接见本窗证据。 |
| `packages/editor/src/ui/ScriptEditor.scene-properties.test.tsx` | test | 已验证 | [角色和脚本表单治理](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收) | 实际职责、八维、原路径和测试承接见本窗证据。 |
| `packages/editor/src/ui/ScriptEditor.script-self-binding.test.tsx` | test | 已验证 | [角色和脚本表单治理](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收) | 实际职责、八维、原路径和测试承接见本窗证据。 增量见[执行表第 311 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#指令插入与步骤编辑)。 |
| `packages/editor/src/ui/ScriptEditor.step-transitions.test.tsx` | test | 已验证 | [角色和脚本表单治理](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收) | 实际职责、八维、原路径和测试承接见本窗证据。 |
| `packages/editor/src/ui/ScriptEditor.summaries.test.ts` | test | 已验证 | [角色和脚本表单治理](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收) | 实际职责、八维、原路径和测试承接见本窗证据。 增量见[执行表第 137 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#作者指令摘要)。 |
| `packages/editor/src/ui/__tests__/actor-workbench-fixture.tsx` | fixture | 已验证 | [角色和脚本表单治理](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收) | 实际职责、八维、原路径和测试承接见本窗证据。 |
| `packages/editor/src/ui/__tests__/script-command-dialog-fixture.ts` | fixture | 已验证 | [角色和脚本表单治理](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收) | 实际职责、八维、原路径和测试承接见本窗证据。 增量见[执行表第 200 行](../cards/QUALITY-PAL-REIMPORT-1.md#指令与预览)。 |
| `packages/editor/src/ui/__tests__/script-command-project-assets.ts` | fixture | 已验证 | [角色和脚本表单治理](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收) | 实际职责、八维、原路径和测试承接见本窗证据。 |
| `packages/editor/src/ui/actor-condition-command-fields.tsx` | product | 已验证 | [角色和脚本表单治理](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收) | 实际职责、八维、原路径和测试承接见本窗证据。 |
| `packages/editor/src/ui/command-form-actor.tsx` | product | 已验证 | [本窗逐文件验收](../cards/QUALITY-EDITOR-SCRIPT-FORMS-1.md#逐文件验收) | 逐文件八维及旧合同去向见本窗复验归档。 |
| `packages/editor/src/ui/command-form-contract.test.ts` | test | 已验证 | [角色和脚本表单治理](../cards/QUALITY-EDITOR-CHARACTER-COMMAND-FORMS-1.md#逐文件验收) | 实际职责、八维、原路径和测试承接见本窗证据。 |
| `packages/editor/src/ui/command-form-contract.ts` | product | 已验证 | [本窗逐文件验收](../cards/QUALITY-EDITOR-SCRIPT-FORMS-1.md#逐文件验收) | 逐文件八维及旧合同去向见本窗复验归档。 增量见[执行表第 305 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#指令手册与作者表单)。 |
| `packages/editor/src/ui/command-form-control.tsx` | product | 已验证 | [本窗逐文件验收](../cards/QUALITY-EDITOR-SCRIPT-FORMS-1.md#逐文件验收) | 逐文件八维及旧合同去向见本窗复验归档。 |
| `packages/editor/src/ui/command-form-controls.tsx` | product | 已验证 | [本窗逐文件验收](../cards/QUALITY-EDITOR-SCRIPT-FORMS-1.md#逐文件验收) | 逐文件八维及旧合同去向见本窗复验归档。 增量见[执行表第 306 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#指令手册与作者表单)。 |
| `packages/editor/src/ui/command-form-dialogue.tsx` | product | 已验证 | [本窗逐文件验收](../cards/QUALITY-EDITOR-SCRIPT-FORMS-1.md#逐文件验收) | 逐文件八维及旧合同去向见本窗复验归档。 |
| `packages/editor/src/ui/SharedScriptTab.tsx` | product | 已验证 | [本窗逐文件验收](../cards/QUALITY-EDITOR-SCRIPT-FORMS-1.md#逐文件验收) | 逐文件八维及旧合同去向见本窗复验归档。 增量见[执行表第 138 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#作者指令摘要)。 |
| `packages/editor/src/ui/SharedScriptTab.test.tsx` | test | 已验证 | [本窗逐文件验收](../cards/QUALITY-EDITOR-SCRIPT-FORMS-1.md#逐文件验收) | 逐文件八维及旧合同去向见本窗复验归档。 |
| `packages/editor/src/core/script-editor.ts` | product | 已验证 | [本窗逐文件验收](../cards/QUALITY-EDITOR-SCRIPT-SESSIONS-1.md#逐文件验收) | 作者命令写入、真实登记、引用保护及撤销。五个无生产调用命令退役。 增量见[执行表第 212 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#场景和实体脚本方案)。 |
| `packages/editor/src/core/script-movement-preview.ts` | product | 已验证 | [本窗逐文件验收](../cards/QUALITY-EDITOR-SCRIPT-SESSIONS-1.md#逐文件验收) | 按实际像素转换采集确定时间线位移。Chrome 核两种宽度与实际播放。 |
| `packages/editor/src/core/script-movement-preview.test.ts` | test | 已验证 | [本窗逐文件验收](../cards/QUALITY-EDITOR-SCRIPT-FORMS-1.md#逐文件验收) | 逐文件八维及旧合同去向见本窗复验归档。 |
| `packages/editor/src/core/script-editor.validation.test.ts` | test | 已验证 | [本窗逐文件验收](../cards/QUALITY-EDITOR-SCRIPT-FORMS-1.md#逐文件验收) | 逐文件八维及旧合同去向见本窗复验归档。 |
| `packages/editor/src/core/script-editor.references.test.ts` | test | 已验证 | [本窗逐文件验收](../cards/QUALITY-EDITOR-SCRIPT-FORMS-1.md#逐文件验收) | 逐文件八维及旧合同去向见本窗复验归档。 |
| `packages/editor/src/core/script-editor.shared-script-commands.test.ts` | test | 已验证 | [本窗逐文件验收](../cards/QUALITY-EDITOR-SCRIPT-FORMS-1.md#逐文件验收) | 逐文件八维及旧合同去向见本窗复验归档。 |
| `packages/editor/src/ui/ScriptEditor.release-target.test.tsx` | test | 已验证 | [本窗逐文件验收](../cards/QUALITY-EDITOR-SCRIPT-FORMS-1.md#逐文件验收) | 逐文件八维及旧合同去向见本窗复验归档。 |
| `packages/editor/src/ui/SharedScriptTab.script-id.test.tsx` | test | 已验证 | [本窗逐文件验收](../cards/QUALITY-EDITOR-SCRIPT-FORMS-1.md#逐文件验收) | 逐文件八维及旧合同去向见本窗复验归档。 |
| `packages/editor/src/core/script-editor-state.ts` | product | 已验证 | [本窗逐文件验收](../cards/QUALITY-EDITOR-SCRIPT-SESSIONS-1.md#逐文件验收) | 作者快照、影响域和完整地址归属。查询只读。 |
| `packages/editor/src/core/script-editor-references.ts` | product | 已验证 | [本窗逐文件验收](../cards/QUALITY-EDITOR-SCRIPT-SESSIONS-1.md#逐文件验收) | 引用收集、稳定定位、标签和删除保护沿真实调用核验。 |
| `packages/editor/src/core/script-editor.scheme-registry.test.ts` | test | 已验证 | [本窗逐文件验收](../cards/QUALITY-EDITOR-SCRIPT-SESSIONS-1.md#逐文件验收) | 真实会话核合法同名、缺登记与历史隔离。 |
| `packages/editor/src/core/script-movement-preview.timeline.test.ts` | test | 已验证 | [本窗逐文件验收](../cards/QUALITY-EDITOR-SCRIPT-SESSIONS-1.md#逐文件验收) | 真实作者校验、连续位移、纯定姿轨和共用预算。 |
| `packages/editor/src/core/script-editor.test.ts` | test | 已验证 | [本窗逐文件验收](../cards/QUALITY-EDITOR-SCRIPT-SESSIONS-1.md#逐文件验收) | 当前会话操作、嵌套引用、独立初态和历史判别。 增量见[执行表第 213 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#场景和实体脚本方案)。 |
| `packages/editor/src/core/project-diagnostics.ts` | product | 已验证 | [本窗逐文件验收](../cards/QUALITY-EDITOR-SCRIPT-SESSIONS-1.md#逐文件验收) | 统一工作台输出与保存准入职责分离，实际 PAL 与 Worker 消费。 |
| `packages/editor/src/core/project-entry-validation.ts` | product | 已验证 | [本窗逐文件验收](../cards/QUALITY-EDITOR-SCRIPT-SESSIONS-1.md#逐文件验收) | 保存与诊断共用入口及开局约束，稳定目标和失败顺序。 |
| `packages/editor/src/core/project-save-validation.ts` | product | 已验证 | [执行表第 20 行](../cards/QUALITY-PAL-REIMPORT-1.md#打开与保存校验) | 编辑器实际保存前同时核定技能结构和角色编号，无效输入不进入写入。 |
| `packages/editor/src/core/project-diagnostics.test.ts` | test | 已验证 | [本窗逐文件验收](../cards/QUALITY-EDITOR-SCRIPT-SESSIONS-1.md#逐文件验收) | 实际诊断结构化路径、正反例和登记扫描。 |
| `packages/editor/src/core/project-save-validation.test.ts` | test | 已验证 | [本窗逐文件验收](../cards/QUALITY-EDITOR-SCRIPT-SESSIONS-1.md#逐文件验收) | 从现行作者加载器到序列化的合法及失败合同。 增量见[执行表第 190 行](../cards/QUALITY-PAL-REIMPORT-1.md#打开与保存校验)。 |
| `packages/editor/src/core/editor-history-paired-workflows.test.ts` | test | 已验证 | [本窗逐文件验收](../cards/QUALITY-EDITOR-SCRIPT-SESSIONS-1.md#逐文件验收) | 真实场景、实体与物品配对。独立快照、撤销和保存重开。 |
| `packages/editor/src/core/editor-history-timeline.test.ts` | test | 已验证 | [本窗逐文件验收](../cards/QUALITY-EDITOR-SCRIPT-SESSIONS-1.md#逐文件验收) | 事务顺序、双侧发布、重入、失败与重试的实际行为。 |
| `scripts/docs/testing-editor-command-form-source.test.mjs` | test | 已验证 | [本窗逐文件验收](../cards/QUALITY-EDITOR-SCRIPT-FORMS-1.md#逐文件验收) | 逐文件八维及旧合同去向见本窗复验归档。 |
| `scripts/docs/testing-editor-command-form-source.mjs` | tool | 已验证 | [本窗逐文件验收](../cards/QUALITY-EDITOR-SCRIPT-FORMS-1.md#逐文件验收) | 逐文件八维及旧合同去向见本窗复验归档。 |
| `packages/editor/package.json` | product | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `packages/editor/src/core/__tests__/policy-io.ts` | test | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `packages/editor/src/core/author-save-conflict.test.ts` | test | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `packages/editor/src/core/author-save-journal.test.ts` | test | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `packages/editor/src/core/author-save-journal.ts` | product | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `packages/editor/src/core/edit-session.test.ts` | test | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `packages/editor/src/core/edit-session.ts` | product | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `packages/editor/src/core/entity-commands.test.ts` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 实际职责、用例去向与单独八维见复验归档。 |
| `packages/editor/src/core/entity-commands.ts` | product | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 增量见[执行表第 270 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑命令的撤销和准入)。 |
| `packages/editor/src/core/project-save-publication.test.ts` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 实际职责、用例去向与单独八维见复验归档。 |
| `packages/editor/src/core/workspace-persistence.test.ts` | test | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `packages/editor/src/core/workspace-persistence.ts` | product | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `packages/editor/src/design-lab/DesignLab.fixture-routing.test.tsx` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 实际职责、用例去向与单独八维见复验归档。 |
| `packages/editor/src/design-lab/DesignLab.tsx` | product | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `packages/editor/src/design-lab/main.tsx` | product | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `packages/editor/src/main.tsx` | product | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 增量见[执行表第 315 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#应用入口与场景检查器)。 |
| `packages/editor/src/main.workspace-reopen.test.tsx` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 实际职责、用例去向与单独八维见复验归档。 |
| `packages/editor/src/ui/App.leave-guard.test.tsx` | test | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `packages/editor/src/ui/App.workspace-lifecycle.test.tsx` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 实际职责、用例去向与单独八维见复验归档。 |
| `packages/editor/src/ui/AssetInspectors.test.tsx` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 实际职责、用例去向与单独八维见复验归档。 |
| `packages/editor/src/ui/ConnectedEditorPages.test.tsx` | test | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `packages/editor/src/ui/ConnectedEditorPages.tsx` | product | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `packages/editor/src/ui/EditorDiagnosticsBar.tsx` | product | 已验证 | [后继复核](../cards/EDITOR-SAVE-OUTCOME-DIAGNOSTIC-1.md#状态与交接) | 按项目会话结果显示成功、警告及实际操作失败。 |
| `packages/editor/src/ui/PanelResizeHandle.interaction.test.tsx` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 实际职责、用例去向与单独八维见复验归档。 |
| `packages/editor/src/ui/ProjectWorkbenchTab.selection.test.tsx` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 实际职责、用例去向与单独八维见复验归档。 增量见[执行表第 238 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#世界变量和开局选择)。 |
| `packages/editor/src/ui/ProjectWorkbenchTab.startup-values.test.tsx` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 实际职责、用例去向与单独八维见复验归档。 增量见[执行表第 237 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#世界变量和开局选择)。 |
| `packages/editor/src/ui/ProjectWorkbenchTab.tsx` | product | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 增量见[执行表第 224 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#世界变量和开局选择)。 |
| `packages/editor/src/ui/ScriptEditor.command-draft.test.tsx` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 实际职责、用例去向与单独八维见复验归档。 |
| `packages/editor/src/ui/script-preview-navigation.ts` | product | 已验证 | [执行表第 24 行](../cards/QUALITY-PAL-REIMPORT-1.md#指令与预览) | 导航按方案定位入口、阶段和回跳标签，键归脚本预览库。 |
| `packages/editor/src/vite-env.d.ts` | product | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `packages/editor/tests/pal-editor-boot.pal.test.ts` | test | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `packages/editor/tsconfig.json` | product | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `packages/editor/vite.config.ts` | product | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `packages/reforge/vite.config.ts` | product | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/artifact-compression.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/artifact-content-alias.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/artifact-content-alias.test.mjs` | test | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/artifact-retirement.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/artifact-retirement.test.mjs` | test | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/build-phase-lore-governance.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/check-content-review.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/check-current-contract.test.mjs` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 实际职责、用例去向与单独八维见复验归档。 |
| `scripts/docs/check-document-model.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/check-inventory.test.mjs` | test | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/check-navigation.test.mjs` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 实际职责、用例去向与单独八维见复验归档。 |
| `scripts/docs/check-phase-lore-governance.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/document-integrity.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/document-integrity.test.mjs` | test | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/document-registry-path.test.mjs` | test | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/document-registry.test-support.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/git-document-batch.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 增量见[执行表第 329 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#历史来源读取)。 |
| `scripts/docs/git-document-readers.test.mjs` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 实际职责、用例去向与单独八维见复验归档。 增量见[执行表第 330 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#历史来源读取)。 |
| `scripts/docs/git-document-snapshot.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 增量见[执行表第 328 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#历史来源读取)。 |
| `scripts/docs/git-document-source.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/git-html-snapshot.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/git-inventory.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/historical-html-admission.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/historical-html-expansion-admission.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/historical-html-native.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/historical-html-native.test.mjs` | test | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/historical-html-publication.test.mjs` | test | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/historical-html-reading.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/incremental-git-source.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/incremental-review.test.mjs` | test | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/markdown-source-spans.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/markdown.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/markdown.test.mjs` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 实际职责、用例去向与单独八维见复验归档。 |
| `scripts/docs/phase-lore-catalog.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/phase-lore-catalog.test.mjs` | test | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/phase-view-template.test.mjs` | test | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/progress-inventory.test.mjs` | test | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/read-retained-artifact.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/read-retained-artifact.test.mjs` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 实际职责、用例去向与单独八维见复验归档。 |
| `scripts/docs/relocate.mjs` | tool | 已验证 | [后继复核](../cards/DOC-RELOCATION-PATH-OWNERSHIP-1.md#状态与交接) | 在首次写入前检查普通路径、布局和共享硬链接内容。 |
| `scripts/docs/relocate.test.mjs` | test | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/report-governance-progress.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/review-dependency-packing.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/review-record-storage-io.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/review-record-storage-packing.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/review-record-storage-writer.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/review-record-storage.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/review-record-storage.test-support.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/review-record-storage.test.mjs` | test | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/rollforward-git-source.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/rollforward-publication.test.mjs` | test | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/task-index.test.mjs` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 实际职责、用例去向与单独八维见复验归档。 |
| `scripts/docs/terminal-codec.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/terminal-codec.test.mjs` | test | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/terminal-contract.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/terminal-contract.test.mjs` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 实际职责、用例去向与单独八维见复验归档。 |
| `scripts/docs/terminal-format-fixtures.mjs` | fixture | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 实际职责、用例去向与单独八维见复验归档。 |
| `scripts/docs/terminal-git.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/terminal-json.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/terminal-namespace.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/docs/terminal-namespace.test.mjs` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 实际职责、用例去向与单独八维见复验归档。 |
| `scripts/pipe-file-response.ts` | tool | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 实际职责、用例去向与单独八维见复验归档。 |
| `scripts/quality/repository-asset-server.test.mjs` | test | 已验证 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 实际职责、用例去向与单独八维见复验归档。 |
| `scripts/quality/workflow-codex-hook.test.mjs` | test | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/workflow/codex-hook.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `scripts/workflow/open.mjs` | tool | 保留 | [逐文件验收](../cards/QUALITY-EDITOR-PROJECT-LIFECYCLE-1.md#逐文件验收) | 本窗八维、实际调用、边界及相邻回归见复验归档。 |
| `packages/editor/src/core/project-reference.pal.test.ts` | test | 已验证 | [原CODE1八维](../evidence/QUALITY-PRE94-RETROSPECTIVE-1/code1-closeout/README.md)；[本次来源刷新](../evidence/QUALITY-PHASE1-PENDING-93-1/README.md#统一门中的既有pal与术语差异) | 九身份和独立collector/worker合同保留；s005/e116单实体回放解释五census更新，新增具名动画边与旧auto零引用；0新closed，不授E2E信用 本窗[定向复验](../cards/QUALITY-REVIEW-PUBLICATION-1.md#集中验证)复算两份固定主线作者数据，保留旧定位和 worker 合同。 |
| `packages/migrate/src/pal-current-publication.pal.test.ts` | test | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 09-pal-publication-and-test-recovery.md 第 7 行。 |
| `packages/migrate/src/pal-current-publication.ts` | product | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 09-pal-publication-and-test-recovery.md 第 3 行。 增量见[执行表第 162 行](../cards/QUALITY-PAL-REIMPORT-1.md#发布约束与角色)。 |
| `packages/migrate/src/pal-item-scheme-labels.pal.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 精确名称/断开的实际指令错误。 本窗[定向复验](../cards/QUALITY-REVIEW-PUBLICATION-1.md#集中验证)在两个固定作者域确认 49→45 的精确四项与悬空拒绝。 |
| `packages/migrate/src/pal-item-scheme-labels.test.ts` | test | 已验证 | [逐文件证据](../cards/QUALITY-MIGRATION-SOURCE-PROJECTIONS-1.md) | 精确根/路径/名称及原输入未变化。 本窗[定向复验](../cards/QUALITY-REVIEW-PUBLICATION-1.md#集中验证)合法小型来源核清退役的实际接手、错误场景和旧路径保留。 |
| `packages/migrate/src/pal-item-scheme-labels.ts` | product | 已验证 | [逐文件证据](../cards/MIGRATION-ITEM-SCHEME-ORDINAL-1.md) | 普通作者名称和实际 49/11 对照保留；无根 9、10 均按位置拒绝。 本窗[定向复验](../cards/QUALITY-REVIEW-PUBLICATION-1.md#集中验证)按已核真实接手轨和原自动地址计算当前发布期望数。 |
| `packages/migrate/src/pal-scene-copy-differential.pal.test.ts` | test | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 09-pal-publication-and-test-recovery.md 第 11 行。 |
| `packages/migrate/src/scene-entry-product.test.ts` | test | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 09-pal-publication-and-test-recovery.md 第 15 行。 [第一章入场复核](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#第一章入场清单)。 |
| `scripts/docs/build-incremental-document-candidates.mjs` | tool | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 01-publication-entrypoints.md 第 16 行。 |
| `scripts/docs/check-testing.mjs` | tool | 已验证 | TESTING-EVIDENCE-REVISION-1；按用户批准退役日历门，source/配对/artifact门保留 | 有限变更自验；统一代码门待集中收口 2026-10-31：逐文件代码信用与[集中门收尾](../evidence/QUALITY-PENDING-100-3/local-closeout.json)按精确版本接收；保留上文历史运行边界，不外推相邻文件。 本窗[定向复验](../cards/QUALITY-REVIEW-PUBLICATION-1.md#集中验证)非法的 evidence 对象通过实际配对入口报明确诊断。 |
| `scripts/docs/check-testing.test.mjs` | test | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 07-historical-readers-and-tests.md 第 101 行。 |
| `scripts/docs/classify-testing-legacy.mjs` | tool | 已验证 | [交接复核](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#第一章合入后的复核) | 按传入根读收退计划，复核链接启动与默认 359 项旧版对照。 |
| `scripts/docs/classify-testing-legacy.test.mjs` | test | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 07-historical-readers-and-tests.md 第 97 行。 |
| `scripts/docs/current-native-control-acceptance.mjs` | tool | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 05-current-sources-and-writers.md 第 5 行。 |
| `scripts/docs/current-native-control-admission.mjs` | tool | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 05-current-sources-and-writers.md 第 9 行。 |
| `scripts/docs/current-native-control-grants.test.mjs` | test | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 02-ledger-and-native.md 第 55 行。 |
| `scripts/docs/current-native-control-qualification.mjs` | tool | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 02-ledger-and-native.md 第 43 行。 |
| `scripts/docs/current-native-control.mjs` | tool | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 02-ledger-and-native.md 第 47 行。 |
| `scripts/docs/current-native-control.test.mjs` | test | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 02-ledger-and-native.md 第 51 行。 |
| `scripts/docs/current-review-content-digest.mjs` | tool | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 02-ledger-and-native.md 第 23 行。 |
| `scripts/docs/current-review-ledger-admission.mjs` | tool | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 02-ledger-and-native.md 第 31 行。 |
| `scripts/docs/current-review-ledger-candidate.mjs` | tool | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 02-ledger-and-native.md 第 3 行。 |
| `scripts/docs/current-review-ledger-candidate.test.mjs` | test | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 02-ledger-and-native.md 第 7 行。 |
| `scripts/docs/current-review-ledger-publication.test.mjs` | test | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 02-ledger-and-native.md 第 11 行。 |
| `scripts/docs/current-review-ledger-qualification.mjs` | tool | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 02-ledger-and-native.md 第 19 行。 |
| `scripts/docs/current-review-ledger-registry.test.mjs` | test | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 02-ledger-and-native.md 第 15 行。 |
| `scripts/docs/current-review-ledger-storage-admission.mjs` | tool | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 02-ledger-and-native.md 第 27 行。 |
| `scripts/docs/current-review-ledger.mjs` | tool | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 02-ledger-and-native.md 第 35 行。 |
| `scripts/docs/current-review-ledger.test.mjs` | test | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 02-ledger-and-native.md 第 39 行。 |
| `scripts/direct-command.mjs` | tool | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 01-publication-entrypoints.md 第 93 行。 [移至脚本公共目录](../cards/QUALITY-E2E-CHAPTER-1.md#入口与交接)，文件内容未变。 |
| `scripts/docs/document-location-admission.mjs` | tool | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 05-current-sources-and-writers.md 第 25 行。 增量见[战后恢复来源](../cards/QUALITY-PAL-REIMPORT-1.md#战后恢复来源)。 |
| `scripts/docs/document-location.test-support.mjs` | tool | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 05-current-sources-and-writers.md 第 29 行。 增量见[执行表第 341 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#历史来源读取)。 |
| `scripts/docs/document-model.mjs` | tool | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 05-current-sources-and-writers.md 第 17 行。 |
| `scripts/docs/document-model.test.mjs` | test | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 05-current-sources-and-writers.md 第 21 行。 |
| `scripts/docs/document-publication-commands.test.mjs` | test | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 01-publication-entrypoints.md 第 104 行。 |
| `scripts/docs/frozen-binding-baseline.test.mjs` | test | 已验证 | [逐文件验收](../cards/QUALITY-DOC-GOVERNANCE-TOOLS-1.md#逐文件验收) | 治理后的固定根和真实检查消费者。 本窗[定向复验](../cards/QUALITY-REVIEW-PUBLICATION-1.md#集中验证)修正 Git 属性装载顺序。 |
| `scripts/docs/generate-testing-index.mjs` | tool | 已验证 | [交接复核](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#第一章合入后的复核) | 真实链接和直接启动均写九份视图，缺任一输入不写。 |
| `scripts/docs/historical-delivery-semantic-writer.mjs` | tool | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 02-ledger-and-native.md 第 59 行。 |
| `scripts/docs/historical-delivery-semantic-writer.test.mjs` | test | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 02-ledger-and-native.md 第 63 行。 |
| `scripts/docs/historical-document-delivery-admission.mjs` | tool | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 07-historical-readers-and-tests.md 第 5 行。 |
| `scripts/docs/historical-document-delivery-native.mjs` | tool | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 07-historical-readers-and-tests.md 第 9 行。 |
| `scripts/docs/historical-document-delivery-native.test-support.mjs` | tool | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 07-historical-readers-and-tests.md 第 13 行。 |
| `scripts/docs/historical-document-delivery-native.test.mjs` | test | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 07-historical-readers-and-tests.md 第 17 行。 |
| `scripts/docs/historical-document-receipt.mjs` | tool | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 07-historical-readers-and-tests.md 第 21 行。 |
| `scripts/docs/historical-document-receipt.test.mjs` | test | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 07-historical-readers-and-tests.md 第 25 行。 |
| `scripts/docs/historical-execution-source.test.mjs` | test | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 07-historical-readers-and-tests.md 第 29 行。 |
| `scripts/docs/historical-native-artifact-admission.mjs` | tool | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 02-ledger-and-native.md 第 79 行。 |
| `scripts/docs/historical-native-artifact-bindings.mjs` | tool | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 07-historical-readers-and-tests.md 第 33 行。 |
| `scripts/docs/historical-native-artifact-qualification.mjs` | tool | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 02-ledger-and-native.md 第 83 行。 |
| `scripts/docs/historical-native-artifact-qualification.test.mjs` | test | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 02-ledger-and-native.md 第 87 行。 |
| `scripts/docs/historical-native-artifact.mjs` | tool | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 02-ledger-and-native.md 第 75 行。 |
| `scripts/docs/historical-native-family-admission.mjs` | tool | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 07-historical-readers-and-tests.md 第 37 行。 |
| `scripts/docs/historical-native-family-completion-admission.mjs` | tool | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 07-historical-readers-and-tests.md 第 45 行。 |
| `scripts/docs/historical-native-family-expansion-admission.mjs` | tool | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 07-historical-readers-and-tests.md 第 41 行。 |
| `scripts/docs/historical-native-family-expansion-candidates.test.mjs` | test | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 07-historical-readers-and-tests.md 第 69 行。 |
| `scripts/docs/historical-native-family-expansion-grants.test.mjs` | test | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 07-historical-readers-and-tests.md 第 73 行。 |
| `scripts/docs/historical-native-family-expansion.test.mjs` | test | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 07-historical-readers-and-tests.md 第 65 行。 |
| `scripts/docs/historical-native-family-qualification.mjs` | tool | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 07-historical-readers-and-tests.md 第 57 行。 |
| `scripts/docs/historical-native-family-qualification.test.mjs` | test | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 07-historical-readers-and-tests.md 第 61 行。 |
| `scripts/docs/historical-native-family-reading.mjs` | tool | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 07-historical-readers-and-tests.md 第 53 行。 |
| `scripts/docs/historical-native-family.mjs` | tool | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 07-historical-readers-and-tests.md 第 49 行。 |
| `scripts/docs/historical-native-family.test.mjs` | test | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 07-historical-readers-and-tests.md 第 77 行。 |
| `scripts/docs/historical-vitest-evidence.mjs` | tool | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 07-historical-readers-and-tests.md 第 81 行。 |
| `scripts/docs/historical-vitest-native.mjs` | tool | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 07-historical-readers-and-tests.md 第 85 行。 |
| `scripts/docs/historical-vitest-native.test.mjs` | test | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 07-historical-readers-and-tests.md 第 89 行。 |
| `scripts/docs/incremental-control-view.mjs` | tool | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 03-incremental-and-successor.md 第 13 行。 |
| `scripts/docs/incremental-document-candidates.mjs` | tool | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 03-incremental-and-successor.md 第 5 行。 |
| `scripts/docs/incremental-document-candidates.test.mjs` | test | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 03-incremental-and-successor.md 第 9 行。 |
| `scripts/docs/incremental-review-admission.mjs` | tool | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 05-current-sources-and-writers.md 第 13 行。 |
| `scripts/docs/incremental-review-content.mjs` | tool | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 03-incremental-and-successor.md 第 25 行。 |
| `scripts/docs/incremental-review-publication.mjs` | tool | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 03-incremental-and-successor.md 第 17 行。 |
| `scripts/docs/incremental-review.mjs` | tool | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 03-incremental-and-successor.md 第 21 行。 |
| `scripts/docs/main-successor-admission.mjs` | tool | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 03-incremental-and-successor.md 第 45 行。 |
| `scripts/docs/main-successor-control.mjs` | tool | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 03-incremental-and-successor.md 第 29 行。 |
| `scripts/docs/main-successor-document.mjs` | tool | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 03-incremental-and-successor.md 第 37 行。 |
| `scripts/docs/main-successor-maintenance.test.mjs` | test | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 03-incremental-and-successor.md 第 53 行。 |
| `scripts/docs/main-successor-publication.mjs` | tool | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 03-incremental-and-successor.md 第 33 行。 |
| `scripts/docs/main-successor-review.mjs` | tool | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 03-incremental-and-successor.md 第 41 行。 |
| `scripts/docs/main-successor.test.mjs` | test | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 03-incremental-and-successor.md 第 49 行。 |
| `scripts/docs/native-artifact-candidate.mjs` | tool | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 02-ledger-and-native.md 第 67 行。 |
| `scripts/docs/native-artifact-candidate.test.mjs` | test | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 02-ledger-and-native.md 第 71 行。 |
| `scripts/docs/publish-incremental-documents.mjs` | tool | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 01-publication-entrypoints.md 第 27 行。 |
| `scripts/docs/publish-main-successor-documents.mjs` | tool | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 01-publication-entrypoints.md 第 38 行。 |
| `scripts/docs/review-current-generation-transaction.mjs` | tool | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 01-publication-entrypoints.md 第 5 行。 |
| `scripts/docs/review-publication-faults.test-support.mjs` | tool | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 05-current-sources-and-writers.md 第 61 行。 |
| `scripts/docs/review-record-semantic-writer.mjs` | tool | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 05-current-sources-and-writers.md 第 45 行。 |
| `scripts/docs/review-record-semantic-writer.test.mjs` | test | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 05-current-sources-and-writers.md 第 49 行。 |
| `scripts/docs/review-record-storage-writer.test.mjs` | test | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 05-current-sources-and-writers.md 第 41 行。 |
| `scripts/docs/testing-evidence-lineage.mjs` | tool | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 08-testing-gate-recovery.md 第 3 行。 |
| `scripts/docs/testing-evidence-lineage.test.mjs` | test | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 08-testing-gate-recovery.md 第 7 行。 |
| `scripts/docs/testing-index-governance.test.mjs` | test | 保留 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 07-historical-readers-and-tests.md 第 105 行。 |
| `scripts/docs/update-current-ledger-candidates.mjs` | tool | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 01-publication-entrypoints.md 第 49 行。 |
| `scripts/docs/update-historical-delivery-reviews.mjs` | tool | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 01-publication-entrypoints.md 第 71 行。 |
| `scripts/docs/update-native-vitest-reviews.mjs` | tool | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 01-publication-entrypoints.md 第 82 行。 |
| `scripts/docs/write-native-artifact-candidate.mjs` | tool | 已验证 | [八维、裁定与原件](../cards/QUALITY-REVIEW-PUBLICATION-1.md#逐文件验收) | 对应归档 01-publication-entrypoints.md 第 60 行。 |
| `packages/content/src/battle-formulas.test.ts` | test | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#敌方决策与战斗数值专测) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `packages/content/src/battle-formulas.ts` | product | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#敌方决策与战斗数值专测) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `packages/content/src/item.test.ts` | test | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#校验和装备职责重整) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `packages/content/src/item.ts` | product | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#校验和装备职责重整) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `packages/content/src/rewards.test.ts` | test | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#战后奖励专测) | 依据本窗口现行调用、版本锚及逐文件证据。 增量见[执行表第 117 行](../cards/QUALITY-PAL-REIMPORT-1.md#成长边界)。 |
| `packages/content/src/skill.ts` | product | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#技能定义与播放分类) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `packages/content/src/validate.ts` | product | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#旧场景出口与实体形状) | 依据本窗口现行调用、版本锚及逐文件证据。 增量见[执行表第 122 行](../cards/QUALITY-PAL-REIMPORT-1.md#打开与保存校验)。 |
| `packages/editor/src/core/__tests__/playback-canonical-fixtures.ts` | test | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#编辑器作者脚本预览专测) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `packages/editor/src/core/playback.controls.test.ts` | test | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#编辑器作者脚本预览专测) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `packages/editor/src/core/playback.entities.test.ts` | test | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#编辑器作者脚本预览专测) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `packages/editor/src/core/playback.entity-trigger.test.ts` | test | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#编辑器作者脚本预览专测) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `packages/editor/src/core/playback.motion.test.ts` | test | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#脚本预览的移动对象) | 依据本窗口现行调用、版本锚及逐文件证据。 复核增量见[测试身份](../cards/QUALITY-FAST-TEST-IDENTITIES-1.md#逐文件核对)。 |
| `packages/editor/src/core/playback.presentation.test.ts` | test | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#编辑器作者脚本预览专测) | 依据本窗口现行调用、版本锚及逐文件证据。 增量见[执行表第 263 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#预览播放与宿主)。 |
| `packages/editor/src/core/playback.queries.test.ts` | test | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#编辑器作者脚本预览专测) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `packages/editor/src/core/playback.scene-transition.test.ts` | test | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#脚本命令续跑与编辑器换场) | 依据本窗口现行调用、版本锚及逐文件证据。 增量见[执行表第 264 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#预览播放与宿主)。 |
| `packages/editor/src/ui/PreviewCanvas.view-restoration.test.tsx` | test | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#预览画布的资源与控制) | 依据本窗口现行调用、版本锚及逐文件证据。 增量见[执行表第 253 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#场景预览绘制与控制)。 |
| `packages/reforge/src/author-io.ts` | product | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#旧场景出口与实体形状) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `packages/reforge/src/defined.ts` | product | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#reforge-运行态执行与工具) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `packages/reforge/src/dialogue.test.ts` | test | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#活动场景和对白游标) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `packages/reforge/src/dialogue.ts` | product | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#活动场景和对白游标) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `packages/reforge/src/dither-transition.ts` | product | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#reforge-抖动溶解) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `packages/reforge/src/entity-lifecycle-command.test.ts` | test | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#实体生命周期与战场资产夹具) | [苏州表第 205 行](../cards/QUALITY-E2E-SUZHOU-1.md#接口裁定与落实)核旧副本退役和恢复地址隔离。 |
| `packages/reforge/src/entity-lifecycle.test.ts` | test | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#实体生命周期与战场资产夹具) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `packages/reforge/src/entity-lifecycle.ts` | product | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#实体生命周期与战场资产夹具) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `packages/reforge/src/hash.ts` | product | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#reforge-运行态执行与工具) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `packages/reforge/src/opening-menu.flows.test.ts` | test | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#reforge-标题菜单) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `packages/reforge/src/opening-menu.io-lifecycle.test.ts` | test | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#reforge-标题菜单) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `packages/reforge/src/opening-menu.observation.test.ts` | test | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#reforge-标题菜单) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `packages/reforge/src/opening-menu.ts` | product | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#reforge-标题菜单) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `packages/reforge/src/run-entity-trigger.test.ts` | test | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#reforge-实体触发专测) | 依据本窗口现行调用、版本锚及逐文件证据。 复核增量见[测试身份](../cards/QUALITY-FAST-TEST-IDENTITIES-1.md#逐文件核对)。 |
| `packages/reforge/src/runtime-script-runner.ts` | product | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#reforge-运行态执行与工具) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `packages/reforge/src/save/store.ts` | product | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#reforge-存档连接) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `packages/reforge/src/scene-entry-session.test.ts` | test | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#reforge-场景入场专测) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `packages/reforge/src/script-runner-core.test.ts` | test | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#脚本命令续跑与编辑器换场) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `scripts/docs/current-review-ledger-acceptance.mjs` | tool | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#逐文件核查) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `scripts/docs/current-review-ledger-bindings.mjs` | tool | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#逐文件核查) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `scripts/docs/document-location.mjs` | tool | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#早期战斗来源回放收口) | 依据本窗口现行调用、版本锚及逐文件证据。 增量见[执行表第 340 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#历史来源读取)。 |
| `scripts/docs/document-location.test.mjs` | test | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#逐文件核查) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `scripts/docs/e2e-evidence-restore.test.mjs` | test | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#逐文件核查) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `scripts/docs/historical-document-delivery-cohort.mjs` | tool | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#历史原件绑定) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `scripts/docs/historical-native-artifact-acceptance.mjs` | tool | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#历史原件绑定) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `scripts/docs/historical-vitest-cohort.mjs` | tool | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#历史原件绑定) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `scripts/docs/testing-acquisition-source-bridge.mjs` | tool | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#逐文件核查) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `scripts/docs/testing-acquisition-source-bridge.test.mjs` | test | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#逐文件核查) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `scripts/docs/testing-battle-publication.mjs` | tool | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#发布校验与专测组织) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `scripts/docs/testing-battle-publication.test.mjs` | test | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#发布校验与专测组织) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `scripts/docs/testing-content-version-rebinding.mjs` | tool | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#逐文件核查) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `scripts/docs/testing-content-version-rebinding.test.mjs` | test | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#逐文件核查) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `scripts/docs/testing-source-maintenance-admission.mjs` | tool | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#逐文件核查) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `scripts/docs/testing-source-maintenance.mjs` | tool | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#逐文件核查) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `scripts/docs/testing-source-maintenance.test.mjs` | test | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#逐文件核查) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `scripts/script-governance/progress-report.mjs` | tool | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#脚本进度台账工具) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `scripts/script-governance/progress.mjs` | tool | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#脚本进度台账工具) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `scripts/script-governance/progress.test.mjs` | test | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#脚本进度台账工具) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `scripts/script-governance/run.mjs` | tool | 已验证 | [逐文件八维](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#脚本安装边普查) | 依据本窗口现行调用、版本锚及逐文件证据。 |
| `packages/content/src/__tests__/battle-reward-fixtures.ts` | test | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#战后奖励专测) | 承接路径单列，未计原 pending 数。 |
| `packages/content/src/battle-action-queue.test.ts` | test | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#敌方决策与战斗数值专测) | 承接路径单列，未计原 pending 数。 |
| `packages/content/src/battle-definition-validation.ts` | product | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#content-校验职责与旧专测去向) | 承接路径单列，未计原 pending 数。 |
| `packages/content/src/battle-status.test.ts` | test | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#敌方决策与战斗数值专测) | 承接路径单列，未计原 pending 数。 |
| `packages/content/src/content-validation-fields.ts` | product | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#content-校验职责与旧专测去向) | 承接路径单列，未计原 pending 数。 增量见[执行表第 109 行](../cards/QUALITY-PAL-REIMPORT-1.md#打开与保存校验)。 |
| `packages/content/src/enemy-definition-validation.test.ts` | test | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#content-敌人定义输入) | 承接路径单列，未计原 pending 数。 |
| `packages/content/src/equipment-effect-description.test.ts` | test | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#校验和装备职责重整) | 承接路径单列，未计原 pending 数。 |
| `packages/content/src/equipment-effect-description.ts` | product | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#校验和装备职责重整) | 承接路径单列，未计原 pending 数。 |
| `packages/content/src/equipment-effects.ts` | product | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#校验和装备职责重整) | 承接路径单列，未计原 pending 数。 |
| `packages/content/src/item-throw-validation.test.ts` | test | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#作者用物与投掷词表) | 承接路径单列，未计原 pending 数。 增量见[执行表第 87 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#物品的用途与字段)。 |
| `packages/content/src/item-use-validation.test.ts` | test | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#作者用物与投掷词表) | 承接路径单列，未计原 pending 数。 增量见[执行表第 86 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#物品的用途与字段)。 |
| `packages/content/src/project-startup-validation.ts` | product | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#content-校验职责与旧专测去向) | 承接路径单列，未计原 pending 数。 |
| `packages/editor/src/core/playback.command-stepping.test.ts` | test | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#编辑器作者脚本预览专测) | 承接路径单列，未计原 pending 数。 |
| `packages/editor/src/core/playback.effect-diagnostics.test.ts` | test | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#编辑器作者脚本预览专测) | 承接路径单列，未计原 pending 数。 |
| `packages/editor/src/core/playback.flow-control.test.ts` | test | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#编辑器作者脚本预览专测) | 承接路径单列，未计原 pending 数。 |
| `packages/reforge/src/__tests__/battle-trial-project-fixture.ts` | test | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#项目加载与战斗试打夹具) | 承接路径单列，未计原 pending 数。 |
| `packages/reforge/src/__tests__/dither-palette-fixture.ts` | test | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#reforge-抖动溶解) | 承接路径单列，未计原 pending 数。 |
| `packages/reforge/src/__tests__/project-loading-boundaries/project-fixture.ts` | test | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#项目加载与战斗试打夹具) | 承接路径单列，未计原 pending 数。 |
| `packages/reforge/src/__tests__/runtime-shell/opening-menu-fixture.ts` | test | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#reforge-标题菜单) | 承接路径单列，未计原 pending 数。 |
| `packages/reforge/src/dither-palette-transition.test.ts` | test | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#reforge-抖动溶解) | 承接路径单列，未计原 pending 数。 |
| `packages/reforge/src/opening-menu-music.test.ts` | test | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#reforge-标题菜单) | 承接路径单列，未计原 pending 数。 |
| `packages/reforge/src/runtime-script-execution.test.ts` | test | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#reforge-运行态执行与工具) | 承接路径单列，未计原 pending 数。 |
| `packages/reforge/src/world-sprite-projection.test.ts` | test | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#reforge-精灵呈现专测) | 承接路径单列，未计原 pending 数。 |
| `scripts/docs/historical-native-document-test-bindings.mjs` | tool | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#历史原件绑定) | 承接路径单列，未计原 pending 数。 |
| `scripts/docs/historical-native-governance-bindings.mjs` | tool | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#历史原件绑定) | 承接路径单列，未计原 pending 数。 |
| `scripts/docs/testing-battle-source-lineage.mjs` | tool | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#早期战斗来源回放收口) | 承接路径单列，未计原 pending 数。 |
| `scripts/docs/testing-battle-source-lineage.test.mjs` | test | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#早期战斗来源回放收口) | 承接路径单列，未计原 pending 数。 增量见[执行表第 334 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#历史来源读取)。 |
| `scripts/docs/testing-editor-map-source-bindings.mjs` | tool | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#发布校验与专测组织) | 承接路径单列，未计原 pending 数。 |
| `scripts/docs/testing-editor-map-source-bindings.test.mjs` | test | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#发布校验与专测组织) | 承接路径单列，未计原 pending 数。 |
| `scripts/docs/testing-publication.test-support.mjs` | tool | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#发布校验与专测组织) | 承接路径单列，未计原 pending 数。 增量见[执行表第 333 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#历史来源读取)。 |
| `scripts/docs/testing-published-source-bindings.mjs` | tool | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#发布校验与专测组织) | 承接路径单列，未计原 pending 数。 |
| `scripts/docs/testing-q2-publication-lineage.mjs` | tool | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#早期战斗来源回放收口) | 承接路径单列，未计原 pending 数。 |
| `scripts/docs/testing-reforge-source-bindings.mjs` | tool | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#发布校验与专测组织) | 承接路径单列，未计原 pending 数。 |
| `scripts/docs/testing-reforge-source-bindings.test.mjs` | test | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#发布校验与专测组织) | 承接路径单列，未计原 pending 数。 |
| `scripts/docs/testing-source-stage-replay.mjs` | tool | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#早期战斗来源回放收口) | 承接路径单列，未计原 pending 数。 |
| `scripts/docs/testing-world-source-bindings.mjs` | tool | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#发布校验与专测组织) | 承接路径单列，未计原 pending 数。 |
| `scripts/script-governance/install-census.mjs` | tool | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#脚本安装边普查) | 承接路径单列，未计原 pending 数。 |
| `scripts/script-governance/install-census.test.mjs` | test | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#脚本安装边普查) | 承接路径单列，未计原 pending 数。 |
| `scripts/script-governance/install-source.mjs` | tool | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#脚本安装边普查) | 承接路径单列，未计原 pending 数。 |
| `scripts/script-governance/progress-report.test.mjs` | test | 已验证 | [承接证据](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#脚本进度台账工具) | 承接路径单列，未计原 pending 数。 |
| `packages/content/src/author-script-core.test.ts` | test | 已验证 | [交接复核](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#第一章合入后的复核) | 持久游标反例交世界状态专测，作者命令、流程与退出仍由本套件验证。 |
| `packages/reforge/src/active-scene.ts` | product | 已验证 | [交接复核](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#第一章合入后的复核) | 场景同步提交拥有动作与渲染缓存，继续沿用世界及演出宿主。 |
| `packages/reforge/src/active-scene.test.ts` | test | 已验证 | [交接复核](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#第一章合入后的复核) | 新场景接管前后分别核旧动作仍挂起及已结束。 |
| `packages/content/src/script-validation-shapes.ts` | product | 已验证 | [交接复核](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#第一章合入后的复核) | 共用脚本和持久状态形状，保留触发与坐标专属错误。 增量见[执行表第 95 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#投影指令和作者入口)。 |
| `packages/content/src/world-script-state.ts` | product | 已验证 | [交接复核](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#第一章合入后的复核) | 持久状态形状与运行恢复时对当前工程的匹配各自验证。 |
| `scripts/docs/testing-governance-source-bindings.mjs` | tool | 已验证 | [交接复核](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#第一章合入后的复核) | 限定三组发布、四个来源，回放固定 Git 原件并复核末次读取。 增量见[战后恢复来源](../cards/QUALITY-PAL-REIMPORT-1.md#战后恢复来源)。 |
| `scripts/docs/testing-governance-source-bindings.test.mjs` | test | 已验证 | [交接复核](../cards/QUALITY-DOC-SOURCE-ADMISSION-1.md#第一章合入后的复核) | 按七个真实载体核前驱及两种拒绝，历史来源不得混用。 增量见[战后恢复来源](../cards/QUALITY-PAL-REIMPORT-1.md#战后恢复来源)。 |
| `scripts/e2e/evidence-transport.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | Chrome 的同一对象和末序号 159999 判据，非数值预算伪装。 |
| `scripts/e2e/evidence-transport.test.mjs` | test | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 注入空尾后断言拒绝且释放。真实 observer 切后 draw span 1→2 和新增资源只见于后读。新增两例先各自失败。 |
| `scripts/e2e/evidence-artifact.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 006 两端原报告和终档字节固定，错报告摘要被拒。UTF-8 换行计费，等长替换也拒绝。 |
| `scripts/e2e/evidence-artifact.test.mjs` | test | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 追加换行仅动报告，历史未绑定对照。旧字节保持、拒绝同长篡改、外部不落盘、18 字节和 null 重试各有判据。 |
| `scripts/e2e/evidence-diagnostics.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 同一异常对象向上传播，替换新页可得快照；Chrome 自身可包装空拒绝，本修复针对回调。 |
| `scripts/e2e/evidence-diagnostics.test.mjs` | test | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 同错身份、null 文本、无页/关页/失败页的原因、新页 42、原页 23 的实际回收均核，次数只防重读。 |
| `scripts/e2e/evidence-dependencies.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 12 图前后清单、分组、外部项完全相同；逻辑和链接越界先接受后拒绝。 |
| `scripts/e2e/evidence-dependencies.test.mjs` | test | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 手列嵌套模块，依次漏项、改入口与新增边；动态路径、tsImport 别名与错 parent、父路径及链接各有指定拒因。 |
| `scripts/e2e/evidence-worker-dependencies.test.mjs` | test | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 期望恰含三文件且不带查询后缀；嵌套父级越界不同于外部缺源。 |
| `scripts/e2e/producer-inputs.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 实仓删 RF manifest 即便复算图一致仍拒绝，12 图中 8 图各增加父启动器，001/006 不变。 |
| `scripts/e2e/opening-both.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 两原报告加独立复比结果等值，子进程故意失败后父端失败。 |
| `scripts/e2e/inn-both.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 实跑两端 29/18 次输入；失败子进程带 hold 参数回执前后相同。 |
| `scripts/e2e/kitchen-both.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 两端 57/46 次输入与之前终档同端 SHA 一致，注入一端失败不跳过另一端。 |
| `scripts/e2e/journey-pairs.mjs` | tool | 已验证 | [新承接八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 子进程返回实参、IPC、失败码 17；前后父回执字节相同。 |
| `scripts/e2e/journey-pairs.test.mjs` | test | 已验证 | [新承接八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 左端保持成功，右端 17，绝无 saves；信号监听恢复初值。 |
| `scripts/e2e/game-inn.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 读 001 钱为零的关卡，002 实际领取与读档，错参数由 innArguments 拒绝。 |
| `scripts/e2e/reforge-inn.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 当前 RF 从 001 独立存档完成并取回控制，错误选项未启动页面。 |
| `scripts/e2e/kitchen-game.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 003 实际读入与终档复开，错误选项在 kitchenArguments 拒绝。 |
| `scripts/e2e/kitchen-reforge.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 核 RF 终帧与复开一致、错参数拒绝。 |
| `scripts/e2e/opening-frame.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 003 两端四类改写原均放行，现拒绝，原件和纯黑对照不变。 |
| `scripts/e2e/opening-frame.test.mjs` | test | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 改变一个字节摘要须变；无效维度、缺摘要及超范围计数不能通过。 |
| `scripts/e2e/opening-handoff.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 001 原报告实际 1280×800 黑幕且 1024000 个不透明像素。 |
| `scripts/e2e/opening-handoff.test.mjs` | test | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 先移无关路径不入账，再移目标读出一像素非黑。 |
| `scripts/e2e/game-trace.config.mts` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 真 Vite 在 present.ts 命中 partyDraw 与 worldDrawCompleted 各一次，非目标返回 null。 |
| `scripts/e2e/reforge-trace.config.mts` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 实际 main.ts 经 pre 变换有开场探针，虚拟旁路无变换。 |
| `scripts/e2e/game-inn.config.mts` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 真实 present.ts 插入 __inn，未删 NPC 落图挂点；同一目标源不变。 |
| `scripts/e2e/reforge-inn.config.mts` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | Vite 变换 main.ts 含 __inn，目标外模块不变。 |
| `scripts/e2e/kitchen-game.config.mts` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | present.ts 真变换为 __kitchen，保留 serve-extracted，非目标 null。 |
| `scripts/e2e/kitchen-reforge.config.mts` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 实际 main.ts 插入 __kitchen，非目标文件不动。 |
| `scripts/e2e/meal-game.config.mts` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 实际 present.ts 区分 __meal 和非目标，三份 Game 报告入口通过。 |
| `scripts/e2e/meal-reforge.config.mts` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | main.ts 命中 __meal，非目标拒绝，RF 六收据中的三份均成功。 |
| `scripts/e2e/errand-game.config.mts` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 真实 present.ts 出现 __errand，无关路径返回 null。 |
| `scripts/e2e/errand-reforge.config.mts` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 真 main.ts 变换为 __errand，serve-projects、serve-extracted 顺序不变。 |
| `scripts/e2e/boat-presentation.config.mts` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 分别加载两端覆盖双重变换，删除 BOAT_ENGINE 时断言拒绝。 |
| `scripts/e2e/meal-game.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 实录 items 未冒充存档，saves 两个恢复检查；错参退出 1。 |
| `scripts/e2e/meal-reforge.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 三份各读 RF 003，原生恢复验证；错参在引擎前失败。 |
| `scripts/e2e/meal-both.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 替身子进程失败停后续组；六份真报告均过，删终画面或端菜画面复验拒绝。 |
| `scripts/e2e/errand-game.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 错参 CLI 拒绝，真故事进入厨房、对话分段。 |
| `scripts/e2e/errand-reforge.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 未知参数失败，RF 实跑过 news，非脚本化另造状态。 |
| `scripts/e2e/errand-both.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 两版父程序故障子进程参数及停止点一致；实际验证 guard 与 story 分开。 |
| `scripts/e2e/boat-reforge.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 非法选项在 boatArguments 退出，正式路由另验。 |
| `scripts/e2e/snapshot-graph.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 三种坏补丁先红，正常 1,000 条跨属性共享、前向引用、限额、真 005 重读。 |
| `scripts/e2e/snapshot-graph.test.mjs` | test | 已验证 | [新承接八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 保留节点身份与压缩率，前向、重键、字段碰撞均对具体错误；进度畸形三种独立红。 |
| `scripts/e2e/long-evidence.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 真观察器导出、再编码与旧事件隔离；减 1 byte 和错格式直接拒绝。 |
| `scripts/e2e/long-evidence.test.mjs` | test | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 核未压缩旁录、历史对象不随后写改变、关键像素、只读性、精确进度序列与未绘制。 |
| `scripts/e2e/evidence-recorder.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 无绘制新反例先红；真实 SSR 落图、换像素、原生剔除、超限不推进总序。 本次增量见[八维表第 44 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验)。 |
| `scripts/e2e/evidence-recorder.test.mjs` | test | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 将时钟长字符串换成 1024.25，216 字节限额容下 215，增长后失败并保持旧对象和顺序。 |
| `scripts/e2e/world-draw-test-fixture.mjs` | fixture | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 实绘 SSR 独立验证 320×200、变换和 RF 取整，传时钟 8 可核未落图。 |
| `scripts/e2e/reforge-render-evidence.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 相同资源、反序深度、第二次 draw 抛错；同名键屏内外原始均为空，修后都是唯一实键。 |
| `scripts/e2e/reforge-render-evidence.test.mjs` | test | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 原帧共享、失败无旧批、数组原地修改、视口移动 1 px、队长 +7 偏移，新增同名项先红。 |
| `scripts/e2e/errand-trace-plugin.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 虚拟主模块同名 e.id 修复 actor 与帧表、缺绑定；实际 main 与 present 变换，005 双端实跑。 |
| `scripts/e2e/errand-observer.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 16,001 次、错键、帧 0、稀疏姿势和 005 端到端读回。 |
| `scripts/e2e/boat-motion-evidence.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 错 visit、空轴须拒绝，停船时人动仍进入样本；以 006 两端原件复算。 |
| `scripts/e2e/boat-motion-evidence.test.mjs` | test | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 五个提交姿态，1/65536 偏差、空坐标、停船漂移和换访都能被不同业务断言区分。 |
| `scripts/e2e/boat-observations.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 第二项瞬态、相同相对位移但终点错、三项同时改变均由专测区分。 |
| `scripts/e2e/boat-observations.test.mjs` | test | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 固定偏移 [-2,-4]、[-2,2.25]，验证恢复原位、三项发现身份与仅终点错。 |
| `scripts/e2e/browser-watchdog.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 真实 Chrome 暂停后 newContext 被中断并回收，隔离子进程活着，已死和本进程不杀。 |
| `scripts/e2e/browser-watchdog.test.mjs` | test | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 收紧总超时到 10ms 的预算裁剪与 0ms 未启动断言；内核信号和 unrelated 存活分辨误杀。[正常对照也受限](../cards/QUALITY-E2E-SUZHOU-1.md#chrome-对照测试)，卡住时回收本次进程。[慢启动与挂起对照](../cards/QUALITY-PAL-REIMPORT-1.md#本批验收)另核创建预算。 |
| `scripts/e2e/browser-journey.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 受控拒绝原报 TypeError，修后 report.status=failed 保留 null 字符串、退出 1，两个信号监听数量复原。 |
| `scripts/e2e/errand-boundary.test.mjs` | test | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 延后或删除 draw、换访、迟到清除、未归还控制都命中 control-ready draw；未清对白不能作终点。 |
| `scripts/e2e/errand-contract.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 真实 RF 第三步前态充作起点、第一步后态充作终点原放行；修后拒绝，合法一或多步都保留。 |
| `scripts/e2e/errand-contract.test.mjs` | test | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 三段真实步幅序列，新反向断言先唯一红；再覆盖单步、多步及错 source。 |
| `scripts/e2e/errand-observer.test.mjs` | test | 已验证 | [新承接八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 6 千对象、无关续带、__proto__ 与 constructor、改动金币及顺序缺口分开反控，原始帧 0 不能走缺省。 |
| `scripts/e2e/errand-story.test.mjs` | test | 已验证 | [新承接八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 缺页、错槽、未完整、换人、早武装、原地放置、错发钱及错误行走各有指定拒因。称谓曾变原生函数，修后原名和译名均通过。 |
| `scripts/e2e/boat-game-save-domain.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 黄金样本真实 006；改 wSavedTimes、音乐、光标、fade、额外键分别拒绝。 |
| `scripts/e2e/boat-game-save-domain.test.mjs` | test | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 修复真实快照被同源副本替代的盲点，音乐和保存次数独立突变，反控错误恢复光标和 fade。 |
| `scripts/e2e/restore-input-contract.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | runtime-handoff 实际 SSR 经当前编解码器四种组合，错误身份、场景与事件顺序由相邻反控覆盖。 |
| `scripts/e2e/errand-journey.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 首轮 Reforge 菜单前传输 3069ms，终档行38.5。调整后两端34.25，006 同步。 |
| `scripts/e2e/boat-contract.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 95 行真实输入与磁盘相同，内置名地图和错屏障有独立反例。 |
| `scripts/e2e/boat-contract.test.mjs` | test | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 只改地图名或路段名即命中原失效点，错误信息按原因验证。 |
| `scripts/e2e/boat-checkpoint-contract.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 两端检查点通过，移动到提交时才载入场景的副本被拒。 |
| `scripts/e2e/boat-delivery.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 正常双端终档实际生成，非法媒体参数显式拒绝。 |
| `scripts/e2e/boat-delivery.test.mjs` | test | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 缺省关，字符串1开，空串、0、true、数字等按错误名拒绝。 |
| `scripts/e2e/boat-both.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 老 006 缺 trace 拒绝，首轮仅离村不符，再录后通过。 |
| `scripts/e2e/boat-village-handoff.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 首轮多走一步，联合比较拒绝。复录两端终点150.75,44，右向帧11。 增量见[八维表第 54 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验)。 |
| `scripts/e2e/boat-game.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 85、80 步按原计划执行，位置、对白和存读原件经比较器验证。 |
| `scripts/e2e/boat-journey.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 已从两份不同 005 终档跑过相同路线，首轮位置不同仍失败。 |
| `scripts/e2e/boat-dialogue-plan.mjs` | tool | 已验证 | [新承接八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 拼入到岛对白后同独立95行序列及真实录制核对。 |
| `scripts/e2e/boat-arrival.mjs` | tool | 已验证 | [新承接八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 首轮两端四个轨迹文件重建字节相同，单删 e203 提交来源拒绝。 |
| `scripts/e2e/recording-applicability.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 共享输入一律按生产变更，删除依赖和无效同伴须拒绝。 |
| `scripts/e2e/recording-applicability.test.mjs` | test | 已验证 | [新承接八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 已有图改边须拒，纯判定变化可留，生产与验证共用时须复审。双向增删断言实际序列化值。 |
| `scripts/e2e/obligation-registry.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 空 findings 不能抵消缺项，字符串和小数计数均拒绝。 |
| `scripts/e2e/obligation-registry.test.mjs` | test | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 缺一端、缺一域和空发现列表须给指定缺口。合法样本对照排除无条件拒绝。 |
| `scripts/e2e/infrastructure-preflight.mjs` | tool | 已验证 | [八维表第 163 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 缺参由静默成功变成用法错误，完整参数生成含双端清单的新 JSON。 [原留审](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) |
| `scripts/e2e/recorded-story-contract.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | constructor 测试旧实现误调继承函数。普通片段分别实读。 |
| `scripts/e2e/recompare-recording.mjs` | tool | 已验证 | [八维表第 164 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 旧图缺 scripts/direct-command.mjs 必须拒绝；新图链接入口与现场 acceptance JSON 深相等，0 差异、0 变更。 [原留审](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) |
| `scripts/e2e/bound-story-comparison.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 未提供散列的直接调用原误通过，正常 007 双端仍通过。未证实实际读者放行坏原件。 |
| `scripts/e2e/bound-story-recording.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 借用前驱和把重开轨迹冒充剧情均被拒绝，完整副本通过。 |
| `scripts/e2e/npc-story-scope.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 跨双界样本核片内绘制，缺时钟拒绝。 |
| `scripts/e2e/npc-story-scope.test.mjs` | test | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 提交晚于角色事件也需计入，删时钟不能借序号通过。 |
| `scripts/e2e/island-entrance.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 原件双端通过，借用前驱哈希、交换两次轨迹均失败。 |
| `scripts/e2e/island-entrance-trace.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 从两端 007 真实脚本取到完整路段、追逐与战斗前后位置。 |
| `scripts/e2e/island-game.config.mts` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | Game 恢复 006 后有原生 0x07 遭遇和三场结算。 |
| `scripts/e2e/island-reforge.config.mts` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 实际拒绝开场的同一配置能读到旧会话，修后释放，正常三战通过。 |
| `scripts/e2e/island-entrance-play.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 三战逐次核第二次请求返回 false，终点重开，非仅看进入地图。 |
| `scripts/e2e/island-game-battle.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 逐场看到原触发、奖励和回到世界，重复请求不能再次结算。 |
| `scripts/e2e/island-reforge-battle.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 真实拒绝开场两次红，锚点改正后绿。正常 007 重录并通过复比。 |
| `scripts/e2e/island-reforge-battle.test.mjs` | test | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 新会话仍能请求一次，旧请求不清空它。缺释放先红。 |
| `scripts/e2e/island-hostile-animation.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 007 普通触发三次，比较检查可见步帧与 coveredDrawOrders，不由终点替代。 |
| `scripts/e2e/island-entrance-comparison.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 双端同改朝向、总和不变的经验重分和金币整体平移原先均误过，现逐一拒绝。 |
| `scripts/e2e/game-pose-semantics.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 单坐标相机曾放行，反例和真实边缘绘制对照。 |
| `scripts/e2e/reforge-viewport-evidence.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 两条删轴反例旧实现未识别，实际裁边和可见绘制仍通过。 |
| `scripts/e2e/packed-game-world-resources.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 实际 1097 次通过，错资源拒绝，漏提交标两处缺口，错画面来源未知。 |
| `scripts/e2e/story-world-draw-resources.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 009 三种变体分类不同，007 双端独立原件复比。 |
| `scripts/e2e/sprite-resource-contract.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 串号红例在纯抽取后仍红，补整数规则后绿。 |
| `scripts/e2e/sprite-resource-contract.test.mjs` | test | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | s020/e344 与主角分别核错帧和改字节，克隆可去重但原地修改不能沿用旧值。 |
| `scripts/e2e/meal-contract.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 双端端菜、终点各删前图，旧实现误过，现四处拒绝。明确回执报错和对白、散列、场次缺失。 本次增量见[八维表第 106 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验)。 |
| `scripts/e2e/meal-journey.mjs` | tool | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | null 拒绝且诊断和来源失败，旧实现只见 sources changed。修后保留 null 和两条次因。实跑双端六例。 本次增量见[八维表第 88 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验)。 |
| `scripts/e2e/meal-cases.test.mjs` | test | 已验证 | [原路径八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 先读实际错误，十二处聚合变异按各自业务原因拒绝，禁用参数真正走 CLI 解析。 |
| `scripts/e2e/meal-actor-return.test.mjs` | test | 已验证 | [新承接八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 丢步、错帧、提前离开、异场次、控制未返和错误游标各核错误原因。错命令、错调用者和迟到绘制均不能完成。 |
| `scripts/e2e/meal-observer.test.mjs` | test | 已验证 | [新承接八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 缺菜、缺持菜帧、错误阶段、溢出和内部错误现在逐原因核拒绝。故意令完整归档读取抛错。 本次增量见[八维表第 165 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验)。 |
| `scripts/e2e/meal-journey.test.mjs` | test | 已验证 | [新承接八维与反例](../cards/QUALITY-E2E-EVIDENCE-1.md#逐文件复验) | 确认时读取整份归档即失败，首错同一性及双重次因另测。RPC 成功失败均观察时间。 本次增量见[八维表第 97 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验)。 |
| `scripts/e2e/receipt-entries.test.mjs` | test | 已验证 | [八维表第 2 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 退回词法入口会静默退出 0，导入错跑会污染唯一 loaded 输出，007 必须在读不存在的文件前报领域错。 增量见[八维表第 61 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验)。 |
| `scripts/e2e/continuous-diagnostic-handoff.mjs` | tool | 已验证 | [八维表第 3 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 真实两端修前缺前序，修后 19 个引用稳定，错配、撤放、缺前序均拒。 |
| `scripts/e2e/continuous-diagnostic-handoff.test.mjs` | test | 已验证 | [八维表第 4 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 明确两端上游身份与世界落点，替换前序 Reforge 引用只因 published stage 不符而拒；非空浏览器标签不足。 |
| `scripts/e2e/continuous-frame-parking.mjs` | tool | 已验证 | [八维表第 5 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 75ms 冻结，旧 compositor 帧不放行，16ms 后 91ms，早按和未完成帧拒绝。 |
| `scripts/e2e/continuous-frame-parking.test.mjs` | test | 已验证 | [八维表第 6 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 同字段克隆不得返回收据，park 中的按键拒绝放行，恢复后首键只在有效 tick 消费。 |
| `scripts/e2e/continuous-preflight-gate.mjs` | tool | 已验证 | [八维表第 7 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 真实 fork 传未序列化值，两监听各从泄漏 1 回到 0；双端未同时就绪仍不能进入。 |
| `scripts/e2e/continuous-preflight-gate.test.mjs` | test | 已验证 | [八维表第 8 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 提前上报的反控因 story started 失败，同步 throw 分支修前多出 onDisconnect，异步回调和断开已绿。 |
| `scripts/e2e/continuous-engine-pair.mjs` | tool | 已验证 | [八维表第 9 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | CLI 注入首 fork 拒绝由两次尝试降到一次，实进程关闭后延迟拒绝被控制器收到。 |
| `scripts/e2e/continuous-engine-pair.test.mjs` | test | 已验证 | [八维表第 10 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 旧逻辑首例多启动 reforge、末例漏报 comparison write failed，中例核首端 SIGTERM。 |
| `scripts/e2e/continuous-live-story.mjs` | tool | 已验证 | [八维表第 11 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 浏览器不可用且有旧文件，旧版抛 EEXIST，新版原异常同一对象，旧字节不变。 |
| `scripts/e2e/continuous-live-story.test.mjs` | test | 已验证 | [八维表第 12 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 第一例核失败文件的片段、状态、文本，第二例核原引用、唯一 EEXIST 标签与路径及旧字节。 |
| `scripts/e2e/continuous-chapter-parity.test.mjs` | test | 已验证 | [八维表第 13 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 第二端正确仍须拒绝首端冲突，缺源不得借用，缺对时落 needs-review 而非 TypeError。 |
| `scripts/e2e/continuous-story-recording.test.mjs` | test | 已验证 | [八维表第 14 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 一例旧版多出采集器的监听，另一例重入又抛 page lost；初稿缺 VM 导入的一次失败不作证。 |
| `scripts/e2e/continuous-media-probe.mjs` | tool | 已验证 | [八维表第 15 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 真实 3 秒 VP9/Opus 75 帧，视频 0.96/1、音频 0.994/1.014 围住 1s；虚报 7s 和停帧 3.9s 拒绝。 |
| `scripts/e2e/reforge-actor-observation.mjs` | tool | 已验证 | [八维表第 16 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 实际 main.ts 变换后执行，继承名缺页与显式 awake、quiet 四向核对。 |
| `scripts/e2e/reforge-actor-observation.test.mjs` | test | 已验证 | [八维表第 17 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 缺页与合法同名页先后读取，误继承与漏键都能失败，目标去重另锁场景系统存在。 |
| `scripts/e2e/inn-trace-plugin.mjs` | tool | 已验证 | [八维表第 18 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 补目标完整且唯一和字面 ID 写入反控，改前场景目标重复。 |
| `scripts/e2e/kitchen-trace-plugin.mjs` | tool | 已验证 | [八维表第 19 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 真实函数中 constructor 空值与自有页、__proto__ 成员缺失分别能检出，003 目录无重复。 |
| `scripts/e2e/meal-trace-plugin.mjs` | tool | 已验证 | [八维表第 20 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 25 个目标输出比对，变更集中于主入口，角色表和转场实际像素另证。 |
| `scripts/e2e/inn-observer.mjs` | tool | 已验证 | [八维表第 21 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 真实序列化入口校隐藏、消失和陈旧格，移动同帧仍需新绘制。进度 order 按实际事件、绘制、资源最大值复算，不再用 eventCount。 |
| `scripts/e2e/inn-observer.test.mjs` | test | 已验证 | [八维表第 22 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 取独立格坐标 107、-32，混入消失者或沿用旧位置都会失败。进度 order 按实际事件、绘制、资源最大值复算，不再用 eventCount。 |
| `scripts/e2e/kitchen-observer.mjs` | tool | 已验证 | [八维表第 23 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 仅写一次资源预期进度 0 而非 -1，再验位移不换动画仍采样。 |
| `scripts/e2e/meal-observer.mjs` | tool | 已验证 | [八维表第 24 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 资源先到时三个末序从 -1 纠正为 0，冷归档 getter 和终态义务仍验证。 |
| `scripts/e2e/story-observer-draws.test.mjs` | test | 已验证 | [八维表第 25 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 头值 -1、资源末序 0、三种 004 投影和同帧坐标变化形成独立反证。 |
| `scripts/e2e/script-causal-observer.mjs` | tool | 已验证 | [八维表第 26 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 故意让生命周期快照抛错，外部监听留存且无迟到取消，恢复等待的原实体和原快照都可追溯。 |
| `scripts/e2e/script-causal-observer.test.mjs` | test | 已验证 | [八维表第 27 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 旧代码残留第二个监听或遗漏字面键，各自唯一失败，保留因果相位与来源身份断言。 增量见[八维表第 63 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验)。 |
| `scripts/e2e/actor-recording-contract.mjs` | tool | 已验证 | [八维表第 28 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 两端 002 各单改九项，原均放行现均拒绝。001–006 共 46877 行含重复出现的 NPC 原件通过。 |
| `scripts/e2e/inn-input-plan.mjs` | tool | 已验证 | [八维表第 29 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 双端核每步、独立端点、变更来源及单次传送；固定 Game 1344,288 至 1168,376。 |
| `scripts/e2e/inn-navigation.mjs` | tool | 已验证 | [八维表第 30 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 越界序号、重复、倒序不能在过滤时隐藏，六份轨迹 28/82/107 步和 1/13/43 次非步行不变。 |
| `scripts/e2e/inn-navigation.test.mjs` | test | 已验证 | [八维表第 31 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 即使发生在起点前也拒无效记录，单改场景或开始时点均归为 placement。 |
| `scripts/e2e/inn-timing-intent.mjs` | tool | 已验证 | [八维表第 32 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 真实 e60 五次单改分别命中，合法 15 次固定等待和 14 段动作保持通过。 |
| `scripts/e2e/inn-timing-intent.test.mjs` | test | 已验证 | [八维表第 33 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 同改时长和截止仍须拒绝，单改合同、先后、计时器或失钟均匹配对应原因。 |
| `scripts/e2e/inn-presentation-intent.mjs` | tool | 已验证 | [八维表第 34 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 改 26 个真实绘制记录使用可解码开门帧，资源证明仍有效，原时序漏报现拒绝。另一渲染轴原已报错。 |
| `scripts/e2e/inn-presentation-intent.test.mjs` | test | 已验证 | [八维表第 35 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 双门提前开、错资源及后续闪回；实际 0/1/2 与 1/0/1 两序列，保留被裁切、隐藏和错访次用例。 |
| `scripts/e2e/hall-pose-test-fixture.mjs` | tool | 已验证 | [八维表第 36 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 选中帧必须为同一帧列对象，实际错误帧会改变期望序列。 |
| `scripts/e2e/hall-pose-replay.mjs` | tool | 已验证 | [八维表第 37 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 两份双端记录共 34 项时间证据摘要无变化，控制释放和提前开门反证保持。 |
| `scripts/e2e/hall-motion-cadence.mjs` | tool | 已验证 | [八维表第 38 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 两片各改 dt、周期、tick、移除第二提交、漏相应绘制，十次均命中应有原因。 |
| `scripts/e2e/initial-presentation-source.mjs` | tool | 已验证 | [八维表第 39 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 替换开门前画面的 26 帧不能改变输入，缺少或持有自动步态的种子不能放过。 |
| `scripts/e2e/kitchen-presentation-intent.mjs` | tool | 已验证 | [八维表第 40 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 连续实录 44 绘选 1、96 设 0、102 绘选 0。校验误拿 97 的缓存当新绘。修后分核设置者、同访上绘与当前首绘，旧录仍拒绝来源差异。 同页 568 号等待换会话、失激活、错门访问号、错活动号均拒。 |
| `scripts/e2e/kitchen-presentation-intent.test.mjs` | test | 已验证 | [八维表第 41 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 只改投影和只改第二次显示分别拒绝。同页设置后先断言缓存 1 与覆盖值 0，错换前绘、当前绘分别捕获。 |
| `scripts/e2e/kitchen-timing-intent.mjs` | tool | 已验证 | [八维表第 42 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 原版 0 帧至少一拍、L364 作者 600ms 与实际注册时间分开破坏，另核运动五类错误。 |
| `scripts/e2e/kitchen-timing-intent.test.mjs` | test | 已验证 | [八维表第 43 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 分别改源顺序、0 帧、e56、作者时长和计时器；缺门、边界相等和漏绘须在等待理由失败。 原接受会话变化，现分别错会话、epoch、访问、连续序号均拒，原记录未被覆盖。 |
| `scripts/e2e/trace-refinement.mjs` | tool | 已验证 | [八维表第 45 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 继承标签 constructor 必须 unknown；故障对象按身份抛回，不能伪装证据拒绝。 |
| `scripts/e2e/trace-refinement.test.mjs` | test | 已验证 | [八维表第 46 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 独立写死 count、两表与失败下标，另测继承键与异常身份。 |
| `scripts/e2e/actor-recording-contract.test.mjs` | test | 已验证 | [八维表第 48 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 锚必须唯一，改后继状态不得回改快照，只改状态也能触发采集上限。 |
| `scripts/e2e/causal-recording-contract.test.mjs` | test | 已验证 | [八维表第 49 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 核首个失败指令之前的命令数、顺序和接收数，错行拒绝，数组 ID 和伪 owner 必须 unknown。 |
| `scripts/e2e/persistent-effect-model.test.mjs` | test | 已验证 | [八维表第 50 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 改写每个宿主效果、借另一 run 的写入、丢终态、改绝对坐标分别检查拒绝或未知。 增量见[八维表第 116 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验)。 |
| `scripts/e2e/rendered-motion.test.mjs` | test | 已验证 | [八维表第 51 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 每次只改一步、时钟、状态或画面，命中对应规则；相机按队伍提交反推。 增量见[八维表第 130 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验)。 |
| `scripts/e2e/script-execution-contract.test.mjs` | test | 已验证 | [八维表第 52 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 逐条丢命令、空运行、未就绪就续接、越访或不支持的叶子不能成功。 增量见[八维表第 67 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验)。 |
| `scripts/e2e/story-runtime-test-fixture.mjs` | tool | 已验证 | [八维表第 53 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 拆分后两种渲染入口和原始宿主模型都由真实模块执行，模块缺失直接冒泡。 增量见[八维表第 11 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验)。 |
| `scripts/e2e/continuous-action-origin.mjs` | tool | 已验证 | [八维表第 54 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 从 003 和 005 实录取出 8 条成立记录，去掉三侧编号原误认 8 条，现 0；另拒绝覆盖层冒名、输入相位和后来缓存。 |
| `scripts/e2e/continuous-action-origin.test.mjs` | test | 已验证 | [八维表第 55 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 同场新缓存必须遮住旧值，改准备帧和只改使用帧各自失效；三条承认错误的反控逐条先失败。 |
| `scripts/e2e/continuous-action-policy.mjs` | tool | 已验证 | [八维表第 56 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 1、6、24 段及 hold 各自有固定毫秒期望，0、小数和 25 不放行。 |
| `scripts/e2e/continuous-action-policy.test.mjs` | test | 已验证 | [八维表第 57 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 给定固定 240000、1440000、5760000、43200000，停播不能绕开计数。 |
| `scripts/e2e/continuous-route.mjs` | tool | 已验证 | [八维表第 58 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 上段与前驱同时缺失原来相等通过，现拒绝；换文档和恢复动作另拒。 |
| `scripts/e2e/continuous-route.test.mjs` | test | 已验证 | [八维表第 59 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 替换文档、错前驱、Game 恢复和两端缺据逐理由测试；1200,1336 转 121,46，相邻一格与带高度另查。 |
| `scripts/e2e/continuous-checkpoint.mjs` | tool | 已验证 | [八维表第 60 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 实际双端 12 份坐标全部成立，缺朝向 12 份和客人重复两份不再放行，缺场景由单元隔离。 |
| `scripts/e2e/continuous-checkpoint.test.mjs` | test | 已验证 | [八维表第 61 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 003 小步漂移和转向、018 形状错、002 客人重号或大娘未至、001 缺朝向及 002 缺场景均须命中各自原因。 |
| `scripts/e2e/continuous-causal-window.mjs` | tool | 已验证 | [八维表第 62 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 12 份实录的 10 处边界分别换文档、编号、前驱对象；有尾段时再倒拨时钟，全部拒绝。 |
| `scripts/e2e/continuous-step-preflight.mjs` | tool | 已验证 | [八维表第 7 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 017 原摘要 00458155… 仍核 56，三份重新绑定摘要的错归属副本均被拒。上批末次 24 个原件共 4342 步、177 次等待，没有缺片。 [原留审](../cards/QUALITY-E2E-CHAPTER-1.md#自动步归属留审) |
| `scripts/e2e/continuous-acceptance.test.mjs` | test | 已验证 | [八维表第 64 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 同步篡改报告及计划才检前驱，错端 checkpoint、借 story 代 saves、边界读档或改菜单动作各命中目标；手写线上对象。 |
| `scripts/e2e/save-handoff.test.mjs` | test | 已验证 | [八维表第 65 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 旧错源因三处同引用会先在依赖失败；现在九种错误各核具体层，包括仅 core 变化。 |
| `scripts/e2e/kitchen-counterexamples.mjs` | tool | 已验证 | [八维表第 66 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 真实失败头原先也报 56/56。现在拒绝，原两份通过输入上 55 个变异逐项命中 kitchenTiming.errors 与顶层发现。 增量见[八维表第 60 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验)。 |
| `scripts/e2e/story-journey.mjs` | tool | 已验证 | [八维表第 67 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 已有脚本继承、筏子切段与迟归档时序，新增后续安装抛错必保留原错且无漏监听。 |
| `scripts/e2e/story-journey.test.mjs` | test | 已验证 | [八维表第 68 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 初始化第二步抛错时只旧版遗留监听。已有首输入先于归档、禁止带未完动作换段断言保留。 |
| `scripts/e2e/continuous-causal-observation.mjs` | tool | 已验证 | [八维表第 69 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 原观察器重排触发五处挂点断裂，接口化后恢复。双端各六段原件和篡改顺序、来源、时钟复验。 |
| `scripts/e2e/continuous-chapter-probes.mjs` | tool | 已验证 | [八维表第 70 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 两端真实绘制模块经 AST 找唯一调用，切段后旧目标收不到下一帧。 |
| `scripts/e2e/continuous-chapter-probes.test.mjs` | test | 已验证 | [八维表第 71 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 比对预期载荷与切段后实际收到的帧，缺挂点、多挂点或继续投递都会失败。 |
| `scripts/e2e/input-ledger.mjs` | tool | 已验证 | [八维表第 72 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | throw null 和同时坏掉的日志及键盘均能复现原问题。改后原错保留，失败记录不能通过登账。 |
| `scripts/e2e/input-ledger.test.mjs` | test | 已验证 | [八维表第 73 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 旧版吞 null、双错丢一，去掉 fragment 所有权仅跨段断言失败。未知作用域、释放缺失分别核拒因。 |
| `scripts/e2e/committed-route.mjs` | tool | 已验证 | [八维表第 74 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 首输入和松键读拒绝 null、同帧断连、缺 actor 正反例，错误聚合与精确非重试序列可观测。 |
| `scripts/e2e/committed-route.test.mjs` | test | 已验证 | [八维表第 75 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 校验真实一次 down/up、目标朝向与两端同一 holdId，换位、重访、回转均拒。额外提交后退回原位也拒。 |
| `scripts/e2e/route-browser-fixture.mjs` | tool | 已验证 | [八维表第 76 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 先投子帧与过期 id 都不得释放，再投同主帧正确载荷。变异去掉场景目标时真实交接失败。 增量见[八维表第 183 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验)。 |
| `scripts/e2e/committed-route-receipt.test.mjs` | test | 已验证 | [八维表第 77 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 去掉上界过滤即多入一格，零输入改成有输入必须报缺提交。同号重复回执不得覆盖第一条。 |
| `scripts/e2e/standing-party-input.test.mjs` | test | 已验证 | [八维表第 78 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 放行泄漏的 keyup 后指定断言失败。剥去拒收证据、失败重试及晚松键都核到具体 issue。 |
| `scripts/e2e/fixed-route-handoff.test.mjs` | test | 已验证 | [八维表第 79 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 提前提交、已就绪及缺出口均禁止发布腿；移除出口条件只击中缺出口子例。 增量见[八维表第 182 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验)。 |
| `scripts/e2e/route-keyup-handoff.test.mjs` | test | 已验证 | [八维表第 80 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 恢复真值判错或漏等队列分别只击中 lost receipt 和 queued keydown also fails，核原始错误身份与顺序。 |
| `scripts/e2e/continuous-story.mjs` | tool | 已验证 | [八维表第 81 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 重复复制一条合法路线原先通过，改后拒绝。六段实录上下键和 006 两次相同方案不同编号仍通过。 |
| `scripts/e2e/continuous-story.test.mjs` | test | 已验证 | [八维表第 82 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 对调引擎、改厨房屏障文字分别在对应断言失败，乱序、失败和专测模式按拒因核。 |
| `scripts/e2e/kitchen-input-plan.mjs` | tool | 已验证 | [八维表第 83 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 双端独立及同页四条过程的每一步、方案及结束点匹配，未用终点代替实际玩家最后一步。 |
| `scripts/e2e/story-input-plans.mjs` | tool | 已验证 | [八维表第 84 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 内建名称旧版错进展开器，现按缺方案拒。两端共 60 条现场路线逐步吻合，包括 006 重复交互、005 守卫分支相差两步。 |
| `scripts/e2e/meal-approach-proof.mjs` | tool | 已验证 | [八维表第 85 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 四份真实记录改 id、加同阶段、换场景原先漏报，修后与缺阶段均按预期拒绝。 |
| `scripts/e2e/meal-menu.mjs` | tool | 已验证 | [八维表第 86 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 两类现场菜单输入一致。左右光标、未知面板、未持有及目标选择有独立拒因。 |
| `scripts/e2e/meal-menu.test.mjs` | test | 已验证 | [八维表第 87 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 去掉等待、交换按键或提前确认均在导航反例失败。另核非法视图的具体原因。 |
| `scripts/e2e/kitchen-contract.mjs` | tool | 已验证 | [八维表第 89 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 实录两处旧误收，三项红含一项拒因补全。原件两端单跑和同页共 4 份各 14 行 12 段；改来源、姿态、缺图断言均拒。 |
| `scripts/e2e/kitchen-contract.test.mjs` | test | 已验证 | [八维表第 90 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 删提交重接前态后只因缺 12 段报错，单破连续性另断，缺 draw 不靠 seq 失败。错说话人、重复、移动与隐藏各核理由。 |
| `scripts/e2e/kitchen-handoff.test.mjs` | test | 已验证 | [八维表第 91 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 旧版本更改同时更新 bytes 与 SHA 后检具体版本值，改恢复帧和前件分别匹配错误来源。改初始步有游标时成功，改游标和无游标入口失败。 |
| `scripts/e2e/kitchen-observer.test.mjs` | test | 已验证 | [八维表第 92 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 输入页在记录后改字，取样仍归原 scene、engine 和文本；改 progress 和 route 引用不改证据。 |
| `scripts/e2e/kitchen-trace-plugin.test.mjs` | test | 已验证 | [八维表第 93 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 相机抛错核原错误对象且 commit 始终在推进后；两端删改 leader draw 都得锚点错。 |
| `scripts/e2e/kitchen-journey.mjs` | tool | 已验证 | [八维表第 94 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 实入口注入拒绝 null、诊断失败与来源复核，红转绿。两份恢复跟踪采样点不同，不删。 |
| `scripts/e2e/journey-finalization.mjs` | tool | 已验证 | [八维表第 95 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 两条真实屏障实现注入故障，均保留首错与标签，次错另存。 |
| `scripts/e2e/journey-finalization.test.mjs` | test | 已验证 | [八维表第 96 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 按错误对象、内容、顺序和 saveBarriers 判别，真值判断与换错两个单点反控分别致红。 |
| `scripts/e2e/inn-contract.mjs` | tool | 已验证 | [八维表第 98 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 旧报告换引擎、改 HP 重绑 SHA、借错场景、取休眠阶段均可误收。真回放和隔离变异逐项拒绝。 |
| `scripts/e2e/inn-contract.test.mjs` | test | 已验证 | [八维表第 99 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 删移动后修 seq 仍丢前态；错场、同页擦行、过早给钱、延迟入房各命中独立断言。 |
| `scripts/e2e/inn-predecessor.test.mjs` | test | 已验证 | [八维表第 100 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 两端仅降 HP 重算 SHA 仍拒；另核错误恢复、模板、引擎和两处版本。 |
| `scripts/e2e/inn-dialogue-hold.test.mjs` | test | 已验证 | [八维表第 101 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 2999ms、打字中、借同段、换页再回、起终同位但中间移动、异场恢复分别拒绝。 |
| `scripts/e2e/inn-handoff.test.mjs` | test | 已验证 | [八维表第 102 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 每个错误游标、下一天绑定、越段派发逐项检拒因；控制恢复但画面仍有客人不结束。 |
| `scripts/e2e/inn-trace-plugin.test.mjs` | test | 已验证 | [八维表第 103 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 入口参数、实写 499、自动推进 500 有意不同；路障检查实际返回与原错误对象；区分主动输入和让步。 增量见[执行表第 73 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#调试预设与世界归属)。 |
| `scripts/e2e/inn-journey.mjs` | tool | 已验证 | [八维表第 104 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 首次实跑两个端点四个窗口均错位仍报过，修复后四个区间均在目标页内，最后均恢复移动。中间误传 until 实参导致超时也留档。 |
| `scripts/e2e/game-save-world.mjs` | tool | 已验证 | [八维表第 105 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 真实两端校验中 Game 只改 HP 即拒，即便重算文件哈希。 |
| `scripts/e2e/inn-dialogue-review.mjs` | tool | 已验证 | [八维表第 107 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 历史真源插入倒序错姿原会出片，修后无片无回执。当前译文漂移拒绝，冻结原文两端各 14 段且哈希、音轨通过。 |
| `scripts/e2e/inn-dialogue-review.test.mjs` | test | 已验证 | [八维表第 108 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 同一错姿时间正常报错帧，倒退或交叠报时钟；移除前置校验指定例失败。 |
| `scripts/e2e/inn-touch-lead.mjs` | tool | 已验证 | [八维表第 109 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 四份同页轨迹分别改到达 tick 与首阶朝向，共八项指定拒因。前两次删图先撞上游，不计作节拍证据。 增量见[八维表第 46 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验)。 |
| `scripts/e2e/inn-standing-counter.mjs` | tool | 已验证 | [八维表第 110 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 实录绘制 9466 站姿 9 及两次屏外提交。换为原资源 11 和 10 均因 e60 步态拒绝，只有 10 另触发移动差异。 |
| `scripts/e2e/dialogue-speaker.mjs` | tool | 已验证 | [八维表第 111 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 实际 s001 的 dlg.1318 隔离改成已有李逍遥称谓，修前仍给李大娘，修后正确；移除 override 指定例失败。 |
| `scripts/e2e/dialogue-speaker.test.mjs` | test | 已验证 | [八维表第 112 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 未知人、缺词与内置属性缺项拒绝，登记同名仍取值。删覆盖行为确红。 |
| `scripts/e2e/opening-matrix.mjs` | tool | 已验证 | [八维表第 113 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 真实报告两份均过。顺序逆置并同步交换时钟、重放、清空已显示前缀、重复行、页数、归属、错误阶段共九处此前误收，逐项拒绝。 |
| `scripts/e2e/opening-matrix.test.mjs` | test | 已验证 | [八维表第 114 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 初版假 speaker 被新校验提前拒，改用已登记错误称谓；推迟替身时同步递增后续样本，唯一拒因为替换次序。 |
| `scripts/e2e/opening-matrix-observer.mjs` | tool | 已验证 | [八维表第 115 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 旧 lastScene 令 s003 的页面归到 s001；真实序列化观察器先红后绿，强置旧场指定例红。 |
| `scripts/e2e/opening-matrix-observer.test.mjs` | test | 已验证 | [八维表第 116 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 新场景不得回写旧页；屏蔽全量读取仍能取末页文字。稀疏改变、漏 commit、600 上限和双次绘制原断言保持。 |
| `scripts/e2e/opening-policy.mjs` | tool | 已验证 | [八维表第 117 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 实际记录从首句到可控 23 次确认；去地图归属和去对白状态各命中专测。 |
| `scripts/e2e/opening-policy.test.mjs` | test | 已验证 | [八维表第 118 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 更换地图但保留文字、错视频、漏行、未知场景、菜单及战斗均拒，等候阶段变化不能被忽略。 |
| `scripts/e2e/reforge-opening-policy.mjs` | tool | 已验证 | [八维表第 119 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 从真报告置保留槽 retained 会冒充当前页；修为只认 waiting-input/auto-advance。自报和屏幕内容分验。 |
| `scripts/e2e/reforge-opening-policy.test.mjs` | test | 已验证 | [八维表第 120 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 错 ID、typing、retained、正文为键名、未播完视频各拒。只改位置或非零渐变不应推进。 |
| `scripts/e2e/reforge-save-world.mjs` | tool | 已验证 | [八维表第 121 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 旧比较消去错误容器，实录替换表为 null、数组、数值及错误演员字段均拒，正常摘要未变。 |
| `scripts/e2e/reforge-save-world.test.mjs` | test | 已验证 | [八维表第 122 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 原快照不变、空状态确实移除、技能次数保留、预备角色毒抗 0 不静默删除。 |
| `scripts/e2e/journey-log.mjs` | tool | 已验证 | [八维表第 123 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 上限 1 的第二项拒且首项不变。把小于改为小于等于会红。 |
| `scripts/e2e/opening-timing.mjs` | tool | 已验证 | [八维表第 124 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 实录 Game 12/4/13、RF 12/4/14，八项错误旧会通过，修后拒因精确。 |
| `scripts/e2e/opening-timing.test.mjs` | test | 已验证 | [八维表第 125 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 对白内往返端点不变，但必须报告 5、6 位移并影响双端结果；漏等待、来源、重入和伪控制各核拒因。 |
| `scripts/e2e/opening-trace.mjs` | tool | 已验证 | [八维表第 126 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 同窗往返、删真实 commit、调用后改对白、溢出和坏位置，及被观察函数原错同一性。 |
| `scripts/e2e/opening-trace-plugin.mjs` | tool | 已验证 | [八维表第 127 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 新增自增、合并赋值、下标内嵌写入原会漏过，三红后逐一拒绝。真实输出和 anchors 与基点逐项相同。 增量见[执行表第 62 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#页面启动与回滚)。 |
| `scripts/e2e/opening-trace.test.mjs` | test | 已验证 | [八维表第 128 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 删钩后第二次进入明确报未观察移动；坏值不抛进游戏，溢出有标志，原错不被替换。 |
| `scripts/e2e/game-field-sprite-trace.test.mjs` | test | 已验证 | [八维表第 129 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 1513/1516 真指令和 2.rle 正反帧像素必异。第二个绘制失败不留完整观测，挂起为零。 |
| `scripts/e2e/scene-lifecycle-trace.test.mjs` | test | 已验证 | [八维表第 130 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 原错身份、失败无 ready，承诺兑现前不得早报就绪；成功后核顺序。 增量见[八维表第 26 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验)。 |
| `scripts/e2e/opening-trace-plugin.test.mjs` | test | 已验证 | [八维表第 131 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 丢函数名、加写点、绘制失败均有专属原因或状态。成功清页与自动关闭次帧才清形成对照。 增量见[八维表第 23 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验)。 |
| `scripts/e2e/trace-source-fixture.mjs` | tool | 已验证 | [八维表第 132 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 跨实函数验证正常、早退和原有异常；缺或重名不选第一个。 |
| `scripts/e2e/opening-terminal-motion.mjs` | tool | 已验证 | [八维表第 133 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 九组路径破坏、镜头偏移、错帧、缺隐藏绘制和拿错裁剪帧均不获原结论；首绘后的闪变单独报错。 |
| `scripts/e2e/opening-hold-intent.mjs` | tool | 已验证 | [八维表第 134 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 真实 001 录制上篡改结束时刻和移动时钟均从误过转为留审；修复前后保留原件。 |
| `scripts/e2e/world-paint-clock.mjs` | tool | 已验证 | [八维表第 135 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 同帧号冻结标志冲突及实录绘制负间隔原误过，现拒绝。正序区间原值不变。 |
| `scripts/e2e/world-paint-clock.test.mjs` | test | 已验证 | [八维表第 136 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 首次检查严格核 activeMs、drawMs、帧数或应走步数，单改一个字段再锁拒因。 |
| `scripts/e2e/script-wait-receipt.mjs` | tool | 已验证 | [八维表第 137 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 把 RF 第 1713 条结束时刻调早 200ms 仍有相同帧号，旧过新拒；真实 Game 60ms 重绘继续通过。 |
| `scripts/e2e/script-wait-receipt.test.mjs` | test | 已验证 | [八维表第 138 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 原等待后第一张图必须与原件同对象。结束自报与其 clock 同时伪造，仅外部时钟可驳回。 |
| `scripts/e2e/script-wait-gates.mjs` | tool | 已验证 | [八维表第 139 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 实运行等待恢复、重复释放、错 owner、错 gate 与首帧漏绘由开场因果专测覆盖。 增量见[八维表第 47 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验)。 |
| `scripts/e2e/dialogue-execution.mjs` | tool | 已验证 | [八维表第 140 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 原生渲染先绘制后关闭；错资源、未展示整页和漏消费分别被拒。 |
| `scripts/e2e/story-execution-specs.mjs` | tool | 已验证 | [八维表第 141 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 逐段核必选项数和真实 runId，一次删一条结束共 49 次不再能证明。 |
| `scripts/e2e/story-execution-contract.mjs` | tool | 已验证 | [八维表第 142 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 六段 49 个末行删除均命中 required-run-ended，缺证返回 unknown；错脚本或目标属拒绝。 |
| `scripts/e2e/story-motion-contract.mjs` | tool | 已验证 | [八维表第 143 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 同帧异钟、继承方向和速度原先漏报；四速逐步对照真实 walkTick。 |
| `scripts/e2e/story-motion-contract.test.mjs` | test | 已验证 | [八维表第 144 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 正轨迹先验零运动；只改冻结位必须报时钟错，方向与速度分别报领域错，20 步防不终止。 |
| `scripts/e2e/story-pose-contract.mjs` | tool | 已验证 | [八维表第 145 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 006 追到 59 处 s005/e116，错船帧、错清步态与超宽声明均有对照。 |
| `scripts/e2e/story-pose-contract.test.mjs` | test | 已验证 | [八维表第 147 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 错 y、错帧、清步态和船动画替换逐个可判；方向宽度 2 的 32 次方原来抛 RangeError。 |
| `scripts/e2e/story-presentation-intent.mjs` | tool | 已验证 | [八维表第 148 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 006 同一个计时器加第二次结束或换 runId 均拒绝；未结束前缀仍可识别。 增量见[八维表第 55 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验)。 |
| `scripts/e2e/story-hold-schedule.mjs` | tool | 已验证 | [八维表第 149 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 同为缺失 ID 的首尾曾配对成功，工作号和指令号分别留反例；丢结算后前进仍失败。 |
| `scripts/e2e/story-hold-schedule.test.mjs` | test | 已验证 | [八维表第 150 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 缺工作号、空指令、错 run、双结束在修前分别缺异常；修后匹配具体原因。 |
| `scripts/e2e/coordinate-evidence.mjs` | tool | 已验证 | [八维表第 151 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 独立正投影核 ［1264,1096］、船行 75.75、负轴、原点及八分之一格；舍入对照确实区分。 |
| `scripts/e2e/causal-recording-contract.mjs` | tool | 已验证 | [八维表第 152 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 原同址重入允许，丢派发、伪主和嵌套数组伪装的 dlg 行从真实观测单点变异。 |
| `scripts/e2e/game-opening.mjs` | tool | 已验证 | [八维表第 153 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 本轮 36 次输入，经正式旧的回忆加载槽 1；首绘、里程碑顺序及投影均有改坏验证。 |
| `scripts/e2e/reforge-opening.mjs` | tool | 已验证 | [八维表第 154 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 实跑可复读，投影加入额外状态会失败；姿态和演员比较另有实录错帧。 |
| `scripts/e2e/trace-prototype-check.mjs` | tool | 已验证 | [八维表第 155 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 用新录 001 获得 6 个真实错证；第二次同路径 EEXIST，原文件 SHA-256 不变。 |
| `scripts/e2e/continuous-chapter-parity.mjs` | tool | 已验证 | [八维表第 8 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 原 24 对重算全通过。只改 004 第 8951 条 runnerId 105→106 并重绑副本，001–003 过、004 出专项诊断且已有其他拒绝、005 被阻止。 [原留审](../cards/QUALITY-E2E-CHAPTER-1.md#自动步归属留审) |
| `scripts/e2e/continuous-story-evidence.mjs` | tool | 已验证 | [八维表第 157 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 只替首端的同名依赖原会被覆盖，另测无输入；006 无录制暂停也仍需 005。 |
| `scripts/e2e/continuous-story-replay-both.mjs` | tool | 已验证 | [八维表第 158 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 启动失败与异步比较分别验。018 中断只放行前 17 段，023 实拍时序越界只放行前 22 段。新执行逐段双端核至 024。 增量见[执行表第 34 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#自动动作与现场恢复)。 |
| `scripts/e2e/continuous-chapter.config.mts` | tool | 已验证 | [八维表第 3 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#逐文件复验) · [八维表第 159 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 两端版本参数、异树对照，地图、恢复、战斗和停帧装配顺序复核。 |
| `scripts/e2e/continuous-early-parity.mjs` | tool | 已验证 | [八维表第 160 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 六段原件逐一复比，错误步态模型会在 006 失败；来源变化独立报告，不把旧段算同版通过。 |
| `scripts/e2e/early-live-story.mjs` | tool | 已验证 | [八维表第 161 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 对照 001–006 真实原生链及移除记录字段的反证，005/006 长记录不得默补空持久化。 |
| `scripts/e2e/continuous-story-recording.mjs` | tool | 已验证 | [八维表第 162 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 未 arm 退出和二次中止分别核外部监听与原始错误。双端实录还核同页 24 次标记、暂停投影和完整原片。 |
| `scripts/e2e/continuous-acceptance.mjs` | tool | 已验证 | [八维表第 166 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 六段真实动作带通过，逐项变顺序、按键、路径、检查点和动作边界均拒绝，001 还核链接入口。 |
| `scripts/e2e/continuous-story-report.mjs` | tool | 已验证 | [八维表第 167 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 正式命令先以 111152207 字节覆盖 34 字节；修后 EEXIST 保留原哈希，新路径内容与原成功结果逐字节相同。 |
| `scripts/e2e/continuous-story-split.mjs` | tool | 已验证 | [八维表第 168 行](../cards/QUALITY-E2E-CHAPTER-1.md#逐文件复验) | 未过首闸的控制器原报空引用，修后独占写拒绝报告并明确缺 001。全章重比 24 段，再逐端核 24 个实拍标记、画面和双侧后半程音轨。 |
| `scripts/e2e/automatic-step-projection.mjs` | tool | 已验证 | [八维表第 2 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 017 原 56 步通过，三个副本分别换实体、runner、访次均拒；024 批 4342 步中 17 步没有本窗命令及登记，窗内有命令缺登记另拒。 |
| `scripts/e2e/automatic-step-projection.test.mjs` | test | 已验证 | [八维表第 3 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 首轮 11 个反例、补齐后 15 个均因未拒错误而红；缺目的地原先触发读空对象错误，现断言具体缺口，检查缓存游标、旧实例余姿和下场首画。 |
| `scripts/e2e/automatic-step-retirement.mjs` | tool | 已验证 | [八维表第 4 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 反转续点、删目标场景或首画、插原场画、改旧实例位置分别拒绝；两种正常退出正例均留。 |
| `scripts/e2e/automatic-step-continuation.mjs` | tool | 已验证 | [八维表第 5 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 正式姿态投影后改高度并连同矩形一起改仍被旧逻辑接受；换精灵定义保留资源名也漏检，现均拒。 |
| `scripts/e2e/automatic-step-continuation.test.mjs` | test | 已验证 | [八维表第 6 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 边缘六个反例分别限定错误的 actual 和 expected。最初高度探针先被底层挡下，修正为原始姿态和选帧同步后两个反例均为未抛错，再验修复。 |
| `scripts/e2e/motion-slot-contract.mjs` | tool | 已验证 | [八维表第 9 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 真实队列 9 个漏拒反例，另有 4 个已拒；从 005 的第 11 访到 006 第 1 访仍合法。017 原件 61 槽，变更实体、runner 或访次均拒。 |
| `scripts/e2e/motion-slot-trace.mjs` | tool | 已验证 | [八维表第 10 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 正式插件重复调用与双写先漏拒后拦截；真实 TS 的九处输出前后同摘要 d17736d2，取证不变。 |
| `scripts/e2e/motion-slot-contract.test.mjs` | test | 已验证 | [八维表第 12 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 撤销精确要求 AbortError，另验五槽、两次取消、一次即时丢弃及续点。逐个换 runner、命令、访次、节拍均按指定原因失败。 |
| `scripts/e2e/motion-session-fixture.mjs` | tool | 已验证 | [八维表第 13 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 传入合法但非移动的 wait，原为属性异常，现拒绝并指明指令，且两个队列均空；真实三种移动能入队。 |
| `scripts/e2e/motion-cadence.test.mjs` | test | 已验证 | [八维表第 14 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 独立固定横坐标 0.5→0.875→1.25，验到达才入续点；少首步、缺末步、改目标均被拒。慢行另核错拍、漏接管与三次有效保持。 |
| `scripts/e2e/entity-action-trace.mjs` | tool | 已验证 | [八维表第 15 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 正式插桩后的主回调依次设遇敌、进场、退出，游戏实耗时 0、0、20；前两次旧记录均为 false，现与暂停一致。 |
| `scripts/e2e/entity-action-contract.mjs` | tool | 已验证 | [八维表第 16 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 实测 0→60ms 曾误拒；错换播放器、实体、选择槽位以及装入另一份同值副本原漏拒，现分原因拒绝。旧录制含压缩的宫殿循环，不将其视为原始逐步事件。 |
| `scripts/e2e/entity-action-restoration.mjs` | tool | 已验证 | [八维表第 17 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 缺快照号、读档前旧改动、错实体、未来捕获均拒；本次加载后定位同一角色清 gait 仍通过。首次提取误用了局部变量，静态和实测均留失败记录。 |
| `scripts/e2e/scene-runtime-source-fixture.mjs` | tool | 已验证 | [八维表第 18 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 对同一命名制造缺失、重复两次均拒，正常源码可取；合用全插件初次暴露缺少投影记录口，补接后核提交前后姿态。取消后不允许残留登记。 |
| `scripts/e2e/entity-action-contract.test.mjs` | test | 已验证 | [八维表第 19 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 先采实错。要求继承输出非空且与相同原运行后缀一致；变动单一来源、推进者、时长、页绑定等均由指定断言拒绝。正常清步态与另一人及过早命令对照。补入异地转向及定位时夹带额外朝向的对照。 |
| `scripts/e2e/entity-action-session-fixture.mjs` | tool | 已验证 | [八维表第 20 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 不同宿主状态可独立触发暂停。预检复用输入而重访使用另一个对象，选择保留显式绘制边界。 |
| `scripts/e2e/runtime-handoff-fixture.mjs` | tool | 已验证 | [八维表第 21 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 拆分时旧 readMotion 残留报错，删后暴露提前播发初始帧，首帧交回具体场景；真实等待与续点分开通过。 |
| `scripts/e2e/runtime-resumed-step.test.mjs` | test | 已验证 | [八维表第 22 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 9 个单点篡改分别绑定提交、续点下标、摘要、阶段、快照、演员、两端场次与完成原因；重复位移另拒。手写终点、槽归零、无宿主错误同时成立。 |
| `scripts/e2e/runtime-handoff-trace.mjs` | tool | 已验证 | [八维表第 24 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 实际插件一行有分号曾拒、两次写曾收，修正后符合单次；此步四项正常转换哈希不变。后续 constructor 早退反例实得 Object，改为携带原读取值后 88 项绿。 |
| `scripts/e2e/scene-lifecycle-trace.mjs` | tool | 已验证 | [八维表第 25 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 改为吞错后原入口未拒；首版打印有父链的 AST 时进程 SIGKILL，具体系统原因未定。改只断言 catch 缺席后独测、限并发和原并发均过。两版 Game 三条成功尾以及两端场景插桩输出逐字节相等；002 的源码指纹变化仍如实保留。 |
| `scripts/e2e/runtime-handoff.test.mjs` | test | 已验证 | [八维表第 27 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 最初跨场拼入无效存档遭正式校验拒绝。改按真实载入输入。对逐字段损坏、错场次、跨执行者计时、缺快照分别断言原因，暂停 1 秒后余量仍为 100ms，耗尽后不新建等待。 运行者被替换的副本原可通过，现拒绝。 |
| `scripts/e2e/runtime-handoff-contract.mjs` | tool | 已验证 | [八维表第 28 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 六处身份或时序错配原未拒绝，合法空缺场景原误拒。按真实出现的加载更新基准，起止、提交及剩余量各有针对性反例。 |
| `scripts/e2e/runtime-wait-history.mjs` | tool | 已验证 | [八维表第 29 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 异场次投影、错读前次已结束的计时器、同运行错指令等分别拒绝。两份旧轨迹实际有 28 和 27 次恢复，结合受控等待检查暂停与归零。 |
| `scripts/e2e/runtime-cached-pose.mjs` | tool | 已验证 | [八维表第 30 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 合法转向原遭误拒，访次或执行者错配原放行。实取 s003 至 s009 的 e203 连续转向、定帧、定位和恢复，异常改向仍须拒。 |
| `scripts/e2e/runtime-cached-pose.test.mjs` | test | 已验证 | [八维表第 31 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 正常目标旁有 constructor，目标本身也可同名；另测错误来源场景、执行者、旧载入和不应删除的显式动画。 |
| `scripts/e2e/cancelled-auto-wait.mjs` | tool | 已验证 | [八维表第 32 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 七项篡改原放行。修正后旧等待须先完成，再拒绝唤醒，替换指令与新激活分别证明执行与目标。实跑执行器在第 18 项启动继任，第 19 项选择完成。 |
| `scripts/e2e/cancelled-auto-wait.test.mjs` | test | 已验证 | [八维表第 33 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 首轮两条预期原因误写，改为实际源淡出和原始运行唯一性。随后恰七个子项未抛，其中等待指令完成缺失、执行者不符、正常结束冒充取消均可独立检出。 |
| `scripts/e2e/script-command-origin.mjs` | tool | 已验证 | [八维表第 34 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 原步进 22 项通过，误配执行者、访次、活动或指令能触发对应原因，真实运行器同号配对通过。 运行者被替换的副本原可通过，现拒绝。 |
| `scripts/e2e/party-pose-timing.mjs` | tool | 已验证 | [八维表第 35 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 五条身份篡改旧检查误放，现已拒绝。定时器证据只涉及 Reforge 帧时钟，原章复用 24 段 177 次和 4342 步的预检输出与此前字节一致。 |
| `scripts/e2e/party-pose-timing.test.mjs` | test | 已验证 | [八维表第 36 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 原九种破坏改具名及指定原因；首轮个别原因需明确、第二步访次变化被短计时兜底。缩为完整首拍后五种错配恰均未拒，修后全拒。保留错误清拍与忽略遮挡反控。 |
| `scripts/e2e/movement-draw-opportunity.mjs` | tool | 已验证 | [八维表第 37 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 006 真记录第 53246 项，访次 11→13 合法，副本 11→10 原误认。五种坏输入修后均被拒。两轮双端现有世界绘制流的 148 个判据结果摘要逐字节相同，缺独立世界绘制表的段未推断。 |
| `scripts/e2e/movement-draw-opportunity.test.mjs` | test | 已验证 | [八维表第 38 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 原七项损坏保留，同场和同访拆验。残缺编号、倒退、失败和空绘制号的五个子项原未拒绝。59 项相邻通过，原始副本回验已改判。 |
| `scripts/e2e/native-touch-cadence.mjs` | tool | 已验证 | [八维表第 39 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 两组 003/004 的六处绘制倒排原漏检，现全拒。004 停步后起步原误拒；同拍走姿实录现通过。分别改变访次、顺序、时间、前态、落点、行走、脚步、归属及实绘均被拒。 |
| `scripts/e2e/native-touch-cadence.test.mjs` | test | 已验证 | [八维表第 40 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 原逆序漏检和站立起步误判均先红。旧方法在缺新步相时仅凭上次 walking 就通过。新方法确认新步相和提交记录，收到迟到、缺失、错访次和错脚均拒。 |
| `scripts/e2e/landing-nudge-paint.mjs` | tool | 已验证 | [八维表第 41 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 六次 003/004 首移原接受别人的开始执行者和执行结束活动，修后十二个副本都在对应字段拒绝。两拍分支有实录，未将即时分支计为同一实测。 |
| `scripts/e2e/touch-trigger.mjs` | tool | 已验证 | [八维表第 43 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 两轮实录六个 self 被换、两个转向来源被换原均接受，修后逐项拒绝。错场次原在上层已拒，未冒称修复。 |
| `scripts/e2e/touch-trigger.test.mjs` | test | 已验证 | [八维表第 44 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 正向及原反例在修改前保持有效，另两个负例修前均缺预期异常；修后要求错对象或来源各自的消息。 |
| `scripts/e2e/settled-touch-nudge.mjs` | tool | 已验证 | [八维表第 45 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 两次 003/004 共十三个窗口换持有者原漏报，修后全拒。十二个只验分支。004 的 e62 有完整计时到唤醒链。实录 e47 停步起步原被误拒，修后重算全段无报项。 |
| `scripts/e2e/visible-touch-turn.mjs` | tool | 已验证 | [八维表第 48 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 两轮四组原记录均通过，各改单一计时或完成执行者、完成来源及两端落脚场景，共 24 处原均接受，修后分别拒绝。 补实旧专测的 leaf-completed 来源并反控错误来源。 |
| `scripts/e2e/scene-draw-boundary.mjs` | tool | 已验证 | [八维表第 49 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 006 编号与下帧回链一起改的 4 个副本、淡出中途断链 29 次原放行，现均拒绝。合法跨两访次未误拒。 |
| `scripts/e2e/source-exit-wait.mjs` | tool | 已验证 | [八维表第 50 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 004 真实 e25 回归先四红。三段两轮的 31 组等待与 4 个直接出口正例不变，倒置幕帘、倒退场次和错误完成等 205 次错配从接受改拒绝。 |
| `scripts/e2e/source-exit-wait.test.mjs` | test | 已验证 | [八维表第 51 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 正例同时绑定完成和拒绝的原对象。四例分别换执行者、场次、来源、帧，未修时均因没抛错而红，修后各验对应原因。 |
| `scripts/e2e/source-exit-preparation.mjs` | tool | 已验证 | [八维表第 52 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 006 保持下一张的前驱指向伪编号仍会漏过跳号，四次原放行，修后指定前驱错误。原有单改编号反例继续拒绝。 |
| `scripts/e2e/source-exit-touch.mjs` | tool | 已验证 | [八维表第 53 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 004/006 五个门的 24 次等待分别改时机、起点阶段、上次位置，四次直接出口换后续资源，均拒。004 三个偶数步相副本将上一步改为静止，旧逻辑误拒，现要求真实迈步。312 个相邻变体全拒。 |
| `scripts/e2e/command-obligations.mjs` | tool | 已验证 | [八维表第 56 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 两轮 001 至 006 共 39131 条实际指令归类成功。每段首个等待三种损坏共 36 项均在原位置拒绝。 |
| `scripts/e2e/command-obligations.test.mjs` | test | 已验证 | [八维表第 57 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 缺字段、数组强制成名称、叶未包装、控制指令伪装成叶原均误判 proved。修后逐例 unknown，原先未知命令仍按末尾位置定位。 |
| `scripts/e2e/evidence-counterexamples.mjs` | tool | 已验证 | [八维表第 58 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 有错引擎和失败报告被旧命令接受。读后替换曾记新文件摘要。改后错引擎、失败、侧件缺指纹均在写结果前拒绝，换件记实际读到的 aba64cbf。 |
| `scripts/e2e/script-terminal-counterexamples.mjs` | tool | 已验证 | [八维表第 59 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 实录 continue 与人为构造 stop 均由原判据识别，交错后都命中 aunt-replacement-safe-point-order。stop 未声称实机出现。错写入者须命中 execution-transition。 |
| `scripts/e2e/script-invocation-contract.mjs` | tool | 已验证 | [八维表第 62 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 两次录制的 004 至 006 重叠前缀，首桥结束编号改文本、子调用改文本、全桥归零旧均误判 proved。修后 18 次均准确报 invocation-call-id 缺证。 |
| `scripts/e2e/script-terminal-intent.mjs` | tool | 已验证 | [八维表第 64 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 001 和 002 七次结尾的结算及结束各改 runnerId 或 activityId，局部时间判据均不负责拒绝，组合中的调用模型 28 次均在目标记录拒绝。 |
| `scripts/e2e/script-execution-contract.mjs` | tool | 已验证 | [八维表第 65 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 合法带 rows 和 side 的独立样本证实，缺 constructor 表情曾返回函数，已对照正式解析器拒绝，真实同名保留。提前退出和超量重复原 2 红，修后通过。 |
| `scripts/e2e/scene-load-continuation.mjs` | tool | 已验证 | [八维表第 66 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 两个 006 的开始与完成各抹一次快照来源，旧专用验收四次误判，修后均指向 arrival-selection-source。未外推整章会放行。 |
| `scripts/e2e/interrupted-route-contract.test.mjs` | test | 已验证 | [八维表第 70 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 原两份增补后合计五例。重组前后同名全绿，红例分别命中到达后仍标取消和归还后才取消。 |
| `scripts/e2e/route-counter-motion.mjs` | tool | 已验证 | [八维表第 71 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 两命令初跑均报漏步。005 有六个待机拍，006 有四个待机和两个独立门口拍。抽掉后两拍中任一即失败。 |
| `scripts/e2e/interrupted-route-counter.mjs` | tool | 已验证 | [八维表第 72 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 先前漏算拍次，再有同点反控不抛。现正例 Game 312、Reforge 1209 次绘制，原五项及安装对象、离场中止错绑七项分因拒绝。 |
| `scripts/e2e/reporting-route-counter.mjs` | tool | 已验证 | [八维表第 73 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 补齐等待后暴露原 CLI 缺 gameBatches。修复后 Game 201 和 Reforge 818 次绘制，合法错偏移、选择缺失、错重置、借位、少页、冒名结束与隐身逐因拒绝。 |
| `scripts/e2e/route-event-proof.mjs` | tool | 已验证 | [八维表第 74 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 两安装命令在原件分别处于 30895–30899、22133–22137。改安装执行者、实体操作数、提前登记都拒；删来源提交仍拒。 |
| `scripts/e2e/interrupted-route-contract.mjs` | tool | 已验证 | [八维表第 75 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 首腿最后一步必须在接管前，中断必须在选中后归还前。006 先见 s003 新访次再到 s004，改首个不同场景或中止活动号都不再放行。 |
| `scripts/e2e/reporting-route-contract.mjs` | tool | 已验证 | [八维表第 76 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 核 9 个 Game 页面、4 个 Reforge 页组的实际状态。等候在 2409 和 2416 至 2426 执行，2410 至 2415 被渐变挡住。末端错 run、逐页隐身、缺绘制证明均拒。 |
| `scripts/e2e/authored-route-counter.mjs` | tool | 已验证 | [八维表第 77 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 旧输入第三份冗余录制被接受。修后只接受两端。第 10789 条实有位移，改为 0.375、0.125，两步衔接、每步方向、起终点及绘制不变，因步幅拒。 |
| `scripts/e2e/automatic-draw-counter.mjs` | tool | 已验证 | [八维表第 78 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 原脚本假定 10 和 13，本次真实画面为 6、7，根本未进入反证。修后 990 号绘制 7→6，资源仍 proved，明确报 e93 绘制帧错误且撤证。 |
| `scripts/e2e/closed-automatic-cycle.mjs` | tool | 已验证 | [八维表第 79 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 真图任一方向漂移反控与双帧误取模拒绝。005 独立首访前缀原因画外帧为 null 误拒，修后两名演员均证明；不会给多访次直接授信。 |
| `scripts/e2e/closed-automatic-cycle.test.mjs` | test | 已验证 | [八维表第 80 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 任一真图若无移动或误接受漂移则失败；每次只改一处方向，须报非零位移。 |
| `scripts/e2e/closed-cycle-observations.mjs` | tool | 已验证 | [八维表第 81 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 画外的原帧 null 不是已画。选错帧、错资源、错视口、无裁剪证明、整条漏画及两端实绘变异分别拒绝。 |
| `scripts/e2e/closed-layout-counter.mjs` | tool | 已验证 | [八维表第 82 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 旧命令正控因裁剪误拒。修后 e91、e92 双端错画必须命中当前帧错误，另核四相错取模、合法裁剪的错误帧与资源、错视口、无凭证、漏样及暂存错坐标。 |
| `scripts/e2e/patrol-counter-input.mjs` | tool | 已验证 | [八维表第 83 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 原读法接受第三份录制或走错角色；额外条目、伪标签、调序、错摘要现各自被拒。真输入的 e84 步长、e93 帧、恢复前缀都能独立到达。 |
| `scripts/e2e/automatic-capture-phase.mjs` | tool | 已验证 | [八维表第 84 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 旧实现接受跨访初始和投影、错绑指令。现逐项拒绝，真实 e91/e92 累加 90/85，末次快照 89/84。 |
| `scripts/e2e/automatic-capture-phase-counter.mjs` | tool | 已验证 | [八维表第 85 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 快照 12 为 explicit 56/54，非旧记录 gait。两人增一、增二、漏计、错序及跨访等共 20 项拒绝，额外两类有接受错误副本的前态。 |
| `scripts/e2e/restored-automatic-cycle.mjs` | tool | 已验证 | [八维表第 86 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 跨访 Game 六处原先漏拒；e91 gate 22422 取消后 62953 接续，e92 同验。真位置 writer 另证未改变情形；该 005 未走保存等待或未提交重试。 |
| `scripts/e2e/restored-cursor-provenance-counter.mjs` | tool | 已验证 | [八维表第 87 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 先看到六种假调用通过；两种结束归属已被 loop control 拒绝，按实际原因纠正反控。游标 15 改 14 保持摘要，必须在最新角色观察失败。 |
| `scripts/e2e/stationary-automatic-cycle.test.mjs` | test | 已验证 | [八维表第 88 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 先证明 e88 原值不同。将 0x24 强制改自己报 87 对 88，将 0x6f 写入读取对象报 102 对 101，两次均为业务断言唯一红。 |
| `scripts/e2e/stationary-automatic-cycle.mjs` | tool | 已验证 | [八维表第 89 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 改动前 e85 同长度错绘制、删运行和跨场景种子等九类副本仍被接受。现 e85 至 e90 六人真记录通过，e88 同次两次启动保留。 |
| `scripts/e2e/stationary-cycle-evidence.mjs` | tool | 已验证 | [八维表第 90 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 移除和重复调用、重排绘制、替换返回及叶子身份分开判错；真的 e88 四次启动与两次访问可区分。 |
| `scripts/e2e/stationary-visit-counter.mjs` | tool | 已验证 | [八维表第 91 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 首个运行换号在旧实现未抛错；其余十个分别核错访、漏调用、错返回、指令错配、绘制错配及角色错位。 |
| `scripts/e2e/stationary-cycle-counter.mjs` | tool | 已验证 | [八维表第 92 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 移除吞掉所有异常的候选搜索及泛断言。首访 80 次调用、119 与 568 次绘制，18 拒；巡逻 64 次提交、230 与 1134 次绘制，36 拒。 |
| `scripts/e2e/patrol-counter-window.mjs` | tool | 已验证 | [八维表第 93 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 首访旧正控和四相取模错误仍能区分，槽登记截窗证明一次步进零提交，提前移动必拒绝。 |
| `scripts/e2e/patrol-motion-counterexamples.mjs` | tool | 已验证 | [八维表第 94 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 对四次源步变体、未提交端点及控制丢弃分别检查指定原因，正控 64 步全部提交。 |
| `scripts/e2e/game-auto-trace.mjs` | tool | 已验证 | [八维表第 95 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 旧工具容许拿另一个函数的调用补数、无括号改变分支、二次插入；现在分别拒绝，探索和事件真调度相邻回归。 |
| `scripts/e2e/async-work-trace.mjs` | tool | 已验证 | [八维表第 96 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 只改注释就产生两条 cancelled、带分号的二次登记漏拒均已修；真实 I/O 失败、取消后迟到、队伍替换、旧槽完成不影响新槽均核。 |
| `scripts/e2e/game-auto-contract.mjs` | tool | 已验证 | [八维表第 97 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 旧版接受 004–006 三段每段七种身份替换。改后 21 个拒绝，时钟决策减一、加一共 18 个拒绝，原 939 批 9926 次调用摘要相同。 |
| `scripts/e2e/game-auto-transition.mjs` | tool | 已验证 | [八维表第 98 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 原生递归、动画、状态同步和相邻角色定向四例通过。三个原片展开 10713 条指令，逐片与抽取前的调用内容摘要相同。 |
| `scripts/e2e/game-auto-contract.test.mjs` | test | 已验证 | [八维表第 99 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 初版漏填 allEventObjects 导致观察器错误，不计反控。修好真实夹具后原版在 batchId 漏拒红。先核两人帧为 1 和实际两次调用，再分别改批次、命令角色、返回角色、访次和批号，逐一查业务错误。 |
| `scripts/e2e/auto-entry-gate-counter.mjs` | tool | 已验证 | [八维表第 100 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 替换 005 游戏报告引擎、删除 Reforge e76 调用时刻并重算侧件摘要，旧版仍给结果或 null，新版分别拒绝。正常三人输出逐字节不变。 |
| `scripts/e2e/automatic-initial-facing.mjs` | tool | 已验证 | [八维表第 101 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 最初按旧差异断言失败。校准副本中改写等待号或把自动命令换成触发通道仍能取得区间，改后均拒；改缓存帧或状态帧各自也拒。两端分别有 53、124 次转向前绘制记录。 |
| `scripts/e2e/automatic-initial-facing-counter.mjs` | tool | 已验证 | [八维表第 102 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 前缀错误朝向仍通过像素资源检查但取不到区间。10828 处由 1 换 0 资源仍合法，区间不变，独立画面判据指名 e84。另拒缺指令、跨访次和错误首转。 |
| `scripts/e2e/patrol-draw-counterexample.mjs` | tool | 已验证 | [八维表第 103 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 两份实录副本分别换 e93 第 7445 条、e84 第 10828 条，资源均有效，同角色实际绘制判据报错。 |
| `scripts/e2e/automatic-language-contract.mjs` | tool | 已验证 | [八维表第 104 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 阈值 2 后接 3 拍等待曾错收 300ms，真机芯轨迹证明只需 200ms。修复前后 33 人实图和配对摘要一致、32 个旧稿仍拒绝。 |
| `scripts/e2e/automatic-language-contract.test.mjs` | test | 已验证 | [八维表第 105 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 17 个图差异和 15 个非法等待限定 AssertionError 及原因，独立检查回边、重复动画、原子姿态、跨场景、重置与具名跳转。 |
| `scripts/e2e/automatic-route-timing.test.mjs` | test | 已验证 | [八维表第 106 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 三份错误副本旧例全绿，现各恰一红，区分帧 1/0、e84/e83 和 300/200ms；保留转向点 139.5/43.5、首落点 140/44、两圈及 99/30 至 98/30 慢走尾拍。 |
| `scripts/e2e/landed-grain.test.mjs` | test | 已验证 | [八维表第 107 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 原盘逐项序列含目标、100ms 后七次 200ms。首帧改成 1 的副本原来通过，现恰一红；静止 7、覆盖 0 和解除绑定 0 均精确比较。 |
| `scripts/e2e/automatic-step-timing.test.mjs` | test | 已验证 | [八维表第 108 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 普通推进 100/200/300，双倍间隔 100/300/400；末帧断言同时查当拍存在且仅一次。 |
| `scripts/e2e/automatic-timing-fixture.mjs` | tool | 已验证 | [八维表第 109 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 超限长等和步中异常均中止、槽位清零，原异常不被覆盖；其后仍能播放。四份坏输入各拒绝一次。 |
| `scripts/e2e/loop-control-contract.mjs` | tool | 已验证 | [八维表第 110 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 005 第 69 次运行中完成记录改路径、对象、时序及编号置零在原独立校验和调用校验均漏过，现拒绝；重复编号原调用校验已拦。真实循环覆盖恢复、撤销和完成。 |
| `scripts/e2e/automatic-language-receipts.mjs` | tool | 已验证 | [八维表第 111 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 005 两人同为 36675，借用 6759–6762 替代 6754–6757 原来放行，现拒绝。换计时编号、时间与次序均拒绝。完整比较前后 11 人 1000 次调用和 22 次运行与留存逐项相等。 运行者被替换的副本原可通过，现拒绝。 |
| `scripts/e2e/automatic-language-receipts.test.mjs` | test | 已验证 | [八维表第 112 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 先得到地址错配仍 proved、等待借用分派记录仍通过两项失败，再逐一核错误地址、重复和零编号、错误时序、重复起点、缺运行号、错误计时事件/编号/毫秒。 运行者被替换的副本原可通过，现拒绝。 |
| `scripts/e2e/automatic-lifecycle-contract.mjs` | tool | 已验证 | [八维表第 113 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 真实协调器接管并释放 constructor、__proto__ 原来误拒绝；运行中改实体、结束前改版本曾漏过。三条反例已纠正，004–006 的九组摘要不漂移。 |
| `scripts/e2e/automatic-lifecycle-contract.test.mjs` | test | 已验证 | [八维表第 114 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 旧字符串漏掉三参数 doLoad，启动前插读档的副本先绿后红。另核删除真实起止、冒用实体、错版本、门信号和未完成归属的具体拒绝。 增量见[执行表第 63 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#页面启动与回滚)。 |
| `scripts/e2e/persistent-effect-model.mjs` | tool | 已验证 | [八维表第 115 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 实写队外赵灵儿成功旧比较器仍拒绝，修复后 7 条真实效果均能校验，去任一写入均失败。004–006 分别核 27、38、39 项。 |
| `scripts/e2e/authored-ownership.test.mjs` | test | 已验证 | [八维表第 117 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 同名内置键四个预期见证和四次提交，跨窗重叠 unknown、无重叠通过。改队伍、父或乘客归属分别拒绝；异场目标无变更。 |
| `scripts/e2e/script-lifecycle-fixture.mjs` | tool | 已验证 | [八维表第 118 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 协调器会话失效和错误前态分辨快照是否滞后；主机取消诊断进入当前错误列表。 |
| `scripts/e2e/script-host-source-fixture.mjs` | tool | 已验证 | [八维表第 119 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 实际宿主七项写入、三种骑乘归属反控，替换高度为常量 0 精确导致单红。 增量见[执行表第 64 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#页面启动与回滚)。 |
| `scripts/e2e/game-observer.mjs` | tool | 已验证 | [八维表第 120 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | Chrome 实播片 3 至 34.534014 秒，8 次增节点只记一次 attached/playing/ended。第二页全新，80 未溢出、81 报满。首轮第二页在空白文档未配 src，不能作为有效样本。 |
| `scripts/e2e/game-observer.test.mjs` | test | 已验证 | [八维表第 121 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 删续点或忽略淡入各只红指定一例。真实 003 终态有 L_355、ip 370。缺整张事件表直接拒绝，动画字段不带出。 |
| `scripts/e2e/fixed-route-plan.mjs` | tool | 已验证 | [八维表第 122 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 村道第 13 步改成未动，旧 assertBoatVillageDeparture 单项漏拒。两端原件各 13 段计划重算，004、006、015 双端 826 个连续步均通过。 迟回执时多走到 102、38，原断言拒绝，修后按原计划转弯。Game 实跑从 1568、1440 多走到 1584、1448。延后普通路线位置回执，旧代码走过终点，修后仍只按放一次。同版录像 005 恢复既有转向，006 回客栈的按键执行仍发生一次额外移动，原生监听拒绝放行。 |
| `scripts/e2e/fixed-route-plan.test.mjs` | test | 已验证 | [八维表第 123 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 缺中途提交和错误停止分别命中，函数代替输入计划也拒。错位、空访次先后单红，跨访次和多一拍另验。交接已有专测覆盖抢先移动与缺出口。旧实现仅两步正例出现第三步，修后明确核对延时已发生、只有一次按放、完整计划与独立业务终点。 |
| `scripts/e2e/standing-input-comparison.mjs` | tool | 已验证 | [八维表第 124 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 004、009、010、011、014、017 的三处及 024 共双端 18 次起步均通过，逐起点翻转 ready 相各拒。原件无被拦对，另由 standing-party-input 实驱两端适配器覆盖漏抬、超次和失控，未声称录制中有拦截。 |
| `scripts/e2e/ordinary-player-stride.mjs` | tool | 已验证 | [八维表第 125 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 019 第 3413 次序落地、3414 e56 开始、487 画面原为右 9；换同资源左 3 后单项旧漏拒，现只报该帧。原 3 组步态与 3 组转向双端重构前后输出一致。 |
| `scripts/e2e/ordinary-player-stride.test.mjs` | test | 已验证 | [八维表第 126 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 反控恢复余数判断时仅新对话例失败。时钟不一致精确报 frame 1 draw 12，换拍正常、同拍丢跟随资源与换脚区分。 |
| `scripts/e2e/camera-trace-model.mjs` | tool | 已验证 | [八维表第 127 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 首探参数顺序错误被 readCounterReports 拦下。修正后取 001–006 双端，去第一访次标记每份旧都 proved，现 12 份均 unknown，18,328 次原绘制的完整 proof 摘要未变。 |
| `scripts/e2e/camera-trace-model.test.mjs` | test | 已验证 | [八维表第 128 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 偏置、错画布与末提交删除均核具体拒绝规则，双缺访次由假阳性变 unknown。 |
| `scripts/e2e/motion-refinement.mjs` | tool | 已验证 | [八维表第 129 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 重构前后 001 整份授权与 003 源 386/387/388 三段判据输出相同，改 001 中间绘制 tick 不再授予。 |
| `scripts/e2e/presentation-contract.mjs` | tool | 已验证 | [八维表第 131 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 两套 001–006 原件均通过，004/006 实有 10 次指令 347 次输出。空指令片段仅计零次。两类篡改逐一复验。 |
| `scripts/e2e/presentation-evidence.mjs` | tool | 已验证 | [八维表第 132 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 真实驱动 5 个命令得到 11 次回执。把实际输出和记录顺序反转，写入失败多登记一次，专测在 25 对 24 精确失败。 |
| `scripts/e2e/presentation-contract.test.mjs` | test | 已验证 | [八维表第 133 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 换掉笼统非成功，逐项断言原因和状态。删除进度、迟到回执和缺编号各自可判别。反序探针先原样绿，再在业务断言失败。 |
| `scripts/e2e/dialogue-presentation-contract.mjs` | tool | 已验证 | [八维表第 134 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 两套 001–006 Reforge 共 29,799 次世界输出，修改前后每段计数一致。原生脚本双框并存、丢中间画面和换调用者另有实测。 |
| `scripts/e2e/dialogue-presentation-contract.test.mjs` | test | 已验证 | [八维表第 135 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 两条正式反例原均漏报。分别抹除槽标识或两侧场景、访次、渲染编号，按具体诊断拒绝。 |
| `scripts/e2e/opening-causal.test.mjs` | test | 已验证 | [八维表第 136 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 拆分前后 25 处测试定义、234 处断言表达式 AST 一致，后按轴加强。真实 99/100、101 跳字、102 翻页、112 自然结束、113 关闭。最后等待和撤销按原因失败。 |
| `scripts/e2e/opening-runtime-fixture.mjs` | tool | 已验证 | [八维表第 137 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 拆分前后 36 例均绿，原生 Game 绘制失败、Reforge 无上游打开者和输入回执时序反控仍命中。 |
| `scripts/e2e/game-dialogue-trace.test.mjs` | test | 已验证 | [八维表第 138 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 双框保留甲乙及各自调用者，清空后空集。漏首次绘制与借用实例/访次逐一断 witness，另测画笔失败、重复确认和 end 后恢复上框。 |
| `scripts/e2e/reforge-dialogue-trace.test.mjs` | test | 已验证 | [八维表第 139 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 同刻二次开启不同页。改 IO 资源、帧、来源、遗漏更新、结束顺序，均按各自理由拒绝；末句与下一条清框不可互代。 |
| `scripts/e2e/script-execution-trace.test.mjs` | test | 已验证 | [八维表第 140 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 删调用与借归属分别断 unknown/rejected 及具体规则；两个作者入口都要完成。用旧调用号借用等待必须 unexplained draw，保留缺等待、循环深度、词法跳转和取消反控。 |
| `scripts/e2e/script-wake-trace.test.mjs` | test | 已验证 | [八维表第 141 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 暂停、恢复和交权 13 个单因素反控分别核剩余、归属、epoch、时钟或首绘原因。宿主失败不增加成功完成数。 |
| `scripts/e2e/game-auto-dispatch.test.mjs` | test | 已验证 | [八维表第 142 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 按独立数值 108/96、64/48 和调用号核真。缺指令、整批、单次和递归遗漏原都泛断异常，现逐一指定业务拒绝规则。 |
| `scripts/e2e/story-presentation-intent.test.mjs` | test | 已验证 | [八维表第 143 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 旧夹具补发 runnerId 和完成 source，换为 draw 必须失败；另核 101ms、缺画、旧姿态、漏步和累积器。 增量见[执行表第 35 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#自动动作与现场恢复)。 |
| `scripts/e2e/item-acquisition-guard-contract.mjs` | tool | 已验证 | [八维表第 144 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 历史双次恢复共 12 次，改页、未确认、先确认、未成功的副本曾被接受。修后专测针对性拒绝。 |
| `scripts/e2e/item-acquisition-guard-contract.test.mjs` | test | 已验证 | [八维表第 145 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 8 例含库存不变仍有发放的记录、错误绘制、缺确认或过早、错页及未成功；另核快照早于完成。 |
| `scripts/e2e/item-acquisition-guards-reforge.mjs` | tool | 已验证 | [八维表第 146 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 同长度 56447 字节文件把末尾换行改空格，旧版仍接受，修后拒绝；两段新实跑及 4+2 个恢复上下文均通过。 |
| `scripts/e2e/boat-terminal-contract.mjs` | tool | 已验证 | [八维表第 147 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 两端原输出在拆分及修复前后一致。只改搭载 run/source/path、乘船 runner/source 或重复回执，旧版七项放行，新版全拒。 |
| `scripts/e2e/boat-terminal-counter.mjs` | tool | 已验证 | [八维表第 148 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 删除后继原先只核抛错，改为分别要求 Game 的 1517 或 Reforge 的完成指令报错。后两例核最新姿态和自洽伪终点，绘制记录不变。 |
| `scripts/e2e/boat-recording-contract.test.mjs` | test | 已验证 | [八维表第 149 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 新三子例只替换完成来源、运行或执行者，旧代码三项均未拒绝，修后全绿。原首段路线、缺完成、黑幕泄露、未绘制、同页往返和跨页压缩负例保留。 |
| `scripts/e2e/boat-rider-pose.mjs` | tool | 已验证 | [八维表第 150 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | Game 71 次、Reforge 474 次均为 0 帧，错姿、缺绘制和借姿态均拒。 |
| `scripts/e2e/boat-rider-counter.mjs` | tool | 已验证 | [八维表第 151 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 同资产换 6 帧仍能通过资源检查，另把图置为未画或定姿指令挪到前次，精确拒绝。 |
| `scripts/e2e/mounted-rower-contract.mjs` | tool | 已验证 | [八维表第 152 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 原件行程 245，改登船运行或挂载后 77270 的来源、活动、指令位置，旧版均放行，现四项均拒。76793 位于挂载前，不作后三项依据。 |
| `scripts/e2e/mounted-rower-counter.mjs` | tool | 已验证 | [八维表第 153 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 两端 71 个首帧均一致。只把 4248 次绘制替换成 1 帧，资源仍合法，局部判据拒绝，整体撤销差异并产生 e117 movement-frame。 |
| `scripts/e2e/save-handoff.mjs` | tool | 已验证 | [八维表第 154 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 两端原件四份各自重定位前档路径后通过。单改阶段、槽、按键、输入晚于采集、多余回执，重建附属哈希，旧工具全放行，修后逐因拒绝。 |
| `scripts/e2e/meal-contract.test.mjs` | test | 已验证 | [八维表第 155 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 拆分前后 23 个身份、111 个断言调用按用例比打印摘要。后续准确核缺行、重放、错说话人、CLI 拒因，保留两次扣减与提前退场反例。 |
| `scripts/e2e/meal-trace-plugin.test.mjs` | test | 已验证 | [八维表第 156 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 只取消吞错先暴露 worldPresentation 未定义。新断言核 ［1,1］→［2,3］、朝向、队伍层、步态与原异常对象，移除入口按 census 拒绝。 |
| `scripts/e2e/meal-save.test.mjs` | test | 已验证 | [八维表第 157 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 核克隆前观察，另断言有无真实指定异常、成功写入内容、失败不产生确认，非法槽在元数据前拒绝。前档错项、读侧及终态反例分别指定原因。 |
| `scripts/e2e/meal-actor-trace.test.mjs` | test | 已验证 | [八维表第 158 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 错写入人对照保留所有事件及次序，采集器仍通过但送餐判据必须拒绝；重复恢复改独立一例，单次不溢出。 |
| `scripts/e2e/meal-observer-fixture.mjs` | tool | 已验证 | [八维表第 159 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 通过存档、跨场、错误序与自动脚本用例，11 项实测。 |
| `scripts/e2e/scene-handoff.test.mjs` | test | 已验证 | [八维表第 161 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 原例同时改首帧镜头与落脚，改为 33 帧错镜头、39 帧错落脚分别拒绝。把比较器副本限于第一张时精确一红；五例正式通过。 |
| `scripts/e2e/page-cycle-progress-counter.mjs` | tool | 已验证 | [八维表第 162 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 原版取不存在的 gameCycles 报错。改后旧例只删 94140，仍有 94086；首 gate 原本可暂停。现针对轨道 22 的全部登记及实际未暂停 gate，四例逐项核原因。 |
| `scripts/e2e/page-cycle-progress.mjs` | tool | 已验证 | [八维表第 163 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 实际 e203 第 95194 条改为同几何的已解码零帧，资源仍合法而错帧被拒。62/117 绘制和四个拒绝结果拆前后逐字节一致。 |
| `scripts/e2e/page-cycle-source.mjs` | tool | 已验证 | [八维表第 164 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 006 第 36140 条起算，三步 1300、1000、100 毫秒，存档来源 57，终端 idle=1；四反例验证比较链，未冒称逐个注入上访损坏。 |
| `scripts/e2e/captured-ambient-cycle.mjs` | tool | 已验证 | [八维表第 165 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 原 004 恢复第 2268 条、再次进入第 10680 条已无余时，实际 421/1459 个绘制。拆前后 27 个反例输出一致。 |
| `scripts/e2e/captured-ambient-gift.mjs` | tool | 已验证 | [八维表第 166 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 004 完成号 14978，替换 runnerId 或来源时整体原已有各 1 项差异，局部时序却通过。正式反例先在执行者错配处失败，修后两项各有 capturedAmbient 拒绝，未改原件。 |
| `scripts/e2e/captured-ambient-counter.mjs` | tool | 已验证 | [八维表第 167 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 25 条原反例补两种提交错配，拒绝均指定断言类别和消息。绘制区分两端循环零帧和接管后第 2 帧。 |
| `scripts/e2e/npc-transition-contract.test.mjs` | test | 已验证 | [八维表第 168 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 校验第一项朝向差的双方值及完整缺证次序，并查 violations 同步。路过和隐身不能误记触碰。 |
| `scripts/e2e/npc-transition-fixture.mjs` | tool | 已验证 | [八维表第 169 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 移动提交不变、只改显示帧，正式比较仍报画面不同。 |
| `scripts/e2e/npc-initial-facing.test.mjs` | test | 已验证 | [八维表第 170 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 移除色值比较只命中色值反例，另移除透明度比较命中透明度反例，均为业务断言失败。 |
| `scripts/e2e/npc-rendered-poses.test.mjs` | test | 已验证 | [八维表第 171 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 矩形起点从屏幕外移至只露一个像素仍可见。相同 tick 下 117ms 仍应报告停留缺证。 |
| `scripts/e2e/npc-movement-frames.test.mjs` | test | 已验证 | [八维表第 172 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 像素 1264、1096 和格点 108、29 都应落在 108、29。三次提交间隔各 1ms，突发率为 1。 |
| `scripts/e2e/opening-terminal-motion.test.mjs` | test | 已验证 | [八维表第 173 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 错访场、精灵、高度或中间姿态改变都要撤销豁免。 |
| `scripts/e2e/automatic-state-counter.mjs` | tool | 已验证 | [八维表第 174 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 修前收到空数组。修后只拒 e85.state、e86.sprite、e89.visible 三项，故事计时仍通过。 |
| `scripts/e2e/npc-observation.mjs` | tool | 已验证 | [八维表第 175 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 同批三步与反复接触的次数可见，005 变体中每个字段均产生三态。 |
| `scripts/e2e/npc-initial-facing.mjs` | tool | 已验证 | [八维表第 176 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 解码颜色或遮罩只变一个元素都撤销，分别去掉检查后测试准确失败。 |
| `scripts/e2e/npc-rendered-poses.mjs` | tool | 已验证 | [八维表第 177 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 静止中段错帧、无时钟跨度、缺失提交绘制和一像素裁剪分别有反例。 |
| `scripts/e2e/npc-route-progress.mjs` | tool | 已验证 | [八维表第 178 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 原录制的接受项顺序及摘要不变，巡逻进度不能消除状态反例。 |
| `scripts/e2e/npc-actor-comparison.mjs` | tool | 已验证 | [八维表第 179 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 005 原始 58 个观察对象、83 项有据差异，零问题。三处人工扰动均命中准确对象和字段。 |
| `scripts/e2e/npc-draw-comparison.mjs` | tool | 已验证 | [八维表第 180 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 006 划船和页面动画分别保留原准入，005 的额外错态由字段层独立拒绝。 |
| `scripts/e2e/npc-transition-contract.mjs` | tool | 已验证 | [八维表第 181 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 001 至 006 真实双端原件经拆分后六段完整 SHA 一致，坏 005 仍拒三项。 |
| `scripts/e2e/water-moon-palace-game.mjs` | tool | 已验证 | [八维表第 184 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 12 月 13 日实录与 11 月独立回执的六段路线均匹配。两份旧同页副本各延迟七个转向和移除一次松键都被拒。终档确认关联原生捕获，新会话错帧在当时版本被拒。 |
| `scripts/e2e/water-moon-palace-reforge.mjs` | tool | 已验证 | [八维表第 185 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | Chrome 实际旅程入口注入起点失败，分别让导出报错、写盘遇到已有文件、关页和正常取证。修后四种都保留首错、既有字节不变。另核 009 前驱与取药按放。 |
| `scripts/e2e/water-moon-palace-comparison.mjs` | tool | 已验证 | [八维表第 186 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 12 月两版比较器和本批修补前都拒绝 010 原失败画面。新版在 61→62 步直接拒绝。两组双端副本共 28 个停步、4 个缺抬键、2 个引路帧变体均拒绝，复原后恢复通过。 |
| `scripts/e2e/inn-door-return.mjs` | tool | 已验证 | [路线表第 16 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) · [八维表第 187 行](../cards/QUALITY-E2E-STEP-1.md#逐文件复验) | 两版驱动对同一份末句记录都选早了。新窗口仍拒绝漏松、重复和同刻截断，保留首张清屏及实际后续帧。Chrome 注入写入冲突后首错、原文件和独立画面都保留。 |
| `scripts/e2e/battle-game-input.mjs` | tool | 已验证 | [八维表第 2 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 两轮真实目标从自己改到巫后，各按一次结算空格。副本把槽号改数组下标时旧测试未检出，补首领列表后指定一红。 |
| `scripts/e2e/battle-reforge-input.mjs` | tool | 已验证 | [八维表第 3 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 真实选择器撤回后提交槽 1，改选自己则槽 0。副本纳入死敌只在目标断言红。装备空档曾多发 Enter，已随共用判断修复。 |
| `scripts/e2e/battle-command-plan.mjs` | tool | 已验证 | [八维表第 4 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | df0ec78fb、d0b6e340a 和提取后的未修版在缺人时均发 Enter。正式断言先红后绿，260 去掉空按仍命中三敌。 |
| `scripts/e2e/battle-command-input.test.mjs` | test | 已验证 | [八维表第 6 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 删存活判断、换数组序号、逆转取消条件各触发一处指定失败。装备无角色先红后绿。 |
| `scripts/e2e/battle-foundation-scenarios.test.mjs` | test | 已验证 | [八维表第 7 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 副本去掉启动复制后仅本例失败，检查两份初始数量 2、用药后 100、终局 125 和未知 ID。真实分组姿势改 9 污染邻场，显式等级重设隐藏池。两条新增回归先红后绿，终局由原版公式复算。 |
| `scripts/e2e/battle-reforge-instrumentation.mjs` | tool | 已验证 | [八维表第 8 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 原 6 个来源可重复加工，两种模式各复现。修后 11×2 皆拒绝，拆分前后同一来源的转换摘要和锚点数逐项相符。实战反控只被判首个物品动作后库存。追加隐藏成长后 12 项真实文件均只插入一次。倍率变更拒绝，函数声明留空格通过。 |
| `scripts/e2e/battle-reforge.config.mts` | tool | 已验证 | [八维表第 9 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 原生插件核对异根同名不触发、带参数页面和模块、非法环境值、中间件 next 错误同一性。浏览器实际完成试打。追加隐藏成长后 12 项真实文件均只插入一次。倍率变更拒绝，函数声明留空格通过。 |
| `scripts/e2e/battle-script-trigger.test.mjs` | test | 已验证 | [八维表第 10 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 脚本正忙时无新接触，空闲后原生 owner 及场景进入的空 owner 顺序精确，另核调用位点仅一次。使用真实绝对路径加查询参数，另一树的同名源码必须跳过，旧版会错误注入。 增量见[执行表第 207 行](../cards/QUALITY-PAL-REIMPORT-1.md#剧情交互和进度恢复)。 |
| `scripts/e2e/battle-page.mjs` | tool | 已验证 | [八维表第 11 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 原六条 CLI 丢页后覆盖首错，修后保留中断和仅一次关闭。换装末次缺轨曾写 null，现拒绝。启动页、读档画面、标题、原页和重现页的动作及清理同时失败，旧收尾丢掉首错。现两错都进持久化栈，收尾一次。首领入口另注入导航与采集、关闭同时失败，确认原错和清理失败分别可见。 |
| `scripts/e2e/battle-page.test.mjs` | test | 已验证 | [八维表第 12 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 三重故障核 cause、errors 和序列化栈。EEXIST 核原字节与一次读关。换装故意让默认读取可成功，错误路径指定一红。截图失败仍读回部分记录。 |
| `scripts/e2e/battle-key-dispatch.mjs` | tool | 已验证 | [八维表第 13 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 274 授技与重复用毒各有同帧重发。修后连同双轮共 34 次有序读取。句柄取值失败仍释放，键盘失败仍发 up。 |
| `scripts/e2e/battle-equipment-catalogue.mjs` | tool | 已验证 | [八维表第 14 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 真实目录向错误槽、错误角色、双侧重复和伪造槽 10 反控，后两项原会放行。四组方案覆盖 106 个不同物品。 |
| `scripts/e2e/battle-weapon-world.config.mts` | tool | 已验证 | [八维表第 15 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 父版、变更版、当前版都能定位。另树同后缀、重复注入与改取队首属性均被反控区分，六个实页另验。 |
| `scripts/e2e/battle-world-equipment-probes.test.mjs` | test | 已验证 | [八维表第 16 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 重复或异树注入、改读队首均判错，独立核五项值含 33 加 8、六槽与被选姓名。缺人再绘后条数保持一。 |
| `scripts/e2e/battle-world-equipment-scenarios.mjs` | tool | 已验证 | [八维表第 18 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 三空分片拒绝。四类夹具逐项复算，双端 6 槽、10 步和双人计划各跑一次。错槽的第六步两端同时报卸错部位。 |
| `scripts/e2e/battle-world-equipment-effects.mjs` | tool | 已验证 | [八维表第 20 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | PAL 等额回复不能区分顺序。使用 validateItems 合法 250 装备与 effectiveRegen 确认 20、8，翻转现场值应报加载属性错误。 |
| `scripts/e2e/battle-world-equipment-rules.mjs` | tool | 已验证 | [八维表第 21 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 删换人标记、重复选择、无实际穿戴、回复量翻转及改画面数值均能判出。真卸错槽第六步另见库存和结束态错误。负时刻副本原来也因画面引用不一致被拒，现先按时钟拒绝。六份实录和两份错槽反控结果与抽取前逐字节一致。 |
| `scripts/e2e/battle-world-equipment-observer.mjs` | tool | 已验证 | [八维表第 22 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 等内容的 1 倍和 4 倍画布摘要相同。单色和取像异常无有效样本，超 256 次卸下停止追加，另页为空。 |
| `scripts/e2e/battle-weapon-world.mjs` | tool | 已验证 | [八维表第 23 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 六步后切断导出原能通过，修后原错误保留。正常双端六次录制共 177 个按键，错误卸下另外两次留下真实提交。 |
| `scripts/e2e/battle-misc.config.mts` | tool | 已验证 | [八维表第 24 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 在两份生产源码副本删立绘或删当前数值调用、换另一树同后缀、二次注入均拒绝。两个未改输入各产生一个观察回调。 |
| `scripts/e2e/battle-misc-sources.mjs` | tool | 已验证 | [八维表第 25 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 旧报告两端各漏掉抽验的 66 项，新报告逐文件复算全部吻合。原图和迁移图分别哈希。 |
| `scripts/e2e/battle-misc.mjs` | tool | 已验证 | [八维表第 26 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 每端两次验证及一次带声录制，第二名选招前后仍为一条命令。原生实际攻击依次末、首、中槽。取证中断另验。 |
| `scripts/e2e/battle-misc-compare.mjs` | tool | 已验证 | [八维表第 27 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 十一份单改副本原先九份通过。现可定位漏下键、末键、错页、状态未关、摘要、源码、依赖、执行回执、实跑错误、版本及错误快照。视频截一字节另验。 |
| `scripts/e2e/battle-foundation.mjs` | tool | 已验证 | [八维表第 28 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 两端双轮每场四个指令后一个结算键。草药反控只接受物品从 2 到 0 的 action-after 错误。空场景、重复模式、非规范次数反例均在启动前失败。 |
| `scripts/e2e/battle-equipment-grants.mjs` | tool | 已验证 | [八维表第 29 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 前测漏绑 6 个素材入口，补齐后核七件双端图层和目标，274 单体、另六项三体。Game 26 键均见帧推进，每场一次确认。 |
| `scripts/e2e/battle-comparison.test.mjs` | test | 已验证 | [八维表第 30 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 六例含错目标、重扣、缺动作、不同原始伤害、重复、自比及睡眠跳过。错结局单独归 Reforge。删去同次身份拒绝和结局比较时各只红一例。 |
| `scripts/e2e/battle-reforge-instrumentation.test.mjs` | test | 已验证 | [八维表第 31 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 实取技能 312 与 296，核单敌和单友各两种取消组合、队列、图层、重复插装和漂移。删去绘制条件或总报槽 0，各恰一条断言失败。追加隐藏成长后 12 项真实文件均只插入一次。倍率变更拒绝，函数声明留空格通过。 |
| `scripts/e2e/battle-trace-fixture.mjs` | tool | 已验证 | [八维表第 32 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 旧专测改掉宿主三个标记，迁移后标记全部原样保留。缺拒绝改为报断言，查精确域和规则，杜绝越界读取触发的假红。 |
| `scripts/e2e/battle-trace-observer.test.mjs` | test | 已验证 | [八维表第 33 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 五例核晚提交、错身份、缺 source、溢出、未绘者、0→6→0 亮度及旧帧与新帧。强制亮度恒零只红受击绘制。 |
| `scripts/e2e/battle-trace-contract.test.mjs` | test | 已验证 | [八维表第 34 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 改错疗效类型、截像素、缺 MP、非数值、丢终态、乱序、缺槽、反转提交、重复结算与坏预期分别判单一规则。把对白当疗效只红一例。 |
| `scripts/e2e/battle-hit-fixture.mjs` | tool | 已验证 | [八维表第 35 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 通过两组消费者检查选择框、数字出现、死亡消失和 1152ms 退场，破坏防御恢复检查会被捕获。 |
| `scripts/e2e/battle-defense-presentation.test.mjs` | test | 已验证 | [八维表第 36 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 分段时间改错但总时长不变、漏动作、过早恢复、提前格挡和错误数字分别反控。去掉回位守势检查恰红首个恢复例。 |
| `scripts/e2e/battle-casualty-presentation.test.mjs` | test | 已验证 | [八维表第 37 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 六例判断回位姿态、声音延迟、时控字符流出、蓝字首绘与濒死姿势。删首绘约束只红法术数字。另核分段显字回退、中途丢头像、同位置异姿态、倒地色偏。正式增量先分别红在预期规则缺失，保留旧的末绘控制字符与蓝字迟到反例。 |
| `scripts/e2e/battle-presentation.test.mjs` | test | 已验证 | [八维表第 38 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 逻辑完整缺画面仍拒；重用播放凭据、错色、透明像素被覆盖、缺绘和轮末旧数字等分别反控。漏检透明点只红头像。 将经验页换成练成页和在出招期显示各报指定错误。 |
| `scripts/e2e/battle-rules.test.mjs` | test | 已验证 | [八维表第 39 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 修去灯笼代血口虫的错配。原生目标换到另一槽，日志仍对，修前 1 红 1 绿，修后专报 physical-raw-damage。第二例仍直接检出提前的毒伤数字。 |
| `scripts/e2e/battle-comparison.mjs` | tool | 已验证 | [八维表第 40 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 用双端 12 场另造反序、自比、空记录、错结算、错随机场景，重构前后 42 份返回同散列。六例另核原始伤害与同端差异。 |
| `scripts/e2e/battle-foundation-compare.mjs` | tool | 已验证 | [八维表第 41 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 新旧双端各 12 场正常。14 份改坏副本旧版 9 误过、1 误抛，新版 14 拒绝。链接下非法参数从静默成功改为用途错误。 |
| `scripts/e2e/battle-foundation-receipts.mjs` | tool | 已验证 | [八维表第 42 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 原版漏配置、错属、漏按键、错防御、未推进、错结算、负索引、交换与改开场；缺人误抛，现均能按事实拒绝。双端 68 与 76 次输入正常。末读金币改坏的 36 份原会误收，现逐场拒绝。 |
| `scripts/e2e/battle-trial-receipts.test.mjs` | test | 已验证 | [八维表第 43 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 漏一条指令、两场顺序交换、同帧、取消后无确认及方向键代防御，分别检查具体拒绝原因。再以胜利半恢复场景对照末读，事件正确但末读体力 100 而非 125，先失败再拒绝。 |
| `scripts/e2e/battle-trace-contract.mjs` | tool | 已验证 | [八维表第 44 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 两端两类菜单实际样本，互换来源或联同计划写入不存在目标原先误收，额外提交原来抛错。初次构造有三份先撞序号，修正造例顺序后十二份逐项拒绝。 |
| `scripts/e2e/battle-recording.mjs` | tool | 已验证 | [八维表第 45 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 实录改一个起止序号或空资源表旧版能通过。非法对象宽度和 order 可触发 TypeError。十六项区分错型、重复、空位、字节、身份、时钟和判据错误。 |
| `scripts/e2e/battle-trace-values.mjs` | tool | 已验证 | [八维表第 46 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 单改行动回合为零、魔力负数、敌我重名、存活矛盾、把跳过当指令分别指向对应规则。 |
| `scripts/e2e/battle-status.mjs` | tool | 已验证 | [八维表第 47 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 正式 selective-cleanse 两端均有 14 提交、18 行动，第三轮赵灵儿菜单实测，checkStatusRules 无差异。重构前后故意少报一条的复现先绿后拒，拒因 13 与 14 不符。 |
| `scripts/e2e/battle-opponents.mjs` | tool | 已验证 | [八维表第 48 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | team-228 两端各六次提交九次行动，实际出场与敌方动作检查无差异。Game 39 键与旧轨迹、业务投影一致。Reforge 正式录像核 44 次按键及视频音轨。 |
| `scripts/e2e/battle-poison-items.mjs` | tool | 已验证 | [八维表第 49 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | use-duplicate-poison 双端 3 提交、3 行动、1 次胜利结算。compareCase 对两次毒蛇卵均有实际判据。原 Game 同帧重复已消失，新旧业务结果不变。 |
| `scripts/e2e/battle-command-runner.mjs` | tool | 已验证 | [八维表第 50 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 两端三组均实跑，Game 79 键有完整帧回执，封咒与毒物 40 次另有原生观察无同帧重复。Reforge 少报一条仍会被拒绝。 |
| `scripts/e2e/battle-trial-entry.mjs` | tool | 已验证 | [八维表第 51 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 基础双轮命令、授技物品 274、敌队 228、封咒、重复毒物均实跑。中断导航原错误未被后续读页覆盖。 |
| `scripts/e2e/battle-poison-scenarios.mjs` | tool | 已验证 | [八维表第 52 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 从八个报告验证 72 份配置与计划原件、36 个跨端配对。将团队 69 槽次反转的输入以前漏过，现按槽次拒绝。旧夹具只多写 playerOverrides.level，新版保留角色模板的七个隐藏等级。 |
| `scripts/e2e/battle-poison-sources.mjs` | tool | 已验证 | [八维表第 53 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 另根目录变更队尾、敌人巫抗、槽次、投掷入口、消耗标志、39486 守卫跳转。旧判断仅拒绝最后一个，新判断六项全拒绝。 |
| `scripts/e2e/battle-poison-compare.mjs` | tool | 已验证 | [八维表第 54 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 72 旧件重算摘要不动，22 变体从 16 误收及 6 异常改为有归属的拒绝。十份 CLI 反例旧版均误收，新版已核内层九项及参数拒绝，绑定提交的正式重放待收尾。 |
| `scripts/e2e/battle-poison-outcomes.mjs` | tool | 已验证 | [八维表第 55 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 对比拆分前后 72 场及全部 22 个异常判定逐字节相同，改判后正常投影仍同，错主人的状态即使数值不变也不能通过。 |
| `scripts/e2e/battle-trial-receipts.mjs` | tool | 已验证 | [八维表第 56 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 真实两端副本中错上下文、索引、无逻辑帧、缺使用键或确认、起终态错配均被对应判据拒绝。 |
| `scripts/e2e/battle-recording-revision.mjs` | tool | 已验证 | [八维表第 57 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 旧 CLI 接受未提交的采集器。真实两端试过未改源、提取输入、本批已改源和不存在的新模块，分别通过或拒绝。 |
| `scripts/e2e/battle-presentation.mjs` | tool | 已验证 | [八维表第 58 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 82 条双端原生记录结构调整前后摘要相同。旧版接受两端把首屏换为练成、把显示提前到出手中四例，修复后拒绝。matchesEnemyCastPlan 在读取特效帧之前辨认缺计划与错配，避免下游画面错误掩盖归属。 |
| `scripts/e2e/battle-rendered-frames.mjs` | tool | 已验证 | [八维表第 59 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 换渲染器与时钟倒退在两端都被拒绝，毒物缺 numbers 的两个副本从空值异常改成来源不完整。 |
| `scripts/e2e/battle-audio-cues.mjs` | tool | 已验证 | [八维表第 60 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 双端把 contextState 改为 suspended、峰值改为零分别只触发相应错误。专测另查同音第二次未起播及请求越窗。 |
| `scripts/e2e/battle-hit-presentation.mjs` | tool | 已验证 | [八维表第 61 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 两端自动挡首次应有的防守帧改成待机，均仅命中 automatic-block-guard-frame，防御与伤亡邻测保留。 |
| `scripts/e2e/battle-item-presentation.mjs` | tool | 已验证 | [八维表第 62 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 双端真气数字各横移一像素命中 item-stat-change-at-return；吸血黄字移一像素只命中 throw-heal-at-release。 |
| `scripts/e2e/battle-spell-presentation.mjs` | tool | 已验证 | [八维表第 63 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 两端水系攻击实绘叠层横移一像素均仅触发 spell-paint-anchor。友方与回梦命中、抵抗随双端原件重算。 |
| `scripts/e2e/battle-status-scenarios.mjs` | tool | 已验证 | [八维表第 64 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 修改第一场的武术和技能原会连带致死变体，改后变体和重选均不受影响。按两端各两轮核 100 份行动与状态判据。 |
| `scripts/e2e/battle-status-sources.mjs` | tool | 已验证 | [八维表第 65 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 隔离根的风神技能号、法术入口、抗性、尾部多敌均须拒绝。更改试打初态后独立验证历史配置仅差主属性 level 覆盖。 |
| `scripts/e2e/battle-opponent-scenarios.mjs` | tool | 已验证 | [八维表第 66 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 原 CLI 222 在 48 找不到开战入口。修正后双端各十次行动，另对中途改战场号、缺原始场地、精灵长度假值逐个拒绝。212 份其他队录制及新版 222 两端对照。 |
| `scripts/e2e/battle-trial-setup.mjs` | tool | 已验证 | [八维表第 67 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 原生开局实测 36 改为主 36 隐藏 1，体力 1001 对 1028 修成同为 1028。分别回灌六个提交的奖励函数，差异起于 a79f294f7，b2e77fea3 前后无变化。 |
| `scripts/e2e/battle-trial-setup.test.mjs` | test | 已验证 | [八维表第 68 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 首轮三条分别得到 1、defend 和 true，期望为 1200、attack、无 level 属性。修复后均通过，真实影响另核 222。 |
| `scripts/e2e/battle-status-compare.mjs` | tool | 已验证 | [八维表第 69 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 改旁白来源、槽位、阶段、激活状态均只拒绝蜂巢判据。新增尾参原来进入版本检查，现拒绝且未写文件。 |
| `scripts/e2e/battle-opponent-compare.mjs` | tool | 已验证 | [八维表第 70 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 改场次、动作目标、错声音缓冲及三种媒体字节均拒绝。双端真实 222 探针被原入口误收，现按身份拒绝。 |
| `scripts/e2e/battle-trial-reports.mjs` | tool | 已验证 | [八维表第 71 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 五份实录正例，含两端 222 单次探测在内 33 份反例逐项核预定错误。该组通过私有读入函数，不计 Git 版 CLI 过门。 |
| `scripts/e2e/battle-status-rules.mjs` | tool | 已验证 | [八维表第 72 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 合法 selective-cleanse 只改内部组名，旧版通过，现明确拒绝。拆分前后 100 份判定摘要相同。 |
| `scripts/e2e/battle-status-observations.mjs` | tool | 已验证 | [八维表第 73 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 改入队速度仅身法一项失败，错音频或失效旁白不能借临近事件通过。 |
| `scripts/e2e/battle-buff-rules.mjs` | tool | 已验证 | [八维表第 74 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 第二回合身法 60 改 20，两端只在实际入队身法失败。正常五局及复活组合保留原结果。 |
| `scripts/e2e/battle-revival-rules.mjs` | tool | 已验证 | [八维表第 75 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 去掉采样、去掉像素、错存活画像来源都按画像拒绝，早先空值抛错已消除。 |
| `scripts/e2e/battle-control-status-rules.mjs` | tool | 已验证 | [八维表第 76 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 真实 selective-cleanse 只改左键后的菜单索引，两端该判据单独失败。 |
| `scripts/e2e/battle-special-magic-rules.mjs` | tool | 已验证 | [八维表第 77 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 错缓冲、错声源、非运行态，及过期、错位、错来源滚动提示均单项拒绝。 |
| `scripts/e2e/battle-foundation-scenarios.mjs` | tool | 已验证 | [八维表第 78 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 同组回梦姿势被写成 9 会污染另一局，先红后绿。七组顺序和 41 局面及启动参数按 SHA 逐一比对。 |
| `scripts/e2e/battle-foundation-sources.mjs` | tool | 已验证 | [八维表第 79 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 隔离副本插入槽洞、改法术控制流、置换脸、截空 WAV 并重签等 16 次旧版均误收，现逐项命中指定断言，恢复后再验。 |
| `scripts/e2e/battle-scenario-builder.mjs` | tool | 已验证 | [八维表第 80 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 旧版 Game 331/400、Reforge 332/403。先用仅改等级入口的诊断复跑，再由原 C 数值段按真实行动计数独立推得 9 场有成长，3 场增体力上限。 |
| `scripts/e2e/battle-command-scenarios.mjs` | tool | 已验证 | [八维表第 81 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 双端实际首四场按操作、规则与演出三项独立检查，另有真实重复扣药反控。 |
| `scripts/e2e/battle-enemy-scenarios.mjs` | tool | 已验证 | [八维表第 82 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 九场敌人试打逐端重判，核镰刀鼬 332/403、解睡后恢复 150、自动格挡恢复 151。 |
| `scripts/e2e/battle-casualty-scenarios.mjs` | tool | 已验证 | [八维表第 83 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 核实五场双端终局，雷咒两支 88/150 与 30/60，毒伤两次扣 7/4 后恢复，隐藏池仅濒死支再抽两次。 |
| `scripts/e2e/battle-spell-scenarios.mjs` | tool | 已验证 | [八维表第 84 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 41 份配置逐一比对，沿用合击降级及两次回梦双端双轮实录。经验另用原生计算检查，未将本次 18 场计成法术组全量实跑。 |
| `scripts/e2e/battle-item-scenarios.mjs` | tool | 已验证 | [八维表第 85 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 盐的 consuming 和剑的 target 各做单点破坏，旧放行、新拒绝。组装前后逐份配置对比，双端历史抽样与成长重算。 |
| `scripts/e2e/battle-scenario-audio.mjs` | tool | 已验证 | [八维表第 86 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 截断 WAV 同步改两端文件和清单仍能拒绝。双端重判 18 对实录，不作听感签字。 |
| `scripts/e2e/battle-scenario-effects.mjs` | tool | 已验证 | [八维表第 87 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 两场回梦共享姿势先红后绿。敌人 017 的字节数、种类分别破坏后拒绝。 |
| `scripts/e2e/battle-rules.mjs` | tool | 已验证 | [八维表第 88 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 15 项单变体旧版误收 9、抛类型错误 5、正确拒绝 1，修后逐项命中具体拒绝。82 旧录制同局面修前后 56 通过、26 拒绝，18 缺成长标记、4 旧抗毒标记、4 旧二击位置。 |
| `scripts/e2e/battle-game.config.mts` | tool | 已验证 | [八维表第 89 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 用真实配置重放 21 个目标，修前另一树同尾 21 个均误中，修后 0，当前树带查询均命中。原生 Game 双击两场实跑通过。 |
| `scripts/e2e/battle-random-instrumentation.mjs` | tool | 已验证 | [八维表第 90 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 攻击成长倍率改 10 原误收、函数名加空格原误拒。四个乘号换加号也曾误放。现倍率与运算符变更明确拒绝，加空格通过。 |
| `scripts/e2e/battle-game-instrumentation.mjs` | tool | 已验证 | [八维表第 91 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 真实源码换成 -- 曾误收，已指定拒绝。重组前后两端 33 项源、输出哈希和计数相同，二次注入拒绝。 |
| `scripts/e2e/battle-game-instrumentation.test.mjs` | test | 已验证 | [八维表第 92 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 两处推进和各一次伤亡前后由实码独立给值。-- 为唯一红例，另在预装三个属性时旧测试 7 绿却删宿主，修复后退出复核描述符全同。 |
| `scripts/e2e/battle-game-adapter.mjs` | tool | 已验证 | [八维表第 93 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 基础组前后各 18 场按原生命令、动作、护卫、成长、回合、抽样与结果比对。改终局金币均被拒。双端敌友改选另核。 |
| `scripts/e2e/battle-reforge-adapter.mjs` | tool | 已验证 | [八维表第 94 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 原 18 场末读不符，药草 100 到 125、金币 0 到 3 有正式反例。重复毒与终局有毒为专门注入，仅证捕获不吞值。新 18 场和另一端 18 场均一致，改钱 36 份全拒。 |
| `scripts/e2e/battle-trace-observer.mjs` | tool | 已验证 | [八维表第 95 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 双端各 18 场完整回读。另验重复开始、随机标志覆盖与遗漏、等内容异缓冲、帧重入、肖像跨帧及半帧结算，七个错误均单独命中。 |
| `scripts/e2e/battle-casualty-presentation.mjs` | tool | 已验证 | [八维表第 96 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 双端实录副本对白 18 项原漏 14，雷咒濒死和阵亡 16 项原漏 12，现均按具体原因拒绝。原有 82 份演出结果摘要一致。共用 observeMagicRecoil 后，敌方施法中断绘制等反例与原伤亡相邻组一并复验。 |
| `scripts/e2e/battle-enemy-cast-presentation.mjs` | tool | 已验证 | [八维表第 97 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 40 个实录副本反控，原 12 误收、8 抛错、8 仅按下游现象拒绝，另 12 正确拒绝。现均按指定原因拒绝，82 份旧演出投影摘要相同。 |
| `scripts/e2e/battle-enemy-cast-presentation.test.mjs` | test | 已验证 | [八维表第 98 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 首两例在正常画面通过后只改同帧另一个点或移去中间一人，原均误过。末例区分无画面和丢计划，修前只报画面错误。 |
| `scripts/e2e/battle-weapon-world-compare.mjs` | tool | 已验证 | [八维表第 99 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 录制来源两端 669、660 个哈希核对通过，未提交的依赖故意不能通过版本门。原判断点名的文件漏四个直间接依赖。十组参数路由、十组单次报告及两份双轮业务检测均按预期，正式版本仍待提交后再跑。 |
| `scripts/e2e/battle-world-equipment-report.mjs` | tool | 已验证 | [八维表第 100 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 两端 39 个替换或缺失反例原全漏，现按指定原因拒绝。给第一轮复制品改名并调整按键范围，两端原误认两轮，现拒绝。 |
| `scripts/e2e/battle-capture.mjs` | tool | 已验证 | [八维表第 101 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 换装替换 WebM、MP4、第二帧均拒绝。敌队 228 真录像通过，改原视频哈希、起止、前驱和帧序五项被拒。 |
| `scripts/e2e/battle-coop-support.mjs` | tool | 已验证 | [八维表第 102 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 真实断页原先丢首错，修后导航和导出两错可见且仅关页一次。两端点四轮实跑通过，五件原先没登记的素材现在由依赖、文件字节、索引 SHA 三方核定。 |
| `scripts/e2e/battle-coop-outcome.mjs` | tool | 已验证 | [八维表第 103 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 旧版放过 32 份变体，含同屏分开的 37 与目标、召唤定格、错方和音效暂停。再查出 2 份串场及 1 份缺后续抛错。35 份现在分别拒绝，旧偏移的两份真实录制仍拒绝。 |
| `scripts/e2e/battle-enemy-escape-game.config.mts` | tool | 已验证 | [八维表第 104 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 两次独立录像均有 team25、boss、场地24、槽0敌502、脚高110和返回8853。移除原生锚会拒绝，叠加必败和首领插件后仍能编译。 |
| `scripts/e2e/battle-enemy-escape-reforge.config.mts` | tool | 已验证 | [八维表第 105 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 六个真实目标在四个调用配置均有插桩。触发专测使用真实 startScript 前段，拒绝忙时和误归实体。副本改 hook 血量、terminal 或 escaped 均拒绝。 增量见[执行表第 206 行](../cards/QUALITY-PAL-REIMPORT-1.md#剧情交互和进度恢复)。 |
| `scripts/e2e/enemy-escape-route-probe.mts` | tool | 已验证 | [八维表第 106 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 按真实顺序等待前序异步变换，核下游岛屿插桩后移动前后各一处、三份目标表达式、选招 UI 和类型语法。首轮探针漏 await，二轮误以为移动在上游，修正后共 51 个文件与配置组合通过。 |
| `scripts/e2e/battle-enemy-escape-observer.mjs` | tool | 已验证 | [八维表第 107 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 两端分别验证错场、错人、移动、空区间、去重、下一帧、声源、溢出和重装。捕获时移动一次，敌方无随机。 |
| `scripts/e2e/battle-enemy-escape-fixture.mjs` | tool | 已验证 | [八维表第 108 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 抽出后两端声明的 10 与 12 个源和输入规格不变，Reforge 再造载荷与实录相同。把 e602 状态改 0 并重算哈希仍拒绝。 |
| `scripts/e2e/battle-enemy-escape.mjs` | tool | 已验证 | [八维表第 109 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 真实抵达 s037 后注入导出失败，原命令仍通过。修后 exit 1 且关一次；两端各单录一次、独立双轮，录像来源均与存档一致。 |
| `scripts/e2e/battle-enemy-escape-report.mjs` | tool | 已验证 | [八维表第 110 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 两端实录 24 个异常副本、双轮 20 个分别命中指定拒绝，含重签已关触发者、缺影片和第一轮改名冒充第二轮。 |
| `scripts/e2e/battle-enemy-escape-presentation.mjs` | tool | 已验证 | [八维表第 111 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 10 份原始投影不变。变体包含中途错字、伪肖像名、错槽、停留时脚点漂移、回跳到 100 和错误 terminal；均按意图拒绝。 |
| `scripts/e2e/battle-enemy-escape-compare.mjs` | tool | 已验证 | [八维表第 112 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 正式老 CLI 对改身份、删回执、移走视频、多余参数都放行。37 个轨迹变体中原有 35 漏报、两例抛类型错误；再加两端插入回跳共 39 个均按目标拒绝。 |
| `scripts/e2e/battle-reforge-music.mts` | tool | 已验证 | [八维表第 113 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 同一旧观察代码在 279641ede 父版能插入，该提交起三个配置失效。修后 3f1f672ab 和当前版可插入，两个实页不再启动报 500。 |
| `scripts/e2e/battle-reforge-music.test.mjs` | test | 已验证 | [八维表第 114 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 两例修前均因锚点失败。取消序号守卫只使首例多出 pause 和 stopped。提前换掉当前曲只使次例把停止的 003 记成 037。 |
| `scripts/e2e/battle-source-file.mts` | tool | 已验证 | [八维表第 115 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 14 组中 89 处不同的插件与文件组合，旧版对另一树的 254 次传入也注入，修后均跳过。本树 254 次变换逐字节相同。加上装备观察、习得记录后复核 16 套配置 263 次变换和对应外树输入。重复源和缺源都拒绝。首次采集脚本生成为空，未计入。 |
| `scripts/e2e/battle-scripted-defeat.config.mts` | tool | 已验证 | [八维表第 116 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 旧音乐锚导致原生启动 500。本树 Game 12 处、Reforge 11 处变换成功，外树全跳过。实页前后四份记录依同一源码复算，六页对白、飞走与归队事实相同。 增量见[执行表第 208 行](../cards/QUALITY-PAL-REIMPORT-1.md#剧情交互和进度恢复)。 |
| `scripts/e2e/boss-entrances/dali-altar-presentation.mjs` | tool | 已验证 | [八维表第 117 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 真实双端 trace 与脚本原件。丢落点、错相机、暗幕、错绑画面、丢步与延时共 12 例，另 11 例裁剪反控。动画帧 69 和 17 替换均拒绝。 |
| `scripts/e2e/rain-route-presentation.test.mjs` | test | 已验证 | [八维表第 118 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 原空帧反控触发 TypeError，改精确失败集合。新 2 例先红，复跑 3 绿。去空帧检查、还原第一步自比、放回旧画面各只红指定例且 ERR_ASSERTION。 |
| `scripts/e2e/world-dialogue-coverage.test.mjs` | test | 已验证 | [八维表第 119 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 复用 53 页归档。旧图新增反例 1 红 5 绿后全绿。去掉断档和去掉对白关联分别只红同一条两轴例。其余五份变体各精确一红。再删全部提交但保留原世界，旧版失败的回执仍串入角色。新例先 1 红 6 绿，修后 7 绿。 |
| `scripts/e2e/boss-entrances/rain-route-presentation.mjs` | tool | 已验证 | [八维表第 120 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 双端漏兵记录、回指、错一像素、残缺坐标等 10 例，雨层空坐标、删雨、偏移、动物、造型、站姿和村民脚点各端 7 例。守卫前空坐标 TypeError，修后准确报错。 |
| `scripts/e2e/boss-entrances/presented-world.mjs` | tool | 已验证 | [八维表第 121 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 旧图回指两处专测先红，重复同图仍绿。实际祭坛 11 例与庭院 9 例包含重叠、错高度和错视口。王宫、拜月、林天南分别验证空图、旧图或黑幕，雨景和主动过黑的野店不套用露出要求。 |
| `scripts/e2e/boss-entrances/courtyard-presentation.mjs` | tool | 已验证 | [八维表第 122 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 两端 4 个回指或空帧反例原来 3 个漏收，另一个只报下游姿态。9 个边缘反例含删收据、错资产、偏移与同帧重叠，全部命中指定问题。 |
| `scripts/e2e/boss-entrances/forest-inn-coverage.mjs` | tool | 已验证 | [八维表第 123 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 删人、单像素错位、解绑第 4 步双端各两人，旧拒 4 漏 8。当前与归档均拒全部，另证实删渐隐步提交也拒绝。 |
| `scripts/e2e/boss-entrances/stone-elder-auto-presentation.mjs` | tool | 已验证 | [八维表第 124 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 22 份反例分双端。旧版每端错认自爆 cue、早播、跳号与成对缺失，重号由旁路报错，现逐一中指定原因。错相机、丢姿势、重播、提早起步和延后渐变仍拒。 |
| `scripts/e2e/boss-entrances/world-dialogue-coverage.mjs` | tool | 已验证 | [八维表第 125 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 旧帧回指、黑幕、断号、解绑、单帧转向和错槽定向核。删空提交仍能读出角色的错误回执已红绿，原先总体已报缺帧。 |
| `scripts/e2e/boss-entrances/serial-battles.mjs` | tool | 已验证 | [八维表第 126 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 双端实跑 15、12 次指令。经验 2420、24000，钱 1600、0。每场分别改单槽执行、改单槽输入、改奖励，原会漏掉执行，现逐项报错。 |
| `scripts/e2e/boss-entrances/southern-palace-presentation.mjs` | tool | 已验证 | [八维表第 127 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 5 名角色依次核 5、6、10、6、11 种连续姿态。删左缘、改朝向、旧图、假黑幕与错换装均拒。保持整段姿态顺序，提前换装或迟转身原漏，双录共 6 例改后命中对白姿态。 |
| `scripts/e2e/boss-entrances/lin-tiannan-presentation.mjs` | tool | 已验证 | [八维表第 128 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | cd9b0859f 得 4+3 后继报 4 与 7 不等。本次双端旧录 28、15、34 页和战中 4 组。改第二页文字、脚点、返场失绑以及 Reforge 揭幕过期共 7 例均拒。 |
| `scripts/e2e/boss-entrances/baiyue-presentation.mjs` | tool | 已验证 | [八维表第 129 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 旧录两端 11 例分别改空图、过期图、黑底、缺帧、闪回和遮黑字幕。原本漏收的 Reforge 覆盖层现检查实际亮度遮罩及末帧。本次 Reforge 实跑也过 29 页。 |
| `scripts/e2e/battle-scripted-defeat-observer.mjs` | tool | 已验证 | [八维表第 130 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 原来 once 按场加前缀，read 直接查裸键。正式回归指定 false 对 true 先红后绿，若共用裸键又会在第二战未绘前变绿。连续战斗报告原本看事件，不据此撤销旧录。 |
| `scripts/e2e/battle-scripted-defeat-observer.test.mjs` | test | 已验证 | [八维表第 131 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 恢复 4096 上限、放宽 4 MiB 预算分别只使第一例失败。去除场次键只使第二例失败。第一次绘制前后分别断言 menu，重复回调每场仍只记一次。 |
| `scripts/e2e/boss-entrances/observe.mjs` | tool | 已验证 | [八维表第 132 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | VM 十分稀疏的非黑像素仅整帧能见，抖动第零步仍不可见，重复提交只报一次。另用大理、庭院的实跑反控区分落地、裁剪与可见。 |
| `scripts/e2e/battle-scripted-defeat.mjs` | tool | 已验证 | [八维表第 133 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 真实双轮加单轮各端 17/12 次动作，初始化抛错仍关页，轨迹导出失败只调用一次。一次环境关服超时和录像建页超时均保留，独立复跑。 |
| `scripts/e2e/battle-scripted-defeat-scenario.mjs` | tool | 已验证 | [八维表第 134 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 四次真实音效请求里 477 与 23 在两端原先都未声明。补后各四个路径逐字节核哈希，旧报告仍缺两项，重录另验。 |
| `scripts/e2e/battle-scripted-defeat-compare.mjs` | tool | 已验证 | [八维表第 135 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 验证与录制每组 22 个扰动均命中预定业务判据。早期缺脚点的档案不作阵型证明，11 月 15 日补录六份与本次六份事实一致，重构前后输出完全相同。 |
| `scripts/e2e/battle-scripted-defeat-report.mjs` | tool | 已验证 | [八维表第 136 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 真实双轮原先 26 项误收 24，录像 30 项误收 26。现 56 项按指定错误拒绝，含重复页面与重签伪造夹具。 |
| `scripts/e2e/battle-world-inputs.mjs` | tool | 已验证 | [八维表第 137 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 两端两种模式下拒绝错阶段、错上下文、漏回执和逆序边沿。半人蛇旧录两处插件已变化，未算现版本通过。双端时间戳与发键整体错位、标题方向和槽序另有真档反控。蛇妖开战双端实际输入与 33 项凭据反控再核正式消费者。 |
| `scripts/e2e/battle-world-save.mjs` | tool | 已验证 | [八维表第 138 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 注入原始操作与收尾双错，三处原先丢原错或清理错，修后六个错误都可定位。实页两种档各双轮，录像另核从存档到恢复。 |
| `scripts/e2e/battle-world-save-contract.mjs` | tool | 已验证 | [八维表第 139 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 重封四份真档反例。错换实例并迁移同一法术、标题前换角色、字符串替代数字、数字哨兵混入字符串列表原均漏检，现各因身份或类型拒绝。 |
| `scripts/e2e/battle-world-save-storage.mjs` | tool | 已验证 | [八维表第 140 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | Game 里缺槽和金钱文本、Reforge 金钱文本分别核拒绝后世界与菜单不变。两槽原生字节和攻击记录按真实重开复验。 |
| `scripts/e2e/battle-world-save-respawn.mjs` | tool | 已验证 | [八维表第 141 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 旧记录两端共 22 个反例漏掉 14 个。当前轮全部因各自时钟、倒计时、脚点、绘制、接敌或法术状态拒绝。 |
| `scripts/e2e/battle-world-save-game.config.mts` | tool | 已验证 | [八维表第 142 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 真实 Game 存读、坏档、暂隐和第二次接敌均取到相应事件。九份配置整理前后 263 次变换相同，外树无写入。 |
| `scripts/e2e/battle-world-save-reforge.config.mts` | tool | 已验证 | [八维表第 143 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 原先生命周期和成长调用缺锚时报错，重复时误采第一处。补入同文注释两条反例，现缺失与重复四项均拒绝。 |
| `scripts/e2e/battle-world-save-compare.mjs` | tool | 已验证 | [八维表第 144 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 以软链直调和多余参数、非法模式反控，修前空执行或误接收，修后全拒绝。拆解前后 12 次运行投影相同。 |
| `scripts/e2e/battle-world-save-report.mjs` | tool | 已验证 | [八维表第 145 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 普通 41 项原漏 35，现全拒，升级 43 项全拒。标题导航、槽方向、阶段再加六个反例。错绑正文、原生时间和保存页各自拒绝。 |
| `scripts/e2e/battle-world-save-rewards.mjs` | tool | 已验证 | [八维表第 146 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 旧判据实读当前录制时 learned 为 undefined。798548a25 父版、该版与主线用同一档同六抽均学 354，编号承载位置有变。 |
| `scripts/e2e/battle-world-timeline.mjs` | tool | 已验证 | [八维表第 147 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 装备负时间先前落到缺图诊断，现在定位到时间。重新跑存档、复现、装备反例及真实正控。 |
| `scripts/e2e/battle-world-bee-trace.mjs` | tool | 已验证 | [八维表第 148 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 首次改原件时误改无关恢复凭据已作废。改正文并重封摘要后原漏 14 项，现拒绝。另两条早移派键也均拒绝。漏键、时钟倒置、伪造槽位、音长零、跳 tick、字符串时间分别拦截。 |
| `scripts/e2e/battle-world-bee-game.config.mts` | tool | 已验证 | [八维表第 149 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 将旧插件对真实源变换与收拢后逐字节比，方向实录再核 15 帧暂停和 45 号声音；不拿别的包绿灯替代。 |
| `scripts/e2e/battle-world-bee-reforge.config.mts` | tool | 已验证 | [八维表第 150 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 复算插件全集原变换，双端固定种子分别验证 0/1/2 次掉落；真实失败再成功另核回合与逃跑绘制。 |
| `scripts/e2e/battle-world-bee-page.mjs` | tool | 已验证 | [八维表第 151 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 准备、跳转、轨迹与关页复合失败四例。旧版漏原因或未 close、重读，修后原原因齐、各页只关一次。 |
| `scripts/e2e/battle-world-bee-scenario.mjs` | tool | 已验证 | [八维表第 152 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 用 38 次原跑对照顺序、登记参数和标签，另核未知种子、未指定录制用例、错误组合等七种拒绝。 |
| `scripts/e2e/battle-world-bee-game.mjs` | tool | 已验证 | [八维表第 153 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 设定故障使导航与关闭同错；复验保留两因。实跑五条离场与双轮升级保存、重开、再遇敌。 |
| `scripts/e2e/battle-world-bee-reforge.mjs` | tool | 已验证 | [八维表第 154 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 两轮三页原件上构造到达后一毫秒，旧四项读到前页累计值。实跑六项均超过 40 毫秒，再核迟到脚本准备失败。 |
| `scripts/e2e/battle-world-bee-game-observer.mjs` | tool | 已验证 | [八维表第 155 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 旧按键只收右与 Q，加入伪造、重复、旁键之后只有真实五键成对出现，五个实景各六个原生边沿。 |
| `scripts/e2e/battle-world-bee-reforge-observer.mjs` | tool | 已验证 | [八维表第 156 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 同样以真实键夹杂重复、非信任和无关键，修前三个方向漏记；双端 5 条实走收齐。 |
| `scripts/e2e/battle-world-bee-game-victory.mjs` | tool | 已验证 | [八维表第 157 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 拆前十个 Game 胜利记录逐项回放 milestones，种子 6 另核重开后真实习得、再次接敌。 |
| `scripts/e2e/battle-world-bee-compare.mjs` | tool | 已验证 | [八维表第 158 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 两端 12 份实跑事实与拆前摘要一致，重哈希缺图、迟到确认、伪造标题等 16 项拒绝。 |
| `scripts/e2e/battle-world-bee-handoff.mjs` | tool | 已验证 | [八维表第 159 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 删 Game 两帧 rgbaHash 并重封轨迹的反例现由像素指纹完整性拒绝。三种掉落均有双方真实前后帧。 |
| `scripts/e2e/battle-world-bee-outcome.mjs` | tool | 已验证 | [八维表第 160 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 12 次群攻实录按源重算，换出确认时机、错键与断序会在共用入口先被拒。 |
| `scripts/e2e/battle-world-bee-report.mjs` | tool | 已验证 | [八维表第 161 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 双端逐一重算被改起始金钱的文件及引用后仍须拒绝，另核缺哈希副本、非整数切分、轨迹别名、错误首槽。 |
| `scripts/e2e/battle-world-escape.mjs` | tool | 已验证 | [八维表第 162 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 实录成功、首次失败、四向一格与左四格，改重复轮、错误菜单和虚假离场起点分别被拒。 |
| `scripts/e2e/battle-world-escape-compare.mjs` | tool | 已验证 | [八维表第 163 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 两端成功与失败共八次实跑，按两种结果各 23 项反控，错时钟、菜单、音频、顺序定向拒绝。 |
| `scripts/e2e/battle-world-escape-outcome.mjs` | tool | 已验证 | [八维表第 164 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 未改投影用存档样本对照摘要，另核零秒音源、缺按键、跳 tick 拒绝。 |
| `scripts/e2e/battle-world-escape-exits-compare.mjs` | tool | 已验证 | [八维表第 165 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 五条路线双端重新执行，25 个离场反控和额外断路、到期字符串时钟均因指定断言失败。 |
| `scripts/e2e/battle-world-review-split.mjs` | tool | 已验证 | [八维表第 166 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 两端实录改轨迹 SHA、淡入起点、版本、额外参数和两个目标冲突。修后均拒，合法成片哈希相同。 |
| `scripts/e2e/battle-world-review-media.mjs` | tool | 已验证 | [八维表第 167 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 旧版回执冲突残留视频；新版同名任一目标均不改旧字节，也不生成孤儿文件，合法样片 2.916667 秒，峰值 8276/10287。 |
| `scripts/e2e/battle-world-review-dialogue.mjs` | tool | 已验证 | [八维表第 168 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 拆前后 5477 字符判定体一致；取大理通过的 clock-comparison 逐端撤街景、撤对白像素四项均拒，失败版仍失败。 |
| `scripts/e2e/boss-entrances/vite.config.mts` | tool | 已验证 | [八维表第 169 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 10 组引擎与开关在16配置总核中分别核 4至9 处帧变换、可选前景4或5处。实际主线换曲和雨路、结局的旧锚失败再重验。 |
| `scripts/e2e/boss-entrances/tower-fox-presentation.mjs` | tool | 已验证 | [八维表第 170 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 四份原件均成立。两次同改队长为阿奴曾全漏，现按槽、ID 和精灵拒绝；另改待机帧及冷却均拒。 |
| `scripts/e2e/boss-entrances/yueru-outside-presentation.mjs` | tool | 已验证 | [八维表第 171 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 两份原件与出口步距对照。中间 e403 改朝向、改资源四个曾漏，现报首个错误时点；e401 走位缺口另能拒绝。 |
| `scripts/e2e/boss-entrances/stone-elder-presentation.mjs` | tool | 已验证 | [八维表第 172 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 双端各改镜头一步、第二次拐角跟随者脚点、孟慈姿势命中三条独立规则；原数据无问题。 |
| `scripts/e2e/boss-entrances/poison-lady-presentation.mjs` | tool | 已验证 | [八维表第 173 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 两端分改剑与镜头同步、继任现场演员帧及第一个音效，分别命中目标规则；完整页组原件通过。 |
| `scripts/e2e/boss-entrances/compare-phoenix-presentation.mjs` | tool | 已验证 | [八维表第 174 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 双端分别扰动叫声、接近帧、崖边群像与继任镜头，四类反例均拒绝。 |
| `scripts/e2e/boss-entrances/scene-geometry.mjs` | tool | 已验证 | [八维表第 175 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 水平 48→32 成立、47 起步及落点 48 被拒；纵距 24、23 与倒走区分。29 套来源和 26 次实录判读摘要不变。 |
| `scripts/e2e/boss-entrances/phoenix-presentation.mjs` | tool | 已验证 | [八维表第 176 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 双端实录各错一次鸣声、接近帧、崖边帧、接回镜头均被下游检出。 |
| `scripts/e2e/boss-entrances/gai-luojiao-presentation.mjs` | tool | 已验证 | [八维表第 177 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 胜败各双端换一救援坐标、归队跟随者脚点或七人离场状态，共 12 项均检出。 |
| `scripts/e2e/boss-entrances/golden-toad-presentation.mjs` | tool | 已验证 | [八维表第 178 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 旧判据错映林月如仍通过，修后拒绝。两端各改准备位置、桥镜头、可调查状态也拒绝。 |
| `scripts/e2e/boss-entrances/wood-taoist-presentation.mjs` | tool | 已验证 | [八维表第 179 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 双端各错首帧相机、音乐晚于控制、战后确认键均拒。三到四回合、两次不同治疗目标、缺员与第八回合走默认分别核。 |
| `scripts/e2e/boss-entrances/tower-ming-presentation.mjs` | tool | 已验证 | [八维表第 180 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 拿掉战前绘制记录原先两端均抛 TypeError，改为返回缺画诊断。另各改单次震屏、恢复 HP、第四镜头和落地层均报错。 |
| `scripts/e2e/boss-entrances/fire-qilin-presentation.mjs` | tool | 已验证 | [八维表第 181 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 两端分别错吼声、过渡末步 72 改 71 和交换绘制顺序，均命中。47 页及完整来源摘要重构前后一致。 |
| `scripts/e2e/boss-entrances/ring-opening-presentation.mjs` | tool | 已验证 | [八维表第 182 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 两端各改刘晋元面向、一帧热身姿态、第二个转身延迟 100ms，分别命中人物、动作与持帧。 |
| `scripts/e2e/boss-entrances/ring-warmup.mjs` | tool | 已验证 | [八维表第 183 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 两端改 e547 一帧命中联合姿态，原始结果与拆分前摘要一致。 |
| `scripts/e2e/boss-entrances/scenario-catalog.mjs` | tool | 已验证 | [八维表第 184 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 29 份逐一改动原始人物横坐标均被拒。三条客栈路线另验斜跨、落点、前驱和离场反例。 |
| `scripts/e2e/boss-entrances/inn-sources.mjs` | tool | 已验证 | [八维表第 185 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 三条客栈入口分别核斜跨、错落点、截短前驱和错回归坐标；截短从读 undefined 改报缺失指令。 |
| `scripts/e2e/boss-entrances/scenarios.mjs` | tool | 已验证 | [八维表第 186 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 改通道、目标场景、选择种类及未知 constructor 旧判均过，现拒绝。已登记同名和合法原项仍接受。四种未登记队形报错。 |
| `scripts/e2e/boss-entrances/run.mjs` | tool | 已验证 | [八维表第 187 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 蛇妖原录 Game 34 次缺帧，修后逐个保留；另一端 40 次按页面时钟。注入导航和轨迹导出失败并让关闭失败，核两因。 |
| `scripts/e2e/boss-entrances/checkpoint.mjs` | tool | 已验证 | [八维表第 188 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 蛇妖两端加载，双改初始现金、档位坐标、队首方向、队形和血量，由入场判据各自拒绝。 |
| `scripts/e2e/boss-entrances/page-state.mjs` | tool | 已验证 | [八维表第 189 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 蛇妖双端实页。边界探针核 119/120、324/325、未画页、自定义 179/180、敌槽空位、倒地和角色 3。 |
| `scripts/e2e/boss-entrances/recording.mjs` | tool | 已验证 | [八维表第 190 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 单侧错置角色、时钟、启动键、版本和前置档均拒绝。双端同错版本和录像的基线另存，脏树实录拒绝授信。 |
| `scripts/e2e/boss-entrances/trace.mjs` | tool | 已验证 | [八维表第 191 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 六份连战、林天南与终局轨迹两侧各 294、36、351 次。变更第二场首抽、错序资源、去掉抽样或伪造掉落均拒绝。 |
| `scripts/e2e/boss-random-draws.test.mjs` | test | 已验证 | [八维表第 192 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 第二场继承上场序列、空首场、错值和重复掉落均须按具体原因失败；原始两次启动首抽为实测常量。 |
| `scripts/e2e/boss-entrances/dialogue.mjs` | tool | 已验证 | [八维表第 193 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 反转城外画像布局后两端都缺指定对白，原始城外和擂台均能回放。 |
| `scripts/e2e/boss-entrances/scene-comparison.mjs` | tool | 已验证 | [八维表第 194 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 额外键、数组短一位、仅遮罩变化及单端角色 HP 少一均定位。 |
| `scripts/e2e/boss-entrances/tian-ghost-presentation.mjs` | tool | 已验证 | [八维表第 195 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 旧版双端原录可还原。把第一次选择改成是，双端均报默认选择错。 |
| `scripts/e2e/boss-entrances/inn-presentation.mjs` | tool | 已验证 | [八维表第 196 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 11 月补录三组通过。两端首画横坐标各增 1 均报 leader.0。更早记录在旧主线也缺前置。 |
| `scripts/e2e/boss-entrances/tomb-presentation.mjs` | tool | 已验证 | [八维表第 197 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 补录将军和赤鬼王通过。首个探针错找将军地图层，改用血池合成第 2 步将 -4 改 -3，两端分别失败。 |
| `scripts/e2e/boss-entrances/ring-battle-presentation.mjs` | tool | 已验证 | [八维表第 198 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 删除所有双框中的第二框，两端都准确报缺第五页。早期 237 的旧素材和 238 的补录按版本区分。 |
| `scripts/e2e/boss-entrances/rooftop-presentation.mjs` | tool | 已验证 | [八维表第 199 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 原录两端通过；把夜景改成白天，两端均报未见入战前夜景。 |
| `scripts/e2e/boss-entrances/spider-presentation.mjs` | tool | 已验证 | [八维表第 200 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 双端当次实跑各八姿势。改第三次同帧姿势和延迟首拍 180 毫秒各自失败。 |
| `scripts/e2e/boss-entrances/compare.mjs` | tool | 已验证 | [八维表第 201 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 双端同错初值、键、随机值等反控原先能漏过，现拒绝。13 组合计 26 份输出投影相同。改一侧 HP 精确报路径。 |
| `scripts/e2e/battle-game-checkpoint.mjs` | tool | 已验证 | [八维表第 202 行](../cards/QUALITY-E2E-BATTLE-1.md#逐文件复验) | 五个真实浏览器入口通过。写入合法 2833 金钱的反例后，命令因槽被占用失败，990753 个序列化字符完全相同。 |
| `scripts/e2e/capture-browser.mjs` | tool | 已验证 | [八维表第 2 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 跨源图在预热后绘入同一画布。旧为 stopped，修后拒绝且四项清理为真。两尺寸原生片头能读到时间 0。 |
| `scripts/e2e/capture-browser.test.mjs` | test | 已验证 | [八维表第 3 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 原测试漏检去掉取消、断开观察、解除音量监听。新检查各红 7、11、1 项，缺 complete 也明确失败。 |
| `scripts/e2e/capture-local.mjs` | tool | 已验证 | [八维表第 4 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 正式入口四条失败后通过，另证写失败 EISDIR 遮盖主错。Chrome 写后故障保留 186,082 字节停止统计。 |
| `scripts/e2e/capture-local.test.mjs` | test | 已验证 | [八维表第 5 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 原空白样例触发最短时间，去掉过滤仍绿。19 个汉字、空白和一个双码元字符应为 1,900 ms。重复开关须因 single-engine 被拒。 |
| `scripts/e2e/capture-media-fixture.mjs` | fixture | 已验证 | [八维表第 6 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 合法输入能量、时长通过。清零、NaN、缺音轨、缺清理和时长漂移均被拒。 |
| `scripts/e2e/capture-publication.test.mjs` | test | 已验证 | [八维表第 7 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 磁盘首见状态分别为 unpublished 和 passed，最终都必须 failed。短块不进编码。中间样本全黑允许，空字节必须拒绝。 |
| `scripts/e2e/capture-transcode.mjs` | tool | 已验证 | [八维表第 8 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 等长改坏 EBML 时曾成功，现保留 ffmpeg 原错。第二帧丢失需拒绝，合法黑屏仍可通过。 |
| `scripts/e2e/capture-webm.mjs` | tool | 已验证 | [八维表第 9 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 2,991,903 字节真片保留原长度通过，末块 894,751 少一字节被拒，移除核长仅短块例红。 |
| `scripts/e2e/dragon-pillar/contract.mjs` | tool | 已验证 | [八维表第 10 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 空文档集合、错影片顺序、编号文本 494.0 分别被拒，实录的 sprite-494 有效。 |
| `scripts/e2e/dragon-pillar/dragon-world-source.json` | tool | 已验证 | [八维表第 11 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 比较留存八个字段的结构值。对同一原生入场档重建，输入摘要逐字节相等。 |
| `scripts/e2e/dragon-pillar/battle-fixture.mjs` | fixture | 已验证 | [八维表第 12 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 实档重装不修改输入对象，结果和旧版逐字节相同。实跑核过九次指令、十一行动和 58 次随机。 |
| `scripts/e2e/dragon-pillar/dragon-world.config.mts` | tool | 已验证 | [八维表第 13 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 真搜索点计数原 3 后 2。两条旧命令起跑即失败，接线后两端跑完。插件链编译核 12 个目标。 |
| `scripts/e2e/dragon-pillar/dragon-world-foreground.config.mts` | tool | 已验证 | [八维表第 14 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 原来另一工作树同名 main.ts 也会改，现空返回。宿主必须保留 reveal 与 composite。 |
| `scripts/e2e/dragon-pillar-observation.test.mjs` | test | 已验证 | [八维表第 15 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 旧版 3 对 2 和他树被注入均真失败。正例核两个注入的具体守卫及前景和复合挂接。 |
| `scripts/e2e/dragon-pillar/observe-collapse.mjs` | tool | 已验证 | [八维表第 16 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 20→22 后回 20 和时间倒退分别拒绝，邻接相同重画仍通过。 |
| `scripts/e2e/dragon-pillar/observe-party.mjs` | tool | 已验证 | [八维表第 17 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 去掉一人仍有绘制，必须在有效区间拒绝，缺文件也不能报成功。 |
| `scripts/e2e/dragon-pillar/party-turns.mjs` | tool | 已验证 | [八维表第 18 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 两个同阶段抽样中把一个改为两人，旧实现放过，修后明确报 incomplete party draw。 |
| `scripts/e2e/dragon-pillar-replay.test.mjs` | test | 已验证 | [八维表第 19 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 一例只改重绘索引，一例只改时间，一例只删一人。修前均为 Missing expected exception，修后只匹配各自原因。 |
| `scripts/e2e/dragon-pillar/capture.mjs` | tool | 已验证 | [八维表第 20 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 真实页面剥离队伍记录，原出口 0，现 1。其余四份原件和失败截图还在。正常两端存档摘要未变。 |
| `scripts/e2e/dragon-pillar/compare-collapse.mjs` | tool | 已验证 | [八维表第 21 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 将 1 像素震屏只留单向，旧版空区间均值 NaN 放过，新版明确拒绝。 |
| `scripts/e2e/dragon-pillar/party-palette.mjs` | tool | 已验证 | [八维表第 22 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 实绘三角色均有可归因像素。实录副本清零、缺字段、错帧阶段分别拒绝。 |
| `scripts/e2e/dragon-pillar/observe-interlude.mjs` | tool | 已验证 | [八维表第 23 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 抽走全亮图被拒，e2461 原图仍在而绘制序列冻结到第零帧会单独报错。 |
| `scripts/e2e/dragon-pillar/gallery.mjs` | tool | 已验证 | [八维表第 24 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 仅改 e2461 实绘帧序列，实景两端均仍有演员，正式判据只报该演员帧序错误。 |
| `scripts/e2e/dragon-pillar/observe-sage-foreground.mjs` | tool | 已验证 | [八维表第 25 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 把 ownsOutgoingFrame 单独改为假，画面未变，剑圣归属单独报错。 |
| `scripts/e2e/dragon-pillar/read-recording.mjs` | tool | 已验证 | [八维表第 26 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 真实副本改变变量、删原档、改阶段、缺像素、空文档、越界或链接均命中具体原因。正常样本核 27 与 30 项。 |
| `scripts/e2e/dragon-pillar/compare.mjs` | tool | 已验证 | [八维表第 27 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 执行两个同版录制，原件与合法重画均过，23 个异常逐一验明原因。原存档与还原存档比较另验。 |
| `scripts/e2e/dragon-pillar/special-proof.mjs` | tool | 已验证 | [八维表第 28 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 慢进程仍写时另一进程失败，旧版目录已被移除。新版退出前慢进程有目录。PYTHONOPTIMIZE=1 也无法跳过断言。 |
| `scripts/e2e/dragon-pillar/split.mjs` | tool | 已验证 | [八维表第 29 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 实测最后 MP4 名冲突时原字节保留，两个新图与回执都回收。无冲突出片后完整音视频解码零诊断。 |
| `scripts/e2e/fairy-island-maze-route.mjs` | tool | 已验证 | [八维表第 30 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 对归档 Game 和 Reforge 的每一段步表及结束条件核同，实跑独立验证 19 次转向。e236 不在拾取对象中。 |
| `scripts/e2e/fairy-island-maze-game-observer.mjs` | tool | 已验证 | [八维表第 32 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 新页首态有覆盖，移动后不应判新页。下载后用图 2、66 解码原像素核帧。安装失败解绑、越界、未完成绘制由相邻专测核。 |
| `scripts/e2e/fairy-island-maze-game-observer.test.mjs` | test | 已验证 | [八维表第 33 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 旧版改筏为人和写死脚本号均漏检，删实绘因 TypeError 假红。现五个变异逐一命中业务断言，覆盖错误资源、缺失资源、同帧去重和 fresh 限制。 |
| `scripts/e2e/fairy-island-maze-game.config.mts` | tool | 已验证 | [八维表第 34 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 五个真实文件分别带参数验正，异树同尾验负，实页快照确有 6 像与乘筏。 |
| `scripts/e2e/fairy-island-maze-reforge.config.mts` | tool | 已验证 | [八维表第 35 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 19 份宿主带查询均命中，另树均跳过；两端独立执行过存读终点。 |
| `scripts/e2e/fairy-island-maze-reforge-trace.mjs` | tool | 已验证 | [八维表第 36 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 换错父场景、改物品或碎像地址、提前写完、未解决、借上段板闪均由 actions 拒绝。异 visit 也由资源域挡住。 |
| `scripts/e2e/fairy-island-maze-game.mjs` | tool | 已验证 | [八维表第 37 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 前驱损坏、换 fresh、金额变化都在开页前拒绝。实页独立 41 段完成，末状态 [304,824] 面上，新页完成恢复。 |
| `scripts/e2e/fairy-island-maze-reforge.mjs` | tool | 已验证 | [八维表第 38 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 换场景原件应拦住。合法 12 月原件和 384 个现行来源核同，真实恢复。主读失败和开页失败各核一次。 |
| `scripts/e2e/fairy-island-maze-comparison.mjs` | tool | 已验证 | [八维表第 39 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 11 项先前漏检，含窗口错、坐标、重复奖励、终点朝向和高度，修后独立拒绝。另一次访问原由实绘层拒绝。 |
| `scripts/e2e/fairy-island-checkpoint.mjs` | tool | 已验证 | [八维表第 40 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 六条正式入口各八种坏前驱均拒绝；旧 Reforge 项目来源确有变化，单独重绑场景的实验对照不当成实际跑过。011→012 另核 25 个错误输入，原本漏过 11 个，现只放行两份对照。 |
| `scripts/e2e/fairy-island-game-slot.mjs` | tool | 已验证 | [八维表第 41 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 008 和 009 独立跑均完成起点读入和终点新会话还原；两端初始库为空。011 和 012 经同一空库和首槽路径复核。 |
| `scripts/e2e/fairy-island-game-trace.mts` | tool | 已验证 | [八维表第 42 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 五种实际模块乘两配置的正反文件均验证，预览和游戏生产不注入。 |
| `scripts/e2e/story-trace-source.mjs` | tool | 已验证 | [八维表第 43 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 67 个宿主和源文件组合各验带参数及异树，原来两方向均误判。 |
| `scripts/e2e/fairy-island-pool-comparison.mjs` | tool | 已验证 | [八维表第 44 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 原件无差异。改路线标签、终档丢药草、重复药草、改层高或归还场景均能拒绝。 |
| `scripts/e2e/fairy-island-pool-game-observer.mjs` | tool | 已验证 | [八维表第 45 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 真实页抽取人物帧，叠层错绘制号和非本次进入的 e212 分别触发拒绝。 |
| `scripts/e2e/fairy-island-pool-game-oracle.mjs` | generated | 已验证 | [八维表第 46 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 首声改 s017、初遇光标改第二次来访原来均漏过，现分别明确失败。 |
| `scripts/e2e/fairy-island-pool-game.config.mts` | tool | 已验证 | [八维表第 47 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 绝对路径带查询串仍注入，另树同后缀不再误中，整章入口另验。 |
| `scripts/e2e/fairy-island-pool-game.mjs` | tool | 已验证 | [八维表第 48 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 伪造前驱、内存继承和捕获标签均拒绝，实跑终点 [1056,1296] 并回读。 |
| `scripts/e2e/fairy-island-pool-opening.mjs` | tool | 已验证 | [八维表第 49 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 恢复旧活动对白、移空问题槽、换到下一绘制号都命中 foregroundPaint；旧版原件另记缺项。 |
| `scripts/e2e/fairy-island-pool-reforge-trace.mjs` | tool | 已验证 | [八维表第 50 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 反排两处姿势对照旧树过、新树拒；错场景、错实体、错 visit 与重复物品各自失败。 |
| `scripts/e2e/fairy-island-pool-reforge.config.mjs` | tool | 已验证 | [八维表第 51 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 逐目标试带查询串及不同根的同名路径，另经连续章宿主复核。 |
| `scripts/e2e/fairy-island-pool-reforge.mjs` | tool | 已验证 | [八维表第 52 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 读前驱或导航故障一次返回原错；真实重开未沿用上页库。 |
| `scripts/e2e/fairy-island-pool-route.mjs` | tool | 已验证 | [八维表第 53 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 误套返程标签会失败，不能拿终点位置代替全程提交。 |
| `scripts/e2e/island-game-observer.mjs` | tool | 已验证 | [八维表第 54 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 正式角色帧回归先在缺 world draw 处失败。另删回读、提交和资源数组均拒绝。 |
| `scripts/e2e/fairy-island-world.mjs` | tool | 已验证 | [八维表第 55 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 高度错一层、只改报告方向、终档少物品与重复条目分别失败。 |
| `scripts/e2e/water-moon-palace-game-observer.mjs` | tool | 已验证 | [八维表第 56 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 同一主角换装须取正式提交；缺完成绘制、缺数组均拒绝，离线对照通过。 |
| `scripts/e2e/water-moon-palace-game-oracle.mjs` | generated | 已验证 | [八维表第 57 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 第三次换首访光标、借旧旁白或他图开盖、把泉水归前次进场及换门均拒绝。 |
| `scripts/e2e/water-moon-palace-reforge-trace.mjs` | tool | 已验证 | [八维表第 58 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 借别图 e363、改普通触发结束地、重复奖励、错开盖地点、改恢复参数或门归属均失败。 |
| `scripts/e2e/water-moon-palace-reforge.config.mjs` | tool | 已验证 | [八维表第 59 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 19 个真实目标逐个检 Vite 查询串及异树同名，另查整章新增的两个路径。 |
| `scripts/e2e/water-moon-palace-route.mjs` | tool | 已验证 | [八维表第 60 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 在双端提交逐段核起点与 mode，末段还需连续步进，入口及终档方向错位有独立反证。 |
| `scripts/e2e/palace-overnight.mjs` | tool | 已验证 | [八维表第 61 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 原速先在 129679ms 左右溢出；仅压缩后仍在停录后溢出。最终 156295 行、59789432 事件字节，两个 55 页样本和双端新环境均过。错误前驱和两类采集故障独立拒绝。 |
| `scripts/e2e/palace-overnight-game.config.mts` | tool | 已验证 | [八维表第 62 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 独立原速档录有 3095 次原生提交，58 组对白及换景核对；独立 Game 正式前驱错误在开页前被拒。 |
| `scripts/e2e/palace-overnight-reforge.config.mts` | tool | 已验证 | [八维表第 63 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 绑定 390 份依赖，和 Game 独立出的黑幕色、对白、三处显现比较；旧记录溢出能推翻成功。 |
| `scripts/e2e/palace-overnight-color.mjs` | tool | 已验证 | [八维表第 64 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 真 MP4 截短报错但退出 0、负面板和 x=257 均从误收变拒绝，错误色定位首帧。源刻度下逐帧哈希不变，实录两端分别 34 和 26 帧。 |
| `scripts/e2e/palace-overnight-split.mjs` | tool | 已验证 | [八维表第 65 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 原始双方各 57 个有底图窗口，成片每侧另核 5 个结果。独立复解左右音轨峰值 31173/32192，字色 33/27 帧。 |
| `scripts/e2e/ffmpeg-output.mjs` | tool | 已验证 | [八维表第 66 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 截短 MP4 和音频实际返回诊断，一律拒绝。完整样本及两条合成声道正常。 |
| `scripts/e2e/story-page-evidence.mjs` | tool | 已验证 | [八维表第 67 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 双端各注入首次出口失败和真实 EEXIST。修后各读一次，画面仍可取，原异常同一对象，原件字节未变。 |
| `scripts/e2e/world-dialogue-review.mjs` | tool | 已验证 | [八维表第 68 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 92% MP4 可触发音频损坏且 FFmpeg 退出 0，旧发布成功，新版拒绝且仅留下干净对照和输入；越界框及面板同时拒。 |
| `scripts/e2e/return-to-inn-route.json` | tool | 已验证 | [八维表第 69 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 清理前后 20 组返程及 7 组相邻计划一致。两端均从 s020 走完渡船与战斗。 |
| `scripts/e2e/return-to-inn-route.mjs` | tool | 已验证 | [八维表第 70 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 实测 e201 落在 s014 和末段 s002；相邻八次换图使用各自新出生点。 |
| `scripts/e2e/return-to-inn-game.config.mts` | tool | 已验证 | [八维表第 71 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | e208 与 e206 两次进入结算并返回原坐标，原生 F5 与新会话复原都成功。 |
| `scripts/e2e/return-to-inn-reforge.config.mts` | tool | 已验证 | [八维表第 72 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 独立工程终档实读 [86,9,0]，连录实证 741 条自动提交与 7024 次资源绘制。 |
| `scripts/e2e/return-to-inn-capture-cadence.mjs` | tool | 已验证 | [八维表第 73 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 两端原来漏掉重复提交、回退绘制、未绑定世界；新三例中两红转绿，26 份历史输入再验。 |
| `scripts/e2e/return-to-inn-capture-cadence.test.mjs` | test | 已验证 | [八维表第 74 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 第二个慢拍越界、同号、倒序、无 world 对越界 world 分别判别。旧版只通过一条。 |
| `scripts/e2e/return-to-inn-lake.mjs` | tool | 已验证 | [八维表第 75 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 两端错帧号与错来访原来均漏，现四处都报 unbound-fish-pose。019、020、021 另复放。 重开五次换帧和十六种改错各自可辨，另验 Game 两个原地循环。 |
| `scripts/e2e/return-to-inn-village.mjs` | tool | 已验证 | [八维表第 76 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | e83 挂错资源在两端原有判据即拒，邻拍匹配、跨来访与错误来源分别复核。 |
| `scripts/e2e/return-to-inn-encounter.mjs` | tool | 已验证 | [八维表第 77 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 回调第二次读抛错原会逃逸。现四组交错均无残余计时，e208 与 e206 实际经验各增 4 与 2。 |
| `scripts/e2e/return-to-inn.mjs` | tool | 已验证 | [八维表第 78 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 修改前 11 个非法前驱进入启动，现 25 个异常均拒，合法两端能启动。四个失败留存对照和新会话通过。 |
| `scripts/e2e/return-to-inn-split.mjs` | tool | 已验证 | [八维表第 79 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 95.3652 秒，左右各四个亮度与九个画面窗口，三片复解零诊断。首景 s019 和终格 [85,9] 的坏副本现均拒，真实 [86,9] 进入解码。 |
| `scripts/e2e/story-checkpoint-input.mjs` | tool | 已验证 | [八维表第 80 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 014、015 各 27 个异常拦截。更改重载金额再重算摘要仍拒绝。回跑早期四组入口。014 四项身份或数据库反例复验。015 单段两端类型错均拒绝。 |
| `scripts/e2e/story-video-windows.mjs` | tool | 已验证 | [八维表第 81 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 同一份 014 楼梯原片前后分屏逐字节相同，015 三个窗口均逐端复验。 |
| `scripts/e2e/night-exit-route.mjs` | tool | 已验证 | [八维表第 82 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 两条真实路线与复载。以 L94、104 和山坡 L20 的场景切换对照。 |
| `scripts/e2e/night-exit-game.config.mts` | tool | 已验证 | [八维表第 83 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 实录楼梯有 1118 条绘制核对，篡改首帧拒绝。 |
| `scripts/e2e/night-exit-reforge.config.mts` | tool | 已验证 | [八维表第 84 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 楼梯有 5268 条绘制检查，另核主线高度错误。 |
| `scripts/e2e/night-exit.mjs` | tool | 已验证 | [八维表第 85 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 原有 11 份错误能开页，修后 27 份拒绝。写冲突和读取故障四反例前后留存。 |
| `scripts/e2e/night-exit-compare.mjs` | tool | 已验证 | [八维表第 86 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 7 处位置、方向、场景或高度错误及两端已重算指纹的错误帧均由漏报转为拒绝。014 四项身份或数据库反例复验。 |
| `scripts/e2e/night-exit-split.mjs` | tool | 已验证 | [八维表第 87 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 17.695 秒成片重组前后相同，音频左右峰值 11490、17806。 |
| `scripts/e2e/mountain-temple-route.mjs` | tool | 已验证 | [八维表第 88 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 实走和录制均每端 239 次追击，连续四拍原件不变。 |
| `scripts/e2e/mountain-temple-game.config.mts` | tool | 已验证 | [八维表第 89 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 真实完整路线与录制，对照原生调色板及场景切换。 |
| `scripts/e2e/mountain-temple-reforge.config.mts` | tool | 已验证 | [八维表第 90 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 两次实际读档再走，通道误差与地图标识均过。 |
| `scripts/e2e/mountain-temple-checkpoint.mjs` | tool | 已验证 | [八维表第 91 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 旧入口 13 项逃逸。27 个错误副本被拦，两对照进入启动。 |
| `scripts/e2e/mountain-temple.mjs` | tool | 已验证 | [八维表第 92 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 五对四个键前更新的原件和修后两次验证、一次录制均复核。失败读取不重取，写入冲突不盖主错。 |
| `scripts/e2e/mountain-temple-compare.mjs` | tool | 已验证 | [八维表第 93 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 篡改两端保存、恢复、控制与干净数据库共八项先红后绿。提取子模块前后同输入判词逐字节相同。015 单段两端类型错均拒绝。 |
| `scripts/e2e/mountain-temple-presentation.mjs` | tool | 已验证 | [八维表第 94 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 两端各五处篡改拒绝，独立绑定连续原录的 446 和 2487 次呈现。 |
| `scripts/e2e/mountain-temple-ambient.mjs` | tool | 已验证 | [八维表第 96 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 错会话、提前结束和漏首个接触分别由反控击中。 |
| `scripts/e2e/mountain-temple-ambient.test.mjs` | test | 已验证 | [八维表第 97 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 错误接受必须因来源和生命周期失败，原宽泛抛错收窄，三种改动各一红。 |
| `scripts/e2e/mountain-temple-chase.mjs` | tool | 已验证 | [八维表第 98 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 七处有针对性的变异，复核首片、承接、碰边、时钟、画外停拍。 |
| `scripts/e2e/mountain-temple-chase.test.mjs` | test | 已验证 | [八维表第 99 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 去继承检查原先存活。加入有旧 before 的反例后该用例单红，另六项定点改动也各一红。 |
| `scripts/e2e/mountain-temple-split.mjs` | tool | 已验证 | [八维表第 100 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 31.6432 秒分屏，左右各三段和三窗，音频峰值 13063、16602。 |
| `scripts/e2e/story-cast-binding.mjs` | tool | 已验证 | [八维表第 101 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 重放 015 的 446、2487 个绘制及 016 的 459、4358 个姿态，e195 改资源即拒绝。 |
| `scripts/e2e/temple-dialogue.mjs` | tool | 已验证 | [八维表第 102 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 016 各 13 页，017 晨起、使者、进店及再开均采到首句。不给进门的演出节拍授信。 |
| `scripts/e2e/jiu-jianxian-teaching-game.config.mts` | tool | 已验证 | [八维表第 103 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 验证实际插件组合与源码替换，变更刷帧锚点计数会拒绝。 |
| `scripts/e2e/jiu-jianxian-teaching-reforge.config.mts` | tool | 已验证 | [八维表第 2 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#逐文件复验) · [八维表第 104 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 上游重新提供唯一呈现锚。电影帧和抖屏同帧消费，下一次不残留。 |
| `scripts/e2e/jiu-jianxian-film.mjs` | tool | 已验证 | [八维表第 105 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 四套单段与连续装配原有 32 处判别缺口，复测为零。逐项查 2、1、1 个刷帧锚。 |
| `scripts/e2e/jiu-jianxian-teaching.mjs` | tool | 已验证 | [八维表第 106 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 原先 15 个错误前驱可到启动处，现 27 个异常都拒绝，仅两原件放行。两端各三处故障注入拒覆盖。 |
| `scripts/e2e/jiu-jianxian-compare.mjs` | tool | 已验证 | [八维表第 107 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 单段四处类型或数据库错。连续 13 个单点扰动原漏八个，含高度、帧源和时钟，现全拒绝。 |
| `scripts/e2e/jiu-jianxian-split.mjs` | tool | 已验证 | [八维表第 108 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 每端 13 页和两窗，76.433333 秒左右声道峰值 24900、29343。 |
| `scripts/e2e/temple-return.mjs` | tool | 已验证 | [八维表第 109 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 原有 27 个异常中 15 个越过边界，两端实档正对照与四个采集故障分开。 |
| `scripts/e2e/temple-return-route.mjs` | tool | 已验证 | [八维表第 110 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 首绘绝对时间不等仍比较页内容。改变终点、末段朝向或巡逻位置都要拒绝。 |
| `scripts/e2e/temple-return-game.config.mts` | tool | 已验证 | [八维表第 111 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 真实路线遇袭只有一个准许请求，第二次被拒，获 6 经验和 6 文。 掉落原片和三份无掉落实走分开验证，不宣称三次抽到蜂巢。 |
| `scripts/e2e/temple-return-reforge.config.mts` | tool | 已验证 | [八维表第 112 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 单段重开载入原档，故意改变终点高度或替换实绘精灵会失败。 |
| `scripts/e2e/temple-return-encounter.mjs` | tool | 已验证 | [八维表第 113 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 真接触、首菜单就绪、请求真与假、落回 [208,184] 一起取证。 |
| `scripts/e2e/temple-return-compare.mjs` | tool | 已验证 | [八维表第 114 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 独立 7 个原漏项，含改图后重算摘要。连续 10 处反例含站姿、高度、晨光和来访。旧回访节拍差异保留。 |
| `scripts/e2e/temple-return-chase-compare.mjs` | tool | 已验证 | [八维表第 115 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 原连续材料分开验证 32 次更新。移去桥或改后继来访必须报断链。 |
| `scripts/e2e/temple-return-inn-door-patrol.mjs` | tool | 已验证 | [八维表第 116 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 12 处扰动含缺前段、桥、门前提示与帧或缓存错误，另核非零桥跨度。 |
| `scripts/e2e/temple-return-cast-compare.mjs` | tool | 已验证 | [八维表第 117 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 超出本次来访的持帧原来漏过。改来访或遮挡顺序有独立反控。 |
| `scripts/e2e/temple-return-cast-compare.test.mjs` | test | 已验证 | [八维表第 118 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 删来访要求、把纯黑换成近黑、绘制序自身比较各只有一例失败。 |
| `scripts/e2e/temple-return-envoys.mjs` | tool | 已验证 | [八维表第 119 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 同拍但运动晚于绘制、异拍、过早隐藏及错误朝向均有反例。 |
| `scripts/e2e/temple-return-envoys.test.mjs` | test | 已验证 | [八维表第 120 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 最早两次关闭判据会碰到空值错误，改后四个单点反控均由具体业务断言报错。 |
| `scripts/e2e/temple-return-battle-compare.mjs` | tool | 已验证 | [八维表第 121 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 替换前后 4、11 帧内容完全相同，161 个卷轴样点和完整参照同摘要。注入有输出的解码错误。 |
| `scripts/e2e/temple-return-settlement.mjs` | tool | 已验证 | [八维表第 122 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 坐标正确但高度为 9 的伪造入场原本通过。前后对照原片及连续 32 次提交。 |
| `scripts/e2e/temple-return-reward.mjs` | tool | 已验证 | [八维表第 123 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 无奖励仍画卷轴、标签无图、黑场仍带槽、错误淡出像素可分辨。 |
| `scripts/e2e/temple-return-reward.test.mjs` | test | 已验证 | [八维表第 124 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 原先去掉零掉落条件仍过，改为战斗内有效显示后精确杀死该反控，其余三项仅一例红。 |
| `scripts/e2e/palace-farewell.mjs` | tool | 已验证 | [八维表第 125 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 29 个异常中原有 11 个到达启动处，修后全拒绝。另有两端四个故障。 |
| `scripts/e2e/palace-farewell-route.mjs` | tool | 已验证 | [八维表第 126 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 原同页按 3、21、6 页分组，复载的单步有独立终点。 |
| `scripts/e2e/palace-farewell.config.mts` | tool | 已验证 | [八维表第 127 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 交替进入 019、020、019 时观察 e331 第一次和再次来访，实录有两端原生绘制。 |
| `scripts/e2e/palace-farewell-observer.mjs` | tool | 已验证 | [八维表第 128 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 同页回放已有 7074 条结束和 27 个暂停判断。校验失败、重进、原因、轨道、归属、覆写和起始。 |
| `scripts/e2e/palace-farewell-observer.test.mjs` | test | 已验证 | [八维表第 129 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 原来跨轨道共享或忽略原因等未被发现。最终七个有效扰动各一红。另三个未杀见卡面适用域。 |
| `scripts/e2e/palace-farewell-compare.test.mjs` | test | 已验证 | [八维表第 130 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 去镜头、字形相对亮度、提前一帧转身、错位相和跟随者自比各一红。 |
| `scripts/e2e/palace-farewell-fish.test.mjs` | test | 已验证 | [八维表第 131 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 从 x=890 到 889 的边界，顺序 42 与 43 不能互换。去来访、尺寸或顺序各一例失败。 |
| `scripts/e2e/temple-return-split.mjs` | tool | 已验证 | [八维表第 132 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 两端各 10 个接敌判别像素固定为向下时均拒绝。实片 74.281 秒，双端各 9 段和 10 项场景检查。 |
| `scripts/e2e/palace-farewell-split.mjs` | tool | 已验证 | [八维表第 133 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 两端各 30 个对白时间窗和 122 项画面检查；末帧反相或去掉关键帧两侧 85 毫秒分别被拒。 |
| `scripts/e2e/game-battle-dialogue-probe.mts` | tool | 已验证 | [八维表第 134 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 正式配置曾空槽。三路各核三类合法 ID、两种外树或异端 ID 和缺失、重复锚点。 |
| `scripts/e2e/inn-ambush.config.mts` | tool | 已验证 | [八维表第 135 行](../cards/QUALITY-E2E-RECORDING-1.md#逐文件复验) | 两端各误接外树、漏接本树带参数的真实源码。四项反例都修复，正常路径变换后两个摘要分别未变。 |
| `scripts/e2e/inn-recovery-game.config.mts` | tool | 已验证 | [八维表第 4 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#逐文件复验) | Game 从现有菜单入口读状态，服药场景及呈现按同一配置装配。 |
| `scripts/e2e/inn-recovery-reforge.config.mts` | tool | 已验证 | [八维表第 5 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#逐文件复验) | 修复带版本模块漏读菜单，画面提交与移动光标同源。 |
| `scripts/e2e/inn-rescue.config.mts` | tool | 已验证 | [八维表第 6 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#逐文件复验) | 保留接触与恢复各自的唯一观察，快速胜利独立安装。 |
| `scripts/e2e/inn-ambush-replay-guard.config.mts` | tool | 已验证 | [八维表第 7 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#逐文件复验) | 普通遭遇保留接触和对白观察，移除唯一快速胜利插件。 |
| `scripts/e2e/palace-overnight-presentation.mjs` | tool | 已验证 | [八维表第 8 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#逐文件复验) | 八个目标按本树选择，透明区不再叠入前帧。复核光标及停留帧。 |
| `scripts/e2e/palace-overnight-presentation.test.mjs` | test | 已验证 | [八维表第 9 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#逐文件复验) | 两条原生画布反例区分整面亮度与环境色。 |
| `scripts/e2e/suzhou-arrival.config.mts` | tool | 已验证 | [八维表第 10 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#逐文件复验) | 区分服药与旅行阶段名，装备和道具按实际绘制位置采样。 |
| `scripts/e2e/suzhou-encounter.config.mts` | tool | 已验证 | [八维表第 11 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#逐文件复验) | 只对泛用起手图层记录底部中心，保留相遇与营救范围。 |
| `scripts/e2e/suzhou-jinyuan.config.mts` | tool | 已验证 | [八维表第 12 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#逐文件复验) | 赌坊胜利生效后只让已计奖的死亡槽进入原会话淡出。 |
| `scripts/e2e/suzhou-arena.config.mts` | tool | 已验证 | [八维表第 13 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#逐文件复验) | 四场景与擂台路线相符，未装赌坊胜利逻辑。 |
| `scripts/e2e/side-stories/game.config.mts` | tool | 已验证 | [八维表第 14 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#逐文件复验) | Game 原服务在先，选择和篱笆各在实际绘制及移动宿主。 |
| `scripts/e2e/side-stories/reforge.config.mts` | tool | 已验证 | [八维表第 15 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#逐文件复验) | Reforge 选择和移动同在主入口，独立注册两处观察。 |
| `scripts/e2e/side-stories/trace-config.mjs` | tool | 已验证 | [八维表第 16 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#逐文件复验) | 两端支线装配归并。宿主服务、缓存和调用次序保持。 |
| `scripts/e2e/side-stories/scenes.mjs` | tool | 已验证 | [八维表第 17 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#逐文件复验) | 37 项支线覆盖 23 个场景，保留可达的相邻房间，实走按路线收窄。 |
| `scripts/e2e/side-stories/choices.mjs` | tool | 已验证 | [八维表第 18 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#逐文件复验) | 重画复制商品并刷新价格，选择结束后同一人物可发起新选择。 |
| `scripts/e2e/side-stories/fence-collision.mjs` | tool | 已验证 | [八维表第 19 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#逐文件复验) | 两端实际碰撞证据指向木匠，缺拍或空项拒绝，失败释放按键和句柄。 |
| `scripts/e2e/side-story-fence.test.mjs` | test | 已验证 | [八维表第 20 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#逐文件复验) | 核空项、稀疏尾、重复拍、地形和末拍换阻挡者。 |
| `scripts/e2e/story-trace-composition.test.mjs` | test | 已验证 | [八维表第 21 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#逐文件复验) | 两端九项装配测试，区分普通遭遇、赌坊、数据导入和外树同名模块。 |
| `scripts/e2e/commit-trace-plugin.mjs` | tool | 已验证 | [八维表第 22 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#逐文件复验) | 四路共用输入指纹与锚点日志，186 条原日志字节保持。 |
| `scripts/e2e/inn-recovery-route.mjs` | tool | 已验证 | [路线表第 2 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 服药路线与卧房重开。 |
| `scripts/e2e/inn-recovery.mjs` | tool | 已验证 | [路线表第 3 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 真正选药、异常归属与读回。 |
| `scripts/e2e/inn-recovery-compare.mjs` | tool | 已验证 | [路线表第 4 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 十四页及状态变化核验。 |
| `scripts/e2e/inn-recovery-treatment.mjs` | tool | 已验证 | [路线表第 5 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 扣药只认对白后派发。 |
| `scripts/e2e/inn-recovery-treatment.test.mjs` | test | 已验证 | [路线表第 6 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 缺角色、错药、重复扣除反例。 |
| `scripts/e2e/inn-recovery-presentation.mjs` | tool | 已验证 | [路线表第 7 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 脚点、对白、乐曲和转场。 |
| `scripts/e2e/island-encounter.mjs` | tool | 已验证 | [路线表第 8 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 三路遇敌等待的清理与异常。 |
| `scripts/e2e/island-encounter.test.mjs` | test | 已验证 | [路线表第 9 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 后续帧抛错与句柄清理。 |
| `scripts/e2e/story-failure-evidence.mjs` | tool | 已验证 | [路线表第 10 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 取证失败保留原错误。 |
| `scripts/e2e/island-return-route.mjs` | tool | 已验证 | [路线表第 11 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 返回仙灵岛与草地接触点。 |
| `scripts/e2e/inn-door-return-route.mjs` | tool | 已验证 | [路线表第 12 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 返村七段与下行一步。 |
| `scripts/e2e/island-return.config.mts` | tool | 已验证 | [路线表第 13 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 岛上战斗对白与逃走观察。 |
| `scripts/e2e/inn-door-return.config.mts` | tool | 已验证 | [路线表第 14 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 战斗栏接收者与e206绑定。 |
| `scripts/e2e/island-crossing-config.mts` | tool | 已验证 | [路线表第 15 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 独立航线配置共用装配。 |
| `scripts/e2e/island-return.mjs` | tool | 已验证 | [路线表第 17 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 离岛前真实接战与控制。 |
| `scripts/e2e/rendered-dialogue-observation.mjs` | tool | 已验证 | [路线表第 18 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 提交时绑定当前战斗对白。 |
| `scripts/e2e/rendered-dialogue-comparison.mjs` | tool | 已验证 | [路线表第 19 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 按实际词条比较发言与光标。 |
| `scripts/e2e/rendered-dialogue-comparison.test.mjs` | test | 已验证 | [路线表第 20 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 漏字、移位、内置名和旧光标。 |
| `scripts/e2e/scene-handoff.mjs` | tool | 已验证 | [路线表第 21 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 原生与解码样本尺寸。 |
| `scripts/e2e/decode-gray-frames.mjs` | tool | 已验证 | [路线表第 22 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 解码失败及子进程回收。 |
| `scripts/e2e/world-dialogue-pixels.mjs` | tool | 已验证 | [路线表第 23 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 对白显示期内画面连续。 |
| `scripts/e2e/world-dialogue-pixels.test.mjs` | test | 已验证 | [路线表第 24 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 断档、黑幕与真实暗景。 |
| `scripts/e2e/inn-door-return-compare.mjs` | tool | 已验证 | [路线表第 25 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 串联航程、接敌、回村。 |
| `scripts/e2e/inn-door-return-frames.mjs` | tool | 已验证 | [路线表第 26 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 返村相机和首帧。 |
| `scripts/e2e/inn-door-return-dialogue.mjs` | tool | 已验证 | [路线表第 27 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 渡前渡后栏位与姿态。 |
| `scripts/e2e/inn-door-return-ferry.mjs` | tool | 已验证 | [路线表第 28 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 船帧、松键和交还控制。 |
| `scripts/e2e/inn-door-return-flight.mjs` | tool | 已验证 | [路线表第 29 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 逃跑的战斗对白提交。 |
| `scripts/e2e/inn-door-return-compare.test.mjs` | test | 已验证 | [路线表第 30 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 错首帧、失踪敌人与漏扫。 |
| `scripts/e2e/inn-recovery-split.mjs` | tool | 已验证 | [路线表第 31 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 服药背景与双端面板。 |
| `scripts/e2e/inn-door-return-split.mjs` | tool | 已验证 | [路线表第 32 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 末端站定与重复见证消除。 |
| `scripts/e2e/island-return-split.mjs` | tool | 已验证 | [路线表第 33 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 回岛分屏的实际时间点。 |
| `scripts/e2e/inn-rescue-split.mjs` | tool | 已验证 | [路线表第 34 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 柴房和楼梯分别取景。 |
| `scripts/e2e/story-battle-split.mjs` | tool | 已验证 | [路线表第 35 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 战斗长片分窗与尾帧。 |
| `scripts/e2e/world-cadence.mjs` | tool | 已验证 | [路线表第 36 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 按世界拍判断缺口。 |
| `scripts/e2e/held-palette-fade.mjs` | tool | 已验证 | [路线表第 37 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 保留画面渐变的方向与时长。 |
| `scripts/e2e/story-actor-draws.mjs` | tool | 已验证 | [路线表第 38 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 原生绘制与上屏对应。 |
| `scripts/e2e/story-actor-draws.test.mjs` | test | 已验证 | [路线表第 39 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 缺失中间绘制、重号与错像。 |
| `scripts/e2e/inn-ambush-approach.test.mjs` | test | 已验证 | [路线表第 40 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 真实进厅后三步的按键界限。 |
| `scripts/e2e/inn-ambush-route.mjs` | tool | 已验证 | [路线表第 41 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 复用进门路线，接触与终档独立。 |
| `scripts/e2e/inn-ambush-split.mjs` | tool | 已验证 | [路线表第 42 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 二十页战斗与十七页对白。 |
| `scripts/e2e/inn-rescue-route.mjs` | tool | 已验证 | [路线表第 43 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 触发点随支线区分。 |
| `scripts/e2e/inn-rescue.mjs` | tool | 已验证 | [路线表第 44 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 柴房、楼梯、换页失败。 |
| `scripts/e2e/inn-story-checkpoint.mjs` | tool | 已验证 | [路线表第 45 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 前档保存和重开同时成立。 |
| `scripts/e2e/route-yield.mjs` | tool | 已验证 | [路线表第 46 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 让路与持键移动归属。 |
| `scripts/e2e/route-yield.test.mjs` | test | 已验证 | [路线表第 47 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 原苏州录像专测的四条让路用例。 |
| `scripts/e2e/inn-ambush.mjs` | tool | 已验证 | [路线表第 48 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 进厅接敌与楼上读回。 |
| `scripts/e2e/inn-ambush-battle.mjs` | tool | 已验证 | [路线表第 49 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 物品和施法选择。 |
| `scripts/e2e/story-battle-playback.mjs` | tool | 已验证 | [路线表第 50 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 共用战斗交互等待。 |
| `scripts/e2e/story-battle-observation.mjs` | tool | 已验证 | [路线表第 51 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 由伏击战绘制文件迁入，五处装配。 |
| `scripts/e2e/inn-departure.mjs` | tool | 已验证 | [路线表第 52 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 夜间出门与清晨控制。 |
| `scripts/e2e/inn-rescue-battle.mjs` | tool | 已验证 | [路线表第 53 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 快速胜利和奖励。 |
| `scripts/e2e/suzhou-recording.mjs` | tool | 已验证 | [路线表第 54 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 原件配对、事件流归属与完整性。 |
| `scripts/e2e/suzhou-recording.test.mjs` | test | 已验证 | [路线表第 55 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 两端缺项和奖励首差。 |
| `scripts/e2e/suzhou-checkpoint.mjs` | tool | 已验证 | [路线表第 56 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 苏州前档路径边界。 |
| `scripts/e2e/suzhou-fixed-walk.mjs` | tool | 已验证 | [路线表第 57 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 固定步、投递与交互归属。 |
| `scripts/e2e/suzhou-rescue-walk.mjs` | tool | 已验证 | [路线表第 58 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 剑处和进城两条终点。 |
| `scripts/e2e/suzhou-encounter-split.mjs` | tool | 已验证 | [路线表第 59 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 相遇分屏与光标原件。 |
| `scripts/e2e/suzhou-rescue-split.mjs` | tool | 已验证 | [路线表第 60 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 营救画面及手动确认。 |
| `scripts/e2e/suzhou-jinyuan-split.mjs` | tool | 已验证 | [路线表第 61 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 赌坊与告别分屏。 |
| `scripts/e2e/suzhou-arena-split.mjs` | tool | 已验证 | [路线表第 62 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 擂台对白与重开。 |
| `scripts/e2e/inn-ambush-compare.test.mjs` | test | 已验证 | [路线表第 63 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 接近、换步和交还控制。 |
| `scripts/e2e/story-battle-playback.test.mjs` | test | 已验证 | [路线表第 64 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 等待就绪与溢出。 |
| `scripts/e2e/story-dialogue-paint.test.mjs` | test | 已验证 | [路线表第 65 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 光标和正文实际绘制。 |
| `scripts/e2e/inn-ambush-battle-evidence.test.mjs` | test | 已验证 | [路线表第 66 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 伤害、动作帧与特效归属。 |
| `scripts/e2e/story-comparison-registry.mjs` | tool | 已验证 | [路线表第 67 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 比较器分派和未知键。 |
| `scripts/e2e/inn-departure-route.mjs` | tool | 已验证 | [路线表第 68 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 夜间与翌晨按键。 |
| `scripts/e2e/inn-departure.config.mts` | tool | 已验证 | [路线表第 69 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 日夜采集插件。 |
| `scripts/e2e/inn-departure-fade.mjs` | tool | 已验证 | [路线表第 70 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 黑场样本与中间色阶。 |
| `scripts/e2e/inn-departure-presentation.mjs` | tool | 已验证 | [路线表第 71 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 大厅绘制、遮挡、人物和乐曲。 |
| `scripts/e2e/native-actor-passes.mjs` | tool | 已验证 | [路线表第 72 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 含裁剪候选的原生绘制跨度。 |
| `scripts/e2e/inn-departure-settlement.mjs` | tool | 已验证 | [路线表第 73 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 归还包袱的库存唯一性。 |
| `scripts/e2e/inn-departure-compare.test.mjs` | test | 已验证 | [路线表第 74 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 双人步态及末端交接。 |
| `scripts/e2e/inn-departure-split.mjs` | tool | 已验证 | [路线表第 75 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 离店背景与字幕。 |
| `scripts/e2e/inn-departure-compare.mjs` | tool | 已验证 | [路线表第 76 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 移动记录、时钟与终态。 |
| `scripts/e2e/suzhou-encounter.mjs` | tool | 已验证 | [路线表第 77 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 相遇后可控与重开。 |
| `scripts/e2e/suzhou-encounter-route.mjs` | tool | 已验证 | [路线表第 78 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 苏州入场前件和落点。 |
| `scripts/e2e/suzhou-rescue.mjs` | tool | 已验证 | [路线表第 79 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 营救与留剑分支。 |
| `scripts/e2e/suzhou-rescue-route.mjs` | tool | 已验证 | [路线表第 80 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 025前件和城门位置。 |
| `scripts/e2e/suzhou-revival.mjs` | tool | 已验证 | [路线表第 81 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 留剑处恢复与跨段依赖。 |
| `scripts/e2e/suzhou-jinyuan.mjs` | tool | 已验证 | [路线表第 82 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 晋元赌坊和送别。 |
| `scripts/e2e/suzhou-jinyuan-route.mjs` | tool | 已验证 | [路线表第 83 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 读前档与客房终点。 |
| `scripts/e2e/suzhou-arena.mjs` | tool | 已验证 | [路线表第 84 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 唤醒到擂台的交互。 |
| `scripts/e2e/suzhou-arena-route.mjs` | tool | 已验证 | [路线表第 85 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 停在招呼前，读回撞触发。 |
| `scripts/e2e/suzhou-story.mjs` | tool | 已验证 | [路线表第 86 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 分段驱动和当前页取证。 |
| `scripts/e2e/suzhou-rescue-compare.mjs` | tool | 已验证 | [营救战斗](../cards/QUALITY-E2E-SUZHOU-1.md#营救与相邻战斗音效) | 双端原件与五次反控按对应判据复验。 |
| `scripts/e2e/suzhou-battle-contract.mjs` | tool | 已验证 | [路线表第 88 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 战场六带与菜单次序。 |
| `scripts/e2e/suzhou-battle-contract.test.mjs` | test | 已验证 | [路线表第 89 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 错时、越带、漏画独立反例。 |
| `scripts/e2e/suzhou-world-draws.mjs` | tool | 已验证 | [路线表第 90 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 场景分窗、绘制层与原行时间。 |
| `scripts/e2e/suzhou-party-clock.mjs` | tool | 已验证 | [路线表第 91 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 控制拍和停步相位。 |
| `scripts/e2e/suzhou-rescue-dialogue.mjs` | tool | 已验证 | [路线表第 92 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 呼救旁白与法术字幕。 |
| `scripts/e2e/suzhou-rescue-battle.mjs` | tool | 已验证 | [营救战斗](../cards/QUALITY-E2E-SUZHOU-1.md#营救与相邻战斗音效) | 核施法、人物坐标与46次音效请求的播放归属。 |
| `scripts/e2e/suzhou-rescue-hits.mjs` | tool | 已验证 | [路线表第 94 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 逐击数值及随机流。 |
| `scripts/e2e/suzhou-rescue-draws.mjs` | tool | 已验证 | [路线表第 95 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 复活动作和进城步相。 |
| `scripts/e2e/suzhou-jinyuan-compare.mjs` | tool | 已验证 | [路线表第 96 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 送别后释放与离场。 |
| `scripts/e2e/suzhou-jinyuan-state.mjs` | tool | 已验证 | [路线表第 97 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 客房角色及脚本指针。 |
| `scripts/e2e/suzhou-jinyuan-walk.mjs` | tool | 已验证 | [路线表第 98 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 赌坊与客房交互顺序。 |
| `scripts/e2e/suzhou-jinyuan-battle.mjs` | tool | 已验证 | [路线表第 99 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 速胜与菜单残影。 |
| `scripts/e2e/suzhou-jinyuan-dialogue.mjs` | tool | 已验证 | [路线表第 100 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 过夜渐变与保留对白。 |
| `scripts/e2e/suzhou-jinyuan-draws.mjs` | tool | 已验证 | [路线表第 101 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 到访分段和重开步相。 |
| `scripts/e2e/suzhou-jinyuan-farewell.mjs` | tool | 已验证 | [路线表第 102 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 落座、告别与退场。 |
| `scripts/e2e/suzhou-jinyuan-street.mjs` | tool | 已验证 | [路线表第 103 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 儿童巡逻恢复与算命者路线。 |
| `scripts/e2e/suzhou-street-gestures.mjs` | tool | 已验证 | [路线表第 104 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 街道自动动作与概率。 |
| `scripts/e2e/suzhou-arena-compare.mjs` | tool | 已验证 | [路线表第 105 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 楼梯期限和上下栏。 |
| `scripts/e2e/suzhou-arena-state.mjs` | tool | 已验证 | [路线表第 106 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 首句触发与停步存档。 |
| `scripts/e2e/suzhou-arena-walk.mjs` | tool | 已验证 | [路线表第 107 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 接触、音乐及输入顺序。 |
| `scripts/e2e/suzhou-arena-dialogue.mjs` | tool | 已验证 | [路线表第 108 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 打字、清屏和黑场。 |
| `scripts/e2e/suzhou-arena-draws.mjs` | tool | 已验证 | [路线表第 109 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 床边起身、入队与读回。 |
| `scripts/e2e/suzhou-arena-duel.mjs` | tool | 已验证 | [路线表第 110 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 双方对打与恢复中段。 |
| `scripts/e2e/suzhou-arena-motion.mjs` | tool | 已验证 | [路线表第 111 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 市场脚步、转身和控制交接。 |
| `scripts/e2e/suzhou-arena-street.mjs` | tool | 已验证 | [路线表第 112 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 店小二续走与算命转向。 |
| `scripts/e2e/story-video-windows.test.mjs` | test | 已验证 | [路线表第 113 行](../cards/QUALITY-E2E-INN-ROUTES-1.md#服药与返航复验) | 独立采样、短尾和错末帧。 |
| `scripts/e2e/suzhou-encounter-compare.mjs` | tool | 已验证 | [苏州表第 7 行](../cards/QUALITY-E2E-SUZHOU-1.md#码头初战与随机记录) | 码头前件、行走与对白，两组配对分别保真。 |
| `scripts/e2e/suzhou-encounter-battle.mjs` | tool | 已验证 | [苏州表第 8 行](../cards/QUALITY-E2E-SUZHOU-1.md#码头初战与随机记录) | 21 队时序、行动与奖励，单端逐次核 72 次抽样。 |
| `scripts/e2e/suzhou-encounter-draws.mjs` | tool | 已验证 | [苏州表第 9 行](../cards/QUALITY-E2E-SUZHOU-1.md#码头初战与随机记录) | 介入、退场、读回，双端十处画面反例。 |
| `scripts/e2e/suzhou-city-arena.mjs` | tool | 已验证 | [苏州表第 10 行](../cards/QUALITY-E2E-SUZHOU-1.md#城内与市集) | 擂台游标覆写、退出锁与时序。 |
| `scripts/e2e/suzhou-city-cover.mjs` | tool | 已验证 | [苏州表第 11 行](../cards/QUALITY-E2E-SUZHOU-1.md#城内与市集) | 按报告核地形来源、前景归属及跟队避让。 |
| `scripts/e2e/suzhou-city-cycles.mjs` | tool | 已验证 | [苏州表第 12 行](../cards/QUALITY-E2E-SUZHOU-1.md#城内与市集) | 狗叫、饮酒与路点计时。 |
| `scripts/e2e/suzhou-city-draws.mjs` | tool | 已验证 | [苏州表第 13 行](../cards/QUALITY-E2E-SUZHOU-1.md#城内与市集) | 分开实绘提交、在场角色和触碰。 |
| `scripts/e2e/suzhou-city-exits.mjs` | tool | 已验证 | [苏州表第 14 行](../cards/QUALITY-E2E-SUZHOU-1.md#城内与市集) | 离场短步、刷新与隐藏。 |
| `scripts/e2e/suzhou-city-motion.mjs` | tool | 已验证 | [苏州表第 15 行](../cards/QUALITY-E2E-SUZHOU-1.md#城内与市集) | 脚本位移、手动足迹与恢复步。 |
| `scripts/e2e/suzhou-city-paths.mjs` | tool | 已验证 | [苏州表第 16 行](../cards/QUALITY-E2E-SUZHOU-1.md#城内与市集) | 七组路点及重入游标。 |
| `scripts/e2e/suzhou-city-patrol.mjs` | tool | 已验证 | [苏州表第 17 行](../cards/QUALITY-E2E-SUZHOU-1.md#城内与市集) | 按场景区分巡逻、接触与页面动画。 |
| `scripts/e2e/suzhou-city-porter.mjs` | tool | 已验证 | [苏州表第 18 行](../cards/QUALITY-E2E-SUZHOU-1.md#城内与市集) | 搬运路线、重试与楼梯同拍。 |
| `scripts/e2e/suzhou-market-draws.mjs` | tool | 已验证 | [苏州表第 19 行](../cards/QUALITY-E2E-SUZHOU-1.md#城内与市集) | 市集交谈、控制归还与全段重开。 |
| `scripts/e2e/suzhou-market-patrol.mjs` | tool | 已验证 | [苏州表第 20 行](../cards/QUALITY-E2E-SUZHOU-1.md#城内与市集) | 算命、跑腿、转身及采集时钟。 |
| `scripts/e2e/suzhou-city-ambient.mjs` | tool | 已验证 | [苏州表第 21 行](../cards/QUALITY-E2E-SUZHOU-1.md#城内与市集) | 四组页面动作的相位与实绘。 |
| `scripts/e2e/suzhou-city-visits.mjs` | tool | 已验证 | [苏州表第 22 行](../cards/QUALITY-E2E-SUZHOU-1.md#城内与市集) | 问候时窗、门前触碰与拾剑。 |
| `scripts/e2e/suzhou-street-poses.mjs` | tool | 已验证 | [苏州表第 23 行](../cards/QUALITY-E2E-SUZHOU-1.md#城内与市集) | 控制恢复范围、末帧与原生提交。 |
| `scripts/e2e/suzhou-street-poses.test.mjs` | test | 已验证 | [苏州表第 24 行](../cards/QUALITY-E2E-SUZHOU-1.md#城内与市集) | 重开跨访问、过长段与视口贴边。 |
| `scripts/e2e/suzhou-street-receipts.mjs` | tool | 已验证 | [苏州表第 25 行](../cards/QUALITY-E2E-SUZHOU-1.md#城内与市集) | 交谈时窗、运动登记及实际推进身份。 |
| `scripts/e2e/suzhou-street-receipts.test.mjs` | test | 已验证 | [苏州表第 26 行](../cards/QUALITY-E2E-SUZHOU-1.md#城内与市集) | 实测分数时长、停播和错轨。 |
| `scripts/e2e/side-stories/village-patrol.mjs` | tool | 已验证 | [苏州表第 28 行](../cards/QUALITY-E2E-SUZHOU-1.md#村路与布靴回访) | 初访整圈和帧序。 |
| `scripts/e2e/side-stories/shoes-revisit-cast.mjs` | tool | 已验证 | [苏州表第 29 行](../cards/QUALITY-E2E-SUZHOU-1.md#村路与布靴回访) | 回访巡逻与故事截止。 |
| `scripts/e2e/side-stories/village-service-proof.mjs` | tool | 已验证 | [苏州表第 30 行](../cards/QUALITY-E2E-SUZHOU-1.md#村路与布靴回访) | 交谈、开店与原生输入。 |
| `scripts/e2e/village-route.test.mjs` | test | 已验证 | [苏州表第 31 行](../cards/QUALITY-E2E-SUZHOU-1.md#村路与布靴回访) | 首次受阻、超时及去返全路。 |
| `scripts/e2e/side-stories/village-actor-draws.mjs` | tool | 已验证 | [苏州表第 32 行](../cards/QUALITY-E2E-SUZHOU-1.md#村路与布靴回访) | 原盘帧和绘制归属。 |
| `scripts/e2e/patrol-cover.mjs` | tool | 已验证 | [苏州表第 33 行](../cards/QUALITY-E2E-SUZHOU-1.md#村路与布靴回访) | 遮盖几何和唯一来源。 |
| `scripts/e2e/side-stories/scene-composition.mjs` | tool | 已验证 | [苏州表第 34 行](../cards/QUALITY-E2E-SUZHOU-1.md#村路与布靴回访) | 场景合成与访问边界。 |
| `scripts/e2e/side-stories/city-dialogue.mjs` | tool | 已验证 | [苏州表第 35 行](../cards/QUALITY-E2E-SUZHOU-1.md#苏州交谈与商店) | 触发分支绑定原盘跳转与标题分组 |
| `scripts/e2e/side-stories/city-prompt.mjs` | tool | 已验证 | [苏州表第 36 行](../cards/QUALITY-E2E-SUZHOU-1.md#苏州交谈与商店) | 确认框底图来源与选项阴影 |
| `scripts/e2e/side-stories/city-redraws.mjs` | tool | 已验证 | [苏州表第 37 行](../cards/QUALITY-E2E-SUZHOU-1.md#苏州交谈与商店) | 重绘起止与清屏实绘绑定 |
| `scripts/e2e/side-stories/city-routes.mjs` | tool | 已验证 | [苏州表第 38 行](../cards/QUALITY-E2E-SUZHOU-1.md#苏州交谈与商店) | 分路段核主动及抵达触发 |
| `scripts/e2e/side-stories/city-proof.mjs` | tool | 已验证 | [苏州表第 39 行](../cards/QUALITY-E2E-SUZHOU-1.md#苏州交谈与商店) | 问答输入与店铺交易分别验证 |
| `scripts/e2e/side-stories/suzhou-city.mjs` | tool | 已验证 | [苏州表第 40 行](../cards/QUALITY-E2E-SUZHOU-1.md#苏州交谈与商店) | 当铺连续拒绝和支付各有回执 |
| `scripts/e2e/side-stories/suzhou-market.mjs` | tool | 已验证 | [苏州表第 41 行](../cards/QUALITY-E2E-SUZHOU-1.md#苏州交谈与商店) | 食品摊位与直接提问各核按键 |
| `scripts/e2e/side-stories/suzhou-market-proof.mjs` | tool | 已验证 | [苏州表第 42 行](../cards/QUALITY-E2E-SUZHOU-1.md#苏州交谈与商店) | 分开食物库存、购物与果摊问答 |
| `scripts/e2e/side-stories/suzhou-sources.mjs` | tool | 已验证 | [苏州表第 43 行](../cards/QUALITY-E2E-SUZHOU-1.md#苏州交谈与商店) | 按路线要求商店与图块来源 |
| `scripts/e2e/side-stories/suzhou-branch-proof.mjs` | tool | 已验证 | [苏州表第 44 行](../cards/QUALITY-E2E-SUZHOU-1.md#苏州交谈与商店) | 城内和市集共用的现场及恢复检查 |
| `scripts/e2e/side-stories/suzhou-branch-inputs.mjs` | tool | 已验证 | [苏州表第 45 行](../cards/QUALITY-E2E-SUZHOU-1.md#苏州交谈与商店) | 派发、确认及购买逐键核时序 |
| `scripts/e2e/suzhou-branch-inputs.test.mjs` | test | 已验证 | [苏州表第 46 行](../cards/QUALITY-E2E-SUZHOU-1.md#苏州交谈与商店) | 分别反控令牌复用和提前画单 |
| `scripts/e2e/side-stories/split.mjs` | tool | 已验证 | [苏州表第 48 行](../cards/QUALITY-E2E-SUZHOU-1.md#分屏复验) | 录屏标记、报告字节与分屏画面 |
| `scripts/e2e/suzhou-arrival-split.mjs` | tool | 已验证 | [苏州表第 49 行](../cards/QUALITY-E2E-SUZHOU-1.md#分屏复验) | 复读两套报告并核裁切后的航行画面 |
| `scripts/e2e/dialogue-capture.mjs` | tool | 已验证 | [苏州表第 50 行](../cards/QUALITY-E2E-SUZHOU-1.md#分屏复验) | 首尾提交、绘制区间与单帧亮度 |
| `scripts/e2e/dialogue-capture.test.mjs` | test | 已验证 | [苏州表第 51 行](../cards/QUALITY-E2E-SUZHOU-1.md#分屏复验) | 重复采样、时间裁切和明度边界 |
| `scripts/e2e/side-stories/pharmacy.mjs` | tool | 已验证 | [苏州表第 52 行](../cards/QUALITY-E2E-SUZHOU-1.md#药铺受伤与复诊) | 声明路线与实际276步及终档重开对应 |
| `scripts/e2e/side-stories/pharmacy-observation.mjs` | tool | 已验证 | [苏州表第 53 行](../cards/QUALITY-E2E-SUZHOU-1.md#药铺受伤与复诊) | 交齐指令后空槽不能继续按键 |
| `scripts/e2e/side-stories/pharmacy-encounter.mjs` | tool | 已验证 | [苏州表第 54 行](../cards/QUALITY-E2E-SUZHOU-1.md#药铺受伤与复诊) | 双人防御和整队逃跑后带伤离场 |
| `scripts/e2e/side-stories/pharmacy-proof.mjs` | tool | 已验证 | [苏州表第 55 行](../cards/QUALITY-E2E-SUZHOU-1.md#药铺受伤与复诊) | 同次来访两次脚本分别治疗与开店 |
| `scripts/e2e/fixed-route-receipts.mjs` | tool | 已验证 | [苏州表第 56 行](../cards/QUALITY-E2E-SUZHOU-1.md#药铺受伤与复诊) | 逐文档绑定方向边沿与每步后果 |
| `scripts/e2e/suzhou-arrival-route.mjs` | tool | 已验证 | [苏州表第 61 行](../cards/QUALITY-E2E-SUZHOU-1.md#余杭乘船至苏州) | 五段180步与重开一步 |
| `scripts/e2e/suzhou-arrival-menu.mjs` | tool | 已验证 | [苏州表第 62 行](../cards/QUALITY-E2E-SUZHOU-1.md#余杭乘船至苏州) | 实际分层菜单和选中格 |
| `scripts/e2e/suzhou-arrival.mjs` | tool | 已验证 | [苏州表第 63 行](../cards/QUALITY-E2E-SUZHOU-1.md#余杭乘船至苏州) | 两端旅程与连续页生命周期 |
| `scripts/e2e/suzhou-arrival-compare.mjs` | tool | 已验证 | [苏州表第 64 行](../cards/QUALITY-E2E-SUZHOU-1.md#余杭乘船至苏州) | 依赖闭合和单步输入及录像首尾 |
| `scripts/e2e/suzhou-arrival-compare.test.mjs` | test | 已验证 | [苏州表第 65 行](../cards/QUALITY-E2E-SUZHOU-1.md#余杭乘船至苏州) | 座位时序与称谓逐例判别 |
| `scripts/e2e/suzhou-arrival/script-source.mjs` | tool | 已验证 | [苏州表第 66 行](../cards/QUALITY-E2E-SUZHOU-1.md#余杭乘船至苏州) | 六段原盘指令映射14页 |
| `scripts/e2e/suzhou-arrival/world-paint.mjs` | tool | 已验证 | [苏州表第 67 行](../cards/QUALITY-E2E-SUZHOU-1.md#余杭乘船至苏州) | 原生绘制及称谓实际查表 |
| `scripts/e2e/suzhou-arrival/travel-kit.mjs` | tool | 已验证 | [苏州表第 68 行](../cards/QUALITY-E2E-SUZHOU-1.md#余杭乘船至苏州) | 物品导航和存档终态逐项核 |
| `scripts/e2e/suzhou-arrival/dialogue.mjs` | tool | 已验证 | [苏州表第 69 行](../cards/QUALITY-E2E-SUZHOU-1.md#余杭乘船至苏州) | 清键与实际确认页归属 |
| `scripts/e2e/suzhou-arrival/scene-visits.mjs` | tool | 已验证 | [苏州表第 70 行](../cards/QUALITY-E2E-SUZHOU-1.md#余杭乘船至苏州) | 来访及实绘镜头音乐 |
| `scripts/e2e/suzhou-arrival/field-gait.mjs` | tool | 已验证 | [苏州表第 71 行](../cards/QUALITY-E2E-SUZHOU-1.md#余杭乘船至苏州) | 合法步态差异与位置分开判 |
| `scripts/e2e/suzhou-arrival/village-crossing.mjs` | tool | 已验证 | [苏州表第 72 行](../cards/QUALITY-E2E-SUZHOU-1.md#余杭乘船至苏州) | 双时钟首亮和过场交接 |
| `scripts/e2e/suzhou-arrival/boat-owner.mjs` | tool | 已验证 | [苏州表第 73 行](../cards/QUALITY-E2E-SUZHOU-1.md#余杭乘船至苏州) | 船家着地转身与问候 |
| `scripts/e2e/suzhou-arrival/harbor-cycle.mjs` | tool | 已验证 | [苏州表第 74 行](../cards/QUALITY-E2E-SUZHOU-1.md#余杭乘船至苏州) | 背景船门控逐个消费 |
| `scripts/e2e/suzhou-arrival/voyage.mjs` | tool | 已验证 | [苏州表第 75 行](../cards/QUALITY-E2E-SUZHOU-1.md#余杭乘船至苏州) | 航行及实际移动提交 |
| `scripts/e2e/suzhou-arrival/boarding-fades.mjs` | tool | 已验证 | [苏州表第 76 行](../cards/QUALITY-E2E-SUZHOU-1.md#余杭乘船至苏州) | 暗转首亮及准备时钟 |
| `scripts/e2e/suzhou-arrival/pier-control.mjs` | tool | 已验证 | [苏州表第 77 行](../cards/QUALITY-E2E-SUZHOU-1.md#余杭乘船至苏州) | 抵港状态与守卫和重开 |
| `scripts/e2e/suzhou-village-crossing.test.mjs` | test | 已验证 | [苏州表第 78 行](../cards/QUALITY-E2E-SUZHOU-1.md#余杭乘船至苏州) | 村口交接微光与时钟反例 |
| `scripts/e2e/suzhou-boat-owner.test.mjs` | test | 已验证 | [苏州表第 79 行](../cards/QUALITY-E2E-SUZHOU-1.md#余杭乘船至苏州) | 船家姿势与转身反控 |
| `scripts/e2e/page-loop-receipt.mjs` | tool | 已验证 | [苏州表第 80 行](../cards/QUALITY-E2E-SUZHOU-1.md#余杭乘船至苏州) | 共享页面循环一次推进证据 |
| `scripts/e2e/suzhou-yield.mjs` | tool | 已验证 | [苏州表第 83 行](../cards/QUALITY-E2E-SUZHOU-1.md#路人让路) | 双端核e411接触与绕行，未在原生持键内移动和迟到收键均拒绝。 |
| `scripts/e2e/side-stories/play.mjs` | tool | 已验证 | [苏州表第 85 行](../cards/QUALITY-E2E-SUZHOU-1.md#支线行走与录制来源) | 按两次会话收件并留派发墙钟。 |
| `scripts/e2e/side-stories/routes.mjs` | tool | 已验证 | [苏州表第 86 行](../cards/QUALITY-E2E-SUZHOU-1.md#支线行走与录制来源) | 围栏先等丁香兰让出整格，原路线不变。 |
| `scripts/e2e/side-stories/village-walks.mjs` | tool | 已验证 | [苏州表第 87 行](../cards/QUALITY-E2E-SUZHOU-1.md#支线行走与录制来源) | 11条早期路线核声明与实际调度的步序。 |
| `scripts/e2e/side-stories/terminal.mjs` | tool | 已验证 | [苏州表第 89 行](../cards/QUALITY-E2E-SUZHOU-1.md#支线行走与录制来源) | 重开、存档与物理输入分侧绑定。 |
| `scripts/e2e/fixed-route-receipts.test.mjs` | test | 已验证 | [苏州表第 91 行](../cards/QUALITY-E2E-SUZHOU-1.md#支线行走与录制来源) | 两例分别拦住提前位移和迟到松键。 |
| `scripts/e2e/side-stories/sources.mjs` | tool | 已验证 | [苏州表第 93 行](../cards/QUALITY-E2E-SUZHOU-1.md#支线行走与录制来源) | 按登记路线构建场景、地图和精灵来源。 |
| `scripts/e2e/side-stories/compare.mjs` | tool | 已验证 | [苏州表第 95 行](../cards/QUALITY-E2E-SUZHOU-1.md#支线行走与录制来源) | 依赖缺项拒绝，完整异版逐路径留审。 |
| `scripts/e2e/side-stories/night-proof.mjs` | tool | 已验证 | [苏州表第 96 行](../cards/QUALITY-E2E-SUZHOU-1.md#支线行走与录制来源) | 夜市与夜诊按姿势、节拍和交接分核。 |
| `scripts/e2e/secret-passage-persistence.mjs` | tool | 已验证 | [苏州表第 97 行](../cards/QUALITY-E2E-SUZHOU-1.md#夜出客栈与楼梯) | 六组双端密道录像核开盖、复位、终存与读回。48个错例均拒。 |
| `scripts/e2e/night-exit-presentation.mjs` | tool | 已验证 | [苏州表第 98 行](../cards/QUALITY-E2E-SUZHOU-1.md#夜出客栈与楼梯) | 两条实走复比世界、交接和对白，楼梯改帧可逐帧定位。 |
| `scripts/e2e/night-exit-stairs.mjs` | tool | 已验证 | [苏州表第 99 行](../cards/QUALITY-E2E-SUZHOU-1.md#夜出客栈与楼梯) | 连续核三处梯段的脚相和位置，抵达末步后允许站立。 |
| `scripts/e2e/night-exit-stairs.test.mjs` | test | 已验证 | [苏州表第 100 行](../cards/QUALITY-E2E-SUZHOU-1.md#夜出客栈与楼梯) | 低梯复绘回闪和换脚两例分别通过单点反控。 |
| `scripts/e2e/night-exit-sources.mjs` | tool | 已验证 | [苏州表第 101 行](../cards/QUALITY-E2E-SUZHOU-1.md#夜出客栈与楼梯) | 两端来源顺序对旧录制不变，删场景、夜色或地形均拒。 |
| `scripts/e2e/suzhou-arrival/recording-inputs.mjs` | tool | 已验证 | [苏州表第 104 行](../cards/QUALITY-E2E-SUZHOU-1.md#两次乘船的画面与来源) | 四份旧清单逐项一致，双端六份缺项报告均拒绝。 |
| `scripts/e2e/boat-recording-contract.mjs` | tool | 已验证 | [苏州表第 105 行](../cards/QUALITY-E2E-SUZHOU-1.md#两次乘船的画面与来源) | 72步核终点和最后可见位置。终点提交间隙复亮、错位首帧均拒。 |
| `scripts/e2e/boat-collector-test-fixture.mjs` | fixture | 已验证 | [苏州表第 106 行](../cards/QUALITY-E2E-SUZHOU-1.md#两次乘船的画面与来源) | 采集与绘制共用逻辑时钟，常规与中途离位两组轨迹复验。 |
| `scripts/e2e/continuous-story-replay-engine.mjs` | tool | 已验证 | [苏州表第 108 行](../cards/QUALITY-E2E-SUZHOU-1.md#连续回放的进程交接) | 父端提前断开曾使001交付崩溃并遗留服务。修后保留原错且清理成功，双端001实走及独立复比通过。 |
| `scripts/e2e/inn-door-patrol.mjs` | tool | 已验证 | [苏州表第 114 行](../cards/QUALITY-E2E-SUZHOU-1.md#迎客计时与门前巡逻) | 指令和带类型的动作地址逐个对应，移动提交与结算同属一次活动。 |
| `scripts/e2e/inn-door-patrol.test.mjs` | test | 已验证 | [苏州表第 115 行](../cards/QUALITY-E2E-SUZHOU-1.md#迎客计时与门前巡逻) | 定帧与步进各自核真实动作，重放错误槽位和路径各红一例。 |
| `scripts/e2e/inn-rescue-sources.mjs` | tool | 已验证 | [苏州表第 117 行](../cards/QUALITY-E2E-SUZHOU-1.md#卧房救人与战斗证据) | 依路线复建输入并核对两端两条路径的清单。 |
| `scripts/e2e/story-battle-entry.mjs` | tool | 已验证 | [苏州表第 118 行](../cards/QUALITY-E2E-SUZHOU-1.md#卧房救人与战斗证据) | 按六道顺序和时钟逐步核首尾图与菜单。 |
| `scripts/e2e/story-battle-entry.test.mjs` | test | 已验证 | [苏州表第 119 行](../cards/QUALITY-E2E-SUZHOU-1.md#卧房救人与战斗证据) | 以手列中间帧区分坏过渡和正确末帧。 |
| `scripts/e2e/inn-battle-recording.mjs` | tool | 已验证 | [苏州表第 120 行](../cards/QUALITY-E2E-SUZHOU-1.md#卧房救人与战斗证据) | 核脚本单次启动、事件次序、种子与实绘终帧。 |
| `scripts/e2e/inn-rescue-victory.mjs` | tool | 已验证 | [苏州表第 121 行](../cards/QUALITY-E2E-SUZHOU-1.md#卧房救人与战斗证据) | 绑定营救速胜、六次成长抽样、奖励与归还控制。 |
| `scripts/e2e/inn-rescue-frames.mjs` | tool | 已验证 | [苏州表第 122 行](../cards/QUALITY-E2E-SUZHOU-1.md#卧房救人与战斗证据) | 逐帧区分缺行、持帧复用和显式空层。 |
| `scripts/e2e/inn-rescue-frames.test.mjs` | test | 已验证 | [苏州表第 123 行](../cards/QUALITY-E2E-SUZHOU-1.md#卧房救人与战斗证据) | 持帧下标与越界对白各有独立反控。 |
| `scripts/e2e/inn-rescue-patrol.mjs` | tool | 已验证 | [苏州表第 124 行](../cards/QUALITY-E2E-SUZHOU-1.md#卧房救人与战斗证据) | 核保存与连续访问的巡逻来源、轨迹和可见范围。 |
| `scripts/e2e/inn-rescue-compare.mjs` | tool | 已验证 | [苏州表第 125 行](../cards/QUALITY-E2E-SUZHOU-1.md#卧房救人与战斗证据) | 核营救和受阻路线的来源、战斗、复归及画面。 |
| `scripts/e2e/inn-ambush-replay-guard.mjs` | tool | 已验证 | [苏州表第 126 行](../cards/QUALITY-E2E-SUZHOU-1.md#同队普通遭遇) | 核对普通遭遇中苗人头领的行动和对应绘制，拦截客栈对白泄入。 |
| `scripts/e2e/inn-ambush-compare.mjs` | tool | 已验证 | [苏州表第 127 行](../cards/QUALITY-E2E-SUZHOU-1.md#伏击战与三段移动) | 从021存档、原盘脚本和实绘逐步核接触、伏击及复档，双端同错不能互证。 |
| `scripts/e2e/inn-ambush-sources.mjs` | tool | 已验证 | [苏州表第 128 行](../cards/QUALITY-E2E-SUZHOU-1.md#伏击战与三段移动) | 依遭遇和实绘来源重建清单，核原盘字模、调色板与精灵。 |
| `scripts/e2e/inn-ambush-route-evidence.mjs` | tool | 已验证 | [苏州表第 129 行](../cards/QUALITY-E2E-SUZHOU-1.md#伏击战与三段移动) | 按页绑定原生按键、进门、接敌、卧房渐变和恢复后的第一步。 |
| `scripts/e2e/inn-ambush-battle-evidence.mjs` | tool | 已验证 | [苏州表第 130 行](../cards/QUALITY-E2E-SUZHOU-1.md#伏击战与三段移动) | 核揭幕、护卫受击、反击、投掷、随机序列和战后成长抽样。 |
| `scripts/e2e/inn-ambush-aftermath.mjs` | tool | 已验证 | [苏州表第 131 行](../cards/QUALITY-E2E-SUZHOU-1.md#伏击战与三段移动) | 按原生等待、掌风和脚步核对演员演出。 |
| `scripts/e2e/story-world-frames.mjs` | tool | 已验证 | [苏州表第 132 行](../cards/QUALITY-E2E-SUZHOU-1.md#伏击战与三段移动) | 区分缺原图与宽高、像素或遮罩错误，按数值下标还原每次提交。 |
| `scripts/e2e/story-world-frames.test.mjs` | test | 已验证 | [苏州表第 133 行](../cards/QUALITY-E2E-SUZHOU-1.md#伏击战与三段移动) | 验证同面积错行宽与原图读取失败，两个反控各只影响目标例。 |
| `scripts/e2e/story-battle-menu.mjs` | tool | 已验证 | [苏州表第 134 行](../cards/QUALITY-E2E-SUZHOU-1.md#伏击战与三段移动) | 按本段队伍投影指令，菜单首绘以合成帧为准。 |
| `scripts/e2e/story-dialogue-paint.mjs` | tool | 已验证 | [苏州表第 135 行](../cards/QUALITY-E2E-SUZHOU-1.md#伏击战与三段移动) | 从原盘命令和实际绘制确认保留栏、确认键和切页。 |
| `scripts/project-metadata-response.ts` | tool | 已验证 | [苏州表第 139 行](../cards/QUALITY-E2E-SUZHOU-1.md#浏览器启动诊断) | 可选保存标记仅在确实缺失时返回带标记的空响应。 增量见[执行表第 156 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑器可选配置)。 |
| `scripts/e2e/bedroom-hidden-item.mjs` | tool | 已验证 | [苏州表第 145 行](../cards/QUALITY-E2E-SUZHOU-1.md#卧房隐藏物品与资源缓存) | 001双端来源、限领一份、按键与自动旁白、保存重开。 |
| `scripts/e2e/sw-cache.test.mjs` | test | 已验证 | [苏州表第 146 行](../cards/QUALITY-E2E-SUZHOU-1.md#卧房隐藏物品与资源缓存) | 命中不重下，等待写入，隔离版本和暂停轮次。 |
| `scripts/e2e/opening-causal-instrumentation.mjs` | tool | 已验证 | [苏州表第 147 行](../cards/QUALITY-E2E-SUZHOU-1.md#采集器与画面证据) | 变换按调用职责选取观察点，保护条件范围，22份实际结果逐字节核对。 |
| `scripts/e2e/render-evidence-observer.test.mjs` | test | 已验证 | [苏州表第 149 行](../cards/QUALITY-E2E-SUZHOU-1.md#采集器与画面证据) | 五端矩阵保留，绘制边界时钟、重访和缺帧反例。 |
| `scripts/e2e/errand-projection.test.mjs` | test | 已验证 | [苏州表第 150 行](../cards/QUALITY-E2E-SUZHOU-1.md#采集器与画面证据) | 投影快照、前驱、稀疏动作与朝向提交。 |
| `scripts/e2e/palace-overnight-compare.mjs` | tool | 已验证 | [苏州表第 153 行](../cards/QUALITY-E2E-SUZHOU-1.md#授剑与返店) | 011婚礼首步与晨档实走。 |
| `scripts/e2e/return-to-inn-compare.mjs` | tool | 已验证 | [苏州表第 154 行](../cards/QUALITY-E2E-SUZHOU-1.md#授剑与返店) | 012码头对白及两场结算重放。 |
| `scripts/e2e/jiu-jianxian-presentation.mjs` | tool | 已验证 | [苏州表第 155 行](../cards/QUALITY-E2E-SUZHOU-1.md#授剑与返店) | 016实画、影像提交及淡入。 |
| `scripts/e2e/temple-return-presentation.mjs` | tool | 已验证 | [苏州表第 156 行](../cards/QUALITY-E2E-SUZHOU-1.md#授剑与返店) | 017日色与两次客栈转身等待。 |
| `scripts/e2e/island-return-compare.mjs` | tool | 已验证 | [苏州表第 157 行](../cards/QUALITY-E2E-SUZHOU-1.md#授剑与返店) | 019航程、前件与独立恢复。 |
| `scripts/e2e/island-return-frames.mjs` | tool | 已验证 | [苏州表第 158 行](../cards/QUALITY-E2E-SUZHOU-1.md#授剑与返店) | 019剧情取样与原生画次。 |
| `scripts/e2e/island-return-ambient.mjs` | tool | 已验证 | [苏州表第 159 行](../cards/QUALITY-E2E-SUZHOU-1.md#授剑与返店) | 019自动活动恢复与补偿。 |
| `scripts/e2e/island-return-escape.mjs` | tool | 已验证 | [苏州表第 160 行](../cards/QUALITY-E2E-SUZHOU-1.md#授剑与返店) | 019逃走战和对白实绘。 |
| `scripts/e2e/palace-farewell-compare.mjs` | tool | 已验证 | [苏州表第 161 行](../cards/QUALITY-E2E-SUZHOU-1.md#授剑与返店) | 020入宫交接、告别与恢复。 |
| `scripts/e2e/palace-farewell-frames.mjs` | tool | 已验证 | [苏州表第 162 行](../cards/QUALITY-E2E-SUZHOU-1.md#授剑与返店) | 020遮挡顺序和资源绑定。 |
| `scripts/e2e/palace-farewell-aftermath.mjs` | tool | 已验证 | [苏州表第 163 行](../cards/QUALITY-E2E-SUZHOU-1.md#授剑与返店) | 020事后脚步、改向与队形。 |
| `packages/reforge/src/__tests__/pal-corrections-harness.ts` | test | 已验证 | [苏州表第 165 行](../cards/QUALITY-E2E-SUZHOU-1.md#剧情专测) | 交虫扣物与触发口径 |
| `packages/reforge/src/pal-scene-fixture.ts` | fixture | 已验证 | [苏州表第 166 行](../cards/QUALITY-E2E-SUZHOU-1.md#剧情专测) | 校验场景与独立槽恢复 |
| `packages/reforge/src/pal-presentation-host.ts` | product | 已验证 | [苏州表第 167 行](../cards/QUALITY-E2E-SUZHOU-1.md#剧情专测) | 演出时钟与可中止宿主 |
| `packages/reforge/src/pal-court-corrections.test.ts` | test | 已验证 | [苏州表第 168 行](../cards/QUALITY-E2E-SUZHOU-1.md#剧情专测) | 审讯分支与三守卫续接 |
| `packages/reforge/src/pal-palace-corrections.test.ts` | test | 已验证 | [苏州表第 169 行](../cards/QUALITY-E2E-SUZHOU-1.md#剧情专测) | 双时代落点与墙格 |
| `packages/reforge/src/main.pal-palace-exit.test.ts` | test | 已验证 | [苏州表第 170 行](../cards/QUALITY-E2E-SUZHOU-1.md#剧情专测) | 宫殿实际触碰往返 |
| `packages/reforge/src/pal-trial-portals-corrections.test.ts` | test | 已验证 | [苏州表第 171 行](../cards/QUALITY-E2E-SUZHOU-1.md#剧情专测) | 试炼窟三条到达路径 |
| `packages/reforge/src/pal-story-corrections.test.ts` | test | 已验证 | [苏州表第 172 行](../cards/QUALITY-E2E-SUZHOU-1.md#剧情专测) | 交虫持有量与读档后可见性 |
| `packages/reforge/src/pal-script-names.test.ts` | test | 已验证 | [苏州表第 173 行](../cards/QUALITY-E2E-SUZHOU-1.md#剧情专测) | 剧情步骤名称与顺序 |
| `packages/reforge/src/pal-scene-page-save.test.ts` | test | 已验证 | [苏州表第 174 行](../cards/QUALITY-E2E-SUZHOU-1.md#剧情专测) | 门页与鹿页实投影 |
| `packages/reforge/src/__tests__/runtime-shell/quick-restore.ts` | test | 已验证 | [苏州表第 175 行](../cards/QUALITY-E2E-SUZHOU-1.md#剧情专测) | 快存后移步再读档 增量见[执行表第 33 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#自动动作与现场恢复)。 |
| `packages/reforge/src/pal-stone-door-shell.test.ts` | test | 已验证 | [苏州表第 176 行](../cards/QUALITY-E2E-SUZHOU-1.md#剧情专测) | 石门实绘帧次序 |
| `packages/reforge/src/pal-swimming-save.test.ts` | test | 已验证 | [苏州表第 177 行](../cards/QUALITY-E2E-SUZHOU-1.md#剧情专测) | 游泳形象的临时与持久边界 |
| `packages/reforge/src/pal-deer-trap.test.ts` | test | 已验证 | [苏州表第 178 行](../cards/QUALITY-E2E-SUZHOU-1.md#剧情专测) | 陷阱判近与隐藏时点 |
| `packages/reforge/src/__tests__/pal-deer-trap-ticks.json` | generated | 已验证 | [苏州表第 179 行](../cards/QUALITY-E2E-SUZHOU-1.md#剧情专测) | 第一阶段捕鹿时间证据 |
| `packages/reforge/src/pal-frame-animation-return.test.ts` | test | 已验证 | [苏州表第 180 行](../cards/QUALITY-E2E-SUZHOU-1.md#剧情专测) | 往事六段动画和返回次序 |
| `packages/reforge/src/pal-world-reveal.test.ts` | test | 已验证 | [苏州表第 181 行](../cards/QUALITY-E2E-SUZHOU-1.md#剧情专测) | 遮幕恢复定位和取消 |
| `packages/reforge/src/__tests__/pal-world-reveal.json` | generated | 已验证 | [苏州表第 182 行](../cards/QUALITY-E2E-SUZHOU-1.md#剧情专测) | 原盘淡出时长与作者臂地址 |
| `packages/reforge/src/pal-encounter-outcomes.test.ts` | test | 已验证 | [苏州表第 183 行](../cards/QUALITY-E2E-SUZHOU-1.md#剧情专测) | 遭遇战三结局与持久状态 |
| `packages/reforge/src/__tests__/pal-monster-bindings.json` | generated | 已验证 | [苏州表第 184 行](../cards/QUALITY-E2E-SUZHOU-1.md#剧情专测) | 遭遇实体预期集合 |
| `packages/reforge/src/pal-portal-shell.test.ts` | test | 已验证 | [苏州表第 185 行](../cards/QUALITY-E2E-SUZHOU-1.md#剧情专测) | 切场的独立目标与单次提交 |
| `packages/reforge/src/__tests__/script-command-host.ts` | test | 已验证 | [苏州表第 186 行](../cards/QUALITY-E2E-SUZHOU-1.md#脚本与主壳) | 实际命令、跨场与会话所有权 |
| `packages/reforge/src/__tests__/script-runner-probe.ts` | test | 已验证 | [苏州表第 187 行](../cards/QUALITY-E2E-SUZHOU-1.md#脚本与主壳) | 基础解释器编译及游标观察 |
| `packages/reforge/src/repeat-resume.test.ts` | test | 已验证 | [苏州表第 188 行](../cards/QUALITY-E2E-SUZHOU-1.md#脚本与主壳) | 循环存档断点和真实方向 |
| `packages/reforge/src/script-entity-movement-commit.test.ts` | test | 已验证 | [苏州表第 189 行](../cards/QUALITY-E2E-SUZHOU-1.md#脚本与主壳) | 触点前后提交时序 |
| `packages/reforge/src/script-runner-debugger.test.ts` | test | 已验证 | [苏州表第 190 行](../cards/QUALITY-E2E-SUZHOU-1.md#脚本与主壳) | 调试步进与提交时机 |
| `packages/reforge/src/script-shared-call-boundaries.test.ts` | test | 已验证 | [苏州表第 191 行](../cards/QUALITY-E2E-SUZHOU-1.md#脚本与主壳) | 共享脚本解析与真实深度 |
| `packages/reforge/src/script-timeline-execution.test.ts` | test | 已验证 | [苏州表第 192 行](../cards/QUALITY-E2E-SUZHOU-1.md#脚本与主壳) | 并发轨与渐变时钟 |
| `packages/reforge/src/main.dialog-flows.test.ts` | test | 已验证 | [苏州表第 193 行](../cards/QUALITY-E2E-SUZHOU-1.md#脚本与主壳) | 对白槽位、菜单门与翻页 |
| `packages/reforge/src/main.item-acquisition.test.ts` | test | 已验证 | [苏州表第 194 行](../cards/QUALITY-E2E-SUZHOU-1.md#脚本与主壳) | 宝箱奖励顺序与读档重搜 |
| `packages/reforge/src/__tests__/runtime-shell/presented-dialogue.ts` | test | 已验证 | [苏州表第 195 行](../cards/QUALITY-E2E-SUZHOU-1.md#脚本与主壳) | 只读已提交对白页 |
| `packages/reforge/src/main.long-frame-presentation.test.ts` | test | 已验证 | [苏州表第 196 行](../cards/QUALITY-E2E-SUZHOU-1.md#脚本与主壳) | 长帧后首个演出与打字时钟 |
| `packages/reforge/src/__tests__/inn-script.ts` | test | 已验证 | [苏州表第 197 行](../cards/QUALITY-E2E-SUZHOU-1.md#脚本与主壳) | 客栈线性叶指令观察 |
| `packages/reforge/src/pal-inn-kitchen.test.ts` | test | 已验证 | [苏州表第 198 行](../cards/QUALITY-E2E-SUZHOU-1.md#脚本与主壳) | 问候、取菜与厨房移交 |
| `packages/reforge/src/pal-inn-stairs-target.test.ts` | test | 已验证 | [苏州表第 199 行](../cards/QUALITY-E2E-SUZHOU-1.md#脚本与主壳) | 楼梯路径与终点对话交接 |
| `packages/reforge/src/pal-meal-author.test.ts` | test | 已验证 | [苏州表第 200 行](../cards/QUALITY-E2E-SUZHOU-1.md#脚本与主壳) | 酒与餐食的作者合同 |
| `packages/reforge/src/pal-opening-choreography.test.ts` | test | 已验证 | [苏州表第 201 行](../cards/QUALITY-E2E-SUZHOU-1.md#脚本与主壳) | 开场姿势顺序及停顿 |
| `packages/reforge/src/pal-street-dog-shell.test.ts` | test | 已验证 | [苏州表第 202 行](../cards/QUALITY-E2E-SUZHOU-1.md#脚本与主壳) | 狗叫、姿态与中途存读 |
| `packages/reforge/src/script-world-mutations.test.ts` | test | 已验证 | [苏州表第 203 行](../cards/QUALITY-E2E-SUZHOU-1.md#脚本与主壳) | 世界写入快照及绘制屏障 |
| `packages/reforge/src/entity-lifecycle-command.ts` | product | 已验证 | [苏州表第 204 行](../cards/QUALITY-E2E-SUZHOU-1.md#接口裁定与落实) | 单一表提交入口与独立恢复通知。 |
| `packages/reforge/src/entity-action-player.ts` | product | 已验证 | [执行表第 2 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#实体动作) | 页动作、等待归属和恢复字段投影 |
| `packages/reforge/src/entity-action-player.boundaries.test.ts` | test | 已验证 | [执行表第 3 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#实体动作) | 复合引用、真实帧数与覆盖期同步 |
| `packages/reforge/src/entity-action-player.restore.test.ts` | test | 已验证 | [执行表第 4 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#实体动作) | 保存与重入的所有权、相位和非法状态 |
| `packages/reforge/src/entity-action-player.test.ts` | test | 已验证 | [执行表第 5 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#实体动作) | 正常动作时序、时长余量及绑定副本 |
| `packages/reforge/src/entity-motion.test.ts` | test | 已验证 | [执行表第 8 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#移动规划与交接) | 串组、重叠原因、侧避和分相 |
| `packages/reforge/src/entity-motion.ts` | product | 已验证 | [执行表第 9 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#移动规划与交接) | 按组轮换、接触归因及单次求解地形复用 |
| `packages/reforge/src/motion-runtime-wiring.ts` | product | 已验证 | [执行表第 10 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#移动规划与交接) | 终点提交、触碰屏障与场景取消 |
| `packages/reforge/src/motion-geometry.ts` | product | 已验证 | [执行表第 11 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#移动规划与交接) | 地形采样和相对运动 |
| `packages/reforge/src/motion-geometry.test.ts` | test | 已验证 | [执行表第 12 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#移动规划与交接) | 连续几何十例 |
| `packages/reforge/src/entity-motion.validation.test.ts` | test | 已验证 | [执行表第 13 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#移动规划与交接) | 快照、意图和时钟输入域 |
| `packages/reforge/src/__tests__/motion-plan-fixture.ts` | test | 已验证 | [执行表第 14 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#移动规划与交接) | 共享移动快照夹具 |
| `packages/reforge/src/deferred-trigger.ts` | product | 已验证 | [执行表第 15 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#场景触碰与脚本入场) | 单件触碰投递、重入屏障及同格替换。 |
| `packages/reforge/src/scene-entry-session.ts` | product | 已验证 | [执行表第 16 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#场景触碰与脚本入场) | 准备帧、揭幕参数、并发与过期结束。 |
| `packages/reforge/src/script-scene-entry-execution.test.ts` | test | 已验证 | [执行表第 17 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#场景触碰与脚本入场) | 入场顺序、并发收尾与失败传播。 |
| `packages/reforge/scripts/audit-entity-motion.mts` | product | 已验证 | [执行表第 18 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#移动审计命令) | 现版移动全集、未选地址与几何试走。 |
| `packages/reforge/src/script-runner-core.ts` | product | 已验证 | [执行表第 19 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#脚本执行与宿主边界) | 脚本帧推进、续跑与相对移动提交许可。 |
| `packages/reforge/src/script-continuation-execution.test.ts` | test | 已验证 | [执行表第 20 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#脚本执行与宿主边界) | 续跑交互、失效发布和执行栈 256 边界。 |
| `packages/reforge/src/world-runtime-ownership.test.ts` | test | 已验证 | [执行表第 21 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#脚本执行与宿主边界) | 主壳职责、接线和拆场的结构约束。 |
| `packages/reforge/src/script-project-core.ts` | product | 已验证 | [执行表第 22 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#脚本入口与保存边界) | 普通叶子提交、换图许可与实际运行时存档屏障。 |
| `packages/reforge/src/script-host.ts` | product | 已验证 | [执行表第 29 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#脚本入口与保存边界) | 游戏与预览共享的宿主声明。 增量见[执行表第 265 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#预览播放与宿主)。 |
| `packages/reforge/src/script-effect-settlement.test.ts` | test | 已验证 | [执行表第 30 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#脚本入口与保存边界) | 效果异步收口及调用者隔离。 |
| `packages/reforge/src/runtime-auto-checkpoint.test.ts` | test | 已验证 | [执行表第 31 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#自动脚本预检) | 自动运行中间快照与不重放。 |
| `packages/reforge/src/runtime-script-project.ts` | product | 已验证 | [执行表第 33 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#自动脚本预检) | 实际项目脚本调度、激活与保存边界。 |
| `packages/reforge/src/runtime-automatic-preflight.test.ts` | test | 已验证 | [执行表第 34 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#自动脚本预检) | 自动脚本候选拒绝与认领绑定。 |
| `packages/reforge/src/runtime-script-activation.test.ts` | test | 已验证 | [执行表第 35 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#自动脚本预检) | 持久激活、跳过与中断。 |
| `packages/reforge/src/runtime-scene-bindings.ts` | product | 已验证 | [执行表第 36 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#自动脚本预检) | 运行时场景绑定视图。 |
| `packages/reforge/src/runtime-script-preflight.ts` | product | 已验证 | [执行表第 37 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#自动脚本预检) | 自动脚本读档语义校验。 |
| `packages/reforge/src/main.chase-save.test.ts` | test | 已验证 | [执行表第 38 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#自动脚本预检) | 世界拍追逐存读档往返。 增量见[执行表第 72 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#调试预设与世界归属)。 |
| `packages/reforge/src/world-motion-timing.ts` | product | 已验证 | [执行表第 39 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#自动脚本预检) | 追逐等待时长与探索世界拍。 |
| `packages/reforge/src/save/current-structure.ts` | product | 已验证 | [执行表第 40 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#存档结构与读档事务) | 分数格与动作帧区分，等待上界有反控 |
| `packages/reforge/src/__tests__/restore-fixture.ts` | test | 已验证 | [执行表第 42 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#存档结构与读档事务) | 真实主壳闭包与独立端口，未核警告即失败 增量见[执行表第 71 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#调试预设与世界归属)。 [夹具调整与反控](../cards/QUALITY-PAL-REIMPORT-1.md#本批验收)核对读档依赖。 |
| `packages/reforge/src/save/restore-payload.test.ts` | test | 已验证 | [执行表第 43 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#存档结构与读档事务) | 坏档定位和可见提示分验，提交后真实购买 |
| `packages/reforge/src/save/restore-requests.test.ts` | test | 已验证 | [执行表第 44 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#存档结构与读档事务) | 迟到失败归属和主动取消 |
| `packages/reforge/src/save/restore-scene.test.ts` | test | 已验证 | [执行表第 45 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#存档结构与读档事务) | 跨场景快照与恢复页预备音效 |
| `packages/reforge/src/world-scene-presentation.test.ts` | test | 已验证 | [执行表第 46 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#大世界帧与画布) | 三点像素和两处异常清理，组帧转投影专测 |
| `packages/reforge/src/world-scene-presentation.ts` | product | 已验证 | [执行表第 47 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#大世界帧与画布) | 帧选择职责分离，组帧清理与波动画布恢复 |
| `packages/reforge/src/__tests__/battle-background-canvas.ts` | test | 已验证 | [执行表第 48 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#菜单与战场夹具) | 原生画布、位图旁路及宿主清理 |
| `packages/reforge/src/__tests__/battle-trial-catalog-fixture.ts` | test | 已验证 | [执行表第 49 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#菜单与战场夹具) | 补敌队引用校验与草案类型约束 |
| `packages/reforge/src/__tests__/indexed-background-fixture.ts` | test | 已验证 | [执行表第 50 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#菜单与战场夹具) | 复用 PNG 库，验证真实像素与关闭 |
| `packages/reforge/src/__tests__/inventory-menu-fixture.ts` | test | 已验证 | [执行表第 51 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#菜单与战场夹具) | 双人背包真实消费与外部提交 |
| `packages/reforge/src/__tests__/menu-draw-fixture.ts` | test | 已验证 | [执行表第 53 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#菜单与战场夹具) | 主画布状态和离屏贴图判别 |
| `packages/reforge/src/__tests__/party-inventory-fixture.ts` | test | 已验证 | [执行表第 55 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#菜单与战场夹具) | 单人目录独立与起始装备闭合 |
| `packages/reforge/src/__tests__/project-loading-boundaries/memory-file-source.ts` | test | 已验证 | [执行表第 58 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#工程读取夹具) | 统一试打和工程加载的内存源 |
| `packages/reforge/public/spessasynth_processor.min.js` | product | 已验证 | [执行表第 59 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#音频供应文件) | 供应配对、版权、加载与释放 |
| `packages/reforge/src/dialog/dialog-box.ts` | product | 已验证 | [执行表第 60 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#卷轴与分页) | 单行卷轴推进、时间与观察一致 |
| `packages/reforge/src/dialog/dialog-box.observation.test.ts` | test | 已验证 | [执行表第 61 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#卷轴与分页) | 卷轴与普通对白、计时和观察 |
| `packages/reforge/src/__tests__/dialog-render-fixture.ts` | test | 已验证 | [执行表第 62 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#卷轴与分页) | 共享宿主释放和固定字模 |
| `packages/reforge/src/text/glyph-table.ts` | product | 已验证 | [执行表第 63 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#卷轴与分页) | 浏览器和命令共用字形解析 |
| `packages/reforge/scripts/audit-dialog-wrap.mts` | product | 已验证 | [执行表第 64 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#场景对白和声音审计) | 六处历史样本与当前作者对白核宽 |
| `packages/reforge/scripts/audit-sfx-readiness.mts` | product | 已验证 | [执行表第 65 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#场景对白和声音审计) | 工具按预算拒绝，战斗上限另案 |
| `packages/reforge/src/original-role-templates.ts` | product | 已验证 | [执行表第 66 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#场景对白和声音审计) | 原始角色号与模板一致 |
| `packages/reforge/scripts/tsconfig.audits.json` | product | 已验证 | [执行表第 68 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#场景对白和声音审计) | 扩展至离线命令类型检查 |
| `packages/reforge/src/dither-palette-transition.ts` | product | 已验证 | [执行表第 69 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#画面溶解) | 六相与调色板快照、容量和输出归属 |
| `packages/reforge/src/dither-transition-controller.test.ts` | test | 已验证 | [执行表第 70 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#画面溶解) | 等待、替换、错误和脚本绘制顺序 |
| `packages/reforge/package.json` | product | 已验证 | [执行表第 87 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#包入口) | 移除无人使用的两个子路径，保留现役入口 |
| `packages/reforge/src/index.ts` | product | 已验证 | [执行表第 88 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#包入口) | 主入口保留 306 个符号，试打延迟创建 |
| `packages/reforge/tsconfig.json` | product | 已验证 | [执行表第 89 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#包入口) | 应用严格检查与 CLI 检查分开 |
| `packages/reforge/src/static-previews.ts` | product | 已验证 | [执行表第 103 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#静态预览与启动) | 静态阵形和图鉴不启动循环，缺登记走原报错 |
| `packages/reforge/src/main.battle-preview.test.ts` | test | 已验证 | [执行表第 104 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#静态预览与启动) | 按落笔顺序及坐标区分缺省、空与同名定义 增量见[执行表第 59 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#页面启动与回滚)。 |
| `packages/reforge/src/main.script-effects.test.ts` | test | 已验证 | [执行表第 106 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#静态预览与启动) | 核实队员、后备与跟随列表的写入归属 |
| `packages/reforge/src/main.save-flows.test.ts` | test | 已验证 | [执行表第 108 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#存档与影片) | 损坏和缓存降级分开，旧图释放与多槽时序有反控 |
| `packages/reforge/src/__tests__/runtime-shell/saved-game.ts` | test | 已验证 | [执行表第 109 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#存档与影片) | 标题和战败重用真实槽预置 |
| `packages/reforge/src/main.video-flows.test.ts` | test | 已验证 | [执行表第 110 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#存档与影片) | 核启动顺序和两处异步取消边界 |
| `packages/reforge/src/main.frame-animation-owner.test.ts` | test | 已验证 | [执行表第 111 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#存档与影片) | 持有帧与黑场按影片代次释放，真读取后再核迟到结果 |
| `packages/reforge/src/main.scene-entry.test.ts` | test | 已验证 | [执行表第 113 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#触碰与演出时钟) | 验证中间帧、音乐、演员和读图重试 |
| `packages/reforge/src/main.battle-launch.test.ts` | test | 已验证 | [执行表第 114 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#触碰与演出时钟) | 四项对照入口跳过与试打绑定 |
| `packages/reforge/src/main.touch-landing.test.ts` | test | 已验证 | [执行表第 115 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#触碰与演出时钟) | 查实际落脚、方向切换和重排后的脚点 |
| `packages/reforge/src/__tests__/runtime-shell/scene-entry.ts` | test | 已验证 | [执行表第 116 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#触碰与演出时钟) | 静态触碰与按键交互分开构造 |
| `packages/reforge/src/main.party-nudge-flows.test.ts` | test | 已验证 | [执行表第 117 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#触碰与演出时钟) | 核步相与跟随、读档取消和下个触点 |
| `packages/reforge/src/main.presentation-clock.test.ts` | test | 已验证 | [执行表第 118 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#触碰与演出时钟) | 保留栏、跳页、自动尾时及撤销按实绘核 |
| `packages/reforge/src/main.screen-transitions.test.ts` | test | 已验证 | [执行表第 119 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#触碰与演出时钟) | 实绘像素、时间进度与正文继续分别验证 |
| `packages/reforge/src/__tests__/runtime-shell/presentation-clock.ts` | test | 已验证 | [执行表第 120 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#触碰与演出时钟) | 对白与转场共用演出时钟 |
| `packages/reforge/src/__tests__/pal-page-animation.json` | generated | 已验证 | [执行表第 127 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#环境动作与擂台) | 99 页采样，另 286 页核绑定 |
| `packages/reforge/src/pal-page-animation.test.ts` | test | 已验证 | [执行表第 128 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#环境动作与擂台) | 核循环、终态及声音节拍 |
| `packages/reforge/src/__tests__/pal-arena-samples.json` | generated | 已验证 | [执行表第 129 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#环境动作与擂台) | 原盘和现表分别重放四组 600 拍 |
| `packages/reforge/src/pal-arena-loop.test.ts` | test | 已验证 | [执行表第 130 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#环境动作与擂台) | 核 60 秒动作与概率边界 |
| `packages/reforge/src/__tests__/pal-auto-transitions.json` | generated | 已验证 | [执行表第 131 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#环境动作与擂台) | 逐条绑定旧轨迹与当前正文存在性 |
| `packages/reforge/src/pal-ambient-sequence.test.ts` | test | 已验证 | [执行表第 132 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#环境动作与擂台) | 核两组 7300 ms 交替节拍 |
| `packages/reforge/src/pal-reed-crossing.test.ts` | test | 已验证 | [执行表第 133 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#环境动作与擂台) | 核触碰等待以及往返存读档 |
| `packages/reforge/src/__tests__/pal-world-waits.json` | generated | 已验证 | [执行表第 141 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#原盘等待与历史回执) | 保留 389 个位置与 12 处重写 |
| `packages/reforge/src/pal-world-waits.test.ts` | test | 已验证 | [执行表第 142 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#原盘等待与历史回执) | 核正文与等待来源，未代验上屏 |
| `packages/reforge/src/__tests__/pal-interaction-fixture.ts` | test | 已验证 | [执行表第 146 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#付款、交物和后继) | 统一付款与剧情后继的测试边界 |
| `packages/reforge/src/pal-story-handoffs.test.ts` | test | 已验证 | [执行表第 147 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#付款、交物和后继) | 核跨场景后继与读档 |
| `packages/reforge/src/pal-dialogue-followups.test.ts` | test | 已验证 | [执行表第 148 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#付款、交物和后继) | 17 条后继核已安装方案 |
| `packages/reforge/src/pal-dialogue-sources.test.ts` | test | 已验证 | [执行表第 149 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#付款、交物和后继) | 逐条比对来源与身份 |
| `packages/reforge/src/pal-doctor-treatment.test.ts` | test | 已验证 | [执行表第 150 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#付款、交物和后继) | 核幕布释放、进度与单次给药 |
| `packages/reforge/src/pal-item-handovers.test.ts` | test | 已验证 | [执行表第 151 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#付款、交物和后继) | 交物与装备条件核实物 |
| `packages/reforge/src/pal-repeat-purchases.test.ts` | test | 已验证 | [执行表第 152 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#付款、交物和后继) | 48 例核前置与再次消费 |
| `packages/reforge/src/pal-story-payments.test.ts` | test | 已验证 | [执行表第 153 行](../cards/QUALITY-REFORGE-EXECUTION-1.md#付款、交物和后继) | 核金额、条件与剧情尾部 |
| `packages/reforge/src/__tests__/pal-interaction-traces.json` | generated | 已验证 | [执行表第 6 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#交互轨迹) | 输入与旧摘要逐格对照 |
| `packages/reforge/src/__tests__/pal-interaction-trace.ts` | test | 已验证 | [执行表第 7 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#交互轨迹) | 真实执行器四次访问 |
| `packages/reforge/src/pal-interaction-history.test.ts` | test | 已验证 | [执行表第 8 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#交互轨迹) | 历史决定、命令顺序与游标 |
| `packages/reforge/src/pal-gift-followups.test.ts` | test | 已验证 | [执行表第 9 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#交互轨迹) | 拒绝后可领、复谈不重送 |
| `packages/reforge/src/pal-altar-entry.test.ts` | test | 已验证 | [执行表第 10 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#交互轨迹) | 地魔兽战前顺序 |
| `packages/reforge/src/runtime-trigger-completion.test.ts` | test | 已验证 | [执行表第 11 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#交互轨迹) | 切场、迟到、重绑、返回与两实体奖励及具名游标独立。 |
| `packages/reforge/src/__tests__/pal-errand-primary.json` | generated | 已验证 | [执行表第 12 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#买虾与渡海) | 原始记录可复算，两份本地整表摘要已变 |
| `packages/reforge/src/pal-shrimp-errand.test.ts` | test | 已验证 | [执行表第 14 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#买虾与渡海) | 买虾钱只发一次，报信由张四触发 |
| `packages/reforge/src/pal-island-boarding.test.ts` | test | 已验证 | [执行表第 15 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#买虾与渡海) | 方向、完整乘船路径及划桨对象 |
| `packages/reforge/src/pal-village-report.test.ts` | test | 已验证 | [执行表第 16 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#买虾与渡海) | 实访报信，返程中仍可催促 |
| `packages/reforge/src/pal-inn-reception.test.ts` | test | 已验证 | [执行表第 18 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#客栈接客与门页) | 核接待控制、随从行走及奖励顺序 |
| `packages/reforge/src/pal-inn-taoist.test.ts` | test | 已验证 | [执行表第 19 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#客栈接客与门页) | 七段接管，卧姿循环与中止 |
| `packages/reforge/src/pal-inn-door-save.test.ts` | test | 已验证 | [执行表第 20 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#客栈接客与门页) | 开门三来源、六条读档与门页合同 |
| `packages/reforge/src/pal-meal-shell.test.ts` | test | 已验证 | [执行表第 21 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#端菜送酒与开场) | 五例含拒用、赠酒、端盘与返程 |
| `packages/reforge/src/pal-inn-staging-shell.test.ts` | test | 已验证 | [执行表第 22 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#端菜送酒与开场) | 开场停姿、清屏与场景边界 |
| `packages/reforge/src/__tests__/runtime-shell/inn-project.ts` | test | 已验证 | [执行表第 23 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#端菜送酒与开场) | 保留工程真索引约束，逐次核交付未被写回 |
| `packages/reforge/src/__tests__/runtime-shell/inn-session.ts` | test | 已验证 | [执行表第 24 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#端菜送酒与开场) | 实际绘制调用后记录呈现输入 |
| `packages/reforge/src/main.auto-pose-authority.test.ts` | test | 已验证 | [执行表第 25 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#自动动作与现场恢复) | 持有者、目标及当前场景分开核 |
| `packages/reforge/src/__tests__/runtime-shell/automatic-scene.ts` | test | 已验证 | [执行表第 26 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#自动动作与现场恢复) | 六组自动场景与乘船共用 |
| `packages/reforge/src/main.auto-cadence.test.ts` | test | 已验证 | [执行表第 27 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#自动动作与现场恢复) | 前台动作交回自动时不重置步相 |
| `packages/reforge/src/main.auto-walk-handoff.test.ts` | test | 已验证 | [执行表第 28 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#自动动作与现场恢复) | 步相保留与实际显示并验 |
| `packages/reforge/src/main.auto-action-ownership.test.ts` | test | 已验证 | [执行表第 29 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#自动动作与现场恢复) | 接管冻结精确进度，归还后消费一次 |
| `packages/reforge/src/main.auto-checkpoints.test.ts` | test | 已验证 | [执行表第 30 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#自动动作与现场恢复) | 存档引用实际绘制与旧激活失效 |
| `packages/reforge/src/main.auto-scene-transitions.test.ts` | test | 已验证 | [执行表第 31 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#自动动作与现场恢复) | 落点、拒绝、取消和淡入时序 |
| `packages/reforge/src/pal-boat-motion-shell.test.ts` | test | 已验证 | [执行表第 32 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#自动动作与现场恢复) | 限定登船及入场壳层观测 |
| `packages/reforge/src/main.battle-host-flows.test.ts` | test | 已验证 | [执行表第 36 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#战斗入场与返回) | 主壳胜败、奖励顺序及投掷交付 |
| `packages/reforge/src/main.hostile-contact.test.ts` | test | 已验证 | [执行表第 37 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#战斗入场与返回) | 步前、步后、优先级和跨场步相 |
| `packages/reforge/src/main.battle-entry.test.ts` | test | 已验证 | [执行表第 38 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#战斗入场与返回) | 像素替换及准备阶段取消 |
| `packages/reforge/src/main.battle-world-return.test.ts` | test | 已验证 | [执行表第 39 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#战斗入场与返回) | 战后覆盖层、操作释放和脚本续接 |
| `packages/reforge/src/__tests__/runtime-shell/battle.ts` | test | 已验证 | [执行表第 40 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#战斗入场与返回) | 战斗宿主专用生命周期与合法场景 |
| `packages/reforge/src/pal-unified-steps-acceptance-ledger.json` | generated | 已验证 | [执行表第 41 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#自动脚本与场景投影) | 历史台账与当前路径分验 |
| `packages/reforge/src/pal-unified-steps-ambient-oracle.json` | generated | 已验证 | [执行表第 42 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#自动脚本与场景投影) | 长音窗口与原盘二重奏 |
| `packages/reforge/src/pal-unified-steps-auto-oracle.json` | generated | 已验证 | [执行表第 43 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#自动脚本与场景投影) | 自动动作各版重放 |
| `packages/reforge/src/__tests__/pal-scene-revisions.json` | generated | 已验证 | [执行表第 44 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#自动脚本与场景投影) | 绑定44景已审修订 |
| `packages/reforge/src/__tests__/pal-auto-cases.ts` | test | 已验证 | [执行表第 45 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#自动脚本与场景投影) | 历史地址与现行样本映射 |
| `packages/reforge/src/pal-auto-history.test.ts` | test | 已验证 | [执行表第 46 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#自动脚本与场景投影) | 地址集合和普通时序 |
| `packages/reforge/src/pal-auto-choreography.test.ts` | test | 已验证 | [执行表第 47 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#自动脚本与场景投影) | 改编的派发节拍 |
| `packages/reforge/src/pal-suzhou-patrol.test.ts` | test | 已验证 | [执行表第 48 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#自动脚本与场景投影) | 苏州巡逻与重试 |
| `packages/reforge/src/pal-inn-handoffs.test.ts` | test | 已验证 | [执行表第 49 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#自动脚本与场景投影) | 客栈交接与码头 |
| `packages/reforge/src/pal-palace-handoffs.test.ts` | test | 已验证 | [执行表第 50 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#自动脚本与场景投影) | 婚房与仙灵池 |
| `packages/reforge/src/pal-foreground-scenes.test.ts` | test | 已验证 | [执行表第 51 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#自动脚本与场景投影) | 败北与告别演出 |
| `packages/reforge/src/pal-unified-steps-content.test.ts` | test | 已验证 | [执行表第 52 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#自动脚本与场景投影) | 恢复92景非脚本比较 |
| `packages/reforge/src/__tests__/pal-auto-trace.ts` | test | 已验证 | [执行表第 53 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#自动脚本与场景投影) | 限时观察真实派发 |
| `packages/reforge/src/pal-auto-motion.test.ts` | test | 已验证 | [执行表第 54 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#自动脚本与场景投影) | 方向与逐拍恢复 |
| `packages/reforge/src/pal-ambient-sound.test.ts` | test | 已验证 | [执行表第 55 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#自动脚本与场景投影) | 长音及二重奏 |
| `packages/reforge/src/audio/game-page.ts` | product | 已验证 | [执行表第 56 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#页面启动与回滚) | 预览零设备，失败撤销手势并等待释放 |
| `packages/reforge/src/world-snapshot.ts` | product | 已验证 | [执行表第 68 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#调试预设与世界归属) | 独占快照回写，未变更保存格式 |
| `packages/reforge/src/inactive-scene.ts` | product | 已验证 | [执行表第 74 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#调试预设与世界归属) | 重访时按动作归属失效 |
| `packages/reforge/src/main.diagonal-route-save.test.ts` | test | 已验证 | [执行表第 75 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#自动移动存读) | 斜行恢复与中止的两个方向 |
| `packages/reforge/src/pal-inn-route-save.test.ts` | test | 已验证 | [执行表第 76 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#自动移动存读) | 客栈真实指令存读 |
| `packages/reforge/src/__tests__/runtime-shell/automatic-save.ts` | test | 已验证 | [执行表第 77 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#自动移动存读) | 恢复实际更换场景且事务独立 |
| `packages/reforge/src/__tests__/runtime-shell/motion-observation.ts` | test | 已验证 | [执行表第 78 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#自动移动存读) | 战斗与移动共用观测 |
| `packages/content/src/battle-field-validation.test.ts` | test | 已验证 | [执行表第 82 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#经验与战场装备) | 战场编号两端、背景与元素形状 |
| `packages/content/src/item-equipment-validation.test.ts` | test | 已验证 | [执行表第 83 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#经验与战场装备) | 形象、状态与角色名单由作者入口查验 增量见[执行表第 113 行](../cards/QUALITY-PAL-REIMPORT-1.md#打开与保存校验)。 补核见[瓦片输入与跨包校验](../cards/QUALITY-PAL-REIMPORT-1.md#瓦片输入与跨包校验)。 |
| `packages/content/src/item-use-policy.test.ts` | test | 已验证 | [执行表第 85 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#物品的用途与字段) | 区分专有脚本、近似名共享引用和世界组合 |
| `packages/content/src/skill-animation-validation.ts` | product | 已验证 | [执行表第 88 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#物品与技能校验分工) | 三种动画入口、有限正时长、吹飞归属及非法来源单红。 |
| `packages/content/src/skill-animation-validation.test.ts` | test | 已验证 | [执行表第 89 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#物品与技能校验分工) | 基础动画与双方覆写，按精确路径、错误和解析值辨别。 |
| `packages/content/src/__tests__/skill-fixtures.ts` | test | 已验证 | [执行表第 90 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#物品与技能校验分工) | 真实 SkillData 最小值与原始字段变体，隔离两个专测。 |
| `scripts/script-governance/install-census-command.test.mjs` | test | 已验证 | [执行表第 97 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#普查命令) | 7 项命令与 49 项脚本治理，五次业务反控各一红。 |
| `packages/editor/src/__tests__/node-file-ports.ts` | test | 已验证 | [执行表第 108 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑器文件端口与表单) | 文件环境不再永久写入 React 全局。 |
| `packages/editor/src/__tests__/form-gestures.ts` | test | 已验证 | [执行表第 109 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑器文件端口与表单) | 作用域内找字段，菜单严格指向受控列表。 |
| `packages/editor/src/__tests__/preview-clock.ts` | test | 已验证 | [执行表第 110 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑器文件端口与表单) | 轮询检查在 React 提交后执行。 |
| `packages/editor/src/__tests__/canvas-pixels.ts` | test | 已验证 | [执行表第 111 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑器文件端口与表单) | 读回真实画布，区分透明和越界。 |
| `packages/editor/src/__tests__/animation-frames.ts` | test | 已验证 | [执行表第 119 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#图层排序) | 逐轮执行真实排队回调，可取消。 |
| `packages/editor/src/__tests__/reorder-host.tsx` | test | 已验证 | [执行表第 121 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#图层排序) | 只装宿主与受控列表，不构造排序结果。 |
| `packages/editor/src/ui/design-system/reorder-keys.test.tsx` | test | 已验证 | [执行表第 123 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#图层排序) | 原两套身份断言合并，逐项验证令牌。 |
| `packages/editor/src/ui/design-system/reorder.pointer.test.tsx` | test | 已验证 | [执行表第 124 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#图层排序) | 保留坐标修正的原始失败，分出实际图层用例。 |
| `packages/editor/src/ui/design-system/reorder-keys.ts` | product | 已验证 | [执行表第 125 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#图层排序) | 按对象、唯一标识和剩余位置保留身份。 |
| `packages/editor/src/ui/design-system/reorder-preview.ts` | product | 已验证 | [执行表第 126 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#图层排序) | Map 保持合法图层名，指示和位移共同复验。 |
| `packages/editor/src/ui/design-system/reorder-viewport.ts` | product | 已验证 | [执行表第 127 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#图层排序) | 按真实集合和滚动边界命中。 |
| `packages/editor/src/ui/script-command-description.ts` | product | 已验证 | [执行表第 133 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#作者指令摘要) | 指令描述按作者数据直接计算，缺引用保留可读键。 |
| `packages/editor/src/ui/script-command-labels.test.ts` | test | 已验证 | [执行表第 134 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#作者指令摘要) | 保留状态、资源、场景和条件等标签合同。 |
| `packages/editor/src/ui/ScriptEditor.rows.test.tsx` | test | 已验证 | [执行表第 135 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#作者指令摘要) | 核富文本与缺译文、引用、嵌套提交和拒绝。 |
| `packages/editor/src/ui/__tests__/script-summary-context.ts` | test | 已验证 | [执行表第 136 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#作者指令摘要) | 供作者行和描述用例共用。 |
| `packages/editor/scripts/action-group-audit.mjs` | product | 已验证 | [执行表第 139 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#设计系统登记) | 含属性内按钮组，不再漏取物页动作。 |
| `packages/editor/src/ui/design-system/action-group-adoption.json` | generated | 已验证 | [执行表第 140 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#设计系统登记) | 修正方案证据与三个零移动组。 |
| `packages/editor/src/ui/design-system/action-group-adoption.test.ts` | test | 已验证 | [执行表第 141 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#设计系统登记) | 补组合控件和路径边界反例。 |
| `packages/editor/scripts/action-group-audit.d.mts` | product | 已验证 | [执行表第 142 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#设计系统登记) | 为专测保留未知输入能力。 |
| `packages/editor/src/ui/design-system/number-field-adoption.json` | generated | 已验证 | [执行表第 145 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#设计系统登记) | 按实际数值语义和现存调用登记。 增量见[执行表第 204 行](../cards/QUALITY-PAL-REIMPORT-1.md#检查器和面板)。 |
| `packages/editor/src/ui/design-system/number-field-adoption.test.ts` | test | 已验证 | [执行表第 146 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#设计系统登记) | 锁定展开来源和字段数量。 |
| `packages/editor/src/ui/design-system/reorder-adoption.json` | generated | 已验证 | [执行表第 147 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#设计系统登记) | 区分图层草稿与地图版本，移除失效登记。 |
| `packages/editor/src/ui/design-system/reorder-adoption.test.ts` | test | 已验证 | [执行表第 148 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#设计系统登记) | 仅允许预制动作明确的前移和后移。 |
| `packages/editor/scripts/design-system-audit-ast.mjs` | product | 已验证 | [执行表第 151 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#滚动区域与文本) | 收紧不确定分支与属性展开的静态核验。 |
| `packages/editor/scripts/design-system-static-values.mjs` | product | 已验证 | [执行表第 152 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#滚动区域与文本) | 隔离成员解析与静态原始值。 |
| `packages/editor/scripts/design-system-render-flow.mjs` | product | 已验证 | [执行表第 153 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#滚动区域与文本) | 分离可达返回与绑定治理。 |
| `packages/editor/scripts/design-system-audit-css.mjs` | product | 已验证 | [执行表第 155 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#滚动区域与文本) | 统一物理与逻辑尺寸的优先级核验。 [远端失败与复验](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#pr-111-远端复验)。 |
| `packages/editor/scripts/design-system-effect-cards.mjs` | product | 已验证 | [执行表第 163 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#效果链与页面归属) | 六组效果链、选项与预览来源。 |
| `packages/editor/scripts/design-system-audit.mjs` | product | 已验证 | [执行表第 165 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#效果链与页面归属) | 登记与实际路由、上下文、标题及正文插槽双向核验。 |
| `packages/editor/scripts/design-system-dispatch.mjs` | product | 已验证 | [执行表第 166 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#效果链与页面归属) | 导航键、根组件与转发关系。 |
| `packages/editor/scripts/design-system-overlay-owners.mjs` | product | 已验证 | [执行表第 167 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#效果链与页面归属) | 浮层作用域和样式按实际选择器核对。 |
| `packages/editor/scripts/design-system-scroll-owners.mjs` | product | 已验证 | [执行表第 168 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#效果链与页面归属) | 实际滚动轴及有界嵌套。 |
| `packages/editor/src/ui/design-system/design-system-adoption.json` | generated | 已验证 | [执行表第 169 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#效果链与页面归属) | 实际插槽、来源、目录与操作摘要。 |
| `packages/editor/src/ui/design-system/adoption.test.ts` | test | 已验证 | [执行表第 170 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#效果链与页面归属) | 全页登记、保留标记和浮层反例分责。 |
| `packages/editor/src/ui/__tests__/adoption-registry.ts` | test | 已验证 | [执行表第 171 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#效果链与页面归属) | 有类型矩阵与必需样本查找。 |
| `packages/editor/src/ui/design-system/workspace-route-adoption.test.ts` | test | 已验证 | [执行表第 172 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#效果链与页面归属) | 校验真实导航根和控制流。 |
| `packages/editor/src/ui/design-system/field-render-adoption.test.ts` | test | 已验证 | [执行表第 173 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#效果链与页面归属) | 跨组件可达字段与伪造来源。 |
| `packages/editor/src/ui/design-system/catalog-scroll-adoption.test.ts` | test | 已验证 | [执行表第 174 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#效果链与页面归属) | 目录与滚动元素逐项验收。 |
| `packages/editor/scripts/audit-legacy-controls.test.mjs` | test | 已验证 | [执行表第 175 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#效果链与页面归属) | 真实命令输出与退出状态。 [远端失败与复验](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#pr-111-远端复验)。 |
| `packages/editor/scripts/design-system-text-overflow.mjs` | product | 已验证 | [执行表第 179 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#滚动区域与文本) | 复核文字来源与声明、测试标题。 |
| `packages/editor/src/ui/design-system/field-commit-adoption.json` | generated | 已验证 | [执行表第 181 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#字段提交与排版) | 核实字段与事务登记，独立试买金额不入工程。 增量见[执行表第 201 行](../cards/QUALITY-PAL-REIMPORT-1.md#指令与预览)。 |
| `packages/editor/src/ui/design-system/field-commit-boundary.test.ts` | test | 已验证 | [执行表第 182 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#字段提交与排版) | 字段校验按词法绑定、真实声明及包内原件核验。 |
| `packages/editor/scripts/design-system-field-commits.mjs` | product | 已验证 | [执行表第 183 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#字段提交与排版) | 抽出字段作用域与属性解析，未知展开明确报错。 |
| `packages/editor/scripts/design-system-field-commits.d.mts` | product | 已验证 | [执行表第 184 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#字段提交与排版) | 限定脚本接口及违例类型，移除测试类型跳过。 |
| `packages/editor/src/ui/design-system/field-layout-adoption.json` | generated | 已验证 | [执行表第 187 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#字段提交与排版) | 修七项响应式证据，源码与实测分开。 增量见[执行表第 202 行](../cards/QUALITY-PAL-REIMPORT-1.md#检查器和面板)。 |
| `packages/editor/src/ui/design-system/field-layout-adoption.test.ts` | test | 已验证 | [执行表第 188 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#字段提交与排版) | 五条反例分到三份职责测试，原登记门保留。 |
| `packages/editor/scripts/design-system-audit-ast.d.mts` | product | 已验证 | [执行表第 189 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#字段提交与排版) | 为字段审查复用的 AST 入口提供局部类型。 |
| `packages/editor/src/ui/__tests__/field-layout-source.ts` | test | 已验证 | [执行表第 190 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#字段提交与排版) | 复用实际值绑定及目录，有效导入排除 type。 |
| `packages/editor/src/ui/__tests__/field-layout-census.ts` | test | 已验证 | [执行表第 191 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#字段提交与排版) | 内联样式和普通 portal 均按词法作用域。 |
| `packages/editor/src/ui/__tests__/inspector-render.ts` | test | 已验证 | [执行表第 192 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#字段提交与排版) | 仅跟踪现有明确转发约定及静态分支。 |
| `packages/editor/src/ui/__tests__/inspector-ownership.ts` | test | 已验证 | [执行表第 193 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#字段提交与排版) | 全调用点复核 DOM 宿主。 |
| `packages/editor/src/ui/__tests__/field-track-css.ts` | test | 已验证 | [执行表第 194 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#字段提交与排版) | 记录源级多重集，非浏览器级联模拟。 |
| `packages/editor/src/ui/design-system/inspector-ownership-adoption.test.ts` | test | 已验证 | [执行表第 195 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#字段提交与排版) | 用真实调用的双挂载拦截局部错连。 增量见[执行表第 203 行](../cards/QUALITY-PAL-REIMPORT-1.md#检查器和面板)。 |
| `packages/editor/src/ui/design-system/field-track-adoption.test.ts` | test | 已验证 | [执行表第 196 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#字段提交与排版) | 244 条全比，新增例外重键与错源约束。 |
| `packages/editor/src/ui/design-system/boundary.test.ts` | test | 已验证 | [执行表第 197 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#控件与工作区边界) | 原生控件及跨页规则按组件检查。 |
| `packages/editor/src/ui/design-system/control-layout.test.ts` | test | 已验证 | [执行表第 198 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#控件与工作区边界) | 控件尺寸与密度分选择器核查。 |
| `packages/editor/src/ui/design-system/workspace-layout.test.ts` | test | 已验证 | [执行表第 199 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#控件与工作区边界) | 组件缺失和目录漏接有独立观察量。 |
| `packages/editor/src/ui/design-system/inspector-content.test.ts` | test | 已验证 | [执行表第 200 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#控件与工作区边界) | 检查器动作与引用的落点及几何边界。 |
| `packages/editor/src/ui/__tests__/control-boundary.ts` | test | 已验证 | [执行表第 201 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#控件与工作区边界) | 复用 JSX 与声明定位，避免跨块误配。 |
| `packages/editor/src/ui/ScriptBehaviorInspector.test.tsx` | test | 已验证 | [执行表第 205 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#场景和实体脚本方案) | 新建交互不偷偷改页，引用与历史单独验证 |
| `packages/editor/src/ui/ScriptBehaviorInspector.tsx` | product | 已验证 | [执行表第 206 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#场景和实体脚本方案) | 按登记筛选，保留实体与自动通道边界 |
| `packages/editor/src/ui/ScriptSceneHookInspector.test.tsx` | test | 已验证 | [执行表第 208 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#场景和实体脚本方案) | 默认变体与当前查看分离，冲突保留草稿 |
| `packages/editor/src/ui/ScriptSceneHookInspector.tsx` | product | 已验证 | [执行表第 209 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#场景和实体脚本方案) | 按槽位隔离默认项和详情 |
| `packages/editor/src/ui/script-scheme.ts` | product | 已验证 | [执行表第 210 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#场景和实体脚本方案) | 同序选择与一次性草稿，拒绝后不切换 |
| `packages/editor/src/ui/__tests__/script-scheme-fixture.ts` | test | 已验证 | [执行表第 211 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#场景和实体脚本方案) | 共用访问与创建，断言留调用侧 |
| `packages/editor/src/ui/SceneScriptWorkspace.playback.test.tsx` | test | 已验证 | [执行表第 216 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#场景和实体脚本方案) | 卸载停止并释放本次刷新 |
| `packages/editor/src/ui/SceneScriptWorkspace.preview-context.test.tsx` | test | 已验证 | [执行表第 217 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#场景和实体脚本方案) | 初态绑定与淡入责任分离 |
| `packages/editor/src/ui/__tests__/script-workspace-host.ts` | test | 已验证 | [执行表第 218 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#场景和实体脚本方案) | 工作区端口与回收 |
| `packages/editor/src/ui/ProjectWorkbenchTab.test.tsx` | test | 已验证 | [执行表第 222 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#世界变量和开局选择) | 概览与跨页验证 |
| `packages/editor/src/ui/add-picker-option-presentation.tsx` | product | 已验证 | [执行表第 223 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#世界变量和开局选择) | 候选文字和图片 |
| `packages/editor/src/ui/__tests__/project-workbench-fixture.tsx` | test | 已验证 | [执行表第 230 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#世界变量和开局选择) | 统一测试宿主 |
| `packages/editor/src/ui/ProjectWorkbenchTab.entries.test.tsx` | test | 已验证 | [执行表第 231 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#世界变量和开局选择) | 入口契约 |
| `packages/editor/src/ui/ProjectWorkbenchTab.diagnostics.test.tsx` | test | 已验证 | [执行表第 232 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#世界变量和开局选择) | 诊断和版本 |
| `packages/editor/src/ui/ProjectWorkbenchTab.inventory.test.tsx` | test | 已验证 | [执行表第 233 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#世界变量和开局选择) | 库存和图片 |
| `packages/editor/src/ui/ProjectWorkbenchTab.party.test.tsx` | test | 已验证 | [执行表第 234 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#世界变量和开局选择) | 队伍与稀疏值 |
| `packages/editor/src/ui/ProjectWorkbenchTab.resources.test.tsx` | test | 已验证 | [执行表第 235 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#世界变量和开局选择) | 开局资源 |
| `packages/editor/src/ui/ProjectWorkbenchTab.startup-assets.test.tsx` | test | 已验证 | [执行表第 236 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#世界变量和开局选择) | 启动资源与导航 |
| `packages/editor/src/ui/App.preview-initial-state.test.tsx` | test | 已验证 | [执行表第 239 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#初态编排与返回地址) | 草稿往返与引用目标用实际 App 复验。 |
| `packages/editor/src/ui/InitialStateWorkspace.tsx` | product | 已验证 | [执行表第 240 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#初态编排与返回地址) | 核场景切片、移除与引用归属。 |
| `packages/editor/src/ui/SceneInitialStateEditor.tsx` | product | 已验证 | [执行表第 241 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#初态编排与返回地址) | 共用三轴控件，保留各自默认和清空语义。 |
| `packages/editor/src/__tests__/preview-canvas-fixture.tsx` | test | 已验证 | [执行表第 245 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#场景预览绘制与控制) | 真实挂载并分离加载前后测试入口。 |
| `packages/editor/src/ui/PreviewCanvas.assets.test.tsx` | test | 已验证 | [执行表第 246 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#场景预览绘制与控制) | 核演员刷新、同名脚本、错误恢复及撤帧。 |
| `packages/editor/src/ui/PreviewCanvas.playback-controls.test.tsx` | test | 已验证 | [执行表第 247 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#场景预览绘制与控制) | 复验按键真实分支与工具栏状态。 [远端失败与复验](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#pr-111-远端复验)。 |
| `packages/editor/src/ui/PreviewCanvas.tsx` | product | 已验证 | [执行表第 249 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#场景预览绘制与控制) | 修复演员表失效、触点归属和脚本查表。 [远端失败与复验](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#pr-111-远端复验)。 |
| `packages/editor/src/ui/preview-movement.ts` | product | 已验证 | [执行表第 250 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#场景预览绘制与控制) | 路线取景与绘制共用坐标和图例。 |
| `packages/editor/src/ui/preview-movement.test.ts` | test | 已验证 | [执行表第 251 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#场景预览绘制与控制) | 保留几何和画笔反例。 |
| `packages/editor/src/ui/preview-sprites.ts` | product | 已验证 | [执行表第 252 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#场景预览绘制与控制) | 按真实登记预载并投影当前帧。 |
| `packages/editor/src/core/playback.dialogue-timing.test.ts` | test | 已验证 | [执行表第 257 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#预览播放与宿主) | 按解码码点计时，重启后旧尾不执行。 |
| `packages/editor/src/core/playback.party-pose.test.ts` | test | 已验证 | [执行表第 258 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#预览播放与宿主) | 核李逍遥外观、姿势恢复和队员隔离。 |
| `packages/editor/src/core/playback.screen-hold.test.ts` | test | 已验证 | [执行表第 259 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#预览播放与宿主) | 黑幕令牌不跨播放，错配不推进。 |
| `packages/editor/src/core/playback.ts` | product | 已验证 | [执行表第 260 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#预览播放与宿主) | 分离临时场景与运动，起播及读取失败归还静态画布。 |
| `packages/editor/src/core/playback-project.ts` | product | 已验证 | [执行表第 261 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#预览播放与宿主) | 场景定义与正在编辑的项目隔离。 |
| `packages/editor/src/core/playback-motion.ts` | product | 已验证 | [执行表第 262 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#预览播放与宿主) | 运动按显式目标推进，取消释放队列。 |
| `packages/editor/src/core/scene-entry-commands.test.ts` | test | 已验证 | [执行表第 269 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑命令的撤销和准入) | 验证落点键、删除保护与逆操作。 |
| `packages/editor/src/core/entity-placement-history.test.ts` | test | 已验证 | [执行表第 271 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑命令的撤销和准入) | 核放置、激活条件与双向历史。 |
| `packages/editor/src/core/script-session-history.test.ts` | test | 已验证 | [执行表第 272 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑命令的撤销和准入) | 核页面绑定和会话隔离。 |
| `packages/editor/src/core/scene-property-commands.test.ts` | test | 已验证 | [执行表第 273 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑命令的撤销和准入) | 区分场景继承、覆盖和还原。 |
| `packages/editor/src/core/project-reference-deletion.test.ts` | test | 已验证 | [执行表第 277 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑命令的撤销和准入) | 核阻断、撤销与重做时的当前引用。 |
| `packages/editor/src/core/map-binding-history.test.ts` | test | 已验证 | [执行表第 278 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑命令的撤销和准入) | 核地图共享、改绑与裁切恢复。 |
| `packages/editor/src/core/battle-sprite-history.test.ts` | test | 已验证 | [执行表第 297 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑命令的撤销和准入) | 核复合绑定和引用阻断。 |
| `packages/editor/src/core/battle-sprite-replacement.test.ts` | test | 已验证 | [执行表第 298 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#编辑命令的撤销和准入) | 验证撤销记录和实际图像内容配对。 |
| `packages/editor/src/core/command-catalog.ts` | product | 已验证 | [执行表第 299 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#指令手册与作者表单) | 核正作者词表、参数、来源与分支说明。 |
| `packages/editor/src/ui/command-form-world.tsx` | product | 已验证 | [执行表第 301 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#指令手册与作者表单) | 只接收作者大世界指令，按实际落点识别缺项。 |
| `packages/editor/src/ui/ScriptEditor.test.tsx` | test | 已验证 | [执行表第 308 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#指令插入与步骤编辑) | 步骤、焦点、排序与嵌套指令副本。 |
| `packages/editor/src/ui/__tests__/script-editor-host.ts` | test | 已验证 | [执行表第 309 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#指令插入与步骤编辑) | 双套件共享的根和列表定位。 |
| `packages/editor/src/ui/ScriptEditor.entity-commands.test.tsx` | test | 已验证 | [执行表第 310 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#指令插入与步骤编辑) | 实体目标与状态由原套件分出。 增量见[执行表第 196 行](../cards/QUALITY-PAL-REIMPORT-1.md#指令与预览)。 |
| `packages/editor/src/core/editor-sessions.ts` | product | 已验证 | [执行表第 316 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#应用入口与场景检查器) | 按打开次数装配双会话与共享历史。 |
| `packages/editor/src/ui/__tests__/app-project-host.tsx` | test | 已验证 | [执行表第 317 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#应用入口与场景检查器) | 真实加载后挂接严格模式和生产历史。 |
| `packages/editor/src/ui/App.shared-script.test.tsx` | test | 已验证 | [执行表第 318 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#应用入口与场景检查器) | 回显 17、编辑 160、取消后重开及历史不变。 |
| `packages/editor/src/ui/App.scene-inspector.test.tsx` | test | 已验证 | [执行表第 319 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#应用入口与场景检查器) | 覆盖现行交互与保存，非法追逐输入留在产品卡。 增量见[执行表第 193 行](../cards/QUALITY-PAL-REIMPORT-1.md#检查器和面板)。 |
| `packages/editor/src/ui/App.reference-navigation.test.tsx` | test | 已验证 | [执行表第 320 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#引用定位和场景工作区) | 37 项核位置、失效、登记和歧义名。 |
| `packages/editor/src/ui/App.scene-workspace.test.tsx` | test | 已验证 | [执行表第 321 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#引用定位和场景工作区) | 16 项验证编辑、快捷键、撤销与保存重开。 |
| `packages/editor/src/ui/__tests__/app-reference-project.ts` | test | 已验证 | [执行表第 322 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#引用定位和场景工作区) | 共用目录输入，不伪造工程后置状态。 |
| `packages/editor/src/ui/SceneReferenceList.tsx` | product | 已验证 | [执行表第 323 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#引用定位和场景工作区) | 三面板共用定位规则，保留各自删除说明。 |
| `packages/editor/src/ui/SceneReferenceList.test.tsx` | test | 已验证 | [执行表第 324 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#引用定位和场景工作区) | 只读与跳转同屏验证。 |
| `scripts/docs/git-document-tree.mjs` | tool | 已验证 | [执行表第 327 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#历史来源读取) | 修复固定树替代与换行边界。 |
| `scripts/docs/testing-chest-source-bridge.test.mjs` | test | 已验证 | [执行表第 331 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#历史来源读取) | 七项覆盖审批范围和部分重绑拒绝。 |
| `scripts/docs/testing-q2-publication-lineage.test.mjs` | test | 已验证 | [执行表第 332 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#历史来源读取) | 按固定前身和不同视图核显示阶段。 |
| `scripts/docs/testing-e2e-chapter-one-source-archive.mjs` | tool | 已验证 | [执行表第 335 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#历史来源读取) | 核准五个冻结源与完整登记授权范围。 |
| `scripts/docs/testing-e2e-story-source.mjs` | tool | 已验证 | [执行表第 336 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#历史来源读取) | 限制真实卡片直链并分开来源回放。 |
| `scripts/docs/testing-e2e-story-source.test.mjs` | test | 已验证 | [执行表第 337 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#历史来源读取) | 目录身份和前身原文逐份对照。 |
| `scripts/docs/testing-e2e-chapter-one-replay.mjs` | tool | 已验证 | [执行表第 338 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#历史来源读取) | 提取按历史版本逆推原件的职责。 |
| `scripts/docs/testing-e2e-chapter-one-replay.test.mjs` | test | 已验证 | [执行表第 339 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#历史来源读取) | 原件、前身和非许可改动均有对照。 |
| `packages/game/src/core/battle/battle-entry.ts` | product | 已验证 | [执行表第 342 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#第一阶段宿主复核) | 核准触碰和剧情开战的时间归属，澄清注释。 |
| `packages/game/src/core/party-frame.ts` | product | 已验证 | [执行表第 343 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#第一阶段宿主复核) | 统一方向码，保留两类步相。 |
| `packages/game/src/shell/bootstrap-save-menu.test.ts` | test | 已验证 | [执行表第 344 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#第一阶段宿主复核) | 标题损坏槽拒绝及下一槽读入均核，拦住早发请求。 |
| `packages/content/src/item-throw-validation.ts` | product | 已验证 | [执行表第 348 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#物品与技能校验分工) | 新文件承接投掷合同，未关闭作者物品表本身。 |
| `packages/content/src/projected-command-fields.ts` | product | 已验证 | [执行表第 349 行](../cards/QUALITY-PAL-SCRIPT-HOSTS-1.md#投影指令和作者入口) | 只承接投影单条字段，不给作者动作放行背书。 增量见[执行表第 116 行](../cards/QUALITY-PAL-REIMPORT-1.md#打开与保存校验)。 |
| `packages/reforge/src/main.auto-save-flows.test.ts` | test | 已验证 | [执行表第 2 行](../cards/QUALITY-PAL-REIMPORT-1.md#剧情交互和进度恢复) | 同帧与续步存档仍经主壳实际写槽，拆出的追逐组单独查二次保存。 |
| `packages/reforge/src/main.ts` | product | 已验证 | [执行表第 3 行](../cards/QUALITY-PAL-REIMPORT-1.md#剧情交互和进度恢复) | 战败、入场与交互由发起方选定。隐藏恢复先中止该次激活，再决定是否挂接接触。 |
| `packages/content/src/item-validation.ts` | product | 已验证 | [执行表第 4 行](../cards/QUALITY-PAL-REIMPORT-1.md#打开与保存校验) | 作者和运行态共同核 ID、说明、交易和装备，保留私有脚本和外部效果限制。 |
| `packages/content/src/script.ts` | product | 已验证 | [执行表第 5 行](../cards/QUALITY-PAL-REIMPORT-1.md#打开与保存校验) | 页动画与运行命令按同一动作字段验证，未指定动作仍允许。 |
| `packages/content/src/skill-validation.ts` | product | 已验证 | [执行表第 6 行](../cards/QUALITY-PAL-REIMPORT-1.md#打开与保存校验) | 技能表核唯一编号、消耗、目标、效果与升级表，动画仍用原帧合同。 |
| `packages/editor/src/ui/App.tsx` | product | 已验证 | [执行表第 7 行](../cards/QUALITY-PAL-REIMPORT-1.md#检查器和面板) | Inspector 提交明雷范围和速度前按保存域校验，零范围和正小数速度合法。 |
| `packages/editor/src/ui/SceneScriptWorkspace.test.tsx` | test | 已验证 | [执行表第 8 行](../cards/QUALITY-PAL-REIMPORT-1.md#指令与预览) | 同名构件切换到另一完整地址时回到该方案起点。 |
| `packages/editor/src/ui/SceneScriptWorkspace.tsx` | product | 已验证 | [执行表第 9 行](../cards/QUALITY-PAL-REIMPORT-1.md#指令与预览) | 选中和返回初态都按场景、实体、通道与方案四元组重算。 |
| `packages/editor/src/ui/ScriptEditor.tsx` | product | 已验证 | [执行表第 10 行](../cards/QUALITY-PAL-REIMPORT-1.md#指令与预览) | NPC 模板构造合法默认对白，播放绑定来自所选实体自己的精灵。 |
| `packages/editor/src/ui/design-system/reorder.test.tsx` | test | 已验证 | [执行表第 11 行](../cards/QUALITY-PAL-REIMPORT-1.md#检查器和面板) | 键盘重排后立刻切到另一组同名图层，下一帧不能移走新图焦点。 |
| `packages/editor/src/ui/design-system/reorder.tsx` | product | 已验证 | [执行表第 12 行](../cards/QUALITY-PAL-REIMPORT-1.md#检查器和面板) | 图层列表换作用域时取消待交付焦点，同图仍跟随。 |
| `packages/editor/src/ui/design-system/text-overflow-adoption.json` | generated | 已验证 | [执行表第 13 行](../cards/QUALITY-PAL-REIMPORT-1.md#检查器和面板) | 移除已换行的场景工具说明登记，保持其它截断策略。 |
| `scripts/audio/build-rix.mjs` | tool | 已验证 | [执行表第 14 行](../cards/QUALITY-PAL-REIMPORT-1.md#音源重建) | 限制 Emscripten 4.0.23，检查输出每层、自有临时编译产物、零导入和必需导出后替换。 |
| `packages/reforge/src/main.chase-contact-restore.test.ts` | test | 已验证 | [执行表第 15 行](../cards/QUALITY-PAL-REIMPORT-1.md#剧情交互和进度恢复) | 隐藏期间的待接触和再次保存的已提交记录都应为空，重现后仍能继续。 |
| `packages/content/src/item-use-effect-validation.ts` | product | 已验证 | [执行表第 16 行](../cards/QUALITY-PAL-REIMPORT-1.md#成长边界) | levelUp 先核正安全整数再按单次升级上限拒绝，外层传入实际路径。 |
| `packages/migrate/baselines/pal/_state.json` | generated | 已验证 | [执行表第 25 行](../cards/QUALITY-PAL-REIMPORT-1.md#原始输入与作者表) | _state.json 登记 537 路，314 份正文独立有摘要，223 张二进制地图只存摘要。盘点正文、只存哈希的图与工程现版，作者差异 188 份。 |
| `packages/migrate/baselines/pal/assets/index.json` | generated | 已验证 | [执行表第 26 行](../cards/QUALITY-PAL-REIMPORT-1.md#原始输入与作者表) | validateAssetCatalog。1934 份实体字节与提取来源的摘要和长度一致，181 项未引用。 |
| `packages/migrate/baselines/pal/content/actors.json` | generated | 已验证 | [执行表第 27 行](../cards/QUALITY-PAL-REIMPORT-1.md#原始输入与作者表) | validateActors。提取的 0 至 5 人物按稳定编号更新，酒剑仙和李大娘继续由作者持有。 |
| `packages/migrate/baselines/pal/content/ambiences.json` | generated | 已验证 | [执行表第 28 行](../cards/QUALITY-PAL-REIMPORT-1.md#原始输入与作者表) | validateAmbiences。三种环境。夜晚首通道 117，工程与基线只有格式差异。 |
| `packages/migrate/baselines/pal/content/battle-fields.json` | generated | 已验证 | [执行表第 29 行](../cards/QUALITY-PAL-REIMPORT-1.md#原始输入与作者表) | validateBattleFields。52 个编号 6 至 57，第一项背景与波动单独核。 |
| `packages/migrate/baselines/pal/content/battle-sprites.json` | generated | 已验证 | [执行表第 30 行](../cards/QUALITY-PAL-REIMPORT-1.md#原始输入与作者表) | validateBattleSprites。171 条战斗形象，与目录登记匹配。 |
| `packages/migrate/baselines/pal/content/enemies.json` | generated | 已验证 | [执行表第 31 行](../cards/QUALITY-PAL-REIMPORT-1.md#原始输入与作者表) | validateAuthorEnemies。153 项，17 项作者修改分属 AI 13 和战败脚本 4。 |
| `packages/migrate/baselines/pal/content/enemy-teams.json` | generated | 已验证 | [执行表第 32 行](../cards/QUALITY-PAL-REIMPORT-1.md#原始输入与作者表) | validateEnemyTeams。380 队 861 槽，其中 104 个空槽，非空槽均引用已定义敌人。 |
| `packages/migrate/baselines/pal/content/items.json` | generated | 已验证 | [执行表第 33 行](../cards/QUALITY-PAL-REIMPORT-1.md#原始输入与作者表) | validateAuthorItems。234 项，作者改 57 项，投掷 36、使用 22，有交集。 |
| `packages/migrate/baselines/pal/content/locale.json` | generated | 已验证 | [执行表第 34 行](../cards/QUALITY-PAL-REIMPORT-1.md#原始输入与作者表) | validateLocale。9690 个基线键，作者新增 29 修改 24，无原键删除。 |
| `packages/migrate/baselines/pal/content/maps/index.json` | generated | 已验证 | [执行表第 35 行](../cards/QUALITY-PAL-REIMPORT-1.md#原始输入与作者表) | validateMapIndex。223 图，按映射取散列和实际供给正文。 |
| `packages/migrate/baselines/pal/content/migration-diagnostics.json` | generated | 已验证 | [执行表第 36 行](../cards/QUALITY-PAL-REIMPORT-1.md#原始输入与作者表) | validateMigrationDiagnostics。版本 1，空诊断数组。 |
| `packages/migrate/baselines/pal/content/poisons.json` | generated | 已验证 | [执行表第 37 行](../cards/QUALITY-PAL-REIMPORT-1.md#原始输入与作者表) | validatePoisons。13 种含编号 137，作者改 3 项的敌方或玩家 tick。 |
| `packages/migrate/baselines/pal/content/scenes/index.json` | generated | 已验证 | [执行表第 38 行](../cards/QUALITY-PAL-REIMPORT-1.md#原始输入与作者表) | validateSceneIndex。294 个有效场景逐项核对索引、文件与正文编号，空哨兵 s294 不入表。 |
| `packages/migrate/baselines/pal/content/scenes/s000.json` | generated | 已验证 | [执行表第 39 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 重伤过场没有事件对象，单阶段由入场驱动并转 s001，不能按空实体删掉。 |
| `packages/migrate/baselines/pal/content/scenes/s001.json` | generated | 已验证 | [执行表第 40 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 与第二间客栈房间共用 map-012，5 个命名落点只在这间定义。 |
| `packages/migrate/baselines/pal/content/scenes/s002.json` | generated | 已验证 | [执行表第 41 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 无命名落点，提取顺序与保存顺序不同，最后是 e40。 |
| `packages/migrate/baselines/pal/content/scenes/s003.json` | generated | 已验证 | [执行表第 42 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 两处多页 e73 和 e74 都要按初始页解析，不能将 24 条自动方案当作全部同时运行。 |
| `packages/migrate/baselines/pal/content/scenes/s004.json` | generated | 已验证 | [执行表第 43 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 渔村共 39 个实体，入口与场景音乐都有作者改动，19 个初始自动绑定。 |
| `packages/migrate/baselines/pal/content/scenes/s005.json` | generated | 已验证 | [执行表第 44 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 码头通向铁匠和木匠两个不同房间，保留 e119 在尾部的存储顺序。 |
| `packages/migrate/baselines/pal/content/scenes/s006.json` | generated | 已验证 | [执行表第 45 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 十里坡 16 个明雷与一条初始自动分属不同入口，e148 改的是返村入口。 |
| `packages/migrate/baselines/pal/content/scenes/s007.json` | generated | 已验证 | [执行表第 46 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 山神庙外有回到本场的跳转，入场方案存在但基线未指定 initial，符合可选合同。 |
| `packages/migrate/baselines/pal/content/scenes/s008.json` | generated | 已验证 | [执行表第 47 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 民居有两条回 s004 的跳转，e176 和 e177 有作者差异。 |
| `packages/migrate/baselines/pal/content/scenes/s009.json` | generated | 已验证 | [执行表第 48 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 另一间民居分别连渔村与码头，不复用前一间的出口。 |
| `packages/migrate/baselines/pal/content/scenes/s010.json` | generated | 已验证 | [执行表第 49 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 两处商店打开和三次满体力判断共存于药店。 |
| `packages/migrate/baselines/pal/content/scenes/s011.json` | generated | 已验证 | [执行表第 50 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 庙内只有两个实体，却含六处帧动画和十七次行为选择。 |
| `packages/migrate/baselines/pal/content/scenes/s012.json` | generated | 已验证 | [执行表第 51 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 两实体分别承载返回码头和铁匠房交互，e197 有修改。 |
| `packages/migrate/baselines/pal/content/scenes/s013.json` | generated | 已验证 | [执行表第 52 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 木匠房有三个实体和四个触发方案，e199 与作者版不同。 |
| `packages/migrate/baselines/pal/content/scenes/s014.json` | generated | 已验证 | [执行表第 53 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 岛上码头四次跳转含本图和两次回市集，三实体均有作者差异。 |
| `packages/migrate/baselines/pal/content/scenes/s015.json` | generated | 已验证 | [执行表第 54 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 四个明雷之外，保留去未破迷宫与已破迷宫两处地址。 |
| `packages/migrate/baselines/pal/content/scenes/s016.json` | generated | 已验证 | [执行表第 55 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | e220 是旧滑行用的隐藏区。ace9d2e50 将演出并入前景，实体由 24 变 23。 |
| `packages/migrate/baselines/pal/content/scenes/s017.json` | generated | 已验证 | [执行表第 56 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 迷宫的 17 条初始自动各有一条循环，54 个乘行指令按原位保留。 |
| `packages/migrate/baselines/pal/content/scenes/s018.json` | generated | 已验证 | [执行表第 57 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 破解后使用 map-025，三处进入桃花林和一处退回入口。 |
| `packages/migrate/baselines/pal/content/scenes/s019.json` | generated | 已验证 | [执行表第 58 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 水月宫外 74 个实体，29 个自动方案初始挂 28 个。 |
| `packages/migrate/baselines/pal/content/scenes/s020.json` | generated | 已验证 | [执行表第 59 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 宫内的 e344 属旧一次性演出，两个返回 s019 的位置分别验证。 |
| `packages/migrate/baselines/pal/content/scenes/s021.json` | generated | 已验证 | [执行表第 60 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 苏州码头的 7 个自动方案初始挂 3 个，只转入 s022。 |
| `packages/migrate/baselines/pal/content/scenes/s022.json` | generated | 已验证 | [执行表第 61 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 第一段苏州城与 s023 共用 map-023，但仅有三个命名入口。 |
| `packages/migrate/baselines/pal/content/scenes/s023.json` | generated | 已验证 | [执行表第 62 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 第二段有六个入口，分别通往两个擂台状态、客栈、店铺和民居。 |
| `packages/migrate/baselines/pal/content/scenes/s024.json` | generated | 已验证 | [执行表第 63 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 民居的四次返城分回 s022 与 s023 两组。 |
| `packages/migrate/baselines/pal/content/scenes/s025.json` | generated | 已验证 | [执行表第 64 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 客栈七个命名入口互异，通两种房间各三次。 |
| `packages/migrate/baselines/pal/content/scenes/s026.json` | generated | 已验证 | [执行表第 65 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 一号房末项 e504 与原事件数组尾不同，初始自动两个。 |
| `packages/migrate/baselines/pal/content/scenes/s027.json` | generated | 已验证 | [执行表第 66 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 二号房 map-037 也有三条回馆路线，但只绑定一个自动方案。 |
| `packages/migrate/baselines/pal/content/scenes/s028.json` | generated | 已验证 | [执行表第 67 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 赌坊能回大厅并进入一号房，保留两处音乐播放和一处停止。 |
| `packages/migrate/baselines/pal/content/scenes/s029.json` | generated | 已验证 | [执行表第 68 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 当铺有两个自动方案但默认只挂一个，选择与商店并存。 |
| `packages/migrate/baselines/pal/content/scenes/s030.json` | generated | 已验证 | [执行表第 69 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 药店同时涉及金钱条件和给钱，十处结束步骤不是十个触发入口。 |
| `packages/migrate/baselines/pal/content/scenes/s031.json` | generated | 已验证 | [执行表第 70 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 武器铺共有三条自动循环，和两次商店入口分属不同通道。 |
| `packages/migrate/baselines/pal/content/scenes/s032.json` | generated | 已验证 | [执行表第 71 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 第一版擂台以 24 个实体承载，23 种自动行为初始挂 16 种。 |
| `packages/migrate/baselines/pal/content/scenes/s033.json` | generated | 已验证 | [执行表第 72 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 第二版擂台独立使用 map-050，只有 e569 和一条到林家堡的跳转。 |
| `packages/migrate/baselines/pal/content/scenes/s034.json` | generated | 已验证 | [执行表第 73 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 林家堡三个外连分别去次版擂台、后院和客房，保留两处命名入口。 |
| `packages/migrate/baselines/pal/content/scenes/s035.json` | generated | 已验证 | [执行表第 74 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 后院五个命名入口与三次前往客房的调用各有身份。 |
| `packages/migrate/baselines/pal/content/scenes/s036.json` | generated | 已验证 | [执行表第 75 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 西厢房的落点行号为负三，反投影坐标合法，不能按无符号值钳制。 |
| `packages/migrate/baselines/pal/content/scenes/s037.json` | generated | 已验证 | [执行表第 76 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 破坏后改用 map-033，三个初始自动与八个已登记方案区分。 |
| `packages/migrate/baselines/pal/content/scenes/s038.json` | generated | 已验证 | [执行表第 77 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 客房三个命名落点各自有坐标，三次回后院均能解析。 |
| `packages/migrate/baselines/pal/content/scenes/s039.json` | generated | 已验证 | [执行表第 78 行](../cards/QUALITY-PAL-REIMPORT-1.md#历史场景合并) | 后山两个命名入口，环境切换两处，出口越过本批指向 s042。 |
| `packages/migrate/baselines/pal/content/shared-scripts.json` | generated | 已验证 | [执行表第 79 行](../cards/QUALITY-PAL-REIMPORT-1.md#原始输入与作者表) | validateAuthorSharedScripts。基线三种环境音，作者保留三者、改一处 body 并加三条共享脚本。 |
| `packages/migrate/baselines/pal/content/shops.json` | generated | 已验证 | [执行表第 80 行](../cards/QUALITY-PAL-REIMPORT-1.md#原始输入与作者表) | validateShops。20 家，只有 7 号作者货单移除末项 255，重导保留该修订。 |
| `packages/migrate/baselines/pal/content/skills.json` | generated | 已验证 | [执行表第 81 行](../cards/QUALITY-PAL-REIMPORT-1.md#原始输入与作者表) | validateSkills。103 技能，78 项有作者变动，四组升级学习表保留。 |
| `packages/migrate/baselines/pal/content/sprites.json` | generated | 已验证 | [执行表第 82 行](../cards/QUALITY-PAL-REIMPORT-1.md#原始输入与作者表) | validateSprites。574 条，作者修改 24 条动作和 1 条布局。 |
| `packages/migrate/baselines/pal/content/stamps.json` | generated | 已验证 | [执行表第 83 行](../cards/QUALITY-PAL-REIMPORT-1.md#原始输入与作者表) | validateStampTemplates。空模板表确实登记且为合法空数组。 |
| `packages/migrate/baselines/pal/content/tilesets.json` | generated | 已验证 | [执行表第 84 行](../cards/QUALITY-PAL-REIMPORT-1.md#原始输入与作者表) | validateTilesets。223 套，地图登记与资产目录可解析。 |
| `packages/migrate/baselines/pal/content/world-variables.json` | generated | 已验证 | [执行表第 85 行](../cards/QUALITY-PAL-REIMPORT-1.md#原始输入与作者表) | validateWorldVariableRegistryV1。当前空对象，启动和校验均使用已登记表。 |
| `packages/migrate/src/current-only-product-boundary.test.ts` | test | 已验证 | [执行表第 89 行](../cards/QUALITY-PAL-REIMPORT-1.md#专测迁移与反控) | 限定现行产品目录与脚本入口，覆盖声明、反向与索引比较、跨行和导出路径。 [编辑器扫描预算与反控](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#编辑器源码扫描的用时)。 |
| `packages/migrate/src/demo-project.test.ts` | test | 已验证 | [执行表第 90 行](../cards/QUALITY-PAL-REIMPORT-1.md#专测迁移与反控) | 从 demo 清单和实际默认入口核场景、技能蓝耗、装备槽、角色外观与初态。 |
| `packages/migrate/src/dialogue-project.test.ts` | test | 已验证 | [执行表第 91 行](../cards/QUALITY-PAL-REIMPORT-1.md#专测迁移与反控) | 按登记的场景、物品、敌人及共享脚本检查对白、奖励提示与开场推进时间。 |
| `packages/migrate/src/pal-assets.ts` | product | 已验证 | [执行表第 93 行](../cards/QUALITY-PAL-REIMPORT-1.md#资源读取和发布) | 按分区读取并验证角色、编号、总量和原始文件，1,934 项共 69,092,169 字节。写入另有前检。 补核见[瓦片输入与跨包校验](../cards/QUALITY-PAL-REIMPORT-1.md#瓦片输入与跨包校验)。 |
| `packages/migrate/src/pal-tileset-assets.ts` | product | 已验证 | [瓦片输入与跨包校验](../cards/QUALITY-PAL-REIMPORT-1.md#瓦片输入与跨包校验) | 汇总器调用。沿用原地图缺口和压缩资源计量，解帧错误原样传递。 |
| `packages/migrate/src/pal-tileset-assets.test.ts` | test | 已验证 | [瓦片输入与跨包校验](../cards/QUALITY-PAL-REIMPORT-1.md#瓦片输入与跨包校验) | 重号、帧内空洞及等量错号分别可检出，核实错误顺序与只读边界。 |
| `packages/migrate/src/pal-store-boundary.pal.test.ts` | test | 已验证 | [执行表第 97 行](../cards/QUALITY-PAL-REIMPORT-1.md#发布约束与角色) | 真实提取货单先核种子表顺序，再查作者物品效果和重导 7 号店。 |
| `packages/migrate/src/pal-store-boundary.test.ts` | test | 已验证 | [执行表第 98 行](../cards/QUALITY-PAL-REIMPORT-1.md#发布约束与角色) | 固定种子和 Store0 奖励两种合同分开，检查条目数、物品、档位、配方及价格。 |
| `packages/migrate/src/shop-author-merge.test.ts` | test | 已验证 | [执行表第 100 行](../cards/QUALITY-PAL-REIMPORT-1.md#发布约束与角色) | 以 validateShops 生成有效输入，合并按数字 id 区分增、删、改和重放，重号专走坏快照。 |
| `packages/migrate/tsconfig.json` | product | 已验证 | [执行表第 101 行](../cards/QUALITY-PAL-REIMPORT-1.md#专测迁移与反控) | 继承仓库严格配置，纳入原先未检查的五个迁移脚本，执行 tsc --noEmit。 |
| `packages/content/src/entity-action-validation.ts` | product | 已验证 | [执行表第 110 行](../cards/QUALITY-PAL-REIMPORT-1.md#打开与保存校验) | 页内只允许四字段，命令另核 wait。 |
| `packages/content/src/growth-limit.ts` | product | 已验证 | [执行表第 111 行](../cards/QUALITY-PAL-REIMPORT-1.md#成长边界) | 单次上界 65535，整数下界由调用者保证。 |
| `packages/content/src/item-equipment-validation.ts` | product | 已验证 | [执行表第 114 行](../cards/QUALITY-PAL-REIMPORT-1.md#打开与保存校验) | 装备九类效果、唯一战斗形象及部位。 |
| `packages/content/src/skill-effect-validation.ts` | product | 已验证 | [执行表第 118 行](../cards/QUALITY-PAL-REIMPORT-1.md#打开与保存校验) | 核效果字段、状态枚举、正分母与召唤偏移。 |
| `packages/migrate/src/__tests__/migration-project-fixture.ts` | test | 已验证 | [执行表第 125 行](../cards/QUALITY-PAL-REIMPORT-1.md#专测迁移与反控) | 项目和外部哨兵分开。 |
| `packages/migrate/src/__tests__/pal-publication-baseline.ts` | test | 已验证 | [执行表第 127 行](../cards/QUALITY-PAL-REIMPORT-1.md#专测迁移与反控) | 提供发布前历史目录与最小有效方案。 |
| `packages/migrate/src/__tests__/pal-publication-sources.ts` | test | 已验证 | [执行表第 128 行](../cards/QUALITY-PAL-REIMPORT-1.md#专测迁移与反控) | 准备原始角色、精灵与提取记录。 |
| `packages/migrate/src/__tests__/production-sources.ts` | test | 已验证 | [执行表第 129 行](../cards/QUALITY-PAL-REIMPORT-1.md#专测迁移与反控) | 遍历现行生产脚本和模块字面量。 |
| `packages/migrate/src/__tests__/registered-project.ts` | test | 已验证 | [执行表第 130 行](../cards/QUALITY-PAL-REIMPORT-1.md#专测迁移与反控) | 由实际清单进入索引并逐项核场景编号。 |
| `packages/migrate/src/migration-snapshot-links.test.ts` | test | 已验证 | [执行表第 139 行](../cards/QUALITY-PAL-REIMPORT-1.md#托管输入归属) | 首读与写前共七个链接场景。 |
| `packages/migrate/src/pal-asset-output.ts` | product | 已验证 | [执行表第 142 行](../cards/QUALITY-PAL-REIMPORT-1.md#资源读取和发布) | 先核目标路径、资产归属与来源完整性。 |
| `packages/migrate/src/pal-asset-roles.ts` | product | 已验证 | [执行表第 143 行](../cards/QUALITY-PAL-REIMPORT-1.md#资源读取和发布) | 启动和声音角色指向固定资源。 |
| `packages/migrate/src/pal-asset-source.ts` | product | 已验证 | [执行表第 144 行](../cards/QUALITY-PAL-REIMPORT-1.md#资源读取和发布) | 路径和内存字节二选一。 |
| `packages/migrate/src/pal-effect-sprites.test.ts` | test | 已验证 | [执行表第 163 行](../cards/QUALITY-PAL-REIMPORT-1.md#资源读取和发布) | 特效双字节头和总量。 |
| `packages/migrate/src/pal-effect-sprites.ts` | product | 已验证 | [执行表第 164 行](../cards/QUALITY-PAL-REIMPORT-1.md#资源读取和发布) | gzip 头、非空 RLE 帧和原盘总量。 |
| `packages/migrate/src/pal-frame-animations.ts` | product | 已验证 | [执行表第 166 行](../cards/QUALITY-PAL-REIMPORT-1.md#资源读取和发布) | 12 段序号及帧下标连续。 |
| `packages/migrate/src/pal-indexed-palette.ts` | product | 已验证 | [执行表第 167 行](../cards/QUALITY-PAL-REIMPORT-1.md#资源读取和发布) | 256 组 RGB 字节。 |
| `packages/migrate/src/pal-publication-build.test.ts` | test | 已验证 | [执行表第 172 行](../cards/QUALITY-PAL-REIMPORT-1.md#专测迁移与反控) | 构建必须生成有效增量，拒绝坏基线。 |
| `packages/migrate/src/pal-publication-validation.test.ts` | test | 已验证 | [执行表第 173 行](../cards/QUALITY-PAL-REIMPORT-1.md#专测迁移与反控) | 在完整合入对象上查缺引用与坏字段。 |
| `packages/migrate/src/pal-sound-files.ts` | product | 已验证 | [执行表第 175 行](../cards/QUALITY-PAL-REIMPORT-1.md#资源读取和发布) | 实物、元数据和清单三向闭合。 |
| `packages/migrate/src/pal-sprite-assets.ts` | product | 已验证 | [执行表第 178 行](../cards/QUALITY-PAL-REIMPORT-1.md#资源读取和发布) | 按角色、敌人和世界三类编号检查来源。 |
| `packages/migrate/src/pal-static-images.ts` | product | 已验证 | [执行表第 181 行](../cards/QUALITY-PAL-REIMPORT-1.md#资源读取和发布) | 逐号对稀疏立绘、角色脸、物品和 52 个背景。 |
| `scripts/quality/rix-build.test.mjs` | test | 已验证 | [执行表第 209 行](../cards/QUALITY-PAL-REIMPORT-1.md#音源重建) | 编译器版本、链接、无效内核、中断及成功。 |
| `packages/migrate/baselines/pal/content/scenes/s040.json` | generated | 保留 | [执行表第 2 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e641 触碰开 team-50，自动通道每 140 毫秒播自身。 |
| `packages/migrate/baselines/pal/content/scenes/s041.json` | generated | 保留 | [执行表第 3 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e671 触碰距离 3，首次改为交互距离 2 后引出 team-45。 |
| `packages/migrate/baselines/pal/content/scenes/s042.json` | generated | 保留 | [执行表第 4 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 入场设夜晚并播放 082。 |
| `packages/migrate/baselines/pal/content/scenes/s043.json` | generated | 保留 | [执行表第 5 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e696 首次触碰后改交互，同为距离 2，后两阶段继续对话。 |
| `packages/migrate/baselines/pal/content/scenes/s044.json` | generated | 保留 | [执行表第 6 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e702 与 e709 同为 team-49，e708 与 e710 同为 team-301。 |
| `packages/migrate/baselines/pal/content/scenes/s045.json` | generated | 保留 | [执行表第 7 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 六个开战脚本之外还有九个明雷配置。 |
| `packages/migrate/baselines/pal/content/scenes/s046.json` | generated | 保留 | [执行表第 8 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 十一块区域加一只交互精灵。 |
| `packages/migrate/baselines/pal/content/scenes/s047.json` | generated | 保留 | [执行表第 9 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 石门 e757 在 (76,47,0) 原有一页，当前另有 open 页，动画用 sprite-255 的 open。 |
| `packages/migrate/baselines/pal/content/scenes/s048.json` | generated | 保留 | [执行表第 10 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 捕鹿陷阱 e797 现行改为选中 e796 的领取页。 |
| `packages/migrate/baselines/pal/content/scenes/s049.json` | generated | 保留 | [执行表第 11 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e814、e815 排在 e842 之后，按原号能逐人还原位置。 |
| `packages/migrate/baselines/pal/content/scenes/s050.json` | generated | 保留 | [执行表第 12 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 骆员外 e844 两次开 9 号货单。 |
| `packages/migrate/baselines/pal/content/scenes/s051.json` | generated | 保留 | [执行表第 13 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 六处返村一次走默认入口，另五次使用命名入口。 |
| `packages/migrate/baselines/pal/content/scenes/s052.json` | generated | 保留 | [执行表第 14 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e897 有两条 8 号店买入和两处 286 号物品，并选择 s053 钩子。 |
| `packages/migrate/baselines/pal/content/scenes/s053.json` | generated | 保留 | [执行表第 15 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e904 播放 055 并选择 s049 的入口方案。 |
| `packages/migrate/baselines/pal/content/scenes/s054.json` | generated | 保留 | [执行表第 16 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 三岔路口的入场音乐为 078。 |
| `packages/migrate/baselines/pal/content/scenes/s055.json` | generated | 保留 | [执行表第 17 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e934、e935 都发起 team-33，在 s053 中分别被引用。 |
| `packages/migrate/baselines/pal/content/scenes/s056.json` | generated | 保留 | [执行表第 18 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e938 与 e941 的 17 处差异均落在 ms，玩法指令种类和计数不变。 |
| `packages/migrate/baselines/pal/content/scenes/s057.json` | generated | 保留 | [执行表第 19 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 入场在 (72,-2,0) 定位，用上一帧做 2160 毫秒渐显，选择 s054/e926 的 legacy-001。 |
| `packages/migrate/baselines/pal/content/scenes/s058.json` | generated | 保留 | [执行表第 20 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e958 有 team-28 和 team-35 两处开战，也给 274 号物品并转入 s057。 |
| `packages/migrate/baselines/pal/content/scenes/s059.json` | generated | 保留 | [执行表第 21 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e1048 与 e1049 同在 (30,-17,0)。 |
| `packages/migrate/baselines/pal/content/scenes/s060.json` | generated | 保留 | [执行表第 22 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 序列经 e1129 后接 e1131、e1133，e1130 未缺失。 |
| `packages/migrate/baselines/pal/content/scenes/s061.json` | generated | 保留 | [执行表第 23 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e1179 使用共享的 environment-sound-three-stage，e1189 给 151 号物品。 |
| `packages/migrate/baselines/pal/content/scenes/s062.json` | generated | 保留 | [执行表第 24 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e1196、e1199、e1203 都发 84 号物品。 |
| `packages/migrate/baselines/pal/content/scenes/s063.json` | generated | 保留 | [执行表第 25 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e1206 的三段环境音方案与 s061/e1179 指向同一共享脚本，宿主位置和进度各自保留。 |
| `packages/migrate/baselines/pal/content/scenes/s064.json` | generated | 保留 | [执行表第 26 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e1219 检查 274 号装备。 |
| `packages/migrate/baselines/pal/content/scenes/s065.json` | generated | 保留 | [执行表第 27 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e1302 启动 team-26，与十九个带明雷配置的实例区分。 |
| `packages/migrate/baselines/pal/content/scenes/s066.json` | generated | 保留 | [执行表第 28 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 同用 map-057，只有 e1336 至 e1338 三人，原各挂自动动作，入场另有一段。 |
| `packages/migrate/baselines/pal/content/scenes/s067.json` | generated | 保留 | [执行表第 29 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e1342 启动 team-34 并使用音乐 033。 |
| `packages/migrate/baselines/pal/content/scenes/s068.json` | generated | 保留 | [执行表第 30 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e1368、e1369 同处第十六行，列号 53、45。 |
| `packages/migrate/baselines/pal/content/scenes/s069.json` | generated | 保留 | [执行表第 31 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e1373 和 e1374 两个时点修改在第 100 行，列号 137、129，不能借用 s068 的地址。 |
| `packages/migrate/baselines/pal/content/scenes/s070.json` | generated | 保留 | [执行表第 32 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 两处物品分别属于 e1386 与 e1387，对应 158 和 154。 |
| `packages/migrate/baselines/pal/content/scenes/s071.json` | generated | 保留 | [执行表第 33 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 回 s068 两次落在 (117,29,0)，另一次指向 1ea3be19 的 (82,-8,0)。 |
| `packages/migrate/baselines/pal/content/scenes/s072.json` | generated | 保留 | [执行表第 34 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e1404、e1405 分别发 100 和 158。 |
| `packages/migrate/baselines/pal/content/scenes/s073.json` | generated | 保留 | [执行表第 35 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 四个明雷与 e1412 的 135 号物品分开，触碰区另有两处。 |
| `packages/migrate/baselines/pal/content/scenes/s074.json` | generated | 保留 | [执行表第 36 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 仅 e1415 发 133 号物品。 |
| `packages/migrate/baselines/pal/content/scenes/s075.json` | generated | 保留 | [执行表第 37 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e1420 和 e1424 同给 101，另三处给 135、99、133，各有独立实体。 |
| `packages/migrate/baselines/pal/content/scenes/s076.json` | generated | 保留 | [执行表第 38 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 入场播 019，e1480 和 e1484 分别给 105 号物品，领取地址不同。 |
| `packages/migrate/baselines/pal/content/scenes/s077.json` | generated | 保留 | [执行表第 39 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 开门后转用 map-024，唯一出口往 s078。 |
| `packages/migrate/baselines/pal/content/scenes/s078.json` | generated | 保留 | [执行表第 40 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 密道两块区域分别通 s077 和 s080，默认位置 (48,18,0)。 |
| `packages/migrate/baselines/pal/content/scenes/s079.json` | generated | 保留 | [执行表第 41 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e1500 在 (88,61,0)，由触碰开始，后续去 s082。 |
| `packages/migrate/baselines/pal/content/scenes/s080.json` | generated | 保留 | [执行表第 42 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 后山的八个明雷与 e1515、e1516 的 99、104 号物品分开。 |
| `packages/migrate/baselines/pal/content/scenes/s081.json` | generated | 保留 | [执行表第 43 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 官府没有命名落点，onEnter 的 default、legacy-001 均有独立 initial。 |
| `packages/migrate/baselines/pal/content/scenes/s082.json` | generated | 保留 | [执行表第 44 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e1563 打开 12 号商店。 |
| `packages/migrate/baselines/pal/content/scenes/s083.json` | generated | 保留 | [执行表第 45 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 城外两处触碰区连接 s080 后山与 s079 城内，另有一位可交互精灵。 |
| `packages/migrate/baselines/pal/content/scenes/s084.json` | generated | 保留 | [执行表第 46 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e1577 两次通 s088，e1609 通 s092。 |
| `packages/migrate/baselines/pal/content/scenes/s085.json` | generated | 保留 | [执行表第 47 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 第一段城墙回 s093 选 a47fa48f，往 s098 有三处命名入口。 |
| `packages/migrate/baselines/pal/content/scenes/s086.json` | generated | 保留 | [执行表第 48 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e1629 发起 team-29，e1630 给 271 号物品，e1631 播 011。 |
| `packages/migrate/baselines/pal/content/scenes/s087.json` | generated | 保留 | [执行表第 49 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 第二段城墙八个明雷，两次跳转皆到 s098，分别使用 00fb282c、7d5b37f8。 |
| `packages/migrate/baselines/pal/content/scenes/s088.json` | generated | 保留 | [执行表第 50 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 初到姬三娘家，两块区域分别去 s084 和 s091，命名落点为 2841960d、f34019d8。 |
| `packages/migrate/baselines/pal/content/scenes/s089.json` | generated | 保留 | [执行表第 51 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e1650 选择 s084 的钩子。 |
| `packages/migrate/baselines/pal/content/scenes/s090.json` | generated | 保留 | [执行表第 52 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 开门后使用 map-120。 |
| `packages/migrate/baselines/pal/content/scenes/s091.json` | generated | 保留 | [执行表第 53 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e1682 有确认、钱数条件和发钱指令。 |
| `packages/migrate/baselines/pal/content/scenes/s092.json` | generated | 保留 | [执行表第 54 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e1688、e1689 都到本图，一个走命名位置。 |
| `packages/migrate/baselines/pal/content/scenes/s093.json` | generated | 保留 | [执行表第 55 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e1749 至 e1756 是四组左右门扇，作者新增打开页。 |
| `packages/migrate/baselines/pal/content/scenes/s094.json` | generated | 保留 | [执行表第 56 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 仓库仅 e1760 返 s082、e1761 返 s093，各有触碰入口。 |
| `packages/migrate/baselines/pal/content/scenes/s095.json` | generated | 保留 | [执行表第 57 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e1762 往 s082，e1763 往 s093。 |
| `packages/migrate/baselines/pal/content/scenes/s096.json` | generated | 保留 | [执行表第 58 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e1772 和 e1774 分别买入 10、11 号店货物。 |
| `packages/migrate/baselines/pal/content/scenes/s097.json` | generated | 保留 | [执行表第 59 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 古董商 e1782 有扣除 271 号物品的指令。 |
| `packages/migrate/baselines/pal/content/scenes/s098.json` | generated | 保留 | [执行表第 60 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 烽火台六个实体都是触碰区。 |
| `packages/migrate/baselines/pal/content/scenes/s099.json` | generated | 保留 | [执行表第 61 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e1794 与 e1795 都进 s084，另有四个可交互精灵。 |
| `packages/migrate/baselines/pal/content/scenes/s100.json` | generated | 保留 | [执行表第 62 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 守卫 e1812 和情报乞丐 e1825 以角色名辅助定位。 |
| `packages/migrate/baselines/pal/content/scenes/s101.json` | generated | 保留 | [执行表第 63 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 两条战斗分别是 e1851 的 team-133 和 e1857 的 team-135，另有十七个明雷。 |
| `packages/migrate/baselines/pal/content/scenes/s102.json` | generated | 保留 | [执行表第 64 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e1882 的确认涉及两处给钱，e1892、e1896 的开战目标分别为 131、132。 |
| `packages/migrate/baselines/pal/content/scenes/s103.json` | generated | 保留 | [执行表第 65 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e1908 切换 s101 入口方案并开 team-36。 |
| `packages/migrate/baselines/pal/content/scenes/s104.json` | generated | 保留 | [执行表第 66 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e1927 分别可去 s106 和 s109，不能用栈道地图号判断目的场景。 |
| `packages/migrate/baselines/pal/content/scenes/s105.json` | generated | 保留 | [执行表第 67 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 四块触碰区中 e1964 至 s102、e1965 至 s084，e1966 和 e1967 都至 s113。 |
| `packages/migrate/baselines/pal/content/scenes/s106.json` | generated | 保留 | [执行表第 68 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 石长老自动战 team-37 前按原盘 0x75 的 5、6、5 排列阿奴、盖罗娇、阿奴。 |
| `packages/migrate/baselines/pal/content/scenes/s107.json` | generated | 保留 | [执行表第 69 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e1990 可转入 s106、s109，e1991 去 s112。 |
| `packages/migrate/baselines/pal/content/scenes/s108.json` | generated | 保留 | [执行表第 70 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e2002 的金钱交互涉及七处给钱。 |
| `packages/migrate/baselines/pal/content/scenes/s109.json` | generated | 保留 | [执行表第 71 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 栈道第二状态 e2039 定位 (99,44,0)，并组成月如、逍遥双人队。 |
| `packages/migrate/baselines/pal/content/scenes/s110.json` | generated | 保留 | [执行表第 72 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e2055 仍分赴 s106、s109。 |
| `packages/migrate/baselines/pal/content/scenes/s111.json` | generated | 保留 | [执行表第 73 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e2071 先定位 (97,17,0) 再往 s100，e2084 去 s112，e2085 为糖葫芦小贩。 |
| `packages/migrate/baselines/pal/content/scenes/s112.json` | generated | 保留 | [执行表第 74 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 同为 map-103，第二状态改用 (78,54,0) 为入口。 |
| `packages/migrate/baselines/pal/content/scenes/s113.json` | generated | 保留 | [执行表第 75 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e2111 和 e2112 都回 s105，一个不指定命名入口，另一个指定。 |
| `packages/migrate/baselines/pal/content/scenes/s114.json` | generated | 保留 | [执行表第 76 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e2122、e2123 对应 s118 和 s100。 |
| `packages/migrate/baselines/pal/content/scenes/s115.json` | generated | 保留 | [执行表第 77 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e2135 两处通 s118 的 eadf9785，历史只有一处显式标 15635，当前两处均已标明。 |
| `packages/migrate/baselines/pal/content/scenes/s116.json` | generated | 保留 | [执行表第 78 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 回廊 e2148 去花园，e2149 回 s115，另有一只交互精灵。 |
| `packages/migrate/baselines/pal/content/scenes/s117.json` | generated | 保留 | [执行表第 79 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 入场脚本涉及 team-38、月如组队和选择 s124 方案。 |
| `packages/migrate/baselines/pal/content/scenes/s118.json` | generated | 保留 | [执行表第 80 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e2163 可进用餐前后的厨房，e2165 确认后给 288。 |
| `packages/migrate/baselines/pal/content/scenes/s119.json` | generated | 保留 | [执行表第 81 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e2186 持 83、81 两处给物品，e2187 给 82，e2188 操作金钱。 |
| `packages/migrate/baselines/pal/content/scenes/s120.json` | generated | 保留 | [执行表第 82 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 入场调为月如单人，先定位 (51,14,0)，可转 s121。 |
| `packages/migrate/baselines/pal/content/scenes/s121.json` | generated | 保留 | [执行表第 83 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 用餐后入口有体力和真气操作，定位 (50,15,0)，组队为月如、逍遥。 |
| `packages/migrate/baselines/pal/content/scenes/s122.json` | generated | 保留 | [执行表第 84 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e2200 与 e2201 在本图分别去 63cadda8 和 6171ccf4，属于有效的图内换位。 |
| `packages/migrate/baselines/pal/content/scenes/s123.json` | generated | 保留 | [执行表第 85 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e2203 先定位 (51,6,0) 再返 s122。 |
| `packages/migrate/baselines/pal/content/scenes/s124.json` | generated | 保留 | [执行表第 86 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e2208 有月如单人与双人组队，选择 s123 钩子。 |
| `packages/migrate/baselines/pal/content/scenes/s125.json` | generated | 保留 | [执行表第 87 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 卧室第二状态以 (63,9,0) 入场，仅有两个实体，e2213 返 s123。 |
| `packages/migrate/baselines/pal/content/scenes/s126.json` | generated | 保留 | [执行表第 88 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 卧室第三状态以 (60,9,0) 入场，月如和逍遥重组，选择 s108 钩子。 |
| `packages/migrate/baselines/pal/content/scenes/s127.json` | generated | 保留 | [执行表第 89 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 酒馆老板 e2224 有确认、金钱和 86 号物品。 |
| `packages/migrate/baselines/pal/content/scenes/s128.json` | generated | 保留 | [执行表第 90 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e2245 关联 20 号店，并有两条选择 s119 钩子再转去二层的路径。 |
| `packages/migrate/baselines/pal/content/scenes/s129.json` | generated | 保留 | [执行表第 91 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e2256 组月如单人，e2257 再调双人并定位 (72,9,0)。 |
| `packages/migrate/baselines/pal/content/scenes/s130.json` | generated | 保留 | [执行表第 92 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e2260 返 s100，e2261 上 s131。 |
| `packages/migrate/baselines/pal/content/scenes/s131.json` | generated | 保留 | [执行表第 93 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e2283 至 e2291 各自通 s132 客房。 |
| `packages/migrate/baselines/pal/content/scenes/s132.json` | generated | 保留 | [执行表第 94 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e2295 至 e2303 皆回 s131。 |
| `packages/migrate/baselines/pal/content/scenes/s133.json` | generated | 保留 | [执行表第 95 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e2314 返回 s131，入口先定位 (106,35,0)。 |
| `packages/migrate/baselines/pal/content/scenes/s134.json` | generated | 保留 | [执行表第 96 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e2317 出房，e2318 选择 s131 钩子，e2319 才负责驱赶闯入者。 |
| `packages/migrate/baselines/pal/content/scenes/s135.json` | generated | 保留 | [执行表第 97 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | 武器铺 e2323 只查 13 号货单，e2322 回 s100。 |
| `packages/migrate/baselines/pal/content/scenes/s136.json` | generated | 保留 | [执行表第 98 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e2328 位于 (57,12,0)，交互与自动均挂 default 通道各自的方案。 |
| `packages/migrate/baselines/pal/content/scenes/s137.json` | generated | 保留 | [执行表第 99 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e2335 排在 e2334 前，给 255 号物品。 |
| `packages/migrate/baselines/pal/content/scenes/s138.json` | generated | 保留 | [执行表第 100 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e2341 发起 team-42，双人改成单人后前往 s140。 |
| `packages/migrate/baselines/pal/content/scenes/s139.json` | generated | 保留 | [执行表第 101 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s040-至-s139) | e2346 启动 team-43，和十个明雷分开。 |
| `packages/migrate/baselines/pal/content/scenes/s140.json` | generated | 保留 | [执行表第 102 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 入场先传到本图 (125,41,0)，外跳有 s141、s142、s155 三处。 |
| `packages/migrate/baselines/pal/content/scenes/s141.json` | generated | 保留 | [执行表第 103 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 设暖色环境后有回 s140 的跳转，来源 22263。 |
| `packages/migrate/baselines/pal/content/scenes/s142.json` | generated | 保留 | [执行表第 104 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 暖色环境、镜头及选择行为由入场负责，转去 s143。 |
| `packages/migrate/baselines/pal/content/scenes/s143.json` | generated | 保留 | [执行表第 105 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 五个精灵没有初始自动行为，入场流程有镜头调整和回 s140。 |
| `packages/migrate/baselines/pal/content/scenes/s144.json` | generated | 保留 | [执行表第 106 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e2390 至 e2396 分别挑战 team-305 至 team-311，均有战败读档。 |
| `packages/migrate/baselines/pal/content/scenes/s145.json` | generated | 保留 | [执行表第 107 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e2397 去 s168 的 3a1378ca，e2399 切单人后有去 s169 的动作。 |
| `packages/migrate/baselines/pal/content/scenes/s146.json` | generated | 保留 | [执行表第 108 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e2404 触碰后先关闭自己，显示 e2405，微移队伍并对白，末尾关闭 e2405。 |
| `packages/migrate/baselines/pal/content/scenes/s147.json` | generated | 保留 | [执行表第 109 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e2407 同时有 186 号物品和 team-163，e2406 指向 s167。 |
| `packages/migrate/baselines/pal/content/scenes/s148.json` | generated | 保留 | [执行表第 110 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e2433 有确认、传送到 (121,62,0) 和 team-293，e2427 前往 s154。 |
| `packages/migrate/baselines/pal/content/scenes/s149.json` | generated | 保留 | [执行表第 111 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 指令到 s150 未指定入口，目标默认位置由 (96,32) 改为 (68,-2)，两端各按本侧解析。 |
| `packages/migrate/baselines/pal/content/scenes/s150.json` | generated | 保留 | [执行表第 112 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 现行入口 (68,-2,0) 与入场传送点一致，出口到 s151。 |
| `packages/migrate/baselines/pal/content/scenes/s151.json` | generated | 保留 | [执行表第 113 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 入场播放 015，传到 (155,53,0)，有扣除 290 号物品及转到 s173。 |
| `packages/migrate/baselines/pal/content/scenes/s152.json` | generated | 保留 | [执行表第 114 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e2473 到 s168 的 3a1378ca，e2474 到 s144，跨场景目标 s168/e2804 存在。 |
| `packages/migrate/baselines/pal/content/scenes/s153.json` | generated | 保留 | [执行表第 115 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 同一底图中队伍先设逍遥单人，有去 s152 的指令。 |
| `packages/migrate/baselines/pal/content/scenes/s154.json` | generated | 保留 | [执行表第 116 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e2490 回 s148 的 df122ed6，e2491 往 s156，e2493 给 290 号物品。 |
| `packages/migrate/baselines/pal/content/scenes/s155.json` | generated | 保留 | [执行表第 117 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e2520 接 s157 的命名入口，入场传送至 (132,68,0)，设逍遥与月如。 |
| `packages/migrate/baselines/pal/content/scenes/s156.json` | generated | 保留 | [执行表第 118 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 入场播 078 并定位 (117,97,0)，调层后转 s168 的 fb4b0ac1。 |
| `packages/migrate/baselines/pal/content/scenes/s157.json` | generated | 保留 | [执行表第 119 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e2640 到 s155 的 a07b6b62，e2641 到 s159 的 61787b42。 |
| `packages/migrate/baselines/pal/content/scenes/s158.json` | generated | 保留 | [执行表第 120 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e2645 的 legacy-001 在 initial 与 after-checkpoint 都指定 s161 的 (123,94,0)。 |
| `packages/migrate/baselines/pal/content/scenes/s159.json` | generated | 保留 | [执行表第 121 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e2650 切换 s158 方案，另有 s158/e2645 和 s160/e2678 跨场景地址。 |
| `packages/migrate/baselines/pal/content/scenes/s160.json` | generated | 保留 | [执行表第 122 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e2676 在 (110,68,0) 给 274 号物品，跨图还指向 s159/e2650 与 e2651。 |
| `packages/migrate/baselines/pal/content/scenes/s161.json` | generated | 保留 | [执行表第 123 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e2686 去 s162 的 68813cfb，入场播放 069。 |
| `packages/migrate/baselines/pal/content/scenes/s162.json` | generated | 保留 | [执行表第 124 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e2697、e2698 前往 s161、s163 的 0bc48581 和 215c36f2。 |
| `packages/migrate/baselines/pal/content/scenes/s163.json` | generated | 保留 | [执行表第 125 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e2704 去 s162 的 77eff375，e2705 调整队伍为逍遥单人后往 s164。 |
| `packages/migrate/baselines/pal/content/scenes/s164.json` | generated | 保留 | [执行表第 126 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 无实体但完整入场含三段镜头平移，先在 (152,86) 后到 (52,-14)，最后转 s146。 |
| `packages/migrate/baselines/pal/content/scenes/s165.json` | generated | 保留 | [执行表第 127 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e2709 前往 s166 的 7978d557。 |
| `packages/migrate/baselines/pal/content/scenes/s166.json` | generated | 保留 | [执行表第 128 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e2739 去 s147 的 bd6db66c，e2741 是 team-183。 |
| `packages/migrate/baselines/pal/content/scenes/s167.json` | generated | 保留 | [执行表第 129 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e2772 返回 s148 的 d0470863，e2799 发 219 号物品。 |
| `packages/migrate/baselines/pal/content/scenes/s168.json` | generated | 保留 | [执行表第 130 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e2804 在 (83,4,0) 以触碰触发，默认去 s145，legacy-001 指向 s152 的 88dd3d84。 |
| `packages/migrate/baselines/pal/content/scenes/s169.json` | generated | 保留 | [执行表第 131 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 暖色入场含 s170 与 s145 两条跳转，后者还涉及选择目标入场方案。 |
| `packages/migrate/baselines/pal/content/scenes/s170.json` | generated | 保留 | [执行表第 132 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 单个精灵，入场先传至 (123,55,0)，离开时去 s171。 |
| `packages/migrate/baselines/pal/content/scenes/s171.json` | generated | 保留 | [执行表第 133 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 入口 (91,36,0)，入场换角色精灵，后续跳至 s169。 |
| `packages/migrate/baselines/pal/content/scenes/s172.json` | generated | 保留 | [执行表第 134 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e2854 转 s176，e2862 扣 152 号物品并改 s174 的入场选择。 |
| `packages/migrate/baselines/pal/content/scenes/s173.json` | generated | 保留 | [执行表第 135 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 入场播 028，卸装两次并定位到 (38,8,0)，接 s174。 |
| `packages/migrate/baselines/pal/content/scenes/s174.json` | generated | 保留 | [执行表第 136 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e2875 标签为老婆婆，含扣除 275 和 276 号物品、进入 s172。 |
| `packages/migrate/baselines/pal/content/scenes/s175.json` | generated | 保留 | [执行表第 137 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e2887 至 e2891 各向 s191，另外两条外跳通 s180、s190。 |
| `packages/migrate/baselines/pal/content/scenes/s176.json` | generated | 保留 | [执行表第 138 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e2916 两次指定 s174 的 a24f707b，另有去 s172 的默认入口。 |
| `packages/migrate/baselines/pal/content/scenes/s177.json` | generated | 保留 | [执行表第 139 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 入场定位 (88,0,0)，选择 e2945 的行为，后转 s174。 |
| `packages/migrate/baselines/pal/content/scenes/s178.json` | generated | 保留 | [执行表第 140 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e2947 去 s186 的 8ccb2847。 |
| `packages/migrate/baselines/pal/content/scenes/s179.json` | generated | 保留 | [执行表第 141 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e2954 两个目的为 s202 与 s228，传送钩子另回 s176。 |
| `packages/migrate/baselines/pal/content/scenes/s180.json` | generated | 保留 | [执行表第 142 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e2960 既能到 s182 的 243fccba 也能转 s175。 |
| `packages/migrate/baselines/pal/content/scenes/s181.json` | generated | 保留 | [执行表第 143 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e2979 发起 team-221，有发放 261 号物品和转 s183 的流程。 |
| `packages/migrate/baselines/pal/content/scenes/s182.json` | generated | 保留 | [执行表第 144 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 入场选择 s180/e2960 的行为，还有回本图 243fccba 的指令。 |
| `packages/migrate/baselines/pal/content/scenes/s183.json` | generated | 保留 | [执行表第 145 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 入场播 056、设逍遥单人并定位 (113,48,0)，给 269 号物品后转 s182。 |
| `packages/migrate/baselines/pal/content/scenes/s184.json` | generated | 保留 | [执行表第 146 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e3010 去 s187，e3011 去 s188，传送回本图 c3d9cc61。 |
| `packages/migrate/baselines/pal/content/scenes/s185.json` | generated | 保留 | [执行表第 147 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e3043 连 s192，e3115 负责 team-203、263 号物品与 s188 跳转。 |
| `packages/migrate/baselines/pal/content/scenes/s186.json` | generated | 保留 | [执行表第 148 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e3133 旧版去 s180 后在本段单独传送，作者把 (158,54,0) 交给跳转本身。 |
| `packages/migrate/baselines/pal/content/scenes/s187.json` | generated | 保留 | [执行表第 149 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e3150 回 s186 的 f36f5828，e3151 去 s184 的 a4a0dbe4。 |
| `packages/migrate/baselines/pal/content/scenes/s188.json` | generated | 保留 | [执行表第 150 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 先设阿奴和逍遥，再有全队复活与体力真气调整。 |
| `packages/migrate/baselines/pal/content/scenes/s189.json` | generated | 保留 | [执行表第 151 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e3160、e3161 同去 s180，一处走默认，另一处选 5782dc3e。 |
| `packages/migrate/baselines/pal/content/scenes/s190.json` | generated | 保留 | [执行表第 152 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e3195 去 s181，e3196 回 s175 的 f3ba39e0。 |
| `packages/migrate/baselines/pal/content/scenes/s191.json` | generated | 保留 | [执行表第 153 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 前五个区域回 s175，e3217 走默认，其余四处各有命名落点。 |
| `packages/migrate/baselines/pal/content/scenes/s192.json` | generated | 保留 | [执行表第 154 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e3244 往 s186 的 f87102e1，e3245 和 e3246 分别定位到 (133,51)、(137,55)。 |
| `packages/migrate/baselines/pal/content/scenes/s193.json` | generated | 保留 | [执行表第 155 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 暖色入场设逍遥一人，在 (81,10,0) 展开，随后去 s194。 |
| `packages/migrate/baselines/pal/content/scenes/s194.json` | generated | 保留 | [执行表第 156 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 在 (73,-17,0) 进入，e3333 朝左调到第 0 帧，对白后再转向，接 s195。 |
| `packages/migrate/baselines/pal/content/scenes/s195.json` | generated | 保留 | [执行表第 157 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 夜间入场定位 (76,10,0)，开启 e3338，切换昼夜后去 s196。 |
| `packages/migrate/baselines/pal/content/scenes/s196.json` | generated | 保留 | [执行表第 158 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 在上一幅画面过渡前准备 (92,36,0)，入场指向 s197。 |
| `packages/migrate/baselines/pal/content/scenes/s197.json` | generated | 保留 | [执行表第 159 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 客房定位 (46,14,0)，e3345 向下取第 2 帧后有对白，接 s198。 |
| `packages/migrate/baselines/pal/content/scenes/s198.json` | generated | 保留 | [执行表第 160 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 准备定位 (121,97,0)，对白后 e3347 朝上，离开去 s199。 |
| `packages/migrate/baselines/pal/content/scenes/s199.json` | generated | 保留 | [执行表第 161 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 传送 (79,-26,0)，两段对白后停音乐并淡出 2400 毫秒，切日间再到 s174。 |
| `packages/migrate/baselines/pal/content/scenes/s200.json` | generated | 保留 | [执行表第 162 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 准备段设暖色、定位 (80,24,0)、播放 059，等待后开启 e3351。 |
| `packages/migrate/baselines/pal/content/scenes/s201.json` | generated | 保留 | [执行表第 163 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e3353 调 team-224，先后有 266、276 号物品和两次改队，包含 s205/e3445 等跨图目标。 |
| `packages/migrate/baselines/pal/content/scenes/s202.json` | generated | 保留 | [执行表第 164 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e3382 至 e3384 各去 s179、s206、s214，e3392 按队伍成员分支。 |
| `packages/migrate/baselines/pal/content/scenes/s203.json` | generated | 保留 | [执行表第 165 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e3404 涉及 s206/e3458，既有阿奴与逍遥组队，也有逍遥单人和跳到 s200。 |
| `packages/migrate/baselines/pal/content/scenes/s204.json` | generated | 保留 | [执行表第 166 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e3431 在 (108,55,0)，触碰距离 1。 |
| `packages/migrate/baselines/pal/content/scenes/s205.json` | generated | 保留 | [执行表第 167 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e3439 出 s206，e3440 到 s210。 |
| `packages/migrate/baselines/pal/content/scenes/s206.json` | generated | 保留 | [执行表第 168 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e3462 至 e3469 各有去 s207 的入口，e3486 触发 team-240。 |
| `packages/migrate/baselines/pal/content/scenes/s207.json` | generated | 保留 | [执行表第 169 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e3503 对话后开启 16 号商店，自动动作另挂。 |
| `packages/migrate/baselines/pal/content/scenes/s208.json` | generated | 保留 | [执行表第 170 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e3546 去 s206 的 b98b6cc4，其余五个门分别选 s209 落点。 |
| `packages/migrate/baselines/pal/content/scenes/s209.json` | generated | 保留 | [执行表第 171 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e3569 用 sell 并带 0，运行时不查货架。 |
| `packages/migrate/baselines/pal/content/scenes/s210.json` | generated | 保留 | [执行表第 172 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 唯一触碰 e3579 在 (56,-2,0)，距离 1，去 s205 的 7dbdabd8。 |
| `packages/migrate/baselines/pal/content/scenes/s211.json` | generated | 保留 | [执行表第 173 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e3580 去 s206 的 f3059df9，e3581 去 s203 的 4f2265cb，入场播 055。 |
| `packages/migrate/baselines/pal/content/scenes/s212.json` | generated | 保留 | [执行表第 174 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 入场设置波动 2、推进 0，播 083。 |
| `packages/migrate/baselines/pal/content/scenes/s213.json` | generated | 保留 | [执行表第 175 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e3606 默认交互给 294 号物品，另有芦苇漂两岸往返方案，e3607 是放置区。 |
| `packages/migrate/baselines/pal/content/scenes/s214.json` | generated | 保留 | [执行表第 176 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e3645 指向 s215，e3646 可选 s202 的 5795de6b 或 s228 的 f27ceb1b。 |
| `packages/migrate/baselines/pal/content/scenes/s215.json` | generated | 保留 | [执行表第 177 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e3657 的 team-223 包含换队与跨图处理，外部地址有 s172/e2861 与 e2865。 |
| `packages/migrate/baselines/pal/content/scenes/s216.json` | generated | 保留 | [执行表第 178 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e3671 至 e3674 往 s217，首条默认，另三条指定入口。 |
| `packages/migrate/baselines/pal/content/scenes/s217.json` | generated | 保留 | [执行表第 179 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e3687、e3688 去 s216，e3689 至 e3692 各取 s218 入口。 |
| `packages/migrate/baselines/pal/content/scenes/s218.json` | generated | 保留 | [执行表第 180 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 前两处出路去 s217，e3714 至 e3716 接 s219。 |
| `packages/migrate/baselines/pal/content/scenes/s219.json` | generated | 保留 | [执行表第 181 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e3734、e3735 向 s218，e3736 向 s220，e3748 给 268 号物品。 |
| `packages/migrate/baselines/pal/content/scenes/s220.json` | generated | 保留 | [执行表第 182 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e3784、e3785 同去 s222，e3786 回 s219。 |
| `packages/migrate/baselines/pal/content/scenes/s221.json` | generated | 保留 | [执行表第 183 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e3822 回本图默认点，e3823 回本图 c8faa592，e3824 转 s225 的 01bd35fb。 |
| `packages/migrate/baselines/pal/content/scenes/s222.json` | generated | 保留 | [执行表第 184 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e3827 回 s220，e3828 至 e3830 去 s223。 |
| `packages/migrate/baselines/pal/content/scenes/s223.json` | generated | 保留 | [执行表第 185 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e3871 往 s224，e3872、e3873 回 s222，e3874 去 s221。 |
| `packages/migrate/baselines/pal/content/scenes/s224.json` | generated | 保留 | [执行表第 186 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e3921 接 s223，传送通 s215。 |
| `packages/migrate/baselines/pal/content/scenes/s225.json` | generated | 保留 | [执行表第 187 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e3949 由 (118,32,0) 前往 s226。 |
| `packages/migrate/baselines/pal/content/scenes/s226.json` | generated | 保留 | [执行表第 188 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e3965 出 s213。 |
| `packages/migrate/baselines/pal/content/scenes/s227.json` | generated | 保留 | [执行表第 189 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 入场 067，逍遥单人，两个去向为 s230 和 s231。 |
| `packages/migrate/baselines/pal/content/scenes/s228.json` | generated | 保留 | [执行表第 190 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e4016、e4017 去 s229、s214，十二次脚本开战各有战败读档。 |
| `packages/migrate/baselines/pal/content/scenes/s229.json` | generated | 保留 | [执行表第 191 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e4060 至 e4063 分往城外、汉族区、族长大厅与神庙外，e4072 接 s242。 |
| `packages/migrate/baselines/pal/content/scenes/s230.json` | generated | 保留 | [执行表第 192 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 入场定位 (70,-26,0)，当前底图 map-162，另行覆盖为 map-164，随后前往 s243。 |
| `packages/migrate/baselines/pal/content/scenes/s231.json` | generated | 保留 | [执行表第 193 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 入场发放 260、263 至 267，播放 084，编队灵儿、逍遥、阿奴，去 s291。 |
| `packages/migrate/baselines/pal/content/scenes/s232.json` | generated | 保留 | [执行表第 194 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e4169 回 s229，e4170 去 s234，入场在 (97,62,0)。 |
| `packages/migrate/baselines/pal/content/scenes/s233.json` | generated | 保留 | [执行表第 195 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 入场给 260、234、195 号物品，选择 s234/e4212 行为，后三人编队进入 s234。 |
| `packages/migrate/baselines/pal/content/scenes/s234.json` | generated | 保留 | [执行表第 196 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e4212 标为白苗族长，e4222 在 (84,7,0) 触碰去 s233。 |
| `packages/migrate/baselines/pal/content/scenes/s235.json` | generated | 保留 | [执行表第 197 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 唯一触碰 e4224 前往 s242 的 78528a85，传送回 s229 的 a43472f4。 |
| `packages/migrate/baselines/pal/content/scenes/s236.json` | generated | 保留 | [执行表第 198 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e4225 去 s229，e4226 去 s240，另有两条队伍定位。 |
| `packages/migrate/baselines/pal/content/scenes/s237.json` | generated | 保留 | [执行表第 199 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | 八个区域返回 s229。 |
| `packages/migrate/baselines/pal/content/scenes/s238.json` | generated | 保留 | [执行表第 200 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e4250 去 s229，e4251 至 e4255 进 s239 的不同入口。 |
| `packages/migrate/baselines/pal/content/scenes/s239.json` | generated | 保留 | [执行表第 201 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s140-至-s239) | e4273 至 e4277 各回 s238，首尾分别为 06f0c296、9b7c1663。 |
| `packages/migrate/baselines/pal/content/scenes/s240.json` | generated | 保留 | [执行表第 202 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4278 触碰去 s236 的 71b55a72，来源 31818。 |
| `packages/migrate/baselines/pal/content/scenes/s241.json` | generated | 保留 | [执行表第 203 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4279 接 s234 的 f13f2230，e4280 开始的七个交互保留对白。 |
| `packages/migrate/baselines/pal/content/scenes/s242.json` | generated | 保留 | [执行表第 204 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4293 到 s235 的 17bef2f4，e4294 去 s229 的 a43472f4。 |
| `packages/migrate/baselines/pal/content/scenes/s243.json` | generated | 保留 | [执行表第 205 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | 入场传到 (152,64,0)，地图覆盖为 map-165，随后去 s244。 |
| `packages/migrate/baselines/pal/content/scenes/s244.json` | generated | 保留 | [执行表第 206 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | 雨季地图从 (102,60,0) 起，入场平移镜头、淡变后接 s245。 |
| `packages/migrate/baselines/pal/content/scenes/s245.json` | generated | 保留 | [执行表第 207 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | 入场先到 (85,7,0)，含 008 帧动画和成组写状态，再到 (87,35,0) 并转 s227。 |
| `packages/migrate/baselines/pal/content/scenes/s246.json` | generated | 保留 | [执行表第 208 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4350 涉及 team-102 和 team-113，中间有 (149,74,0) 传送，e4364 通 s254。 |
| `packages/migrate/baselines/pal/content/scenes/s247.json` | generated | 保留 | [执行表第 209 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4367 涉及 s262/e4568 行为选择、检查和扣除 195 号物品，再去 s253。 |
| `packages/migrate/baselines/pal/content/scenes/s248.json` | generated | 保留 | [执行表第 210 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4370 到 s255 的 a853ee65，e4371 去 s254 的 87fd4b3e。 |
| `packages/migrate/baselines/pal/content/scenes/s249.json` | generated | 保留 | [执行表第 211 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4400 在 (82,-8,0)，原去 s260 的 d1feffd2，现行指向 palace-isolated-room。 |
| `packages/migrate/baselines/pal/content/scenes/s250.json` | generated | 保留 | [执行表第 212 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4408 转 s252，e4409 发起 team-315，e4411 设巫后单人再去 s251。 |
| `packages/migrate/baselines/pal/content/scenes/s251.json` | generated | 保留 | [执行表第 213 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | 本图没有直接跳转。 |
| `packages/migrate/baselines/pal/content/scenes/s252.json` | generated | 保留 | [执行表第 214 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4439 接 s250，入场设巫后、逍遥并传到 (34,13,0)，设置波动、播放 082。 |
| `packages/migrate/baselines/pal/content/scenes/s253.json` | generated | 保留 | [执行表第 215 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | 地牢入口在 (112,24,0)，入场设逍遥、巫后，e4463 中播 026 并转 s252。 |
| `packages/migrate/baselines/pal/content/scenes/s254.json` | generated | 保留 | [执行表第 216 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4465 前往 s248 的 c6857a9d，余下十六个精灵各有交互。 |
| `packages/migrate/baselines/pal/content/scenes/s255.json` | generated | 保留 | [执行表第 217 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4482 回 s248，e4483、e4484 去 s258、s259。 |
| `packages/migrate/baselines/pal/content/scenes/s256.json` | generated | 保留 | [执行表第 218 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4530 通地牢 s247 的 1b83aef1，e4531 交互范围 2 且还挂自动。 |
| `packages/migrate/baselines/pal/content/scenes/s257.json` | generated | 保留 | [执行表第 219 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4549 返回 s255 的 933346f1，e4550 走到 s249。 |
| `packages/migrate/baselines/pal/content/scenes/s258.json` | generated | 保留 | [执行表第 220 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | 单一区域 e4551 接 s255 的 3b16db2f。 |
| `packages/migrate/baselines/pal/content/scenes/s259.json` | generated | 保留 | [执行表第 221 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | 单一区域 e4552 接 s255 的 395b97ab。 |
| `packages/migrate/baselines/pal/content/scenes/s260.json` | generated | 保留 | [执行表第 222 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4557 在 (80,25,0)，由 s249 的 dd37b135 改接 palace-upper-return。 |
| `packages/migrate/baselines/pal/content/scenes/s261.json` | generated | 保留 | [执行表第 223 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4561 去 s249，e4562 和 e4563 分别到 s262、s264。 |
| `packages/migrate/baselines/pal/content/scenes/s262.json` | generated | 保留 | [执行表第 224 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4568 位于 (140,50,0)，默认触碰提示并推开队伍，另有指引天蛇杖的方案。 |
| `packages/migrate/baselines/pal/content/scenes/s263.json` | generated | 保留 | [执行表第 225 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4586 返回 s262，e4587、e4588 都去 s265，传送另回 s261。 |
| `packages/migrate/baselines/pal/content/scenes/s264.json` | generated | 保留 | [执行表第 226 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | 触碰 e4606 和传送都去 s261，分别取 4efc45cd、c906a860。 |
| `packages/migrate/baselines/pal/content/scenes/s265.json` | generated | 保留 | [执行表第 227 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4648 先关闭自身和 s262/e4568，再给 195 号物品及对白。 |
| `packages/migrate/baselines/pal/content/scenes/s266.json` | generated | 保留 | [执行表第 228 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4662 扣 166 并给 265，选择 s203 方案并转入。 |
| `packages/migrate/baselines/pal/content/scenes/s267.json` | generated | 保留 | [执行表第 229 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | 入场定位 (85,63,0)，e4663 往 s273，e4664 往 s269，e4665 往 s270。 |
| `packages/migrate/baselines/pal/content/scenes/s268.json` | generated | 保留 | [执行表第 230 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4673 给 292 号物品，流程和入场都能选 s273 方案并跳转。 |
| `packages/migrate/baselines/pal/content/scenes/s269.json` | generated | 保留 | [执行表第 231 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4679 去 s266 的默认位置，e4680 去 s267 的 7e89c7ae。 |
| `packages/migrate/baselines/pal/content/scenes/s270.json` | generated | 保留 | [执行表第 232 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4697 至 e4702 六条去 s271，一条默认、五条命名。 |
| `packages/migrate/baselines/pal/content/scenes/s271.json` | generated | 保留 | [执行表第 233 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | 六条返回 s270 的门中 e4707 用 509a5c3a，e4712 用 4f7ccb2f。 |
| `packages/migrate/baselines/pal/content/scenes/s272.json` | generated | 保留 | [执行表第 234 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4713 至 e4715 回 s267，分别用 f8194a1c、a1f663ec 和 41067b76。 |
| `packages/migrate/baselines/pal/content/scenes/s273.json` | generated | 保留 | [执行表第 235 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4724 历史有直接去 s268 的动作，现行改为安排 s268/e4673 的触发和入场方案。 |
| `packages/migrate/baselines/pal/content/scenes/s274.json` | generated | 保留 | [执行表第 236 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4730 回 s273 的 57d9d096，所在房间默认入口 (124,21,0)。 |
| `packages/migrate/baselines/pal/content/scenes/s275.json` | generated | 保留 | [执行表第 237 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4731 接 s273 的 73511ebc，e4732 对话后开 2 号商店。 |
| `packages/migrate/baselines/pal/content/scenes/s276.json` | generated | 保留 | [执行表第 238 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4733 去 s273 的 9cf146c6，e4734 交互距离 2，另挂循环。 |
| `packages/migrate/baselines/pal/content/scenes/s277.json` | generated | 保留 | [执行表第 239 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | 入场定位 (122,69,0)，e4735 回 s281 的 bba6fc1a。 |
| `packages/migrate/baselines/pal/content/scenes/s278.json` | generated | 保留 | [执行表第 240 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4742 的流程含 team-289，跨图目标有 s281/e4798、e4800 和 s285/e4808。 |
| `packages/migrate/baselines/pal/content/scenes/s279.json` | generated | 保留 | [执行表第 241 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | 入场播 032，e4750 往 s288，e4753 往 s293，e4790 发 278 号物品。 |
| `packages/migrate/baselines/pal/content/scenes/s280.json` | generated | 保留 | [执行表第 242 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4791 去 s281 的 f4da0772，默认入口 (120,80,0)。 |
| `packages/migrate/baselines/pal/content/scenes/s281.json` | generated | 保留 | [执行表第 243 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4800 包含 team-313、六次帧动画和回标题，外部选择仍按实体地址核对。 |
| `packages/migrate/baselines/pal/content/scenes/s282.json` | generated | 保留 | [执行表第 244 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4804 在本期房间回 s281 的 84ef087a。 |
| `packages/migrate/baselines/pal/content/scenes/s283.json` | generated | 保留 | [执行表第 245 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4805 返回 s281 的 c01c4840，入口 (143,70,0)。 |
| `packages/migrate/baselines/pal/content/scenes/s284.json` | generated | 保留 | [执行表第 246 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4806 去 s278 的 7ad7f04e，自身入口 (96,39,0)。 |
| `packages/migrate/baselines/pal/content/scenes/s285.json` | generated | 保留 | [执行表第 247 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4813 在 (82,-8,0)，从去 s286 的 646df55a 调整到独立房间。 |
| `packages/migrate/baselines/pal/content/scenes/s286.json` | generated | 保留 | [执行表第 248 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | 历史仅四处去 s285。 |
| `packages/migrate/baselines/pal/content/scenes/s287.json` | generated | 保留 | [执行表第 249 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4850、e4851、e4852 分别去 s285、s288、s289，三条均有命名入口。 |
| `packages/migrate/baselines/pal/content/scenes/s288.json` | generated | 保留 | [执行表第 250 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4870 去 s287 的 a7c2eb3d，e4871 接 s279 的 26540ee6。 |
| `packages/migrate/baselines/pal/content/scenes/s289.json` | generated | 保留 | [执行表第 251 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | 唯一出口 e4917 回 s287 的 9a440f45，e4953 给 207 号物品。 |
| `packages/migrate/baselines/pal/content/scenes/s290.json` | generated | 保留 | [执行表第 252 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | 两处区域都回 s279，e4955 取 7286cc44，e4956 取 adb176ac。 |
| `packages/migrate/baselines/pal/content/scenes/s291.json` | generated | 保留 | [执行表第 253 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4966 通 s292 的 a397b177，入场定位 (112,97,0) 并播放 026。 |
| `packages/migrate/baselines/pal/content/scenes/s292.json` | generated | 保留 | [执行表第 254 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e4995 回 s291 的 1f8df7ce，e4996 进 s293 的 7b588910。 |
| `packages/migrate/baselines/pal/content/scenes/s293.json` | generated | 保留 | [执行表第 255 行](../cards/QUALITY-PAL-SCENE-INPUTS-1.md#s240-至-s293) | e5049 回 s292 的 872ab3fc，e5050 去 s279 的 5a6f5ea6，入场播 026。 |
| `scripts/coverage/baseline.fast.json` | tool | 保留 | [覆盖率清单](../cards/QUALITY-FAST-TEST-IDENTITIES-1.md#逐文件核对) | 由七包实际文件与运行重算，生成来源和复验见卡。 |
