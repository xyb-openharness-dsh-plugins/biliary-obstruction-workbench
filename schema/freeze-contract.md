# Schema 冻结契约（小清胆宝 BiliObsPal · 黄疸/胆道梗阻 · CX-013）

- 冻结迁移文件：`schema/0001_initial.sql`
- 全量镜像文件：`schema/schema.sql`
- SHA-256：`41ad3485650e6ce9540ae1f3517b1a387adc5d8e65b1d8b9bebc6e8339b71e7f`
- 冻结日期：`2026-11-28`

## 不可变契约

1. `0001_initial.sql` 冻结后禁止原地修改，后续变更只能新增 `0002_*.sql` 增量迁移。
2. `schema/schema.sql` 必须与 `schema/0001_initial.sql` 保持逐字节一致。
3. 全库 25 张表严禁出现任何主观判断类、分期推算类、危险度推算类或入选资格类列名；梗阻解剖部位、Bismuth 分型、Charcot/Reynolds 体征、PTCD/ENBD/ERCP 引流及支架预期通畅期仅原话照录。
4. 所有私密敏感表均带 `is_private` 字段（`feelings_logs` 缺省为 `1`），看板摘要 / 复诊导出 / AI 对话上下文三出口共享 `lib/privacy.mjs` 强制隔离。
