# @type-pal/migrate — PAL 离线资源维护

编辑器、游戏和日常保存都无需运行本包。它以现有 `projects/pal`（`contentVersion 23 / SAVE12`）和 `data/extracted` 为输入，更新能从原盘重建的资源。命令名 `migrate:content` 沿用原有调用方式。

## 当前发布模型

[来源读取](src/pal-source-io.ts)和[资源生成](src/pal-content-supply.ts)提供素材、地图、瓦片集、20 家商店和六名原始角色，含四个伤亡回调。角色与商店按稳定编号合并，保留作者新增角色、资源接管和货单修改。

[资源计划](src/pal-resource-plan.ts)只比较上次纯生成结果、工程中的相应数据与本次生成结果。基线包括资源目录、角色、商店、瓦片集、地图索引五份表，以及 `_state.json` 中的摘要。223 张地图按整张比较，仅在基线登记摘要。双方不兼容的修改会停止发布。

启动清单、场景、脚本、技能、敌人、精灵和物品由作者维护。[发布校验](src/pal-current-publication.ts)使用当前工程和合并后的资源检查引用、布局与物品剧情。炼蛊皿和紫金葫芦的配方、奖励与失败提示仍与原始指令核对，漂移时报错，保留作者文件。

## 命令

日常作者工程校验从仓库根运行`pnpm check:content [工程目录]`，不读取原版输入，不生成内容，
不恢复事务或写盘。作者修改继续通过编辑器现有安全保存入口提交，不需要先跑PAL重导。
以下迁移命令仅用于需要从PAL原始源重建资源、地图或其它明确源分区的维护任务：

```bash
# 生成、三方合并和 current 闭包校验；见下方事务恢复边界
pnpm --filter @type-pal/migrate migrate:content

# 发布；提交后在同一进程内复核零差异，不再重复跑一遍完整生成器
pnpm --filter @type-pal/migrate migrate:content --write

# 快速单测 / 含真实 PAL source 的完整相关门禁
pnpm --filter @type-pal/migrate test:fast
pnpm --filter @type-pal/migrate check

# 保留的只读原始地图审计（不翻译剧情脚本）
pnpm --filter @type-pal/migrate audit:maps
```

不带`--write`时不发起新的发布事务，但命令首先恢复已存在的中断事务，因此**不能作为
绝对只读检查**。冲突、当前 schema 错误、未知跨引用或资源闭包失败都会在创建新事务
journal 前停止。`--write`前还会做baseline / project TOCTOU复核；中断后下一次命令先恢复
同一事务。仅需检查作者工程时使用上方`check:content`。

## 写入与恢复

素材按文件物化，出现错误时不承诺整批回滚。随后[写入计划](src/migration-write-plan.ts)将资源表、地图、退役素材和基线交给[事务](src/migration-transaction.ts)。地图正文先于索引。资源目录若有变化，在最后一次写入前核对素材摘要。恢复同样核验目标旧值、暂存文件和前置条件。完成后按相同来源重新规划，新增、删除和冲突都必须为零。

原始脚本转换的退役见[历史任务](../../docs/tasks/archive/done/ARCH-PAL-SUPPLY-1-author-publication-and-import-retirement.md)。旧完整基线与发布器可在[精简前版本](https://github.com/IllegalCreed/type-pal/tree/2c6678e54a150f24d2d5c34d460422595ba8b2a9/packages/migrate)复核。如有旧事务触及作者路径，命令会拒绝恢复，保留现场并在独立副本上用相应版本核查。不要把旧基线放回现行工程。

已完成N3审计的`baselines/script-control-flow/pal-v1.json`已移出工作树；它不是当前输入或门禁。
[固定Git原件](https://github.com/IllegalCreed/type-pal/blob/159cd0e2f8753536800ba4635e896020a897fddc/packages/migrate/baselines/script-control-flow/pal-v1.json)
保留在revision `159cd0e2f8753536800ba4635e896020a897fddc`、同路径，blob为
`ced47b0362df076ef3cc9a1aaf9799bc3ddae824`，原件18,192,092B，SHA-256为
`8be70805697d574da029f291650ca03e5fc0980e3156bc14793f7580977cfbb4`。
需要复核旧审计时，从仓库根恢复到仓外临时目录并核hash：

```bash
audit_restore_dir="$(mktemp -d /tmp/type-pal-n3-audit.XXXXXX)" || exit 1
git show 159cd0e2f8753536800ba4635e896020a897fddc:packages/migrate/baselines/script-control-flow/pal-v1.json > "$audit_restore_dir/pal-v1.json"
shasum -a 256 "$audit_restore_dir/pal-v1.json"
```

恢复只用于历史审计，不授予新的运行或当前产品验收信用；历史counter仍须按后继证据裁定。
当前PAL发布baseline仍在`baselines/pal/`，不能手改或用历史脚本审计数据替代。

## 操作纪律

- 迁移写盘时不要让编辑器同时保存；成功后重载已打开的工程。
- 普通工程写删携带规划时的原始字节hash（新文件为显式不存在），提交前和staging时检查；冲突停止，不把新作者字节重新采样为可覆盖旧值。已发布journal的恢复仍核原previousHash。
- 资源目标与本次临时路径拒绝父链/叶节点/悬空符号链接，写点再次检查；临时文件独占创建，失败只清仍属于本次且路径安全的文件。中途换链时不沿新链清理。
- 上述保护不是跨进程原子CAS或OS级沙箱，最后一次检查到syscall之间仍有外部竞态；单writer纪律不因增加校验而解除。资源物化失败也不承诺整批自动回滚。
- 资源供应缺陷修生成真源，再安全重导；作者脚本改当前工程，不回头修改旧原版转换规则。
- 缺少资源基线时从同版本 Git 恢复 `baselines/pal/`，不要从作者工程反推原始值。
- `migrate` 只做离线资源供应/安全重导：运行时逻辑归 `reforge`，数据模型归 `content`，编辑器归
  `editor`。

当前 PAL 内容导入与发布见 [PAL 内容导入与发布](../../docs/phase2/guides/content-publication.md)。
维护者从 `data/extracted` 重建 reforge engine-chrome 默认 UI 见
[本地开发服务器](../../docs/engineering/guides/dev-servers.md) 的 bake 说明；该命令不写 `projects/pal`。
