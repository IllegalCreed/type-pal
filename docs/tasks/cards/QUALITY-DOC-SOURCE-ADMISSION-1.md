# QUALITY-DOC-SOURCE-ADMISSION-1 — 文档位置与测试来源绑定

Status: done
Phase: ops
Owner: Codex
Coding Owner: Codex
Last reviewed: 2026-12-14
Template: task-card-v1 / 1.0.0

## 目标

核清现行文档的位置解析与测试来源校验，重点检查固定历史原件、当前字节、调用者和拒绝路径之间的边界。

## 范围

治理分支 `codex/code-quality-94-102`，开工基点 `3fa5113f162df23a3f497cc8d8c06f14054113d6`。首切片覆盖文档位置装配与直接专测、现行测试来源维护和历史承接。后续核早期战斗、历史原件及脚本普查和进度工具的输入与验证。12 月 5 日冻结时，E2E 的现行条目、台账、位置准入及作者场景由原 Owner 持有。交接结果见[第一章合入后的复核](#第一章合入后的复核)。

## 前提与证据

[上批任务](QUALITY-REVIEW-PUBLICATION-1.md)保留生成入口与旧分类器留审。开工账本实测 3,916 tracked、2,778 closed、2 review、1,136 pending，治理枝与主线一致。以实际文档位置合同、Git 固定源和测试配对入口为判据。

## 验收

逐文件记录 A–H、路径组织、有效测试合同、未知项和复验指针。整改保留先红后绿或行为等价证据。切片定向验证，稳定窗口集中核全仓检查、官方 fast 覆盖率、保护基线和零诊断后由 Codex 集成。

## 逐文件核查

本切片审核 14 个原 pending，共 8,044 行。13 个实现、专测和维护文件全文核读，另一个绑定表的 108 个追加成员逐字段与固定源核对。候选裁定为十一个保留或整改通过、两个退役、一个留审。另核两个既有测试路径和四个新增承接路径，均不计入原路径完成数。代码候选净减少 14,292 字节。账本先同步机器统计，逐文件状态等冻结窗口和中央准入后更新。

| 文件 | A–H 核查依据与候选裁定 |
|---|---|
| `document-location.mjs` | A 校验普通文件及模式、固定 Git 帧与对象、历史保全、活动清单和末次重核。B 区分了运行视图派生摘要与被准入的磁盘事实。C 将 Q2 回放和批量 Git 读取分别移出位置装配，早期战斗回放仍在该入口。D 仅合并同序、同拒绝合同的 22 层，整树 reader 仍与窄 JSON 快照分开。E Q2 重构前后真实根 1,076 项字节和位置摘要一致，批读函数迁移另证方法体等价。F 路由名称与职责一致，早期逐层的临时变量仍多。G 退役 22 层重复接线。H 可注入准入，旧回放和库存仍耦于入口，继续 review。 |
| `document-location.test.mjs` | A 全读机械迁移、位置、历史保护、Git 范围及附件控制合同。B 批读取模拟仅改变本进程的指定响应。C 临时 Git 仓按测试拥有。D 同一加载入口的夹具保留，单测宝箱来源桥迁到该桥专测。E 核正向完整字节及精确拒绝，4101 源对象测试命中缓存尾部。F 目的文件名按入口。G 只迁移一项身份。H 本机 Git 和外进程隔离，保留现行契约。 |
| `testing-acquisition-source-bridge.mjs` | A 以固定前驱与已刊后继实核 22 记录、32 记录/路径对、41 条引用和三个 Markdown 报告。B 源版本、原执行和两个索引指针例外有实据。C 固定视图由位置入口持有。D 与普通维护明确区分行区间和原生历史许可。E 实际后继及字段反控支撑。F 载体分支、路径域和拒绝消息清楚。G 留用两套反向索引，因为调用分别按条目和路径。H 可注入固定源和当前源。 |
| `testing-acquisition-source-bridge.test.mjs` | A 同一生产 validator 和固定载体。B 标明真实后继来自第一批 Q2 的前置交接。C 各反例只有自己的最小状态。D 共享不可变 Git 字节，返回副本。E 去掉序列化输入后和自身副本相比的断言，改用真实发布原件，分别核缺条目、顺序、旧指针和范围。F 测试名对应真实阶段。G 移除仿造生产回绑与魔数算源。H 固定 Git reader 可直接复验，原十个用例保留。 |
| `testing-content-version-rebinding.mjs` | A 旧引文和现行指纹对照，修复单行地址被误作其后全文。B 说明先撤销这层维护再回放旧出版。C catalog、evidence 与报告外部正文共用同一版本决议，读源由位置入口提供。D 保留严格 UTF-8 字节对照，与普通行范围校验职责不同。E 指定失败一条，修后两旧一新全绿，正式根 20 项既有回绑随位置入口复验。F 命名区分声明与载体。G 只补单行默认终点。H 内存 reader 可精确控制源和读后变化。 |
| `testing-content-version-rebinding.test.mjs` | A 合法版本声明、单行和区间地址、报告与原生载体均走同一真实入口。B 测试名明确行外变化契约。C Map 仅局部拥有。D 复用同一发布前后 fixture。E 原红实际比较到了 `old code` 和 `new code`，另有版本/正文/原执行/旧历史反例。F 地址参数名和单例清楚。G 保留互异合同。H 读取后改字节直接验证 recheck。 |
| `testing-source-maintenance.mjs` | A 原 Owner、位置、模板、Git 源、实际行及固定 after 摘要共同约束。B 不把历史接受转成执行信用。C 独占三个原生入口的维护比较，磁盘读取归生产 caller。D 审计 findings 后缀与 catalog reviewScope 前缀规则保持分开。E 文档模型和位置消费者各有真实用例。F 明确 admitted path 与 allowed field。G 原始候选校验和字段防护均有独立语义。H Buffer reader 支持真实字节和旧字段注入。 |
| `testing-source-maintenance-admission.mjs` | A 三个路径各自核固定原 revision 和独立后继，位置及模型实际引用。B 注释界定旧签名及新来源范围。C 只有资格数据，校验归维护模块。D 路径和 digest 单源不另建同表。E 真实后继摘要、错 Owner、错位置和错承载负例。F 名称标示用途。G 三项缺一会失去对应入口，留冻结性。H 直接作为定向测试数据使用。 |
| `testing-source-maintenance.test.mjs` | A 最早两份审计和目前三份正式冻结载体分别取真实 Git 对象。B 题名改为实际触及的两个模板。C 单用例变化局部，位置例创建隔离仓。D 三个载体共用 immutable reader，内容差异保持可查看。E 精确拒绝改执行/claim/历史/白名单及真实源漂移。F 按载体命名 fixture。G 去除逐字符拼接假候选，原八例保留。H 实际模型和位置入口仍可分别观察。 |
| `e2e-evidence-restore.test.mjs` | A docs 工具 runner 发起固定 Python unittest 入口并检查子进程结果和时限，另核其 13 个实际子合同。B 标明其为留存原件和 CI 路由。C Node 仅适配测试入口，Python 持有仓外夹具。D 复用原生 bytes 和故障合同，无第二套复制的测试。E 非零状态、信号、零收集和已报告跳过可区分。F 文件名说明证据恢复。G 该适配器使全仓 docs 工具纳入 Python 测试。H 原生 CLI 可单独复验，保留。 |
| `finalize-testing-migration.mjs` | A 正式旧账现行 active 为 0，359 项的原 SHA 与冻结分类配对。B 文件头的预检依赖旧历史前提；本身给已编辑 Markdown 后才核旧登记。C 写入者只服务那轮旧迁移。D 现行路径继续由已有 `relocate.mjs` 和配对流程处理。E 现行分类和索引定向验证。F 历史工具从固定版本恢复。G 实际退出 60 行，同步唯一仍指导运行的现行句子。H 固定 Git 源和旧迁移计划可隔离回放。 |
| `sync-testing-catalog-references.mjs` | A 源命令实际仅按报告重写 dedupe，会无条件覆写旧 catalog；源码、CI 和现行指南无调用。B stdout 的 references 小于名称所暗示的维护范围。C 历史一次性 writer 侵入当前发布者的载体。D 现行字段配对走正式 checker。E 真实索引拒绝不配对；无专属测试要迁移。F 只保留固定旧版作为出处。G 实际退出 29 行。H 可从 `9df1afb449559da439f7f6f8d20e79523b18402b` 复原，未执行 writer。 |
| `current-review-ledger-acceptance.mjs` | A 111 项与正式 ledger admission 集合逐项匹配，三种 basis 候选与原 verdict 原字节复算。B 保留 S66、原 S68、Owner S69 三个受限范围。C 数据只供资格判断，成员实体和物理存储由其它模块拥有。D 不合并正文授权表与位置存储绑定。E 实际授权与生产 guard 的 scope、current digest、零旧信用对照。F 路径和角色明确。G 保留三套独立签名、三个三重签名特例。H 直接从 Git `eb223e8ae7b9f0062cbbaaf9869e890b6a974c91` 的 `s22-validation.log.gz` 复验 JSON 成员。 |
| `current-review-ledger-bindings.mjs` | A 从固定 `9d3e6834e9f41475a5802f37db4f898aa42179ba` 读取 111 个真实账本，逐项核追加的 108 个身份、物理类型、范围 SHA、Owner 槽位及原计数，另梳理 20 个转移 subject。B 头注与原身份合同一致，区别于正文准入。C 专管原账本定位与成员集合。D 签名语义表保持独立。E 既有全范围专测补核初始物理类型、ID，作者候选拒绝精确到业务原因。F 各字段表达可复算事实。G 初始模式和计数由历史身份套件消费，保留。H 通过 Git 读者直接验每条，源表集合摘要为 `2f23aeef39d00e07d89d691ab68de421ab7507a628122dff996914c350db49c6`。 |

四个新增路径分别负责整树 Git 读取、Q2 回放顺序、Q2 精确前驱专测和 010 宝箱来源回绑专测。整树模块独占不可变对象与缓存生命周期，移出的读方法归一化方法体摘要为 `37c61636376133e683c096409bdbeef5bfcbb27ccf03906cb57e0b64aa216bef`。Q2 保留阶段依赖、最新至最早回放和 display 的原来源视图。010 的测试正文逐字节相同，原用例身份映射到 `testing-chest-source-bridge.test.mjs`。既有 CLI 夹具只同步两个真实依赖，原历史准入与读写范围沿用。

### 本切片验证

最终位置、来源、相邻索引和恢复适配器定向组合 128 项通过，现行账本候选专测六项通过。受影响代码的 Biome 静态诊断和 Git 差异问题为零。Q2 重构候选与基线在真实位置入口均核了 619 change、159 addition、298 artifact 和 13,787 历史退出成员，1,076 项可见路径及字节摘要均为 `ed45474cbccdf8a3c411e771f72c255e6516ac0362ea737bc23cbfa610564ec5`。单行反例和必要原始回执留在本切片证据。

旧分类器仍 review。只读重算与已刊分类账均覆盖 359 项，旧对象 SHA 完整匹配。两者仍有 195 处 inventory 和两处 domain 差异，因此冻结出版原件不得用现行生成结果覆盖。旧生成器和旧分类器的源码引用继续等现行 E2E Owner 释放。位置装配的早期战斗回放见下节。

## 早期战斗来源回放收口

首切片的 `document-location.mjs` 留审已在候选中闭合。位置装配保有路径、字节与清单验收。早期战斗模块负责 28 个战斗及大世界后继层、六个战斗特殊阶段和旧发布输入。标准回放按固定顺序自新至旧读取及还原。旧战斗结算、收据新增、项目版本以及旧 E2E 阶段仍使用各自的生产入口。

| 文件 | A–H 核查依据与候选裁定 |
|---|---|
| `document-location.mjs` | A catalog、战斗 owner、阶段新增和 closure 收据依旧经过原来的验证，1,076 份输出位置与字节等价。B 前驱只接受有限后继来源。C 旧战斗回放与物理位置装配职责拆清。D 位置入口复用回放业务动作。E 真实文档根和隔离 fixture 均通过。F 生产调用直接表达接受前驱、退回阶段和核收据。G 移出逐阶段重复接线。H 固定读者与原件可独立复演，原路径候选通过。 |
| `testing-battle-source-lineage.mjs` | A 严格固定战败、胜利、敌对交接，并核所有普通阶段的前驱。B 说明早期 session、party pose 和 closure 读文档的边界。C 出版及旧来源复演集中于一处。D 标准阶段共用回放，额外身份与收据判据保留专用逻辑。E 两个执行载体对上真实战败前记录，另核两个获准来源和前驱反例。F 字段按来源、回放与出版意图命名。G 删除早期三套平行顺序。H 可注入 Git 树与现行读者，新承接路径单列。 |
| `testing-source-stage-replay.mjs` | A 每层只改获准来源，读取候选字节不符即拒绝。B 明确源码查询和载体还原分别倒序。C 阶段选择和固定提交留在各调用模块。D 早期战斗及 Q2 共同消费。E 两个真实调用都以旧 Git 原字节为判据。F 读取后继与恢复输入分名。G 共享一套接线，空链保留传入视图。H 无外部 IO，读者可直接注入。 |
| `testing-battle-source-lineage.test.mjs` | A 用固定出版 Git 字节穿过现行版本维护和早期回放。B 测试标题标明实际旧出版和两个特例。C 固定读缓存是每例局部状态。D fixture 共用相同生产入口。E 对独立旧 Git 原件逐字节比较，并拒绝另一个合法提交充当交接和漏掉相邻观察层。F 测试按合同命名。G 两项用例分别覆盖数据等价和资格拒绝。H 源字节查询固定，可局部执行。 |
| `testing-q2-publication-lineage.mjs` | A 原 22 层启用条件、顺序和 display 读域沿用。B 保留 display 使用版本维护前来源的原因。C 固定阶段声明与读取折叠分离。D 复用同一回放。E Q2 真实绑定和缺失前驱两例通过。F 名称表达出版顺序。G 删除重复方法体。H 固定 reader 和生产组合双重验证，既有承接路径不重计。 |
| `document-location.test-support.mjs` | A 隔离 CLI 的复制清单增补实际导入的两个模块，保留旧准入 fixture 与启动入口。B 注释与实际隔离行为一致。C 只维护 fixture 装配。D 复用生产模块。E 真 CLI 相邻专测通过。F 路径按职责命名。G 无第二套回放实现。H 独立临时目录已核。 |

回放前后对照沿用首切片的正式读取脚本判据。输入从固定主线制备为隔离的写时复制树，使用同一个位置准入版本。619 个变更、159 个新增、298 个附件的 1,076 项观测摘要仍为 `ed45474cbccdf8a3c411e771f72c255e6516ac0362ea737bc23cbfa610564ec5`，并通过 13,787 个退出身份重核。早期与 Q2 定向 4 项、位置入口与旧战斗相邻 108 项通过。探针对后期版本文件先应用已获准的版本维护层后才比对早期字节，首次错误输入的回执留存。复演用的 16,164 个路径副本已清理。

## 历史原件绑定

本次另核五个原 pending 文件。逐行解析完整声明数据，并据真实 Git 对象、冻结清单、审查位置和现行消费者逐项核对。R85 的 28 条绑定现归入同一测试档案模块，另外的治理与记录纠错组保留在独立模块。公开表 473 项内容及顺序逐值一致，两个旧编号路径的结论随重命名迁移。

| 原文件 | A–H 核查依据与候选裁定 |
|---|---|
| `historical-document-delivery-cohort.mjs` | A 212 项旧 Git 对象及当前原件、角色、审查位置和必要引文均与正式入口匹配。B 说明表只表达 S34 准入。C 当前候选 writer 和模型共用身份。D 短结构和历史表不覆盖原生对象。E 正向全量实取及原有拒绝错绑、重复和信用提升的测试。F 固定元组字段在展开处命名。G 索引避免反复查整个表。H 可注入原件和 review reader，保留。 |
| `historical-native-artifact-bindings-1.mjs` | A 原 237 条载体 OID、SHA、字段结构、witness 和 review 身份核清。B 文件新头注说明文档保全和测试档案职责。C R85 声明归一 Owner。D 不混合治理 intake。E 生产既有变体及通用载体另有真实核验。F 迁至 `historical-native-document-test-bindings.mjs`。G 相同 Owner 的分拆解除。H 通过定点读取逐条复核，迁移后 246 条。 |
| `historical-native-artifact-bindings-2.mjs` | A 原 236 条载体和必要 witness 同样核清。B 新模块说明操作治理与记录修订来源。C 头部九条 R85 归测试档案，其余 Owner 保持原序。D 同一编排使用原公开合成入口。E 合并候选总表按同一 SHA 复算。F 迁至 `historical-native-governance-bindings.mjs`。G 拆分点对应实际来源范围。H 227 项保有逐条还原能力。 |
| `historical-native-artifact-acceptance.mjs` | A S64 原回执核 473 位置及载体 SHA，S65 审阅回执独立取原字节。B 说明当前解释与历史执行的信用边界。C 表只保留被接受内容与 reviewer，原件表独立。D 两套报告记录共同角色而保持权限分开。E 467 份通用载体经已刊资格和 digest 核对，六个旧试点按各自正式入口。F 角色与固定摘要字段清楚。G 对应关系以路径索引保留。H 可从固定 Git 归档复取原 verdict，保留。 |
| `historical-vitest-cohort.mjs` | A S29 原清单精确核 269 个 path、旧行指纹、源 SHA、Owner 槽位和运行相位，302 个受保护文件当前字节匹配。B 保留冻结清单来源和执行范围。C 模型、语义 writer 与 current transaction 共同用这一准入。D 269 记录与额外 33 个只保护原件各有真实消费者。E 对真实源的结果集合、witness、上下文和全部失败名称逐项核验。F 区分 admitted 和 protected-only。G 旧行指纹由 writer 实际拒绝漂移，保留。H 从可恢复的 373,976 字节原清单复算。 |

历史相邻专测 15 项通过。473 项原件、顺序和所有字段的列表摘要为 `7af434f56e44e47a4dffa59c2a180bef2d6cdea7547b58cd6bef5a2d701cde91`。通用原件入口初次核验六个已有变体时先暴露了测试路由选择错误，按实际专用路由重核后全部通过。

固定归档是 `eb223e8ae7b9f0062cbbaaf9869e890b6a974c91:docs/tasks/evidence/DOCS-FULL-TEMPLATE-1/s22-validation.log.gz`。解压后按成员标头的字节数切出 S64 的 `owner/verdict.json`、S65 的 `glm-review/verdict.json`、S29 的 `execution-manifest.json`，分别核 Owner 范围、独立 verdict 和执行清单。S29 原件摘要为 `4206abb998623996a6fd0a1cebea8913678f1fc2b29fbf9be09a4579500f8db5`。临时提取可以从固定对象还原。

## 发布校验与专测组织

本片全文核查 `testing-battle-publication.mjs` 与其专测两个原 pending，共 5,271 行。战斗原发布验证集中于原入口。世界与 Q2 路线、后续 Reforge 运行时和编辑器地图各自拥有固定阶段和验收条件，共用原有元数据、引用、历史比较。编译语法树逐项核对 445 项声明、216 个原导出。三处参数接线把原缺省的 encounter 绑定表改为由原两个调用方明确传入，其它函数体仅迁移和重命名。

| 文件 | A–H 核查依据与候选裁定 |
|---|---|
| `testing-battle-publication.mjs` | A 完整核清原战斗发布、会话连续前驱、战败胜利交接和结案附加条件。B 注释说明固定原件、演出局部还原和结案信用。C 战斗发布接收和代码来源回绑各有业务所有者，世界及地图规则已移出。D 保留原生会话与常规回绑的不同字节策略。E 正式位置入口、发布和相邻断言共同覆盖。F 阶段的适用性、历史和回放命名清楚。G 移出跨阶段声明和重复读者职责。H 源视图和候选材料均可注入，原路径候选通过。 |
| `testing-battle-publication.test.mjs` | A 全读 41 个原用例和真实发布、读档案、配对校验三类调用。B fixture 声明仅证发布校验。C 临时源和证据由单例所有，历史 Git 对象共用只读读取。D 运行时与地图测试移回对应入口。E 违规用例恢复各自的合法基线再断言完整诊断，新增单行 fixture 同时验证尾部差异和行内拒绝。F 用例以判据而非阶段编号命名。G 保留旧身份和互异反例。H 实际 Git 对象和临时盘隔离，原路径候选通过。 |
| `testing-published-source-bindings.mjs` | A 保留原路径、声明范围、引用哈希、原条件和历史后缀比较。B 共同入口承担的是元数据恢复，另由具体阶段检查正文或由位置清单绑定其字节。C 只做固定前后输入的比较。D 编排和候选准入留在实际消费者。E 单行反控去掉默认终点后唯一失败，位置全量复演确认正常路径。F 缩小读取元数据与返回文章外部文本的职责。G 四个业务模块复用相同的回绑。H 可分别传当前、固定后继和前驱读者，新承接路径。 |
| `testing-world-source-bindings.mjs` | A 逐层保有世界早期切换、Q2 各段的固定原件、范围和例外，包括队伍姿势配对及菜单前驱。B 说明前驱和回放方向，保留场景特例。C 独立拥有世界路线坐标和引用，读取阶段接线由两条 lineage 使用。D 世界层的普通阶段共享恢复，特殊正文及场景调用保持专门规则。E 真 Q2 和完整固定根复演共同匹配。F 文件及入口按世界来源职责组织。G 沿用原有共享表和分支。H 固定范围外的输入可隔离检查，新承接路径。 |
| `testing-reforge-source-bindings.mjs` | A 原菜单隔离、运行时所有权和战斗/场景治理各自保留允许字段。B 注明独立 quest 正文出版的唯一例外。C 只拥有后期 Reforge 技术回绑。D 统一元数据判据，正文差异用各阶段的约束。E 真实稿件、错误调用坐标及 oracle 字节反例独立区分。F 模块按运行时来源职责。G 保留六个实际入口及相邻发布判据。H 依赖只读、前驱可注入，新承接路径。 |
| `testing-editor-map-source-bindings.mjs` | A 核清目录、地图报告和证据三个载体，要求已刊指针变化准确。B 说明地图作者调用和 oracle 迁移。C 地图三层与战斗发布隔离。D 复用严格来源比较，正文检查固定在地图模块。E 原三项真回放和相邻入口均通过。F 文件名按地图来源职责。G 无战斗装配依赖。H 可用固定 Git 源独立执行，新承接路径。 |
| `testing-reforge-source-bindings.test.mjs` | A 两例分别验证 quest 正文和 scene 调用与 oracle。B 名称与实际被改字段相符。C 不写仓库及输入对象。D 共用固定 Git 读者。E 两个正例的产物等于独立前驱，错误正文、调用与 oracle 分别失败。F 文件对应生产模块。G 两个原身份各坐实一个阶段。H 从固定 Git 对象可复跑，新承接路径。 |
| `testing-editor-map-source-bindings.test.mjs` | A 三例覆盖工具工作区、指针归属和拾取调用迁移。B 例名说明被绑定的来源。C 不依赖活跃工作树的作者数据。D 原件统一由固定 Git 读取。E 原 picker 正例改用已公开后继 `7514490c43d9b881d7d4cf43c76f0d009d09303c`，相同原件仍拒错位，另外两例分别核无关载体以及指针反例。F 文件职责与地图源匹配。G 原三例身份不增删。H 可在别的检出状态复验，新承接路径。 |
| `testing-publication.test-support.mjs` | A 延用固定 Git 原件与明确输出上限。B 注释明确缓存字节按只读使用。C 支持层仅拥有 Git 路径及只读缓存。D 三个测试共用既有 reader。E 测试公开调用仍对真实 Git 期望比较。F 名称说明用途。G 移出共用读取，保留各原件独立身份。H 由当前 Git 对象可恢复，新承接路径。 |

定向与相邻 113 项全过，13 个代码路径经 Biome 核验零诊断。单行反控记录测试身份与唯一失败原因。其余三个实现入口只切换导入，隔离 CLI 夹具补齐新模块清单。固定主线位置复演再次对齐 1,076 项摘要 `ed45474cbccdf8a3c411e771f72c255e6516ac0362ea737bc23cbfa610564ec5`。本片改动域为文档发布工具，产品可见行为、公开包接口和工程资产格式均在范围外。现行位置准入、测试目录及任务索引登记留待 E2E 合入后同步。

## 脚本安装边普查

基点 `3fa5113f162df23a3f497cc8d8c06f14054113d6`。完整读 `source.mjs`、`census.mjs`、`census.test.mjs` 和实际调用的 `run.mjs`，分别为 217、380、445 和 91 行。活跃 E2E 的分支头为 `4b10ce3bc4678e823606c86a10e19bcb555ac67b`，未改这些工具。Codex 负责三处普查诊断修正及按职责改名，CLI 入口只同步导入。旧 E2E 分片、位置准入、测试目录、进度台账仍按原 Owner 接续。

| 原文件与去向 | A–H 核查依据与候选裁定 |
|---|---|
| `source.mjs` → `install-source.mjs` | A 从正式 CLI 追至导出全局指令、场景/实体显式身份、五组外部表和每条物理安装边。原版 `script.c:1137–1155` 核两种安装，`2065–2086` 核场景号 0 无操作，`3175–3183,3258–3266` 核调用者继承与上次事件对象，`3221–3256,3314–3333,3373–3387` 核计数、战斗和拒绝分支。B 注释阐明固定原盘表、结构可达与运行时所有者的界限，修正 0xffff 说明。C 原始根的声明、遍历及可达提升归同一模块，纯计算由调用者持有输入。D 安装根和场景钩子的父地址用于两个步骤，场景仍无事件对象身份。E 真调用观察可达、不可达循环和零落点的精确 caller。F 按安装源、标签与场景身份命名。G 两份动态根声明合为一份，收回两个仅在本文件使用的导出。H 合法原盘命令可用小夹具重放且无 IO。本原路径候选完成。 |
| `census.mjs` → `install-census.mjs` | A 从候选根到按身份和通道匹配，区分映射、歧义、保护、后继内容与执行。姿态匹配核 `script.c:724–730` 的原对象、现行规范中的 `EntityAddress` 及 `script-host-adapter.ts:20,189` 的活动场景。完成条件复用 `author-script-core.ts:365` 的运行时共同规则。B 保留正文指纹与执行证据的区分。C 作者实体及展开值绑定成一条记录，源图职责归 `install-source`。D 复用现行取物展开与完成判定，保留原盘和作者指纹各自编码。E 用作者校验通过的场景证明同名跨场景和停止奖励两条反例。F 名称区分作者正文及原盘映射。G 收回无消费者的遍历与指纹导出，去掉两张平行实体表。H 可注入源和作者数据，失败沿正式调用传播。V1 的四项哈希只覆盖其声明集合，物品表作为独立复验输入绑定。本原路径候选完成。 |
| `census.test.mjs` → `install-census.test.mjs` | A 完整核原 23 项与正式 CLI、源图和历史原件，作者夹具经现行 `validateAuthorScenes`。B 标题指出可达、身份和候选判断的具体判据。C 每例使用自有输入，错参子进程在读取前拒绝，原盘语料只读。D 同一夹具复用合法姿态、对白与行为，CLI 路由与规则用例各有必要判据。E 新增零场景钩子和跨场景同名两例，扩充完成/停用原例和图循环原例，修正旧 `none` 为现行 `disabled`。两次重复安装确实指向同一有效正文，独立验证唯一绑定和各自物理边。F 文件与标题按职责命名。G 原 23 项沿新路径保留，两个题名变化见下。H 真源可选用本机原盘，缺资源有显式跳过。本原路径候选完成。 |

限定三个行为反例先红。节点 `missing successor dialogue does not imply a repeat reward after explicit completion or disabling`、`scene hooks expose a caller only when the opcode names a destination scene`、`a frame change in another scene cannot match the same local entity ID` 对原实现分别失败于奖励风险、实际 caller 集合、绑定状态。Node `v22.23.2` 首次有 22 绿 3 红，行为修复后 25 项通过。旧 `self-rebinding and explicit completion are not labelled a repeating reward` 迁到第一个反例，原 `dynamic install reachability is propagated; unrelated unreachable source is not erased` 迁到 `an install cycle is reached only when one of its callers has a reachable entry`，继续核可达和未观测，并加入未证的动态循环。

复验在治理根执行 `node --test scripts/script-governance/*.test.mjs`。正式 CLI 用本机现有已提取原盘及 `origin/main` 的作者项目跑了三代，修前、行为修复后、职责重组后的完整报告 SHA-256 均为 `9914545b3e078e2a7ef1d70017ad41beddd941b41285cce84b3e6f91bdf87497`。实读 43,522 指令、295 个原始场景、294 个现行场景，639 条安装边中 580 安装、53 清除、6 无操作。历史原件用较早忠实语料 43,503 条指令，本窗复用共同的 639 条实边判据。报告等价限定于本次实际原料及完整报告字节。初筛用 TypeScript 6.0.3 语法树统计函数的分支、逻辑连接、异常与循环，超过 10 仅定位重点。安装源遍历和正文映射是单独审读的重点。正文匹配与后继判断分别处理，两者通过同一个绑定结果传递，后继规则不重新查找绑定。

此前已经关闭的 `run.mjs` 经真实 CLI 发现文件级链接会覆写所指向的报告，另立输出归属卡。经用户批准，三条正式 CLI 红例先行，首次写入前拒绝链接的候选已通过复验。原报告与摘要逐字节一致。 [CLI 输出归属](QUALITY-SCRIPT-CENSUS-OUTPUT-1.md#正式-cli-红绿)

## 脚本进度台账工具

完整读 `progress.mjs`、`progress-report.mjs` 与原 `progress.test.mjs` 的 382、137、474 行。进度忠实性以现行 E2E 合同的逐入口三轴、原生事件只追加、同一调用现场及当前预览选择为准。原卡的预览贡献已交付。022 分支持有台账及实跑证据，工具、编辑器台账解析器和 Markdown 扫描器在其提交与工作区中未改。本片沿正常命令复演本治理基点的台账。

| 文件 | A–H 核查依据与候选裁定 |
|---|---|
| `progress.mjs` | A 台账激活须为实际围栏，事件身份、三轴、依赖/证据 SHA、当前侧车选择及孤立身份经正式读取和报告入口核清。B 注释交代同一场景的保守范围、持久选择与手动现场。C 指纹、枚举和状态投影只持有当前输入，文件读取由 CLI 提供。D 台账稳定地址沿用编辑器 `scriptPreviewEntryKey`，复用其方案继承和 Markdown 围栏识别。E 示例和隐藏台账的原实现两红，另核最后一个场景切片以及同路径当前/固定原件分别命中。F 策略与解析阶段各有明确名字。G 每次报告只完整解析侧车一次，重复状态由已调用的严格解析器拒绝，原版本地址仍逐条检查。H 读者注入和局部夹具可复跑，原路径候选完成。 |
| `progress-report.mjs` | A 正式命令分别读作者清单、台账和侧车，Git 前驱须解析为 commit，旧台账确实不存在时才允许首建。读失败从命令传播，筛选只影响呈现。B 注释说明旧件缺失与读取失败的区别。C Git 和文件 IO 归 CLI，进度判断留在纯模块。D 同一 Git 读取供历史原件和证据共同使用，已存在的前驱读取采用严格失败策略。E 真实临时仓逐次核首次建账、原样保留、历史缩短和文件 blob。F 文件名及函数对应报告入口。G 减少重复 Git 读者，保留 CLI 导出形状。H 临时仓执行 Node 和 Git，原路径候选完成。 |
| `progress.test.mjs` | A 原 18 例逐项核同一投影、历史与预览读者，常规作者场景经正式校验。B 补正仅测试独立 reviewer 和选择字段的题名。C 每例自有台账和选择，在场景夹具中不共享可变状态。D 共享场景与凭证只用于同一个投影合同，CLI 参数专测迁走。E 对截尾、缺依赖、原始/固定原件身份、跨场景最后切片和未选坏状态分别核实际拒绝或状态。F 标题点明观察对象。G 两个旧题名按下文映射，另迁一例。H 使用明确的依赖-证据读者和原样/变动输入，原路径候选完成。 |
| `progress-report.test.mjs` | A 直接运行真实 CLI 并观察退出码、stderr 和实际 JSON。B 题名限定首次建账及比较所需的 Git 对象身份。C Git 历史、台账和正反候选都在测试自有目录。D 原参数专测与子进程生命周期归同一读者。E 正例要实际读到一个有证据的事件，截尾失败和 blob 身份拒绝各观察具体原因。F 专测路径与 CLI 一致。G 只新增一条真实入口用例。H 依赖本机 Git 和安装的工具，测试后清理独立仓，新承接路径。 |
| `scripts/docs/markdown.mjs` | A 原隐去代码、注释、链接位置及原字节守卫沿用，新增真实开口位置供一处生产消费。B 说明零基行位置和保留坐标用途。C 围栏与注释识别仍由同一读者持有。D 复用现行文档识别，无第二套 Markdown 解释。E 进度 CRLF、注释、嵌套代码反例与原 Markdown/文档模型一起复验。F 可选回调的名字表达打开围栏时机。G 历史调用契约沿用。H 纯文本输入可隔离。原账本状态沿用，本窗不复计。 |

原 `read-only report arguments expose scope filters and reject accidental write flags` 迁到 `progress-report.test.mjs`。原 `reopening/play/reset acceptance requires independent review and cannot be inferred from a saved binding` 改为精确的 `verified preview claims require their own selection and an independent reviewer`。原 `dependency changes and unavailable evidence invalidate only the corresponding recorded axis` 改为 `stale inputs affect only their recorded context and fixed evidence keeps its own identity`。原反例与断言沿这些用例核对。

进度围栏两例和 Git 比较一例先失败。最终 `node --test scripts/script-governance/*.test.mjs scripts/docs/markdown.test.mjs scripts/docs/document-model.test.mjs` 共 66 项通过，stderr 为空，零跳过。九个路径 Biome 零诊断，Git 校验无差异错误。Node 22.23.2、tsx 4.22.3、Git 2.47.1、Biome 2.4.15。测试及失败原件仍在当前治理窗的仓外目录 `/tmp/type-pal-script-census.DDl9M8`，冻结候选时只保留可复验的必要件。

真实 `progress-report.mjs --json --scene s001` 前后 165,354 字节完全一致，SHA-256 为 `9e0659ac5c77887801dafd58980539586cf89a1cca402ed40a433d49875008f8`。真实 `--check --against origin/main` 在候选前后均退出 1，5,428 个步骤、3,703 事件中有 292 个调用现场的现行证据需复核，汇总字节相同。工作树变动与台账引用、侧车和作者输入无交集。台账内容由 E2E Owner 继续处理。

本轮代码路径重命名三个，独立增加一份报告专测。工具净增 772 字节，专测净增 10,198 字节，新增主要是合法作者输入和临时 Git 复验。自有临时目录已清理，七份可逐字节恢复的重复回执净删 3,019,926 字节，各次时间、执行结果和保留位置记在仓外 `replay-output-identities.json`。普查输入另核现行物品表 SHA-256 为 `f1aca75cd41b819dc1a2bbb2a0b6bc233e56c6692f04a7ad74905dbc45997d26`。静态账本 3,929 tracked、2,777 closed、3 review、1,149 pending。同步后治理分支与 `origin/main` 提交同点，两张卡的候选导航已从生成器复核。

## 作者校验与存档现场边界

本节保留原候选的八维和定向记录。E2E 023 持有作者核心，六文件候选已保护并移出集成，顺延内容不计入本窗完成数。

同一基点 `3fa5113f162df23a3f497cc8d8c06f14054113d6`。实际读完 `author-script-core.ts`（1,570 行）、`author-script-core.test.ts`（583 行）、`world-script-state.test.ts`（93 行）和 `auto-script-continuation.test.ts`。作者项目加载与编辑保存经 `validateAuthorScenes`、`validateAuthorSharedScripts`，运行时脚本加载经 `RuntimeSharedScriptResolver`。存档由 Reforge `normalizeCurrentSave` 消费世界状态，`validateScriptContinuation` 另核执行地址及当前内容指纹。活跃 E2E 的 022 交付头未触及 Content；项目正文及现行 E2E 资料继续由原 Owner 持有。[脚本合同](../../phase2/specs/script-system.md) · [存档合同](../../phase2/specs/save-system.md)

| 文件 | A–H 核查依据与候选裁定 |
|---|---|
| `packages/content/src/author-script-core.ts` | A 正式读入包含实体页、具名行为、场景钩子和命令根；根内的失败路径定位到步骤、子臂或条件。已复现数组运算符被当成合法条件，登记独立风险卡，本路径留审。B 校验仅约束形状，引用和真实执行位置由后继消费，纠正持久游标说明。C 命令与词法校验留在作者核心，持久形状移动到 `world-script-state.ts`。D 形状相同的位置和触发激活校验只有一处。E 对照作者、运行态及相邻的存档恢复结果。F 状态入口、子臂和持久边界可从职责文件定位。G 去掉只转调一次的条件入口层，57 个公开声明名逐项保留。H 纯形状验证，无时钟或资源副作用；结构回归过定向。 |
| `packages/content/src/author-script-core.test.ts` | A 完整核两方言 self、载具同场景及偏移、步骤退出、流程入口与词法根、开店和转场形状。B 标题与当前 author schema 边界匹配。C 留作者核心范围，持久实例迁出。D 既有持久专测承接合法夹具、精确路径和非突变检查。E 逐例对照实际 guard 和合同，完成目的地三种错误改核精确字段；无跳过或核心 mock。F 文件名保留对作者校验共同入口的含义。G 四例并入同职责专测，一例拆开合同，33 个原身份保留。H 保有实际生产词表、合法夹具及可控输入。本原路径候选完成。 |
| `packages/content/src/world-script-state.ts` | A SAVE12 状态由 `normalizeCurrentSave` 消费，恢复时再按同 digest、阶段和指令身份核对。只记录显式选择及实际游标。异步取消由真实续跑调用处理。B 注明形状检查和与当前工程匹配的分工。C 纯存档形状、游标及续跑帧放在同处，引用作者 ID 仅用类型导入。D 复用已有的坐标和触发形状，保持持久 selection 禁止 inherit 的独立策略。E 独立持久专测和实际恢复链都验证。F 名称描述世界脚本状态与场景实体表。G 保存原报告路径和帧型，保留两个实际公开守卫。H 无 IO，错误位置可独立观察。新承接路径。 |
| `packages/content/src/script-validation-shapes.ts` | A 实读五个形状检查与作者/持久两组调用，坐标三轴都接受有限数，报错归具体轴；触发距离非负，仍按原单位和可选规则。B 简短函数名表达约束，领域规则归调用者。C 仅有输入形状，字典、执行和 IO 均无归属。D 真实共享形状共用，对非空字符串仍保留容许首尾空白的输入域。E 由实际 `loadScene`、持久坐标、entity page 与持久触发守卫复验。F 名称按形状和领域路径。G 复用同样的坐标谓词并移除独立实现。H 可纯函数测试，现有真实调用已提供判别力。新承接路径。 |
| `packages/content/src/world-script-state.test.ts` | A 现行恢复链依赖的句柄、嵌套实体表、未知字段和值域全读。B 题名指出实际字段及输入不变。C 每例拥有独立世界状态。D 复用现有快照和精确错误助手，无新增 stub 层。E 旧八项全留，明确五类错误路径以及完成的 entity/hook 游标；精确保留有效反例。F 归 `world-script-state` 专测。G 合入重复的合法存档夹具，保留旧例独有字段和初始状态断言。H 纯值可定向复验。原闭合路径，本窗不复计。 |

测试迁移以原生 Vitest 全名为准。原 `completion edges and owner-bound completed cursors have exact shapes` 的步骤目的地归 `step completion only accepts an exact complete destination`，持久形状归 `保留已完成的行为游标，拒绝仍指定步骤的已完成钩子游标`。原 `world state uses composite entity maps and has no flat stage/binding authority`、`validates persisted behavior selections and owner-bound cursors` 的有效断言并入原 `空状态、跟随者、地图覆写与实体步骤游标通过且输入保真`。原 `rejects inherit persistence and cursors without stable owners` 拆为持久化继承、缺少钩子游标所有者两个精确反例。原 `rejects unknown, non-finite and flat legacy world state` 迁往 vars 非有限数、旧的扁平实体值、旧的独立步骤表。

复验原件在 `census/`。Vitest 4.1.7，Content 8 文件 113 项，Reforge 3 文件 51 项且身份与基线一致，Editor 2 文件 16 项，均无 stderr、失败或跳过。定向命令使用对应包根的 `../../node_modules/.bin/vitest run`，文件路径见原件。Content `tsc --noEmit` 无诊断，脚本普查 48 项过。TypeScript 6.0.3 AST 复算 57 名导出集合一致、17 个状态声明或方法和五个形状方法打印体一致；共享坐标调用及条件入口去间接层另核差异。初筛按函数分别统计分支、循环、异常和短路，大于 10 定向复核，主要集中在命令分派、场景演出与续跑帧。逐文件候选指纹、测试身份变动见 `author-refactor-proof.json`，SHA-256 `143873fd8a7381ff8f4b3bd48fa2618a8b927eb57ce38408aa8baa59e2290735`。核心或保存 guard 的共享形状、词表及其真实调用改变时，复验对应轴。

此片仅为结构重组和测试迁移。已证校验漏口等待产品裁决，受影响的原主体留审。用例身份迁移和覆盖率在整窗的受保护基线门归账。[变量比较运算符的失败原件](CONTENT-SCRIPT-COMPARISON-SHAPE-1.md)

## 战后奖励专测

在同一基点读完 `packages/content/src/rewards.ts`、`rewards.test.ts`、`rewards.boundaries.test.ts`（277、209、274 行）。现行场景语义由阶段二脚本合同及 Reforge 的 `settleBattleVictory`、战斗宿主的 `runDefeated → recoverVictory` 所有。主成长、隐藏成长与半恢复的原盘锚点分别是 `global.c:2347–2409`、`battle.c:1226–1293`、`battle.c:1331–1353`。活跃 E2E 未改这三条代码路径，但现行测试目录读取 `rewards.ts:272` 的固定来源 SHA。本轮只整理未被该分支持有的专测。

| 文件 | A–H 核查依据与候选裁定 |
|---|---|
| `packages/content/src/rewards.ts` | A 实读原地成长、主经验余量、隐藏池、跳过已知或用尽技能和战后恢复。现行输入允许非数值经验阈值，已通过真实角色和结算入口复现 `NaN`。B 模块头的 SDLPal 行尾越界，待源消费者释放后修正。C 奖励域拥有角色经验及技能写入，脚本和画面留宿主；物品使用复用 `applyLevelGrowth`。D 主成长和隐藏份额各有独立阈值及恢复语义，复核后再决定共同随机函数。E 专测拆开上界和封顶，真入口回归验证串接。F 隐藏池、主经验余量和技能名单的结构取舍待收口。G 无生产接口退役。H RNG 可控，依赖的角色数据可经真实守卫注入。当前留审，生产文件字节与主线一致。 |
| `packages/content/src/rewards.test.ts` | A 复核降血、主经验、死亡槽、窗口快照及隐池联动的实际职责；使用可校验 ActorDef 和真实 instantiate。B 去掉“调用方先回 1 血”的推断，测试实际包括零 HP。C 保留单次结算与延迟恢复两个调用边界。D 统一奖励夹具，仍分别保留无成长表和缺失技能表的合同。E 预期逐一核本人经验、精确状态、报告及名单。F 用例按结算行为，数值计算专测独立。G 取消空 baseStats 强转和两个手写角色假表，迁入扣减后的奖励与技能场景。H 每例新建角色和表，无时钟或全局状态。原路径候选完成。 |
| `packages/content/src/rewards.boundaries.test.ts` → `battle-experience.test.ts` 和 `rewards.test.ts` | A 全文八例分别核真实主/隐藏 API、满级消耗、作者模板等级和保留的旧池。B 上界与封顶各有标题和算式依据。C 计算器专测与结算整合按生产职责拆开。D 两侧复用合法角色和快照夹具。E 最小随机数和最大随机数在旧近上限值上结果相同，现以未封顶的旧属性得出独立的 10 与 17 两个预期，直接核增量与实值。F 文件名描述经验计算。G 迁移八项原合同，夹具用生产 guard 验证，移除比较同一输入的断言。H 不依赖真实战场、时间或资源加载即可复算。原路径候选完成，新经验专测为承接路径。 |
| `packages/content/src/__tests__/battle-reward-fixtures.ts` | A 由实际 `validateActors` 确认合法 ActorDef，返回完整战斗属性和可选成长表。B 类型和字段表达输入，未伪称原盘角色。C 只构造奖励试料。D 两套专测共用，不借物品或 UI 试料。E 真实 `instantiate` 消费，不靠强转或 fixture 自比。F 按奖励职责命名。G 代替分散的两个角色工厂。H 每次返回新定义和默认表。新承接路径。 |

原 `rewards.test.ts` 的 7 项中，主经验和名单、低于门槛的半恢复、世界延后恢复、倒下角色、按实例 ID 结算的隐藏经验留在结算专测。成长同时测随机/封顶的一例拆为上界和封顶两例，比例/零行为的一例分成隐藏经验分配和零行为两例，均进经验专测。原 `rewards.boundaries.test.ts` 的 8 项中，合格名单、满级扣减、无技能表、隐藏体力/真气和模板等级五项依原名迁入结算专测；截断顺序与缺失或零阈值三项依原名迁入经验专测。无断言被其它产品取舍替代。

Vitest 4.1.7，Content 两份专测由 15 项变成 17 项，相邻 Reforge 结算与宿主两份专测 11 项通过。Content typecheck 和改动三路径 Biome 零诊断。原件与全名在 `census/` 的 `rewards-content-before.json`、`rewards-content-final.json`、`rewards-reforge.json`。随机上限判别原件 `rewards-growth-oracle.json` 的 SHA-256 为 `64c071606c62e7a341b75335b583edd7cfc2b708bb289513536a2fc58d5e87d6`。源固定 SHA 或角色经验合同发生变化时，只复验受影响的奖励轴。[经验阈值留审](CONTENT-REWARD-THRESHOLD-SHAPE-1.md)

## 敌方决策与战斗数值专测

完整读取原 `enemy-ai.glm-o.test.ts`、`enemy-ai.test.ts`、`enemy-ai.ts`、`battle-formulas.ts` 和 `battle-formulas.test.ts`。实际消费者是 Reforge `battle-core.ts` 的决策、策略选敌、入队和回合末状态推进。规则先过 `checkEnemyAi`；活队员和抽样来自运行会话。主线 `3fa5113f162df23a3f497cc8d8c06f14054113d6`，活跃 E2E 对 Content 无同路径改动。交叉复核战斗公式、队列与状态的 SDLPal `fight.c:172–249, 1569–1584, 1632–1660` 与 `global.c:2221–2276`。第二阶段常驻装备状态使用 `grantedStatuses`，持续 1,000 回合的临时计数仍是临时状态。

| 文件 | A–H 核查依据与候选裁定 |
|---|---|
| `packages/content/src/enemy-ai.glm-o.test.ts` | A 原 15 项分属敌方决策、队列和状态，逐项核输入与真实入口。B 清除作者、任务号、错称 any 与装备永久时间的头注。C 整体退出混合文件，语义归三个对应专测。D 共用现有 AI 视图与真实规则验证。E 保留非空选靶拒绝、不同绝对 HP 和 MP 的组、等强稳定序、三档双速和临时衰减的独有结果。F 按功能组织。G 合并完全重叠的 once、沉默、动作为空、同一目标和状态设置断言。H 注入 RNG、纯结构无宿主副作用。原路径退出，候选完成。 |
| `packages/content/src/enemy-ai.test.ts` | A 当前作者规则在 `checkEnemyAi` 后由 `decideByRules` 取首条；实际空目标由宿主提前处理，单独验证工具入口拒绝。B 用例题名按真正观察。C 条件、规则挑选与纯目标策略均归敌方决定。D 复用原视图、正式可选难度和判别函数。E 两种绝对资源排序用相反槽，真实套件的嵌套否定、无行动态及随机短路分别观察。F 文件名为稳定职责。G 旧十个原生全名均保留，迁来的六项有独立合同。H 视图和随机源直接可控，输入快照证明选靶不改顺序。原已闭合，复验不复计。 |
| `packages/content/src/battle-formulas.ts` | A 实读伤害、身法、排序和状态作用域，与实际战斗调用及 SDLPal 核对。二阶段法术仍为 160，既有 C 判据为 161，公式留审。B 模块头写全域 1:1、随机区间与当前 caller 不完全一致。C 队列和状态与数值是不同消费者，生产重整随风险收口。D 原 C 中间赋值与阶段一现行做法仅按可表示域复用证据。E 队列、伤害与状态新专测有独立判据。F 已定位实际边界而保留原公开名称。G 缺第二抽的分支只见专测，包接口退役留待裁决。H 核心输入可注入，无异步或资源所有权。生产版本未改。 |
| `packages/content/src/battle-formulas.test.ts` | A 留下伤害、身法的完整原测试读域；原 0.5 倍率改为实际战斗范围内的 1.05。B 删除过时模型署名和全域 1:1 宣称。C 数值测试与队列和状态分开。D 复用单份真实合法伤害参数。E 五种元素分别有唯一抗性及独立预期，替代五种结果都相同的测试。F 题名指向公式和属性语义。G 无重复的 `elemRes: ZERO` 重写。H 单输入稳定地复算预期。原路径候选完成。 |
| `packages/content/src/battle-action-queue.test.ts` | A 正式宿主双动提供独立两次身法，工具可省略值按其包出口保护。B 描述相等与交换的次序，保留真实较快队员反例。C 队列填入和次序单测。D 两份原队列的相同慢抽及缺抽场景合并。E 高、低、相等抽样核完整槽与标记；相等敌/我槽不交换和前位交换后同速重排各有判据。F 按行动队列命名。G 同一等价低抽只留一例。H 直接重放纯输入不持有引擎或时间。新承接路径。 |
| `packages/content/src/battle-status.test.ts` | A `tickBattleStatus` 的倒计时和常驻装备归属独立，玩家/敌方的设置职责不同。B 按阶段二真实的临时计数解释 1,000。C 只有状态推进和状态动作资格。D 复用实际空状态和值表。E 逐键核衰减，休眠、定身、长计数精确过零；保留坏状态、已有较长增益和双方赋值差异。F 按状态职责聚拢。G 合并重复的低回合衰减和覆盖断言，迟缓正计数补明确反例。H 无持久、场景和时钟依赖。新承接路径。 |

合同迁移见下表。原生全名与状态在仓外 `combat-policy-before.json` 和 `combat-policy-final.json`，可从原文件查名称。

| 旧归属 | 后继断言 |
|---|---|
| AI 杂测的 once、沉默、无命中、turnStart | 既有低血优先及发火集、既有沉默兜底、新 `a turnStart rule and failed act conditions leave the act decision empty` |
| AI 杂测的嵌套条件、队伍人数和成员 | 新否定和人数比较、既有角色在队用例 |
| AI 杂测的四种策略、全并列和空候选 | 最低绝对体力与真气分槽、既有最高体力真实规则、最强的并列前位、拒绝空输入 |
| 两原文件的单次升序、双抽高/低、缺抽 | 新队列专测的相等输入、前位交换、三种双抽完整输出和缺抽 |
| 两原文件的临时衰减、到零、行动与施法许可、坏/好/傀儡/互斥及敌方直接赋值 | 新状态专测的计数和对应许可或设置合同，原作者专测中无实际调用的声称移除 |
| 原公式专测的无抗五元素和 0.5 倍率 | 正常采样范围的 1.05 与独立抗性向量；默认无抗正例仍在 |

Vitest 4.1.7 的 Content 3 文件 50 项迁到 4 文件 46 项，Reforge 敌方行动、随机次序、施法和状态四组 57 项通过。定向 Biome 4 路径及 Content typecheck 零诊断，原生 stderr 为空。原件见 `census/`，Content 最终 JSON 的 SHA-256 为 `011c47e5bd9d37b3c0903a8bf95a2d128b69fff4664cb876e1f3e992d129275b`。生产公式、语义或测试路径迁移失效时复核相关轴，身份变化在统一覆盖率门登记。[二阶段法术数值留审](REFORGE-BATTLE-MAGIC-NUMERIC-1.md)

## 技能定义与播放分类

基点 `3fa5113f162df23a3f497cc8d8c06f14054113d6`。实读 `skill.ts`（254 行）、`skill-execution.test.ts`（56 行）、`skill-validation.test.ts`（241 行）。沿 `validateSkills` 核基础与敌我覆写，`battle-core` 和音画预取按实际施放方解析，`validate-refs`、资产引用与编辑器索引遍历作者全层。活跃 E2E 未持有这两个改动路径。

| 文件 | A–H 核查依据与候选裁定 |
|---|---|
| `packages/content/src/skill.ts` | A 类型、词表、逐字段继承、各层引用及时间单位全文核。真正读取对数组落点误放行，导致播放分类错误，独立留审。B 删除已经退役的分阶段开发留口和近似 opcode 宣称，说明效果链及空覆写的真实语义。C 类型与纯投影归内容包，资源加载和宿主推进由调用方持有。D 同一有效分支供播放、结算和就绪校验，作者层遍历各自保留。E 实际作者校验通过的空覆写观察动画、动作和不写回。F 词表、投影和引用函数名称与职责一致。G 未更改包出口，敌方收益处理和动画边界由阶段特定消费者负责。H 输入可纯值构造和复跑，候选仅调整注释，整文件留审。 |
| `packages/content/src/skill-execution.test.ts` | A 两侧公共回退、单侧选择与实际作者层顺序全文核。B 新标题指出显式空链和前置动作。C 选择和引用层语义在真实同一数据范围。D 复用既有最小技能夹具。E 新例经 `validateSkills`，逐值核显式空链、继承动画、另一侧效果和输入保真。F 文件按施放分支命名。G 既有三例保留，新例核缺字段与显式空的独立语义。H 输入隔离、无需媒体或宿主。原已闭合，本窗不复计。 |

Vitest 4.1.7 Content 两文件 26 项，Reforge FIRE 和音效就绪两文件 20 项，均无诊断或跳过。改动两路径 Biome 与 Content typecheck 零诊断。原件 `census/skill-contract-content.json` 和 `skill-contract-reforge.json`。技能形状、覆写继承或播放分类变化时按真实入口复验。[作者落点形状留审](CONTENT-SKILL-PLACEMENT-SHAPE-1.md)

## 大世界物品效果专测

基点 `3fa5113f162df23a3f497cc8d8c06f14054113d6`。完整读 `item.effects.background.test.ts`（393 行）、`item-world-effects.test.ts`（176 行）、`item-world-external-use.test.ts`（130 行）及共用 world 夹具。读取范围另含 `resolveWorldItemUse`、外部效果完成入口、相邻概率门及 Reforge `executeWorldItemUse` 的实际世界提交和取消。基础行为按现行[内容格式](../../phase2/specs/content-schema.md)的战外复活和概率门合同。两个生产入口不在活跃 E2E 的改动范围，本片只调整专测与夹具。

| 文件 | A–H 核查依据与候选裁定 |
|---|---|
| `packages/content/src/item.effects.background.test.ts` | A 原 10 项覆盖同步纯效果、敌意感知、选中范围和外部拒绝。B 去掉历史作者及残差概述中的错误枚举。C 外部计划拒绝与纯效果分别迁移。D 复用两套正式入口已有夹具，使用一次快照助手保全结果。E 移除初始 HP/MP 已超过其最大值的夹具，把门边界、状态和跨目标效果记录为独立值。F 移除与现行职责无关的 background 路径。G 旧显式解毒的同轴用例已有更强的精确其它毒续点判据，剩余契约保留。H 纯同步结算与可注入随机值。原待核路径退出，候选完成。 |
| `packages/content/src/item-world-effects.test.ts` | A 实际纯结算处理有序概率门、作用域、恢复、状态和增长，源代码的关联分支已核。B 概率门及复活按当前合同表述。C 十项承接都由同步结算拥有。D 合并同类夹具和快照读取。E 省略阈值直接核 roll 99/100 两侧、复活保不可解毒及装备、阶梯解毒保未知毒，单选和复合效果有独立实际目标集合。F 题名给出真实现象。G 现行显式解毒用例保留，共用一份输入快照断言。H 合法负上限增量可从合理起始体力直接复验。原已闭合，本窗不复计。 |
| `packages/content/src/item-world-external-use.test.ts` | A 外部由宿主执行，批准的物品私有脚本继续走现行混合编排，非法共享脚本混链及双钩子在纯入口拒绝。B 说明非法载体是防御反例。C 规划拒绝与外部成功扣除归同一入口族。D 用同一负例构造器保留两个场景。E 精确核 failure、reason、原世界对象和无消耗，并保留已消耗与按当前件数扣的调用。F `useItem` 用例题名由真正职责说明。G 省去结果的可选中间值。H 真返回值直接送入断言。原已闭合，不复计。 |
| `packages/content/src/__tests__/item-world-fixtures.ts` | A 返回值正是已快照观察的执行结果。B 注释说明纯调用合同。C 负责合法夹具及测试输入保真，业务行为归真实入口。D 同一快照助手同时返回结果，旧 void 调用通过类型推导。E 两套专测实用该能力。F 名称仍按行为命名。G 减少临时 `undefined` 或强转。H 无全局可变状态。原已闭合，不复计。 |

原非法效果链的一例由 `the pure resolver rejects … before consuming the item` 两项承接。默认 gate、场景感知、复活、按阶梯解毒、删状态、永久属性、带毒者后效、选择与停表、增长分别迁入 `item-world-effects.test.ts`，一次混合选人用例拆为单选和全队停表。本片沿用原 `an explicit poison cure removes only the named poison and preserves the other continuation` 保留显式 ID 与其它续点。降低最大值时现有产品怎样处理当前值，留给 `item.ts` 的完整调用复审；本片只核上限字段的原合同。

Vitest 4.1.7，同职责旧 27 项迁到 29 项，连原预检七项为 Content 36 项。Reforge 真实用物执行器 18 项通过。Content typecheck 与三文件 Biome 零诊断。原生身份、退出计数和 stderr 在 `census/`，最终 `world-item-effects-after.json` 的 SHA-256 为 `63e4e915f9d8b82074d0234991a79413f6ecf5f3685ab5cad46f8cb553b09129`。效果顺序、外部独占或结算入口变化时只复验受影响组。

## 作者用物与投掷词表

完整读取原 `record-items.guard-residual.test.ts`（685 行）与 `author-item-validation.test.ts`（136 行）。现行加载与保存使用 `validateAuthorItems`，公共用物叶经 `validateItems`，Reforge 选择和消费投掷能力时都调用 `checkThrowSpec`。基点 `3fa5113f162df23a3f497cc8d8c06f14054113d6`。这四条写入路径以及退出的旧专测与当前 E2E 工作区无交集。Codex 为本片单一 Owner。

| 文件 | A–H 核查依据与候选裁定 |
|---|---|
| `packages/content/src/record-items.guard-residual.test.ts` | A 原 43 个测试沿作者、共用用物及投掷的真实入口逐项核对。B 历史编号和“只改一项”的过量描述修正。C 按用物字段、投掷协议和作者专属能力迁移。D 独立合法基线和非突变助手复用。E 保留用物叶、投掷目标与表现、私有标签、上下文和装备角色列表的实际断言。F 替代名称按能力组织。G 去掉重复的场景配方正例。H 正负例可在纯 guard 隔离。原路径退出，候选完成。 |
| `packages/content/src/item-use-validation.test.ts` | A 真实校验角色、场景、配方、概率和顶层字段。B 注释只限定场景 fixture 的用途。C 仅用物及共用入口，投掷另归其专测。D 同型合法项只改受测字段。E 精确诊断和所有输入原样，继承关键字有合法业务效果对照。F 文件名吻合。G 不复制生产词表。H 真入口可直接重放。新承接路径。 |
| `packages/content/src/item-throw-validation.test.ts` | A 直接消费公开的投掷深层形状，覆盖合法空列表和缺字段的差别。B 描述具体效果和作用域。C 效果、表现及强度归投掷协议。D 最小固定和角色武术强度两种合法基线。E 目标、表现、强度模式的负例现在只改待测字段。F 文件名与真实公开入口一致。G 移除旧编号组织。H 输错字段稳定定位，调用不写原物品。新承接路径。 |
| `packages/content/src/author-item-validation.test.ts` | A 对照实际公开作者入口和私有脚本身份，合法物品 ID `constructor` 保留。B 私有 label、上下文和装备题名对应真实断言。C 作者专属调用留本处。D 复用正式作者夹具。E 合法正控用当前 `statBonus`，拒绝非法角色列表；作者原六例身份保留。F 名称按作者输入职责。G 退出旧测试的空泛复合合同。H 每例在独立文档上精确报路径。原已闭合，本窗不复计。 |
| `packages/content/src/validate.ts` 的三个词表检查 | A 原表接受继承属性并落入内部异常，实测三入口均走错诊断。B 现有公开入口的错误表述继续使用。C 区分作者、共用与投掷的词表和路径。D 使用同一运行时自有键判断，类型表和上下文由原处维护。E 正式六红后修的断言核实际错误内容及合法对照。F 错误仍带对象中的精确位置。G 仅改三个入口的自有键判断。H 可经真实验证器注入文本型判别值。仅本段已复核，整文件 pending。 |

原正式红例 Vitest 6 红 51 绿，`constructor`、`__proto__` 在三入口均因实际错误是“未处理的判别值”而失败。随后三个查表分别要求真实登记项，沿用用户既有授权。首轮 typecheck 识别旧正控的 `statBoost` 旧写法，改用现行装备类型，未做任何强转。最终 Content 154 项、Reforge 投掷及世界用物 42 项、Editor 保存验证 12 项通过。Content typecheck 与改动四路径 Biome 零诊断。

原件在 `census/`。正式 `item-kind-red.json` 为 `e951c648f9778765cf1e478f511d227504e6de351ceb34b81013aeb91c134f18`，最终 `item-kind-final.json` 为 `c3065eaf93f6b4c69f67f1eb1f72182f0f9c5aef580f757e6c5b30a84c761d52`。复验命令在 Content 运行 Vitest 的三份职责文件和 `validate.test.ts`，反例阶段只运行前三份。原许可的物品 ID 和 effect 取值各自为独立合同，后续不外推到其它未经审核的字段。

## 三项既有形状留审复验

正式红例运行 Content 的作者条件、角色和技能三个专测，4 红、65 绿。对照判据为精确字段诊断、允许的六种比较运算、经验表的有限数字值域和动画落点字符串联合。修复后连相邻用物、投掷、隐藏成长和战后奖励共八文件 126 项通过，无诊断。原件在 `content/`，`shape-red.json` 为 `f204d62be978ab9c5f94030ddd6eef2d47fa43c1f47d22e611c2573a8dd521fe`，`shape-green.json` 为 `b0bd85f313e381a83261504eb3135f5bcd7da14cf8d1078029389a9651d01955`。二阶段法术的真实施法回归与阶段裁决见[法术取整卡](REFORGE-BATTLE-MAGIC-NUMERIC-1.md)。

## 共用形状与世界资源复审

`build allowed`，Codex 单一写入。最新主线与治理树同点，E2E 无 `packages/content/src` 写入。本片沿用已定义的字符串枚举、`GridPos` 有限数字坐标及资源只读真实登记项的合同。目标、菜单、用物属性、解毒档、投掷元素和毒分类在正式读取入口复现了数组误放行。正式作者场景入口放行了字符串实体坐标。真实资源抽取用同名未登记和已登记资源复现了内置属性误读。三个独立输入组均保留合法正控。

先跑 Content 五个职责文件，正式反例 8 红、105 绿。七例未抛指定形状错误，一例在未登记资源路径抛了数值错误。原件在 `content/content-contract-red.{stdout,stderr,json}`。只修等值校验、实体坐标与资源查表，保留所有合法枚举、坐标、同名已登记资源和现行文件格式。定向复验由原测试文件及 Reforge 加载、用物入口承担。

补证确认精灵图与 cue 的缺项诊断误把继承键当目录值，复用 `findAssetRecord`。另正式复现技能目标数组、未知技能效果和未登记的装备授予状态，均恢复已定义的词表。三份专测先 5 红、46 绿，合法同名图与音效仍通过。`routing-shape-red.json` SHA-256 `24385951ae9b799cb6994c6d2b6216379dd023d8f11b0a5e1520e809e759f245`。现行 PAL 294 个场景、8 名角色、13 种毒、234 件物品及 103 项技能经真实作者校验读取通过。

## 校验和装备职责重整

实读治理基点的 `validate.ts`、`item.ts` 与全部 `item.test.ts`，复查 `validate-author.ts`、`validate-runtime.ts`、`loadCurrentProjectCore` 和 `executeWorldItemUse` 的实际分派，并沿 `battle-player-input.ts`、菜单及 `ItemTab.tsx` 的装备消费者检查边界。仅 Codex 写入。2026-12-05 再 fetch，治理分支与 `origin/main` 同点 `3fa5113f162df23a3f497cc8d8c06f14054113d6`，活跃 E2E 在此切片源码无交集。

| 文件 | 八维核查与处置 |
|---|---|
| `packages/content/src/validate.ts` | A 当前作者与运行态入口复用地图、入口和实体空间校验，有限坐标有真实入口正反例。角色阈值要求数字，精灵图和声音按真实目录取。B 清除轻量 guard 和退役字段的陈述。C 空间校验直接读输入，移除只用于绕开旧脚本分支的场景副本。D 物品、技能和通用形状移至各自模块。E 作者与运行态证据分开，PAL 全场景读取补充实际输入。F 空间函数名对应职责，原公开校验出口继续可用。G 删除中间副本，保留旧调用的脚本验证次序。H 纯值输入，输入对象与诊断可独立检查。`ActorDef.battler.baseStats` 等留待后续核定达到运行时的实际校验层。 |
| `packages/content/src/item.ts` | A 复核装备持有、背包扣减顺序、世界作用域、外部请求交还宿主、随机门和提交生命周期。修复全队第二人漏写及缺失资源查表。B 修正启动期说明及失真的用例标题。C 装备派生与文案脱离世界结算。D 固定优先级的战斗形象和顺着已装备项枚举的加成各有遍历合同。E 世界用物实际目标输出、单次扣货、用户数据保真与缺项回退有红绿证据。F 装备、纯效果和宿主输出职责可追溯。G 保留兼容包装，退役须另核公开出口。H 纯效果通过注入随机源复验，资源执行和取消归 Reforge。永久属性降低池上限与当前值的取舍继续核定。 |
| `packages/content/src/item-validation.ts` | A 作者和运行态输入分别核脚本引用，正式用物、投掷和装备状态合法性验证。B 说明私有脚本为何按角色或场景代入共同合同。C 物品校验拥有 `checkThrowSpec`，内容装备派生归调用者。D 作者与 runtime 共用场景效果词表，保留互异的私有引用规则。E 两份入口对同名合法输入、错误诊断和原件保真负责。F 文件名对应外部输入校验。G 退出每次校验新建两个相同集合。H 无时钟、IO 或宿主依赖。保留对其它装备效果各字段与消费域的直接核查。 |
| `packages/content/src/skill-validation.ts` | A 校验技能目标、效果判别、基础与敌我动画覆写，同一动画守卫由投掷消费。B 保留速度到帧时长及全体吹飞限制。C 动画输入约束与物品世界机制分开。D 实际技能和投掷共享动画形状。E 唯一正式反例只改变对应字段，PAL 现有 103 项保持可读。F 函数分出动画、技能、效果。G 词表受枚举类型约束。H 校验为同步纯输入判定，媒体素材寿命在宿主。各效果载荷的非完整守卫仍需独立审查。 |
| `packages/content/src/content-validation-fields.ts` | A 对象、数组、必需键、可用键和数值守卫保留各自诊断与输入域。B 诊断清楚表述数值约束。C 通用叶拥有字段形状，调用方提供路径。D 对象和未知键检查只保留一份。E 实际作者、技能、地图和物品入口覆盖。F 名称描述具体字段合同。G 减少重复的同型 guard。H 纯数据。 |
| `packages/content/src/script-validation-shapes.ts` | A 完整核读，触发类型、距离和命令坐标保留精确字段合同。B 字段报错定位沿原文。C 名称与坐标留命令语境。D 对象和精确键委托给通用字段。E `author-script-core.test.ts`、作者场景及运行态引用校验访问实际调用。F 脚本形状与公共字段各自命名。G 退出重复实现。H 单条命令值即可独立复验。新承接路径。 |
| `packages/content/src/equipment-effects.ts` | A 派生按现时装备，形象另按固定槽位优先级及角色模板。B 去掉已经过时的 `phase3` 抗性和临时实现说明。C 封装纯装备读取，调用者决定如何呈现或装配。D 共享普通装备遍历，形象顺序独立。E 叠加、封顶、授技去重、卸装回退、装备优先等原合同均有直接对照。F 以当前领域名表达属性与状态。G 删除按属性名再建一份基础属性表。H 可用合法角色与物品 fixture 重放。 |
| `packages/content/src/equipment-effect-description.ts` | A 核 Editor 和 Reforge 读取，纯输出显示行。B 说明数值合行与特效各成行的显示依据。C 文案与战斗计算分离。D 共用现有名称解析。E 使用专测的精确可见字符串。F 路径与输出职责相符。G 清除物品执行器对文案规则的直接依赖。H 输入和名称解析均可注入。 |
| `packages/content/src/equipment-effect-description.test.ts` | A 对照 Editor 和 Reforge 使用的同一文案出口。B 标题按实际文字结果。C 只核文案。D 沿用原真气、技能和形象夹具。E 八例核正负符号、全角间隔、显示顺序、名称回退及空输入。F 与新输出模块同名。G 合并两处文案覆盖。H 纯对象与名称 resolver 足以复验。新承接路径。 |
| `packages/content/src/item.test.ts` | A 原 53 项全文核使用作用域、背包、库存、长期和暂时效果。B 修正旧矩阵的覆盖范围说明。C 装备派生与文案迁出。D 复用正式物品 guard。E 将原无用物能力的「穿戴仍可用」例改为正式非消耗装备，核回血、仍穿戴与空背包。F 余项按当前库存和用途命名。G 移出装备派生用例及重复。H 用独立世界和可控随机样本。原待核路径定向审核完成。 |
| `packages/content/src/item-equipment-effects.test.ts` | A 原 8 项全文并核迁入的槽位、状态和装备结果。B 解除已过时的零直测说明。C 仅覆盖实际装备派生。D 用已有 `heroActor` 替代空属性强转，使用合法 `body` 槽。E 多元素装备、学技数组、角色模板和状态去重承接四处重叠的合同。F 测试名按结果和角色层级。G 退出同一效果的简单重复。H 测试 fixture 不依赖宿主，缺登记项可独立复验。既有闭合路径不复计。 |

移文件时先冻结行为补丁，再将原实现转移。TypeScript 去注释打印核对 27 个函数身份，原件 `content-module-moves.jsonl`，之后的职责整理与边界修复有独立差异。校验及装备定向最终七文件 117 项，前 121 项，四项重复的去向见表。源码接线的较早一次十八文件 429 项。Reforge 世界菜单 24 项和施法相邻 52 项。Content 与 Reforge typecheck 复验零诊断，改动范围 Biome 零诊断。原件 `equipment-organization-{before,after}.json` 和 `content-neighbors-green.json` 保存在同一仓外目录。全仓门与覆盖率留到窗口冻结。

### 角色基础数据与用物上限

角色基础属性与初始装备表经项目加载后直接由 `instantiate` 消费。正式角色专测复现缺少边界，文本体力和 `null` 装备表各一红，29 例继续通过。守卫检查有限数字及物品 ID 的字符串类型。首轮相邻复验发现旧 `validate.test.ts` 两份空 `baseStats` 使七例报非目标错误，改用既有合法角色夹具后原断言通过。上限规则按[用户裁决与红绿回归](CONTENT-WORLD-ITEM-MAX-POOL-1.md)处理。最终 229/52/112 项分别在 Content、Reforge、Editor 定向通过，原件在 `content/`。本片 `item.ts` 原待核路径达到候选完成口径，`validate.ts` 的敌方数值及其他后置守卫仍须核清实际边界。

### 固定目录和审查条目的无效输入

原 `testing-source-maintenance` 三个源载体重新计算 Git blob、SHA 与原路径，签名及引用保全见 `source-maintenance-pins.jsonl`。真实位置消费者对 `null` catalog 和缺失的维护条目各一红，均是实际 TypeError。沿现有结构诊断修复，Owner 负例分别核位置、原件和模板的不同错误。原八项加两项共十项通过，stderr 零字节。`source-maintenance-red.tap` 与 `source-maintenance-green.tap` 保存完整反例及复验。沿用本窗已登记逐文件结果，重复核查不增加完成数。

## Reforge 场景入场专测

核 `SceneEntrySession` 真实调用 `hostSceneEntryReveal → startReveal → finishSceneEntryReveal` 及脚本 runner 对并行入场的等待。两原专测全文核读，活跃 E2E 的分支差异与现行测试目录均无这两个路径的写入或直接来源绑定。保持产品源码。

| 文件 | 八维核查与处置 |
|---|---|
| `packages/reforge/src/scene-entry-session.test.ts` | A 验证准备期旧帧、揭示状态、同场景令牌替换、取消和无旧帧入口。B 标题收回未经过宿主的加载失败和读档归因。C 保留会话状态合同。D 共同使用真实 `SceneReveal` 形状。E 五种独立失配各核确切诊断、旧帧和原计划可继续。F 路径按会话命名。G 相同 `cancel()` 断言收敛为一个真实作用域。H 不依赖真实计时、素材或全局。原待核路径定向通过。 |
| `packages/reforge/src/scene-entry-session.boundaries.test.ts` | A 原 scope 为揭示参数校验与令牌隔离。B 去除任务编号与宽泛覆盖承诺。C 两组都属于同一会话。D 合并合法 cut、fade 和 dither 夹具。E 原出入时长、抖动时长、方式、令牌失效及 cut 正控继续验证。F 独有契约迁到会话专测。G 退出固定令牌必须是 1 和 2 的实现细节断言。H 全部保留纯会话可复验性。原待核路径退役。 |

原专测 11 项，归并后会话 12 项，实际脚本 runner 20 项相邻通过，stderr 零字节。原件 `scene-entry-tests-before.json` 和 `scene-entry-tests-final.json` 同本窗口仓外目录。对连续两项外围动作一方失败时的会话所有权保留核查，生产 `scene-entry-session.ts` 尚未升格。

## Reforge 标题菜单

`build allowed`，Codex 单一写入入口选择、缩略图归属及已裁决的错误回传。活跃 E2E 与本片写入路径无交集。现行作者入口校验允许 `__load__`，标题菜单须保留实际登记的入口，并把附加读档行按其位置解释。一次仍在读取的目录请求合并重复确认，离开菜单时停止推进旧读档任务并释放位图。用户批准读取失败沿用[现有启动错误页](REFORGE-OPENING-LOAD-ERROR-1.md)。

正式运行五红九绿。四个业务红分别是合法入口误打开读档、双读目录、退场后仍读缩略图和关闭浏览时未释放位图。另在真实 MemorySaveStore 读取合法缩略图后模拟读取拒绝，外层未获得错误，报告同时含一条未处理拒绝。临时探针已退出治理树，`opening-behavior-red.{stdout,stderr,json}` 保留原件。共用浏览器夹具的纯整理在改产品前独立复验 15 项，零 stderr。

| 文件 | 八维核查与处置 |
|---|---|
| `packages/reforge/src/opening-menu.ts` | A 启动壳装配真实存档仓、入口和菜单资产。实读标题、读档、在途与退出边界，修复合法入口、合并读、迟到读取、位图释放及错误转交。B 同步真实 17 像素步进、观察标识和启动壳错误归属。C 菜单拥有 RAF、键盘和本轮解码图，启动壳拥有错误页。D 复用正式存档 reducer、列表绘制和错误页。E 真实存档、真实按键、延迟和两类宿主状态。F 读取中和已关闭分别表达。G 删除无外部消费者的帧时钟状态与重覆清理。H 生产菜单支持可观察帧和依赖注入。原待核路径定向通过。 |
| `packages/reforge/src/opening-menu.flows.test.ts` | A 真实标题、读档翻页和选择结果。B 去卡编号，标题描述实际断言。C 只覆盖键和可见流程。D 共用真实资源夹具。E 未绑定键、首末索引、合法 ID、空槽和真实选择逐项有状态或像素调用证据。F 文件名按菜单流程。G 相同未监听按键合成一组。H 完成后清除帧与捕获监听。 |
| `packages/reforge/src/opening-menu.glm-q.test.ts` | A 原五例保留导航和读取合同。B 清理作者、编号和覆盖声明。C 键入合同迁入流程，缩略图读取迁入 IO。D 共用真实存储夹具。E 首页面观察精确到光标，缩略图使用现行 `m01/m02`。F 退出作者命名。G 两个标题未处理键例合并，三个独有结果随职责转移。H 正常退出和失败均由独立宿主回收。原路径退出。 |
| `packages/reforge/src/opening-menu.io-lifecycle.test.ts` | A 实际 Memory 与 IndexedDB 接线，分别检验读取重进、无图槽、迟到目录和迟到解码。B 清除转述旧任务表，标签描述可见结果或所有权。C IO 与帧驾驶同一菜单。D 共用真实存储和有界任务边界。E 取消晚图 `close` 的反控只红该用例，旧空槽和正常读取继续覆盖。F 隔离持有和再次读取。G 清除重复菜单构造。H 迟到门控释放、临时数据库关闭。 |
| `packages/reforge/src/opening-menu.observation.test.ts` | A 实际 render 后读状态并沿键确认。B 明确快照的消费时点。C 只验证只读观察。D 复用正式架设。E 冻结、空初态、退出后零新增与正确入口各有断言。F 按观察接口命名。G 删除重复工程与位图准备。H 靠已观察帧复验。 |
| `packages/reforge/src/opening-menu.test.ts` → `opening-menu-music.test.ts` | A 验标题包装器正常、异常和未配置分支。B 未配置音乐与角色数无关。C 只测试标题临时音乐。D 使用实际函数和合法 `m01` 结果。E 顺序判据是先停音乐再返回结果。F 文件名按生命周期。G 移除无调用关系的假世界音乐断言，拆开异常和缺少配置。H 无浏览器全局。原路径迁移。 |
| `packages/reforge/src/__tests__/runtime-shell/opening-menu-fixture.ts` | A 真实壳、正式档案与合法图像，延迟从浏览器边界注入。B 输入类型描述可选用途。C 正常架设和收口集中。D 共享五份旧测试的相同加载语义。E 独立暴露读取、可见快照、位图和完成结果。F 按实际 runtime-shell 消费。G 减少重复初始化和猜测初值。H 架设失败时关闭宿主，完成测试各自等待真实帧。新承接路径。 |

四个既有合同的修复先通过 18 项。去掉迟到解码分支的 `close()`，只指定的新例因实际释放次数为零失败，源码逐字节恢复。原件 `opening-resources-final.json` 及 `opening-late-decode-counter.json`。五个原待核测试路径达到候选完成口径。错误归属通过实际启动壳补验，`boot.test.ts` 验证第二个槽位读取失败时画出原因、释放第一张图、撤下键监听和帧。迟到解码失败的专测以完成之后的绘制数量为判据，排除旧菜单再清屏。原菜单实现定向通过，已接受的启动壳测试路径重验不复计。

## Reforge 运行态执行与工具

实际 `ScriptProjectRuntime.runner` 按会话或 signal 注入预算，`RuntimeScriptRunner` 接当前叶方言，继续由共享核心推进。保存装配的 `validateContinuation` 沿同一适配器。阶段依据为[脚本系统](../../phase2/specs/script-system.md)的真实计时、零时间保护及可续接合同。以下路径与活跃 E2E 写入无交集。

| 文件 | 八维核查与处置 |
|---|---|
| `packages/reforge/src/runtime-script-runner.ts` | A 完整读叶类型适配，实际宿主从实体执行和存档续接调用。B 说明复用控制流、进展和战斗分支。C 仅绑定方言，状态和取消归核心及宿主。D 复用执行核心，无平行编排。E 真实 authored 载入与编译后执行走该构造。F 类型名表达运行态。G 保留现行构造和类型出口。H 可注入合法宿主、signal、解析器和预算。 |
| `packages/reforge/src/unified-script-core.test.ts` → `runtime-script-execution.test.ts` | A 全文对照现行脚本设计，覆盖阶段、分支、循环、共享根和预算。B 去掉迁移过程注释。C 编译与实际执行观察在同一流程。D 共用合法 Host 和可传预算。E 确切检查实际发放次序，真实 ProjectRuntime 自动改选也受稳定预算约束。F 路径按运行态执行命名。G 长巡逻的输入始终越过实际零时间限额，移除阶段和宿主 fixture 强转。H 分阶段运行独立返回效果及 cursor。原路径迁移。 |
| `packages/reforge/src/hash.ts` | A 开战校验、保存续点和已冻结资源都读准确的字节视图，缺 Web Crypto 提示原因。B 函数名包含哈希算法。C 只负责计算，取消、读写和快照归宿主。D 由三处同型消费共享。E 以 `abc` 固定 SHA 核缓冲切片和在途修改，缺实现单独拒绝。F 输入输出类型清楚。G 保留防底层视图尾部和异步变化的拷贝。H 使用平台 Web Crypto，可独立复验。 |
| `packages/reforge/src/defined.ts` | A 原实现全文及标题光标调色板的缺值防御，只有缺值才抛。B 说明对应的类型约束。C 单一值边界，无 IO。D 同型数组索引可复用。E 实测 0、false、空串保留，null 和 undefined 分别失败。F 名称与类型收窄一致。G 无多余出口。H 无全局状态。 |

定向 Reforge 53 项，stderr 零字节。原件 `runtime-script-execution-final.json` 与 `runtime-leaf-contracts.json`。已闭合的预算源和项目执行专测依本次实际调用复用，原路径不复计。

## Reforge 实体触发专测

`build allowed`，Codex 单一 Owner。全文核原 `run-entity-trigger.test.ts` 和 `run-entity-trigger-root.test.ts`，两者均从 `ScriptProjectRuntime.runCommands` 进入明确的子活动调用。复核 `guardInvocation`、`invokeEntityTrigger`、真实 lease 关闭与[同场景调用合同](../../phase2/specs/script-system.md#显式执行实体交互方案)。两路径无当前 E2E 写入或现行 catalog 绑定。冻结覆盖率路径待统一门对账。

| 文件 | 八维核查与处置 |
|---|---|
| `packages/reforge/src/run-entity-trigger.test.ts` | A 独立执行、显式子调用、会话替换和六种受限命令均由正式 runner 处理。B 说明何时需要等真实暂停点。C 授权与游标属于生产 runtime，夹具只控制外部副作用。D 复用队伍和任务等待类型，子实体在构造引用索引前登记。E 缺实体和异场景各核精确原因，六类限制先核零副作用再验根调用实际执行，两个竞争者在释锁前各自进入等待。保全续点与父尾断言。F 文件按实体触发能力命名。G 两项同轴旧来源合并，删除固定 40 个 Promise 跳数。H 活动期通过可控的等待标记及任务回合观察，关键门控经 finally 回收。原待核路径定向通过。 |
| `packages/reforge/src/run-entity-trigger-root.test.ts` | A 两项均经同一真实根调用与相同故障窗口。B 旧任务式标题移出活跃代码。C 与实体触发合同同属运行时。D 复用主专测的场景、动作、signal 和保存快照。E 退出前最后副作用红例迁到 `external session replacement during the last awaited child effect prevents the parent tail`。同 signal 重叠与从根恢复迁到 `overlapping calls with the same exact signal retain only their own scope registrations`，两例均有实际在途前提，保留旧游标和无副作用判据。F 退出单独的开发期反控命名。G 两旧例均有更强承接。H 最新门控可重复，历史原件从基点 Git 恢复。原待核路径退役。 |

两文件并存时 34 项通过，退役后主专测 32 项通过。合集 `opening-and-entity-trigger-final.json` 是 10 文件 105 项，stderr 零字节。由实际按键到现有错误页的正式红例另见标题读档卡。

## Content 敌人定义输入

正式作者加载 `loadCurrentProjectCore → validateAuthorEnemies → validateEnemies` 和编辑器 `assertProjectSaveValid` 共用这条形状边界。战斗 `freshEnemyState` 直接取 health，奖励器直接累加 exp/cash，`performSteal` 和 `applyEnemyEquivItem` 分别受数量和概率约束。原校验只确认有 stats 键。有效作者敌人夹具的七个单点修改全部漏报，合法有符号属性、零值和偷钱标识正控通过。仅落实既有字段类型。PAL 153 条原作者敌人均通过生产校验，实际包括负防御、负武术、零奖励和两类附加能力。

| 文件 | 八维核查与处置 |
|---|---|
| `packages/content/src/validate.ts` 的敌人段 | A 补齐 stats 对象、有限数值、五行抗性、双动布尔及两类可选物品字段。B 注释明确战斗消费者和跨表责任。C 保存和加载复用形状，战斗核消费已通过的输入。D 复用有限数原语与五行字段集合，战场顶层严格键合同单独维持。E 七项正式反例跑在作者真实入口。F 命名按敌人属性、敌人定义和物品用途。G 沿用数据中的负值、零值、偷钱标记和可选性。H 纯校验可隔离。敌人字段本片成立，整份文件的剩余后置合同继续留审。 |
| `packages/content/src/enemy-definition-validation.test.ts` | A 使用登记敌人、正常战斗属性及项目内的物品引用。B 用例逐条描述实际字段越界。C 形状留在专测，战场演出、AI 与引用归相邻套件。D 复用作者参考工程与独立快照。E 逐项核精确报错和未改输入，原混合专测中的敌人音效迁到合法夹具。F 路径说明敌人定义。G 无新空对象或假观测。H 纯同步调用。新增承接路径不计入原路径数。 |

原件 `enemy-definition-red.json`、`enemy-definition-content.json`、`enemy-definition-editor.json` 及最终同批 Reforge 原件。Content 212、Reforge 105、Editor 36 项定向通过，stderr 零字节。原 `validate.test.ts` 其余广域章节未在本片关闭。

## Reforge 存档连接

全文核 `save/store.ts`，实际调用为 `bootGame` 启动时按 project/workspace 选存储实现，标题只读 meta/thumb，局内保存与读档分别写三表事务与读取载荷。活跃 E2E 的差异没有该实现或专测路径。浏览器打开拒绝留在实例中，队尾虽继续调度仍永久读同一失败。用户允许后续显式访问重新打开，详见[回归](REFORGE-SAVE-OPEN-RETRY-1.md)。

| 文件 | 八维核查与处置 |
|---|---|
| `packages/reforge/src/save/store.ts` | A 同一打开失败传给所有当前等待者，下一次显式访问重建连接，写入只在完整事务后兑现。B 注释说明共享拒绝与后续打开的时点。C 启动和局内菜单拥有报错表现，存储器拥有连接和事务。D 同一连接供三类存取复用，内存实现保持独立克隆。E 合法 scope 和存档下成功读取三表，失败后空目录核存储未写入旧输入。F 名称区分打开与各个存取。G 成功连接继续复用，释放已失败的申请。H 可注入真实事务测试工厂，不需要改全局生产设置。原待核路径达到候选完成口径。 |
| `packages/reforge/src/save/store.isolation.test.ts` | A 原隔离与回滚仍适用。B 新标题记录明确第二次访问。C 通过公开存储对象观测三表。D 复用项目、构建载荷和真实读取夹具。E 同一初始异常一次打开，恢复后证明真实数据入库和持久读取。F 保持隔离专测路径。G 并入共享失败和可恢复连接的单一用例。H 每例局部工厂与临时连接，无真实用户档。原已审路径重验不复计。 |

## Content 校验职责与旧专测去向

全文核原混装 `validate.test.ts`。同一校验外观继续供 Reforge 加载、Editor 保存和 PAL 发布读取。启动、战场及敌人分别移至各自模块。三段搬移逐段复算源函数字节，见 `validation-module-body-moves.txt`，故障修复以先前保留的反例与提交层为依据。E2E 无此组源写入和目录锚点。

| 文件 | 八维核查与处置 |
|---|---|
| `packages/content/src/validate.test.ts` | A 原有场景、角色、精灵、技能、战场、物品、开局和 locale 各入口均逐段核。B 删除历史卡号、测试作者标记和“非空初始仙术数组”的过时声称。C 按下方能力映射移交。D 复用各守卫合法夹具。E 原音效负例同时给了坏图标，可能在到达音效前即通过，已换只坏音效反例并核精确路径。类型负例交编译，重复资源与状态轴合并到强断言。F 原通用名称退出。G 同轴、同载体断言合并，独立失败分支与正例保留。H 各域仍是可隔离纯校验。原待核路径退役。 |
| `packages/content/src/project-startup-validation.ts` | A 入口清单、默认选择、独立版本和世界形状沿用。B 注释说明 shape 与跨表检查边界。C 承接工程启动与世界初值。D Editor 资源校验继续经现有窄出口。E 合法双入口、错误稳定 ID 与版本分轴。F 入口校验与命名相符。G 外观仍保有原出口，未增加中间投影。H 注入索引和错误路径即可独立运行。 |
| `packages/content/src/battle-definition-validation.ts` | A 场地与敌人各自保留既有校验及错误路径。B 明确黑底、战斗读取及引用归属。C 战斗数据分离，交叉引用不进形状守卫。D 两表同一五行字段集合，角色与敌人共用音效守卫。E 非法敌人属性与场地精确字段均有专测。F 文件名说明定义级约束。G 保留各自严格字段策略。H 不读取工程或全局。 |
| `packages/content/src/content-validation-fields.ts` | A 同一音效叶保留缺省语义和 AssetId 诊断。B 语义由函数名和上下文参数表达。C 只负责局部字段。D 确认角色、敌人均采用相同可选音效数据，集合由各域传入。E 两域负例同时通过，数值原语仍核边界。F 助手职责按字段命名。G 去掉同模块隐藏的专用位置限制。H 纯函数。 |

| 原合同 | 现行测试与判别依据 |
|---|---|
| 场景三种实体、重复所有者与方向 | `author-scene-validation.test.ts` 经正式作者场景守卫，已存的恰一 owner 断言更强，新增三种合法位置及 zone 方向负例。现行 zone 类型由类型约束直接核。 |
| 启动版本、入口选择与世界资源／状态 | `project-startup-validation.test.ts` 与 `world-start-validation.test.ts`。保留双入口的世界不同、旧字段、无效 id、越界资源、三种播种和错误路径。在途资源由实际入口位置命名。相同身份、空键及阈值由较强的现有用例承接。 |
| 旧软换行 | `locale.test.ts` 直接隔离默认拒绝和显式允许，非文本依旧拒绝。 |
| 角色与精灵注册 | `actor-validation.test.ts`、`sprite-definition-validation.test.ts`。角色初始仙术、音效、画像、战斗引用和伤亡药效各核确切字段。精灵库用已登记的 catalog、真实动作与指定时间，退役字段和重复标识独立失败。 |
| 战场和技能 | `battle-field-validation.test.ts` 与 `skill-validation.test.ts`。黑底、五行结构与稳定场地编号分开。技能费用、分支、吹飞、旧音效和限次保留。 |
| 物品 | `item-equipment-validation.test.ts` 核装备用途的空映射、合法身份及无旧字段。`item-use-validation.test.ts` 分别核图标和音效字段。`item-throw-validation.test.ts` 保留八个独立整数路径及现有空效果断言。`item-use-policy.test.ts` 保留多用途、空场景效果、运行态私有脚本及配方组合。 |

当前定向 13 文件 291 项，Content typecheck 及 stderr 零诊断。原件 `validation-responsibilities-final.{json,stdout,stderr}`。`validate.ts` 的旧运行态场景出口仍由若干专测及夹具读取，待处置后再关闭外观文件的全部边界。计数只增加旧混装专测一个原路径。

## Reforge 精灵呈现专测

全文核两份旧专测及 `WorldScenePresentation.sprites`。实际世界绘制从 `main.ts` 传入有效实体、脚底位置、队伍归属、解码帧与动作帧。读取现行场景的 `activeScene` 和精灵定义。旧专测路径无活跃 E2E 写入和当前 catalog 绑定。现行证据直接引用呈现源与基础专测，二者原位保留。

| 文件 | 八维核查与处置 |
|---|---|
| `packages/reforge/src/world-scene-presentation.glm-next-wave.test.ts` | A 可见性、覆盖和编号列表从真实投影入口消费。B 旧任务/模型名称移出活跃专测。C 三项同属精灵投影。D 与旧残差共用纯帧夹具。E 旧清除反例同时改步相且只断言帧有异，迁为相同步相下两实体的精确帧和单清／全清另验。稀疏列表为明确坏输入，由合法单槽控制和既有错误文案判别。F 按精灵投影命名。G 删除未参与用例的 Canvas 和 Renderer 替身。H 投影若调用其画布端口会明确失败。原待核路径退役。 |
| `packages/reforge/src/world-scene-presentation.residual.test.ts` | A 覆盖当前队伍身份、解码与遮挡、行走和姿势。B 去掉声称旧布局时钟优先的测试标题。C 普通渲染装配仍由基础专测承担。D 共用完整角色和帧输入。E 同尺寸的初始帧以对象身份区分，替换队伍与缺队长媒体各有判据。旧空队伍案例的编外跟随身份仍由有效队伍的例子覆盖。作者精灵已拒绝旧循环布局，显式动画与动作竞争改用合法静态定义，循环算术另有 `sprite-anim.test.ts`。F 路径体现职责。G 去旧布局、非法空队伍及重复装配。H 单步选帧和图层可独立核。原待核路径退役。 |
| `packages/reforge/src/world-sprite-projection.test.ts` | A 九项沿真实选帧、归属与可见性。B 标题与实际业务行为同一范围。C 只核投影输出及帧记录。D 两旧套件共用输入与可读独立判据。E 帧选择、当前尺寸、槽位与层的结果可独立比较。F 文件反映精灵投影。G 合并多份无必要的画布装配。H 用主动拒绝的绘制端口核纯投影边界。承接路径不计入原文件数。 |

`sprite-anim.ts` 的注释按实际调用修正，循环布局收到显式动画时仍可推进，循环时钟排在显式帧之后。两旧专测、承接与相邻套件一次定向 41 项，stderr 零字节。原件 `world-sprite-projection-with-originals.json`；其中承接及继续保留的相邻文件 31 项。两旧专测退出后，这组测试文件净减少 4,094 字节。

## Reforge 抖动溶解

实际绘制由启动宿主采集一次端点，按实绘时钟推进 72 步，并用项目当前调色板计算 RGBA。入场揭示和独立命令快照共享活动控制器，取消由宿主在失效时按活动所有者处理。`dither-transition.ts` 继续作为现有调用入口。控制器实现逐字迁到 `dither-transition-controller.ts`，检查原件 `dither-controller-body-move.txt`。该组源码、专测和夹具无当前 E2E 写入或 catalog 绑定。

| 文件 | 八维核查与处置 |
|---|---|
| `packages/reforge/src/dither-transition.ts` | A 核开始、替换、所有权取消与结束兑现，以及帧内写出和正式 E2E 取证。B 活动 owner、效果来源与帧状态的约束对应真实调用。C 原入口持有控制器，像素数学使用独立模块。D 两类特效沿原入口复用纯渲染数学。E 类体逐字节一致，原时钟和三个取证锚定向通过。F 生命周期入口保留原有职责名与导入路径。G 精简像素实现与活动态之间的交叉。H 可注入快照和取消信号，测试确定性恢复。原待核路径定向通过。 |
| `packages/reforge/src/dither-transition.test.ts` | A 原数学与活动态均全文核。B 单独测试部分访问时两帧的 alpha 归属。C 像素归调色板专测，保存端点与结束归控制器。D 复用确切 RGBA 数据。E 首访、明暗收敛、不连续步、逻辑像素、正常完成与替换均保留。F 按现行职责分组。G alpha 单例合入双色前置，背板反例使用更强的异视图。H 活动 Promise 正常落定。原待核路径退役。 |
| `packages/reforge/src/dither-next2.glm-q.test.ts` | A 原 14 项像素和控制器均核真实入口。B 去历史代理／批号及缓存命中推断。C 11 项归调色板，三项归控制器。D 共用正式纯帧构造。E 重复颜色、独立 G/B、同距、索引零、颜色快照、偏移／容量、同背板、零预算、二维格及三个错误归属均承接。F 按职责替代作者后缀。G 去重复恒等论断。H 所有画布输入为可复验数据。原待核路径退役。 |
| `packages/reforge/src/__tests__/glm-q/next2/dither2.ts` | A 256 条完整 RGB 及四通道帧实际被两份专测使用。B 删除历史指令和覆盖范围宣称。C 仅负责合法像素夹具。D 正常、同色和负例使用同一构造。E 期望由独立像素常量验证。F 迁到 `dither-palette-fixture.ts`。G 元组由类型推导，合并重复色表。H 没有 DOM 和共享可变数据。原待核路径迁移。 |

两旧套件及承接一起定向 58 项，stderr 零字节，其中继续保留 33 项，包含实际长帧和换场相邻专测。两旧套件 25 项迁为 24 项。专测与夹具净减少 2,475 字节。原件 `dither-separated-plus-adjacent.json`。统一工具门随后发现六个 E2E AST 调用仍从原路径读取起手、完成及取消。控制器完整类体按基点字节保留在 `dither-transition.ts`，像素计算移至 `dither-palette-transition.ts`，原入口转出既有像素合同。三种实际源码锚各出现一次。纠正后五套件 49 项及 E2E 工具 492 项通过，stderr 零字节。原件 `window-e2e-tools.stdout` 保留六次指定失败，`window-e2e-tools-anchor-fixed.stdout` 保留完整复验。

## 旧场景出口与实体形状

2026-12-05 用户批准退役 `validateScenes`。`build allowed`，Codex 单一写入。真实项目入口 `validateAuthorScenes → validateBaseScenes` 保持。七个旧测试或夹具消费者逐项核对。Content 的地图编号专测迁到正式作者入口。地图目录专测使用真实加载后 `toEditorState` 的投影，工作台夹具使用作者形状。脚本树摘要走同一作者校验。三个已验证作者数据的预览／指令夹具各移除一次重复验证。仓内产品、测试及工具检索无剩余引用。Content 121、Reforge 31、Editor 361 项定向通过，三包 typecheck 与 8 文件静态检查零诊断。原件 `scene-export-{content,editor,reforge}.json` 及可重放文件清单。

正式作者场景入口随后证实八个漏报，分别为数字／空白实体 ID、非文本 actor／sprite、false 的 zone、错误的显隐／碰撞类型及文本画序。没有进入跨表引用和世界索引前这些数据即被当成通过。红例同批 8 失败、20 通过。校验按现有 `EntityBase`、`EntityRef` 和生命周期 id 合同拒绝这些形状，保留布尔 false 与画序零。PAL 的 294 个作者场景和 5,078 个实体经实际作者入口验证。Content 49、Reforge 34、Editor 21 项定向通过，stderr 零字节。原件 `entity-definition-{red,content,reforge,editor}.json`。

| 文件 | 八维核查与处置 |
|---|---|
| `packages/content/src/validate.ts` | A 全文核对阶段、角色、精灵、毒、地图实体及 locale 的实际加载与保存契约。分类、有限数值、作者形状与跨表边界均由真实入口覆盖。B 校正形状注释和战场注释位置。C 工程启动、战斗定义、技能和物品各归独立模块，本入口保留当前投影与校验接线。D 同一坐标及类型原语共享，脚本方言与引用检查各归其层。E 原混装专测按独立合同迁移，实体八项红绿经作者入口复验。F 删除多余类型转述，名称对齐职责。G 退役无生产消费者的旧出口及重复检查。H 纯 JSON 入口可直接验错误和合法数据。原待核路径候选完成。 |
| `packages/reforge/src/author-io.ts` | A 从实际 Editor 包加载此子路径，验证经过真实作者 IO 的工程读取、资产解码和稳定读取签名。B 头注明确无游戏启动壳。C 此入口只聚合作者读写领域依赖，状态归 source／项目保存事务。D 与 UI、命令行编译和作者目录导出共用同一实现。E 在无 DOM 的 Node 中从治理树实际解析出 26 个运行时出口，五个函数身份与 trialId 正负结果实测。F 名称与包子路径相同。G 保留两个真实入口区分的用途，未发现需在本片移除的包装。H 类型和读取端口可注入。原待核路径候选保留。 |

## 脚本命令、续跑与编辑器换场

逐文件复核以下六个原待核路径。命令通过 Game 和作者预览共用的 `ScriptProjectRuntime.runCommands` 进入正式编译与宿主。续跑对照 SAVE12 帧、自动行为租约及当前 runner，脚本时钟对照作者脚本的场景入场和时间线合同。E2E 已有提交及在途文件在治理树只读。全仓门随窗口冻结执行。

| 原路径 | 八维核查与处置 |
|---|---|
| `packages/reforge/src/script-project-core.wave2.test.ts` | A 命令改走正式项目宿主、编译及执行支路，核先后顺序、跨请求会话和取消。B 去掉波次号和未区分的宿主口径。C 状态写入与过期移动按不同生命周期分到两份专测。D 单一合法场景与队伍夹具。E 先观察加法的两次结果再核覆盖，同批状态发布验证全部目标，移动取消核作用域和已提交端点。F 文件及标题表达观察对象。G 条件独有输入已由 `script-conditions.test.ts` 与真实变量命令承接；无独有业务判据的等待／条件委托退出。H 只抽象真实宿主依赖，按实际结果断言。原路径按职责退役。 |
| `packages/reforge/src/__tests__/coverage-wave2/a-project-host.ts` | A 原夹具全部调用通过项目 runtime，重新使用实际一人队伍和两处经校验场景。B 注释与后继入口相符。C 仅装配世界、会话和结果观测。D 复用 `script-world-fixture` 的项目／宿主设置。E 独立快照和明确端点是判据，读取曾提交位置身份可判重复写入。F 迁到 `script-command-host.ts`。G 删除无消费的 effect 记录、类型、两套命令数组和单条转运。H 两种会话切换各有独立控制。原待核夹具迁移。 |
| `packages/reforge/src/script-runner-core.test.ts` | A 20 个原生身份的暂停、游标、嵌套、揭示和着色时钟均按真实 runner 复核。B 空步骤说明改为实际可观察的 settlement 门。C 按调试、场景入场、并行时间线与共享调用划开，其余保留步骤游标职责。D 编译和游标探针共用，视觉帧改用已验证的共用帧端口。E 空步骤核真实门已进入、阻塞及继续，UI 时钟依旧以明确游戏拍和角色先后为判据。F 保留核心流程文件，拆分路径对应各自生命周期。G 删除从未设置的默认确认／条件队列与重复帧装配。H 外部等待与时间仍可单独控制。原路径候选完成。 |
| `packages/reforge/src/script-runner-core.gates.glm-q.test.ts` | A 旧十项分别追到游标、共享解析、前置条件和入场能力。B 已不存在的 boundary 检查去掉，digest 和 timing 用正式编译缓存分别判别。C 共享缓存和主体控制流按职责归档。D 复用合法编译及 spy 以外可见的游标与叶子轨迹。E 错身份、过期版本域、缺实体、能力缺席各核未写与准确错误；真假条件核真实后继。F 角色和失败来源用明确名称。G 常量自比退出，真实编译版本合同由已有 `script-compiler-core.test.ts` 约束。H 使用局部合法共享脚本及独立受控解析器。原路径退役。 |
| `packages/reforge/src/script-runner-core.host-lifecycle-1.test.ts` | A 按自动运行时校验合法控制帧，区分续跑、提交、迟到结果和帧深。B 删除历史编号，明确已完成效果与持久写入边界。C 迁到续跑执行专测，续跑位置验证仍在原独立模块。D 复用编译与宿主探针，保留 checkpoint 控制独立。E 旧三个恢复用例改核奖励数值，旧异常例实际在进入移动前抛错遗留假绿，新例准确在移动发布窗口注入错误并核原身份。F 新名 `script-continuation-execution.test.ts`。G 删除无实际触发的回执层，旧复合用例按 stop 和正常异常分开。H 精确控制 active frame 和空栈发布，复用固定反控原件。原路径退役。 |
| `packages/editor/src/core/playback.scene-transition.test.ts` | A 十项分别核场景载入、真实入场脚本、起点规则、资源准备及运行归属。B 新题名写明运行期覆盖键与读取结果。C 真实预览对象由测试关闭，脚本状态在预览作用域。D 复用正式作者场景、目录及预览夹具。E PAL 006 真实资料、合法同名场景、独立资源失败、在途旧请求与运行态写入都有相异判据。F 路径聚焦换场生命周期。G 无新增独立宿主伪实现。H 可逐拍复验 UI 内容与源场景保真。原路径候选完成。 |

旧波次中变量写入归 `script-world-mutations.test.ts` 的累加和替换，屏幕震荡、位置及多目标通知各有独立用例。原六项移动均归 `script-entity-movement-commit.test.ts`，场景／会话漂移分别执行。旧 runner 调试四项迁 `script-runner-debugger.test.ts`；入场先后、节奏及 fade／body 两种先结束迁 `script-scene-entry-execution.test.ts`；双人时间线两项迁 `script-timeline-execution.test.ts`。共享脚本七类拒绝和正例归 `script-shared-call-boundaries.test.ts`。既有持久游标继续留 `script-runner-core.test.ts`，其原并行时间线与共享用例以原全名追溯，唯一改题名的空流程用例为 `an empty flow waits for its settlement gate before publishing its cursor`。

把错误吞没限制在同一个提交发布点做定向反控。旧用例仍通过，新 `dispatches the storage error at the live checkpoint inside the motion commit` 在原异常断言处失败，因 Promise 已成功结束。反控只选定这两个身份，stderr 为该次失败报告。恢复后产品源码 SHA-256 为 `bcbb446a84e1189f68a7382bf4738b69970039902d239bc4f53aea0644a0bebe`，与基点一致。源差异、原件和恢复见 `checkpoint-suppressed-error.{patch,json,stdout,stderr}`。

编辑器预览用合法场景 ID `constructor` 复现。另一个场景写出地图覆写后，切到这个未覆写场景就把继承函数传给资源准备。另一例登记同名覆写则正常。按 2026-12-02 授权从实际自有项读取，复用运行时场景切换的键所有权规则。原例 9 绿 1 红，修后同入口与相邻 5 文件 45 项全绿，stderr 零字节，Editor 类型检查通过。原件 `scene-map-ownership-{red,green}.json`。本次窄修只给 `playback.ts` 的换场分支授证，文件整体继续待核。

正式命令、运动、绑定与条件相邻定向六套件 67 项。脚本核心、现行续跑、宿主和保存两代重叠定向十一套件 121 项，含已退役原专测八项。两轮 stderr 均为空，Reforge 类型检查通过。原件 `script-world-movement-final.json`、`script-runner-organized.json`。新增承接文件独立登记。原 `BaseScriptProjectRuntime` 仍是包级出口，仓内仅见旧保存主持专测实例。实际游戏走 `ScriptProjectRuntime`，后者只复用前者文件里的基础宿主。两份实现分别留给后继所有权整理，当前不授全文件信用。

## 编辑器作者脚本预览专测

现行入口是 `SceneScriptWorkspace → Playback.playCanonical → ScriptProjectRuntime`。用户已接收的预览合同是作者数据与演出态隔离，加载／资源就绪之后才替换活动画布，完成或重置返回入口。旧 Canvas fallback 在没有作者流程时传空 steps；专测显式喂入的旧投影 steps 没有现行作者流程消费者。旧生产接口暂保留。本切片按实际作者合同迁移有效测试，未变更旧入口。实体初态卡的跨场景交付 `2611f069f` 已在主线，旧实施分支与工作树已退出，在途 E2E 的脚本编辑器和静态路线路径由原 Owner 持有。[预览约束](ED-ENTITY-STATE-PLAN-1.md#2026-11-04-跨场景预览实施准入)

| 原路径 | 八维核查与处置 |
|---|---|
| `packages/editor/src/core/__tests__/playback-canonical-fixtures.ts` | A 保留正式作者场景、flow 和库守卫，独立保存显示与作者输入。B 注释对应实际双份状态所有权。C 测试负责时钟和关停，fixture 只提供作者场景。D 控制、显示和查询共用同一合同。E 输入快照独立，复跑后继续核之前一轮。F key 与预览用途一致。G 移去重复旧场景校验。H 每轮保存独立对话、共享脚本和显示状态。原路径候选完成。 |
| `packages/editor/src/core/playback.controls.test.ts` | A 播放、暂停、恢复、确认和停止沿实际工具栏 API。B 题名区分选中步骤、预览未完成及空闲。C 界面控制与时钟分开。D 复用作者步骤及临时预览。E 清框改在仍暂停且下一条未执行时核对，防止终止清理掩盖漏清；yes/no 核实际角色朝向及停止不发奖励。F controls 描述职责。G 无用 spy 次数换为最后状态，混合用例按控制来源拆开。H 继续使用可控步进与真实门。原路径候选完成。 |
| `packages/editor/src/core/playback.effects.test.ts` | A 原十一组沿宿主处理逐例核对，本期保留真实画面与记录外部请求两种已定义预览语义。B 不宣称预览执行实际保存、音频、商店或载具。C 队长姿态和颜色帧归呈现，外部请求归诊断。D 共用合法作者命令及队伍展示。E 颜色值、朝向、时间与原输入丰富断言保留，stub 只核实际诊断或分支，未授真实播放信用。F 承接路径按职责。G 合并同一淡变取消的弱版本。H 时间由测试显式推进，引用相同脚本复跑能分辨遗留状态。原路径退役。 |
| `packages/editor/src/core/playback.entities-near.test.ts` | A 角色移动与 nudge 后从当前 overlay 计算范围；同 scene 是 Host 责任。B 题名限定严格距离与当前位置。C 条件查询归 `playback.queries.test.ts`。D 与其它查询共享合法作者实体。E 远、边界和近三个阶段用不同执行结果区分，原用例保留。F 按查询意义归并。G 仅移位，不添加重复套件。H 时钟和角色坐标在同一个预览任务中可观察。原路径退役。 |
| `packages/editor/src/core/playback.entities.test.ts` | A 单步、转向、固定帧、姿态、生效对象和生命周期符合脚本预览合同。B 行为标题限定可见姿态或日志，未声称正式游戏动作播放。C 归实体叠层，队伍姿态留相邻专测。D 共用两真实可定位的实体与场景。E 八个方位、同点及四个单步方向、有无动画、hide/restore 和存在判据逐项区分。F 路径角色明确。G 保留同点维持原朝向与非同点方向的分歧例。H 明确游戏拍及 live／静态独立视图。原路径候选保留。 |
| `packages/editor/src/core/playback.entity-trigger.test.ts` | A 选中自重入、真实子调用阶梯、跨场景定义及 PAL 角色交付从现行入口进入。B 说明仅观察预览和作者保真。C 归实体触发与调用焦点。D 共用实名场景校验，固定 PAL 主线资源另保留。E 正向跨场景选择必须实际运行改选的目标而后执行父尾，过去只看父尾会漏掉未生效的绑定；负控保留缺场景错误。PAL 207/209 与桂花酒独立判据，纳入物品及 flow 字节快照。F 入口与目标地址清楚。G 无平行的假 runner。H 可从真实单步 UI 状态复测，时间小步推进。原路径候选完成。 |
| `packages/editor/src/core/playback.presentation.test.ts` | A 先准备再揭示、显式跳过、默认时长、异步取消和恢复黑幕实际执行。B 指明 dither 只模拟时长。C 时间与画面归呈现，黑幕 token 归独立事务专测。D 共用作者 fixture 与既有 RGB 取消正控。E 同时核 alpha、早期无对白／后续命令和停止后新运行。F 路径按呈现时钟。G 合并黑与 RGB 两个取消测试，保留独有颜色和重放。H 可控时钟无需真实媒体延迟。原路径候选完成。 |
| `packages/editor/src/core/playback.queries.test.ts` | A 当前实体、编辑器无战局查询、跨场景相对定位拒绝与 scratch 数据经作者分支读取。B 题名区分预览结果和正式游戏。C 归条件输入与读侧世界。D 吸收实时范围专测。E 下一轮分别可检出 flag 或 var 遗留，原来只核 flag；远近用各自真实分支尾。F 统一按 query 搜寻。G 外场景朝向桩与同一恒否结果没有可区分判据，去重。H 通过真实脚本公开输出观察，无读取私有字段。原路径候选完成。 |
| `packages/editor/src/core/playback.stepping.test.ts` | A 旧十项分别核指令门、父子步骤、对白读速、实际时钟和回放取消。B 标题保留第一步到最后一步的准确粒度。C 命令放行与阅读计时按生命周期分离。D 复用实际作者根及公开控制。E 保留同栈开始即单步、语义 path、迟到操作和定时到帧，既有单次命令两例中保留覆盖真实同栈 UI 的强例。F 继承 `command-stepping` 和 `dialogue-timing`。G 删除仅命名不同的等待后单步重复。H 逐拍信号与 UI 状态仍可定向核实。原路径退役。 |
| `packages/editor/src/core/playback.unified-steps.test.ts` | A 核选择入口、两个确认臂、词法 continue／break、共享局部返回及自动时序。B 标题保留作用域和实际时间。C 作者流程控制与界面步进分开。D 同一个 canonical 入口与合法共享库。E 变更晚尾、支臂结果、跨循环目标与计时都留独立断言。F 按 `playback.flow-control.test.ts` 归属。G 无同语义复制。H 显式推进时钟和输入，五个原生身份不变。原路径迁移。 |
| `packages/editor/src/core/playback.test.ts` | A 原 13 项全文，区分旧投影专测和实际 Canvas 的作者脚本。B 移除误称旧测试为 canonical 的命名。C 地图重入、黑幕、确认、淡变和共享控制分别归当前职责。D 复用真实 `preview` 的作者校验和测试收尾。E 当前图覆盖实际验证准备地图及作者源；黑幕四例覆盖中值、720ms、无尾、重开，保留正否朝向与未提交确认停止。F 移除笼统混合入口。G 旧切场失败用现行同合同的错误后尾与画布回归取代，非法命令强转只核宽泛日志，移出，旧共享直接姿态由当前共享实跑承接。H 时间和错误沿真实作者入口可观测。原路径退役。 |

旧用例按标题及业务合同的去向为 `playback.party-pose` 三组队长行姿、`playback.effect-diagnostics` 七组可见日志、`playback.presentation` RGB 取消及双向淡变、`playback.scene-transition` 当前地图重入、`playback.controls` 两个确认臂和停止，以及 `playback.screen-hold` 四个词法 token 和生命周期。已验证的 006 实跑历史原件沿原提交和旧文档保留，新定向不产生新的实页或路线验收。

现行和相邻作者预览 13 文件 107 项通过，stderr 零字节。原件 `playback-canonical-final.json`。暂停状态下故意去掉 clearDialog 的持有对白清理，指定断言因旧问题仍存在而失败，恢复方法见 `clear-dialog-retained-question`。`playback.motion.test.ts` 的合法实体 ID 与队长标记冲突单独留审，未纳入这轮 107 项和候选数。[预览移动归属](EDITOR-PREVIEW-MOVE-OWNERSHIP-1.md)

## 实体生命周期与战场资产夹具

正式命令经 `ScriptProjectRuntime → ProjectScriptRuntimeHost → commitEntityEntityLifecycleCommand` 写生命周期表。实际世界步在 main 仅处理合格游戏拍，按脚下锚点判断退出矩形，并只重置重现实体的动作帧。SDLPal `play.c:87–106` 的倒计时 `continue` 和二维 0–320 闭区间，与既有第二阶段 E2E 约束一致。活跃 E2E 的 main 与其场景专测只读。[明雷验收真值](E2E-Q2-1-battle-foundation.md#2026-11-16-q2-收尾准入)

真实编译允许场景 ID `constructor`。旧生命周期 reducer 误把继承属性当场景表，经正式命令产生原始写入失败，定向只有该例红。读写沿用现行实体字典助手。圈定的修改含场景及实体两层表、世界步及其脚下锚点。后验从实际值枚举自有记录，避免 matcher 把同名字段用作构造器身份。现行保存形状、时间、状态机制及公开出口沿用原合同。原件 `lifecycle-scene-key-red.json` 与后验组合。

| 原路径 | 八维核查与处置 |
|---|---|
| `packages/reforge/src/entity-lifecycle.ts` | A 核维护表、正安全 tick、倒计时分拍、手动帧归属与正式场景查表，保留相邻场景。B 注释对应实际世界拍及绝对像素。C 纯状态 reducer 与画面触发依赖分离。D 共用自有条目助手，立即 restore 和时钟重现按各自调用保留。E 实跑合法同名场景、相邻宿主、隐藏与边界帧。F 状态、gate 和世界步命名清楚。G 用读取守卫替代克隆后的强转，持续公开两个现有读侧入口，重叠身份登记候选。H 用合法场景和纯值控制世界拍。原路径候选完成。 |
| `packages/reforge/src/entity-lifecycle.test.ts` | A 九组核状态覆盖、碰撞、手动与接触、纯表写入及双阶段归还。B 注释交代相邻游戏拍。C 独立最小表，主线程画布归相邻专测。D 共享状态数据但保持手动交互和接触触发的差异。E 旧接触测试实际设置 manual，新例先证明接触有效，再证明悬停抑制；隐藏两种触发、矩形四边与失败不改原表均独立可观察。F 题名对应明确状态。G 原重复同类断言按生命周期合并。H 纯表和帧检验可确定复跑。原路径候选完成。 |
| `packages/reforge/src/entity-lifecycle-command.test.ts` | A 原复制世界、四叶通知和未知地址均读，正式状态变化和远场景改走实际命令编排。B 注明兼容 world-copy 与实际写入作用域。C 观察者记录每次写后表，独立脚本状态仍归原 Owner。D 复用合法队伍、场景及宿主构造。E 四次表状态和唯一 frame reset、两个错误位置、跨场运行隔离及合法同名正例均有实际判据。F 文件按命令提交职责。G 保留一条复制接口的独立副本合同，替换仅包装调用的重复正例。H 可通过正式入口注入独立场景与状态。原路径候选完成。 |
| `packages/reforge/src/__tests__/glm-n/png.ts` | A 全读扫描行、片段尺寸、校验和及两种纯编码消费者，现行输入只需一种真实 RGBA PNG。B 指明单 IDAT、无过滤行及测试格式边界。C 编码与画布 IO 分开。D 跟底图解码专测统一编码，浏览器标准 deflate 替换自写 zlib。E 独立读回和三个不等像素通过实际资源入口。F 按背景索引夹具命名。G 删除自写压缩和重复 CRC 候选。H Web API 可在正式两个宿主分别验证。原路径退役。 |
| `packages/reforge/src/__tests__/glm-n/canvas-host.ts` | A 旧假位图入口实际读尺寸但用定值代替像素，重组后的原生画布仅在正式入战读到登记背景时提供可绘制位图。B 消除“真实像素”误报，说明仍在外部解码端口。C Shell 拥有全局替身生命周期，背景画布只准备局部贴图。D 底图专测与开战共用 PNG 格式夹具，两个宿主分别保留真实错误／像素观察。E 首、次、尾像素独立，未加载通过实际 FileSource 能判，旧 window.fetch 断言无判别力。F 以 battle background 唯一职责命名。G 删除未消费的 spy、返回值和恢复方法。H 画布和贴图数据分开，保留自然 rasterization。原路径退役。 |
| `packages/reforge/src/__tests__/glm-asset-io-fixtures.ts` | A 全读并核两个实际声音专测，合法音效姿势在真实场景工作集入口。B 原 WAV 注释仅等价于头标记通过，测试已无此调用。C 唯一音效姿势随实际专测放置，承诺控制源留公用 deferred。D 取消与失败时序共享已有等价 resolver。E 现行收集、预取消及在途拒绝观察原业务后果。F 退出作者／批次命名文件。G 去未消费的手写克隆、头标记和旧用物工厂。H 音效与时间端口可定向发现失败。原路径退役。 |

战斗背景解码和实际开战均以 PNG 字节为输入。新增 `indexed-background-fixture.ts` 只保留共用 PNG 测试合同，`battle-background-canvas.ts` 将读取结果转为真正可绘制的 Canvas。开战的输入不变断言改为同时观察重新加载后实际传入的项目表。Node zlib 的试用因浏览器包 TypeScript 合同拒绝，正选用 Web CompressionStream，沿用现行类型约束。原演出和资产生成规则未改。

最终 10 文件 94 项定向通过，stderr 零字节，Reforge 类型检查通过。原件 `entity-background-sound-final.json`。仍实际对外导出的 world-copy/reduce 包装及同义类型只见专测，接口退役另留候选。主装配器内的 lifecycle 读取仍归活跃 E2E Owner。两测试皮层的历史路径按固定 Git 保全。

## 预览画布的资源与控制

现行入口 `SceneScriptWorkspace → PreviewCanvas → Playback.playCanonical`。资源使用项目 FileSource、真实 PNG 和实际 Canvas；工具栏操作使用正式作者流程、可控动画帧和原 DOM 按钮。预览资产以组件的资源版本为所有者，切换焦点取景不触发重新读图，换源和卸载分别核恢复及帧清理。[预览与演出约束](../../phase2/specs/script-system.md)

| 原路径 | 八维核查与处置 |
|---|---|
| `packages/editor/src/__tests__/cursor-asset-r1/preview-canvas-harness.tsx` | A 完整检查旧 fixture 像素、延迟、挂载及两份实际消费者。B 注明用真实原生像素和局部动画帧调度。C 资源工厂、React 挂载及测试帧分别由输入、渲染器和调用例持有。D 共用既有项目与小图工具。E 读取前的像素与帧队列、读完后的真实着色、换源后的新像素均可独立观测。F 迁到 `preview-canvas-fixture.tsx`。G 删除不参与业务判别的 canvas 尺寸门槛和重复延时路径。H 测试可分别控制资源端口、挂载版本、帧时间。原待核路径迁移。 |
| `packages/editor/src/ui/PreviewCanvas.c06-g01.cursor-r1.test.tsx` | A 核旧十二例的加载、画面、取景、键和清理。B 题名与实际原生帧一致。C 画面资产与按钮执行分别进入资产和播放专测。D 借同一合法挂载和实际读图观察。E 延迟和首张画有独立像素 oracle；取景核读取次数和非空画，卸载直接观察取消后回调集合。F 新文件按实际职责命名。G 合并八项只重查非空或加载提示的断言，保留空脚本与画面可用合同。H 局部帧不依赖随机时间，资源由明确运行中的 Promise 控制。原待核路径退役。 |
| `packages/editor/src/ui/PreviewCanvas.cov85.test.tsx` | A 核请求失败与恢复，旧例以重挂载跳过同一控件的失败状态。B 标题明确真实换源。C 当前控件独占状态，fixture 仅切换 FileSource。D 与资产失败合同同一生产路径。E 新版读后先确认准确错误和空帧，再确认错误清除、真实新图及同一个 canvas。F 归资产生命周期。G 去重复的单文件挂载设备。H 使用两份独立文件表和同一根可重跑。原待核路径退役。 |
| `packages/editor/src/ui/PreviewCanvas.glm-next-wave.test.tsx` | A 旧两例分别是 pending 和拒绝，同走真实 readTileset 时序。B 错误题名指明仍不能开始帧循环。C 迁同一资源专测。D 不重复搭另一浏览器测试宿主。E 正常受控读与明确拒绝均核显示和净帧数，避免只断言 mock 被调用。F 入口展示实际资产职责。G 并入复验强的两条现行例。H deferred 只挂在读文件边界。原待核路径退役。 |
| `packages/editor/src/ui/PreviewCanvas.glm-ui-wave.test.tsx` | A 四例逐项核真实作者入口、无脚本时空预览、试玩定位及 actor 名称。B 去旧波次和只测委托的文案。C DOM 操作走现行控件，脚本执行归真实 Playback。D 共用作者脚本夹具。E 单步只放行一条，暂停保持尾部，读真实启动请求中的工程、场景和触点，继续按钮确实推进台词。F 归播放控制专测。G 删除复制控制器与仅 spy 次数的判断。H 以明确 authored scene、实际状态观测和受控帧复验。原待核路径退役。 |
| `packages/editor/src/ui/PreviewCanvas.view-restoration.test.tsx` | A 从实际同一 React 树即时完成和跨场景读取失败核取景恢复。B 说明批处理合并 running 状态时仍要恢复。C 控件拥有上轮取景，新场景准备由原运行时拥有。D 改用同一画布挂载和资源调度。E 轮前实际 pan/zoom 用相同视图比较，失败同时核原画布、可见原因和返回。F 保留视角恢复职责。G 去旧伪时钟和空加载装配。H 同一挂载可控制预览成功和失败。原待核路径候选保留。 |

旧助手和四份测试由资产和播放控制两份专测以及一份夹具承接。现行五套件 17 项通过，stderr 为空，原件 `canvas-real-caller-green.json`。反例构造用真实已校验的项目和场景，未新授实际浏览器路线或视觉验收信用。

## 项目加载与战斗试打夹具

沿 `loadCurrentProjectFrom`、项目图片缓存、声音准备、战斗试打诊断／资产准备／实际宿主查看依赖。配置、完整工程、菜单数据及读取观察按实际所有权分开。纯诊断部分允许专测明确选择一个非法引用，完整工程部分通过现行读取、哈希、启动及保存可读校验。[工程形状约束](../../phase2/specs/content-schema.md)

| 原路径 | 八维核查与处置 |
|---|---|
| `packages/reforge/src/__tests__/glm-runtime-contract-fixtures.ts` | A 全读菜单、资产、文件源和世界，追到菜单状态、可运行工程和读取相邻调用。B 多场景表与只读二进制目的按实际端口说明。C 道具及队伍独立于项目读源。D 保留共用目录、合法道具和同一 deferred，移去无消费者资产目录。E 配置通过真实加载，成功、缺文件、在途失败以及移动槽位均有业务结果。F 迁往 `project-source-fixture.ts` 和 `inventory-menu-fixture.ts`。G 删除手工全树拷贝、冗余结算字典与无效出口。H 每次独立创建数据，文件源复制真实字节并接受 AbortSignal。原待核路径退役。 |
| `packages/reforge/src/__tests__/coverage-wave2/b-trial-catalog.ts` | A 核纯试打目录、保存可读和资产准备消费者，跟到实际宿主创建和释放项目肖像。B 区分真 PNG 字节与测试位图仅模拟浏览器读与关闭。C 准备工程和纯试打配置分开。D 复用既有角色构造和共用 FileSource，PNG 用实际随包资产。E 原语义核伤害结算、资源身份和取消后的释放，加载路径由真实哈希验证。F 迁往 `battle-trial-catalog-fixture.ts` 与 `battle-trial-project-fixture.ts`。G 去复制图片字节、先加后改配置状态及强转登记表。H 数据、读前回调、读后锁和浏览器端各可控制。原待核路径退役。 |
| `packages/reforge/src/__tests__/project-loading-boundaries/fixture.ts` | A 地图、开局、角色、技能及入场形状逐项核真实加载／拒绝消费者。B 明示原始读观察可继续，用于确保调用方自己屏蔽迟到结果。C 工程构造与读日志／故障分控。D 读观察共用已验证的 FileSource 合同，已验证的不同类型项目由各命中夹具保留。E 读路径和真实 Promise 终止以及变更后快照均观察业务状态。F 拆为 `project-fixture.ts` 和 `read-observer.ts`。G 删除无调用清毒命令与旧的自报 settlement 辅助。H 可控制在途读和完成顺序，保持任务间隔离。原待核路径退役。 |

试打首轮失败诊断来自 Node 编码器和 jsdom 的不同 ArrayBuffer realm。夹具改用 ArrayBuffer 的内建复制方法，保留真实二进制约束，读端口继续传递取消信号。20 套件共 120 项通过，stderr 零字节。首轮环境反例与最终原件为 `trial-fixture-platform-red.stderr`、`project-file-fixtures-green.json`。未给环境失败授产品反控信用。此片仅改测试和夹具。

## 活动场景和对白游标

真实装配由 `main → ScenePreparer → ActiveScene.commit` 同步接收已准备的画面，主宿主负责世界和音效触发。对白由 `DialogBox.advanceToNextCue` 消费纯游标，分页和确认仍由对话框持有。[场景与脚本合同](../../phase2/specs/script-system.md)

E2E 023 同时持有 `runtime-active-scene` 的现行报告和证据。活动场景的注释及用例候选使这四处正式来源绑定失效，已从本窗成对移出，保全在 `active-scene-e2e-handoff.patch`，SHA-256 为 `41f732d67e338d413ebdd53cea64377e2cb0166722b64b58186611c123122710`。两份路径继续待核，等 Owner 释放后重配来源。对白两个路径独立集成。

| 原路径 | 八维核查与处置 |
|---|---|
| `packages/reforge/src/active-scene.ts` | A 全读当前地图／调色板／renderer、波纹缓存、同场换图和跨场 reset，核真实提交和光栅消费者。B 明确已准备渲染态同步安装，世界和 cue 由宿主持有。C 新计划替换动作队列和背景，场景入口和 UI 不耦合。D 换图和换场仅共享同合同的资源赋值，保持各自状态复位顺序。E 真实新计划与相邻装配入口复验旧帧结束和恢复。F 公开操作名与画面所有权一致。G 保留两种资源重建的必要分支。H 原生场景夹具可独立设定准备和提交。原待核路径候选保留。 |
| `packages/reforge/src/active-scene.test.ts` | A 六项合法准备计划下核安装、局部换图、共享资产和旧动作归属。B 注释说明两个独立场景与中间帧。C 单个场景持有自己的动作门和波纹缓存。D 共用实际 ScenePreparer 夹具。E 增强原完成断言，先证实首帧后处于在途，再提交新场景并核精确释放、覆写清空和可用渲染。F 题名说明待准备状态所有者。G 保留局部换图这一独立生命周期。H 从受控动作时间和任务间隔复验。原待核路径候选保留。 |
| `packages/reforge/src/dialogue.ts` | A 核对话开始和推进至结束的输入域、不可变游标及真实读取者。B 说明 cue 与分页所有权，除去过时章节号。C 纯游标与渲染、确认分离。D 起点和推进共用同一状态类型。E 定向和真实对话框生命周期通过。F 路径、方法与游标语义一致。G 退役仅旧模块专测使用、无包级出口的 `currentCue`。H 纯数据，不需 DOM。原待核路径候选完成。 |
| `packages/reforge/src/dialogue.test.ts` | A 原三例和真实读取从 0 开始、步进和边界结束。B 测试名指明不可变状态与单句边界。C 专测不承担行布局。D 保留同一合法类型和完整用例日程。E 核每次游标、禁止改旧状态和原输入、单句首推进就结束。F 名称对应对话游标。G 移除强转和只验证旧助手的重复间接步骤。H 纯同步例可单独复跑。原待核路径候选完成。 |

八套件 59 项定向通过，stderr 为空，原件 `scene-dialogue-final.json`。实际装配的两个 E2E 持有文件继续只读。

## 脚本预览的移动对象

用户已批准修复明确指令对象。预览队伍和实体共用计时和半格步进，移动任务现在显式记录目标种类，两条宿主入队路径保有各自目标。相机提示、步速、到点与停止结算沿用既有合同。正式定向 6 套件 62 项通过，指定红例确认旧逻辑错误修改队长坐标。见[红绿与重放](EDITOR-PREVIEW-MOVE-OWNERSHIP-1.md#状态与交接)。

| 原路径 | 八维核查与处置 |
|---|---|
| `packages/editor/src/core/playback.motion.test.ts` | A 全文核四档帧步、四象朝向、近点精确高度、全局速率和明确实体目标，活动预览常规控制由相邻套件复验。B 说明半格累计和有效 authored ID。C 纯测试姿态和 tick 由该专测持有，实体声明来自真实作者校验。D 复用当前 `flowOf`、`preview` 与 `settle`，同名用例构造独立的合法场景。E 新例用独立坐标核队伍、指定实体和作者原值，原先只有该业务断言红。F 保留移动合同路径和准确题名。G 固定合法示例区分二维朝向、细分速率与 ID 冲突，保留各自不同判别轴。H 当前预览端口控制每拍和退出，失败同样销毁。原待核路径候选完成。 |

`playback.ts` 的移动范围和先前换场自有键已定向通过。旧投影调用的退役与同文件其他职责分离保持待核，不给整文件验收信用。

## 覆盖率归因

首轮官方 fast 实跑 19,771 项，测试全部通过，比例门记录 Reforge、Editor 和全仓汇总回退。本轮用固定主线 `3fa5113f162df23a3f497cc8d8c06f14054113d6` 的 GitHub Coverage CI run `47292001150` 核对四维原始计数和逐文件 LCOV。该轮早于确认错误测试补充与抖动取证回绑。

- Reforge 中的旧对白读指针退出一个已命中的函数、语句和行。旧生命周期包装的两个函数及两条语句、两个未被实际脚本执行的 `waitWorldTick` 旧委托各一条语句和一个函数以前仅由专测触达。旧 world-copy restore 和无法经项目加载的 `loop` 精灵布局各贡献 1 和 2 个分支命中。真实提交和渲染合同的后继在本卡按职责列出。
- Editor 中，生产页面只给预览旧投影入口传空 steps。旧 Canvas 用例直接构造的非空流程覆盖了八条现已无真实生产命中的行、十个分支及一个内部函数。旧 Playback 失败用例经同一非空投影入口覆盖了五条对应行和八个分支。按旧报告与实际候选逐项配对，只取可归到这两段的保守语句数量。
- 仍有真实调用的资产准备该补测。夹具采用正式作者共享脚本验证器，挂载时传给实际画布和播放控制。登记的合法 RLE 仅在该共享脚本引用，先观察读入等待和就绪，再通过正式按钮执行、检查真实画布独有像素。四套件 14 项通过，stderr 为空。定向 V8 显示该用例新增 12 个此前未命中行及 13 个分支，原件 `preview-costume-coverage/lcov.info`。
- 确认框的拒绝由现行 `ScriptProjectRuntime` 实际运行，核错误原样到达、两侧选择和尾命令均无写入、保存屏障可继续。三个相邻套件 48 项通过，stderr 为空。

四个缩短的保留测试路径以旧／新身份摘要及源码 SHA 精确登记。定向证据继续沿用。`battle-formulas.test.ts` 的队列与状态责任交各自专测。`item.test.ts` 的装备派生、文案和用物责任交现行专测。`dialogue.test.ts` 的三个旧例并入可见游标语义。`script-runner-core.test.ts` 的调试、入场、时间线和共享边界按各自机制承接。

## 状态与交接

### 12 月 5 日冻结记录

build allowed。仅 Codex 写入本切片。已与主线同步并复核 #99 主线两项 CI；E2E 活跃范围从独立分支真实差异核定。阶段产物收口时按消费者与固定来源裁定保留。

候选留在同一隔离治理树。逐文件状态等待中央文档准入。本切片保留任务卡与仓外复验原件，收尾合并必要证据后清理自有临时文件。

新承接路径单列。普查输出归属、奖励阈值、技能落点及 Reforge 法术取整的窄修已定向复验。`rewards.ts` 的旧引文继续绑定 E2E 当前文件 SHA，移交后处理。用物上限、标题读档失败、存档连接重试、旧场景接口退役及预览移动归属各按用户裁决定向通过。

现行测试目录、测试进度台账及位置准入仍归 E2E Owner，两项既有工具 review 待释放。E2E 023 在 `38c1547c9` 修改作者脚本核心，本窗的作者及持久状态六文件候选已移出集成并原样保全，正反向适用性已校验。旧作者核心测试随该切片顺延，保全件为 `author-core-e2e-handoff.patch`。本轮只验证实际进入候选的非重叠代码。

冻结范围包含 96 个原 pending 路径，54 个留在现行树，42 个按职责迁移或退役。另有 40 个已定位独立或迁移依据的后继路径单列。账本发布候选以现行索引库存复算，待正式文档位置和统一门验收后才写闭合。两个延后切片的补丁在治理 worktree 上层 `governance-hold-20261205` 保全，应用前重核基点及 E2E 差异。

E2E 023 后续在 `bc10aec88` 修改了 `document-location.mjs`，也修改了共享索引和文档准入。96 个原路径中，这一个原路径的调用链需在双方版本合并后接续验证。仓外三方预演可无文本冲突，023 分支新增处仍依赖本窗已移出的 `gitTree` 名称。治理树保有原候选。E2E 合入后，使用迁出的固定 Git reader 复验 023 真实载体、旧来源回放和中央状态指纹。预演语法通过仅覆盖源码接线，不授实际文档门信用。

### 门禁与现行阻塞

以下保留 12 月 5 日的失败、重跑和当时的阻塞，当前准入见[交接复核](#第一章合入后的复核)。

已在同一候选复算 136 个代码路径的 272 个前后指纹，路径、字节数、LF、Git blob 和 SHA-256 全部匹配。E2E 分支 `7df46bbb3` 的共同基点为 `af4b2968f`。相对共同基点，E2E 实际改动共享任务索引、文档位置准入及其装配代码，账本文件与其登记行仍为共同基点的版本。同步时以最新主线账本为基础逐路径叠加，保留 #99 已发布的证据和状态。

预览移动定向 6 套件 62 项通过。全仓类型检查、独立测试文档检查与 lint 通过，lint 为 6,996 文件，error、warning、info 都为 0。文档工具 642 项、E2E 工具 492 项、质量工具 60 项、脚本治理工具 48 项通过。文档位置检查仍在当前账本正文摘要停下，全仓 `pnpm check` 等共享准入接续。

首次顺序运行官方覆盖率 ratchet，七包 19,771 项全部通过，比例比较失败。补证后开启可选并行复跑，覆盖率工具 241 项通过，Game 两项缩略图测试和 Editor 一项保存测试触发原有 5 秒时限，ratchet 退出 1。两份测试路径均与基点一致。恢复顺序，在原有测试时限及 V8 覆盖率下，针对两份专测分别通过 6 项与 12 项，stderr 均为空。覆盖率基线保持原版。下次冻结候选使用 CI 默认的包间顺序执行 ratchet，再跑受保护 fast。

窗口归档为隔离工作树上层 `governance-hold-20261205/window-3fa5113f1-evidence.tar.gz`。原始报告按 `content/`、`census/` 和 `initial-census/` 存放，归档清单固定每个成员的来源、字节与 SHA-256。覆盖率失败、两次定向复验、指纹重算和 E2E 工具复验均可按清单提取。正式关闭数保持现有状态，PR 等 Owner 交接及完整门禁。

## 第一章合入后的复核

2026-12-13，E2E [#100](https://github.com/IllegalCreed/type-pal/pull/100) 已将 `97f2a628f` 合入 `ea9de10785226b54165b9e7eeeec2fbc382a172e`。主工作树和 E2E 工作树均无改动。当前治理分支先核对 215 条暂存路径与原补丁，再快进并逐项接回，13 个冲突均按实际消费者处理。上面的初审结论保留其时点，以下记录承接和变更部分。

### 来源与原件

用新旧两版 `loadDocumentLocations` 分别读取未改的 #100 工作树，按逻辑路径排序，对每项的 UTF-8 路径、一个零字节及 `readBuffer` 返回的原字节依次计算 SHA-256。两边 1,126 项均为 `53cc184339e4047b0fddbf92260a4d3ece0d3f94bd4fd0babef486924bd8ab82`，两次 `assertUnchanged` 均通过。首跑漏保留维护版本的读取器，实际目录回放暴露未定义错误。恢复原维护树后，固定版本的 catalog 使用该树的源文件，旧胜利桥的紧凑 JSON 仍须逐字节匹配。新引用的七份载体在重放早期战斗之前还原为 #100 原件。

| 路径 | A–H 增量验收 |
|---|---|
| `scripts/docs/document-location.mjs` | A 回放早期战斗、023 入场、024 和第一章前驱，复核原件和末次读取。B 区分紧凑 JSON 和当前正文。C 位置装配保留库存职责，把阶段恢复交原领域。D 复用固定 Git reader 和真实发布来源。E 两次真实根核对及早期战斗反例。F 以业务层次命名。G 清除旧 reader 引用。H 可注入的准入对象保留旧夹具边界。 |
| `scripts/docs/testing-published-source-bindings.mjs` | A 逐值还原登记及配对证据，核单个 metadata 外的正文和边界。B 说明完整载体恢复前提。C 只管原件外层，字段变更由对应领域定义。D 版本与本轮适用性共用恢复入口。E 原版本测试仍拒绝正文、声明、证据或无关成员篡改。F 名称反映固定发布关系。G 去重报告读取和原件比较。H 可传固定读者和预期记录。 |
| `scripts/docs/testing-content-version-rebinding.mjs` | A 仍核原声明、版本角色、内容与末次读取。B 原只改版本指纹的边界未变。C 字段语义留版本层。D 仅复用完整载体比较。E 三条正式合同及早期战斗专测均通过。F 保留版本专名。G 去除专有重复模板。H 局部输入可定向复演。 |
| `scripts/docs/testing-governance-source-bindings.mjs` | A 固定 #100，校验三条发布的四个原引用和现行全文指纹、行域及锚点。B 明确只有未变来源可沿用旧读取器。C 每条来源只由一组现行发布更新。D 复用来源检查及整件恢复。E 仅更新活动场景用例的现行 claim 行段，保留旧执行和附件。F 发布及来源术语沿现行合同。G 不引入通用豁免。H 读者可替换且复查末次字节。 |
| `scripts/docs/testing-governance-source-bindings.test.mjs` | A 七个实际载体逐字节回到 Git 原件。B 标题说明拒绝条件。C 固定读者只读，变更限局部缓冲区。D 复用固定 Git 入口。E 核不相干来源可复用、主体变化或来源更新不可复用，篡改 claim 行段和读取后追加字节均要拒绝。F 按适用性命名。G 不复制生成逻辑当预期。H 三例可独立运行。 |

`node --test scripts/docs/{testing-governance-source-bindings,testing-content-version-rebinding,testing-battle-source-lineage,testing-e2e-story-source,testing-index-governance,classify-testing-legacy}.test.mjs` 共 42 项通过。三组现行来源只追加适用性记录，既有候选、内容和存档版本、执行日期及验收状态延用原件。旧正文的引文保留原发布坐标，当前坐标查测试元数据。

### 交回的实现和测试

| 路径 | A–H 增量验收 |
|---|---|
| `scripts/docs/generate-testing-index.mjs` 与 `testing-index-governance.test.mjs` | A 实际链接调用原来静默退出。B 输入先解析的注释与写入顺序一致。C 入口只决定是否写出，视图仍由 renderer 计算。D 沿用现行命令的真实路径判断。E 链接先生成九份视图，直接执行重放，删除任一输入时保留所有文件。F 测试标题与公开 CLI 一致。G 同一临时工程覆盖两种入口。H 进程与测试目录隔离。 |
| `scripts/docs/classify-testing-legacy.mjs` 与同名专测 | A 原外部根误读仓内计划和链接执行静默退出都留下正式红例。B 旧来源只表示迁移出处。C 调用方提供的根拥有清单、计划及分片。D 分类规则不变。E 仓外计划必须产出指定依据及停止线，链接启动须落盘。F root 与文件角色明确。G 消除导入时的跨根全局缓存。H 用同一输入对照 #100，359 项紧凑 JSON 的 SHA-256 均为 `f12b9c1d01f3a8f31f26c7caa53b01c4f4a4bf5737b7648a0cad05dcec47ad11`。历史分类快照的正文统计和两个域归属与当前重算有别，初次用它作当前 oracle 失败。未重写历史分类，旧分类的静态信用不延伸至今日正文。 |
| `packages/content/src/author-script-core.ts` 及其持久状态切片 | 见[原逐文件结论](#作者校验与存档现场边界)。A 保留 #100 对时间线队伍动作、实体状态和前景等待的校验。B 说明持久游标由恢复端做工程匹配。C 作者命令和持久形状各自维护。D 脚本通用字段复用基础校验。E 在合并基点先重放非字符串运算符，指定例一红、其余 16 绿，修后 17 绿。F–H 作者与存档专测按对应职责拆分，世界状态接收四项净迁移和有效断言，可分别运行。 |
| `packages/content/src/rewards.ts` | A 阈值由角色读取端校验，半恢复仅处理当前缺口。B 更正越界源码引文，按两处 C 函数标识来源。C 保留扣阈值、隐藏成长和技能筛选各自的上限处理。D 共用单次抽样的闭区间成长函数。E 奖励、经验和用物 43 项通过，半恢复函数声明从 272 移至 271，正文未变。F 明示上下界。G 复用满级常量。H 原有随机源可独立注入。 |

活动场景两文件按[原审查](#活动场景和对白游标)接回。场景生产文件只改职责说明，专测通过旧等待者在提交前未完成、提交后释放区分未挂起和未清理两类回归。现行来源行域为 54–79。交回后定向 Content 七套件 206 项、Reforge 十二套件 186 项、编辑器画布恢复三项通过。

### 第一章测试迁移与账本

- 编辑器的动作和控制专测保留新加入的四分之一格末步与镜头焦点，和队长同名的 NPC 仍按实体地址移动。队长动作的初始帧、重置、跟随者和瞬移归姿态专测。对白颜色、字面量、分行和奖励行迁往真实播放按钮。旧夹具缺少身份的首次迁移失败，改用合法旁白。第一次类型检查发现相机用例的 scene 参数被新夹具忽略，现直接设置合法测试工程的入口并核实挂载结果。十八套件 166 项通过，入口修正后单独复跑三项。
- Reforge 入场改用 prepare 和 reveal 构成的实际计划。保留原场景令牌隔离、等待和淡入首帧对照。首张实帧时间 1,019，首次全亮 1,627。显示提交屏障由当前脚本宿主注入，单体中止、同场重载与批量写入检查实际状态和通知快照。五套件 42 项通过。
- 冻结的 96 个原待核文件中有 54 个现存、42 个原路径退出。另交回作者核心和专测、奖励、活动场景及专测共 5 个原待核文件。两项旧工具从 review 收口。40 个原承接和新增的 4 个承接另记。#100 的 107 个新增路径均不授信，`playback.ts` 只收具体修复。实际清单为 4,058，逐文件验收 2,883，留审 0，待核 1,175。
- 本轮以 #100 的完整基线复核上述结构归因。保留 Editor 和 Reforge 实测可归属的扣减边界，按 #100 的新分母及 17 份现行文件重绑，未放宽相对比例门。按 Vitest 正式清单复算五个保留文件的身份和 SHA。作者指令专测 38→34 的有效断言已迁移，沿用原四个迁移归属。七包类型检查通过。

### 窗口复验包

[归档](../evidence/QUALITY-DOC-SOURCE-ADMISSION-1.tar.gz) 的 `manifest.json` 列出各份字节数和 SHA-256。同字节的执行记录按 `identicalBytesAt` 找原件。旧冻结清单与三份补丁保存在 `freeze/`，仅用于还原当时的输入，不能覆盖 #100 后的工作树。已替代的中间补丁、临时清单和重复视图在 `supersededScratchOnly` 留指纹。

从仓库根解出 `handoff/file-anchors.json`，按文件名对照基点、处置、任务卡节名和当前字节。解出 `handoff/replay.mjs`，在治理候选根用 Node 执行，首参传入干净的 #100 绝对目录，可复验两版读取器对同一基点的摘要。三项发布的现行来源及原件验证见 `handoff/binding-tests.log`。E2E 025 后续另开分支。接回时没有同写路径。12 月 14 日再核，两边都需生成任务索引及文档清单摘要，卡片和实现各自由本支维护。合入时按实际基点复算公共登记。

按 #100 至首次集中验证候选的 `packages/`、`scripts/` 路径逐项比较，拆开重命名，排除机器生成的覆盖率基线，新增 77、退出 42、修改 111，净减少 31,986 字节。该统计包含相邻调用点和配套测试，逐文件验收范围以文件锚点和账本为准。

### 第一章入场清单

`packages/migrate/src/scene-entry-product.test.ts` 沿用已核的四个合同，本次复核全文件，不重复计入窗口分母。全仓第二次检查只有这一项意外失败。单独从 `ea9de1078` 导出内容校验、场景目录及该专测，复现 3 绿 1 红。该专测在仓库既有 fast 排除清单中，覆盖率通过不能证明这份入场清单有效。未改任何排除项。

- A 对照 `3fa5113f1` 和 #100 的已刊工程，原 44 个入场点的地址、揭幕方式与揭幕参数均保留。新增 9 个均为 fade。客栈房间三处，婶婶房、村道、余杭码头、仙灵岛码头、墓前和苏州码头各一处。正式加载器按 [场景目录](../../../packages/content/src/scene-index.ts) 和 [作者场景](../../../packages/content/src/validate-author.ts) 读取，[脚本宿主](../../../packages/reforge/src/script-runner-core.ts) 先执行准备指令、核取消再委托揭幕。原场景及运行时代码未因本项改动。
- B–D 保留作者流程和获取流程的边界说明。专测继续按作者场景、入口、方案、阶段和呈现类型核完整有序集合，独立抖动、准备与正文、断点续演各有判据。沿用实际场景校验和已有的遍历，不从待测结果生成期望。
- E 只补齐九条固定期望。将副本里苏州首次下船的 `from-yuhang-ferry` 从淡入换成合法直切，点数不变，仍恰有同一条断言失败。恢复原件及工作树定向各 4/4。F–H 沿用模块与文件职责，保留四条用例的身份。隔离副本只读 Git 输入，反控只改临时场景，不写原工程。

原件在复验包的 `handoff/`。查看 `chapter100-red.log` 的两版差集和场景指纹，配对 `scene-negative`、`scene-original-green`、`scene-target` 的标准输出、错误和退出码。复演时从干净的 #100 隔离目录运行归档中 `scene-snapshot.py before`，再把本批该测试复制到隔离目录，依次传入 `changed` 与 `after`。脚本与临时输入放在仓外空目录，Vitest 使用本仓锁定版本。旧判据和反控各预期退出 1，恢复后为 0。

## 集中验收

2026-12-14 以 #100 合入的 `ea9de10785226b54165b9e7eeeec2fbc382a172e` 为基点。复验包 `handoff/gates.json` 记录各次实际命令、暂存树、环境、起止、退出及 SHA-256。按执行名查 `.log`、`.err` 和 `.exit`，同字节件从根清单还原。

- `pnpm check` 的 `check-run-1` 发现十张活动卡少链接、一项看板仍写 draft。登记修正后，`check-run-2` 暴露上面的第一章入场清单失败。原件分别保留。`check-run-3` 七包类型检查通过，1,591 个套件文件共 20,197 项通过，文档、覆盖率、质量、E2E 和脚本工具分别通过 667、243、60、619 和 48 项。lint 全报 7,113 个文件，错误、警告、信息各 0。
- 同一树顺序运行 `pnpm coverage:ratchet --allow-scope-removal`，只登记已核退役和迁移。基线入树后再跑 `pnpm coverage:fast`，两次 `TYPE_PAL_COVERAGE_BASE_REF` 均为上面的完整基点。按包复算文件、入选测试和四项计数均相同，906 个生产文件、1,526 个测试文件、19,832 项。三次成功执行的 stderr 均为零字节，未检出 React act、环境或未处理错误诊断。工具测试不计为新剧情实跑。另核文档 CI 的两套 Python 测试，快照缓存 14 项、命令分配 6 项均通过，标准错误仅含 unittest 正常进度和结果。
- #100 至候选四项实测为语句 77,005/84,136 → 77,072/84,200，分支 56,571/66,407 → 56,606/66,444，函数 14,501/15,920 → 14,497/15,919，行 68,832/73,620 → 68,881/73,665。全仓函数从 91.09% 降到 91.07%，Editor 和 Reforge 四项都有小幅回落。依据本卡结构归因和用户授权，`runtime-governance-migrations-20261213` 仅限固定原基线与 17 份承接文件，核准比较后 15 项提升、10 项范围变化。未调整阈值或增加排除项。
- 范围为 101 个原待核路径和两个旧留审。新增 77 个中有独立证据的 44 个入账，33 个仍待核。第一章入场补九条期望后，按上文同口径新增 77、退出 42、修改 112，净减少 31,536 字节。集中门之后的卡片状态、证据归档及文档登记按增量复验。
- E2E 025 后来在旧的 `world-scene-presentation.residual.test.ts` 增加跟随者用例。12 月 14 日按其当时工作副本做仓外三方回放，改名至 `world-sprite-projection.test.ts` 后 24 行新增内容均可保留。此窗口未接入对方的用例。后续合入时须重核实际差异、看板、任务索引及来源摘要。
