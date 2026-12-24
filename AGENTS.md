# AGENTS.md

本文件是所有 Agent 的唯一工作根入口，只保留任务路由与协作硬约定。文档按树分层：本页选工作类型 → 领域薄索引 → 所需规范/知识 → 具体任务与必要证据；各层只读命中分支，不默认展开整棵树、同级文档或历史留痕。

## 操作与必读

先按操作选择规范，再进入对应任务和证据；这样可以避免把归档结论当成当前授权。目录职责与事实权见[项目文档模型](docs/engineering/guides/documentation-model.md)。

| 操作 | 必读 | 一句话要点 |
|---|---|---|
| 新建、修改或治理文档 | [文档质量与验收](docs/engineering/guides/document-quality.md)、[项目文档模型](docs/engineering/guides/documentation-model.md) | 贡献者全文治理并交可复验证据；Codex默认据证裁定、风险定向展开；同提交写回，必要门零诊断 |
| 开发、修改、重构或审查代码 | [工程代码质量与验收](docs/engineering/guides/code-quality.md)、[开发验收流程](docs/engineering/guides/agent-workflow.md) | 八维逐文件、按影响范围验证；受影响现行规范与知识同提交更新并纳入验收，交付须可独立复验 |
| 仓库清理与精简（长期） | [当前协作流程](docs/engineering/guides/agent-workflow.md)、[工程代码质量与验收](docs/engineering/guides/code-quality.md)、[文档质量与验收](docs/engineering/guides/document-quality.md) | 核真实消费者、独有信息与可恢复来源，实际合并或退役，同步引用并验证；按下方长期约定记录净删减 |
| 开始或接手非小改 | [当前协作流程](docs/engineering/guides/agent-workflow.md)、[活动看板](docs/tasks/board.md) | 读卡顶部状态与准入；历史三签不恢复，旧 counter 不自动消失 |
| 写、改或审查测试 | [测试治理](docs/testing/governance.md)、[测试质量验收](docs/engineering/guides/agent-workflow.md#测试质量验收用户-2026-10-03-固化) | 核 caller、合法输入、oracle、排重和反控；catalog 与 evidence 配对 |
| 第一阶段机制或缺陷 | [第一阶段索引](docs/phase1/README.md) | 按需进入运行时、机制与工程知识；分清原始数据、sdlpal 参考与本项目观察 |
| 第二阶段引擎、编辑器或内容 | [Reforge 开工规则](docs/phase2/READ-FIRST.md) | 干净架构、当前 canonical；先 harvest，演出差异先归因 |
| 世界观查证、剧情设定或创作 | [世界观与创作资料](docs/lore/README.md) | 按主题区分来源、版本、项目已定约束与创意候选；取舍由作者裁定 |
| 第三阶段规划、储备或参考 | [第三阶段储备](docs/phase3/README.md) | 按需进入议题、设计或参考；储备不代表已立项或获准实施 |
| E2E、剧情回写或编辑器预览起点 | [E2E 合同](docs/testing/e2e/contract.md)、[剧情时间线](docs/lore/timeline.md)、[分片验收后清理](docs/engineering/guides/agent-workflow.md#分片验收后清理) | 按实测与用户裁定回写，每段验收后核留存、清理并复验 |
| 封板、合并或发布回执 | [文档完成定义](docs/engineering/guides/documentation-model.md#完成定义)、[文档检查](docs/engineering/guides/documentation.md) | 静态零诊断是必要条件，不能代替 runtime、E2E、视觉或部署验收 |

动手前按此表加载命中规范，并向用户说明本轮工作流、任务范围、首步及验收。仓库开工命令从本表读取必读路径：`node scripts/workflow/open.mjs WORKFLOW[,WORKFLOW] [CARD]`。名称与拦截边界见[开工流程](docs/engineering/guides/agent-workflow.md#开工入口与工具拦截)。

本节只路由。同一任务可组合命中操作与领域分类，只读相关规则和必要依赖；阶段不明先核范围，不能把第一阶段保真约束套到第二阶段架构。下游索引只维护职责、下一跳和必要边界，正文维护唯一事实源，历史与证据按需追溯；不另设按模型命名的根入口。

## 当前临时模式：Codex 分派、贡献者执行、Codex 独立验收

用户于 2026-09-25 明确改为此模式，**三贤人强制三签暂时退休**，直到用户再次明确恢复。本文下方及旧任务卡中与此冲突的 Codex/Kimi/GLM 三方必签、缺签豁免、额度代班和固定席位交接要求仅作历史记录，**不再是当前 `build`/`done` 门禁**；已完成任务的历史签字和结论原样保留，不追溯重写。

- Codex 负责选择不重叠的工作包、核定前提与范围、分配 Coding Owner、维护任务卡/看板、独立复核交付、执行必要质量门、合并提交推送及清理已退役分支/worktree。贡献者可为 Cursor、GLM、Grok、Gemini、Kimi 等，按具体任务能力委派；作者自验不能替代 Codex 独立验收。
- **代码证据验收优先（用户2026-10-18）**：贡献者承担全文八维审查与获准整改；Codex按[证据验收协议](docs/engineering/guides/code-quality.md)默认核候选、实际差异与可复验原件，按具体风险/矛盾定向读源码。独立验收不等于重复全文或重复测试；普通批次可据完整证据裁定，高风险与关键缺口仍须加核，不能只信自报passed。
- 非小改或跨 Agent 交接继续开卡并保留代码/证据锚点。`draft -> build` 由 Codex 核前提、范围、单一写入 Owner 和验收方式后记 `build allowed`；`review -> done` 由 Codex 独立核交付与相应测试后收口。**不等待固定 AI 席位签字，也无需逐卡申请三签豁免。**隔离只读/候选包可留 `draft` 交付，不等于产品 build 或官方覆盖率接入。
- 高风险的 schema/save/migration/资产管线、公共接口、第一阶段机制真值或用户可见行为变化，仍须一手证据、可证伪反例和充分验证；需要新的产品取舍、不可逆操作或关键前提未定时交用户裁决。取消的是固定三签，不是事实核验、安全边界或用户决策权。
- 同一实现文件同一时间只有一位 Coding Owner；贡献者在隔离分支/worktree 交付，未接收前不得合 main。Codex 独立审核后决定返工或集成，并把结果写入卡与交接日志。旧 `counter` 不因模式变更自动消失，须逐项复核闭合。
- 用户验收适用于用户可感知的产品/UI取舍；纯文档或测试包按卡面验收条件可由 Codex 收口。工作模式变更不自动批准其它卡的产品范围扩张。
- **硬性代码质量必须零诊断（用户2026-09-27）**：lint、格式、typecheck及其它硬性静态门的error/warning/info必须清零。
  退出码0但有诊断不算质量验收通过；“既有告警”“仅反控字符串”等不能作为常驻豁免。不得为过门降低规则级别、
  新增排除/ignore/强转掩盖问题。历史报告保留原始计数，不追溯改写成零诊断。
- 贡献者修本卡白名单内问题；全仓存量诊断由Codex集中清理，不因新门槛授权贡献者越界改产品或共享配置。
  独立代码复核与全仓门分开记录，全仓未零诊断前不得宣布统一质量门/集成收口完成。
- **测试少而精（用户2026-10-03）**：所有贡献者测试任务按[测试质量验收](docs/engineering/guides/agent-workflow.md)独立核合同原子性、合法输入、真实caller/oracle、排重、判别力、隔离和有效反控；全绿/数量/覆盖率不能单独代表accept。已证重复、恒真或无业务执行的用例精简，类型合同走typecheck，不计运行时数量；精简后重新实测官方基准，不为保覆盖率堆弱断言或降低规则。未知候选不自动删除，待核项不标已验证。
- **清理与精简是长期工作（用户2026-11-01）**：与文档治理、代码治理、覆盖率推进并列，覆盖全仓代码、依赖、测试、文档、生成物、证据、日志及自有临时资源。按真实消费者、独有信息、保留价值和可恢复性决定保留、合并、退役或删除；同步引用、索引、机器读取和生成来源，按受影响的质量合同验收。未知归属、未提交改动或不可替代原件不自动删除，产品行为与旧测试修改仍遵守各自授权边界。
  失败证据保留可复核的必要原件和执行身份，不永久复制整棵临时树或同一内容的多份载体；固定Git对象或唯一持久归档可恢复时复用，保留路径、SHA及恢复入口。内容相同不代表执行相同，各次时间、输入、退出结果及独有诊断不能合并丢失。每轮记录实际增删文件、净字节变化、引用/恢复验证和剩余项，改善持续制造冗余的上游；只盘点或提案不算清理完成，不为清理再建平行账本，也不以降门或删除失败事实冒充完成。

## 历史协议入口

原三贤人系统、席位迁移与旧签字流程完整保存在[协作协议分层前快照](docs/engineering/archive/protocols/three-sages-20261015.md)；只供查旧任务，当前准入以本页临时模式与[现行工作流](docs/engineering/guides/agent-workflow.md)为准。历史签字和 counter 不因分层而改写。
