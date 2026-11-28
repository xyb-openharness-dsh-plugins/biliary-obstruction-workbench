# 开发强约束清单（DEV-REQUIREMENTS-2026-11-28）

1. **患者安全边界（ACG / ESGE / TG18）**：首屏醒目提示 Charcot 三联征与 Reynolds 五联征急诊红旗；只做 PTCD/ENBD 外引流胆汁量与比色记录、胆道支架台账与通畅期提醒、TBIL/DBIL/ALP/GGT 减黄曲线、陶土样便与胆汁淤积性瘙痒睡眠干扰记录；严禁推荐抗肿瘤处方剂量或指导居家自行高压冲管/夹管（由 `node scripts/check-wording.mjs .` 验证）。
2. **双门禁前置**：`package.json` 的 `check` 首两项固定为 `node scripts/check-frontend-syntax.mjs . && node scripts/check-css-classes.mjs .`（未定义 CSS 类 `<= 2`）。
3. **25 张表零判读列**：SQLite schema 保持 25 张标准表，0 主观判断列（由 `node scripts/check-schema-words.mjs .` 验证）。
4. **9 组 22 项指标与 3 项离散点**：包含 `STOOL_URINE_COLOR_GRADE`、`PRURITUS_SLEEP_GRADE`、`DRAIN_PATENCY_GRADE` 3 项 `chartMode: 'dots'` 离散分级指标，一图秀右侧内边距 `padR >= 168`。
5. **前任病种零残留**：全仓扫描无底本残留（由 `node scripts/check-derivative-leftovers.mjs .` 验证）。
