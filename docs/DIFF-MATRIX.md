# 家族差异与特性对齐矩阵（DIFF-MATRIX）

| 维度 | 家族基线契约 | 小清胆宝 BiliObsPal (`biliary-obstruction-workbench`) 实现 | 状态 |
| --- | --- | --- | --- |
| 病种与定位 | 跨病种并发症线 CX-013 | 黄疸/胆道梗阻患者工作台（ACG / ESGE / TG18 患者侧边界） | 已对齐 |
| 路由与插件标识 | `/<prefix>` + `/api/<prefix>` | `API_PREFIX = 'biliary-obstruction'` · `PLUGIN_ID = 'biliary-obstruction-main'` · `window.BILI_OBS_APP` | 已对齐 |
| 数据库 Schema | 25 张标准表 · 0 主观判断列 | `biliary_obstruction_workbench.sqlite`（25 张表，零判读列） | 已对齐 |
| 随访指标体系 | 9 大分组 `>= 22` 项指标（含 3 项 `chartMode: 'dots'`） | 9 大分组共 22 项指标，含 `STOOL_URINE_COLOR_GRADE`、`PRURITUS_SLEEP_GRADE`、`DRAIN_PATENCY_GRADE` 3 项离散散点 | 已对齐 |
| 双演示患者档案 | 2 套 5 时间点完整纵向档案 | `profile-a` 吴振华（肝门部胆管癌 PTCD 减黄）、`profile-b` 唐梅英（胰头癌远端梗阻 ERCP 全覆膜金属支架 FCSEMS） | 已对齐 |
| 视觉与交互门禁 | 3D 翻转卡 `backface-visibility: hidden` + 一图秀 `padR >= 168` | 首两项门禁 `check-frontend-syntax.mjs` + `check-css-classes.mjs`（未定义类 `<= 2`） | 已对齐 |
