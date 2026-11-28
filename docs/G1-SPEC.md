# 小清胆宝 BiliObsPal · 黄疸/胆道梗阻患者工作台医学与工程规格（G1-SPEC）

> **工作台定位**：跨病种并发症线 CX-013 黄疸/胆道梗阻（Malignant & Benign Biliary Obstruction / Obstructive Jaundice，`biliary-obstruction-workbench`，**小清胆宝 BiliObsPal**）
> **诚实声明**：**0 患者/家属访谈 · 0 临床审核**。本工作台所含 ACG（美国胃肠病学会）胆道梗阻与肝功异常评估指南、ESGE（欧洲胃肠内镜学会）恶性胆道梗阻内镜引流指南、Tokyo Guidelines（TG18 东京指南）急性胆管炎诊断与严重度分级、NCCN 肝胆胰肿瘤减黄与化疗肝功调量核对窗口（PTCD/ENBD 外引流胆汁量与比色记录、塑料支架/金属支架 SEMS 台账与通畅期提醒、TBIL/DBIL/ALP/GGT 减黄曲线、陶土样便与胆汁淤积性瘙痒睡眠干扰记录、维生素 K 依赖 INR 凝血监测），**仅用于患者与照护者居家引流护理记录、复诊资料归档与医患沟通准备**。
> **患者安全红线**：**如出现寒战高热（体温 `≥38.5℃`）、右上腹剧烈疼痛、黄疸迅速加深（Charcot 夏科三联征），或伴随血压下降/四肢湿冷、嗜睡/意识模糊/胡言乱语（Reynolds 雷诺五联征，警惕急性梗阻性化脓性胆管炎 AOSC 及感染性休克），或 PTCD/ENBD 引流管突然断流、脱出、引流出大量鲜红血液，请立即拨打 120 或就近急诊科救治！本工具不提供在线自诊、不评判手术可切除性、不推荐支架材质或抗肿瘤处方剂量，亦不指导居家自行夹闭或拔除引流管；所有引流管处置与化疗启停均须由主诊肝胆外科、介入科、消化内镜科或肿瘤科医生决定。**

---

## 1. 硬性工程与命名空间契约（供 `@bili-builder` 与 `@bili-auditor` 对齐）

- `API_PREFIX = 'biliary-obstruction'`
- `PLUGIN_ID = 'biliary-obstruction-main'`
- `DB_FILE = 'biliary_obstruction_workbench.sqlite'`
- 前端全局命名空间：`window.BILI_OBS_APP`
- 临床试验粗筛全局导出：`globalThis.TRIAL_MATCH`（同时兼容 `TRIAL_MATCH.score(facts, prefs)` 与 `TRIAL_MATCH.score(TRIAL_MATCH.items(facts, prefs))`）
- 路由入口：`dsh/index.js` 注册 `'/biliary-obstruction'` 与 `'/api/biliary-obstruction'`，`src/client.js` 中 `UI_ENTRY = '/biliary-obstruction/'`（并同步编译 `lib/client.js` 与 `lib/version.js`）
- 门禁首两项：`package.json` 的 `check` 首两项必为 `node scripts/check-frontend-syntax.mjs . && node scripts/check-css-classes.mjs .`
- 数据库规范：25 张标准 SQLite 表，**0 主观判断列**（严禁在任何表出现 `diagnosis`、`riskLevel`、`risk_level`、`severity`、`severityLevel`、`judgment`、`conclusion`、`verdict` 等列）。

---

## 2. 患者侧核心边界与 ACG / ESGE / TG18 临床规范基线

恶性或良性胆道梗阻常见于肝门部胆管癌（Klatskin 瘤）、远端胆管癌、胰头癌、胆囊癌、壶腹周围癌以及胃癌/结直肠癌肝门区淋巴结转移压迫。胆汁排泄受阻不仅导致高胆红素血症、胆盐沉积诱发顽固性皮肤瘙痒、肠道缺乏胆汁出现陶土样便及脂溶性维生素（A/D/E/K）吸收障碍致 INR 延长，更因胆道内高压极易继发细菌逆行感染诱发致命的**急性梗阻性化脓性胆管炎（AOSC）**，且直接阻碍经肝胆排泄抗肿瘤药物（如伊立替康、紫杉类、蒽环类、吉西他滨等）的安全启用。

### 2.1 患者侧五大核心功能边界（「做什么」与「明确不做」）

| 核心维度 | 工作台患者侧客观记录与核对范围（做什么） | 患者安全边界与明确不做（红线） |
|---|---|---|
| **1. Charcot 三联征与 Reynolds 五联征急诊红旗首屏提示** | • 首屏醒目陈列 **Charcot 夏科三联征**（① 寒战高热 `T ≥ 38.0–38.5℃`、② 右上腹或剑突下持续胀痛/绞痛、③ 巩膜皮肤黄染突然加深或茶色尿加重）与 **Reynolds 雷诺五联征**（Charcot 三联征 + ④ 低血压/休克征象 `SBP < 90 mmHg` 或脉搏细速 `≥110 bpm` + ⑤ 精神萎靡/嗜睡/意识模糊）；<br>• 结合 TG18 东京指南客观要素，联动体温 `BODY_TEMP`、白细胞 `WBC`、CRP 与引流管流量骤降事实，提供一键复诊/急诊交接摘要 | • **不在线排除急性胆管炎，不给居家退烧或经验性抗生素处方建议**；<br>• 一旦触发高热寒战或引流骤减红旗，首屏唯一指引为立即携带引流/支架记录卡前往急诊或联系介入/内镜团队解除梗阻 |
| **2. PTCD / ENBD 外引流胆汁量与比色性状台账** | • 逐日记录 **24 小时外引流胆汁总量（`DAILY_BILE_OUTPUT`，mL/24h）**、**引流管体外留置固定刻度（`CATHETER_EXT_LENGTH`，cm）** 及 **引流管通畅度与胆汁比色分级（`DRAIN_PATENCY_GRADE` 0–3 级离散点）**；<br>• 区分正常胆汁（金黄色/墨绿色清亮、`300–800 mL/24h`）与异常性状（浑浊絮状脓性胆汁提示胆道感染；暗红/鲜红血性提示胆道出血；无色透明「白胆汁」提示长期重度梗阻胆管黏液分泌；24h 引流量骤降 `>50%` 或 `<100 mL` 伴腹痛发热提示堵管或脱管） | • **严禁指导患者或家属居家自行使用注射器高压推注冲洗引流管**（高压冲洗极易将胆道细菌推入肝血窦诱发脓毒症休克！）；<br>• **严禁指导患者自行夹闭 PTCD 外引流管**（夹管试验须由主诊医生确认远端跨越梗阻端进入肠道后在医嘱下执行） |
| **3. 胆道支架台账与通畅期提醒（ERCP / 介入支架）** | • 完整登记置入器械类型（**塑料支架 Plastic Stent `7Fr / 8.5Fr / 10Fr`** vs **未覆膜/部分覆膜/全覆膜自膨式金属支架 `SEMS / FCSEMS`**）、解剖跨段（左肝管/右肝管/肝总管/胆总管/十二指肠乳头）、置入日期、支架根数与长度规格；<br>• 基于置入日期自动计算「**已留置天数**」与「**主诊医嘱建议复查/换管窗口倒计时**」（如塑料支架中位通畅期约 90 天/3 个月提醒复查，SEMS 金属支架每 3 个月核对减黄指标防肿瘤长入 Ingrowth 或胆泥堵塞） | • **不预测支架何时堵塞，不推荐选塑料支架还是金属支架**；<br>• 倒计时纯粹基于患者录入的置管日期与医嘱复查周期做日期减法 |
| **4. TBIL / DBIL / ALP / GGT 减黄曲线与抗肿瘤肝功安全窗核对** | • 同屏绘制引流/支架置入前后的 **总胆红素（`TBIL`）、直接胆红素（`DBIL`）、间接胆红素（`IBIL`）** 与 **胆汁淤积酶学（`ALP`、`GGT`、`TBA` 总胆汁酸）** 动态回落曲线；<br>• 陈列主诊医生关注的抗肿瘤启动客观参考线（如 `TBIL ≤ 1.5×ULN [~30 μmol/L]` 或 `≤ 2–3×ULN [40–60 μmol/L]`，以及伊立替康 UGT1A1 胆道排泄对高胆红素的敏感窗口），方便患者复诊时向肿瘤科医生展示减黄斜率 | • **不替患者计算化疗药物具体毫克剂量，不裁定「今日是否可以打化疗」**；<br>• 仅将最新 `TBIL/DBIL/ALT/AST/INR` 客观数值与历史趋势整理成单页交接单供主诊医生决策 |
| **5. 陶土样便比色、胆汁淤积性瘙痒睡眠干扰与维生素 K 凝血防线** | • 通过离散分级散点记录 **粪便陶土色与深茶色尿比色分级（`STOOL_URINE_COLOR_GRADE` 0–3 级）**（反映胆汁是否重新排入十二指肠：由灰白陶土便转为黄褐色成型便是内引流成功或外引流转内引流成功的直观标志）；<br>• 记录 **胆汁淤积性瘙痒 NRS 评分（`PRURITUS_NRS` 0–10 分）与睡眠干扰分级（`PRURITUS_SLEEP_GRADE` 0–3 级）**；<br>• 追踪 **凝血酶原时间 `INR_VALUE` / `PT_SEC`**（梗阻性黄疸肠道缺胆盐致维生素 K 吸收障碍引起 INR 延长，PTCD/ERCP 有创操作前及抗凝/靶向期间必查）与 **白蛋白 `ALB` / 肌酐 `SERUM_CREATININE`**（防范高胆红素胆汁管型肾病与大量外引流脱水致肾前性肾损伤） | • **不推荐考来烯胺（消胆胺）、熊去氧胆酸、利福平或纳曲酮等止痒处方药**；<br>• 居家护理仅提示温水洗浴、避免碱性肥皂与抓破皮肤继发感染，并将瘙痒与睡眠干扰等级原原本本反馈给主诊医生 |

---

## 3. 九大随访指标分组架构（共 22 项指标，含 3 项 `chartMode: 'dots'` 离散散点）

> **工程映射说明（供 `@bili-builder` 实现 `METRIC_GROUPS` 与 `METRIC_DEFS`）**：
> - Builder 必须在 `prototypes/v0.1/demo-data.js`、`public/app.js` 与 `lib/db.mjs` 中完整实现下方 **9 大分组（22 项指标）**。
> - 为保证一图秀右侧末端标签零重叠（`padR >= 168`）并同时展示连续曲线（`chartMode: 'curve'`）与离散散点（`chartMode: 'dots'`），下方明确定义 3 项 **`chartMode: 'dots'`** 离散分级指标：
>   1. **组 3 `STOOL_URINE_COLOR_GRADE`**（粪便陶土样与尿色比色分级，0–3 级）
>   2. **组 4 `DRAIN_PATENCY_GRADE`**（引流管/支架通畅度与胆汁性状分级，0–3 级）
>   3. **组 6 `PRURITUS_SLEEP_GRADE`**（胆汁淤积瘙痒与睡眠干扰分级，0–3 级）

### 3.1 九大随访指标分组总览表

| 分组序号 | 分组 Key (`category`) | 分组中文名称 (`catTitle`) | 核心指标键 (`key`) | 指标中文名 (`title`) | 英文缩写 | 单位 | 参考范围 / 临床客观阈值说明 | 图表模式 (`chartMode`) |
|---:|---|---|---|---|---|---|---|---|
| **组 1** | `bilirubin_decompression` | 胆红素减黄动力学核心 | `TBIL`<br>`DBIL`<br>`IBIL` | 血清总胆红素（减黄主轴）<br>血清直接胆红素（结合胆红素）<br>血清间接胆红素（非结合胆红素） | TBIL<br>DBIL<br>IBIL | `μmol/L`<br>`μmol/L`<br>`μmol/L` | **TBIL**：正常 `3.4–20.5 μmol/L`（`>34.2 μmol/L` 显性巩膜黄染；`<30–50 μmol/L` 为多数系统抗肿瘤治疗启动核对窗；`>171 μmol/L` 为重度黄疸）；**DBIL**：正常 `0.0–6.8 μmol/L`（梗阻性黄疸特征为 `DBIL/TBIL > 50%–70%`）；**IBIL**：正常 `3.4–13.7 μmol/L` | `curve` |
| **组 2** | `cholestasis_enzymes` | 胆汁淤积酶学与胆汁酸谱 | `ALP`<br>`GGT`<br>`TBA` | 血清碱性磷酸酶<br>γ-谷氨酰转移酶<br>血清总胆汁酸（瘙痒致病介质） | ALP<br>GGT<br>TBA | `U/L`<br>`U/L`<br>`μmol/L` | **ALP**：正常 `45–125 U/L`（胆管受压早期常先于胆红素升高 `>3×ULN`）；**GGT**：正常 `10–60 U/L`（与 ALP 同步升高确认胆源性淤积）；**TBA**：正常 `0.0–10.0 μmol/L`（梗阻期常 `>50–150 μmol/L`，胆盐沉积于皮下神经末梢引发顽固性瘙痒） | `curve` |
| **组 3** | `stool_urine_acholic` | 陶土样便与尿色胆汁排泄轴 | `STOOL_URINE_COLOR_GRADE`<br>`URINE_BILIRUBIN_SCORE` | 粪便陶土样与深茶色尿比色分级<br>尿液胆红素定性折算等级 | Stool/Urine Color<br>U-BIL | `级` (0–3)<br>`分` (0–4) | **`STOOL_URINE_COLOR_GRADE`（离散 0–3 级）**：`0 级` = **正常黄褐色便 + 淡黄清亮尿**（胆汁正常排入十二指肠）· `1 级` = **浅黄色便 + 深黄色尿**（胆道部分排泄或减黄恢复期）· `2 级` = **灰黄色/浅灰便 + 浓茶色尿**（显著胆道排泄受阻）· `3 级` = **典型灰白陶土样便（Acholic Stool）+ 酱油/深浓茶色尿**（完全性胆道梗阻，肠道无胆素原）；**`URINE_BILIRUBIN_SCORE`**：`0 分` (-) ~ `4 分` (++++) | **`dots`（`STOOL_URINE_COLOR_GRADE` 离散散点）**<br>`curve`（`URINE_BILIRUBIN_SCORE`） |
| **组 4** | `ptcd_enbd_drainage` | PTCD/ENBD 引流胆汁与支架通畅 | `DAILY_BILE_OUTPUT`<br>`CATHETER_EXT_LENGTH`<br>`DRAIN_PATENCY_GRADE` | 24 小时外引流胆汁总量<br>外引流管体外固定露出长度<br>引流管/支架通畅度与胆汁性状分级 | Bile Output<br>Ext Length<br>Drain Patency | `mL/24h`<br>`cm`<br>`级` (0–3) | **24h 胆汁引流量**：外引流期正常 `300–800 mL/24h`（内引流/金属支架置入或夹管转内引流后为 `0 mL/24h`；外引流期若单日骤降 `>50%` 或 `<100 mL` 警惕折管/胆泥堵管，若 `>1000–1200 mL` 警惕水电解质丢失与低钠酸中毒）；**体外露出长度**：每次换药核对与置管基线差值 `<0.5 cm`（伸长 `≥2 cm` 警惕滑脱）；**`DRAIN_PATENCY_GRADE`（离散 0–3 级）**：`0 级` = **引流/支架完全通畅**（金黄/墨绿清亮胆汁，流速顺畅）· `1 级` = **轻度胆泥沉积/流速减慢**（可见少量胆砂絮状物，重力引流仍通）· `2 级` = **半堵管/引流量骤减 >50%**（胆泥团块/扭曲致引流不畅，伴轻度腹胀或黄疸回升，需回院低压冲洗/调整）· `3 级` = **完全堵管/脱管/脓血性胆汁（急诊红旗）**（断流、大量鲜血或浓稠脓性胆汁，须即刻急诊干预） | `curve`（`DAILY_BILE_OUTPUT` / `CATHETER_EXT_LENGTH`）<br>**`dots`（`DRAIN_PATENCY_GRADE` 离散散点）** |
| **组 5** | `cholangitis_charcot_flags` | 急性胆管炎与 Charcot 感染防线 | `BODY_TEMP`<br>`WBC`<br>`CRP` | 每日最高体温（Charcot 发热项）<br>外周血白细胞计数（TG18 炎症项）<br>超敏 C-反应蛋白 | Temp<br>WBC<br>CRP | `℃`<br>`×10⁹/L`<br>`mg/L` | **体温（`BODY_TEMP`）**：正常 `36.0–37.2 ℃`（**`≥38.0 ℃` 伴寒战为 TG18 急性胆管炎全身炎症核心项**）；**WBC**：正常 `4.0–10.0 ×10⁹/L`（TG18 胆管炎阈值 `<4.0` 或 `>10.0 ×10⁹/L`，`>12.0–15.0` 提示化脓性感染）；**CRP**：正常 `<10.0 mg/L`（急性胆管炎常陡升至 `>50–150 mg/L`） | `curve` |
| **组 6** | `pruritus_sleep_qol` | 胆汁淤积性瘙痒与睡眠干扰 | `PRURITUS_NRS`<br>`PRURITUS_SLEEP_GRADE` | 皮肤瘙痒峰值数字评分（0–10）<br>瘙痒睡眠干扰与抓痕临床分级 | Pruritus NRS<br>Pruritus Grade | `分` (0–10)<br>`级` (0–3) | **瘙痒 NRS（`0–10 分`）**：`0 分` 无瘙痒，`1–3 分` 轻度，`4–6 分` 中度，`7–10 分` 剧烈难忍（常以手掌、足底及夜间被窝受热时最重）；**`PRURITUS_SLEEP_GRADE`（离散 0–3 级）**：`0 级` = **无瘙痒，睡眠安稳** · `1 级` = **轻度偶发瘙痒**（日间偶痒，无皮肤抓痕，不干扰夜间入睡）· `2 级` = **中度持续瘙痒伴夜间觉醒**（皮肤散在抓痕/血痂，每晚因痒醒来 `1–2 次`，需外用润肤冷敷或药物干预）· `3 级` = **重度顽固性瘙痒致彻夜难眠**（全身弥漫血痂/苔藓样变，夜间无法入睡，唯有有效胆道减黄引流可根本缓解） | `curve`（`PRURITUS_NRS`）<br>**`dots`（`PRURITUS_SLEEP_GRADE` 离散散点）** |
| **组 7** | `hepatocyte_transaminases` | 肝细胞损伤转氨酶谱 | `ALT`<br>`AST` | 丙氨酸氨基转移酶<br>天冬氨酸氨基转移酶 | ALT<br>AST | `U/L`<br>`U/L` | **ALT**：正常 `7–40 U/L`；**AST**：正常 `13–35 U/L`。胆道高压引起胆汁酸对肝细胞膜的洗涤毒性（胆汁性肝炎），减黄通畅后 ALT/AST 随胆道减压同步回落；同时是抗肿瘤药物 DILI 监测基线 | `curve` |
| **组 8** | `vitamin_k_coagulation` | 维生素 K 依赖凝血与操作防线 | `INR_VALUE`<br>`PT_SEC` | 凝血酶原时间国际标准化比值<br>凝血酶原时间 | INR<br>PT | `比值`<br>`s` | **INR**：正常 `0.85–1.15`；**PT**：正常 `11.0–14.5 s`。**临床防线**：梗阻性黄疸时胆盐无法入肠，导致脂溶性**维生素 K 吸收障碍**，肝脏合成凝血因子 II、VII、IX、X 减少致 **INR `>1.3–1.5`**；在行 PTCD 穿刺、ERCP 乳头括约肌切开（EST）或换管前必须核对 INR（若 `INR > 1.5` 需遵医嘱肌注或静滴维生素 K1 纠正，严防穿刺道肝被膜下大出血或乳头切开大出血！） | `curve` |
| **组 9** | `synthetic_nutrition_renal` | 肝脏合成营养与胆汁肾病防线 | `ALB`<br>`SERUM_CREATININE` | 血清白蛋白（Child-Pugh 合成项）<br>血清肌酐（胆汁性肾病与脱水防线） | ALB<br>SCr | `g/L`<br>`μmol/L` | **ALB**：正常 `40.0–55.0 g/L`（`<30–35 g/L` 提示肝合成下降与脂肪吸收不良，易伴腹水与穿刺口渗液）；**血清肌酐（SCr）**：正常 `44–106 μmol/L`（重度黄疸 `TBIL > 200 μmol/L` 叠加外引流胆汁丢失液体不足时，极易发生**胆汁管型肾病 Cholemic Nephrosis** 或肾前性 AKI；TG18 将 `SCr > 176.8 μmol/L` 列为 III 级重症胆管炎器官功能障碍核心判据） | `curve` |

---

## 4. 双演示患者档案与 5 点纵向随访完整数据（供 SQLite 种子与 `demo-data.js` 落地）

### 4.1 档案 A：`profile-a` · 吴振华（65 岁男性 · 肝门部胆管癌 Klatskin 瘤 Bismuth IIIa 型 · 双侧 PTCD 外引流减黄 → 一过性胆泥半堵管低压冲洗恢复 → 转化内引流金属支架 + TOPAZ-1 度伐利尤单抗联合 GC 化疗）

- **临床背景与首诊基线（`2026-06-10`）**：
  - 因「进行性全身皮肤巩膜深黄染 3 周、灰白陶土样大便、浓茶色尿伴全身剧烈瘙痒彻夜难眠」就诊。MRCP 及上腹部增强 CT 示肝门部左右肝管汇合部及右肝管占位（**肝门部胆管癌 Klatskin 瘤，Bismuth-Corlette IIIa 型**）伴双侧肝内胆管重度扩张。
  - 首诊化验：`TBIL 318.0 μmol/L`、`DBIL 256.0 μmol/L`（`DBIL/TBIL = 80.5%`）、`IBIL 62.0 μmol/L`；`ALP 685 U/L`、`GGT 840 U/L`、`TBA 142.0 μmol/L`；大便呈典型灰白陶土色（**`STOOL_URINE_COLOR_GRADE = 3 级`**，尿胆红素 `4 分`）；瘙痒 `PRURITUS_NRS = 8 分`（**`PRURITUS_SLEEP_GRADE = 3 级`** 重度彻夜难眠）；因肠道缺乏胆盐致维生素 K 吸收障碍，**`INR_VALUE = 1.52`**、`PT_SEC = 18.2 s`。
  - **首次减黄干预**：先予维生素 K1 `10 mg` 肌注连续 3 天将 `INR` 纠正至 `<1.20` 后，于介入科行超声联合 DSA 引导下**右前叶+左肝管双通路 PTCD 经皮肝穿刺胆道外引流术（8.5Fr 猪尾外引流管，体外固定刻度 `CATHETER_EXT_LENGTH = 15.0 cm`）**，首日引流出墨绿色至金黄色胆汁 **`520 mL/24h`**（**`DRAIN_PATENCY_GRADE = 0 级`** 通畅），同时指导每日餐时口服胰酶肠溶胶囊并补充水电解质。
- **5 个标准随访时间点（`2026-06-10` → `2026-07-08` → `2026-08-12` → `2026-10-08` → `2026-11-18`）全量 22 项指标数据**：
  1. **`2026-06-10`（重度梗阻性黄疸首诊 & PTCD 置管首日）**：
     - 组 1：`TBIL = 318.0` · `DBIL = 256.0` · `IBIL = 62.0`
     - 组 2：`ALP = 685` · `GGT = 840` · `TBA = 142.0`
     - 组 3：`STOOL_URINE_COLOR_GRADE = 3`（典型陶土样灰白便+深浓茶色尿）· `URINE_BILIRUBIN_SCORE = 4`
     - 组 4：`DAILY_BILE_OUTPUT = 520` · `CATHETER_EXT_LENGTH = 15.0` · `DRAIN_PATENCY_GRADE = 0`（PTCD 刚置入引流通畅）
     - 组 5：`BODY_TEMP = 36.8` · `WBC = 7.6` · `CRP = 14.5`
     - 组 6：`PRURITUS_NRS = 8` · `PRURITUS_SLEEP_GRADE = 3`（重度瘙痒彻夜难眠）
     - 组 7：`ALT = 186` · `AST = 164`
     - 组 8：`INR_VALUE = 1.52`（维生素 K 缺乏延长）· `PT_SEC = 18.2`
     - 组 9：`ALB = 33.5` · `SERUM_CREATININE = 108.0`
  2. **`2026-07-08`（PTCD 外引流满 4 周 · 减黄降幅 >80% 达标启动 TOPAZ-1 度伐利尤单抗 + GC 化疗窗口）**：
     - 组 1：`TBIL = 58.0`（降至 `<3×ULN` 化疗安全启动窗口）· `DBIL = 44.0` · `IBIL = 14.0`
     - 组 2：`ALP = 310` · `GGT = 365` · `TBA = 38.5`
     - 组 3：`STOOL_URINE_COLOR_GRADE = 1`（部分胆汁经跨越端入肠，大便转为浅黄色）· `URINE_BILIRUBIN_SCORE = 1`
     - 组 4：`DAILY_BILE_OUTPUT = 480` · `CATHETER_EXT_LENGTH = 15.0` · `DRAIN_PATENCY_GRADE = 0`
     - 组 5：`BODY_TEMP = 36.6` · `WBC = 6.2` · `CRP = 6.8`
     - 组 6：`PRURITUS_NRS = 2` · `PRURITUS_SLEEP_GRADE = 1`（瘙痒显著缓解，可安睡 6 小时）
     - 组 7：`ALT = 64` · `AST = 58`
     - 组 8：`INR_VALUE = 1.08`（补充维生素 K1 后完全恢复正常）· `PT_SEC = 13.0`
     - 组 9：`ALB = 36.8` · `SERUM_CREATININE = 84.0`
  3. **`2026-08-12`（置管第 9 周 · 突发胆泥絮状物半堵管致引流量骤降至 160 mL + 低热 38.2℃ 轻度胆管炎预警，当日回院介入科低压冲洗换管）**：
     - 组 1：`TBIL = 82.0`（因半堵管较前轻度反跳）· `DBIL = 65.0` · `IBIL = 17.0`
     - 组 2：`ALP = 355` · `GGT = 410` · `TBA = 52.0`
     - 组 3：`STOOL_URINE_COLOR_GRADE = 2`（尿色再次加深）· `URINE_BILIRUBIN_SCORE = 2`
     - 组 4：`DAILY_BILE_OUTPUT = 160`（**24h 引流量较平日 480 mL 骤降 67%！**）· `CATHETER_EXT_LENGTH = 15.5` · `DRAIN_PATENCY_GRADE = 2`（**2 级半堵管，管腔内见胆泥絮状物，严禁居家自行推注，即刻回介入科行 DSA 下导丝疏通与更换 10Fr 内外引流管**）
     - 组 5：`BODY_TEMP = 38.2`（触发 Charcot 低热预警）· `WBC = 11.8` · `CRP = 46.0`
     - 组 6：`PRURITUS_NRS = 4` · `PRURITUS_SLEEP_GRADE = 2`
     - 组 7：`ALT = 88` · `AST = 76`
     - 组 8：`INR_VALUE = 1.12` · `PT_SEC = 13.5`
     - 组 9：`ALB = 36.0` · `SERUM_CREATININE = 88.0`
  4. **`2026-10-08`（更换 10Fr 内外引流管并夹闭外引流袋实现全内引流满 8 周 · 肿瘤缩小 PR）**：
     - 组 1：`TBIL = 26.4` · `DBIL = 17.8` · `IBIL = 8.6`
     - 组 2：`ALP = 168` · `GGT = 142` · `TBA = 14.2`
     - 组 3：`STOOL_URINE_COLOR_GRADE = 0`（胆汁全量经内外引流管排入十二指肠，大便完全恢复正常黄褐色！）· `URINE_BILIRUBIN_SCORE = 0`
     - 组 4：`DAILY_BILE_OUTPUT = 390`（试夹管前日测量值，夹管转内引流后畅通无腹胀发热）· `CATHETER_EXT_LENGTH = 15.0` · `DRAIN_PATENCY_GRADE = 0`
     - 组 5：`BODY_TEMP = 36.5` · `WBC = 5.8` · `CRP = 4.2`
     - 组 6：`PRURITUS_NRS = 1` · `PRURITUS_SLEEP_GRADE = 0`（无睡眠干扰）
     - 组 7：`ALT = 36` · `AST = 34`
     - 组 8：`INR_VALUE = 1.04` · `PT_SEC = 12.6`
     - 组 9：`ALB = 39.5` · `SERUM_CREATININE = 78.0`
  5. **`2026-11-18`（随访满 5.5 个月 · 置入双侧肝门部金属支架 SEMS 并拔除外引流管 · 无管化生存）**：
     - 组 1：`TBIL = 19.2`（完全恢复 `<20.5 μmol/L` 正常范围！）· `DBIL = 11.4` · `IBIL = 7.8`
     - 组 2：`ALP = 122` · `GGT = 86` · `TBA = 8.4`
     - 组 3：`STOOL_URINE_COLOR_GRADE = 0` · `URINE_BILIRUBIN_SCORE = 0`
     - 组 4：`DAILY_BILE_OUTPUT = 360`（拔除外引流管前最后一次 24h 计量，现 SEMS 内引流完全通畅）· `CATHETER_EXT_LENGTH = 15.0` · `DRAIN_PATENCY_GRADE = 0`
     - 组 5：`BODY_TEMP = 36.5` · `WBC = 5.4` · `CRP = 3.1`
     - 组 6：`PRURITUS_NRS = 0` · `PRURITUS_SLEEP_GRADE = 0`
     - 组 7：`ALT = 28` · `AST = 26`
     - 组 8：`INR_VALUE = 1.01` · `PT_SEC = 12.2`
     - 组 9：`ALB = 41.8` · `SERUM_CREATININE = 75.0`

---

### 4.2 档案 B：`profile-b` · 唐梅英（58 岁女性 · 胰头导管腺癌 cT3N1M0 压迫胆总管远端 · ERCP 下 ENBD 鼻胆管过渡 5 天后置入全覆膜金属支架 FCSEMS 10mm×6cm · 减黄至 TBIL <1.5×ULN 安全启动含伊立替康 mFOLFIRINOX 新辅助化疗）

- **临床背景与首诊基线（`2026-06-16`）**：
  - 因「无痛性皮肤巩膜黄染 10 天、小便浓茶色、大便浅灰黄色伴皮肤中度瘙痒」就诊。胰腺薄层增强 CT 示胰头部 `3.2 cm` 低强化肿块压迫侵犯胆总管胰腺段，上游胆总管扩张至 `16 mm`（**远端恶性胆道梗阻 Distal Malignant Biliary Obstruction, DMBO**）。
  - 首诊化验：`TBIL 196.0 μmol/L`、`DBIL 154.0 μmol/L`、`IBIL 42.0 μmol/L`；`ALP 540 U/L`、`GGT 680 U/L`、`TBA 96.0 μmol/L`；大便灰黄色伴浓茶色尿（**`STOOL_URINE_COLOR_GRADE = 2 级`**）；瘙痒 `PRURITUS_NRS = 6 分`（**`PRURITUS_SLEEP_GRADE = 2 级`**）。
  - **减黄与抗肿瘤药物肝功窗口核对**：肿瘤内科计划行 **mFOLFIRINOX（奥沙利铂 + 伊立替康 + 亚叶酸钙 + 5-FU）** 新辅助转化化疗。鉴于**伊立替康（Irinotecan）活性代谢产物 SN-38 必须经肝脏 UGT1A1 葡萄糖醛酸化后通过胆汁排泄**，若 `TBIL > 1.5–2.0×ULN` 时盲目给药会导致 SN-38 蓄积引发致命性 4 级粒细胞缺乏与重度迟发性腹泻！消化内镜科遂遵循 ESGE 指南，先行 **ERCP 经内镜鼻胆管引流（ENBD 7Fr，首周引流 `460 mL/24h`）联合胆道刷检病理确诊后，于第 5 天同台置入胆总管全覆膜自膨式金属支架（FCSEMS `10 mm × 60 mm`）**。置入后 3 周 `TBIL` 迅速降至 `28.4 μmol/L`（`<1.5×ULN`），安全启动 mFOLFIRINOX 新辅助化疗！
- **5 个标准随访时间点（`2026-06-16` → `2026-07-14` → `2026-08-18` → `2026-10-14` → `2026-11-20`）全量 22 项指标数据**：
  1. **`2026-06-16`（远端胆总管梗阻首诊 & ERCP-ENBD 引流过渡期）**：
     - 组 1：`TBIL = 196.0` · `DBIL = 154.0` · `IBIL = 42.0`
     - 组 2：`ALP = 540` · `GGT = 680` · `TBA = 96.0`
     - 组 3：`STOOL_URINE_COLOR_GRADE = 2` · `URINE_BILIRUBIN_SCORE = 3`
     - 组 4：`DAILY_BILE_OUTPUT = 460`（ENBD 鼻胆管过渡期 24h 引流量）· `CATHETER_EXT_LENGTH = 55.0`（鼻孔外固定刻度）· `DRAIN_PATENCY_GRADE = 0`
     - 组 5：`BODY_TEMP = 37.0` · `WBC = 6.9` · `CRP = 11.2`
     - 组 6：`PRURITUS_NRS = 6` · `PRURITUS_SLEEP_GRADE = 2`
     - 组 7：`ALT = 142` · `AST = 118`
     - 组 8：`INR_VALUE = 1.24` · `PT_SEC = 15.0`
     - 组 9：`ALB = 37.2` · `SERUM_CREATININE = 68.0`
  2. **`2026-07-14`（胆总管全覆膜金属支架 FCSEMS 置入满 3.5 周 · TBIL 降至 28.4 μmol/L <1.5×ULN 安全启动 mFOLFIRINOX 新辅助化疗 C1）**：
     - 组 1：`TBIL = 28.4`（达标 `<1.5×ULN`，伊立替康安全给药！）· `DBIL = 19.2` · `IBIL = 9.2`
     - 组 2：`ALP = 215` · `GGT = 240` · `TBA = 22.0`
     - 组 3：`STOOL_URINE_COLOR_GRADE = 0`（FCSEMS 大口径内引流，大便完全恢复黄褐色）· `URINE_BILIRUBIN_SCORE = 1`
     - 组 4：`DAILY_BILE_OUTPUT = 420`（内引流支架等效日排泄通畅参考 / ENBD 拔除前基线）· `CATHETER_EXT_LENGTH = 55.0` · `DRAIN_PATENCY_GRADE = 0`
     - 组 5：`BODY_TEMP = 36.6` · `WBC = 5.6` · `CRP = 5.4`
     - 组 6：`PRURITUS_NRS = 1` · `PRURITUS_SLEEP_GRADE = 0`
     - 组 7：`ALT = 52` · `AST = 44`
     - 组 8：`INR_VALUE = 1.05` · `PT_SEC = 12.8`
     - 组 9：`ALB = 38.6` · `SERUM_CREATININE = 64.0`
  3. **`2026-08-18`（FCSEMS 置入满 2 个月 · mFOLFIRINOX C3 周期复查，肝功完全正常）**：
     - 组 1：`TBIL = 17.6`（恢复正常范围 `<20.5 μmol/L`）· `DBIL = 10.2` · `IBIL = 7.4`
     - 组 2：`ALP = 136` · `GGT = 112` · `TBA = 11.5`
     - 组 3：`STOOL_URINE_COLOR_GRADE = 0` · `URINE_BILIRUBIN_SCORE = 0`
     - 组 4：`DAILY_BILE_OUTPUT = 410` · `CATHETER_EXT_LENGTH = 55.0` · `DRAIN_PATENCY_GRADE = 0`
     - 组 5：`BODY_TEMP = 36.5` · `WBC = 5.1` · `CRP = 3.8`
     - 组 6：`PRURITUS_NRS = 0` · `PRURITUS_SLEEP_GRADE = 0`
     - 组 7：`ALT = 34` · `AST = 30`
     - 组 8：`INR_VALUE = 1.02` · `PT_SEC = 12.3`
     - 组 9：`ALB = 39.8` · `SERUM_CREATININE = 63.0`
  4. **`2026-10-14`（FCSEMS 置入满 4 个月通畅期核对 · 跨越传统塑料支架 3 个月堵管期依然完全通畅）**：
     - 组 1：`TBIL = 15.0` · `DBIL = 8.4` · `IBIL = 6.6`
     - 组 2：`ALP = 108` · `GGT = 64` · `TBA = 7.8`
     - 组 3：`STOOL_URINE_COLOR_GRADE = 0` · `URINE_BILIRUBIN_SCORE = 0`
     - 组 4：`DAILY_BILE_OUTPUT = 400` · `CATHETER_EXT_LENGTH = 55.0` · `DRAIN_PATENCY_GRADE = 0`
     - 组 5：`BODY_TEMP = 36.6` · `WBC = 5.3` · `CRP = 2.9`
     - 组 6：`PRURITUS_NRS = 0` · `PRURITUS_SLEEP_GRADE = 0`
     - 组 7：`ALT = 26` · `AST = 24`
     - 组 8：`INR_VALUE = 1.00` · `PT_SEC = 12.0`
     - 组 9：`ALB = 41.0` · `SERUM_CREATININE = 62.0`
  5. **`2026-11-20`（FCSEMS 置入满 5 个月 · 新辅助化疗 8 周期完成评估胰十二指肠切除术 Whipple 围术期准备）**：
     - 组 1：`TBIL = 14.2` · `DBIL = 7.8` · `IBIL = 6.4`
     - 组 2：`ALP = 96` · `GGT = 48` · `TBA = 6.2`
     - 组 3：`STOOL_URINE_COLOR_GRADE = 0` · `URINE_BILIRUBIN_SCORE = 0`
     - 组 4：`DAILY_BILE_OUTPUT = 400` · `CATHETER_EXT_LENGTH = 55.0` · `DRAIN_PATENCY_GRADE = 0`
     - 组 5：`BODY_TEMP = 36.5` · `WBC = 5.5` · `CRP = 2.4`
     - 组 6：`PRURITUS_NRS = 0` · `PRURITUS_SLEEP_GRADE = 0`
     - 组 7：`ALT = 23` · `AST = 22`
     - 组 8：`INR_VALUE = 0.99` · `PT_SEC = 11.8`
     - 组 9：`ALB = 42.4` · `SERUM_CREATININE = 61.0`

---

## 5. 胆道梗阻减黄与抗肿瘤协同方案库（供 `treatment_courses` 与治疗泳道使用）

| 方案类别 (`courseKind`) | 代表性方案名称 | 适用人群与临床场景 | 核心操作/给药要点与时序 | 关键随访与患者居家护理重点 |
|---|---|---|---|---|
| `ptcd_external_internal_drainage` | **超声/DSA 引导下经皮肝穿刺胆道引流术（PTCD：8.5Fr/10Fr 外引流或跨越梗阻端内外引流）** | • **肝门部胆管癌（Bismuth III/IV 型）、肝内胆管癌或胃肠术后解剖改变（Roux-en-Y / 毕 II 式）无法行 ERCP 的高位胆道梗阻首选**；<br>• ERCP 插管失败或需双侧肝叶分别精准引流者 | • 超声引导穿刺扩张胆管，置入 `8.5Fr–10Fr` 多侧孔猪尾引流管；<br>• 急性高胆红素期先行**纯外引流**迅速降低胆道压力；待水肿消退、导丝跨越肿瘤狭窄段进入十二指肠后，可置入**内外引流管**并在确认远端通畅后逐步试夹外引流袋转内引流 | • **每日定时清空引流袋记录 24h 胆汁量与颜色**，核对体外固定刻度防滑脱；<br>• 引流袋位置必须**低于右季肋区穿刺口平面**防胆汁逆流感染；<br>• 长期大量外引流（`>600 mL/d`）者需按医嘱补充水电解质及脂溶性维生素 K1 |
| `ercp_enbd_plastic_sems_stent` | **经内镜逆行胰胆管造影（ERCP）下鼻胆管引流（ENBD）与胆道塑料支架（7–10Fr）/ 全覆膜金属支架（FCSEMS）置入术** | • **胰头癌、远端胆管癌、壶腹癌或胆总管结石所致中低位（远端）胆道梗阻首选内镜一线减黄方案（ESGE 指南）** | • **塑料支架（Plastic Stent `8.5Fr / 10Fr`）**：口径较小，**中位通畅期约 3 个月（90 天）**，需定期按 3 个月周期预约内镜更换防胆泥堵塞诱发胆管炎；<br>• **自膨式金属支架（SEMS / 全覆膜 FCSEMS `10 mm`）**：展开直径达 `10 mm`（相当于 `30Fr`），中位通畅期显著延长（`6–12 个月`），适合新辅助化疗期及姑息长期减黄 | • ERCP 术后 24h 禁食并监测血清淀粉酶及上腹痛（防范 ERCP 术后胰腺炎 PEP）；<br>• 建立**支架台账卡片**（记录材质、规格、置入日期与 90 天复查提醒）；<br>• 一旦出现发热寒战或大便复现灰白、尿色变深，提示支架胆泥淤积或肿瘤长入，需及时返院内镜清理或套叠置管 |
| `eus_bd_cds_hgs_drainage` | **超声内镜引导下胆道引流术（EUS-BD：EUS-CDS 胆总管十二指肠吻合 / EUS-HGS 肝胃吻合支架置入）** | • ERCP 经乳头插管失败、十二指肠球部/降部肿瘤浸润狭窄无法进镜，且患者希望避免体表携带 PTCD 外引流袋的恶性胆道梗阻患者 | • 在超声内镜（EUS）实时引导下经胃壁穿刺左肝内胆管（**EUS-HGS**）或经十二指肠球部穿刺扩张胆总管（**EUS-CDS**），置入双蘑菇头金属支架（LAMS）或覆膜金属支架建立内引流通道 | • 属于内引流无需携带体外引流袋；<br>• 术后 1–2 周内重点观察有无腹膜刺激征（防范支架移位或胆汁漏），定期监测 `TBIL/DBIL/ALP` 曲线确认内引流通畅 |
| `acute_cholangitis_tg18_bundle` | **急性胆管炎（TG18 东京指南 Grade I/II/III）急诊胆道减压与抗感染集束化治疗** | • 胆道梗阻或带管/带支架期间突发 **Charcot 三联征（发热寒战 + 黄疸加深 + 右上腹痛）或 Reynolds 五联征** 的患者 | • **核心救治铁律：「抗感染 + 早期急诊胆道引流减压（ENBD / PTCD / 支架疏通）双管齐下」**；<br>• 采集血培养及胆汁细菌培养+药敏，经验性覆盖革兰阴性杆菌（大肠埃希菌、肺炎克雷伯菌）及肠球菌/厌氧菌（如哌拉西林他唑巴坦、头孢哌酮舒巴坦或美罗培南），并在 24h 内解除胆道梗阻高压 | • 胆道高压未解除前，单纯静脉输注抗生素极难渗入胆汁且无法阻止细菌逆流入血；<br>• 居家一旦出现寒战体温 `≥38.5℃` 伴引流不畅，必须立即急诊就医，严禁自行服用退热药掩盖病情 |
| `chemo_hepatic_bilirubin_window` | **减黄达标后抗肿瘤系统治疗启动与肝功胆红素窗口核对方案（TOPAZ-1 / mFOLFIRINOX / 吉西他滨+顺铂）** | • 恶性胆道梗阻经 PTCD 或 ERCP 支架减黄后，准备启动或恢复系统化疗、免疫检查点抑制剂或靶向治疗的肝胆胰肿瘤患者 | • **胆道癌一线（TOPAZ-1 / KEYNOTE-966）**：度伐利尤单抗（或帕博利珠单抗）+ 吉西他滨 + 顺铂（通常要求减黄至 **`TBIL ≤ 1.5–2.0×ULN`**，部分顺铂方案在充分引流下可放宽至 `≤3.0×ULN`）；<br>• **含伊立替康方案（mFOLFIRINOX / NALIRIFOX）**：因 SN-38 经胆汁排泄，**严格要求 `TBIL ≤ 1.5×ULN`（`~30 μmol/L`）**；若 `TBIL 1.5–3.0×ULN` 需由主诊医生评估大幅减量或暂缓使用伊立替康 | • 每周期化疗前必查 **减黄四项（`TBIL`、`DBIL`、`ALP`、`GGT`）+ 转氨酶（`ALT`、`AST`）+ 凝血 `INR`**；<br>• 若化疗期间 `TBIL` 突升，须优先通过超声/MRCP 鉴别是「支架/引流管堵塞（机械性）」还是「药物性肝损伤/免疫性肝炎（肝细胞性）」 |

---

## 6. 六项真实胆道梗阻与减黄临床试验快照与粗筛规则（供 `trial-match.js` 对齐）

### 6.1 六项代表性临床试验快照

| 序号 | NCT 编号 | 中文标题与英文原题 | 适应症 (`conditions`) | 干预方案 (`interventions`) | 分期与类型 | 中国中心 |
|---:|---|---|---|---|---|---|
| **1** | `NCT03875235` | **度伐利尤单抗（Durvalumab）联合吉西他滨与顺铂（GC）用于晚期胆道癌（含肝门部/远端胆管癌及胆囊癌经胆道引流减黄达标患者）一线治疗的随机双盲 III 期研究（TOPAZ-1 研究）**<br>*Durvalumab or Placebo in Combination With Gemcitabine/Cisplatin in Patients With First-Line Advanced Biliary Tract Cancer (TOPAZ-1)* | `Advanced Biliary Tract Cancer`、`Hilar and Distal Cholangiocarcinoma`、`Resolved Biliary Obstruction` | `Durvalumab + Gemcitabine + Cisplatin` vs `Placebo + Gemcitabine + Cisplatin` | `PHASE3` · `INTERVENTIONAL` | **含中国多中心** (`hasChinaSite: true`) |
| **2** | `NCT03101982` | **超声内镜引导下胆道引流术（EUS-BD / EUS-CDS 覆膜金属支架）对比经内镜逆行胰胆管造影（ERCP-SEMS）用于远端恶性胆道梗阻（胰头癌/远端胆管癌）一线减黄的多中心随机对照临床研究（DRA-MBO / ELEMENT）**<br>*Endoscopic Ultrasound-Guided Biliary Drainage (EUS-BD) Versus ERCP With Self-Expandable Metal Stent (SEMS) for Primary Drainage of Distal Malignant Biliary Obstruction* | `Distal Malignant Biliary Obstruction`、`Obstructive Jaundice`、`Pancreatic Head Cancer` | `EUS-Guided ChoIedochoduodenostomy (EUS-CDS with LAMS/SEMS)` vs `ERCP Transpapillary SEMS` | `PHASE3` · `INTERVENTIONAL` | **含亚太及中国内镜中心** (`hasChinaSite: true`) |
| **3** | `NCT02460432` | **经皮肝穿刺胆道引流（PTCD）对比内镜下逆行胆道支架引流（ERCP）用于可切除及交界可切除肝门部胆管癌（Klatskin 瘤 Bismuth II–IV 型）术前减黄安全性与胆管炎发生率的随机对照研究**<br>*Percutaneous Transhepatic Biliary Drainage (PTCD) Versus Endoscopic Biliary Drainage (EBD) for Preoperative Decompression in Hilar Cholangiocarcinoma* | `Hilar Cholangiocarcinoma (Klatskin Tumor)`、`Malignant Hilar Biliary Obstruction`、`Acute Cholangitis` | `Percutaneous Transhepatic Cholangial Drainage (PTCD)` vs `Endoscopic Nasobiliary Drainage (ENBD) / Plastic Stent` | `PHASE3` · `INTERVENTIONAL` | 国际多中心 (`hasChinaSite: false`) |
| **4** | `NCT04215705` | **胆道腔内射频消融（Endobiliary RFA）联合自膨式金属支架（SEMS）对比单纯金属支架置入延长不可切除恶性胆道梗阻支架通畅期与预防支架再梗阻的中国多中心随机对照 III 期研究**<br>*Endobiliary Radiofrequency Ablation (RFA) Plus Self-Expandable Metal Stent Versus Metal Stent Alone for Malignant Biliary Obstruction: A Multicenter Randomized Trial* | `Unresectable Malignant Biliary Obstruction`、`Stent Patency`、`Cholangiocarcinoma and Pancreatic Cancer` | `Endobiliary RFA + Self-Expandable Metal Stent (SEMS)` vs `SEMS Placement Alone` | `PHASE3` · `INTERVENTIONAL` | **中国多中心** (`hasChinaSite: true`) |
| **5** | `NCT03524508` | **回肠胆汁酸转运体（IBAT）抑制剂 Linerixibat / Maralixibat 用于胆汁淤积性肝病与胆道梗阻相关性中重度顽固性皮肤瘙痒（Cholestatic Pruritus）及改善夜间睡眠干扰的随机对照临床研究**<br>*A Randomized Controlled Trial of Ileal Bile Acid Transporter (IBAT) Inhibitor for Cholestatic Pruritus and Sleep Interference* | `Cholestatic Pruritus`、`Biliary Cholestasis`、`Pruritus Sleep Interference` | `IBAT Inhibitor (Linerixibat / Maralixibat)` vs `Placebo` | `PHASE3` · `INTERVENTIONAL` | **含中国合作中心** (`hasChinaSite: true`) |
| **6** | `NCT04982107` | **恶性胆道梗阻（MBO）行 PTCD 或 ERCP 胆道支架置入患者减黄动力学（TBIL/DBIL 半衰斜率）、急性胆管炎（Charcot 三联征）复发预警及对系统抗肿瘤化疗启动时机的多中心前瞻性真实世界队列研究**<br>*Prospective Real-World Registry of Biliary Decompression Kinetics (TBIL/DBIL), Stent Patency, and Acute Cholangitis in Malignant Biliary Obstruction* | `Malignant Biliary Obstruction`、`PTCD and ERCP Stent Patency`、`Bilirubin Decompression Kinetics` | `Prospective Longitudinal Monitoring of TBIL/DBIL, Daily Bile Output, and Stent Patency` | `OBSERVATIONAL` · `PROSPECTIVE` | **中国多中心** (`hasChinaSite: true`) |
