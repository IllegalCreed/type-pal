# E2E-CH7-1 — 第七章京城蝶恋

Status: done
Phase: cross-phase
Owner: Codex
Coding Owner: Codex
Reviewer: Codex
Visual Verification Owner: Codex（作者授权自主分片及验收）
Visual Verification Timing: mixed
Last reviewed: 2026-12-28
Template: task-card-v1 / 1.0.0

## 目标

作者已观看并验收[第五、六章](../evidence/E2E-CH5-1-yangzhou-20261227.md)。第七章从 096 主线终档进京，至酒剑仙带队飞抵蜀山、山门前对白结束、队伍首次恢复自由行动。尚未进前院，酒剑仙下一次触碰叮嘱留给下一章。

## 范围

097 从 s107 朝上触发 e1991，核进京第一亮、戏台、渡船与到京城街市的动线。后续按实际还权边界分段。京城核商人服务、跨章布包、支线、尚书府探病、请人驱邪、酒剑仙和刘晋元的病。后花园到黑蜘蛛森林核彩依、毒娘子、舍身和回忆，续接飞仙术与 s155 初到山门。支线从合法前驱独立分出，按触发窗口检查是否影响后续。

## 前提与证据

基点 7133fee50e91d9476cde4db2c207a376757b7191。双端 [096](../../testing/e2e/stages/082-096-mountain/report.md) 的正式前驱索引为 `build/e2e/yangzhou-096-20261227/restore.json`。Game 报告 2d0073a213f8，终档 f50e9fea1748，位置 (976,840)。Reforge 报告 47a054aea6a5，终档 6e412d4c3716，位置 [83,22]。两端在 s107 朝上，月如领队，逍遥跟随，持 33224 文。原盘 L15499 为进京触发。终点以 s155 初次进场脚本结束、队伍归位、未触碰 e2518 和 e2520 为准。

build allowed。Codex 负责本工作树集成和独立验收。仅修改本章所需的 E2E 适配与测试、实际差异涉及的 PAL 内容、引擎和编辑器及关联文档。按协作模式分派只读和隔离候选，仅在 `build/e2e/seventh-chapter` 各自子目录交付，不并写同一实现。产品差异先核原件与反例，保留失败依据，不改原盘、存档格式或验收门槛。

## 验收

依[双端合同](../../testing/e2e/contract.md)核输入落点、调用与时钟、切场实绘、人物状态、对白与清页、音画和控制权。无战内剧情的遭遇首个菜单速胜并正常结算。逐段验证、复录、分屏、另页读回和清理。核支线、商铺、跨段状态、脚本合理性、编辑器初态与预览，回写[剧情时间线](../../lore/timeline.md)和[逐步台账](../../testing/e2e/cross-stage/script-progress.md)。两端各自从 096 同页连续跑完，不在段间手动存读档。交原速带声分屏，检查通过后提 PR，CI 通过合入主线。

## 状态与交接

从 096 接续，安排 097–120 共 24 段主线和 12 路独立支线。097–101 进城、交还布包与玉佩，102–110 探病、留宿、问讯和筹钱，111–116 请道士、救起酒剑仙和驱邪，117–120 进花园、过森林、救晋元并抵达蜀山。主线保留布包和送信的进度。戏班、糖葫芦、市集、莺莺母女等从各自合法前驱分开验证。

核对初档时，京郊渡口的变化涉及 Reforge 原进度。沿用 Game 096，Reforge 从可恢复的 094 依次续跑 095、096，新的 096 报告为 fc025c37e550，终档 9b7bbdc93c20。入口为 `build/e2e/seventh-chapter/test096.json`。

105 与小莲儿支线的旧录像暴露出情报乞丐在对话首帧归零。原始记录与清理结果见本机 `build/e2e/seventh-chapter/refresh35/superseded.json`。本卡以下列修复后的录制为准。

[第七章报告](../../testing/e2e/stages/097-120-capital/report.md)按 24 段主线和 12 路分支分别记载双端验证、正式复录、终档读回和分屏。跨章布包、托信与还玉佩跟随主线。另核独立路线、商铺与容易错过的问话窗口。逐步核验见[脚本台账](../../testing/e2e/cross-stage/script-progress.md)，每次调用的初态、编辑器预览边界和历史影响见[验收原件索引](../evidence/E2E-CH7-1-capital-20261228.md)。

整章联跑每端只从 096 的同端终档恢复一次，沿用 097–120 操控。第八章接 120 主线终档，蜀山山门 `s155 [132,68]` 朝左，山门对话结束且已能走动。后续仍需核进前院前后酒剑仙的叮嘱。

## 独立验收与交接

Codex 核过贡献者交付中的前驱、同局面操控、编辑器实录、脚本地址和反例，按原始记录复算后接收。每端同页走 3,082 步。成片逐侧复查 705 个画面，含全部场景及战内对白、飞仙术 140 帧。原音与各自声道分段比对。读回后向上实走一步，双端都从 `[132,68]` 到 `[132,67]`。第七章实测范围通过，编辑器的空背包、初始金钱和旧章孤立预览限制见[回执](../evidence/E2E-CH7-1-capital-20261228.md)。剧情时间线与存档兼容条件另由非作者复核。

本机跑过 E2E 工具 1,195 项、质量工具 71 项、脚本治理 49 项、类型检查和零诊断 lint。快速覆盖率实跑 16,851 项，按主线基点复核无下降。全仓文档检查随最终正文、来源绑定及索引一起执行，合入以对应提交的 PR 检查为准。

无下一位 Agent 提示词。由 Codex 跟进集成、同步主线和退役本次分支。当前工作树承载双端原件、终档、[分段入口](../../testing/e2e/stages/097-120-capital/README.md)对应分屏和整章影片，仍供后续复验与接续。没有为本章另建工作树。

## 分片清理

除下列清理和[归档回执](../evidence/E2E-CH7-1-capital-20261228.md#留存与恢复)外，对本章 144 组双端验证与录制目录、三组连续运行目录中大于 512 KiB 的 727 份 JSON 做了 APFS 透明压缩。路径与文件数不变，逐件核内容摘要，磁盘分配量从 7,698,255,872 降至 737,210,368 字节，减少 6,961,045,504 字节。原路径可直接读取，压缩后重跑 36 次留存验证均与下列回执一致。清单见本机 `build/e2e/seventh-chapter/tail75/apfs.jsonl`，SHA-256 为 `917c4c35c52160f7438880e1f3e0e87b86257468553dea7766e3068940ef4190`。

E2E-Retention: {"fragment":"097","split":"5e10a2e0d113e973478d930f25917f323f157f5d44cf929b4134f54f6ff66b9a","inputs":"928c48986dd42fe2b6ae2741dafbc71fa4dfaa6bd47f67d443f30c8f4f64e95c","game":"f0d654a31213ffadf19176b4b82ac3192733715de5f4dae38cc816380ad02062","reforge":"0a8adcc472aadbb7a238b7fa7143d9767203019347245e2c3dba0e2bcc116980","removed":10,"bytes":60460002,"held":0,"plan":"dcd9e601edfe9e01b671f8c91c200d8970266aa35aabb6ad90e90adf99e4f3ac","checksum":"57d88361687b8942a6a1ae01deaf870a75216ac503c556b7cb31767280eec334"}

E2E-Retention: {"fragment":"097-candy","split":"1e1664f118f3e4c57f440b157439ec1cc2193f6b035fdb3693e36d329d824c79","inputs":"622c0b67d72c77bb3795a9596a8e3a99e4ac54ff6677053a77aa38f0b16bb7cc","game":"c5061de5f9658a5dc8bed0d12113ae548a1a26bcdf033d7ba9a67883f372ff55","reforge":"9941956328e24ccf98028ce1c141b7067b0d331cfa5c0228924f8f13d4c08614","removed":10,"bytes":15694455,"held":0,"plan":"926785d3a220429c03085f1a09462bedd45a17b02f9cc50d580a58454749af0d","checksum":"ae3d3f3da6b3160d895646adc3bf1a0898477d478d466078d75560090a77f072"}

E2E-Retention: {"fragment":"097-opera","split":"2382eb602b288c1971d849de4064f1e75568a94438ea00b621bb5e0314c55481","inputs":"e53d822ada4b5b11e910a4aef59f9a458316366b09dadbcb6036af608bcea3c6","game":"c696a5a7f591ea35ea12271fe29cc1618dd3d944f52b2a765d654f350f5aa18f","reforge":"591e66bea7e876deb5fa869e9625f34f2295b83563e621b91a624835be316696","removed":10,"bytes":124821225,"held":1,"plan":"f7e90177f5b029de1885b460ea81f1bd74a207b909dad748028d4e1aaa2d6ea7","checksum":"5d5dee6ceeb73a3e19bd47cd987a50bb5bea4799a6f8ffc10354be3f4ea78e3a"}

E2E-Retention: {"fragment":"098","split":"ec1f70f11c4a29d7ad8dbb0e9f821e19983799b7d153b435e36f475e7d82568b","inputs":"842f0081a6e76f5c143dc6bbd58297906690ff3fa3be8adf4173f0365bac35eb","game":"9c1c4775d937730e81671edea24dd1651e8d04f42f6a569d0d8c5d8d1516769a","reforge":"9086261cb679714715e35ee09aeb13a986f910d80576ddfe14fe09ad008205a9","removed":10,"bytes":91994462,"held":0,"plan":"0b1a84c61eed7f5916b3ad8fd48ee947dd7f041ac1d628b4243308c032d24e45","checksum":"77bd8ab6e61418e643d58f801f01383bb3984b02809a41b2b42073ea5da57fcc"}

E2E-Retention: {"fragment":"098-bath","split":"c9cdc0a94be6331ed7591eef976c1d6a94181438d2f488ca1f12ddeb31e456fb","inputs":"6d2c8e74ee1e98b72191f3165886b7cb837ce8841d8b71cd3cea6e61c5047658","game":"5e94b238078d0190fe72ab04df8b84a7e8ac7c8955c8264d56bd116c815825c5","reforge":"bf702dcef6946754ee6d9d9a0b51e08fc692aeff669c36a3debb36c33aaa6d7d","removed":10,"bytes":130517319,"held":0,"plan":"8d8906180f32227c265bf53054c3bc6a4a099f450fe22e48e106e64d1e925bfa","checksum":"451aadbdd17ad773ba195502066b5d8974da6270418ffbdea4813f383f8f31e2"}

E2E-Retention: {"fragment":"098-snow","split":"ece30b9111d018d3db07fa2ea129dc1a7d43ea79c59d15dc782a04437325d854","inputs":"831cf7efed62cc6a1dd74a89db601786a72e341912fe6c22c29222e6d6c2e0ad","game":"cd088f5b0b1b95a343f63643957d434267b69ca9aa5cd1b2c468349290ddbb6b","reforge":"36f8406e825e7eca8c0763ab25dd96d01f4bff02d9c8c9008299769037daa5aa","removed":10,"bytes":203790371,"held":0,"plan":"c0dc05b2f96c332a445ee36beb367b6b57e9149113f8f6eba8a8f354c22c9b85","checksum":"ab86bc8a6e47dc2790e3c545034189ae410a6e55c4970b68e886897a1daf27e9"}

E2E-Retention: {"fragment":"098-brothel","split":"d48edf87938165a3f1753722a32b33d457f7f74629a371f54946fcc862342ae6","inputs":"16cef81b6b16c88b9be505fa7ca932fe90feadb92deb5bd5cf0da64499015309","game":"bdf3c40ac964aa144633e54abb9cb602d2e5c760b3ab163cb9f2355337205ed6","reforge":"1ab8c7cbae5c9647770bdc02f927a7b6d68eab50bb4c617616b26afa31be8cc1","removed":10,"bytes":105251598,"held":0,"plan":"85a636ec1bc6fae2d3eefda80a2049dea8b8d2179fd54cbe3cd7b4955d97a09f","checksum":"8d696aa51e36b874122a7b1d052a163bfcb8ee0f08772ebb6f95f281d61777ce"}

E2E-Retention: {"fragment":"098-canal","split":"b31b713e7e080d281228fae609d214a7235ff2352b910e5e24f75964e868176c","inputs":"99a2e1d1b2981eab56f79c2aced448869bb39862fb3c29830f436ded94a0bbe2","game":"e880a58e38723e1e7684d88b23b3a4622c18c1fc4e62690cb9b0222a53576ce6","reforge":"c80f3410d4af993abd196d3d591c4be5c7cab9187753f3e41c0f38d5b0901bfe","removed":10,"bytes":136804823,"held":1,"plan":"940af6aa5b757cb8c841e42e6eee15d229c6e0adca455cee202a8724dd20bf25","checksum":"96b25f09cdb04ccae4bb24add4e998c002a0bf2bdebf111b0721da07f6b7ebaa"}

E2E-Retention: {"fragment":"098-tavern","split":"1f9b02c17bdfb79c896c5d5dc12be5e240c0046e5407906cd6e2d70f1db6c07e","inputs":"3fc179f893e9f1a1d0bd6cbabf79e5d0361b1ed039c334e642c0eaa2b1eb7f88","game":"b65e087f85103cc12ba82853b4c6fa8d1839996b81da51cbc577dce66bf06b83","reforge":"21dd476451769f84ba9667d5bf69e7adf4a6e999ec5ef8edbf44d56889c3dc2c","removed":10,"bytes":173830159,"held":0,"plan":"3617d435b1cca6e4fb7ba0b8a95240886cd277d0c41a1b4b954e0264cacc7f8d","checksum":"7ff4a01f951ddac4b55612e6e7245b6fe1ad54ec90c11410317cc78154a12f79"}

E2E-Retention: {"fragment":"098-shops","split":"0543d2cbd08e374631ae547fa8cfc47b6876cdd66abc702fbd1336ab71ef4a3a","inputs":"1b91f86c2b51c610f55f90865e2e08967fae561db9207ae429f78e915596b6e1","game":"15189f45d15c694e5388e59f7bb440619285d9e3996085aecb66ec91873b5152","reforge":"66f0a7cfe275e726c3a25dc51af9f3b65821ffc78dfb367b71024806247cf42c","removed":10,"bytes":166973758,"held":0,"plan":"422e25b32ff350aca197102f130868cd07a2ea5250269dad6fd1cc548ea8d988","checksum":"554ffbaa3e72d1d7964eb3c92bda7b096d124d5e79c38116e26e76d981f8bf74"}

E2E-Retention: {"fragment":"099","split":"67bfe865cf44cdcad7c2883b4ec76b686ddf4c702105b998eb89ab40691c657a","inputs":"7b04f97d4e6d1407a3c856314c8d0954b08123be6a928a89daf99e39997be2ea","game":"84bd2f4e3ed0cc5e9d918827e6b51f11611e89ed8594d40b339d2a07eeb6e1e5","reforge":"8109519e97db7219f646f368610924b8c2cf33c9bb5bda431b2db507d8db77e3","removed":10,"bytes":116855896,"held":0,"plan":"c4e9b0bb820d5235f00d672a715384b01670b3756311a5b9c12ac93aa4beab7f","checksum":"c154fba203dac35ea478915dcac323c4b4db6d0610da8074925a3505ca582287"}

E2E-Retention: {"fragment":"100","split":"fa724ebea96bcfaf62a3bc06d84bbf32328207dd140512889a3b458824e91905","inputs":"50741b7d431435388174114f511c6caab6e18b05071e1dc5db969ccf24827d65","game":"5f7cf2bb4503c16472dd6d27c027ed263d2f6b3676449e63597a21badea128f0","reforge":"43a91ee6a64db7ceb5fa77c959fc95f2c20b871e8e38628562c7df4dc9a910ba","removed":10,"bytes":203390523,"held":2,"plan":"d57c5d2f3efefb95e6df770ce059453e0e944d336c0d2271b45d29cfed6877c5","checksum":"1b8d8547e5e1154559546684cffbbbabd18b1c825bb360282e8cc51ec89b4466"}

E2E-Retention: {"fragment":"101","split":"858df50228a89a53861dd4efd021d947cfa3686b5160b802162d9122fea97efe","inputs":"f8edd128fdb7b4d7c4220b320ef0cfd8b065c08e82b87df27dc23bb68bb292b3","game":"fa3050c76cefc330a891fdce7d2de91e2e8c80776925fd1662fdd531584c42cd","reforge":"04e127dc00352946a5560d2d375d03a4fdee96174f175887c53487fe92d335bd","removed":10,"bytes":100042367,"held":1,"plan":"b2e830cbff35c808350a524fa49f4d1cfbd3631b5f582039623bd9faa4fc6b38","checksum":"ab0d74597a02fb1e25f5cafa22747464ed7af847492011bbc557210d1bc73868"}

E2E-Retention: {"fragment":"102","split":"69d36a8dae4e35ce609d1761559402af2d69bb1663694c34c66327aeb2517027","inputs":"83b2ce2a193c0ca7aa2c75bbdc0a95a3ccfba028d0dc4c150191d316480ba810","game":"6886f2ba9b843c5c51b42dc947516550bf0c72e7150aa21694aa891e16e6604e","reforge":"1a452ed17a617eb0a91039aecfaeab666450e6059066cb1b93621e3054483fc4","removed":10,"bytes":262493418,"held":1,"plan":"da49f0c52e16993f12e7bb61f88f0456897b927ba973d6272b156312cba50c01","checksum":"ee4812222e2b39b222a2d30aadb885afd60faca3afc76ef4e2eb8eec4af45fc0"}

E2E-Retention: {"fragment":"103","split":"0812288b39b51afd9229719b72138b686ab1675a84aad7ae07ceb709717bdfc9","inputs":"f6453b42c419d4ab9640b8f21df99956c2b73448ed9fdcd0cad5911520879dd1","game":"28c04327ac6cc2a5326427d0efd04f1e80062b5f39119f32fe70903fd6a5a35c","reforge":"10e158b62477eef66d624e9bcaf7f9df5264ef4509c28baa48a67e3a22e9a8eb","removed":10,"bytes":144391045,"held":0,"plan":"b467b7584655c4d4c542d39fcd4526cfb5accac194fdf938c03fa75f6e86700a","checksum":"c74c06ed79e5a08aa7c55bb8211dcde1b7d56574e4558e26707dac26a1f83b3d"}

E2E-Retention: {"fragment":"104","split":"6a7ffacfd51f3ba356a57ba75f1a961a9fc4a3680b960b82d7da9921d3adf2f8","inputs":"d9f61c10755f8a1c1e9e75eceb89482394562ba6c9c21cf6f712e5128b839d43","game":"154f02ac1817c6f0bd8905096569e47919c8bab1a267ff31b46dd80ef10ad559","reforge":"ed37c06bbdbee613b167a17a98430feed278af3479ca4a0bcd0dfc1be8832d56","removed":10,"bytes":142282332,"held":0,"plan":"a4345912a9f3117041b57138a222ae70387b8ab50a8a80fec289535e4c65075a","checksum":"a9b55c552f8c70de6573328209dad37501babdd7ca556ec3b8a627e18db02e30"}

E2E-Retention: {"fragment":"104-yingying","split":"54f0edbf8ed284dd002194969b866a702810b8ac85b968f65c4991b4caf3d07b","inputs":"2604409f385410b96e5f5d2e1fcbefc50c8dcd9601753d024854904b7cfd421f","game":"ac4a55ef56393e8d79dccc3b705be071c2f49d87d5be5c649ab542219d69e6ac","reforge":"1a96112402d9c4862e4241c6c6d038e5d8ed331ab947b9dc47fdf924fe68ff4d","removed":10,"bytes":298960620,"held":0,"plan":"2c9786585d3d8ff77c42f3d39cf78f2d38a89c60aeae0cf441ca543f43708778","checksum":"4bfc18d6c4204fe8a533ce0bcc53fd0de26d7310d9e3c38c046e819b4418c724"}

E2E-Retention: {"fragment":"104-mother","split":"a8db449e0337b84d244b5135cb3b188811496f744ee0d2ee90dbde4329c87693","inputs":"4bc73757adbf81a58dd92e88543f05b264117d3e0e62e708171a577ebb1bb499","game":"0e5ed3b461d18f6ff6f4974899b0a4bc148b39c36335876f8d666f0cdfe7f782","reforge":"32ea4865c0662a20c2cad9607ae31f83b3bf66a80d52490aedb825f58a5c8d96","removed":10,"bytes":140932851,"held":1,"plan":"130b9c6b09bbcdc39ec01dd4387c338069a94646553cfbb3a41b06c9e090d737","checksum":"b36ab6288ec38573000faf4a9100e7d39b90970477d0b47e365b46255dea032f"}



E2E-Retention: {"fragment":"106","split":"6838f1f6578381c4d80a96964835408128fc3f43e61e63d5ed72ad88975e493b","inputs":"caa020009bbbfe5b7bbb9a77e64ba4d2f93b4b5dc3cf0f3b15bb187f3a734ddd","game":"8461228c133fedaa60ed8dca951700d9bfb1aecab074c4dd04366aec6c4a90b2","reforge":"ee462c7a311e45b78ff7a67dfeaf00e8a83a073855596b1086b52d1a683f3b2e","removed":10,"bytes":46026247,"held":3,"plan":"435b8f8a1872e06d5c9ffd797c76b1e955c2956a26a19b29258b8094db14a593","checksum":"c1bec0aeaca15658a9c193bd32879f99953c861a1bf501b4d6e6c6fe9102880b"}

E2E-Retention: {"fragment":"107","split":"e16c007c8e13295fba204127a94083181a14cf897e6cd51d49a06a452a8670c5","inputs":"5c3fc578e0fafc9b653dbd6703774165f61979af305f68a2dc93166a8e2fb8d1","game":"4267592398e39942a5a4135ef8b227363bbd9cce48e74ac26adf238fc1d774be","reforge":"10f2c9ea8e113a968e06b11a56e407858b56c914fbfff447b00117efad667f95","removed":10,"bytes":388372053,"held":0,"plan":"14050131e7e43ad67308eabf04807dd84d1a139520e8ad7d0ff9ab880424fe93","checksum":"62de9aa5d88f791d70cc99f05197db109bf3e15bbb5500bd0825789596b6f3f9"}

E2E-Retention: {"fragment":"108","split":"9b61a2f522aac544e438a446e6ff25c0a73cd2022debf51e17d7d3aa33d2f44d","inputs":"a637d1b8834e96c0805500b5f81939f46da66a996f0ddcf11d3428adfc491fc3","game":"217cc59457ed513650826dd2362af98001abc5246304f0fffaefa0734eb5317f","reforge":"1f1f8881885dc3360df4c93fe76a0d7cd31cfc95ffbf700980b7aae97a5f30d5","removed":10,"bytes":161027118,"held":3,"plan":"ec803345ec4098d0257bcf40470834777b986ded227bb5e8152e33b35205fb41","checksum":"1d0620e5456b4b473d8e821bed25b4556e54998145d18e8a0e26137214c7193e"}

E2E-Retention: {"fragment":"105","split":"2a04a5716c482645c19fb97481506283f629e73e2ec80a682326aab35a5febec","inputs":"2b7dedf26ae3472c57cec8358f0afc6c8777b046771cd4a9c1efddaa14dcb4b2","game":"eb65f047c4463a2fbc8ccc08174664a29a03db45249b9332b9e7e766724d1821","reforge":"39b8329b3f617fcdaad6a9a85513c51a69fa9b96583f6f5ce6086596ee04df94","removed":10,"bytes":205045045,"held":0,"plan":"5336b45cf66011c442709635e7cf2106f0a3bd836d3c3144dc15a04560c7063e","checksum":"2a1b8e0c6c7612741af9dad9e27fffcb87f366344c42d417515bc31a386b004d"}

E2E-Retention: {"fragment":"105-lian","split":"97e4fe4fd829cc24b9fe9cbcc78621d8088f975a6bff492a7074eae72470b964","inputs":"16b10cfc7f3a17c1a93ad88d3822c1975008d4b4ff73c1ec11dead0dfedb0c96","game":"ec44e0a2fd9367c97905aa735446cc9bd19a39580c0dfea78296efe66ad93509","reforge":"b5f2949ee69ec0bc59173e35973e77b7c3bedd851c30bb11323fa21ee8d8dd10","removed":10,"bytes":96671755,"held":1,"plan":"77a19b4b5087fc93e1c7d02670491356b890d99ad4122a4b0459d2f284458985","checksum":"980969013d43ce6ab94812e8f9245867f4c87a599fb1116a0e0fed17c35645db"}

E2E-Retention: {"fragment":"109","split":"984b64a0b61297cefa94c80845953b3c9d96fa8ca1d9a259016f8bb72afa9792","inputs":"e1f51f35fa5199417a16be73d0a4ac85083f07af7b4039b64bcd92c05826feec","game":"b10aec8cc967104306d8a7b0b704030d97c3956ad0aaca5e9881f6bf18b3d6db","reforge":"d37bbb35747afa131668e1a40499c1aa84eba43ad136ed1ffbc5b426d1e3ae8a","removed":10,"bytes":104527240,"held":4,"plan":"0642e1c3610c85a85ceb8f103494267445b18be182670d7dd0dce48ee532e667","checksum":"7196cf062d3649f815c16b461a65f7ecc8837fa4ddb757a64ddd8332b2f1f859"}

E2E-Retention: {"fragment":"110","split":"857bd906238a6916b8f770095ed78f42a100345d85e4220cd082fdee12025bc7","inputs":"c91638da50efe681e08857932923126fbcce4a9e7cdb18261b1b321e047cb6b8","game":"9a4b3b78686f5e8546cff4ce7daf003afdc4ba642b4172582f06c7fd03583576","reforge":"733310eec22767deb4901cb8b0983193244067267a7c546b14308f32a8772bb4","removed":10,"bytes":162027874,"held":2,"plan":"7793d7004be9e7036b6c26f158f030a2cf2ebce44713609179ba2c5d94e049b1","checksum":"762eaba64124600952ea2fc311934ac3d0125b9712a3d5a6df37c74dc5dac526"}

E2E-Retention: {"fragment":"111","split":"dbe94c22da251a42f5186a92cffecdd426ef41fc537d8f670ec4f2c748d14b23","inputs":"0be69d7cc1a3c0de933f98921b2578255988f8b93acc9267c2ad52619a37a254","game":"6353855771e3f16b23f9c2269309a4ba689ba47a7857d6b0cd9fd31bf79dc2ef","reforge":"1edc300e76d16ce5f6320b209804cd0a82b86d852df3480657763d01e110e945","removed":10,"bytes":170288961,"held":2,"plan":"80fe680180803ee1cb1f87c71d8628f77488ac8f81119c42c2a6a856dfc01485","checksum":"e74aa5d52f79a6e3a9b867ba473d23f19c931ecc00076bbc694650b088852723"}

E2E-Retention: {"fragment":"112","split":"3e7108ca4f12b89b45ff4373aec5021f93d0863943c1cdba6cff44d3ea3c1223","inputs":"604a6dda7633fd6c2470eb993128663a98325fa09de163802e1e74a3b3d26081","game":"acb38c485d8d3d0b0bcd08c7669e6daaf54a13b8a5db65e83e154a6bbf91d0af","reforge":"556d02da7f1b00e83490d8f43d73ae809653cfc25f0649784aaea21f9d630e69","removed":10,"bytes":231872465,"held":0,"plan":"e362565c41db134e1db2ba693c16eb6c07b4577fab3eb18c92bc113f0f0f87e2","checksum":"78c2a0683c02ab7add7c74bf11b95a15f77539a4bc9714462a8a43d23cc0d916"}

E2E-Retention: {"fragment":"113","split":"ca5aa0d3aabed7414c6bb6bd0b8cb1a8526b2fdf0a960445412427031d567a05","inputs":"0c59ef42d7b5678a737863fdd5193229b82d197d38582b98d2cfccd512d9d1e7","game":"1d19042e564084d1451e422621574c3b5eb8bd0505c113b0432bb60b8b35299e","reforge":"ae41c634a935525de6a541ba3ad5633451850ca0a5a8e8bce13cd423050e0fe9","removed":10,"bytes":126870073,"held":1,"plan":"864d56fc439bc349dad49964e936cddf484ede2bca3d890f2b07478945eb3cda","checksum":"4d9d4590b40ab5f45d2722de1eac460e443041c6f48d59510f44125ea5fcac24"}

E2E-Retention: {"fragment":"113-witnesses","split":"6f8a466d13d170a6276b36bd611ae93120143d214ed0ae5563ec984053523291","inputs":"d0fa6f1e15ab19bc7f2dff72ac360975ea29ff04c430088d0e0f6898fccc74e8","game":"1931495e0b0a1495128620b2532df02895d77e208757e80e5399e8d72e579b02","reforge":"07b83f8705e6e8f7e0b0ae59f3896534171b9dd895190ea215ddb6feba2b9818","removed":10,"bytes":221457825,"held":0,"plan":"9142f95c33d6ec20390694fe745f3e0d636b828f0d86581d92ff66da08c0cfdc","checksum":"e1272ae24dc2c9b65fa11abdcd651f0bb2a796c6ad7fc4e3e728d71266a81a93"}

E2E-Retention: {"fragment":"114","split":"8e552ea6bbf3d08101fdaf9df03766a86a7f8758930eea04e4b91c348ce41541","inputs":"b6c16629c503959362ed4c65374e141edcb009170179899f12e91c00eb05e3a2","game":"1072b380cebdf9af57e9224333850e30f56589b8dfaa0a440774f915ba2bf1fb","reforge":"e563d637f7541034098fa0ccb0361144e8bff5ef5c5c4c95ddaf5a3c68d948e2","removed":10,"bytes":246974636,"held":0,"plan":"a9716886d6a27e69f9d04efd8413b3789e31254584963a289d45a67e3d7fcb76","checksum":"237d82c501d507d6192ff2f2d283498b2e4fb5aa8f50deee3fb5cf519727a828"}

E2E-Retention: {"fragment":"115","split":"b1f5892ee38369284b9d672373a25ba1b72095c7c0159531ace02150c0bc5593","inputs":"4e16e506eca2bf580e5cc28d60ca1fca58800c3fede0cbacffe8871504ba7a71","game":"4884be5c3a33b93a920377a499996d2ec1e0c9a4fdd95ea314e9c632ac7e3176","reforge":"0cdb329d526bdf153a5f26e9f1e2caa239f314ea046294d1f47a3e6f1eb9f031","removed":10,"bytes":137391179,"held":1,"plan":"e4f49dcded7b6f55fa1a0f8873d8cd910f4de0787f84401c69ac68abcf14e945","checksum":"8b870e5136e8b86ed5cabe4fd90660af79808b2160957dc1465a050764d519e7"}

E2E-Retention: {"fragment":"118","split":"bb013b6dfc485fd5b4370ea4b930f7b3030d5778ff17c318b5880c97f6bc4e10","inputs":"9789213c52adbca68a8f04889d463ed59f828a7441b121018503472c01252209","game":"5aa5b962890c148aef3ae9f059732fa9d5586cc7e6d831064eb7359e87491a86","reforge":"d17ed2f38225da394d11c32b70f1224b7219a3f0d64bf3b23aff367e1a3af34b","removed":10,"bytes":160233165,"held":0,"plan":"e0c622160e3707a842473615ec1851d034ad217158dea7a8f92fc21d82c86f7b","checksum":"131557d28aaf46bc324ad84ef17ab1b55db502e03ce0b4e9958af8f60d98ad90"}

E2E-Retention: {"fragment":"116","split":"4f0e7cff52caf322ae021932788c4f908c9bbe94389d2d1ac0fb87d57aaffd8a","inputs":"5fb77efc41cb380011cdf2bb02fb340033221b956ebeae5a875fa09fc573c1b6","game":"a707760dad624615c137c6892470cc2674f640cf2994da1e2417118c4c24ee6e","reforge":"2cd47d6ba7c34a41a1f6f329ca9a297bbf35698c89952b2bcefb16f7e343be3a","removed":10,"bytes":115875261,"held":2,"plan":"3693aeebca2a5af4fc783822f6c8b6649a25ea0b3d78120cfff3f1993b8ac000","checksum":"6cfd90156684be800d98768e1461e42330291f16ff2d67c711a91177a2090e6d"}

E2E-Retention: {"fragment":"119","split":"8f9b9964993131081a8d1abc42d08aebd42510d38635c45aa3764bf03b813512","inputs":"2eb618e1e41e06d7590ff3801ba104804c802553c4a281887d7afbf3d6279738","game":"15e1e08e5e437ab653c15d972bce03f32dc03edb3795156d95eeed654aad9059","reforge":"a819025d317716a6b2d5f541c19208c98d2a10c5b65d6320c64fb93e5f208447","removed":10,"bytes":23097026,"held":0,"plan":"673f391ee8f7ad9ad5a572a34255b550264c4c9831eb12dd9ed639a786ddf2ef","checksum":"305e6f4bd91e545613dbc834786a5bdf648537e471067337b511e94c9e8fb74a"}

E2E-Retention: {"fragment":"117","split":"0a03d1a9eb2c2a1721024451b8e4b08feefadc9a4748cffe253dbd61a3aa62bb","inputs":"5fdf410c39b52eddc7ae27bee0382a53c3e144cbd9b4b9fc0826f84d26c65037","game":"a80d420154768a70e12e611fa1547604933875c26567a5a68561fea01d2e43c8","reforge":"374b9b937f1f0ed95564490144dc4be25f288be6e23be43ee576e12222ab65a8","removed":10,"bytes":197423532,"held":2,"plan":"736e705d1b8664054e77c6e22f02558a2d1980e86b8b3bcdbd75b48168840e36","checksum":"0efafef7389e45f3a19de125c1a24d6095d71eef1eeb21cdd89fce2208bb16a7"}

E2E-Retention: {"fragment":"120","split":"00d97bacf42f52c9062823db255949e90440ed35af5f5d8c440dc53541b07c25","inputs":"efc6f30509c5045c497a930e1bb2d11adb470abc9ad1cbbce71745bbed58f468","game":"37dd6fd120637dfe1e68c941aec26abee40c0d6763e4ef104b8729a0ace983ed","reforge":"859af6f2376ef143d98936e46fef424aebfb40c6ccbd3b439c664706ecbc92d2","removed":10,"bytes":372130436,"held":2,"plan":"77b2d6ff53a731a9183711adb7d10ab1bfbbee7f5e00d5943e97977f87e575a0","checksum":"a30a07f07013745ae744a3b444242958fdcacba86e3128ec08eac5997af42330"}
