# E2E-CH3-1 — 白河村、玉佛寺与将军冢

Status: done
Phase: cross-phase
Owner: Codex
Coding Owner: Codex
Reviewer: Codex
Visual Verification Owner: Codex（作者授权逐段验收）
Visual Verification Timing: mixed
Last reviewed: 2026-12-27
Template: task-card-v1 / 1.0.0

## 目标

按作者授权自主划段、复核并完成第三章。接[第二章](E2E-CH2-1-suzhou-closeout.md)终档。从 037 到打败赤鬼王后回到白河村第一次恢复自由行动为止，不推进韩家后续。

## 范围

沿用[分片合同](../../testing/e2e/contract.md)和[剧情时间线](../../lore/timeline.md)。037 至 [041](E2E-041-1-jade-gate.md) 复核实测及正式交接。042 从两端各自的 041 验证终档 s056 [103,38] 出发，触发智泽与智杖争执，进正殿，听完引见，停在主动与方丈说话之前。043 从方丈前开始，经两次战斗、收服小石头到寺外重新还权。后段按黑水镇、乱葬岗、将军冢、血池与返回白河村的实际还权点划分。盘点并核实可错过窗口、商铺、支线、装备检查、敌人停走和回访状态。

## 前提与证据

build allowed。Codex 负责执行器、引擎、内容、报告与集成。路线专员只交路线和脚本查证。预览专员负责预设候选，独立复核者整理支线与服务范围。工具和证据临时目录为 `build/e2e/third-chapter`。产品改动依据原盘与同局面双端输入和绘制差异复验。范围限定剧情实跑涉及的游戏、Reforge、PAL 内容、编辑器初态、E2E 和文档治理。保存格式不改。

## 验收

核每段交接、操控、逐步落点、所有入镜精灵、对话与清页、转场首亮、特效、声音、剧情战与结算。普通战首个菜单速胜。独立读取终档试走。按[章节清单](../../testing/e2e/contract.md#章节收尾必查项)查初态与预览、支线、世界变化、商铺和交接。各段先对原始日志再裁定差异。验证及录制均需复算，分片验收后按留存流程清理。对未受影响的后段复用原件。全部放行后从同端 036 正式终档在同一页面连续运行第三章，各段不手动存读，交付左 Game 右 Reforge 的原速带声分屏。

## 状态与交接

037–041 已复算，042–052 已分别双端实跑、独立读回并验收原速带声分屏。见[分片、支线与预览](../evidence/E2E-CH3-1-baihe-20261226.md)及[连续执行与复测](../evidence/E2E-CH3-1-continuous-20261227.md)。本章 037–052 同页实录通过，双端各走 5,731 步。另开页面读回试走后保留原终档。下一章接各端 052 终档，白河村 `s049 [69,9]` 向右，三人可行动，土灵珠在包内。未进韩家。下列相对路径从 `build/e2e/third-chapter` 起算。

- 042 校验智泽、智杖、引见和七盏灯。路僧从上个终档的巡逻位置与休息相位发步。长录至原盘 L11776 才允许退场，四份实录均未入镜。反控见 `road-controls.jsonl`。
- 043 拜见方丈，守殿僧首菜单速胜，方丈战按真实指令验证召唤及战败脚本。领僧袍、收玉佛珠、救出村民、寺外还权。七盏灯的轨道用无损共享节点编码。超限原件 372,013 条因果逐条解码等值。三人步相逐端从交接值及首问前实际空闲拍推算，原盘 L11524、L11679、L11689 共 29 步。分屏 3 拍和 4 拍首脚相反，每个实绘均逐端核实。38 个改错反控均拒绝并复原，见 `checksteps`。
- 038 米铺、兵器与 040 药铺分别从 037、037、039 的原始交接另开，覆盖买卖、拒绝、余额不足、再问与退出。主线资金和背包不接受支线写回。042 路僧复问从山门档另开。
- 044 从消失的玉佛寺外出发，核 682 步、4 次地图交接和独立读回 1 步。三场首菜单速胜，结算含升级和领悟仙术。两端同为 9,634 文，三人等级 9、8、8，灵儿学会五气朝元（300）。双端核验与原速带声分屏见 `town2-compare.json`、`044-video.json`。清 10 件 394,397,260 字节。转码尾端的环境声与实际画面停录错开，后续均在世界记录封口时一并冻结音频事件。因 045 的门和战斗曲涉及终档所在地图，仅重建 Reforge 的 044 交接，043 及以前各段无须重跑。新档对应 `sound44-rebuilt.json`，原始步骤、结算与乐曲逐项核齐。
- 045 核 393 个主动步和独立读回 1 步。未佩戴先被阴气推出，灵儿的饰品由 248 换为 274，背包原物归还。楼梯退出再进，逍遥在第三次到达后保留 L36411 的末步。闭菜单前阴气不推进。核对见 `bead5-compare.json`、`preview/bead5-controls-norm.json` 和 `045-video.json`。清 10 件 201,334,250 字节。
- 046 核 728 个主动步和独立读回 1 步，11 处机关、3 次换层和 5 场普通战。主线改走同一条通道的南侧，让两场追击均在去程发生。入口第 14 步两端菜刀婆婆脚点相差一个追击半步。将两端各自的瞬时占位分别代入两套队形计算，均得原端三人实绘坐标、步相与朝向。只在一拍后归队且实际追击路径、动态遮挡、交叉推算全部有证时才可判定为占位差。首版只改后两战次序无法解释该差异，保留原件 `film46-compare.json`。复核见 `tombproof-compare.json` 的 `cast.occupancy`。
- 047 核 671 步和读回 1 步。四场普通遭遇均到首菜单后速胜。对照开门逐帧落点、战斗期间的机关停走和解除战斗后的复动。一次采集的 Game 战斗音乐与菜单次序有差异，保留失败记录，仅重录该端。核对见 `crypt5-compare.json`、`crypt5-controls.log`、`047-video.json`。清 25 件 906,696,313 字节。
- 048 核靠近石棺的 1 步、7 页对白、战斗结算、墓室坍塌及血池落地。对齐换景前后震屏起拍和余拍，核 25 拍震屏、64 帧过场、首亮镜头和全队会合。反控覆盖背景闪回、重复帧、第一帧像素和敌人身上的残字。核对见 `general5-compare.json`、`general5-controls2.log`、`048-video.json`。清 20 件 233,500,746 字节。
- 049 核 491 步、5 块踏板和 8 处桥面。无对白，逐处绑定踏板按下的实际画面。核对见 `bridge3-compare.json`、`049-video.json`。清 10 件 223,612,673 字节。
- 050 核 502 步、3 场普通遭遇和 11,075 文结余。最后在赤鬼王触发区外停下。核对见 `pool2-compare.json`、`050-video.json`。清 10 件 236,837,222 字节。
- 050 支线从同一份 050 终档另开。另踩两块踏板，查七处桥面和骷髅头两次交互。首次得到两个傀儡虫，复问不再发物。两次提示按时自动清页，未用确认键消页。重现明雷重新现身后留在旧接触帧的问题，修复后按脚本恢复驻足和步相。见 `skull6-compare.json`、`050-skull-video.json`。
- 051 核左移一步、赤鬼王现身和战斗、土灵珠提示及战后对白。双端各 17 页，队伍 27 的槽 1，12 次成长随机结果相同。经验加 950，钱加 1,750 至 12,825，灵儿学飞岩术。逐端回算原值和增量。逍遥气血、真气上限差值在 037 入场已经存在，见 `baseline.log`、`king5-inherited-diff.json`，未将两端原值改写成相同。另核 73 个溶解步骤的实际绘制，过长的提示录像单独重录。见 `king5-compare.json` 和 `051-video.json`。
- 052 核三次土灵珠传送和穿过黑水镇的 114 步。目的地依次为 s064、s061、s054、s049。校验每次离场冻结、渐隐渐显、首亮配乐、全队姿势、村人 e813、传送脚本父子调用以及赤鬼王自动动画取消。到 `s049 [69,9]` 朝右还权。另读向右一步，不回写终档。见 `home8-compare.json` 和 `052-video.json`。
- 048 至 052 编辑器复核见 `preview/ready-52.json`。从实跑还原 30 个入口和 25 个状态。切换返回与重开各 30 次，回放 5,178 帧。核过场主角与地面遮挡、所有桥面逐帧起落及复位、预设复用与对话清页，61 个错误样本均被拒绝。仅传送和仅设置配乐的入口继续使用场景默认值。

## 章节复核

- 038 村童和 044 守卫分别从 037、043 的原生终档另开，核初态、朝向、对话、脚本移动和离场。两路在两端各做 11 个错误样本，共 44 个，全部复原。见 `audit/child-final-controls.json` 和 `audit/guards-final-controls.json`。
- 042 补验智泽在末步之后才隐藏。验证与独立录制各自新核 25 页，路僧复问保持智泽隐藏。实录见 `guide/042-video.json`。五个入口重开复验，另三个对照原预览。完整原件、入场脚相与灯火复算见 `audit/autocases/guide`。
- 对 042 起的 18 条主支线归纳 371 个上下文，95 项有预览初态，佩戴者一项留运行时证据。241 项背景行为保留复核中。单纯传送、设置配乐等未另造空预设。原有台账保留，新增 2,076 条记录。未把整章通过扩大为全部后台脚本均已完成专项审查。

- 对[逐步骤台账](../../testing/e2e/cross-stage/script-progress.md)复查受影响的 897 个现场，涉及 1,446 条记录。该轮写回的台账摘要为 `99bebfcc2ce948ef8ffbf5f26aae887e9aa2f8ec65b3b3ef3d97b528a834f0c3`。
- 整章分屏为 `第三章-白河村至赤鬼王战后回村.mp4`，播放倍率为 1。见 `chapter-video.json` 的原片、声道和解码检查，以及 `paired-endpoint.json` 的逐段交接。对照只使用当次原件，预跑与失败片段未拼接。进入本章前已有的体力、真气上限差异及本章成长复核见分片回执。

- [战后回访与接档](../evidence/E2E-CH3-1-revisit-20261227.md)另从村口核守桥壮丁、骆员外、原三处柜台和四位居民。加上 038 的兵器买卖、糯米与村童，040 的药铺，042 的路僧，044 的守卫及 050 的骷髅头，共九条独立路线。阿宝战后退场核至 051、052 的两端原生状态。回访不进入韩家。新增预览及旧步骤复算见回访回执。最终台账 SHA-256 为 `685382d387df392395de7d1b74d978099513e1c86377ec082298057fcff4b162`。
- 下章继续用该回执的 `restores`，Game 取连续执行读回报告 `164076fc7149`，Reforge 因村内行为改变，取复验后重建的 052 报告 `97c66a498444`。两端均从村口起步，勿读回访支线的终档。
- 补查归档 14 组试跑和旧接档链的 65 份过程原件，净减 181 件、1,726,818,891 字节。全章留存清理累计净减 2,104 件、19,472,226,970 字节。各轮按其回执的清单恢复。

## 分片验收后清理

分片按原件逐次执行留存，原 042 的首次清理清单另见连续回执的 `priorRetention`。本次新旧合计清除单端视频和抽帧 190 件，共 4,815,065,094 字节。保留双端对照原件、分屏、交接存档、读回和失败反例。

E2E-Retention: {"fragment":"042","split":"31b67bbd5d441ba3b8e217b1ee8f78ae95fd632a7ef29fd021669484d8dc017b","inputs":"38e91ff22a56fd80e2c30b7e5b747ebd06e94b736428c3902f88db9abd974965","game":"cb76739ea1bbc1d7f30414131f41aa9aead6bb7d1924e48a54fa70ed2581e9a4","reforge":"45291752808eed5efd7dd3f2a5c902e8acb2e642f7245cea924cde7d365c5f5f","removed":10,"bytes":176220868,"held":0,"plan":"5588bcd5262368dde20c4a7776cfd41aebef09f7e305453d6d21f98f45227781","checksum":"fc0edc6e8ebcd5b820d02e1054656c61f1b1b81ffafbf14089c8ee8cec61e500"}

E2E-Retention: {"fragment":"042-monk","split":"829b0295c9e87f04326408cae68325b5a74dc59b0ae7e661463f45f2e78528c7","inputs":"6dd4199c2c0504b4b042c9ebb2f548dde86c224270a190f9f855613c3f79c3ed","game":"7c97d54af8b6bf917ec2999c25602b6d3cb0b6c4a2a4705dd5ffa54ab1e092f7","reforge":"784453df85e8865d321b870c2242765faca0bdd2700740b549f60730bf970529","removed":10,"bytes":52799761,"held":0,"plan":"d3211e9a40890292a3e069acee7af892782408481d09fbad52dd55137bf9e0c1","checksum":"b88264945c1597a5994409f14e24f2843697b47572bf7bdf2af3ae0cbb44bfcf"}

E2E-Retention: {"fragment":"043","split":"c244d26e9b15a48eb189f1ab61025c00954adce96a23564c90c0fd38c320111f","inputs":"0eda3ddafc9edb391594e14f12598ecde9be4c6072d01667f41c0ba10cafa3bc","game":"41346d0708c078f53ee0e330f9a022c4ed6fcea24aaa5ce205eb813332a9fcdd","reforge":"7c6907ecbcf7a317159aebbf898b1124eb6c6dbc405c61d15bc40624ea4f03b5","removed":10,"bytes":394368443,"held":1,"plan":"0b66ac10d55a71fbe0b85f8d0d356064607a1df990e2291d15236eec1259f890","checksum":"444f1c065d43f1c3ad11c6416a61006e028e08b9c07758bca98852c952429c56"}

E2E-Retention: {"fragment":"044","split":"9680c76829daf6a5f28c862f5c41d69b0b24ab65d66d3779d0bb9276f79fd000","inputs":"c06c48438f099068787b162aac32a7dc06aa51d94d14b23f2e2955e1226141c4","game":"a883b28ad7e46a7955f7658a6ef682b8c76ed46cf9bfaaa264554a8e5933afe6","reforge":"36123106b2e303daf664ac8ccc9ed55b19b741d24dcafb0024893efe8c543a48","removed":10,"bytes":394397260,"held":0,"plan":"328a7b9ff06e3dc6547ac59ac32c1dc84fa64ca5ca592add8c911eb4ad0aff8d","checksum":"5ee3a8fb876ad37d3352400b46ff4d4401d2f3692ce063613d72c2d5f99ce685"}

E2E-Retention: {"fragment":"045","split":"58ab20ec4f13aa5b041c29ebd5587dae248ad8eea3cfa0c5549c89acaacf5983","inputs":"93870de0b4e4daa1d1b633faf2eff7a11dee357e4407180f78c5b33312af4b01","game":"e0aa52945ae2afd2b36dbd8f029537f1b650cf64d48e7e57f4a7e3953ceae6f1","reforge":"a7af819c756c5ad890ee8959e301502c4e01daeb02c177524cf23a7ebaaa860c","removed":10,"bytes":201334250,"held":0,"plan":"3307e1a7ccc090af12f39b124f0e6bc6f741a63983a82ff50c0ea80b145663ab","checksum":"9d06ecc0cca58128f1372c6755bb6e0ef306c28f783ea84f608f865c51fc5274"}

E2E-Retention: {"fragment":"046","split":"79b00727592df6db0230250c77c87ef0bef2288e51fe4445f44add6b7591886d","inputs":"8e7bf41529cb01735fee2186d69b40d3c46cba527f208484547d9702a29c2ff9","game":"94d015e3653784b36b77d26f6aa1ef907f4368d5374df0dcfd42bda68c5de894","reforge":"bfc69c8177750ac15c7a215a51f1e7656f04dcf7bfd6a9c5cf796890ceda2a07","removed":30,"bytes":1193857705,"held":3,"plan":"bc42176b927db5204954530d54469189594dff7eb902d1ef1c244a6b25567211","checksum":"c79b45a59d094a311c03aa4df301c28332fbd2530366e672857385cabdd740ae"}

E2E-Retention: {"fragment":"047","split":"90418cf75255cbb8467886f0b3054f749103a87d8c1a06fd5b157e54eb3feda2","inputs":"48e838d6cb52fa33b51b25ee88594b462f82af8029f5cb6bbecef642d0a421b4","game":"2aae25cc668dd984bae4514018b9d3d2d6bcacf9a266e06d607340e80935826f","reforge":"9d065141fcee3e2f41fd1f3af5a065e9839b79c82dabbaf72e6af4e504ecab5e","removed":25,"bytes":906696313,"held":2,"plan":"2feb408908db2e55ffc6467129028f948e22a5d2009dfbe24ed005471720072c","checksum":"387dd327d4cd67a1a42c62cef49d9e2dcf5c3d417d7dd28497296b21fb9ed495"}

E2E-Retention: {"fragment":"048","split":"e29fa7c0a2908a56074b4429bbf3b25b4f1b95edfadc9a1e8e7402db58345151","inputs":"1cf9d17af675b6c8c04459a2c67dcd8047cdc894e13d1d46cf8cbe8624dab1c2","game":"90db9e3f2aeeb383517be0872b8846d4ef69bc81f58b1c4f3643f6ef50f1c03b","reforge":"8ff748557b060462dfeba4c36383d25304f13ccc85399dec3692592b885def38","removed":20,"bytes":233500746,"held":0,"plan":"dd6483f3d24a42318c013c9ec7b8eda40a26de0e41822637dbaa93a142415c56","checksum":"5a808b8bc82fb56747e69279a35dc69f1cb91c4c96f4cbfaba8a925cabb76593"}

E2E-Retention: {"fragment":"049","split":"43af17156e43bb7b1ad6342688decc65714f1ff11bd0d2e378817dcd045165a3","inputs":"4a86376fea5de16892ae99712d05dfd0b42bae83fb07a3c015d9581f5f882479","game":"5b1034ea9fa1f7b22f981ab0037416f6cda8f4d1d5453ef746aef1f2c984a933","reforge":"1b389cdb1a9a7b38c11cc85fcffb943321f84fc54946feaafb383fb281714d3a","removed":10,"bytes":223612673,"held":0,"plan":"5d59ab5e1e2b506be2fdf87fa35d4a8a73b2ae34f0392bf95fcc0c06c831e796","checksum":"3a79ae32df02ffbace7f04d908f6df5a59f8a3c3f04d603281d62f1ed596ce6a"}

E2E-Retention: {"fragment":"050","split":"55dda91fe278b8a7c890d45d1ac7731e1e61978cb4a2d9ff858d1e67252ce5bd","inputs":"0a5975525551853184e06b4c326b43ba3f154aaaadddf3179ae237c47031c071","game":"15f5ed24b204ecab3ebc9cb56478071d15aaaedb016382057b6df8a63ba3fc96","reforge":"944983ea26b1e1c22642c922dc556e271acad38bc1183dd08163f3b5ad21b392","removed":10,"bytes":236837222,"held":0,"plan":"a344d8a75620d8a54ffeb147be1839e0c6f9ed2742a1f346354f5c31c5006295","checksum":"c0e0f9baeca8cd54f0227f6e00ceb9ee9f619105d62851fbf03024b32e3b3efa"}

E2E-Retention: {"fragment":"050-skull","split":"bad53de05d8c17984a311ba4e41e1640a31446cb351af5a640b114db3d8fb732","inputs":"2eee86fa93b61c343cb27052af631e0c30b5514e60a6c1a37318b5d0b0da1ed9","game":"37f093932ded60e0803ef49846d647d574615723752085ab6e38380698e990c7","reforge":"67bf178396ec2653d50f0e0a2da9aaf6e8ea315a937a378954c1596e677d20ba","removed":10,"bytes":185710307,"held":1,"plan":"1e65d8db88163d68b923f335937825673d7427e0a991c7402d8bcda28911de23","checksum":"a4cd9f502b1c68f3c1900f11133bf2456815dda54eb46193cb6a2b08cf0a2edc"}

E2E-Retention: {"fragment":"051","split":"5b4f9e38a0c836e95630d20b8f22225a15764d1ae7e9060ca15c3b49d5639121","inputs":"b19213dace78851c21a4ea063193579c715f596b3d728f5cf3c77c5431b56c67","game":"017af8a4b22a1e00361ff9d3e520d54fbf9f3ef7f0823ad012c3ef2a95843461","reforge":"2974e253fd41a6573425659634ffe46d3c63924c848018648bf5e9796a5fb829","removed":15,"bytes":348253188,"held":0,"plan":"e9d48f63bafdc0a318aeab56427d7f34f1648b9bf9b20f129bf007d13c046751","checksum":"8679af9bf16d2acdc018fe4b6c9429526190f12fc1d3ed4947d64e42673700c8"}

E2E-Retention: {"fragment":"052","split":"3f12fe69edfd8b46b12c91eccf3ab64cf3a6ccdbb0ee5a2e82e3f9dbbe89e4dd","inputs":"f2b9795a43b0ed7576fc8e5c32df7183474a8825c5b9691b3e9d375f95779850","game":"47730089ecb4097615d7399b57e4bce74d288582f47e2b2e87725302b2cf6796","reforge":"aae9969cf9756d0e5e6bbcb785cd3f56c43c70817e28b9cd762c12a023bd9f6f","removed":10,"bytes":89954262,"held":0,"plan":"15b90c00ca64f468183a63cf61c065c87de96eabd7d5fef0d0c1e9fa14d636e0","checksum":"a3db625a78f9d09638a885ad168b1e7c4c564d62f4974fdc54fc261ac29d3ff8"}
