# E2E-CH5-1 — 第五章扬州擒贼与第六章蛤蟆山惊变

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

作者已验收[第四章](../evidence/E2E-CH4-1-guiyin-20261227.md)。按作者最新划分，两章一起收口。第五章「扬州擒贼」从同端 065 主线终档入城，066–081 共 16 段主线和 10 路分支，结案领赏，出北门到 `s105 [74,60]`。第六章「蛤蟆山惊变」从该处接续，082–096 共 15 段主线和 8 路分支，经蛤蟆山和野店至京城外。逍遥、月如停在 s107 通往 s112 的触发区前，能自由行动。戏台、渡船和京城留给下一章。

## 范围

066 从 s083 入城，核巡捕封城和进入客栈的路线。后续按实际交接点分片，查夜宿、城墙追逐、失物、月如被捕、姬三娘、井底迷宫、官府结案与北门放行。查秀才同行、古董商、金蟾鬼母与五毒珠，核野店黑白苗冲突、石长老自爆、剑圣与灵儿、战后还权及赶路。

## 前提与证据

以 b52616fe5fda91753ede1353c35c39848857e47b 为起点。主线读回报告 Game 14c37f8cff58、Reforge 4759b53dd6a4，终档摘要分别为 ea8f562e3ece、5c4ac8879b18。Game 的 (1728,752) 和 Reforge 的 [101,-7] 均在 s083 朝上。未走问路分支。以原盘 L12958、L13230、L15499 核 e1571 入城、e1500 盘查、e1991 出界，按两端实际消费的按键、触发和画面复核。遇到分叉先区分原脚本意图、主线前置、输入、内容、引擎和采集。不能由同名地图或单边到达推定通过。

build allowed。Codex 在原工作树负责集成。白名单限本章脚本与测试基建、实跑涉及的 PAL 内容和引擎、预览、台账与文档。并行只读核查及隔离候选用 build/e2e/fifth-chapter 的各自目录，不直接改入库文件。不改原盘或存档格式。修复须有原件、反例及复验。

## 验收

遵循[双端合同](../../testing/e2e/contract.md)，先核同局面日志、逐步输入、镜头、精灵状态与实绘、对白和退场、动作与特效、音画和控制权。普通战首个菜单速胜，涉及战内演出的保留必要操作。按剧情窗口查支线、商铺、物品、初态和编辑器重开。逐段独立存读与录像，清理后复核。两章分别核对支线、商店、初态和预览。两端各读一次 065，同页贯通 31 段，核对 081 终态与 082 首态，不在章间读档。按章交付原速带声分屏与终档。同步[剧情](../../lore/timeline.md)及[步骤台账](../../testing/e2e/cross-stage/script-progress.md)，检查通过再合并。

## 状态与交接

066–074 主线及四店、封城、客房回访、失物追问和掌柜回访已核对双端原件、读回、解码分屏和清理回执。075–079 主线、回问姬三娘和街坊线索已复核。探监与井底捉贼已复验。入井先按原朝向排队，随后仅月如转身。公堂两轮行杖按起手、交错落杖、声音、停杖和问答五项分别核对，旧实录在末拍多出动作，作为反控。

079 原盘 L14653 在设姿势后移动，首个跌落姿势继承前两步的脚相。验证和复录分别出现 1、2，两次都由前一步反推，接下来三次姿势严格为 1、1、2。077 一次录制在转角多出一拍，保留拒收报告 bf4c8e27a3d5，重新完整录制通过。

修正对白位置、同图切换、跟随碰撞、三人倒地时序、屋顶小动物的两段逃跑与巡逻。录制与回放分别复核动作派发、停步、脚步相位和恢复后的首步。

布包有两个收件人。s097 e1782 接收扬州失物，s137 e2332 留给后续交物。沿用[终档复用](E2E-CHECKPOINT-REUSE-1.md)，只在两个局部入口都有朝向保护且互斥、目标未访问、能还原旧指令与摘要时接续。原 065 双端原件未改，Reforge 核 232 个自动续点。客房回访经过 s097，商人离场修正后另从同端 067 重验。

078 探监从牢门前可见的街角等巡捕走到远端，再进门。080 捉贼独查四场普通遭遇和三人战，井底战斗曲沿用 L13837 的 48，女飞贼战从 L14690 换为 40。原路线在 [96,20] 与 e1707 横坐标相同，Game 的 monsterChasePlayer 随机选边，曾在第 52 步接战，Reforge 在第 51 步。把转角从 96 列移到 97 列，等长路线双端同在 [92,14] 接战。

实录 e5537ebc852b 在战后第七拍被拒。Game 在输入之后才绘制并结束淡入。原生提交 699、700 一张仍在淡入，一张已结束。核第七拍前后连续两次原生绘制跨过 600 毫秒，核无自动批次和下拍立即恢复。将前一帧改到过期后或删去一帧均拒绝。换层时另核火把的实绘帧、资源与同步循环，不能提前显示新地图或回闪旧图。

081 在 L15345 先等待确认，确认后再次派发，余额仅变动一次。实录以两端 080 早期同局面为前驱，改道后另验 081 到同一自由行动终点。082 从此处接续。L42409 关联三图 26 名追兵，三拍追赶、六拍停步。七名原地活动敌人的 L35624 每两拍换帧。按原始资源核内容与活动节拍。

080 验证后 s102 更新。分屏发布因验证与录像的程序摘要 d268f31e 和 a7547985 不同而拒绝。仅重做对应 Reforge 验证，保留同版录像和 Game 验证。复核原始日志与分屏解码通过。080 的 51 页、四次普通战和结案战均有对照。

083 的 L21207 必须在完整问句后默认选否。首轮误等第五次确认，Reforge 29514d9f9ef3 超时。按题文、选项、回答和定金四个时点分开核验。L21218 写入 82，L21263 写入 83，L16502 清除。Game 只画出了碰巧随地图加载的 83，现按全局脚本预加载两项同行精灵。Reforge 原先套用队友站位，与月如同在 (1056,1376)，改从第四个离开点取 (1040,1384) 和朝向，查到读回第一步的交错迈脚。原盘操作数、两路原件和形象资源共同作为依据。

080 结案后分别回访客栈和牢房。原路线在 (93,16) 遭路人推挤，拒收 3cd2575166cb。改走东侧巷口，两路均核至原速分屏。重查 080 客栈右声道，先在原始采样率截取再降采样，相关度从 0.959963 到 0.99868。门槛保持 0.96，错声道与晚 20 毫秒两种反控均未放行。

084 两端在第 28、99 步接触 e1890、e1893。原 Reforge 以 480 毫秒代替十二个世界拍，剑圣落地前已经开口。按 L16392、L16415、L16417、L16419 复核 12、8、2、6 拍和各自首个到期时钟。修正后仍在实绘 1429 抓到上下两栏残字，Game 第 511 帧已清除。补在 L16414 前，保留第 4、5 页的上下同屏。独立存档以取样为界，实测一次 Reforge 取样在序号 29052，归档在 29202，多出一拍需剔除。存档格式不动。

084 从猎人、旅人折返时，L16396 前逍遥的末步为 7，确认第一句后原版回到 6。清屏加可选站定，实绘核主线、先访山民、未接护送三路的落脚、转身、同行和 24、28、16 页。主动交谈与碰触不同，生命周期在输入前已推进。实测三次主动交谈少算三拍，以动作帧结束、交互启动、交权的次序和原生取样边界复算。

战后第七拍横跨 600 毫秒时，在线路线曾漏传钟和相邻绘制，现与离线使用同一证据。084 旧片在 14.48 秒的高频渐变缩图出现亮度混叠。无损重编码仍达 8.40，二倍缩小时积分采样降到 5.32，保留亮度差上限 8。复查整段 80.43 秒的双声道和帧。

085 先观察 e1894 的九拍巡逻和 e1901 的两拍慢行，同时到第 5、0 相位再按上。避免 L42409 在等距轴上随机分向。离线以入口存档、首步和实际巡逻钟反推。146 步的第 43、54、55、70、86、132 步分别接触 e1894、e1895、e1901、e1899、e1900、e1903。战后至下场触发前只能出现独立核过来源的山间环境音。

086 以 L15780–15806 和实绘复验古董商。两行旁白 y=26、44，搜得布包提示自动显示 1400 ms，物品 271 只增一，再查只显示“此人已死”。修复旁白偏下 100 像素、提示等键、胜利观察器误吞后续卷轴和同一对象第二次搜索误留前次文字。分开登记交互调用和同一世界刻的后续渲染，不给提前占用的碰敌帧扣消失计时。

反例 w86 四战对五战，x86 虽然两边都打四场，Game 首键仍晚一拍。把双周期观察移到路线准备后、实际首键前。085 的入口内容未变，s101 进入了它的终档，故修正 s101 后从 084 续出新终档。086 从该档按相位 12 出发，249 步的第 19、22、85、103 步接触 e1849、e1851、e1855、e1857。

086-plank 单独从古董商终档北行。与 e1865 和 e1867 的遭遇分别在第 63、118 步，核过升级提示、L21292–21295 的“前方栈道已塌”和 e1845 从启用转为关闭。保留一次性触发，不把断路当作通行。

087 本段改进。两次离开对白就清页，e1846 关闭后换 e1847。L21314–21317、L21339–21340 中女子独立行走，前景同时转身、追问或继续交谈。保留显式启停的并行动作，不把转向和每次站姿重置拆到不同拍。0x7c 每两拍移动一次，先 12 步再 4 步。按两轴换算核每个位置、姿势、原对象退场及首末步无字。反例 z87 有残页且步速加倍。洞内问路和折返涉及本次到达的 s103 和途经的 s101，故从 084 入口后沿新版本复验 085、086、断桥和 087，均无差异。

088 与复问本段改进。两次按 L21469–21472、L21479–21482 观察退步与清页。旧实录 p88、prepeat 跳过中间一步，e1908 第一次接触没有迎向队伍。显式转向、共拍归零，按世界刷新间隔退两次。两端首问 11 页、复问 1 页，逍遥 (912,904)、月如 (928,912) 后才分别落在 (928,912)、(880,888)。复问不提前打开回访状态。

089 本段改进。首亮沿用 L21399 落点，第一阶段在渐入完成的第一帧执行 L21490。L21492 与 L21493 同拍，月如按前一帧相对队形退至 (896,896)，队长保留脚相。旧 p89 停在 (912,888) 的反例已由独立检查拒绝。四步跨门检查从入门前的交替脚相推导两次退步，不能用前一脚连续迈步。两端初始步相相差两拍，分别延续本机步相。另从 086 接敌记录和实际扫描重算山路 19 个敌人的消失状态。回洞复查站位、朝向和触发入口。

090–091 保留。战前 7 页和 L21538、L21544 两次转向后开战。回场核蛤蟆精姿势 1，搜查后姿势 2。主线从下方离开，另查上方出口与尸体复查，物品 262 只增一。原版恢复入口的朝向核 facing 和 scriptedFrame，不能读不存在的 direction。

092 的首轮按键在两名追兵的不同巡逻拍上，Game 在 (129,32) 先接触 e1953，e1954 把队伍挤到 (129,31)，Reforge 则先遇 e1954。入口只观察 e1929、e1934 九拍和两拍周期共同复位，再按左。独立核两端各 583 步，接战在第 74、82、102、142、249、288、291、357、407、471、522 步，场场战斗曲 37。e1954 在 (130,32)，随后 e1953 在 (130,29)。093 另走 80 步至 s106 (94,39)，朝左。

未接战的 e1931 在第 82 步有一拍分路，下一拍回合。Game 的 monsterChasePlayer 在轴差为零时随机取正负，Reforge 方向确定。e1930 在第 83 步，Game 从 (328,1592) 探整格遇阻回到 (336,1592)，Reforge 用 motionTerrainSweepBlocked 只探本步，抵达 (324,1590)。两端均依各自地形、敌人占位与步幅复核可见姿态。这两处不改变队伍输入、接战和终点。089、092 在高负载下转弯多耗拍，091 在 (84,29) 松键晚于下一拍多走一步。原件留作反例，保留已过的另一端，仅重录受影响端。

094 野店。首轮 Reforge 读回后卡在 [67,16]。主角初始脚点已在阻挡格内，扫掠还没离开旧格就被该格拒绝。仅允许队首穿过原格内的中间采样，目标、越界、邻格和 NPC 占位照常拦截。原始反控先失败，修改后碰撞与运动套件 54 项通过。野店入场统一接待脚本。第十五步与引座人在遮黑下就位，揭幕后第十六步，宾客在淡出后退场。只改未访问房间的共享脚本须同时核对新旧调用点、跨图目标、物品和存档依赖。s106 已关联 s110 的 e2055，旧 092、093 拒读，从 q91 接续重建 Reforge，核同 11 次接触及 093 终点。065 与 q91 均可读，未改存档。

094 复验。u94 的店外切场同毫秒请求 12 和 26，原版只请求 26。显式入场准备首令直接接管配乐，延后指令不前移。v94 的 60 个黑底对白提交均对应 L16980–16984。仅两页画外音允许占位 232 在 (0,0)，必须纯黑、居中、人物与逐字前缀正确。L16986 还原客房，另三页不得沿用。原静态身法、体力与真气差从 065 继承，分别核绝对值、四次升级增量与恢复满值。w94 正式比较零差异，石长老自动战核至单次赤血毒、声效、倒下与切场。两次入场在遮黑下的引擎起点各自记录，按 L16630、L16976 验 (87,29) 与 (0,0)。编辑器若用默认起点 (164,55) 或 (95,38)，重置会落在空区。改取可见的店外 (87,29) 和客房 (67,15)，不回写游戏出生点。

094 影片与编辑器复核。两句画外音在按键后清字，过去的分屏检查取按键后的有景窗口，既误判正常黑底，又看不出黑底缺字。现在两端原片及分屏都验按键前 280 毫秒的完整两行与单行、黑底和字幕边界，漏字、空黑、残留或场景闪现均有反控。原速 216.368 秒通过。预览 `runEntityTrigger` 进入 e2056 的换装没有预载，第二至二十四页少 288 次占位绘制。可见造型反例先失败，修复同场交互页依赖后预览与姿势测试 6 项、编辑器类型检查通过，待复核画布。

095 与 096 双端验证。野店外先查倒地苗人的独立分支，主线救醒盖罗娇至月如领队。L17102 在原地转向后交换队员，Game 跟随者仍在 (896,1136) 朝下，旧 Reforge 重铺到 (864,1152) 朝上，读回第一步重叠。只在成员集合不变时保留队形，新增、离队和指定归队不变。红例已复现，队形、落点、脚本作用等 37 项通过。

京城外 L36421、L36433 五次位移都等一拍，原实测前后位移相隔 Game 397 毫秒、Reforge 165 毫秒。校正上下行至每步 100 毫秒，按原始指令、循环本身与展开次数、五个实绘坐标和节拍复验。旧 092 起已持有对 s107 的远程选择，保留既有 Game，Reforge 从最后可恢复的 091 重接，通过 11 次相遇和三段路口复核。096 主线终点至进城阈值外尚有一步，另验牛叫音效 177 及往返台阶。

095 录制。三次 Reforge 失败原件保留。野店开场静音，离店时才开始配乐，Chrome 等首个音频包时截掉了开头。独立 Chrome 反控在 2.3 秒接通应用音频，原先录 3.95 秒只留 2.27 秒，首帧已是第二个画面。录制端只在没有音源时给混音轨提供零值采样，不计入游戏音源，不改输出、时长阈值或非静音要求。复验末包在 3.935 秒，保留首帧。21 项录制测试通过。095 双端重取，Game 57.311 秒对 57.331 秒，Reforge 53.015 秒对 53.019 秒。066–094 已验收的 90 条单端录制，媒体时长与同次录制时钟最大差 52 毫秒。

编辑器复验。野店对白的 288 次漏绘已补齐。首轮浏览器关闭超时未采信，重跑末批 10 处成功。两章共 825 个入口，144 处实播，52 处纯传送、15 处仅配乐。三种山路脚本各验循环上限、暂停和重置；两处再次入井及三处扣款的预览缺少剧情进度或现金，后半只采实际双端依据。

## 复验结论

- 31 段主线及 18 路分支均通过独立验证、复录、解码与读回。四店交易和三处剧情拾取有实测，通用物品按静态条件登记。见[两章回执](../evidence/E2E-CH5-1-yangzhou-20261227.md)。
- [编辑器与步骤](../../testing/e2e/cross-stage/script-progress.md)核 825 个现场、144 次预览。新旧加载器逐项复算差异，换装变化限 094 接待，已取新版证据。旧版山间环境声不复作当前循环证明，082、083 和议价分支用更正后的双端入口取样。
- 第一次联跑预检发现队伍走位测试仍指向旧函数，在浏览器启动前中止。改用实际的 partyWalkTick，原断言与反控通过。第二次预检发现单章时长校验拒绝双章合计的 31 段。改为分别校验两章，保留每章 24 段上限及单次复核期限。两次均未进入主线。
- 第一次进入主线后，071 发现同页任务跨段发声的证据断点。旧比较器只在本段定位启动指令。现在保留未结束任务的身份，绑定场景实例、角色和运行记录。录制端已拆出离线比较器。丢弃未完成的联跑资格，保留拒收证据，原件复算后再联跑。第二次在 078 核出井底循环动画起点差异，以原事件表和原始游戏存档交叉复核井底与牢房。修正后复录 6 段，重新核对预览、两次探监与交接。另在 096 收紧末帧静止条件。仅从变更后的井底下游更新续测存档。
- 最终在 090 和 092 暂停处理松键后的空闲拍和战败后的隐藏。用原件复算并核前序裁定不变，从两端各自的 065 同页贯通，核出城交界、京城前还权和新页面试走。两部原速分屏按出城时间切分，保留双端声音。

## 分片清理

E2E-Retention: {"fragment":"066","split":"6fa3dec3b43e0d9ecaf2ec6b1459e38c6d3ea478fc762c003aa4aec15bac606f","inputs":"9e32d48561511bc861f02355761df1f34268124b5def9b174263f9485f631ef8","game":"22ad38d60c02f3c76bfd3592d9f7dc6d262b352c8b6fc2e4f6bfbf8018689332","reforge":"e88a26a44e4adad8729aee64141b5efd06cdfe8004f184e12bff4795fbaa62cf","removed":20,"bytes":134049208,"held":0,"plan":"12870c6d5316cae9653194b5d7f13df2b7dd451e740766df9e93555e5a67fa1c","checksum":"e5f315ac23b6460272bbf01c3cd10d1784a227c5b4c08863e026b4a7741fdaf4"}

E2E-Retention: {"fragment":"067","split":"79d9e4287144c6eb51b659879b952ef27bf022b8a1f915b4324f882ddf9c55e9","inputs":"1a63dcc1a2d0d0186453f3384a2a2ce429f9f06cf018c6a653b4c626d355460a","game":"9d1586e49f2378a20b2edf179a836a09bb3609fc6f959d5f9ab0b2a6549bb80a","reforge":"a7c310956bcec0074eec696cd5786d0e3b17f87208ed394fbbfbaefd5154c963","removed":10,"bytes":64902962,"held":0,"plan":"7ce1e22b7c4d457ffbb7fe021b7019f4d90cf27ac7bc6d4beebb25d2ba24fc3e","checksum":"f1330d877feac069645a0a24374b2496042af95a74877b979ef8008c751c4585"}

E2E-Retention: {"fragment":"066-shops","split":"4072e9f3fb820c33d20585966c7cfc6a567efa28f5a4d499a2d1b4d47de5cff7","inputs":"d181351c33e17c053dfc5eec351dbc840b95772c5bfc3d0b5e30a6b45b03165a","game":"99c067171e4fcd3305af0f07a356a30d7e89a37700265160db781ae30435e96b","reforge":"d041f97a0e22d0dc01874966a638c79d3562660e15d485f5bc6b39d611150dfa","removed":10,"bytes":89303359,"held":0,"plan":"ee4f84afe5dcca2ff416703bc0333a686b859ebb3dab314e17b4298a85b1ea3b","checksum":"28b8935835f58f30c4007c0941bb4107ee99dd7b555e02fba86bc415595116d9"}

E2E-Retention: {"fragment":"067-guests","split":"464a811d08edaa9e52546819e91e3dd7cb23df0174f3065daf56d22b52e47203","inputs":"f96f2ee667c8df1bc6d45bd81fbd63fd3c323e3325ee1e834136bb50e7d0c93b","game":"5e1ff0c3b45a33f20ff92d7d757701526b9fe2fc7e785feb4eb702150d21ced1","reforge":"9ce3f5cbf3375323f0ca13b3f60f0db446a31b0793e1ebec847045c12c4bdc09","removed":10,"bytes":44795249,"held":0,"plan":"be03c0775f9fedfe0952aae385fe6695ab9cc651517f6cd79891ed9509db98db","checksum":"ea92aa0775368c4b0281fcb231b79aef9d3254d4d265d89eb74192d3ed7b5384"}

E2E-Retention: {"fragment":"068","split":"25cca4eb3625f765689180954181f2ffa8b71e94568f07c6191929f41d6c6e18","inputs":"6cace0ab1fae660274019c9f309c9a407f914c0d8bb245eeb649d4213f898776","game":"814e1b0a17dfd066bc374da21eb579af68f1732847c979f7627b7149a5cba54e","reforge":"80ac92a0b9a68cfe60eaae73b62a73e99306ab5adf5d6abb89b8796789713077","removed":10,"bytes":64369098,"held":0,"plan":"1c573736af769b81f2dde2b2f7e9adf235fd3ee92aa80c0989574363095ad337","checksum":"664f965fb5dd21a01a59c0b9cb3608eb0b93504a041bbc53d75bce5523cc0b76"}

E2E-Retention: {"fragment":"069","split":"a1a9a2805beb09a165524c974bc9096aaf46b4b7f2b561ccd8c2cc398bc92351","inputs":"8c00deadc3078d0a3134310ac23f41a9adc50e4b7f847b711c20d0b8e9a93b6b","game":"ef1d8b743cafa30fd096eb15cb63e13d73a43083e0f1099b3b99e4a0ca649e84","reforge":"21da388a28081c3946d7ae4a99e4ce18add93c8e668a4d05ab31d55e5b2e17e0","removed":10,"bytes":40429955,"held":0,"plan":"0d418f26d8ecb13efba54094b9a48c7d811dcf46437c2d75ccf88db8c9f1ef97","checksum":"7c9cf2b981becf08ee1a32a10eef3c8075fa41c2dacb8c8e4923ddc3c7b25257"}

E2E-Retention: {"fragment":"070","split":"fccb046b8dedb5c0eec695392c500a5f0fb37b5823b6fb7a52578b2491b210da","inputs":"38120ce62ff1e84201fb926e5ff42b131d7c258b5df2baa4ab5b6553dbd39f25","game":"9c5d22c3979ae9e98af465c92d8d97eae3403e484faf0074424b18f3336da0e1","reforge":"23598b706b3430c32ae4bab8a3630ae99e07ab9a684cad222e4f191201be98ea","removed":10,"bytes":42655108,"held":0,"plan":"895f982176fea4238fd27f4a716c8c695aa9a666b841e3cbeaa9f52e49c1cbbb","checksum":"da23b298811f3bc12b84139d6350dc30e1e6ec2c5a3ea6634a2943a31d6f8ae4"}

E2E-Retention: {"fragment":"071","split":"162a33d5b91ba6cfbab70382662e1eedbf6a22c434772a45cbfac385898ecd0f","inputs":"471e3ca4c8eefd0ed7ad5352647c7e71136b698e44f2786ea53b79a93282b495","game":"48fea1a96bf45de9ce44d3417c698f9dde0f98cf76fddb106f33276ff215080b","reforge":"f7a2df853b5a33b326a9c1dd3cd56106dcf1cfc7f92ffc9914430e19c195de06","removed":10,"bytes":187288032,"held":0,"plan":"2e41348b76d6c049880c1d078e5ddcc68144192c0e09e2a4354179f7dbab790f","checksum":"0c9ac4176fdfab7436e0fc352ea94c944b68c10ab943b60cf1dfe0efc74d684d"}

E2E-Retention: {"fragment":"066-gates","split":"91c8e6fb97f59ccaebf3ff99aeaf753df2219ce019ae8a1d2f53e6a560f33ae5","inputs":"e3b0ea960de884d75dcaf25485ebdfe6fc6b4a5cd63517b7b2aaa83e04c7433c","game":"d2c499eb34606fe31f0f0e218a99e028a5951bbfc46b36714db43db2538d83fd","reforge":"be3661fcbb38aabcc2473a8d356a389506a9994e8c80c1919b345abae9e19c9d","removed":20,"bytes":298381709,"held":0,"plan":"a563d3563a80af923da2976e65228a6a04e3cf8df32ee159a58603869037b2a1","checksum":"e67d11762fe0cf299b720650e63164b93344a8bf7c90eea8a970c515d9bd22b8"}

E2E-Retention: {"fragment":"072","split":"3044243e9916dc4458d7178e211e0352c3baa49dcea1a7bd1fd0d9af46c8ab09","inputs":"2f40cb5a2fc0a2a6518f5b1dc8a448a4c9aedf3a76013ae712d23e7bb20a7db0","game":"e05ed99dd94c290bd9c2f5f1f3691b550c4233f8b85c7e71f22ad04deda152b6","reforge":"af6d71e3310be327180af51dd3ab2f6c10455aa2130bfe2fa21abd397004c8ef","removed":15,"bytes":142685451,"held":0,"plan":"85cd49f6b26935af3c05126744791fa2cf9fb87695d69a5a4ee180eafbe20a84","checksum":"637968141b1319f6f23416704e722912e9a4cb020644eefa6847b0c385606002"}

E2E-Retention: {"fragment":"073","split":"2d88d7be51e660b3f1d6bf4d12a7b713ec539181a254366b5a8b8fac0125b8c6","inputs":"583d9edf17eab2b68d307c3f983dd008d33c5e88690dc410c6992ec0b16c5dca","game":"d2d576f581fe2d5f9616a6a43ac592c3347a1ea021cd52f1bafd8b613edee83f","reforge":"8157cc618069e9c0929f66cb66241e0d01b83647a5132d851b5f0390541417e8","removed":10,"bytes":105965517,"held":0,"plan":"1b25849a4a78c1332d3fe9b80c748e1320b1b4e5411874c2f516ba01e98df199","checksum":"e414b4c27a3f9d319fe9f1b91b05c1aec93b070f37edbe563be60ad729787eae"}

E2E-Retention: {"fragment":"073-laments","split":"d8a202d82f9205a1b09727c2c6a6312afa955b10f87cb9582279e2edecaec13f","inputs":"cf2dc61fb74fe4981b916f1ce33ceb2ae75a175add8b902c38d897dc2876390a","game":"2d2bda8cbf3aa12c7d09ae27a76731b8b2d50a5c29a8fdcdc724808cfa96ebb7","reforge":"75a6d85b0b3a9c2a213916cd4187aa7b1b8d913ac2427ec9f2804bb2faedcb69","removed":10,"bytes":47345579,"held":0,"plan":"162a43ab1145b4d07251075ec0b6d5d4fcbae5346c253524f38ea7879e3f51b3","checksum":"058d2601cf319be4385ebb420410a08d70b6fbfd8c2eaba1a33ef34757a20ea2"}

E2E-Retention: {"fragment":"073-keeper","split":"71db29f5dc0c2ecef8f209d933aeea76faa21530fc5c65605563173e73ede9da","inputs":"830156991a85ee93270ee153fe820058dceb7a827dc7ec0ce40e238798e375db","game":"f2192d495206c5a384cf7a3bfe1c5a8d4e95487e57abf90deac1c02f6c4770b5","reforge":"7e5704b2f43a26719ab1b9aaa5e1584f5db486cccaec9ef9466c54cbd3689e2f","removed":10,"bytes":10375911,"held":0,"plan":"9a9ee07a9289da8752dfd21bffdd67b97d4fd0ed373f5d6e4cdaf59c515bc144","checksum":"a064a11a1db08a12748a68c02f26ddf7bce4929825a36862c0e02d62b4507c7f"}

E2E-Retention: {"fragment":"074","split":"6a7312edaeca0744037526840bdfe0c638908a74426de379b1663622ac571f57","inputs":"1559f00e5004871c0658ed5fb4040e513923f132c917eebb2de308240d991914","game":"9926a5398beca10349184582eef8eec8f6e36ceeff91cabe911dc2614ec1a55d","reforge":"b820d7173b30ef51d6154f0b14bba688b38ed35505ee8ccb888a92ea89592398","removed":10,"bytes":85943062,"held":0,"plan":"66422e9f216dbc3e547aa623687ff0f2cd893228cd095ab74084e1f817a4a410","checksum":"afa8199e806e240e9d41bce80b483323cb901c358a8fd0e25eb1bce7780397d8"}

E2E-Retention: {"fragment":"075","split":"715f12bdc3e06d479d156de58a2bb6bc8e69379d60b17d7d91b40d33220f7bb3","inputs":"3c1214b5031ab99cd0bd22348646c1c1368c8dc57e3ef774e989958b87482bad","game":"033874a2efc78542b1d71ba76d81cb383f8dcf72d80e1d74ff2d07c61d3346da","reforge":"8a2806db5e1cafaf2f1f4e90553bab70dc928e315ffcbd86a43c59ddb388ac5b","removed":10,"bytes":176213350,"held":0,"plan":"e25d156578afbcb3da1bb730ef48baba5607d11df351d87643e72c9416593fdb","checksum":"d623bfa0e0c9ee4b41de3333369e7fd608ea2cbe24b2e472204e38c13829e2bc"}

E2E-Retention: {"fragment":"075-ji","split":"3abd54747380f3f977a6d0151d9215d5c8b9d47588b694a58b627c65410a81a2","inputs":"759eb1007916e3f99eb60444f5af37fa9f92e27983f0e39bf82f61358b95ef83","game":"154095eb463169d03dc39b2ed7334299bac551c202a69bc1e4fa34aea87bad98","reforge":"13fd7f9da3310517e6292e2148ad3e180302f5139f9c24ef824fbfad41ef4657","removed":10,"bytes":9662823,"held":0,"plan":"dd5ee20a7bcb547347cdbde3f70c99791e6d5c5ffc3249bf7e08da8762aa938e","checksum":"195581959fbc680f1020257b31ce3173f2cb590f94e281b5cf8d5dd41fda6f95"}

E2E-Retention: {"fragment":"076","split":"9f34364ab2ef84e40d28bc16a26218e542a7da17005cedf083507ef6fa12c55e","inputs":"99c21f43b481bd782a3dd7f48711a603687f9351125b23c2e8317d753bc3214e","game":"7d8b56c4e2858de0ce6689cea4ce93e988c534f523ffb2e654dd4bb5c8ca049d","reforge":"8c87a1419482ad4da7d195a121517906b8158845b7ed96d26cbd5f8661c18f32","removed":10,"bytes":148853880,"held":0,"plan":"0d4ce8bf19ef4e35a636a99ba92bcdd200247c4b7f8a872f46cdc6edc4d73898","checksum":"d64ba93272d66659a7eb8fa74703a7dcc04ea915918d86832e5e95962277ac92"}

E2E-Retention: {"fragment":"077","split":"a5ff9b52f8e7e5b908f2a1cb7da0d0cca33b6e10d55fbaf7daa3d3f437000369","inputs":"534be8a003648cae2c0fc551ec3a24f1e41e174e9c19de113bbf046b027bcc40","game":"7905b9c6ec45224bd4b32ac0f6cdc49fcbf8453cf85ab8d3073fda8d63fd73f6","reforge":"e1c1478a4d8eda091f87e1dc7e24fe27d7304784df14bfb5d49619fbe6e043de","removed":10,"bytes":161415076,"held":1,"plan":"718e0a2f4d9440b4543b5441b749013dfced3cd2e82887703ddbc624a45856b0","checksum":"c5f6f06a9119211fa6504b59ab06bbefbd9ec75be79dbc376b9911027720d11a"}

E2E-Retention: {"fragment":"078","split":"785a1b6727d85050a860a331e47aa05020b6e7d754a40a6b4233ace4133316e6","inputs":"395a44b340e15a51c8bff8133f4f2838e20358eafb1c5978bf0a769b2c895934","game":"5aa4d2cdd988cd29b060ab6b906ef681205a172d4c7d68934bdd438471c74c6b","reforge":"d93be50bf7b5b35301d5f122f3b00a54d32881c479d1b7c624e2178530c9089d","removed":10,"bytes":125078380,"held":0,"plan":"50df4dc135a55c3783985f76815ea5916377c30ae1b93e1317e61a476eeaec23","checksum":"357b7b46d7651234043b2c9ff9f5053d4b0a20cbed9d7fff3a3ae81aef1c657f"}

E2E-Retention: {"fragment":"079","split":"52df5e5dea8d3c2116bd56368f0e2b6440efcec85b1c730428a20c9d891d435f","inputs":"8d9dd7fe967cf018906c15abacaaa498caa09554c6c2d87cd4c3ecdcb0d403fa","game":"58041d84fa9fb0384fe68ef8f160ba85eb96a12de6259285544944a0120ea959","reforge":"2ff868d6afda8758644524b0256625bb24ce9eb23fb09545e02c7fd0304e03a3","removed":10,"bytes":66816150,"held":1,"plan":"2b8641e49fa37aa51bde2bb51fe9ac75821e7bd6fe0b8dde3b3e816ae6630ebc","checksum":"04672e7ad477164ee85cf4f8f47884259d916570613a8f32b20a93cbf42aa098"}

E2E-Retention: {"fragment":"078-clues","split":"ba76d1f82ff9dd7214640732add7ae2f5971a42cfcc361948fea4976c8dd0b19","inputs":"1f96ea5e1fbf309c1f91c9788512a16db50d8846044a70dac0adf96c10422089","game":"31b32b0fd2247ff9f0a603449cab7ca6171e143e895b94f413da76f3e7405375","reforge":"d8d96d2291189ec28bae135c29e876397291f9fa49fcd1a556483018bbc7277e","removed":10,"bytes":92466841,"held":0,"plan":"1948882149e35fdcaf363b5ac7b0576ebfc6922ccd3749cebd71e5a26f947485","checksum":"90087b704ed1b9e3598dc52108f488d30a28dcc5d7c0f0744720250a1592bdd3"}

E2E-Retention: {"fragment":"078-yueru","split":"23f9df786d54e3ceca8559bf54ad7f5289b2b4bb36af4ad42a4f718a425cd768","inputs":"c9cfab2760d410ded8c1914283f2d5638c108abb4861c612577d79e07a7e626f","game":"2f63818471ce171c3288ad0d2572711aeec1b296e344a0dd150f1f64cc898cf1","reforge":"ff0552c8cc20e8c15995eae44dcca5914364312c28c3e090eb9312a5fcb04c75","removed":10,"bytes":134411913,"held":3,"plan":"d840e1877d8dd8df67c6d1be71c27616b4f235df15604ad302565190882de662","checksum":"6422e6844d67c93ca906ab399fe2488f5845a4718bd3e6551ca830bf96288982"}

E2E-Retention: {"fragment":"081","split":"82b8227987f440f8451eb7044bfda5ea729a0fd082b4b61f399ee14068dcf58f","inputs":"c350e1832454e344be0a2b0dff05f69e7a67051dc5133936a41c7f8553075729","game":"e5dfee550dcc09961ac8400ab3f4e6b1bb9d736036b691d65282a7a60b08348f","reforge":"2d4159be611243fcb2832eff8b55784d098089a7de40e08425c8d2ea75fa4fa7","removed":10,"bytes":115150713,"held":0,"plan":"85c2be62a8e57b815d5b945e0d8f84a8002209a82058a01f03f247ad0066036a","checksum":"1ada688411232f8430f8f3914ea978c56e5d28f57d81076786f579b1c1109d75"}

E2E-Retention: {"fragment":"080","split":"4408417cb8496f27fcf0745048c62f9d129519a8921ef71e384438556589e592","inputs":"537be70c4edcd48517f691ea8ec1795c7395f9165e55587a9883d8cedef0c1fa","game":"19287164957fda2f4f9e7e836f4e740cc6dcf68a32b9dcaa9d16391e7877cb56","reforge":"fdd1e6a8cf2033bdb4622ecb21e57653e510852aff833a169d22d82b099874fe","removed":10,"bytes":228489979,"held":1,"plan":"e3f1e4b9a7ae2c0e1eb7ff18ca993ec859aab1a80bf086e2822fad95fcb3a3a2","checksum":"601d66c7033f420485302820cf925faf45a682fd1ca4e6fe436b6ac357c4079f"}

E2E-Retention: {"fragment":"080-friends","split":"30017d66d8e3d9c21baf5d307c74062304eb11c346529b112a61499c27e23dac","inputs":"fc57e1f80cac5d6c94e6d0f4f8f1d28190911a4d280d9445c56fba58d1b0c853","game":"11229eb804213921e1ebba533ea1fb27d14d4f809804866f335a4ccc3e5e7efb","reforge":"fa736083d3a46432847e3005cfdd944b5a0aeece62f8d16ea0895d5eed49897b","removed":10,"bytes":13120249,"held":0,"plan":"3c34ae46a5f86d4110e18cbdc291cce270597f05ebb464763298ad5aa7f271f0","checksum":"f4750e64b0403f024264d1fcc5b715eb5e9d8106293d8f41c23575336da2480e"}

E2E-Retention: {"fragment":"083","split":"e91112f0244f8ed1a7945b01150fe036f7131ae5bc396af85873e04df749192d","inputs":"d9b4102512a4cf69181578298abdd8cdf161209ebd731fa328e3d72ef39e3817","game":"71252b88b054875b48e9ff2aea345ef907b8d2b06f8ea4784630740ed3de9a7a","reforge":"c8b3ac5ab44784620aa4cb736fcdf26a9a3121ed5c9b420067cc00ed3a286a2c","removed":10,"bytes":48918784,"held":0,"plan":"d88c4ce031254c328bcf0f39077e89a61af61f676f949b481c5aa9093170e7e2","checksum":"0411f162cfa84b7756b24ed87c262c8cfc8db6657fcfb4201797d42fb514374d"}

E2E-Retention: {"fragment":"083-bargain","split":"cbfe806c41c6e4de6ebbf843616b0cdcdaf9bdb25f5018b0f3edea9763d6474f","inputs":"f785c495ad5d84be4b255f37d2772140162871b9c7cfcd8a6a08b9a24e2c3275","game":"b99377cd31d62d38352cdf77f00c91af16ab48555ffcb463d55db6298bd6d828","reforge":"3b08d0c69973f4a696ad8e3359290a1f610ff72ea6086fcff58403df0014c7ef","removed":10,"bytes":70468760,"held":0,"plan":"46d1f6488480521e81963cf76af78a1cb028c00bd630a9364e43db08ca3fa1c3","checksum":"45cdba816c3c3140a9bc57338f461d4e6f566c9cfcdd4f6d047b2326ec0bb854"}

E2E-Retention: {"fragment":"082","split":"bf3ea3906ad0c5909ad3f046f4042e9f3ef6f1b54a80b9cbd0624ff1df3defc3","inputs":"9df2aa569181b5c496c38a7809c7a0a2db871b3dc96b1cf95f681f87ddc4e625","game":"40845ea0208cb7812839c0f2d7a63667b5df1e16d2f9142c249177f32e0935f7","reforge":"47407edf5075b9d227d2ff4086364c1eb5fbe3edf428ca522b84d9895485649e","removed":10,"bytes":68805303,"held":0,"plan":"7f13b147bff84faad953fe8587d6ae4a724dd791ff7638299228d746f475e96f","checksum":"5b265217368a88a6cda801819e02379b24f4534f05baade51bdce5e06acc275e"}

E2E-Retention: {"fragment":"080-thief","split":"153c41319240a07c4fd9e802af6af22d8ebed07dcc126a401ca21dc8cfa36261","inputs":"4008b7c566bc856a350b22c12391cb085f123b1e4b06aaa0d00bd4f4c92be3c4","game":"e8c2b77aa91b34ede13bf3fd55220739673507f069f614bfcf7d6cef8beeb018","reforge":"2b865b81815ad634c5e42ee84c2cf46ef54574a1354b3dbf9d0be1cb887e9379","removed":10,"bytes":175880327,"held":1,"plan":"d698fb302e21d0f67bc83a36ea8a8d210dce74aed966f4549a672396b0b19482","checksum":"3333eb70f8025c304912a265edf91f5ee8f9e8eac81ffdab0125d2b4379a2566"}

E2E-Retention: {"fragment":"084","split":"143eb3d10cde08951e57aa74b4aa7b5f789763e999f6ebfca7384398899e9878","inputs":"b9a4007bec9f199ddfd037c7232f80c93493d5a6463594e0db44ae26e58df2a1","game":"f38282f3feb99d0514638ae903910585b3cc0658eb1adb642af79d163ab3c403","reforge":"67315925b7987f04887ee73ea44ce2ed219d390c2b0b561613c39d6086860688","removed":20,"bytes":279076418,"held":1,"plan":"acfb92c0772096ac89bb57d48586def301a9bdee6aa003c9e30a6d0ae964a192","checksum":"e144bc925d3db549a83f5e4461b4ec0178f0ee2cc9b0c7248bede12ec1f0d8c0"}

E2E-Retention: {"fragment":"084-scouts","split":"7b3050edec3b79946c7a320390777e91c522189e5e52e47c483753a35197d29f","inputs":"dd64adb01a92da1f107e22ac4c96ad986ea1c032cb3afbd6892afdb01526d975","game":"6b2a49251ec61381015fd84d3b24ebc3df1e865b32fac57a2c06040628186f29","reforge":"4246725d4836f269f6fddfe2f43c14b5e6c72c07b281c43968ab9e0235982343","removed":10,"bytes":185184302,"held":0,"plan":"b37cf4f54c5ce25d3bf57b603846e1bbd04f60e6f9f6406cd6ede0353194b145","checksum":"0103f5a2d5bdfb99fdaab5b2308c67d38b9717384ac78d6a86e5ff72da078591"}

E2E-Retention: {"fragment":"084-alone","split":"22cf44bfa0f88003f079788f911024dfa847600fb4a673d621737059aa7b1acf","inputs":"bf2dd47447cf2904d984da8aa707f4d6e9ae71c9eb9476aff0dfd770fe90ec7e","game":"54d9022441c002c8a30cea43dde49b40a251c34e3ba3e65c189781cf371607dc","reforge":"647db4b9c55e906f984f8f8f39e420940d66818804e40b95d335aea59fbedbb6","removed":10,"bytes":131512734,"held":0,"plan":"09baffecb93b09d44356e1aa4f9afb4960e8657f13dc4311ae5a91ee740c852f","checksum":"6d8b4ff813308e55e95d3039f51cece4cae6045e1110ecdb7c59e9ba55c970d5"}

E2E-Retention: {"fragment":"085","split":"a98a80ebc42bbab77dfa0d3029e5fbe800fbc84c177f2c8eba946b689b8eb797","inputs":"26f882b354becbe757567967470298d8424bc80888ea13c4222fce5a04d22843","game":"cf6108a83f566bc03a80b7b4135b67dbff5d9165c2fc98d56b411fe7a4406ca5","reforge":"00ddfbc03e1b43dbb9aaa4bf42881c055f5cd87c20b4df092e72b771ffd11e27","removed":10,"bytes":135616164,"held":0,"plan":"e112c0190af14d8d8b33c893171c8feb3a7dd923097300ccb1442285e9086b4f","checksum":"6ee9bedea1d6cfc08bd13b05c93171372b6a8c1d215513119099964f261c96c1"}

E2E-Retention: {"fragment":"086","split":"93c2896c0b8547e4f50df39a82a4adf20aed25672fd331099eaf16bf8902f541","inputs":"6b4ed45a2b59aa858fe1edb6457c649faa41c81b02441e8504df6bd87c210433","game":"68d9691a9002a7caebca986a3e5527c985b92c40f598887d4afa48105b7aa13f","reforge":"d20b969220e06dca9522ecf5946f4aa2ae496894741c6e3730cb37cd21cec184","removed":10,"bytes":158697105,"held":0,"plan":"cc7ea2f9f30de8aa942e456384bcb74a4ded2cbb8f3cf79b2aa536fc2d1d9cbc","checksum":"3528686b74af3ae733f2f4e9569f5cca9dc9b5135b8f207c3909a17ed6a2af36"}

E2E-Retention: {"fragment":"086-plank","split":"f044e1edfbe1482bdf3fc82f1005572174fbe060593879a37ab5665478e15d6a","inputs":"dac594ca88aa3b077b6e9cbbd534a5d99ed03cfd2b2da685586f9a3e7f998b16","game":"6340582c506ffe19950d12e592b5fad1ee7ac1c06e3a19a48d952f0b158fc0a4","reforge":"41e9ed710fa81a0f00e847f62b55387d45e0ce4f9e356cecf3c5b65b41b25ea5","removed":10,"bytes":99814580,"held":0,"plan":"0c84dd519ee31839b639bb197ffb6167af45dd1c76bdf1b5f1ba3f1b9c73c61d","checksum":"c9be299505c740aac529e8e68e60d5e614b6b621953097c32ea4db5f14a29764"}

E2E-Retention: {"fragment":"087","split":"847740cdf75da083a3631593cb51cfdf41870d7cd61ed693baf5a0267968c2b6","inputs":"9de994a30a1ecca0a67d9a0036690289bf7512a78f07a05d5d7746c7201aa021","game":"241990b660bf2a4d3bbe61d7682309ea7bfa8d917f9b58b0a37c212bf9ff4367","reforge":"d2fa1520fbd6c7852d6f68dced27ea1ee3316792dc208b6e7076db7e617d5821","removed":10,"bytes":89952603,"held":0,"plan":"cd603dd85aa0d98246163f8631ef256ca8be068e8ebc38aeae609ceda00f343c","checksum":"867db5670bad7699d9efd6d42726206784d4c25451678767252dcde023d35ed0"}

E2E-Retention: {"fragment":"088","split":"07b3706f938679ce12b54d92742b186304009071daeb8d0be824fcd5cae809dc","inputs":"943130464ba9799578bad57f47d08cd43a7a46d1e00b5ba49f0cfc5b894831e3","game":"1e51af462e4824ae242e651fa15e3085322441010ba107983a4c9b90b5efb6e9","reforge":"2ee1fe373081dab8af098817d05dbbfe09631234278a7af58b06d5a6936d9254","removed":10,"bytes":59545493,"held":0,"plan":"8f76acb5964d4425d1165a79aa149ff2515294b2231b73abb7c313b9bf523a48","checksum":"af4bfcf70415b81c06e5bab45daf7c1dc665c2eb8ad1bdc7be8eac27f696111a"}

E2E-Retention: {"fragment":"088-repeat","split":"d221f0f3803009b9010385003f540008b3ca67beb866097e6efc7114817fa037","inputs":"5454e9967521f8ea6d5eef4d9b598196e1ac5d9d202ce4cffaa537e4d6d747cb","game":"4ddd280a40e9699c91bb9efbd7330b1bfce79644e6655b5668c0e2799dac9a83","reforge":"a84548dd84bdea33e03bf7d18595f46a634cfd98c32fa3dfb24a605bc70484e4","removed":10,"bytes":9463062,"held":0,"plan":"e01987f09f8acf8535e69f0033c3fac99e02dfd6a649839e5262913189e0b160","checksum":"ea0ef4d9ac5383eb59c82d6634b95f8521c33d76cd976935b210ba38ddb8299e"}

E2E-Retention: {"fragment":"089","split":"9f7ee5ee2ef0f084a204f0e73ffae0658d51a47a839c0d4ce635d11d324517e7","inputs":"43a8fe491d7a64a30349540f6e82983ef2491db4929a8a40b20a169ae3aade37","game":"924b76587d8720570ee3adaf0a8f4780c0d034a118859d35d7eb16668ae46dc7","reforge":"d2fd63640564416f1294c43e88c74546249f6ae0d7a9ea76427fd851cf6787e3","removed":10,"bytes":105471014,"held":1,"plan":"7ebb43f77e1cb60fc27d7674286c1f95b6f95477f3bbadfe241c5cfa5d7feb88","checksum":"70076db605cab4e8bc92a1d7ef39eecbc22b07f09152b85427b6276d8958e27e"}

E2E-Retention: {"fragment":"090","split":"bada76b246de8ac4dee5332c3a259e4f0d40e463f47ee1e661502bba7c6ce219","inputs":"0faad7f22bcebd89c54bad6aff7591a6660abfe5e0c9f79cfbb64313ed926b64","game":"13d1ad7e63d7262bf39fc8572cebc0dcce7e7242ef8cce359d694a577da9a8d8","reforge":"58b554a9a8adfa149a4d0bb32741dd2ce9bb3ee6fa8a8d96657d41d56fe99761","removed":10,"bytes":31952476,"held":0,"plan":"516fbe0e24167b83c62e0f02ee66ec1b0b8df8bd02f00a25dd689f23837711d7","checksum":"6a61c2c7ac57ccf757c1622383eab603d11c1ac49da13af45e4ceda14aa55d65"}

E2E-Retention: {"fragment":"091","split":"7f040d4ec27885c8aa1348ee6a15770c7c0e84cdbcc4820e15351ef78e2dcdfa","inputs":"b4ba609b1db8094bba2a38d9eebd338cc5aab88ee659c12d73d86904ddf1a05f","game":"a4ba51041a6b32fae88f60cc252c6484644401d5093a50206e98bd2ad1d5bc1e","reforge":"b76a7eee5522ff5e2cd2732dbb47128e6aca6162df06e15f1b37344dc046ab23","removed":10,"bytes":17426284,"held":1,"plan":"6dffc5ecd6d1230d320a85ed09300945bd30d0a1e770c061b5d2af5b7d1c87f5","checksum":"1659a70d6198c80eb7e6653bdf50d7f98bb4232eb35b9bf52db69db9ca8a7abc"}

E2E-Retention: {"fragment":"091-upper","split":"12de91fdf7f1864a5664e6663a6067ce5d42ef27ad8e3813f8551ec712ca0c24","inputs":"6b09ff4eccfef4b4fc6bad203bf0f0336e4d1547747ea1ff0e798779b1e4d4e1","game":"c1a1554ad345a8534d76179086cd6b569055edee83d5542d6ce64f6ec2a726b9","reforge":"090062f24891dcef304b1b96a9a2137c9132a6b356b44ae8421ab5a6d822b84a","removed":10,"bytes":19951765,"held":2,"plan":"53738caf835ed950836e9021d11b534fc6e70425c6ec46296cef0889ac58b8cb","checksum":"4507e4087cb5b66976827b19e148abf906a14647a76607ad9ee72092546bb91a"}

E2E-Retention: {"fragment":"092","split":"4e8b7f92a9d7a3503c4638188b30cac200e8724eea7174327e84d6fffc187e85","inputs":"19d9ada7cad8f5c05768e5c3c4083aa86de22ba9c51b28de35991ef3c9921b09","game":"ebdf8fb84f125fd19ddcc97e0e4e3d15b75689eed579588aba6f09504eb3b322","reforge":"8560073f89c325702393e5e49a30b9d4cede6d047ae251fc1386afaaf929a428","removed":10,"bytes":284916136,"held":0,"plan":"2083911ce4818e3082576895100a7cc9bb9a18d42e76b95ad842302700d5489b","checksum":"2f0123ed4219544fd99a156632c4a29e7c412e10e308a700de5ec65d5a36ee5c"}

E2E-Retention: {"fragment":"093","split":"8110721893187d32be0e92712b3e9cfdda7bdf39ccc3729872ee51677107b175","inputs":"1994ba470472d3c63286f0852d8f97407ca54f0b54686f63d49904ef0fc51441","game":"ec02bc763dae6d8803234b1e6cb2ec133449434e925e999650ce1ac7ba3e9fd5","reforge":"c532e875f13eb1fef5b70187b1a79edda0f6bee2a9a1421ba22022f74bfb9886","removed":10,"bytes":42065576,"held":0,"plan":"c61158e832838cfa8aec61891caeec6766279889333ab6e58ac57f4124e02227","checksum":"e4942e8818243fa2b8bbce40333de11cd43b4cce8d2df280c36491e8f3df89b5"}

E2E-Retention: {"fragment":"094","split":"c562d9c6088357bb2a1e2836d27c5705c6cfec546e98b1a0c77afd5b7c52ff69","inputs":"7ee5241230d9b6fba462eaf82d9b2a0c515056069cf6e1121b09b7dfa54d0e88","game":"ef4ae4dac56523117fd80928bc5f67ad8c87d07f59e686e517cb13f995ac8cf8","reforge":"0fe002e33ce7867468adba91b4c4a0543acbf66f5a9870b2d7599d265acce667","removed":10,"bytes":278879926,"held":0,"plan":"8f6a545770b08ab10bc9df4057f6d731276251299c1f6ec2acc369ef682bf544","checksum":"f2718ba998cc4d4afbe376d3f490ace8a8a9af97518d5598f18027aec610ab39"}

E2E-Retention: {"fragment":"095","split":"b9aee822c8197253936f1c8b83d4b616a954176a2680daf0a7df23132c3631c5","inputs":"8bb2999f97f5042400ba2cbc33bf4da16a4350792040aade773fddb74df9d632","game":"20a1326ba1e4f3a6ca9bcaa2affbf20fcea019efd3c03fef9780bf0aeabd3cbf","reforge":"e503398717b37bcbf2afdddd5784ca28d368420984981444a58cbef775f1465b","removed":15,"bytes":130523286,"held":3,"plan":"036f2ade0c34695e826994925d7540a58986ebc3e6a4fd1077623f5c672af34a","checksum":"b2e8cc4d4f6ec6b7fabb724b79ab097520f1836f07101201e688443d0c685911"}

E2E-Retention: {"fragment":"095-corpses","split":"018aa66bf00ca43c36366d108a2472de153bdac7a37548954090deb3642e0ac1","inputs":"0c80589aaf73e47627ea73b22044b3787d492cb45c5164e474f06821c3fcbcd0","game":"b0b5f160d94690de2ae48513303cb49480d52a6e04fd52ed61c9edfe67c4b852","reforge":"99fd5bff9ecf60e28d6890314ab28f5978dccec32c748f48d4bcd113d3f657f1","removed":10,"bytes":19815137,"held":0,"plan":"830a7430ea54340d974740eb1c65058ae7a57010d1e57dd8f20e508d62b69e23","checksum":"65a7ae9324e98cfb436515223f808459df7f1f439658c15f0a821e77c636b3f0"}

E2E-Retention: {"fragment":"096","split":"7554455d2f9dc232e66cff5e21860fb1b04aaa97fa472cf68b27ccafcada2371","inputs":"ad441e2baf54321ffb7c5b17ff199e8c746bc40118c056bc44bad5d571ebe75e","game":"f50e9fea174821939dd81f298b3d3a9685ce69be82ce68cb9c3bb94b8975dbfe","reforge":"6e412d4c37161bc92640fc1bba1e3a40033133ec9a1e5a79f8707c4cba070cc9","removed":10,"bytes":87017223,"held":0,"plan":"ae2adf8136a0457c51c7ca3927789793bdcc1c6c7c394511edf99c22913abba3","checksum":"5fd60b0f0288a449a456e10de0006c5cb56bb5be568f05eb66ee6763b3fecb7d"}

E2E-Retention: {"fragment":"096-cow","split":"7e036899c447982f75fa994c1203c3a75f47abfb128430ade37d6af59015b5a9","inputs":"ae396229ca09699239cc7277a84e96a0176e2244f7f30cb75a73775d7eb87ba9","game":"a6655ac0bc5409bfbb81acaaef27a25f694277dc100607ee18794b1bd633f432","reforge":"3ce277f276118e3d9f5d5fc400300dd07403dac0d2e64bac353dccb64050e8bc","removed":10,"bytes":93027888,"held":0,"plan":"14ab4dbd92fe5d54186b5447643c36095172ead1188adc2fc4181650681181e3","checksum":"f2a4c7b78f93306826e7e3edac4ebdf6bd2b1e795569f6a3dace5cd56beb24b5"}
