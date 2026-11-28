/* 黄疸/胆道梗阻患者工作台（小清胆宝 BiliObsPal · CX-013）规范化数据模型（schema.sql / 0001_initial）
 *
 * 家族四条契约：
 *   1. 看法恒不为结论（viewpoints 只是患者/家属视角记录，无 is_conclusion 列）；
 *   2. 显式 null ≠ 0：未知日期、缺失测量值一律 NULL，不用空串或 0 冒充；
 *   3. 更正只新增版本，不覆盖（事实表带 ver 与 superseded_by，历史行保留）；
 *   4. 事实四层不合并（原始文件 / 导入候选 / 核对事实 / 指标观测分表存放）。
 *
 * 胆道梗阻与胆管炎数据层红线（0 主观判断列）：
 *   A. 全库不设任何主观判断类、分期推算类、危险度推算类或入选资格类列名；
 *   B. 梗阻病因定位、Bismuth 分型、Charcot/Reynolds 体征、PTCD/ENBD/ERCP 支架方式仅原话照录，工作台绝不推算；
 *   C. 9 大分组 23 项核心指标（含 STOOL_URINE_COLOR_GRADE / PRURITUS_SLEEP_GRADE / DRAIN_PATENCY_GRADE 离散散点）仅存客观测量值与自带参考区间；
 *   D. 临床试验匹配仅存核对项数（matched_count / checked_count / unknown_count），pct 读时计算；
 *   E. 私密记录三出口隔离：所有含隐私敏感风险的表均设 is_private（feelings_logs 缺省为 1），
 *      读模型看板摘要 / 复诊导出 / AI 上下文三出口共用同一 filterPublicRecords() 强制排除 is_private=1。
 */

PRAGMA foreign_keys = ON;

/* ---------- 一、档案与页面目录（4） ---------- */

CREATE TABLE IF NOT EXISTS subjects (
  profile_key   TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  age_years     INTEGER,
  meta          TEXT,            -- 侧栏第二行（如 肝门部胆管狭窄 · PTCD外引流减黄→塑料支架）
  headline      TEXT,            -- 看板顶部客观事实摘要
  anchor_date   TEXT,            -- 引流/减黄或支架置入锚点（YYYY-MM-DD，无则 NULL）
  anchor_label  TEXT,            -- 如「PTCD 经皮肝穿刺外引流起点」「ERCP 金属支架置入起点」
  action_plan   TEXT,            -- 医生行动计划【原话照录】，界面不生成；无则 NULL
  dash_keys     TEXT,            -- JSON 数组：看板快捷卡键序
  created_on    TEXT,
  is_demo       INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS section_titles (
  profile_key TEXT NOT NULL REFERENCES subjects(profile_key),
  key         TEXT NOT NULL,
  title       TEXT NOT NULL,
  ord         INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (profile_key, key)
);

CREATE TABLE IF NOT EXISTS metric_defs (
  key           TEXT PRIMARY KEY,
  title         TEXT NOT NULL,
  category      TEXT NOT NULL,   -- 9大随访分组 key
  unit          TEXT NOT NULL,
  decimals      INTEGER NOT NULL DEFAULT 1,
  chart_mode    TEXT NOT NULL DEFAULT 'curve', -- curve（连续曲线） / dots（离散散点，不连折线）
  change_mode   TEXT NOT NULL DEFAULT 'pct',   -- pct / abs
  color         TEXT NOT NULL,
  ctcae_term    TEXT,            -- 关联 CTCAE / ACG / ESGE 条目，无则 NULL
  note          TEXT,
  ord           INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS metric_group_titles (
  profile_key TEXT NOT NULL REFERENCES subjects(profile_key),
  category    TEXT NOT NULL,
  title       TEXT NOT NULL,
  ord         INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (profile_key, category)
);

/* ---------- 二、核心化验与监测指标（1） ---------- */

CREATE TABLE IF NOT EXISTS lab_results (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  metric_key    TEXT NOT NULL REFERENCES metric_defs(key),
  measured_on   TEXT,            -- YYYY-MM-DD，未知则 NULL
  care_phase    TEXT,            -- 梗阻初诊基线 / 引流减黄第2周 / 支架置入期 / 减黄达标维持期
  value         REAL,            -- 数值型测量值
  value_text    TEXT,            -- 补充文本
  unit          TEXT,
  ref_low       REAL,            -- 报告自带参考下限
  ref_high      REAL,            -- 报告自带参考上限
  method        TEXT,            -- 生化酶法 / 血常规 / 凝血 / 患者定量比色自录 / MRCP
  org           TEXT,            -- 检验/影像机构或「患者自录」
  report_id     TEXT,
  is_private    INTEGER NOT NULL DEFAULT 0,
  note          TEXT,
  ver           INTEGER NOT NULL DEFAULT 1,
  superseded_by INTEGER
);

/* ---------- 三、黄疸与胆道梗阻专属临床实体（7） ---------- */

/* 1. 胆道梗阻病因、解剖位置、MRCP/ERCP/PTCD 与支架方案原话照录 */
CREATE TABLE IF NOT EXISTS biliary_diagnosis (
  id                     INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key            TEXT NOT NULL REFERENCES subjects(profile_key),
  specimen_date          TEXT,            -- 首诊 MRCP / CT / 超声确诊日期
  obstruction_site_text  TEXT NOT NULL,   -- 受累胆道解剖部位与 Bismuth/远近端原话
  etiology_verbatim_text TEXT NOT NULL,   -- 原发病因与梗阻性质病历原话（工作台绝不推算）
  drainage_mode_text     TEXT,            -- 当前减黄路径（PTCD / ENBD / ERCP 塑料或金属支架）原话
  imaging_mrcp_text      TEXT,            -- MRCP / 增强 CT / EUS 胆管扩张与截断征原话
  cholangitis_hist_text  TEXT,            -- 既往胆管炎发作或胆汁培养菌株药敏原话
  oncology_plan_text     TEXT,            -- 减黄后待衔接或同步进行的抗肿瘤/外科治疗方案原话
  stent_plan_text        TEXT,            -- 支架类型、规格与预期通畅/更换评估周期原话
  diagnosis_org          TEXT,
  report_ref             TEXT,
  is_private             INTEGER NOT NULL DEFAULT 0,
  ver                    INTEGER NOT NULL DEFAULT 1,
  superseded_by          INTEGER,
  created_on             TEXT
);

/* 2. 减黄曲线节点与影像/胆汁引流里程碑评估记录 */
CREATE TABLE IF NOT EXISTS imaging_drain_assessments (
  id                     INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key            TEXT NOT NULL REFERENCES subjects(profile_key),
  assessed_on            TEXT NOT NULL,
  timepoint_label        TEXT NOT NULL,   -- baseline / week_2 / week_5 / stent_switch / followup
  tbil_umol              REAL,            -- 总胆红素 TBIL（μmol/L）
  dbil_umol              REAL,            -- 直接胆红素 DBIL（μmol/L）
  bile_daily_ml          REAL,            -- 当日胆汁引流量（mL/d，无外引流则 NULL）
  drain_patency_grade    INTEGER,         -- 引流/支架通畅度分级（0–3 离散节点）
  stool_urine_color_grade INTEGER,        -- 陶土便与深茶尿分级（0–3 离散节点）
  imaging_note_verbatim  TEXT,            -- 超声/CT/MRCP 肝内外胆管扩张复查原话
  report_note_verbatim   TEXT,            -- 消化内镜/介入科报告原话照录
  lab_org                TEXT,
  note                   TEXT,
  is_private             INTEGER NOT NULL DEFAULT 0,
  ver                    INTEGER NOT NULL DEFAULT 1,
  superseded_by          INTEGER,
  created_on             TEXT
);

/* 3. PTCD / ENBD 引流、ERCP 胆道支架置入与胆管炎抗感染治疗历程 */
CREATE TABLE IF NOT EXISTS treatment_courses (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key      TEXT NOT NULL REFERENCES subjects(profile_key),
  course_kind      TEXT NOT NULL,     -- ptcd_external_drain / enbd_nasobiliary_drain / ercp_plastic_stent / ercp_sems_metal_stent / cholangitis_anti_infect / other
  title            TEXT NOT NULL,     -- 简短标签（用于一图秀泳道）
  regimen_text     TEXT,              -- 完整操作或处置方案原话
  start_date       TEXT NOT NULL,
  end_date         TEXT,              -- NULL 表示进行中
  stent_count      INTEGER,           -- 支架或引流管数量
  cycle_count      INTEGER,           -- 维护/更换次数或天数备注
  cumulative_note  TEXT,              -- 规格型号、冲洗方案与通畅期提示
  status_text      TEXT,              -- 已完成 / 进行中 / 计划中 / 拔管转支架
  org              TEXT,
  note             TEXT,
  is_private       INTEGER NOT NULL DEFAULT 0,
  ver              INTEGER NOT NULL DEFAULT 1,
  superseded_by    INTEGER,
  created_on       TEXT
);

/* 4. PTCD / ENBD 外引流胆汁量、比色、导管长度与冲洗专护日志 */
CREATE TABLE IF NOT EXISTS drain_output_logs (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key           TEXT NOT NULL REFERENCES subjects(profile_key),
  logged_on             TEXT NOT NULL,
  drain_route           TEXT,            -- PTCD 右侧 / PTCD 左侧 / ENBD 鼻胆管
  bile_daily_ml         REAL,            -- 24 小时胆汁引流量（mL）
  bile_color_text       TEXT,            -- 金黄清亮 / 深绿 / 浑浊絮状 / 血性 / 无引流
  drain_patency_grade   INTEGER,         -- 引流/支架通畅度分级（0–3 离散节点）
  tube_external_len_cm  REAL,            -- 导管外露固定长度（cm，防脱管核对）
  flush_action_note     TEXT,            -- 生理盐水冲洗通畅情况与医嘱原话
  dressing_skin_note    TEXT,            -- 穿刺口敷料干燥与胆汁渗漏皮肤护理情况
  org                   TEXT,
  note                  TEXT,
  is_private            INTEGER NOT NULL DEFAULT 0,
  ver                   INTEGER NOT NULL DEFAULT 1,
  superseded_by         INTEGER
);

/* 5. Charcot 三联征 / Reynolds 五联征急诊红旗与胆管炎体征监护日志 */
CREATE TABLE IF NOT EXISTS cholangitis_redflag_logs (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key           TEXT NOT NULL REFERENCES subjects(profile_key),
  logged_on             TEXT NOT NULL,
  body_temp_c           REAL,            -- 最高体温（℃）
  chills_rigor_flag     INTEGER,         -- 寒战记录（0 无 / 1 有）
  ruq_pain_flag         INTEGER,         -- 右上腹疼痛记录（0 无 / 1 有）
  wbc_val               REAL,            -- 白细胞计数（×10⁹/L）
  crp_val               REAL,            -- CRP（mg/L）
  pct_val               REAL,            -- 降钙素原 PCT（ng/mL）
  sbp_mmhg              REAL,            -- 收缩压（mmHg，警惕低血压休克）
  mental_status_note    TEXT,            -- 意识状态观察记录（清醒 / 嗜睡烦躁等原话）
  redflag_action_note   TEXT,            -- 急诊处置、血培养与抗感染医嘱原话
  org                   TEXT,
  note                  TEXT,
  is_private            INTEGER NOT NULL DEFAULT 0,
  ver                   INTEGER NOT NULL DEFAULT 1,
  superseded_by         INTEGER
);

/* 6. 胆道支架台账（塑料 PS / 自膨金属 SEMS）与通畅期到期提醒 */
CREATE TABLE IF NOT EXISTS stent_registry_logs (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key           TEXT NOT NULL REFERENCES subjects(profile_key),
  placed_on             TEXT NOT NULL,
  stent_type            TEXT NOT NULL,   -- 塑料支架 PS / 全覆膜金属支架 FCSEMS / 未覆膜金属支架 USEMS / PTCD导管
  stent_spec_text       TEXT,            -- 规格型号（如 8.5Fr×12cm 双支架 / 10×60mm FCSEMS）
  expected_patency_days INTEGER,         -- 医生交代预期通畅/评估天数（如 90 / 180）
  planned_review_on     TEXT,            -- 约定复查或评估更换日期
  drain_patency_grade   INTEGER,         -- 当前通畅度分级（0–3 离散节点）
  removal_exchange_note TEXT,            -- 支架拔除/更换/再干预医嘱原话
  org                   TEXT,
  note                  TEXT,
  is_private            INTEGER NOT NULL DEFAULT 0,
  ver                   INTEGER NOT NULL DEFAULT 1,
  superseded_by         INTEGER
);

/* 7. 陶土样便/尿色、皮肤瘙痒睡眠干扰、维生素 K 与营养吸收日志 */
CREATE TABLE IF NOT EXISTS symptom_nutrition_logs (
  id                      INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key             TEXT NOT NULL REFERENCES subjects(profile_key),
  logged_on               TEXT NOT NULL,
  stool_urine_color_grade INTEGER,       -- 陶土便/深茶尿客观分级（0–3 离散节点）
  pruritus_sleep_grade    INTEGER,       -- 瘙痒与睡眠干扰分级（0–3 离散节点）
  pruritus_vas            REAL,          -- 皮肤瘙痒 VAS 自评（0–10 分）
  body_weight_kg          REAL,          -- 体重（kg）
  vitk_inr_note           TEXT,          -- 维生素 K1 补充与 INR 凝血核对原话
  nutrition_care_note     TEXT,          -- 低脂高蛋白饮食、胰酶/考来烯胺与皮肤保湿护理记录
  note                    TEXT,
  is_private              INTEGER NOT NULL DEFAULT 0,
  ver                     INTEGER NOT NULL DEFAULT 1,
  superseded_by           INTEGER
);

/* ---------- 四、私密感受、复诊准备与临床试验（4） ---------- */

CREATE TABLE IF NOT EXISTS feelings_logs (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  kind          TEXT NOT NULL,   -- feel / pruritus_distress / drain_burden / family
  noted_on      TEXT NOT NULL,
  topic         TEXT,            -- 带着引流袋出门顾虑 / 彻夜皮肤瘙痒焦虑 / 减黄等待期心情
  body          TEXT NOT NULL,
  author        TEXT,            -- 患者 / 家属
  is_private    INTEGER NOT NULL DEFAULT 1,
  ver           INTEGER NOT NULL DEFAULT 1,
  superseded_by INTEGER
);

CREATE TABLE IF NOT EXISTS visit_prep_items (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key         TEXT NOT NULL REFERENCES subjects(profile_key),
  item_kind           TEXT NOT NULL, -- question / checklist / reminder
  content             TEXT NOT NULL,
  source_ref          TEXT,          -- 来源说明（如 TBIL 减黄斜率 / 支架到期评估 / PTCD 冲洗）
  selected_for_export INTEGER NOT NULL DEFAULT 1,
  added_on            TEXT,
  answered_on         TEXT,          -- NULL = 待问
  is_private          INTEGER NOT NULL DEFAULT 0,
  ver                 INTEGER NOT NULL DEFAULT 1,
  superseded_by       INTEGER
);

CREATE TABLE IF NOT EXISTS trials_matches (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key       TEXT NOT NULL REFERENCES subjects(profile_key),
  nct_id            TEXT NOT NULL,
  record_id         TEXT NOT NULL,
  snapshot_date     TEXT NOT NULL,
  tier_label        TEXT NOT NULL, -- 字段都对得上 / 部分对得上 / 需补充信息 / 硬性条件不满足
  matched_count     INTEGER NOT NULL DEFAULT 0,
  checked_count     INTEGER NOT NULL DEFAULT 0,
  unknown_count     INTEGER NOT NULL DEFAULT 0,
  evidence_json     TEXT,
  status_note       TEXT NOT NULL DEFAULT '登记状态，未核实',
  is_saved          INTEGER NOT NULL DEFAULT 0,
  user_track_state  TEXT,          -- 在跟 / 准备问 / 已归档
  saved_on          TEXT,
  note              TEXT,
  UNIQUE (profile_key, nct_id)
);

CREATE TABLE IF NOT EXISTS viewpoints (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  scope         TEXT,
  body          TEXT NOT NULL,
  author        TEXT,
  is_private    INTEGER NOT NULL DEFAULT 0,
  ver           INTEGER NOT NULL DEFAULT 1,
  superseded_by INTEGER
);

/* ---------- 五、资料档案、用药、医院与导入闭环（9） ---------- */

CREATE TABLE IF NOT EXISTS reports (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  report_key    TEXT,
  title         TEXT NOT NULL,
  kind          TEXT,            -- MRCP / 增强 CT / ERCP 造影 / 肝功胆红素 / 胆汁培养
  reported_on   TEXT,
  source_state  TEXT,            -- 原件已登记 / 官方入口 / 未取得原件 / 仅题录
  key_finding   TEXT,            -- 报告原话摘录
  is_private    INTEGER NOT NULL DEFAULT 0,
  ver           INTEGER NOT NULL DEFAULT 1,
  superseded_by INTEGER,
  created_on    TEXT
);

CREATE TABLE IF NOT EXISTS hospitals (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  name          TEXT NOT NULL,
  dept          TEXT,
  contact       TEXT,
  ver           INTEGER NOT NULL DEFAULT 1,
  superseded_by INTEGER,
  created_on    TEXT
);

CREATE TABLE IF NOT EXISTS documents (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  name          TEXT NOT NULL,
  doc_type      TEXT,
  doc_date      TEXT,
  state         TEXT,            -- 已登记 / 已核对 / 待核对
  file_path     TEXT,
  is_private    INTEGER NOT NULL DEFAULT 0,
  created_on    TEXT
);

CREATE TABLE IF NOT EXISTS meds (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  name          TEXT NOT NULL,
  schedule_text TEXT,            -- 处方医嘱原文照录
  since_on      TEXT,
  note          TEXT,
  is_private    INTEGER NOT NULL DEFAULT 0,
  ver           INTEGER NOT NULL DEFAULT 1,
  superseded_by INTEGER
);

CREATE TABLE IF NOT EXISTS profile_facts (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  fact_key      TEXT NOT NULL,
  fact_value    TEXT NOT NULL,
  fact_date     TEXT,
  is_private    INTEGER NOT NULL DEFAULT 0,
  ver           INTEGER NOT NULL DEFAULT 1,
  superseded_by INTEGER,
  UNIQUE (profile_key, fact_key, ver)
);

CREATE TABLE IF NOT EXISTS import_batches (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  imported_on   TEXT,
  source_desc   TEXT,
  status        TEXT             -- pending / partial / done / failed
);

CREATE TABLE IF NOT EXISTS import_candidates (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  batch_id      INTEGER NOT NULL REFERENCES import_batches(id),
  target_table  TEXT NOT NULL,
  payload       TEXT NOT NULL,
  in_use        INTEGER NOT NULL DEFAULT 0,
  is_private    INTEGER NOT NULL DEFAULT 0,
  review_note   TEXT
);

CREATE TABLE IF NOT EXISTS import_conflicts (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  batch_id      INTEGER NOT NULL REFERENCES import_batches(id),
  candidate_id  INTEGER REFERENCES import_candidates(id),
  conflict_kind TEXT,            -- duplicate / unit_mismatch / method_mismatch
  detail        TEXT,
  resolved_on   TEXT
);

CREATE TABLE IF NOT EXISTS app_setting (
  key        TEXT PRIMARY KEY,
  value      TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

/* ---------- 六、查询索引 ---------- */

CREATE INDEX IF NOT EXISTS idx_lab_profile_metric ON lab_results(profile_key, metric_key, measured_on);
CREATE INDEX IF NOT EXISTS idx_biliary_diagnosis_profile ON biliary_diagnosis(profile_key, specimen_date);
CREATE INDEX IF NOT EXISTS idx_imaging_drain_profile ON imaging_drain_assessments(profile_key, assessed_on);
CREATE INDEX IF NOT EXISTS idx_treatments_profile ON treatment_courses(profile_key, start_date);
CREATE INDEX IF NOT EXISTS idx_drain_output_profile ON drain_output_logs(profile_key, logged_on);
CREATE INDEX IF NOT EXISTS idx_cholangitis_redflag_profile ON cholangitis_redflag_logs(profile_key, logged_on);
CREATE INDEX IF NOT EXISTS idx_stent_registry_profile ON stent_registry_logs(profile_key, placed_on);
CREATE INDEX IF NOT EXISTS idx_symptom_nutrition_profile ON symptom_nutrition_logs(profile_key, logged_on);
CREATE INDEX IF NOT EXISTS idx_feelings_profile ON feelings_logs(profile_key, noted_on, is_private);
CREATE INDEX IF NOT EXISTS idx_visits_profile ON visit_prep_items(profile_key, added_on);
CREATE INDEX IF NOT EXISTS idx_trials_profile ON trials_matches(profile_key, is_saved);
