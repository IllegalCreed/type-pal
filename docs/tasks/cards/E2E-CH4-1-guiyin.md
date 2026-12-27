# E2E-CH4-1 — 鬼阴山、鬼阴坛至扬州城外

Status: done
Phase: cross-phase
Owner: Codex
Coding Owner: Codex
Reviewer: Codex
Visual Verification Owner: Codex（作者授权自主分片及验收）
Visual Verification Timing: mixed
Last reviewed: 2026-12-27
Template: task-card-v1 / 1.0.0

## 目标

从[第三章回村读回](../evidence/E2E-CH3-1-revisit-20261227.md)中两端各自的 052 主线原件接续。白河村村口 s049 [69,9] 朝右出发，追查梦慈被掳、进鬼阴山和鬼阴坛，完成石长老剧情战、灵儿离队及韩家救治，穿过密道、后山，在扬州城外 s083 停稳，不触发进城 e1571。

## 范围

053 走回韩家与 e906 交互，听完营救梦慈的对话，恢复自由行动即停。后段按原盘、实际传送、迷宫机关和还权点划分。另开复谈、可选问答和一次性互动，核扬州城外盖罗娇问路及复问。按[合同](../../testing/e2e/contract.md#章节收尾必查项)从场景反查营业窗口、物品与剧情条件。

## 前提与证据

原盘事件 L10769 指明梦慈被抓。Game 使用 052 主线读回报告 `164076fc7149`，Reforge 开工时的 052 报告为 `97c66a498444`，正式复验改用同端重建的 `145fd9ea7014`。现行 PAL 的 s059 将 s053/e906 设为可交互，s053 对应首句为 3824。旧概览将灵儿提前写为被掳者，需核双方角色实绘、队伍及对白。两端入口状态或触发不一致时先核前驱、事件归属和输入，再决定修改范围。

build allowed。Codex 负责原工作树的实现及集成。白名单限本章 E2E、实跑涉及的引擎与 PAL 内容、预览、测试及文档。候选仅在 `build/e2e/fourth-chapter` 各自目录交付，由 Codex 验证后集成。原盘、存档格式不改，产品修复须有双端原件、真值及反例。

## 验收

各段先定同局面输入，双端实跑与独立读回。核动作、每步位置与镜头、入镜精灵、对白清页、特效、音画及控制权。普通战首个菜单速胜，剧情战保留脚本演出与结算。逐项查差异并复验，核脚本合理性、初态与预览重开，按实际更新[时间线](../../lore/timeline.md)和步骤台账。验收后按段清理。各段和独立分支通过后同页连续执行主线，保留自动存档，核章末交接并交付原速带声分屏。

## 状态与交接

双端 053–065 和四条分路分别通过验证、录制和存档读回。十三段主线又从同端 052 同页走完。053 证实被带走的是梦慈。055 守卫战在首个菜单速胜。062 是剧情败战，两回合六次防御，战后灵儿、玉佛珠离开。韩家一行离场后逍遥、月如经密道到扬州城外。另核两户回访、韩医仙复谈、石门两处锁定和盖罗娇复问。

052 的旧 Reforge 存档依赖已访问的白河村。s049 和 s053 的编辑器名称调整改变了内容指纹。沿正式链反查到 036，保留原件，只重建 Reforge 的 037–052。逐个重核父报告、原始输入、终态、全程画面和新页面读回。036 的 Reforge 制作依赖较已审组合 `2566ae8c` 只多 Game 的过场前等键、战斗播放和调用方的可选败战参数，既有胜利分支和未进战斗的石门流程不变。新增的审核签名 `94de9297` 只接受这组新旧文件指纹。Game 沿用第三章读回的 052。

[双端回执](../evidence/E2E-CH4-1-guiyin-20261227.md)按正式记录更新。Reforge 的 037–052 已逐份读回，052 终档 `65ff5ebe7218`。s070、s083 的后续修改通过未访场景检查，231 个在途脚本状态通过。独立验证和录制经同一比较器后再验分屏，末尾单独核读档试走。

## 收尾范围

| 时期与合法入口 | 验收范围 |
|---|---|
| 052 回村后 | 053 报信。另读 052 核两位获救村民问名和报恩，另读 053 确认韩医仙两次复谈。核村内商人和服务状态。 |
| 053 留在韩家时 | 054–061 核村桥、山口、洞道、坛内迷宫、石门和追击。另读 061，查同一石门的左右两处。 |
| 061 石门前 | 062 核梦慈示警、守卫、石长老战、对白和战后救治，复核场景重开与跨场演员状态。 |
| 062 韩家一行离开后 | 063–065 核队伍、灯火、密道、后山和进城前停点。另读 065 复核盖罗娇问路、复问和转回。 |
| 各段还权与预览 | 核正常前驱、交互、自动行为、传送入口、可选剧情、商店、独立载入与编辑器重开。复核步骤台账和剧情时间线。 |
| 第四章连续执行 | 从两端 052 一次读档，逐个交接核实绘、原声和完整性。交付原速带声分屏及后续起点。 |

## 复验结论

- 逐段通过。按实测修正关卡与救治演员、洞口与灯火、过场确认、盖罗娇复问和山路配乐。核四条分路、29 张相关地图的商店和通行条件。33 处通用拾取只核搜索和可达性。
- 预览通过。12 处演出核首态、播放、重置、切回及重开。21 处纯传送和 8 处入场配乐用场景默认值。后台 150 个现场按所见范围留在复核中。见[逐步台账](../../testing/e2e/cross-stage/script-progress.md)。
- 连续执行通过。见[运行报告](../../testing/e2e/stages/053-065-guiyin/report.md)和[实测与限制](../evidence/E2E-CH4-1-guiyin-20261227.md#结果)。两端各走 2,215 步，未在段间读写手动存档。离线复比、分屏音画及新页面读回通过。后续接同端 065 主线，逍遥和月如在扬州城外 `s083 [101,-7]` 朝上，尚未问路或进城。

## 分片清理

E2E-Retention: {"fragment":"053","split":"60f23bbb1fa6a88cc4464a304dba6f96ac10cc4da6d8f5eaf52f8861106e3b1a","inputs":"51d545d0f9957d3736cea250d2c147d00f12e7f745506e7f39544a1382308973","game":"194be13c52124270dd37d9aa76580ff309cd69e10fbcaed71d86ce630e970511","reforge":"f73ea866f46e2461eda56401b87f6b2a9fdab8ed5702f3a49c0f7e1ccbe57ade","removed":10,"bytes":92482931,"held":0,"plan":"43a3c32615674493507072237423c17958325ba0f4dd67de45153513d4d8d47f","checksum":"90bedcae901af25474c8389c53b4d9240f60749538afeb82cb8213ca0da92534"}

E2E-Retention: {"fragment":"053-maidens","split":"2d238247ede4edeb14ca6d9371cafb12131f9f66f5214d8ad8f9bd6ee9ffb7c1","inputs":"ecd269f5c14b16b066491131bd53d4d009662f81522e8365c72976a9b57cbf1f","game":"bb73262614919d6800b03796f32931c52f25526a86420806696a52df72995c22","reforge":"b8542023b5bd194e3f2020e8e63168529b44c42c916ab3a25fd8f91d191a41fe","removed":10,"bytes":104809278,"held":0,"plan":"1c4eac5e673fed21bb763df50da68ba75b9598c30336f8fd4d1efae7eded5f9f","checksum":"298a8e20f29b6c237a048c428c3870fb1884501ccdac1b052f30bd4738c689f8"}

E2E-Retention: {"fragment":"053-plea","split":"068010ba96f57588b3a4150f9a2300de3b078a5a81c4dd97a9a6d0706a6ad425","inputs":"ec93056cecb093dc8030b0e21ef0d4592dc17c2be5b956c3b2136bb5f3615764","game":"b0ca13796e0cd307ba9584be67dcc94e5acba3c7c12b42803d9a0081d6fcf292","reforge":"1fea6830020d5851b231459949a9b90d31287ab3ae7b93c299b69f89f0708c28","removed":10,"bytes":13178305,"held":0,"plan":"90485152fc164dd677fff4e10af6566250fc9e519be91132bb724de088ea1884","checksum":"c6210a47aa97539e1cd301bafe8ed8f268bc05c6cece743626bbfb26e62e7679"}

E2E-Retention: {"fragment":"054","split":"6adcc9f995869cf0b8edb58fb4f0d4ddb4a32aaccb8154c9feb4a4682a14780c","inputs":"9d151aa2ceae2e87d311b028c4406c248c9bae6780ef6e219c56a0a74e00f523","game":"146c2da67cb472231f538dac458aee49369f9de4b3083d18b09c9410fa05e3b1","reforge":"d045274fff4fb92c12ca67d7b4e254910e1927b2860134f47ab5f6161b3ee892","removed":10,"bytes":123759966,"held":0,"plan":"c0032e9b671a488f9e68273e81b0bc73d6328599037e091171af392db697a2ae","checksum":"dda93f0a76be4966a9a5a0cf91c1f7cf56ddc72ff810012268a2424aa13007db"}

E2E-Retention: {"fragment":"055","split":"7656c4879ca7a830ea37a451f32df5c1fca52052fc0d4eafa256d5cd0f4ab7ac","inputs":"0751f74e5ae66eef943b2121cb7288cbc8d95d4ca74ba0d524a715fffa6af509","game":"031913cde9ef28052ed4c5ef196ed10fb5455f67a00c4eb4df084aab766588bc","reforge":"172a4e30dd53fb158300cd05b75a6bd98c2a0141d168f287617bad0f1f5af4f8","removed":10,"bytes":125330489,"held":0,"plan":"9e750ad8d2c6177d7ad57eaddbbf5ccca3fb0b11190fb0a9a95b1b281c5a1e91","checksum":"fe6526e07afbd2587d915e22c8c4d067072202d15340601dd0ae303adb5b9488"}

E2E-Retention: {"fragment":"056","split":"4884f96971149edfe1c738f4b1527258da5219ebcf207d6c46632eba9cd31723","inputs":"34d570135e2a70eb867cbe35c10e3a866068fcc7f419c5f0e15fcd61d922bba3","game":"c35de44d73bc1a02edee624d03984fe21b968c3eaf654003ac1e49bfc6a71834","reforge":"48b37c0538ff019010cacc04064d1f8ef9de32269a1891032758762bc18d931a","removed":10,"bytes":72540793,"held":0,"plan":"bef18f82ccd9bf17a64ce405b60b367793461bf5b06b7956aeca87e1a80e1bda","checksum":"773bdc69e7f2c74435968c005e2ba3e07bd79cdfa49ecff93cfb37fe8669c56e"}

E2E-Retention: {"fragment":"057","split":"74508c6741fddf797f9691e2ab596e6ae8f818152d4390b6d5eb9ba529f986d5","inputs":"7aadd975c9d72b5306e2ccfb04d3f25bbc97ca59e08cb99f98a70c7f4c8d71e0","game":"573f28021a114f0cbee9df9fe9fb7d5afa1d7418532a0063ebd863d2c46970f0","reforge":"2c34ed56f56200fbeca98f39bbc46655b46392fdf3dff11f3c201aaa446224a0","removed":10,"bytes":125834221,"held":0,"plan":"0206992c72b4d23f5a8e8a570bd7368b43e71e81bffa421844a370bc2ef723cf","checksum":"ac352f642df0e1dfd2d96fed389ca7636f9119a603f938777e3f4bde3d05a056"}

E2E-Retention: {"fragment":"058","split":"e4a2bb5b7ed8c2603119326a38031560c2b9d6da78af11c6ba4eab1a82bb71b0","inputs":"2e3d53d85e1ada61ed5ea44ad4df40c1b2a775cfc4b298d3847f39ba586582b0","game":"2b974d5eeb27902f4fe75452b338cd502502ab7da07a830364451df2db7a4788","reforge":"39221eda6a5661aa4754f2f603340d938bcfa888dc303ea1ecd4d53b1cd96110","removed":20,"bytes":205994869,"held":0,"plan":"e29873f75fa2acabafec9653947561fd53ce6cdb2aee19e86f3c5edf48cec398","checksum":"58c89c174f1a6fd2b93236a508aa740fc26e35b88451e40468dc32a0d5989b99"}

E2E-Retention: {"fragment":"059","split":"27374ba71378805edeae079dc9cde46e7c38b18d8f61ac1781b2faef9fbebc50","inputs":"5e74e0bccefd18c770de05f731d5b01ce025e7d36f073c5dc15b09ac680fee71","game":"4a0c618a181941afb92e299fdeadd9b951c823aacbb1b8e2eff2f64499547555","reforge":"389904c570495ae839a920c55083afd90be19c0f26f94e776102684dd413d158","removed":10,"bytes":94058634,"held":0,"plan":"cc8b89cca7f1e9abf25ada9c2364b3a09357d1472cf1bcc1a2be38da73483c22","checksum":"862e2731dc22b7d52d47826e49e22c4eb6f84e78a262917e7b855567baa26605"}

E2E-Retention: {"fragment":"060","split":"bdb0692d1876696e9713e31531043c432d932ab6c995a558af22d29210f935bc","inputs":"c4ecd3dec5ab31b2fc26f53f810523302430a79f46b2ce70d7edd7776a68ad9f","game":"240db2ce0bf0385045b9a12fdeb94638966c8c8fcf6c0cf02b215446f859370e","reforge":"370d9613e88507aa2ab18b27488b3adbaf030904f37277829a47bf1c616cee07","removed":10,"bytes":183986418,"held":0,"plan":"9f2eded2760b0320331d9e767780482e3aeff51d59a827f54ccf5c5de770779c","checksum":"fc29498e48b4a9ecf7d0c0105702cc735e33cc8c80fef4c0acb753ba19096575"}

E2E-Retention: {"fragment":"061","split":"0f27101562060e9d99b73ca76aca4c01f4b4e82d4cc41e31a54f41f3bab0c9af","inputs":"dadd1bbf026d17e75192e3c0953952a564afc9bffc67821f595903684718ae7e","game":"7cd5d201380c14c9f2059aea4be9a21b8868e6138b43f9f702eedef9b2d04b5c","reforge":"aefc78f23ff071cb64620c19861b8497f2b146593bf3f3bed7624f220c2b27d7","removed":10,"bytes":29221421,"held":0,"plan":"75f2c281bf1c1e34f9fa36cdc5b30ae7035faf98bd54092e2dac79aa7728713d","checksum":"7892393781fc6dbfe755df334271c5ecded317c9c3c701491e1f25159196453e"}

E2E-Retention: {"fragment":"061-doors","split":"16b40484ffbabfb3e5d5cd07fd980d15f2ea453e8ef54493aa20c2b6745705ef","inputs":"d619f7c98f0089f02ba0324eaa8ba112359e380d7e4d7078c5537c6ca68fb282","game":"a25a1ee2a6d29f6eb0ca88b074fad1bea066e03f50a9fe394ca579d69b65eae0","reforge":"268df5966db32a16525ce40bc254e63bea919271601c53d0f970ed3cb2ad0cde","removed":10,"bytes":18067621,"held":0,"plan":"fad287f1c0f8beff4cabe68ff3a56213d9f578de53de4d5f618db2e1f35a9a56","checksum":"537b5a3ca89a859580f4a56e2b35c120847f008999c634f63d5d275f42c7310a"}

E2E-Retention: {"fragment":"062","split":"3be5f3784f9f84b928a205a7d13d0d1dcabd5a4b29199e3ce27c888d7cb9dbc2","inputs":"d2939c7da2350c2ce8e1fd485c053fc0ad0c4a86dba391ad2079191149989ebf","game":"3ff63786fe217b609de41f95219aac9f4a44ff04f42fa78ce1e85676b46f4bee","reforge":"a8858ef210f31593bee6e4dcf7f59559f48261da3831e0dd7b0ac1024b3fab2a","removed":10,"bytes":200535267,"held":0,"plan":"bd06ebc67dc95b1395c06ddb77656b99b8bc4ec8acf18868a51ebcb524a76cd9","checksum":"9a16e36b4f414687b952d4aa8e67e181d6cab225835eff58382a1a4915fecbd1"}

E2E-Retention: {"fragment":"063","split":"8f748ee26501bf84b32e5e6480cd013bded161a47a51cf3fd031a29d44200141","inputs":"1dd533751e1bafcaf3b3245fddd6c3d5716c854a609c8d9b459e13eedd1d685f","game":"ab848a7455ef9b6acb8a5b7fd4cc2053008f9ae3350347168ec180b0cfef70f6","reforge":"8bcf39e3f95a5adc92b4d895359f487df7f1d0026b48661a30ef39b98ff81f2a","removed":10,"bytes":20479930,"held":1,"plan":"c1c4a1557320074802afb531d086e3614131eeb9f1e4c4f8e96b1ea2b2a288e3","checksum":"ddc2cee0d4b8d394c729c4642487a1cd084ad0e273b3fddadb95dcb2d5da413c"}

E2E-Retention: {"fragment":"064","split":"ebb90be707a6858c0b094273a8a9762db639bc94b52bbd3321985830b8daa92b","inputs":"9b3f1543875944992e8b57ea38a58505a48b21e5ad6f5e1302a51a1ed3753faa","game":"7a32eaeb126100057630bf2f9169eb3447e4cdbb2598cb9e41d675479f0a5036","reforge":"b658ba192cd1b341ce9d441f57c0a0c90791391b231d6f1833f10c05f0d37503","removed":20,"bytes":346543473,"held":1,"plan":"92ad2600c22268a62b7b0e0c5b3a44ecc6a6818f758f81b5663931767208cf77","checksum":"d78a7b6d7189ed7846264aee79c5f40070a89a8867cddaefe82331a7be09ff06"}

E2E-Retention: {"fragment":"065","split":"ea36b29d1682fb581375f51b7baf390d70f04fa4b4282099eb90bfae187b6348","inputs":"169e82ada1a2da18d9dd0be9bd36e79aba67754079d87c26baabfd9c02184f3d","game":"ea8f562e3ecefaa7df97cccc6fbf089d58490f5b37d978a54e37dda57e074115","reforge":"5c4ac8879b187901adb1ef344b14a1e1df6565b4f8479f73572937bb3ca9a0d7","removed":10,"bytes":88019245,"held":0,"plan":"40f7fe4029bb231f2317874b07d451473ea999c86a119e2504ce2ec3cc41c266","checksum":"3182c23856f94e9054bd9713d04501fd0fa277a25e23305a07a8a5c87045a063"}

E2E-Retention: {"fragment":"065-guide","split":"04ee1644686192de278010b7497efd55b0e475ea9f8983297a6e516b6c8b8d61","inputs":"055dcd401442fb7724c2c446ee98e13cc196b1b0a93fe545702efa34d2900f60","game":"52bbf47678060e80bc2426dec09cb4638b71181dec546cc1241b939dba09f67d","reforge":"62380549a32188802ca23c5438163547837357c53a8668f502cd8e91c1a315c4","removed":10,"bytes":51159707,"held":0,"plan":"385b90bd2ec84a32cf65aa1fa6620b8dbcc06fbf798af8047bb3e49b7b4e5779","checksum":"526a888ba9bf7717f17bacf9df0be0312373c37537574a6eac67152f835587ba"}
