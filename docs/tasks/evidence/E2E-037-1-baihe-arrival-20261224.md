# 隐龙窟外到白河村 · 037 双端实跑回执

Status: recorded
Owner: Codex
Last reviewed: 2026-12-24
Template: evidence-receipt-v1 / 1.0.0

## 证据身份

[037 任务卡](../cards/E2E-037-1-baihe-arrival.md)从[第二章终点](../cards/E2E-CH2-1-suzhou-closeout.md)接续。正式验证与独立录制分别比较，当前等作者看分屏。下表及末尾摘要定位本轮工作树和本地原件，基点 SHA 与本轮变更分开记录。

## 来源与输入

Game 从第二章连续终档读回，校验原生序列化及文件末尾换行。Reforge 的 s048 已访问且发生改动，按同一连续链上 035 的交接重建 036。复核 1666 帧、132 步及另读一步、11 页对白、五人退场、门和钥匙。与第二章终档对照队形、站位、钱、队伍、后备、道具、技能和使用次数。不改旧档，不重跑此前章节。

走法见 `scripts/e2e/baihe-arrival-route.mjs`，共 25 次方向按住，231 步。起点 `s048 [119,90]`，逍遥朝下，月如朝左。原盘 L10709 的左向队列在 L10710 只转领队。先下、右各一步，再向下三步。到 `[150,38]` 朝上才进入 e789 的触碰距离。读档验证向上一步至 `s049 [120,83]`，不写回路线。

## 断言与业务 oracle

| 入口 | 实况和编排 | 预览 |
|---|---|---|
| s048/e789 trigger.default.initial | Reforge 第 4 次访问，run 8，首令 #7419。L9776–9778 只传送、定位和淡入。标明通往白河村的出口，无对白、追击或战斗。 | 纯传送区，核落点，不建独立预设。 |
| s048/e795 auto.default.initial | 续接 run 4 首令 #196。原盘 L36205–36213 为循环农活。每次显示定帧后按 3、3、4、3 拍等待，无剧情后继。 | 复用 `e2e036-s048-e795`，核四帧播放及复位。 |
| s048/e797 auto.default.initial | 续接 run 6 首令 #197。隐藏等待，e796 鹿未触发捕获。只核待命、野鹿位置与朝向，未测试领奖。 | 同一布局，检查陷阱保持隐藏。 |
| s049 onEnter.default.initial | 第 5 次访问，run 97，首令 #8181，独立录制 #8224。L11112 设置乐曲 12，未重启同曲。默认步骤命名为播放村中乐曲。 | 实测进村为 [120,84,0] 朝上，区别于场景默认 [103,45,0] 朝下。新增并绑定 `e2e037-s049-enter`。 |

入村时按执行前现场核 43 个实体，其中 13 个区域沿用场景值，30 个带精灵对象写入初态。28 个屏外自动入口只记录启动和入场状态，不授支线、交互或完整动作信用。三个入口共检查 48 项实体配置，逐项核位置、高度、朝向、显隐、碰撞和画序。保存后切回、重开共 6 次，实测播放及重置，核 9 张画布图和 4 张聚焦图，含农夫及三名村民。游戏双人队形以原生实绘为准。

## 差异与修复

老农原先每个动作都重新转向和等待，约 1.5 秒一轮。旧循环无法通过原盘反控。修正后每轮 1.3 秒。Game 的存档续在帧 2，首条指令 L36212，Reforge 续在帧 0。Reforge 的恢复等待还剩约 166.6 毫秒。首次入镜时，Game 两轮均为帧 2，Reforge 验证为帧 3、录制为帧 0。两边沿各自原生等待继续，单帧姿势可不同。按每端的存档、指令、到期帧和实际绘制核每次变化。Reforge 用游戏时钟和上次超出截止点的余量，禁止按日志写入时差推算。

首轮反控发现把首亮改成纯黑会被归到原黑场。补入静止画面整段检查，从暗部开始核亮度不回退，逐帧对照全亮画面的 64×40 个采样点，Reforge 另核淡入系数。对两端内存副本各注入旧镜头、残字、首亮黑帧、同亮度错误背景、漏农夫、错误农夫帧、鹿朝向错误和月如错位，16 项均拒绝。原件未改。此检查仅适用于静止、无遮挡变化的显露。

## 结果

| 轮次 | Game / Reforge 实绘提交 | 老农 / 野鹿入镜帧 | 比较 |
|---|---|---|---|
| 正式 | 314 / 1488 | Game 31 / 15，Reforge 186 / 90 | 均换帧 72 次。零发现，终档另读可走。 |
| 录制 | 314 / 1494 | Game 31 / 15，Reforge 186 / 90 | 换帧 72 / 73 次。录制启动等待不同，两端 231 步脚帧逐项相同。 |

验证轮有 116 个普通行走步的左右脚相反。各自从存档步态按逻辑拍推进，未发现连迈同脚、站位或方向分叉。两轮均核所有提交、覆盖层和首亮镜头 [416,1520]。切场前后地图 45 → 46，白天，乐曲 12。到达 `s049 [120,84]`，二人朝上、站立帧 6，金钱 4118 文，张家支线和包裹不变。未触发村内问话。

分屏左 Game、右 Reforge。取首个迈步实绘作同步点，早起步的左侧开头补静帧 0.325 秒，音频同移。实跑中途不剪切、不变速，较早结束侧保留末帧。片长 25.602 秒，每侧回解 6 个背景窗口、13 项场景及原声检查。声道相关系数分别为 0.99975 和 0.99972，偏移均为零采样。

## 限制与复核

独立复核比对 036 原终档与本次重建结果。335 处差异中 330 处为续点摘要，其余 5 处是老农定帧游标、计时和朝向的存储。旧 10 个现场的 21 项按原范围补证，含 4 项原先的待核状态。新时序只用于农夫待机，不覆盖旧执行。

原生报告与依赖清单、证据目录及预览原件均以末尾路径和摘要定位。首次引入 Game 终档时发现原生字节与文件换行不同，按两种摘要复核。Reforge 录制另有创建浏览器上下文超时和关闭超时各一次，均按失败保留。首次分屏因本段无对白而没有背景窗口，第二次碰到录制起点前的采样，补按实际迈步、两名角色、切场和到达声明窗口。两组原件均再次离线复核，不为调整比较器重跑游戏。

迁盘同命令读取 036 的单次旧记录为 7.671 / 7.070 秒。外置盘首轮 9.859 / 7.183 秒，第二轮 9.496 / 10.115 秒。口径为报告目录时间至报告写毕，含浏览器开销。037 并行正式命令各约 38.8 秒，独立录制成功轮 51.4 / 44.4 秒，最后一次合成含复算 26.1 秒。仅为本机样本。

```json
{"base":"7558b3415ecbf9844642890b0f29fccc2fb8fdec","runs":{"verify":{"result":{"path":"build/e2e/baihe-037-20261224/verify.json","sha256":"e84b22e0108c9245e904fbd0092f1784eac230bd9e1026996b94d1dfbb18ec28"},"game":{"report":{"path":"build/e2e/game-037-baihe-arrival-2026-12-24T03-48-14-095Z/report.json","sha256":"17224c0e548f1b9b952f4ba6d993a8c91a02ed30841e7bf27a40ef8bc8913c91"},"predecessor":{"path":"build/e2e/game-suzhou-readback-2026-12-23T04-25-15-026Z/report.json","sha256":"7b546037ae28f8f22210a16e7607dad7f679b391a2086bfa33efaf3fee044e33"},"end":"1815b46fc0e61abf28f1ed3a757ed1e110e27a4ced757f09e9e3ce1fd1bd1bb1","frames":314,"cast":{"e795":31,"e796":15},"updates":72,"layers":2718,"fade":{"from":233,"firstBlack":268,"firstLight":279,"end":312,"outMs":580,"inMs":566.6999998092651}},"reforge":{"report":{"path":"build/e2e/reforge-037-baihe-arrival-2026-12-24T03-48-14-055Z/report.json","sha256":"644899b3ecbf01eff95ffac32f8a2c36454612f84b7eb4a57820dd13aabd434d"},"predecessor":{"path":"build/e2e/reforge-036-suzhou-gate-2026-12-24T03-47-22-360Z/report.json","sha256":"effa04a320db667dd8d474c5f081f9b25ae3074fffe6075dee8a3192b3b9052e"},"end":"2a62963723795927f637daa468da20a75e6f7bdf27e3d41651db1b7f6288f315","frames":1488,"cast":{"e795":186,"e796":90},"updates":72,"layers":16413,"fade":{"from":1413,"firstBlack":1447,"firstLight":1449,"end":1482,"outMs":565.4000005722046,"inMs":584.4000008322976}}},"capture":{"result":{"path":"build/e2e/baihe-037-20261224/record.json","sha256":"1f443c5b79e4558b7d39807e24f9f92326462e5e001a2b8c0b98981bc370d0e7"},"game":{"report":{"path":"build/e2e/game-037-baihe-arrival-capture-2026-12-24T03-54-15-761Z/report.json","sha256":"d06fdd1c05ee12056827a96bf2f58b5de1e64c3d443f3fdf70559404aaccee16"},"predecessor":{"path":"build/e2e/game-suzhou-readback-2026-12-23T04-25-15-026Z/report.json","sha256":"7b546037ae28f8f22210a16e7607dad7f679b391a2086bfa33efaf3fee044e33"},"end":"9b1f1c15c4e440be360f49378951e4440c73f54fba42e158bea817bda7408817","frames":314,"cast":{"e795":31,"e796":15},"updates":72,"layers":2718,"fade":{"from":233,"firstBlack":268,"firstLight":279,"end":312,"outMs":579.5999994277954,"inMs":566.3000001907349}},"reforge":{"report":{"path":"build/e2e/reforge-037-baihe-arrival-capture-2026-12-24T03-58-05-720Z/report.json","sha256":"ef91b1144c242f88b8e9274139c1e56dc849b0160b67bad3161784b56f317cd9"},"predecessor":{"path":"build/e2e/reforge-036-suzhou-gate-2026-12-24T03-47-22-360Z/report.json","sha256":"effa04a320db667dd8d474c5f081f9b25ae3074fffe6075dee8a3192b3b9052e"},"end":"d7a4e757cf8f47dcaf0b4f62069f7c5dd9c177c0935ce20b4598042138606a0f","frames":1494,"cast":{"e795":186,"e796":90},"updates":73,"layers":16486,"fade":{"from":1421,"firstBlack":1455,"firstLight":1458,"end":1490,"outMs":565.6000003814697,"inMs":585.4865924828736}}}},"split":{"path":"build/e2e/baihe-037-20261224/aligned.json","sha256":"495d405ff8a10517798feb759e41f6bbf0e6624c7e7b075c7581f218a127875e"},"video":{"path":"build/e2e/baihe-037-20261224/037-aligned.mp4","sha256":"e5be58f0572964bd779d55f6ba68503184b805c4f3a8c9fb2738178e31090cc7"},"preflight":{"path":"build/e2e/baihe-037-20261224/check-fixed.log","sha256":"051c6befada3cfcb22f46958a85a62c3279950f3bbf3584e80f9bde5734eeb71"},"controls":{"path":"build/e2e/baihe-037-20261224/negative.log","sha256":"c87330fd8377edd6b45267cc5d86e3ec49d55d93c0a424898683272892d1af5e"},"failed":[{"path":"build/e2e/game-037-baihe-arrival-2026-12-24T03-42-03-784Z/report.json","sha256":"525c63e7a741558b30eb0f5678493fdc530c06316d03b7f43ea49a9fa1938c05"},{"path":"build/e2e/reforge-037-baihe-arrival-capture-2026-12-24T03-55-07-123Z/report.json","sha256":"9d10f51f993bfc61bf2c7ab3a5be4636ad1abe5f8c7cfde82271264fdb9cbb35"},{"path":"build/e2e/reforge-037-baihe-arrival-capture-2026-12-24T03-56-04-842Z/report.json","sha256":"6c4feb40a6f881a7afd1602e6ff975d5e487132e786382378e80b35b7a1f6e54"}],"preview":{"editor":{"path":"build/e2e/baihe-037-20261224/preview/editor-audit.json","sha256":"2f5e4469667089ceb93c95de66af0fd14d272712b5398e9273ffc9dcc55f1461"},"sprites":{"path":"build/e2e/baihe-037-20261224/preview/editor-sprites.json","sha256":"42b6f51100f18a10624fddb779eb6de522a97507a6d29b8268b9de6efe1bca69"},"project":{"path":"projects/pal/editor/script-preview.json","sha256":"575026afeab6c9aeafa4bea4e7fdf79c6ef017d7a2a9cc4a61aeeccb6b20384d"},"initial":{"path":"build/e2e/baihe-037-20261224/preview/final-entrance.json","sha256":"9875e8b7b1a8627826cea2c03d61c2093ad141600fb936c184a951cd5044426a"},"capture":{"path":"build/e2e/baihe-037-20261224/preview/capture-entrance.json","sha256":"092e5b3b630f668e3483a52075b619491542f9de7bf978981bec730fb93cab93"},"review":{"path":"build/e2e/baihe-037-20261224/preview/independent.json","sha256":"7fcdb75d386c135b1eaa8143ce93c207bba8c8ebbdd36a25d8e9d9542158ed14"}}}
```
