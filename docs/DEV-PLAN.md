# 开发计划（DEV-PLAN）

- **项目**：`@xyb-community/biliary-obstruction-workbench`（小清胆宝 BiliObsPal · CX-013 黄疸/胆道梗阻患者工作台）
- **目标**：完成 M1–M6 全周期连续开发，交付符合 ACG / ESGE / TG18 胆道梗阻与急性胆管炎患者侧边界、可直接安装至 DSH Desktop 的生产级工作台插件。

## 核心工程契约

- `API_PREFIX = 'biliary-obstruction'`
- `PLUGIN_ID = 'biliary-obstruction-main'`
- `DB_FILE = 'biliary_obstruction_workbench.sqlite'`
- `window.BILI_OBS_APP`
- 9 大随访指标分组（22 项指标，含 `STOOL_URINE_COLOR_GRADE`、`PRURITUS_SLEEP_GRADE`、`DRAIN_PATENCY_GRADE` 3 项 `chartMode: 'dots'` 离散分级指标）
- 双演示患者画像：**吴振华**（65 岁男，肝门部胆管癌 Klatskin 瘤 Bismuth IIIa 型，PTCD 双通路外引流减黄 → 胆泥半堵管冲洗换管 → 内引流支架 + TOPAZ-1 方案）、**唐梅英**（58 岁女，胰头癌远端胆总管梗阻，ERCP-ENBD 过渡 + 全覆膜金属支架 FCSEMS 减黄达标启动 mFOLFIRINOX 新辅助化疗）

## 里程碑规划

| 阶段 | 核心交付 | 验收门禁 |
| --- | --- | --- |
| **M1** | 医学调研、ACG/ESGE/TG18 患者侧边界定义、`docs/G1-SPEC.md`、`README.md` 疾病概要四段、`docs/DEV-PLAN.md` | `README.md` 疾病概要四段齐全，趋势段零禁止词 |
| **M2** | `prototypes/index.html` 与 `prototypes/v0.1/` 双栏高颜值原型（吴振华 / 唐梅英双档案、Charcot/Reynolds 急诊红旗首屏、PTCD/ENBD 引流与支架台账、3D 翻转卡 `backface-visibility: hidden`、一图秀 `padR >= 168` 与 3 项离散点、`primer` 疾病概要整页） | `check-frontend-syntax.mjs`、`check-css-classes.mjs` 未定义类 `<= 2`（目标 `0`）、`check-derivative-leftovers.mjs` 0 命中 |
| **M3** | `schema/0001_initial.sql` 与 `schema/schema.sql`（25 张标准 SQLite 表，0 主观判读列）及 `schema/freeze-contract.md` | `check-schema-words.mjs` 通过、25 张表零判读列 |
| **M4** | 胆道梗阻与减黄 6 项代表性临床试验快照与 `trial-match.js`（`globalThis.TRIAL_MATCH` 双签名兼容 + 健康志愿者硬性排除） | `check-trial-chain.mjs`、`check-trial-matching.mjs` 全部 PASS |
| **M5** | `dsh/` 与 `lib/` 服务端 SQLite 种子、API 路由（`/biliary-obstruction` 与 `/api/biliary-obstruction`）、`public/` 定点移植、16 项单元与集成测试 | `npm test` (16/16 PASS) 与 `npm run check` (25/25 PASS) 全部绿灯 |
| **M6** | Playwright 实渲截图（`docs/shots/01-dashboard-overview.png`、`02-metrics-cards-flip.png`、`03-timeline-chart.png`）与视觉肉眼验收 | 3D 翻转卡无正反透叠/镜像、一图秀右侧标签零截断 |
