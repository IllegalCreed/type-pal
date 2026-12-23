# Q2 正常战斗专项入口

Status: current
Owner: Codex
Last reviewed: 2026-11-16
Template: governance-index-v1 / 1.0.0

## 目的

定位正常战斗双端验证的运行方式、覆盖台账、原件与后续范围。

## 范围

任务状态取原卡。已执行的场景、验证义务和原件取覆盖报告及配对机器回执。

## 当前状态

首批业务闭环已补三处表现复验。第二批核单体普攻和双回合操作，第三批核敌双动、敌方睡眠、普攻附毒和赤毒头像。第四批已复验 13 个局面的回合反馈、动作音效、血口虫行动节拍、玩家伤亡对白、雷咒和毒伤，并实跑普通明雷全灭和读档。物攻伤亡与上述伤亡及全灭分屏均已获用户验收。玩家动作追加了合击降级、回梦收招及法术绘制顺序复验，已获用户接受并由 PR #63 合入。道具组七局双端通过，四段原速带声分屏获用户验收并由 PR #64 合入。后继五个固定局面已完成双端复验。逐件投掷、化尸水目标和提示、定身与封咒解除、护体自然过期有各自的原件。其余范围取覆盖报告。

## 入口与责任

- [覆盖报告](report.md)：场景、指令、断言、已测/未测与后续差异。
- [机器回执](evidence.json)：冻结候选、实际命令、原件与SHA。
- [任务卡](../../../../tasks/cards/E2E-Q2-1-battle-foundation.md)：Coding Owner、准入、独立复核和接续范围。
- [通用E2E合同](../../../e2e/contract.md)：真实输入、采集、比较和分屏验收要求。

## 证据与下一步

从报告的冻结候选和绑定原件重比。覆盖台账列出投掷、玩家仙术、合击、特殊状态和增益的实际进度。后续批次按任务卡准入后继续同样的双端流程。

两端默认各跑完整矩阵。只核玩家动作时，两端 runner 和离线比较器均传 `--group=player-actions`。合击降级和回梦命中、抵抗传 `--group=coop-sleep-followup`，战斗道具与投掷传 `--group=item-effects`，复核解睡、护体、五气朝元、盐巴与吸星锁传 `--group=status-followup`。敌方施法专项使用 `--group=enemy-cast`。带声复核使用单个固定局面。例如运行 `node scripts/e2e/battle-foundation.mjs --engine=game --scenario=equivalent-poison --audio-review`，第二阶段换 `--engine=reforge`。自动格挡用 `--scenario=automatic-block`。输出含原始浏览器音轨与可暂停画面，正式比较使用同一候选的 verify 报告。Verify 默认采集轨迹和截图，需另存静音视频时传 `--visual-review`。

毒道具分别运行 `node scripts/e2e/battle-poison-items.mjs game GROUP` 和 `node scripts/e2e/battle-poison-items.mjs reforge GROUP`。组名为 `priority`、`bounds`、`pairs`、`controls`。用 `node scripts/e2e/battle-poison-compare.mjs GAME_REPORT REFORGE_REPORT NEW_DIRECTORY GROUP` 从同一生产候选的原件复核。单例带声录制把组名换成局面名并追加 `--capture`。 [最新场景及结果](report.md#2026-11-14-敌方施法和毒道具)

横向卷轴复核重用无影毒封顶局面。归档中的 `build/q2/learn-magic/archive-index.json` 给出双端采集、离线轨迹与实绘像素的复跑入口。 [横向卷轴实绘和反控范围](report.md#2026-11-14-横向卷轴文字复核)

特殊状态与增益分别运行 `node scripts/e2e/battle-status.mjs game all` 与 `node scripts/e2e/battle-status.mjs reforge all`。两端保持相同组名或局面选择器。用 `node scripts/e2e/battle-status-compare.mjs all GAME_REPORT REFORGE_REPORT NEW_OUTPUT_JSON` 离线重比。单局带声采集使用局面名和 `--capture`。 [特殊状态与增益复验](report.md#2026-11-14-特殊状态与增益)

复活组合用相同的 `revival` 选择器复跑。正常世界蜜蜂掉落分别运行 `node scripts/e2e/battle-world-bee-game.mjs` 和 `node scripts/e2e/battle-world-bee-reforge.mjs`，再用 `node scripts/e2e/battle-world-bee-compare.mjs GAME_REPORT REFORGE_REPORT NEW_OUTPUT_JSON` 离线重比。指定 `--capture --seed=99` 可单局带声录下接敌换屏、两个蜂巢逐槽提示，以及胜利回场淡变。 [复活和世界掉落复验](report.md#2026-11-14-复活组合与真实明雷掉落) · [转场和复活演出复验](report.md#2026-11-14-明雷转场与复活演出差异复验)

玩家逃跑复用双端蜜蜂入口，分别追加 `--escape=success` 和 `--escape=failure`。用 `node scripts/e2e/battle-world-escape-compare.mjs success|failure GAME_REPORT REFORGE_REPORT NEW_OUTPUT_JSON` 重比同次固定局面。追加 `--capture` 录单局。 [玩家逃跑原件](report.md#2026-11-15-玩家逃跑成功与失败)

当前逃跑比较另外检查静止观察的完整 15 个世界拍，以及归零后下一拍的真实接敌。逃跑带声录制在世界仍处于暂停保护时结束，接敌边界留在原始日志。用 `node scripts/e2e/battle-world-review-split.mjs COMPARE OUTPUT` 合成左右原速带声分屏。工具按原始视频的末帧保留终点画面，玩家逃跑片至少留出 500 ms 的实际回场，较短的音轨补静音。

敌方逃跑用 `node scripts/e2e/battle-enemy-escape.mjs game|reforge`，再用 `node scripts/e2e/battle-enemy-escape-compare.mjs GAME_REPORT REFORGE_REPORT NEW_OUTPUT_JSON`。剧情必败对应 `battle-scripted-defeat.mjs` 和 `battle-scripted-defeat-compare.mjs`。战后读档用双端蜜蜂入口的 `--post-battle-save --seed=99`，对应 `battle-world-save-compare.mjs`；三例可追加 `--capture` 录单次。剧情必败与存读的比较器在输出路径之后加 `capture`，以复核录制报告。 [本批覆盖与原件](report.md#2026-11-15-敌方逃跑剧情必败与战后存读)

解包主归档后，用其中的 `build/q2/battle-lifecycle/recompare-extracted.py ARCHIVE_ROOT player|enemy|defeat|save REPO OUTPUT` 重跑正式比较。对比时使用归档清单所列生产闭包。玩家逃跑用 `951f801c`，敌方逃跑用 `113460b3`，剧情必败用 `93f61810`，战后存读用 `ffef79bf` 的判据复核 `bac7d802` 的报告。已有本轮前驱时，主归档中的 Git bundle 可以恢复分支与这些固定版本。

杂项菜单用 `node scripts/e2e/battle-misc.mjs game`、`node scripts/e2e/battle-misc.mjs reforge` 各跑两次，再用 `node scripts/e2e/battle-misc-compare.mjs GAME_REPORT REFORGE_REPORT` 重比。额外给两份 `--capture` 报告可连带验证录制报告中的输入与画帧轨迹。原声文件与分屏按归档字节校验。作者合体技直接跑 `node scripts/e2e/battle-coop-support.mjs`，武神召唤落点传 `--summon`。风神和飞龙探云手取 `battle-status` 的 `special-magic` 选择器，分别用 `wind-god-summon`、`steal-item` 并加 `--capture` 录制。

战后成长与明雷重现，同端蜜蜂入口均加 `--seed=6 --post-win-save`，用 `node scripts/e2e/battle-world-save-compare.mjs GAME_REPORT REFORGE_REPORT NEW_JSON verify --post-win-save` 重比。正式 verify 各两次，实走倒计时耗尽、移出判定范围和返回接敌。短录追加 `--capture`，比较器的 `verify` 改为 `capture`，聚焦胜利、存档与重启读回。 [成长与重现](report.md#2026-11-16-升级学会仙术和明雷重现) · [收尾原件](https://github.com/IllegalCreed/type-pal/blob/165c8764b55c629ba9e185ce13de76cf6c3bbed3/docs/tasks/evidence/E2E-Q2-1-battle-closeout-20261116.tar.gz)
