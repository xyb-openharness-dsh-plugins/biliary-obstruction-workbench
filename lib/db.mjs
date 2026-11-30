/**
 * 小清胆宝 BiliObsPal · 真实 SQLite 持久化层（对应 schema/schema.sql & 0001_initial.sql）
 *
 * 硬约束：
 *  1. 迁移只增不改（schema/00*.sql 按编号执行并记录 sha256 账本）；
 *  2. 裸 SELECT 一律 ORDER BY rowid 保证读序确定；
 *  3. 演示种子直接同源读取 public/demo-data.js（开发态回退 prototypes/v0.1/demo-data.js），杜绝两套数据漂移；
 *  4. 三出口私密隔离走 lib/privacy.mjs 的 filterPublicRecords / stripPrivateFromBootstrap；
 *  5. 全部事实写入支持版本字段 ver，新建真实档案写 is_demo = 0 与 A/B 演示档案并存。
 */
import { DatabaseSync } from 'node:sqlite'
import { readFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runInNewContext } from 'node:vm'
import { filterPublicRecords, stripPrivateFromBootstrap, countPrivateRecords } from './privacy.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
export const ROOT_DIR = join(HERE, '..')
export const SCHEMA_DIR = join(ROOT_DIR, 'schema')

export function migrationFiles(dir = SCHEMA_DIR) {
  if (!existsSync(dir)) return []
  return readdirSync(dir).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort()
}

export function sha256(text) {
  return createHash('sha256').update(text).digest('hex')
}

export function openStore(file) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true })
  const db = new DatabaseSync(file)
  db.exec('PRAGMA foreign_keys = ON;')
  db.exec('PRAGMA journal_mode = WAL;')
  migrate(db)
  return db
}

export function migrate(db, dir = SCHEMA_DIR) {
  db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    migration TEXT PRIMARY KEY,
    sha256 TEXT NOT NULL,
    applied_at TEXT NOT NULL DEFAULT (datetime('now'))
  );`)
  const applied = new Set(
    db.prepare('SELECT migration FROM schema_migrations ORDER BY rowid').all().map((r) => r.migration),
  )
  const files = migrationFiles(dir)
  let ran = 0
  for (const f of files) {
    if (applied.has(f)) continue
    const sql = readFileSync(join(dir, f), 'utf8')
    db.exec('BEGIN')
    try {
      db.exec(sql)
      db.prepare('INSERT INTO schema_migrations (migration, sha256) VALUES (?,?)').run(f, sha256(sql))
      db.exec('COMMIT')
      ran += 1
    } catch (error) {
      db.exec('ROLLBACK')
      throw new Error(`迁移 ${f} 失败：${error.message}`)
    }
  }
  return { ran, total: files.length }
}

export function closeStore(db) {
  try { db?.close?.() } catch { /* 已关闭 */ }
}

export function tableNames(db) {
  return db.prepare(`SELECT name FROM sqlite_master WHERE type='table'
    AND name NOT LIKE 'sqlite_%' AND name <> 'schema_migrations' ORDER BY name`).all().map((r) => r.name)
}

let _cachedSeed = null
export function loadDemoSeed() {
  if (_cachedSeed) return _cachedSeed
  const cands = [
    join(ROOT_DIR, 'public', 'demo-data.js'),
    join(ROOT_DIR, 'prototypes', 'v0.1', 'demo-data.js'),
  ]
  const file = cands.find((p) => existsSync(p))
  if (!file) throw new Error('找不到 demo-data.js（既无 public/ 也无 prototypes/v0.1/）')
  const code = readFileSync(file, 'utf8')
  const sandbox = { window: {} }
  sandbox.globalThis = sandbox.window
  runInNewContext(code, sandbox, { filename: file })
  if (!sandbox.window.DEMO_DATA) throw new Error('demo-data.js 未导出 DEMO_DATA')
  _cachedSeed = sandbox.window.DEMO_DATA
  return _cachedSeed
}

export function hasDemoData(db) {
  const row = db.prepare('SELECT COUNT(*) AS n FROM subjects WHERE is_demo = 1').get()
  return Number(row?.n || 0) > 0
}

const CHILD_TABLES = [
  'lab_results', 'biliary_diagnosis', 'imaging_drain_assessments', 'treatment_courses',
  'drain_output_logs', 'cholangitis_redflag_logs', 'stent_registry_logs',
  'symptom_nutrition_logs', 'feelings_logs', 'visit_prep_items', 'trials_matches',
  'viewpoints', 'reports', 'hospitals', 'documents', 'meds', 'profile_facts',
  'section_titles', 'metric_group_titles',
]

export const DEFAULT_METRIC_GROUPS = [
  { key: 'bilirubin_reduction', title: '1. 胆红素减黄核心曲线' },
  { key: 'cholestasis_enzymes', title: '2. 胆汁淤积与肝细胞酶谱' },
  { key: 'drainage_output_patency', title: '3. PTCD/ENBD 引流量与支架通畅度' },
  { key: 'cholangitis_infection', title: '4. 胆管炎红旗体温与炎症指标' },
  { key: 'stool_urine_color', title: '5. 陶土样便与深茶色尿观察' },
  { key: 'pruritus_sleep', title: '6. 胆汁淤积瘙痒与睡眠干扰' },
  { key: 'coagulation_vitk', title: '7. 维生素 K 吸收与凝血安全' },
  { key: 'nutrition_hepatic_synth', title: '8. 肝合成功能与营养储备' },
  { key: 'renal_tumor_markers', title: '9. 肾功水化与肿瘤标志物参考' },
]

export function seedDemoData(db, { force = false } = {}) {
  if (!force && hasDemoData(db)) {
    const n = db.prepare('SELECT COUNT(*) AS n FROM subjects').get().n
    return { skipped: true, profiles: Number(n) }
  }
  const seed = loadDemoSeed()
  db.exec('BEGIN')
  try {
    if (force) {
      const demoKeys = db.prepare('SELECT profile_key FROM subjects WHERE is_demo = 1 ORDER BY rowid').all().map((r) => r.profile_key)
      for (const k of demoKeys) {
        for (const t of CHILD_TABLES) db.prepare(`DELETE FROM ${t} WHERE profile_key = ?`).run(k)
        db.prepare('DELETE FROM subjects WHERE profile_key = ?').run(k)
      }
    }

    const insMetric = db.prepare(`INSERT OR REPLACE INTO metric_defs
      (key, title, category, unit, decimals, chart_mode, change_mode, color, ctcae_term, note, ord)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    ;(seed.METRIC_DEFS || []).forEach((m, idx) => {
      insMetric.run(
        m.key, m.title, m.category, m.unit, m.decimals ?? 1,
        m.chartMode || 'curve', m.changeMode || 'pct',
        m.color || '#0f6b63', m.ctcaeTerm ?? null, m.note ?? null, idx,
      )
    })

    const insSubject = db.prepare(`INSERT OR REPLACE INTO subjects
      (profile_key, name, age_years, meta, headline, anchor_date, anchor_label, action_plan, dash_keys, created_on, is_demo)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    const insGroupTitle = db.prepare(`INSERT OR REPLACE INTO metric_group_titles
      (profile_key, category, title, ord) VALUES (?,?,?,?)`)
    const insDiag = db.prepare(`INSERT INTO biliary_diagnosis
      (profile_key, specimen_date, obstruction_site_text, etiology_verbatim_text, drainage_mode_text,
       imaging_mrcp_text, cholangitis_hist_text, oncology_plan_text, stent_plan_text,
       diagnosis_org, report_ref, is_private, ver, created_on)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,0,1,?)`)
    const insAssess = db.prepare(`INSERT INTO imaging_drain_assessments
      (profile_key, assessed_on, timepoint_label, tbil_umol, dbil_umol,
       bile_daily_ml, drain_patency_grade, stool_urine_color_grade, imaging_note_verbatim, report_note_verbatim, lab_org, note, is_private, ver, created_on)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,0,1,?)`)
    const insTreat = db.prepare(`INSERT INTO treatment_courses
      (profile_key, course_kind, title, regimen_text, start_date, end_date, stent_count,
       cycle_count, cumulative_note, status_text, org, note, is_private, ver, created_on)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,0,1,?)`)
    const insLab = db.prepare(`INSERT INTO lab_results
      (profile_key, metric_key, measured_on, care_phase, value, value_text, unit, ref_low, ref_high, method, org, report_id, is_private, note, ver)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,1)`)
    const insDrain = db.prepare(`INSERT INTO drain_output_logs
      (profile_key, logged_on, drain_route, bile_daily_ml, bile_color_text, drain_patency_grade,
       tube_external_len_cm, flush_action_note, dressing_skin_note, org, note, is_private, ver)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,1)`)
    const insRedflag = db.prepare(`INSERT INTO cholangitis_redflag_logs
      (profile_key, logged_on, body_temp_c, chills_rigor_flag, ruq_pain_flag, wbc_val, crp_val, pct_val,
       sbp_mmhg, mental_status_note, redflag_action_note, org, note, is_private, ver)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,1)`)
    const insStent = db.prepare(`INSERT INTO stent_registry_logs
      (profile_key, placed_on, stent_type, stent_spec_text, expected_patency_days, planned_review_on,
       drain_patency_grade, removal_exchange_note, org, note, is_private, ver)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,1)`)
    const insSymp = db.prepare(`INSERT INTO symptom_nutrition_logs
      (profile_key, logged_on, stool_urine_color_grade, pruritus_sleep_grade, pruritus_vas, body_weight_kg,
       vitk_inr_note, nutrition_care_note, note, is_private, ver)
      VALUES (?,?,?,?,?,?,?,?,?,?,1)`)
    const insMed = db.prepare(`INSERT INTO meds
      (profile_key, name, schedule_text, since_on, note, is_private, ver)
      VALUES (?,?,?,?,?,?,1)`)
    const insVisit = db.prepare(`INSERT INTO visit_prep_items
      (profile_key, item_kind, content, source_ref, selected_for_export, added_on, answered_on, is_private, ver)
      VALUES (?,?,?,?,?,?,?,?,1)`)
    const insFeel = db.prepare(`INSERT INTO feelings_logs
      (profile_key, kind, noted_on, topic, body, author, is_private, ver)
      VALUES (?,?,?,?,?,?,?,1)`)
    const insReport = db.prepare(`INSERT INTO reports
      (profile_key, report_key, title, kind, reported_on, source_state, key_finding, is_private, ver, created_on)
      VALUES (?,?,?,?,?,?,?,?,1,?)`)
    const insDoc = db.prepare(`INSERT INTO documents
      (profile_key, name, doc_type, doc_date, state, file_path, is_private, created_on)
      VALUES (?,?,?,?,?,?,?,?)`)
    const insHosp = db.prepare(`INSERT INTO hospitals
      (profile_key, name, dept, contact, ver, created_on)
      VALUES (?,?,?,?,?,?)`)
    const insTrial = db.prepare(`INSERT OR REPLACE INTO trials_matches
      (profile_key, nct_id, record_id, snapshot_date, tier_label, matched_count, checked_count, unknown_count,
       evidence_json, status_note, is_saved, user_track_state, saved_on, note)
      VALUES (?,?,?,?,?,?,?,?,?,?,1,'准备问',?,NULL)`)
    const insFact = db.prepare(`INSERT OR REPLACE INTO profile_facts
      (profile_key, fact_key, fact_value, fact_date, is_private, ver)
      VALUES (?,?,?,?,0,1)`)

    const groups = Array.isArray(seed.METRIC_GROUPS) && seed.METRIC_GROUPS.length ? seed.METRIC_GROUPS : DEFAULT_METRIC_GROUPS

    for (const p of seed.profiles || []) {
      const dashKeys = Array.isArray(p.dashKeys) && p.dashKeys.length
        ? p.dashKeys
        : ['TBIL', 'BILE_DAILY_ML', 'STOOL_URINE_COLOR_GRADE', 'DRAIN_PATENCY_GRADE']
      insSubject.run(
        p.id, p.name, p.ageYears ?? null, p.tag ?? null, p.headline ?? null,
        p.anchorDate ?? null, p.anchorLabel ?? null, p.actionPlan ?? null,
        JSON.stringify(dashKeys), seed.TODAY, p.isDemo ? 1 : 0,
      )
      groups.forEach((g, idx) => insGroupTitle.run(p.id, g.key, g.title, idx))

      if (p.biliaryRecord && p.biliaryRecord.etiologyVerbatimText) {
        const dg = p.biliaryRecord
        insDiag.run(
          p.id, dg.specimenDate ?? null, dg.obstructionSiteText || '', dg.etiologyVerbatimText,
          dg.drainageModeText ?? null, dg.imagingMrcpText ?? null, dg.cholangitisHistText ?? null,
          dg.oncologyPlanText ?? null, dg.stentPlanText ?? null,
          dg.diagnosisOrg ?? null, dg.reportRef ?? null, seed.TODAY,
        )
        if (dg.subtypeLabel) insFact.run(p.id, 'biliary_subtype_label', dg.subtypeLabel, seed.TODAY)
      }
      for (const va of p.imagingDrainAssessments || []) {
        insAssess.run(
          p.id, va.assessedOn, va.timepointLabel || 'followup', va.tbilUmol ?? null,
          va.dbilUmol ?? null, va.bileDailyMl ?? null, va.drainPatencyGrade ?? null,
          va.stoolUrineColorGrade ?? null, va.imagingNoteVerbatim ?? null, va.reportNoteVerbatim ?? null,
          va.labOrg ?? null, va.note ?? null, seed.TODAY,
        )
      }
      for (const t of p.treatments || []) {
        insTreat.run(
          p.id, t.courseKind, t.title, t.regimenText ?? null, t.startDate, t.endDate ?? null,
          t.stentCount ?? null, t.cycleCount ?? null, t.cumulativeNote ?? null,
          t.statusText ?? null, t.org ?? null, t.note ?? null, seed.TODAY,
        )
      }
      for (const l of p.labs || []) {
        insLab.run(
          p.id, l.metricKey, l.date ?? null, l.carePhase ?? null, l.value ?? null, l.valueText ?? null,
          l.unit ?? null, l.refLow ?? null, l.refHigh ?? null, l.method ?? null,
          l.org ?? null, l.reportId ?? null, l.private ? 1 : 0, l.note ?? null,
        )
      }
      for (const dr of p.drainOutputLogs || []) {
        insDrain.run(
          p.id, dr.loggedOn, dr.drainRoute ?? null, dr.bileDailyMl ?? null, dr.bileColorText ?? null,
          dr.drainPatencyGrade ?? null, dr.tubeExternalLenCm ?? null, dr.flushActionNote ?? null,
          dr.dressingSkinNote ?? null, dr.org ?? null, dr.note ?? null, dr.private ? 1 : 0,
        )
      }
      for (const rf of p.cholangitisRedflagLogs || []) {
        insRedflag.run(
          p.id, rf.loggedOn, rf.bodyTempC ?? null, rf.chillsRigorFlag ? 1 : 0, rf.ruqPainFlag ? 1 : 0,
          rf.wbcVal ?? null, rf.crpVal ?? null, rf.pctVal ?? null, rf.sbpMmhg ?? null,
          rf.mentalStatusNote ?? null, rf.redflagActionNote ?? null, rf.org ?? null, rf.note ?? null, rf.private ? 1 : 0,
        )
      }
      for (const st of p.stentRegistryLogs || []) {
        insStent.run(
          p.id, st.placedOn, st.stentType || '塑料支架 PS', st.stentSpecText ?? null,
          st.expectedPatencyDays ?? null, st.plannedReviewOn ?? null, st.drainPatencyGrade ?? null,
          st.removalExchangeNote ?? null, st.org ?? null, st.note ?? null, st.private ? 1 : 0,
        )
      }
      for (const sn of p.symptomNutritionLogs || []) {
        insSymp.run(
          p.id, sn.loggedOn, sn.stoolUrineColorGrade ?? null, sn.pruritusSleepGrade ?? null,
          sn.pruritusVas ?? null, sn.bodyWeightKg ?? null, sn.vitkInrNote ?? null,
          sn.nutritionCareNote ?? null, sn.note ?? null, sn.private ? 1 : 0,
        )
      }
      for (const m of p.meds || []) {
        insMed.run(p.id, m.name, m.schedule ?? null, m.since ?? null, m.note ?? null, m.private ? 1 : 0)
      }
      for (const v of p.visitPrep || []) {
        insVisit.run(
          p.id, v.kind || 'question', v.content, v.sourceRef ?? null,
          v.selectedForExport === false ? 0 : 1, v.addedOn ?? seed.TODAY, v.answeredOn ?? null, v.private ? 1 : 0,
        )
      }
      for (const f of p.feelings || []) {
        insFeel.run(p.id, f.kind || 'feel', f.notedOn, f.topic ?? null, f.body, f.author ?? '患者', f.private === false ? 0 : 1)
      }
      for (const r of p.reports || []) {
        insReport.run(p.id, r.reportKey ?? null, r.title, r.kind ?? null, r.reportedOn ?? null, r.sourceState ?? '原件已登记', r.keyFinding ?? null, r.private ? 1 : 0, seed.TODAY)
      }
      for (const d of p.docs || []) {
        insDoc.run(p.id, d.name, d.docType ?? null, d.docDate ?? null, d.state ?? '已登记', d.filePath ?? null, d.private ? 1 : 0, seed.TODAY)
      }
      for (const h of p.hospitals || []) {
        insHosp.run(p.id, h.name, h.dept ?? null, h.contact ?? null, 1, seed.TODAY)
      }
      if (Array.isArray(p.emergencyHospitals) && p.emergencyHospitals.length) {
        db.prepare(`INSERT OR REPLACE INTO profile_facts (profile_key, fact_key, fact_value, fact_date, is_private, ver) VALUES (?,?,?,?,0,1)`)
          .run(p.id, 'emergency_hospitals_v2', JSON.stringify(p.emergencyHospitals), seed.TODAY)
      }
      for (const tr of p.savedTrials || []) {
        insTrial.run(
          p.id, tr.nctId, tr.recordId || `CTGOV:${tr.nctId}`, seed.TODAY,
          tr.tierLabel || '字段都对得上', tr.matchedCount ?? 3, tr.checkedCount ?? 3, tr.unknownCount ?? 1,
          JSON.stringify(tr.evidence || []), tr.statusNote || '登记状态，未核实', seed.TODAY,
        )
      }
    }

    db.exec('COMMIT')
    return { skipped: false, profiles: (seed.profiles || []).length }
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

export function readMetricDefs(db) {
  return db.prepare('SELECT * FROM metric_defs ORDER BY ord, rowid').all().map((r) => ({
    key: r.key,
    title: r.title,
    category: r.category,
    unit: r.unit,
    decimals: r.decimals,
    chartMode: r.chart_mode,
    discrete: r.chart_mode === 'dots' || r.chart_mode === 'discrete_node',
    changeMode: r.change_mode,
    color: r.color,
    ctcaeTerm: r.ctcae_term,
    note: r.note,
  }))
}

export function readMetricGroups(db) {
  const rows = db.prepare('SELECT DISTINCT category, title, ord FROM metric_group_titles ORDER BY ord, rowid').all()
  if (!rows.length) return DEFAULT_METRIC_GROUPS
  const seen = new Set()
  const out = []
  for (const r of rows) {
    if (seen.has(r.category)) continue
    seen.add(r.category)
    out.push({ key: r.category, title: r.title })
  }
  return out
}

export function readSubject(db, profileKey) {
  const s = db.prepare('SELECT * FROM subjects WHERE profile_key = ?').get(profileKey)
  if (!s) return null
  const parseJson = (str, fallback) => { try { return str ? JSON.parse(str) : fallback } catch { return fallback } }
  const diagRow = db.prepare('SELECT * FROM biliary_diagnosis WHERE profile_key = ? ORDER BY rowid DESC LIMIT 1').get(profileKey)
  const subtypeFact = db.prepare("SELECT fact_value FROM profile_facts WHERE profile_key = ? AND fact_key = 'biliary_subtype_label' ORDER BY ver DESC LIMIT 1").get(profileKey)
  const biliaryRecord = diagRow ? {
    specimenDate: diagRow.specimen_date,
    obstructionSiteText: diagRow.obstruction_site_text,
    etiologyVerbatimText: diagRow.etiology_verbatim_text,
    drainageModeText: diagRow.drainage_mode_text,
    imagingMrcpText: diagRow.imaging_mrcp_text,
    cholangitisHistText: diagRow.cholangitis_hist_text,
    oncologyPlanText: diagRow.oncology_plan_text,
    stentPlanText: diagRow.stent_plan_text,
    diagnosisOrg: diagRow.diagnosis_org,
    reportRef: diagRow.report_ref,
    subtypeLabel: subtypeFact?.fact_value || diagRow.etiology_verbatim_text || '',
  } : null

  const imagingDrainAssessments = db.prepare('SELECT * FROM imaging_drain_assessments WHERE profile_key = ? ORDER BY assessed_on, rowid').all(profileKey).map((r) => ({
    id: r.id,
    assessedOn: r.assessed_on,
    timepointLabel: r.timepoint_label,
    tbilUmol: r.tbil_umol,
    dbilUmol: r.dbil_umol,
    bileDailyMl: r.bile_daily_ml,
    drainPatencyGrade: r.drain_patency_grade,
    stoolUrineColorGrade: r.stool_urine_color_grade,
    imagingNoteVerbatim: r.imaging_note_verbatim,
    reportNoteVerbatim: r.report_note_verbatim,
    labOrg: r.lab_org,
    note: r.note,
    private: Boolean(r.is_private),
  }))

  const treatments = db.prepare('SELECT * FROM treatment_courses WHERE profile_key = ? ORDER BY start_date, rowid').all(profileKey).map((r) => ({
    id: r.id,
    courseKind: r.course_kind,
    title: r.title,
    regimenText: r.regimen_text,
    startDate: r.start_date,
    endDate: r.end_date,
    stentCount: r.stent_count,
    cycleCount: r.cycle_count,
    cumulativeNote: r.cumulative_note,
    statusText: r.status_text,
    org: r.org,
    note: r.note,
    private: Boolean(r.is_private),
  }))

  const labs = db.prepare('SELECT * FROM lab_results WHERE profile_key = ? ORDER BY measured_on, rowid').all(profileKey).map((r) => ({
    id: r.id,
    metricKey: r.metric_key,
    date: r.measured_on,
    carePhase: r.care_phase,
    value: r.value,
    valueText: r.value_text,
    unit: r.unit,
    refLow: r.ref_low,
    refHigh: r.ref_high,
    method: r.method,
    org: r.org,
    reportId: r.report_id,
    private: Boolean(r.is_private),
    note: r.note,
  }))

  const drainOutputLogs = db.prepare('SELECT * FROM drain_output_logs WHERE profile_key = ? ORDER BY logged_on, rowid').all(profileKey).map((r) => ({
    id: r.id,
    loggedOn: r.logged_on,
    drainRoute: r.drain_route,
    bileDailyMl: r.bile_daily_ml,
    bileColorText: r.bile_color_text,
    drainPatencyGrade: r.drain_patency_grade,
    tubeExternalLenCm: r.tube_external_len_cm,
    flushActionNote: r.flush_action_note,
    dressingSkinNote: r.dressing_skin_note,
    org: r.org,
    note: r.note,
    private: Boolean(r.is_private),
  }))

  const cholangitisRedflagLogs = db.prepare('SELECT * FROM cholangitis_redflag_logs WHERE profile_key = ? ORDER BY logged_on, rowid').all(profileKey).map((r) => ({
    id: r.id,
    loggedOn: r.logged_on,
    bodyTempC: r.body_temp_c,
    chillsRigorFlag: Boolean(r.chills_rigor_flag),
    ruqPainFlag: Boolean(r.ruq_pain_flag),
    wbcVal: r.wbc_val,
    crpVal: r.crp_val,
    pctVal: r.pct_val,
    sbpMmhg: r.sbp_mmhg,
    mentalStatusNote: r.mental_status_note,
    redflagActionNote: r.redflag_action_note,
    org: r.org,
    note: r.note,
    private: Boolean(r.is_private),
  }))

  const stentRegistryLogs = db.prepare('SELECT * FROM stent_registry_logs WHERE profile_key = ? ORDER BY placed_on, rowid').all(profileKey).map((r) => ({
    id: r.id,
    placedOn: r.placed_on,
    stentType: r.stent_type,
    stentSpecText: r.stent_spec_text,
    expectedPatencyDays: r.expected_patency_days,
    plannedReviewOn: r.planned_review_on,
    drainPatencyGrade: r.drain_patency_grade,
    removalExchangeNote: r.removal_exchange_note,
    org: r.org,
    note: r.note,
    private: Boolean(r.is_private),
  }))

  const symptomNutritionLogs = db.prepare('SELECT * FROM symptom_nutrition_logs WHERE profile_key = ? ORDER BY logged_on, rowid').all(profileKey).map((r) => ({
    id: r.id,
    loggedOn: r.logged_on,
    stoolUrineColorGrade: r.stool_urine_color_grade,
    pruritusSleepGrade: r.pruritus_sleep_grade,
    pruritusVas: r.pruritus_vas,
    bodyWeightKg: r.body_weight_kg,
    vitkInrNote: r.vitk_inr_note,
    nutritionCareNote: r.nutrition_care_note,
    note: r.note,
    private: Boolean(r.is_private),
  }))

  const meds = db.prepare('SELECT * FROM meds WHERE profile_key = ? ORDER BY rowid').all(profileKey).map((r) => ({
    id: r.id,
    name: r.name,
    schedule: r.schedule_text,
    since: r.since_on,
    note: r.note,
    private: Boolean(r.is_private),
  }))

  const visitPrep = db.prepare('SELECT * FROM visit_prep_items WHERE profile_key = ? ORDER BY rowid').all(profileKey).map((r) => ({
    id: r.id,
    kind: r.item_kind,
    content: r.content,
    sourceRef: r.source_ref,
    selectedForExport: Boolean(r.selected_for_export),
    addedOn: r.added_on,
    answeredOn: r.answered_on,
    private: Boolean(r.is_private),
  }))

  const feelings = db.prepare('SELECT * FROM feelings_logs WHERE profile_key = ? ORDER BY noted_on DESC, rowid DESC').all(profileKey).map((r) => ({
    id: r.id,
    kind: r.kind,
    notedOn: r.noted_on,
    topic: r.topic,
    body: r.body,
    author: r.author,
    private: Boolean(r.is_private),
  }))

  const reports = db.prepare('SELECT * FROM reports WHERE profile_key = ? ORDER BY reported_on DESC, rowid DESC').all(profileKey).map((r) => ({
    id: r.id,
    reportKey: r.report_key,
    title: r.title,
    kind: r.kind,
    reportedOn: r.reported_on,
    sourceState: r.source_state,
    keyFinding: r.key_finding,
    private: Boolean(r.is_private),
  }))

  const docs = db.prepare('SELECT * FROM documents WHERE profile_key = ? ORDER BY doc_date DESC, rowid DESC').all(profileKey).map((r) => ({
    id: r.id,
    name: r.name,
    docType: r.doc_type,
    docDate: r.doc_date,
    state: r.state,
    filePath: r.file_path,
    private: Boolean(r.is_private),
  }))

  const hospitals = db.prepare('SELECT * FROM hospitals WHERE profile_key = ? ORDER BY rowid').all(profileKey).map((r) => ({
    id: r.id,
    name: r.name,
    dept: r.dept,
    contact: r.contact,
  }))
  const erHospFact = db.prepare("SELECT fact_value FROM profile_facts WHERE profile_key = ? AND fact_key = 'emergency_hospitals_v2' ORDER BY ver DESC, rowid DESC LIMIT 1").get(profileKey)
  const emergencyHospitals = parseJson(erHospFact?.fact_value, [])
  const scoreInputsFact = db.prepare("SELECT fact_value FROM profile_facts WHERE profile_key = ? AND fact_key = 'unified_score_inputs_v2' ORDER BY ver DESC, rowid DESC LIMIT 1").get(profileKey)
  const scoreInputs = parseJson(scoreInputsFact?.fact_value, null)

  const savedTrials = db.prepare('SELECT * FROM trials_matches WHERE profile_key = ? ORDER BY rowid').all(profileKey).map((r) => ({
    nctId: r.nct_id,
    recordId: r.record_id,
    snapshotDate: r.snapshot_date,
    tierLabel: r.tier_label,
    matchedCount: r.matched_count,
    checkedCount: r.checked_count,
    unknownCount: r.unknown_count,
    evidence: parseJson(r.evidence_json, []),
    statusNote: r.status_note,
    userTrackState: r.user_track_state,
    savedOn: r.saved_on,
  }))

  const profile = {
    id: s.profile_key,
    name: s.name,
    ageYears: s.age_years,
    tag: s.meta || '',
    headline: s.headline || '',
    anchorDate: s.anchor_date,
    anchorLabel: s.anchor_label || '',
    actionPlan: s.action_plan,
    dashKeys: parseJson(s.dash_keys, ['TBIL', 'BILE_DAILY_ML', 'STOOL_URINE_COLOR_GRADE', 'DRAIN_PATENCY_GRADE']),
    isDemo: Boolean(s.is_demo),
    biliaryRecord,
    imagingDrainAssessments,
    treatments,
    labs,
    drainOutputLogs,
    cholangitisRedflagLogs,
    stentRegistryLogs,
    symptomNutritionLogs,
    meds,
    visitPrep,
    feelings,
    reports,
    docs,
    hospitals,
    emergencyHospitals,
    scoreInputs,
    savedTrials,
  }
  profile.privateCount = countPrivateRecords(profile)
  return profile
}

export function readBootstrap(db) {
  const keys = db.prepare('SELECT profile_key FROM subjects ORDER BY is_demo DESC, rowid ASC').all().map((r) => r.profile_key)
  const profiles = keys.map((k) => readSubject(db, k)).filter(Boolean)
  const seed = (() => { try { return loadDemoSeed() } catch { return { TODAY: '2026-11-28' } } })()
  return {
    TODAY: seed.TODAY || '2026-11-28',
    METRIC_DEFS: readMetricDefs(db),
    METRIC_GROUPS: readMetricGroups(db),
    profiles,
  }
}

export function bootstrapForExit(db, exit = 'export') {
  const raw = readBootstrap(db)
  if (exit === 'raw') return raw
  return stripPrivateFromBootstrap(raw)
}

export function readDerivedStatus(db, profileKey, today = '2026-11-28') {
  const p = readSubject(db, profileKey)
  if (!p) return null
  const publicLabs = filterPublicRecords(p.labs)
  const latestByKey = {}
  for (const l of publicLabs) latestByKey[l.metricKey] = l
  const anchorDays = p.anchorDate ? Math.round((Date.parse(today + 'T00:00:00') - Date.parse(p.anchorDate + 'T00:00:00')) / 86400000) : null
  return {
    profileKey: p.id,
    name: p.name,
    anchorDate: p.anchorDate,
    anchorDays,
    privateCount: countPrivateRecords(p),
    latest: latestByKey,
  }
}

export function listSubjects(db) {
  return db.prepare('SELECT profile_key, name, age_years, meta, is_demo, created_on FROM subjects ORDER BY is_demo DESC, rowid ASC').all()
}

export function createSubject(db, input = {}) {
  const name = String(input.name || '').trim()
  if (!name) throw new Error('患者姓名/称呼不能为空')
  const key = String(input.profileKey || ('bili-' + Date.now().toString(36))).replace(/[^a-zA-Z0-9_-]/g, '')
  const today = new Date().toISOString().slice(0, 10)
  const ageYears = input.ageYears != null && input.ageYears !== '' ? Number(input.ageYears) : null
  const meta = String(input.meta || input.tag || '新建胆道梗阻/黄疸随访档案').trim()
  const headline = String(input.headline || `${name} 的本机胆道减黄随访档案，可在各模块陆续登记梗阻定位原话、PTCD/ENBD 引流胆汁量、支架台账与 TBIL 趋势。`).trim()
  const anchorDate = input.anchorDate ? String(input.anchorDate).trim() : today
  const anchorLabel = String(input.anchorLabel || '首次建档随访起点').trim()

  db.prepare(`INSERT INTO subjects
    (profile_key, name, age_years, meta, headline, anchor_date, anchor_label, action_plan, dash_keys, created_on, is_demo)
    VALUES (?,?,?,?,?,?,?,NULL,?,?,0)`)
    .run(key, name, Number.isFinite(ageYears) ? ageYears : null, meta, headline, anchorDate, anchorLabel, JSON.stringify(['TBIL', 'BILE_DAILY_ML', 'STOOL_URINE_COLOR_GRADE', 'DRAIN_PATENCY_GRADE']), today)

  const insGroupTitle = db.prepare('INSERT OR REPLACE INTO metric_group_titles (profile_key, category, title, ord) VALUES (?,?,?,?)')
  DEFAULT_METRIC_GROUPS.forEach((g, idx) => insGroupTitle.run(key, g.key, g.title, idx))

  if (input.etiologyVerbatimText || input.obstructionSiteText || input.drainageModeText) {
    db.prepare(`INSERT INTO biliary_diagnosis
      (profile_key, specimen_date, obstruction_site_text, etiology_verbatim_text, drainage_mode_text, stent_plan_text, created_on)
      VALUES (?,?,?,?,?,?,?)`)
      .run(key, anchorDate, String(input.obstructionSiteText || '待补充'), String(input.etiologyVerbatimText || '待补充胆道梗阻病因原话'), input.drainageModeText ?? null, input.stentPlanText ?? null, today)
  }
  return { ok: true, profileKey: key, profile: readSubject(db, key) }
}

export function deleteSubject(db, profileKey) {
  const key = String(profileKey || '').trim()
  if (!key) throw new Error('缺少 profileKey')
  const row = db.prepare('SELECT is_demo FROM subjects WHERE profile_key = ?').get(key)
  if (!row) throw new Error('档案不存在：' + key)
  db.exec('BEGIN')
  try {
    for (const t of CHILD_TABLES) db.prepare(`DELETE FROM ${t} WHERE profile_key = ?`).run(key)
    const batches = db.prepare('SELECT id FROM import_batches WHERE profile_key = ?').all(key).map((b) => b.id)
    for (const bid of batches) {
      db.prepare('DELETE FROM import_conflicts WHERE batch_id = ?').run(bid)
      db.prepare('DELETE FROM import_candidates WHERE batch_id = ?').run(bid)
    }
    db.prepare('DELETE FROM import_batches WHERE profile_key = ?').run(key)
    db.prepare('DELETE FROM subjects WHERE profile_key = ?').run(key)
    db.exec('COMMIT')
    return { ok: true, deleted: key }
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

export function saveHospital(db, input = {}) {
  const key = String(input.profileKey || '').trim()
  const name = String(input.name || '').trim()
  if (!key || !name) throw new Error('缺少 profileKey 或医院名称')
  const today = new Date().toISOString().slice(0, 10)
  const info = db.prepare('INSERT INTO hospitals (profile_key, name, dept, contact, ver, created_on) VALUES (?,?,?,?,1,?)')
    .run(key, name, input.dept ? String(input.dept).trim() : null, input.contact ? String(input.contact).trim() : null, today)
  return { ok: true, id: Number(info.lastInsertRowid) }
}

export function addRecord(db, input = {}) {
  const kind = String(input.kind || '').trim()
  const key = String(input.profileKey || '').trim()
  const p = input.payload || {}
  if (!key) throw new Error('缺少 profileKey')
  if (!db.prepare('SELECT 1 FROM subjects WHERE profile_key = ?').get(key)) throw new Error('档案不存在：' + key)
  const today = new Date().toISOString().slice(0, 10)

  if (kind === 'lab') {
    const metricKey = String(p.metricKey || '').trim()
    if (!metricKey) throw new Error('缺少指标代码 metricKey')
    const val = p.value !== undefined && p.value !== null && p.value !== '' ? Number(p.value) : null
    const info = db.prepare(`INSERT INTO lab_results
      (profile_key, metric_key, measured_on, care_phase, value, value_text, unit, ref_low, ref_high, method, org, report_id, is_private, note, ver)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,1)`)
      .run(
        key, metricKey, p.date || today, p.carePhase || '随访期',
        Number.isFinite(val) ? val : null, p.valueText ?? null, p.unit ?? null,
        p.refLow != null ? Number(p.refLow) : null, p.refHigh != null ? Number(p.refHigh) : null,
        p.method || '手工登记', p.org || '患者自录', p.reportId ?? null, p.private ? 1 : 0, p.note ?? null,
      )
    return { ok: true, kind, id: Number(info.lastInsertRowid) }
  }

  if (kind === 'treatment') {
    const title = String(p.title || '').trim()
    if (!title) throw new Error('引流/支架或治疗名称不能为空')
    const info = db.prepare(`INSERT INTO treatment_courses
      (profile_key, course_kind, title, regimen_text, start_date, end_date, stent_count, cycle_count, cumulative_note, status_text, org, note, is_private, ver, created_on)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,1,?)`)
      .run(
        key, p.courseKind || 'other', title, p.regimenText ?? null, p.startDate || today,
        p.endDate || null, p.stentCount ? Number(p.stentCount) : null, p.cycleCount ? Number(p.cycleCount) : null,
        p.cumulativeNote ?? null, p.statusText || '进行中', p.org ?? null, p.note ?? null, p.private ? 1 : 0, today,
      )
    return { ok: true, kind, id: Number(info.lastInsertRowid) }
  }

  if (kind === 'drain_output') {
    const info = db.prepare(`INSERT INTO drain_output_logs
      (profile_key, logged_on, drain_route, bile_daily_ml, bile_color_text, drain_patency_grade, tube_external_len_cm, flush_action_note, dressing_skin_note, org, note, is_private, ver)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,1)`)
      .run(
        key, p.loggedOn || today, p.drainRoute || 'PTCD 外引流',
        p.bileDailyMl != null && p.bileDailyMl !== '' ? Number(p.bileDailyMl) : null,
        p.bileColorText ?? null,
        p.drainPatencyGrade != null && p.drainPatencyGrade !== '' ? Number(p.drainPatencyGrade) : null,
        p.tubeExternalLenCm != null && p.tubeExternalLenCm !== '' ? Number(p.tubeExternalLenCm) : null,
        p.flushActionNote ?? null, p.dressingSkinNote ?? null, p.org ?? null, p.note ?? null, p.private ? 1 : 0,
      )
    return { ok: true, kind, id: Number(info.lastInsertRowid) }
  }

  if (kind === 'cholangitis_redflag') {
    const info = db.prepare(`INSERT INTO cholangitis_redflag_logs
      (profile_key, logged_on, body_temp_c, chills_rigor_flag, ruq_pain_flag, wbc_val, crp_val, pct_val, sbp_mmhg, mental_status_note, redflag_action_note, org, note, is_private, ver)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,1)`)
      .run(
        key, p.loggedOn || today,
        p.bodyTempC != null && p.bodyTempC !== '' ? Number(p.bodyTempC) : null,
        p.chillsRigorFlag ? 1 : 0, p.ruqPainFlag ? 1 : 0,
        p.wbcVal != null && p.wbcVal !== '' ? Number(p.wbcVal) : null,
        p.crpVal != null && p.crpVal !== '' ? Number(p.crpVal) : null,
        p.pctVal != null && p.pctVal !== '' ? Number(p.pctVal) : null,
        p.sbpMmhg != null && p.sbpMmhg !== '' ? Number(p.sbpMmhg) : null,
        p.mentalStatusNote ?? null, p.redflagActionNote ?? null, p.org ?? null, p.note ?? null, p.private ? 1 : 0,
      )
    return { ok: true, kind, id: Number(info.lastInsertRowid) }
  }

  if (kind === 'stent_registry') {
    const info = db.prepare(`INSERT INTO stent_registry_logs
      (profile_key, placed_on, stent_type, stent_spec_text, expected_patency_days, planned_review_on, drain_patency_grade, removal_exchange_note, org, note, is_private, ver)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,1)`)
      .run(
        key, p.placedOn || today, p.stentType || '塑料支架 PS', p.stentSpecText ?? null,
        p.expectedPatencyDays != null && p.expectedPatencyDays !== '' ? Number(p.expectedPatencyDays) : null,
        p.plannedReviewOn ?? null,
        p.drainPatencyGrade != null && p.drainPatencyGrade !== '' ? Number(p.drainPatencyGrade) : null,
        p.removalExchangeNote ?? null, p.org ?? null, p.note ?? null, p.private ? 1 : 0,
      )
    return { ok: true, kind, id: Number(info.lastInsertRowid) }
  }

  if (kind === 'symptom_nutrition') {
    const info = db.prepare(`INSERT INTO symptom_nutrition_logs
      (profile_key, logged_on, stool_urine_color_grade, pruritus_sleep_grade, pruritus_vas, body_weight_kg, vitk_inr_note, nutrition_care_note, note, is_private, ver)
      VALUES (?,?,?,?,?,?,?,?,?,?,1)`)
      .run(
        key, p.loggedOn || today,
        p.stoolUrineColorGrade != null && p.stoolUrineColorGrade !== '' ? Number(p.stoolUrineColorGrade) : null,
        p.pruritusSleepGrade != null && p.pruritusSleepGrade !== '' ? Number(p.pruritusSleepGrade) : null,
        p.pruritusVas != null && p.pruritusVas !== '' ? Number(p.pruritusVas) : null,
        p.bodyWeightKg != null && p.bodyWeightKg !== '' ? Number(p.bodyWeightKg) : null,
        p.vitkInrNote ?? null, p.nutritionCareNote ?? null, p.note ?? null, p.private ? 1 : 0,
      )
    return { ok: true, kind, id: Number(info.lastInsertRowid) }
  }

  if (kind === 'visit_prep') {
    const content = String(p.content || '').trim()
    if (!content) throw new Error('复诊问题内容不能为空')
    const info = db.prepare(`INSERT INTO visit_prep_items
      (profile_key, item_kind, content, source_ref, selected_for_export, added_on, answered_on, is_private, ver)
      VALUES (?,?,?,?,1,?,NULL,?,1)`)
      .run(key, p.itemKind || 'question', content, p.sourceRef ?? null, p.addedOn || today, p.private ? 1 : 0)
    return { ok: true, kind, id: Number(info.lastInsertRowid) }
  }

  if (kind === 'feeling') {
    const body = String(p.body || '').trim()
    if (!body) throw new Error('感受内容不能为空')
    const info = db.prepare(`INSERT INTO feelings_logs
      (profile_key, kind, noted_on, topic, body, author, is_private, ver)
      VALUES (?,?,?,?,?,?,?,1)`)
      .run(key, p.kind || 'feel', p.notedOn || today, p.topic ?? null, body, p.author || '患者', p.private === false ? 0 : 1)
    return { ok: true, kind, id: Number(info.lastInsertRowid) }
  }

  if (kind === 'med') {
    const name = String(p.name || '').trim()
    if (!name) throw new Error('药物名称不能为空')
    const info = db.prepare('INSERT INTO meds (profile_key, name, schedule_text, since_on, note, is_private, ver) VALUES (?,?,?,?,?,?,1)')
      .run(key, name, p.schedule ?? null, p.since || today, p.note ?? null, p.private ? 1 : 0)
    return { ok: true, kind, id: Number(info.lastInsertRowid) }
  }

  if (kind === 'doc') {
    const name = String(p.name || '').trim()
    if (!name) throw new Error('资料名称不能为空')
    const info = db.prepare('INSERT INTO documents (profile_key, name, doc_type, doc_date, state, file_path, is_private, created_on) VALUES (?,?,?,?,?,?,?,?)')
      .run(key, name, p.docType || '病历/检查原件', p.docDate || today, p.state || '已登记', p.filePath ?? null, p.private ? 1 : 0, today)
    return { ok: true, kind, id: Number(info.lastInsertRowid) }
  }

  if (kind === 'emergency_hospitals') {
    const list = Array.isArray(p.list) ? p.list : []
    const prev = db.prepare("SELECT MAX(ver) AS v FROM profile_facts WHERE profile_key = ? AND fact_key = 'emergency_hospitals_v2'").get(key)
    const nextVer = Number(prev?.v || 0) + 1
    const info = db.prepare(`INSERT INTO profile_facts (profile_key, fact_key, fact_value, fact_date, is_private, ver) VALUES (?,?,?,?,0,?)`)
      .run(key, 'emergency_hospitals_v2', JSON.stringify(list), today, nextVer)
    return { ok: true, kind, id: Number(info.lastInsertRowid), ver: nextVer }
  }

  if (kind === 'unified_score') {
    const inputs = p.inputs || {}
    const measuredOn = inputs.date || today
    const prev = db.prepare("SELECT MAX(ver) AS v FROM profile_facts WHERE profile_key = ? AND fact_key = 'unified_score_inputs_v2'").get(key)
    const nextVer = Number(prev?.v || 0) + 1
    const info = db.prepare(`INSERT INTO profile_facts (profile_key, fact_key, fact_value, fact_date, is_private, ver) VALUES (?,?,?,?,0,?)`)
      .run(key, 'unified_score_inputs_v2', JSON.stringify(inputs), measuredOn, nextVer)
    const insLab = db.prepare(`INSERT INTO lab_results
      (profile_key, metric_key, measured_on, care_phase, value, value_text, unit, ref_low, ref_high, method, org, report_id, is_private, note, ver)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,0,?,1)`)
    for (const item of Array.isArray(p.labsToSave) ? p.labsToSave : []) {
      const val = Number(item.value)
      if (!item.metricKey || !Number.isFinite(val)) continue
      if (!db.prepare('SELECT 1 FROM metric_defs WHERE key = ?').get(item.metricKey)) continue
      insLab.run(key, item.metricKey, measuredOn, '急诊/快速评分录入', val, null, item.unit || '', null, null, inputs.sourceMode === 'voice' ? '语音/一句话录入' : '手工快速录入', '患者自录', null, '同源评分同步写入')
    }
    if (p.redflagLog) {
      const rf = p.redflagLog
      db.prepare(`INSERT INTO cholangitis_redflag_logs
        (profile_key, logged_on, body_temp_c, chills_rigor_flag, ruq_pain_flag, wbc_val, crp_val, pct_val, sbp_mmhg, mental_status_note, redflag_action_note, org, note, is_private, ver)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,0,1)`)
        .run(
          key, measuredOn,
          rf.bodyTempC != null && Number.isFinite(Number(rf.bodyTempC)) ? Number(rf.bodyTempC) : null,
          rf.chillsRigorFlag ? 1 : 0, rf.ruqPainFlag ? 1 : 0,
          rf.wbcVal != null && Number.isFinite(Number(rf.wbcVal)) ? Number(rf.wbcVal) : null,
          rf.crpVal != null && Number.isFinite(Number(rf.crpVal)) ? Number(rf.crpVal) : null,
          rf.pctVal != null && Number.isFinite(Number(rf.pctVal)) ? Number(rf.pctVal) : null,
          rf.sbpMmhg != null && Number.isFinite(Number(rf.sbpMmhg)) ? Number(rf.sbpMmhg) : null,
          rf.mentalStatusNote || '清醒平稳', rf.redflagActionNote || '同源评分同步写入', '患者自录', null,
        )
    }
    return { ok: true, kind, id: Number(info.lastInsertRowid), ver: nextVer }
  }

  throw new Error('不支持的记录类型：' + kind)
}
