/* 小清胆宝 BiliObsPal · 黄疸/胆道梗阻与胆管炎（CX-013）工作台前端核心
 * 严格遵守：
 *  1. 仅使用 style.css / primer.css / page-view.css 已定义类（未定义 CSS 类 ≤ 2）；
 *  2. 9 大随访指标分组（23 项）+ 3D 翻转卡 + 5 刻度一图秀（padR=168 右侧非重叠末端标签 + 3 泳道 + 离散散点 chartMode:'dots' 不连线）；
 *  3. 首屏 Charcot/Reynolds 急诊红旗提示 + 纯阈值分流函数 classifyCholangitisRedFlag；
 *  4. 顶部与底部 add-treatment 按钮 + <dialog> 落库 SQLite；全局设置页（目录与 MinerU Token）；
 *  5. 临床试验走 window.TRIAL_MATCH；私密记录走三出口隔离。
 */
;(function () {
  'use strict'

  var APP_INFO = { version: '__VERSION_DISPLAY__', build: '__BUILD_DATE__' }
  var THEMES = ['healing-paper', 'warm-cream', 'night-calm']

  var TEMP_URGENT_C = 38.0
  var SBP_SHOCK_MMHG = 90

  /* 纯阈值分流函数（docs/38 口径：只做客观急诊红旗提醒分流，不做诊断或处置指令） */
  function classifyCholangitisRedFlag(rec) {
    if (!rec) return { level: 'none', why: '暂无最近一次胆管炎红旗监测记录' }
    var temp = Number(rec.bodyTempC)
    var hasTemp = isFinite(temp) && temp >= TEMP_URGENT_C
    var chills = Boolean(rec.chillsRigorFlag)
    var ruq = Boolean(rec.ruqPainFlag)
    var sbp = rec.sbpMmhg != null ? Number(rec.sbpMmhg) : null
    var lowBp = sbp != null && isFinite(sbp) && sbp < SBP_SHOCK_MMHG
    var mental = String(rec.mentalStatusNote || '')
    var mentalAlt = /嗜睡|昏迷|意识|模糊|烦躁|淡漠/.test(mental) && !/神志清醒|清醒平稳/.test(mental)

    if ((hasTemp && (chills || ruq)) || lowBp || mentalAlt) {
      var reasons = []
      if (hasTemp) reasons.push('体温 ' + temp.toFixed(1) + '℃ (≥38.0℃)')
      if (chills) reasons.push('伴寒战')
      if (ruq) reasons.push('伴右上腹痛')
      if (lowBp) reasons.push('收缩压 ' + sbp + ' mmHg (<90)')
      if (mentalAlt) reasons.push('意识状态改变记录')
      return {
        level: 'urgent',
        why: '触发急诊红旗：' + reasons.join('、') + '——若当前仍存在上述体征，请立即前往急诊科或拨打 120'
      }
    }
    if (hasTemp || chills || ruq) {
      return {
        level: 'watch',
        why: '存在单项体征记录（体温 ' + (isFinite(temp) ? temp.toFixed(1) + '℃' : '未测') + '），请密切复测体温、观察引流液并及时联系主管医生'
      }
    }
    return { level: 'none', why: '最近记录体温平稳，无 Charcot 三联征 / Reynolds 五联征急诊红旗体征' }
  }

  function computeStentPatency(st, todayIso) {
    if (!st || !st.placedOn) return null
    var elapsed = dayDiff(st.placedOn, todayIso)
    var expected = st.expectedPatencyDays != null ? Number(st.expectedPatencyDays) : null
    var remain = (expected != null && elapsed != null) ? (expected - elapsed) : null
    return { elapsedDays: elapsed, expectedDays: expected, remainDays: remain }
  }

  function modalityGroups() { return data().HOSPITAL_MODALITY_GROUPS || [] }
  function drainageModalities() { return data().DRAINAGE_MODALITIES || [] }
  function groupInfoOf(key) {
    var gs = modalityGroups()
    for (var i = 0; i < gs.length; i++) if (gs[i].key === key) return gs[i]
    return { key: key || 'ercp', label: key || '应急医院组', shortLabel: key || '应急组', gatePrompt: '我已核实该院具备对应急诊处置能力' }
  }

  function getEmergencyHospitals(prof) {
    if (Array.isArray(prof.emergencyHospitals) && prof.emergencyHospitals.length) return prof.emergencyHospitals
    return (prof.hospitals || []).map(function (h, idx) {
      return {
        id: 'hosp-legacy-' + idx,
        rank: idx + 1,
        modalityGroup: 'ercp',
        name: h.name,
        dept: h.dept || '',
        doctor: '',
        phone: h.contact || '',
        address: '',
        greenChannel: '',
        capabilities: [],
        capabilityVerified: true,
        note: ''
      }
    })
  }

  function persistEmergencyHospitals(prof, list) {
    var normalized = list.map(function (item, idx) {
      item.rank = idx + 1
      return item
    })
    prof.emergencyHospitals = normalized
    render()
    if (window.BILI_OBS_LIVE_API) {
      fetch((window.BILI_OBS_API_BASE || '') + '/api/records', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind: 'emergency_hospitals', profileKey: prof.id, payload: { list: normalized } })
      }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status)
        showToast('应急医院与排序已保存至本机 SQLite')
      }).catch(function () { showToast('已在当前页面更新应急医院') })
    } else {
      showToast('已更新应急医院排序（演示态）')
    }
  }

  function getLatestVal(prof, key) {
    var rows = labsFor(prof, key, 'all')
    return rows.length ? rows[rows.length - 1].value : null
  }

  function defaultScoreInputs(prof) {
    var saved = prof.scoreInputs
    if (saved) return Object.assign({}, saved)
    var today = data().TODAY || '2026-11-30'
    var rf = filterPublicRecords(prof.cholangitisRedflagLogs).slice(-1)[0] || {}
    return {
      date: today,
      bodyTempC: rf.bodyTempC != null ? rf.bodyTempC : (getLatestVal(prof, 'BODY_TEMP') || 36.6),
      chills: Boolean(rf.chillsRigorFlag),
      ruqPain: Boolean(rf.ruqPainFlag),
      sbpMmhg: rf.sbpMmhg != null ? rf.sbpMmhg : 120,
      mentalChanged: /嗜睡|昏迷|模糊|烦躁|淡漠/.test(String(rf.mentalStatusNote || '')),
      tbilUmol: getLatestVal(prof, 'TBIL') || 24.8,
      inr: getLatestVal(prof, 'INR_VALUE') || 1.02,
      albuminGl: getLatestVal(prof, 'ALBUMIN') || 40.0,
      creatinineUmol: getLatestVal(prof, 'SERUM_CREATININE') || 78.0,
      wbc: getLatestVal(prof, 'WBC') || 6.2,
      crp: getLatestVal(prof, 'CRP') || 4.0,
      ascitesScore: 1,
      encephScore: 1,
      sourceMode: 'manual'
    }
  }

  function parseVoiceToScoreInputs(text, base) {
    var out = Object.assign({}, base, { sourceMode: 'voice' })
    var s = String(text || '')
    var mTemp = s.match(/(?:体温|发烧|发热)[^\d]{0,4}(\d{2}(?:\.\d+)?)/)
    if (mTemp) out.bodyTempC = Number(mTemp[1])
    if (/寒战|打哆嗦|发冷/.test(s)) out.chills = true
    if (/右上腹痛|上腹痛|肚子痛|腹痛/.test(s)) out.ruqPain = true
    var mSbp = s.match(/(?:收缩压|高压|血压)[^\d]{0,4}(\d{2,3})/)
    if (mSbp) out.sbpMmhg = Number(mSbp[1])
    if (/嗜睡|意识模糊|神志不清|昏迷/.test(s)) out.mentalChanged = true
    var mTbil = s.match(/(?:总胆红素|TBIL|胆红素)[^\d]{0,6}(\d+(?:\.\d+)?)/i)
    if (mTbil) out.tbilUmol = Number(mTbil[1])
    var mInr = s.match(/(?:INR|国际标准化比值)[^\d]{0,4}(\d+(?:\.\d+)?)/i)
    if (mInr) out.inr = Number(mInr[1])
    var mAlb = s.match(/(?:白蛋白|ALB)[^\d]{0,4}(\d+(?:\.\d+)?)/i)
    if (mAlb) out.albuminGl = Number(mAlb[1])
    var mCr = s.match(/(?:肌酐|Cr)[^\d]{0,4}(\d+(?:\.\d+)?)/i)
    if (mCr) out.creatinineUmol = Number(mCr[1])
    var mWbc = s.match(/(?:白细胞|WBC)[^\d]{0,4}(\d+(?:\.\d+)?)/i)
    if (mWbc) out.wbc = Number(mWbc[1])
    var mCrp = s.match(/(?:CRP|C反应蛋白)[^\d]{0,4}(\d+(?:\.\d+)?)/i)
    if (mCrp) out.crp = Number(mCrp[1])
    return out
  }

  function computeBiliaryScores(inp) {
    var temp = Number(inp.bodyTempC) || 36.5
    var sbp = Number(inp.sbpMmhg) || 120
    var tbil = Math.max(1, Number(inp.tbilUmol) || 17.1)
    var inr = Math.max(0.8, Number(inp.inr) || 1.0)
    var alb = Number(inp.albuminGl) || 40.0
    var cr = Math.max(20, Number(inp.creatinineUmol) || 70)
    var wbc = Number(inp.wbc) || 6.0
    var crp = Number(inp.crp) || 3.0

    /* 1. TG18 急性胆管炎客观要素计数（仅做客观条目计数，不作临床诊断结论） */
    var tgInflam = []
    if (temp >= 38.0 || inp.chills) tgInflam.push('发热/寒战')
    if (wbc < 4.0 || wbc > 10.0 || crp >= 10.0) tgInflam.push('WBC/CRP 炎症指标异常')
    var tgChol = []
    if (tbil >= 34.2) tgChol.push('TBIL ≥34.2 μmol/L')
    if (inp.ruqPain) tgChol.push('右上腹痛')
    var tgOrgan = []
    if (sbp < 90) tgOrgan.push('收缩压 <90 mmHg')
    if (inp.mentalChanged) tgOrgan.push('意识状态改变')
    if (cr > 176.8) tgOrgan.push('肌酐 >176.8 μmol/L')
    if (inr > 1.5) tgOrgan.push('INR >1.5')
    if (wbc > 12.0 || wbc < 4.0 || temp >= 39.0) tgOrgan.push('高热 ≥39℃ 或 WBC 显著异常')

    /* 2. Child-Pugh 肝功能积分（5-15 分） */
    var cpBil = tbil < 34 ? 1 : (tbil <= 51 ? 2 : 3)
    var cpAlb = alb > 35 ? 1 : (alb >= 28 ? 2 : 3)
    var cpInr = inr < 1.7 ? 1 : (inr <= 2.3 ? 2 : 3)
    var cpAsc = Number(inp.ascitesScore) || 1
    var cpEnc = inp.mentalChanged ? 3 : (Number(inp.encephScore) || 1)
    var cpTotal = cpBil + cpAlb + cpInr + cpAsc + cpEnc

    /* 3. MELD 积分 */
    var tbilMg = Math.max(1.0, tbil / 17.1)
    var crMg = Math.max(1.0, Math.min(4.0, cr / 88.4))
    var inrClamped = Math.max(1.0, inr)
    var meldRaw = 3.78 * Math.log(tbilMg) + 11.2 * Math.log(inrClamped) + 9.57 * Math.log(crMg) + 6.43
    var meld = Math.max(6, Math.round(meldRaw))

    return {
      tgInflam: tgInflam,
      tgChol: tgChol,
      tgOrgan: tgOrgan,
      cpTotal: cpTotal,
      cpParts: { bil: cpBil, alb: cpAlb, inr: cpInr, asc: cpAsc, enc: cpEnc },
      cpDetail: 'TBIL ' + cpBil + ' + ALB ' + cpAlb + ' + INR ' + cpInr + ' + 腹水 ' + cpAsc + ' + 脑病 ' + cpEnc,
      meld: meld,
      meldParts: { tbilMg: tbilMg, inrClamped: inrClamped, crMg: crMg },
      meldDetail: 'TBIL ' + tbilMg.toFixed(1) + ' mg/dL · INR ' + inrClamped.toFixed(2) + ' · Cr ' + crMg.toFixed(2) + ' mg/dL'
    }
  }

  var NAV_ITEMS = [
    { key: 'dashboard', label: '看板', sub: '五步急症闭环与 Charcot 红旗', subs: [{ key: 'overview', label: '全景总览' }, { key: 'alerts', label: '支架到期与待问' }] },
    { key: 'metrics', label: '指标', sub: '9大分组与3D翻转卡', subs: [{ key: 'cards', label: '9组指标卡（点击翻转）' }, { key: 'table', label: '全部测量明细' }] },
    { key: 'timeline', label: '一图秀', sub: '减黄曲线与离散散点', subs: [{ key: 'chart', label: '多指标一图秀' }, { key: 'discrete', label: '离散分级轨（便尿/瘙痒/通畅）' }] },
    { key: 'treatment', label: '减黄术式与历程', sub: 'ERCP/PTCD/EUS-BD 对比与历程', subs: [{ key: 'modality_cards', label: 'ERCP / PTCD / EUS-BD(两种) 管理卡' }, { key: 'regimen_plan', label: '引流与支架历程' }, { key: 'diagnosis', label: '梗阻定位与方案原话' }, { key: 'imaging_milestones', label: '影像与减黄节点里程碑' }] },
    { key: 'care', label: '急诊评分与专护', sub: '同源评分/胆汁比色/红旗/支架', subs: [{ key: 'scores_unified', label: '同源多评分（保存并评分）' }, { key: 'drain_output', label: 'PTCD/ENBD 胆汁量与比色' }, { key: 'cholangitis_redflag', label: 'Charcot/Reynolds 红旗日志' }, { key: 'stent_registry', label: '胆道支架台账与通畅期' }, { key: 'symptom_nutrition', label: '陶土便/瘙痒睡眠/VitK 营养' }] },
    { key: 'trials', label: '临床研究', sub: '胆道梗阻精准粗筛', subs: [{ key: 'match', label: '临床研究粗筛对照' }, { key: 'saved', label: '已收藏待问' }] },
    { key: 'records', label: '应急医院与资料', sub: '术式关联医院/报告/用药/设置', subs: [{ key: 'hospitals', label: '应急医院和医生（TOP 1-3）' }, { key: 'docs', label: '报告与原件' }, { key: 'meds', label: '在用药物' }, { key: 'import', label: '本机文本抽取' }, { key: 'settings', label: '全局设置（目录/Token）' }] },
    { key: 'visits', label: '复诊与私密', sub: '问题清单与私密隔离区', subs: [{ key: 'prep', label: '复诊问题清单' }, { key: 'feelings', label: '私密感受（三出口隔离）' }] }
  ]

  var state = {
    profileId: 'profile-a',
    page: 'dashboard',
    sub: {
      dashboard: 'overview',
      metrics: 'cards',
      timeline: 'chart',
      treatment: 'modality_cards',
      care: 'scores_unified',
      trials: 'match',
      records: 'hospitals',
      visits: 'prep'
    },
    sel: ['TBIL', 'BILE_DAILY_ML', 'STOOL_URINE_COLOR_GRADE', 'DRAIN_PATENCY_GRADE'],
    range: 'all',
    showEpisodes: true,
    pinnedPoint: null,
    flipped: {},
    themeIdx: 0,
    largeFont: false,
    trialPrefs: { type: 'interventional', region: 'all', subtype: 'all', keyword: '' },
    trialRecords: null,
    trialSnapshotTotal: 6,
    lastImportCandidates: [],
    mineruStatus: null,
    dataDir: '',
    selectedModality: 'ERCP',
    hospGroupFilter: 'all',
    erModalOpen: false,
    scoreMode: 'manual',
    voiceText: '',
    scoreDraft: null,
    dragErHospId: null
  }

  function $(sel, root) { return (root || document).querySelector(sel) }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)) }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;')
  }

  function data() { return window.DEMO_DATA || { TODAY: '2026-11-28', METRIC_DEFS: [], METRIC_GROUPS: [], TRIAL_SAMPLES: [], profiles: [] } }

  function currentProfile() {
    var ps = data().profiles || []
    for (var i = 0; i < ps.length; i++) if (ps[i].id === state.profileId) return ps[i]
    return ps[0] || { id: 'empty', name: '未建档', labs: [], treatments: [] }
  }

  function metricDefs() { return data().METRIC_DEFS || [] }
  function metricGroups() { return data().METRIC_GROUPS || [] }
  function defOf(key) {
    var ds = metricDefs()
    for (var i = 0; i < ds.length; i++) if (ds[i].key === key) return ds[i]
    return null
  }

  function filterPublicRecords(rows) {
    return (Array.isArray(rows) ? rows : []).filter(function (r) { return r && !r.private && !r.is_private })
  }

  function countPrivateRecords(prof) {
    if (!prof) return 0
    var buckets = [prof.feelings, prof.labs, prof.drainOutputLogs, prof.cholangitisRedflagLogs, prof.stentRegistryLogs, prof.symptomNutritionLogs, prof.visitPrep, prof.reports, prof.docs, prof.meds]
    var n = 0
    for (var i = 0; i < buckets.length; i++) {
      var arr = buckets[i] || []
      for (var j = 0; j < arr.length; j++) if (arr[j] && (arr[j].private || arr[j].is_private)) n++
    }
    return n
  }

  function dayDiff(fromIso, toIso) {
    if (!fromIso || !toIso) return null
    var a = Date.parse(fromIso + 'T00:00:00'), b = Date.parse(toIso + 'T00:00:00')
    if (!isFinite(a) || !isFinite(b)) return null
    return Math.round((b - a) / 86400000)
  }

  function fmtNum(v, dec) {
    if (v == null || !isFinite(Number(v))) return '—'
    var n = Number(v)
    return dec != null ? n.toFixed(dec) : String(n)
  }

  function isDiscrete(def) {
    return Boolean(def && (def.discrete || def.chartMode === 'dots' || def.chartMode === 'discrete_node'))
  }

  function shortTitleOf(def) {
    if (!def) return ''
    return def.shortTitle || def.title
  }

  function rangeCutoff(rangeKey) {
    var today = data().TODAY || '2026-11-28'
    var ms = Date.parse(today + 'T00:00:00')
    if (rangeKey === '3m') return ms - 92 * 86400000
    if (rangeKey === '6m') return ms - 183 * 86400000
    if (rangeKey === '1y') return ms - 366 * 86400000
    return 0
  }

  function labsFor(prof, key, rangeKey) {
    var cut = rangeCutoff(rangeKey || 'all')
    return filterPublicRecords(prof.labs).filter(function (l) {
      if (l.metricKey !== key || l.value == null || !isFinite(Number(l.value))) return false
      if (!cut || !l.date) return true
      return Date.parse(l.date + 'T00:00:00') >= cut
    }).sort(function (a, b) { return String(a.date || '').localeCompare(String(b.date || '')) })
  }

  function smoothPath(pts) {
    if (!pts.length) return ''
    if (pts.length === 1) return 'M' + pts[0].x.toFixed(1) + ',' + pts[0].y.toFixed(1)
    var d = 'M' + pts[0].x.toFixed(1) + ',' + pts[0].y.toFixed(1)
    for (var i = 1; i < pts.length; i++) {
      var prev = pts[i - 1], cur = pts[i]
      var mx = ((prev.x + cur.x) / 2).toFixed(1)
      d += ' C' + mx + ',' + prev.y.toFixed(1) + ' ' + mx + ',' + cur.y.toFixed(1) + ' ' + cur.x.toFixed(1) + ',' + cur.y.toFixed(1)
    }
    return d
  }

  function swimColor(kind) {
    var map = {
      ptcd_external_drain: '#0f6b63',
      enbd_nasobiliary_drain: '#1f7a8c',
      ercp_plastic_stent: '#2b6cb0',
      ercp_sems_metal_stent: '#6b4c9a',
      cholangitis_anti_infect: '#c05621'
    }
    return map[kind] || '#4a6b65'
  }

  function courseKindLabel(kind) {
    var map = {
      ptcd_external_drain: 'PTCD 经皮肝穿刺外引流',
      enbd_nasobiliary_drain: 'ENBD 经鼻胆管外引流',
      ercp_plastic_stent: 'ERCP 胆道塑料支架（PS）置入/更换',
      ercp_sems_metal_stent: 'ERCP 自膨式金属支架（SEMS）置入',
      cholangitis_anti_infect: '急性胆管炎冲洗与抗感染处理',
      other: '其他减黄/协同记录'
    }
    return map[kind] || kind || '引流/支架事件'
  }

  function showToast(msg) {
    var el = $('#toast')
    if (!el) return
    el.textContent = msg
    el.classList.add('show')
    clearTimeout(showToast._t)
    showToast._t = setTimeout(function () { el.classList.remove('show') }, 2600)
  }

  function postDraftToAgent(prompt) {
    if (window.parent !== window) {
      window.parent.postMessage({ type: 'biliary-obstruction:agent-draft', prompt: prompt }, window.location.origin)
      showToast('已将脱敏复诊草稿发送到右侧 AI 会话（只填不自动发送）')
      return
    }
    var pane = $('#agent-pane'), inp = $('#agent-input')
    if (pane) pane.classList.remove('collapsed')
    if (inp) { inp.value = prompt; inp.focus() }
    showToast('脱敏草稿已填入 AI 演示坞输入框（不含私密记录）')
  }

  function buildVisitDraft(prof) {
    var dg = prof.biliaryRecord || {}
    var lines = [
      '【小清胆宝 BiliObsPal · 黄疸/胆道梗阻（CX-013）复诊客观摘要（已排除全部私密记录）】',
      '患者：' + prof.name + (prof.ageYears != null ? '（' + prof.ageYears + '岁）' : ''),
      '标签：' + (prof.tag || '—'),
      '梗阻部位与病因原话：' + (dg.etiologyVerbatimText || '未登记') + '；' + (dg.obstructionSiteText || ''),
      '引流/支架方案原话：' + (dg.drainageModeText || '未登记') + '；' + (dg.stentPlanText || ''),
      '最新核心减黄与随访指标：'
    ]
    var keys = ['TBIL', 'DBIL', 'ALP', 'GGT', 'BILE_DAILY_ML', 'DRAIN_PATENCY_GRADE', 'STOOL_URINE_COLOR_GRADE', 'PRURITUS_SLEEP_GRADE', 'BODY_TEMP', 'INR_VALUE', 'ALBUMIN', 'CA19_9']
    for (var i = 0; i < keys.length; i++) {
      var d = defOf(keys[i])
      var rows = labsFor(prof, keys[i], 'all')
      var last = rows[rows.length - 1]
      if (d && last) lines.push('- ' + shortTitleOf(d) + '：' + fmtNum(last.value, d.decimals) + ' ' + d.unit + '（' + last.date + '）')
    }
    var openQ = filterPublicRecords(prof.visitPrep).filter(function (v) { return !v.answeredOn })
    if (openQ.length) {
      lines.push('待问肝胆外科/消化内镜医生问题：')
      openQ.forEach(function (q, idx) { lines.push((idx + 1) + '. ' + q.content) })
    }
    lines.push('请帮我整理为简洁、有条理的复诊沟通用语（不要做诊断、不给医疗处方或拔管/换架指令）。')
    return lines.join('\n')
  }

  function badgeForMetric(def, latest) {
    if (!latest) return '<span class="tag">暂无记录</span>'
    var v = Number(latest.value)
    if (def.key === 'TBIL') return v <= 20.5 ? '<span class="tag ok">≤20.5 正常</span>' : (v >= 171 ? '<span class="tag warn">' + fmtNum(v, 1) + ' 明显升高</span>' : '<span class="tag">' + fmtNum(v, 1) + ' 减黄中</span>')
    if (def.key === 'DBIL') return v <= 6.8 ? '<span class="tag ok">≤6.8 正常</span>' : '<span class="tag">' + fmtNum(v, 1) + ' μmol/L</span>'
    if (def.key === 'IBIL') return v <= 13.7 ? '<span class="tag ok">正常</span>' : '<span class="tag">偏高</span>'
    if (def.key === 'ALP') return v <= 125 ? '<span class="tag ok">≤125 正常</span>' : '<span class="tag">' + fmtNum(v, 0) + ' 淤积酶</span>'
    if (def.key === 'GGT') return v <= 60 ? '<span class="tag ok">≤60 正常</span>' : '<span class="tag">' + fmtNum(v, 0) + ' U/L</span>'
    if (def.key === 'ALT' || def.key === 'AST') return v <= 40 ? '<span class="tag ok">正常</span>' : '<span class="tag">' + fmtNum(v, 0) + ' 偏高</span>'
    if (def.key === 'BILE_DAILY_ML') return (v >= 300 && v <= 800) ? '<span class="tag ok">300–800 引流顺畅</span>' : (v < 150 ? '<span class="tag warn">&lt;150 核查通畅</span>' : '<span class="tag">' + fmtNum(v, 0) + ' mL/d</span>')
    if (def.key === 'DRAIN_PATENCY_GRADE') return v >= 3 ? '<span class="tag ok">3 级 · 通畅稳定</span>' : (v === 2 ? '<span class="tag">2 级 · 偏慢</span>' : '<span class="tag warn">' + v + ' 级 · 堵管/中断</span>')
    if (def.key === 'TUBE_EXTERNAL_LEN') return '<span class="tag">' + fmtNum(v, 1) + ' cm 固定</span>'
    if (def.key === 'BODY_TEMP') return v >= 38.0 ? '<span class="tag warn">≥38.0℃ 发热红旗</span>' : '<span class="tag ok">平稳无热</span>'
    if (def.key === 'WBC') return v > 9.5 ? '<span class="tag warn">&gt;9.5 偏高</span>' : '<span class="tag ok">正常</span>'
    if (def.key === 'CRP') return v > 8.0 ? '<span class="tag warn">&gt;8.0 炎症升高</span>' : '<span class="tag ok">正常</span>'
    if (def.key === 'PCT') return v >= 0.5 ? '<span class="tag warn">≥0.50 警惕感染</span>' : '<span class="tag ok">&lt;0.50 平稳</span>'
    if (def.key === 'STOOL_URINE_COLOR_GRADE') return v === 0 ? '<span class="tag ok">0 级 · 便尿正常</span>' : (v >= 2 ? '<span class="tag warn">' + v + ' 级 · 陶土便/浓茶尿</span>' : '<span class="tag">1 级 · 轻浅</span>')
    if (def.key === 'PRURITUS_VAS') return v <= 2.0 ? '<span class="tag ok">≤2.0 轻微/无</span>' : (v >= 7.0 ? '<span class="tag warn">≥7.0 重度瘙痒</span>' : '<span class="tag">中度</span>')
    if (def.key === 'PRURITUS_SLEEP_GRADE') return v === 0 ? '<span class="tag ok">0 级 · 安睡</span>' : (v >= 2 ? '<span class="tag warn">' + v + ' 级 · 扰眠</span>' : '<span class="tag">1 级 · 偶发</span>')
    if (def.key === 'INR_VALUE') return v <= 1.15 ? '<span class="tag ok">正常</span>' : '<span class="tag warn">&gt;1.15 核对 VitK</span>'
    if (def.key === 'PT_SEC') return v <= 14.0 ? '<span class="tag ok">正常</span>' : '<span class="tag warn">延长</span>'
    if (def.key === 'ALBUMIN') return v >= 40.0 ? '<span class="tag ok">≥40 正常</span>' : (v < 35.0 ? '<span class="tag warn">&lt;35 偏低</span>' : '<span class="tag">回升中</span>')
    if (def.key === 'BODY_WEIGHT') return '<span class="tag">' + fmtNum(v, 1) + ' kg</span>'
    if (def.key === 'SERUM_CREATININE') return v <= 106 ? '<span class="tag ok">正常</span>' : '<span class="tag warn">偏高</span>'
    if (def.key === 'CA19_9') return v < 37 ? '<span class="tag ok">&lt;37 正常</span>' : '<span class="tag">' + fmtNum(v, 1) + ' 需减黄对照</span>'
    return '<span class="tag">已记录</span>'
  }

  function metricCardHtml(prof, def) {
    var rows = labsFor(prof, def.key, 'all')
    var latest = rows[rows.length - 1]
    var prev = rows.length > 1 ? rows[rows.length - 2] : null
    var flipped = Boolean(state.flipped[def.key])
    var valText = latest ? fmtNum(latest.value, def.decimals) : '—'
    var deltaText = '仅 1 条记录'
    if (latest && prev && isFinite(latest.value) && isFinite(prev.value)) {
      var diff = Number(latest.value) - Number(prev.value)
      if (def.changeMode === 'pct' && Number(prev.value) !== 0) {
        var pct = (diff / Math.abs(Number(prev.value))) * 100
        deltaText = (diff >= 0 ? '+' : '') + pct.toFixed(1) + '% 较前次'
      } else {
        deltaText = (diff >= 0 ? '+' : '') + fmtNum(diff, def.decimals) + ' ' + def.unit + ' 较前次'
      }
    } else if (!latest) {
      deltaText = '暂无记录'
    }

    var spark = ''
    if (rows.length >= 2 && !isDiscrete(def)) {
      var vals = rows.map(function (r) { return Number(r.value) })
      var minV = Math.min.apply(null, vals), maxV = Math.max.apply(null, vals)
      var span = (maxV - minV) || 1
      var pts = rows.map(function (r, i) {
        return { x: 8 + (i / (rows.length - 1)) * 164, y: 34 - ((Number(r.value) - minV) / span) * 26 }
      })
      spark = '<svg class="spark" viewBox="0 0 180 40" aria-hidden="true"><path d="' + smoothPath(pts) + '" fill="none" stroke="' + esc(def.color) + '" stroke-width="2.2" pathLength="1"/></svg>'
    } else if (rows.length >= 1) {
      var dots = rows.map(function (r, i) {
        var x = rows.length === 1 ? 90 : 14 + (i / (rows.length - 1)) * 152
        return '<circle cx="' + x.toFixed(1) + '" cy="20" r="4.5" fill="' + esc(def.color) + '"/>'
      }).join('')
      spark = '<svg class="spark" viewBox="0 0 180 40" aria-hidden="true">' + dots + '</svg>'
    }

    var histHtml = rows.slice(-4).reverse().map(function (r) {
      return '<li><span>' + esc(r.date) + '</span><b>' + fmtNum(r.value, def.decimals) + ' ' + esc(def.unit) + '</b></li>'
    }).join('') || '<li class="muted">暂无历史测量</li>'

    return '<div class="flip-card' + (flipped ? ' flipped' : '') + '" data-flip="' + esc(def.key) + '">' +
      '<div class="flip-inner">' +
        '<div class="flip-face flip-front">' +
          '<div class="fc-head"><span class="fc-title">' + esc(shortTitleOf(def)) + '</span>' + badgeForMetric(def, latest) + '</div>' +
          '<div class="fc-val"><strong style="color:' + esc(def.color) + '">' + esc(valText) + '</strong><span>' + esc(def.unit) + '</span></div>' +
          spark +
          '<div class="fc-foot"><span>' + esc(deltaText) + '</span><span class="fc-hint">点击翻转看明细 ↻</span></div>' +
        '</div>' +
        '<div class="flip-face flip-back">' +
          '<div class="fc-head"><strong>' + esc(def.title) + '</strong><span class="fc-hint">↻ 返回</span></div>' +
          '<p class="fc-ref">' + esc(def.refText || def.note || '') + '</p>' +
          '<ul class="fc-hist">' + histHtml + '</ul>' +
        '</div>' +
      '</div>' +
    '</div>'
  }

  function renderDashboard(prof, sub) {
    var today = data().TODAY || '2026-11-28'
    var days = dayDiff(prof.anchorDate, today)
    var privCount = countPrivateRecords(prof)
    var dg = prof.biliaryRecord || {}
    var stents = filterPublicRecords(prof.stentRegistryLogs)
    var latestStent = stents[stents.length - 1]
    var stentInfo = computeStentPatency(latestStent, today)
    var redflags = filterPublicRecords(prof.cholangitisRedflagLogs)
    var latestRf = redflags[redflags.length - 1]
    var rfStatus = classifyCholangitisRedFlag(latestRf)

    if (sub === 'alerts') {
      var openPrep = filterPublicRecords(prof.visitPrep).filter(function (v) { return !v.answeredOn })
      var tbil = labsFor(prof, 'TBIL', 'all').pop()
      var patency = labsFor(prof, 'DRAIN_PATENCY_GRADE', 'all').pop()
      return '<section class="card">' +
        '<div class="card-head"><div><h2>胆道梗阻支架周期与急诊红旗提醒</h2><p>出现发热寒战 + 右上腹痛 + 黄疸加深（Charcot 三联征）或低血压/意识改变（Reynolds 五联征）请即刻 120 急诊</p></div>' +
        '<button type="button" class="btn-primary" data-action="draft-visit">送到 AI 整理</button></div>' +
        '<div class="grid-3">' +
          '<div class="stat-box"><span>支架台账与通畅窗</span><strong>' + esc(latestStent ? latestStent.stentType : '暂无支架') + '</strong><small>' + (stentInfo && stentInfo.remainDays != null ? '已置入 ' + stentInfo.elapsedDays + ' 天 · 距预期 ' + stentInfo.expectedDays + ' 天剩 ' + stentInfo.remainDays + ' 天（计划 ' + esc(latestStent.plannedReviewOn || '待定') + '）' : '请核对支架置入原话') + '</small></div>' +
          '<div class="stat-box"><span>最新减黄与通畅度</span><strong>TBIL ' + (tbil ? fmtNum(tbil.value, 1) + ' μmol/L' : '—') + '</strong><small>通畅度分级：' + (patency ? fmtNum(patency.value, 0) + ' 级（0–3 级）' : '—') + '</small></div>' +
          '<div class="stat-box"><span>Charcot/Reynolds 最近核查</span><strong>' + esc(rfStatus.level === 'urgent' ? '曾触发急诊红旗' : (rfStatus.level === 'watch' ? '重点观察' : '当前平稳')) + '</strong><small>' + esc(rfStatus.why) + '</small></div>' +
        '</div>' +
        '<h3 class="sub-h3">待问肝胆外科/内镜门诊清单（' + openPrep.length + ' 条）</h3>' +
        '<ul class="list">' + (openPrep.map(function (q) {
          return '<li><div><strong>' + esc(q.content) + '</strong><small>来源：' + esc(q.sourceRef || '患者整理') + ' · ' + esc(q.addedOn || '') + '</small></div></li>'
        }).join('') || '<li class="muted">暂无待问条目</li>') + '</ul>' +
      '</section>'
    }

    var dashKeys = (Array.isArray(prof.dashKeys) && prof.dashKeys.length) ? prof.dashKeys : ['TBIL', 'BILE_DAILY_ML', 'STOOL_URINE_COLOR_GRADE', 'DRAIN_PATENCY_GRADE']
    var quickCards = dashKeys.map(function (k) {
      var d = defOf(k)
      return d ? metricCardHtml(prof, d) : ''
    }).join('')
    var erHospTop = getEmergencyHospitals(prof)[0]

    return '<div class="loop-step-bar" role="navigation" aria-label="急症五步闭环导航">' +
      '<button type="button" class="loop-step-pill active" data-action="go-sub" data-to="treatment" data-sub="modality_cards">① 减黄术式对比卡（ERCP/PTCD/EUS-BD）</button>' +
      '<button type="button" class="loop-step-pill" data-action="add-redflag">② 30秒 Charcot 红旗核查</button>' +
      '<button type="button" class="loop-step-pill" data-action="go-sub" data-to="records" data-sub="hospitals">③ 术式关联应急医院（' + esc(erHospTop ? erHospTop.name : '待建') + '）</button>' +
      '<button type="button" class="loop-step-pill" data-action="open-er-card">④ 🚑 30秒急诊医生接手卡</button>' +
      '<button type="button" class="loop-step-pill" data-action="go-sub" data-to="care" data-sub="scores_unified">⑤ 同源多评分（保存并评分）</button>' +
    '</div>' +
    '<div class="redflag-banner" role="region" aria-label="Charcot 三联征与 Reynolds 五联征急诊红旗首屏提示">' +
      '<div><strong>🚨 Charcot 三联征 / Reynolds 五联征急诊红旗首屏提示</strong>' +
      '<p>若出现「突发高热 ≥38.0℃ 伴寒战 + 右上腹剧痛 + 黄疸骤深/浓茶尿」，或合并「低血压头晕、神志淡漠嗜睡」，或外引流管突然无胆汁流出/脱管，请<strong>立即前往急诊科或拨打 120</strong>，勿居家观察等待。</p></div>' +
      '<button type="button" class="btn-ghost" data-action="add-redflag">＋ 记录红旗体征</button>' +
    '</div>' +
    '<section class="card hero-card">' +
      '<div class="hero-top">' +
        '<div>' +
          '<div class="hero-kicker">CX-013 黄疸/胆道梗阻与胆管炎 · PTCD / ENBD / ERCP 支架减黄工作台</div>' +
          '<h2 class="hero-title">' + esc(prof.name) + '</h2>' +
          '<p class="hero-sub">' + esc(prof.headline || prof.tag || '') + '</p>' +
        '</div>' +
        '<div class="hero-badges">' +
          '<span class="pill-info">' + esc(prof.anchorLabel || '减黄起点') + '：' + (days != null ? '第 ' + days + ' 天' : '—') + '</span>' +
          (stentInfo && stentInfo.remainDays != null ? '<span class="pill-info">支架窗剩余：' + stentInfo.remainDays + ' 天</span>' : '') +
          '<span class="pill-info">已隔离私密记录：' + privCount + ' 条</span>' +
        '</div>' +
      '</div>' +
      (prof.actionPlan ? '<div class="callout-plan"><strong>医生行动计划（病历原话照录 · 突发高热寒战腹痛黄疸请即刻 120 急诊）</strong><p>' + esc(prof.actionPlan) + '</p></div>' : '') +
    '</section>' +
    '<section class="card">' +
      '<div class="card-head"><div><h2>核心减黄与通畅状态卡（点击 3D 翻转看历史与参考窗）</h2><p>共覆盖 9 大胆道梗阻随访分组；进入「指标」页可查看全部 ' + metricDefs().length + ' 项指标</p></div>' +
      '<div class="toolbar"><button type="button" class="btn-ghost" data-action="go-page" data-to="metrics">查看全部 9 组指标</button><button type="button" class="btn-primary" data-action="add-lab">＋ 登记化验/引流值</button></div></div>' +
      '<div class="flip-grid">' + quickCards + '</div>' +
    '</section>' +
    '<section class="card">' +
      '<div class="card-head"><div><h2>快捷入口</h2><p>记录 PTCD/ENBD 引流胆汁与支架事件、查看多指标减黄一图秀或整理专科复诊草稿</p></div></div>' +
      '<div class="action-grid">' +
        '<button type="button" class="action-tile" data-action="go-page" data-to="timeline"><strong>打开减黄多指标一图秀</strong><span>5 刻度趋势曲线 + 引流/支架泳道 + 陶土便/瘙痒/通畅离散散点</span></button>' +
        '<button type="button" class="action-tile" data-action="add-treatment"><strong>＋ 记录新引流/支架/抗感染事件</strong><span>PTCD、ENBD、ERCP 塑料/金属支架与胆管炎处置</span></button>' +
        '<button type="button" class="action-tile" data-action="go-page" data-to="care"><strong>进入引流专护与支架台账</strong><span>每日胆汁 mL 与比色、Charcot 红旗、支架倒计时、瘙痒睡眠</span></button>' +
        '<button type="button" class="action-tile" data-action="draft-visit"><strong>生成专科复诊草稿</strong><span>脱敏摘要一键填入 AI 面板，私密记录严格不进入上下文</span></button>' +
      '</div>' +
    '</section>'
  }

  function renderMetrics(prof, sub) {
    var defs = metricDefs()
    var groups = metricGroups()
    if (sub === 'table') {
      var rows = filterPublicRecords(prof.labs).slice().sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')) })
      return '<section class="card">' +
        '<div class="card-head"><div><h2>全部公开测量明细（' + rows.length + ' 条）</h2><p>按日期倒序展示，可核对检测机构、检验方法与随访阶段</p></div>' +
        '<button type="button" class="btn-primary" data-action="add-lab">＋ 登记新测量</button></div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>日期</th><th>指标</th><th>数值</th><th>阶段</th><th>方法/机构</th><th>备注</th></tr></thead><tbody>' +
        (rows.map(function (r) {
          var d = defOf(r.metricKey)
          return '<tr><td>' + esc(r.date || '—') + '</td><td><strong>' + esc(d ? shortTitleOf(d) : r.metricKey) + '</strong></td><td>' + fmtNum(r.value, d ? d.decimals : 1) + ' ' + esc(r.unit || (d ? d.unit : '')) + '</td><td>' + esc(r.carePhase || '—') + '</td><td>' + esc((r.method || '') + (r.org ? ' · ' + r.org : '')) + '</td><td>' + esc(r.note || '—') + '</td></tr>'
        }).join('') || '<tr><td colspan="6" class="muted">暂无测量记录</td></tr>') +
        '</tbody></table></div>' +
      '</section>'
    }

    var groupBlocks = groups.map(function (g) {
      var gDefs = defs.filter(function (d) { return d.category === g.key })
      if (!gDefs.length) return ''
      return '<section class="card">' +
        '<div class="card-head"><div><h2>' + esc(g.title) + '</h2><p>点击卡片任意位置 3D 翻转查看参考范围与近 4 次历史测量</p></div>' +
        '<button type="button" class="btn-ghost" data-action="add-lab" data-cat="' + esc(g.key) + '">＋ 登记本组指标</button></div>' +
        '<div class="flip-grid">' + gDefs.map(function (d) { return metricCardHtml(prof, d) }).join('') + '</div>' +
      '</section>'
    }).join('')

    return groupBlocks || '<section class="card"><p class="muted">未加载指标分组定义</p></section>'
  }

  function renderTimeline(prof, sub) {
    var defs = metricDefs()
    if (sub === 'discrete') {
      var discDefs = defs.filter(isDiscrete)
      return discDefs.map(function (d) {
        var rows = labsFor(prof, d.key, 'all')
        return '<section class="card">' +
          '<div class="card-head"><div><h2>' + esc(d.title) + '（离散散点轨 · 不连续插值）</h2><p>' + esc(d.refText || d.note || '') + '</p></div></div>' +
          '<ul class="list">' + (rows.map(function (r) {
            return '<li><div><strong>' + esc(r.date) + ' · ' + fmtNum(r.value, 0) + ' ' + esc(d.unit) + '</strong> ' + badgeForMetric(d, r) + '<small>' + esc(r.carePhase || '') + (r.note ? ' · ' + r.note : '') + (r.org ? ' · ' + r.org : '') + '</small></div></li>'
          }).join('') || '<li class="muted">暂无该离散分级记录</li>') + '</ul>' +
        '</section>'
      }).join('')
    }

    var series = state.sel.map(function (k) {
      var d = defOf(k)
      return d ? { def: d, rows: labsFor(prof, k, state.range) } : null
    }).filter(Boolean)

    var allDates = []
    series.forEach(function (s) { s.rows.forEach(function (r) { if (r.date && allDates.indexOf(r.date) < 0) allDates.push(r.date) }) })
    if (state.showEpisodes) {
      ;(prof.treatments || []).forEach(function (t) {
        if (t.startDate && allDates.indexOf(t.startDate) < 0) allDates.push(t.startDate)
        if (t.endDate && allDates.indexOf(t.endDate) < 0) allDates.push(t.endDate)
      })
    }
    allDates.sort()
    if (!allDates.length) allDates = [data().TODAY || '2026-11-28']

    var tMin = Date.parse(allDates[0] + 'T00:00:00')
    var tMax = Date.parse(allDates[allDates.length - 1] + 'T00:00:00')
    var tSpan = Math.max(86400000, tMax - tMin)
    var W = 840, H = 336
    var padL = 46, padR = 168, padT = 74, padB = 34
    var plotW = W - padL - padR
    var plotH = H - padT - padB

    function xOf(iso) {
      var t = Date.parse(iso + 'T00:00:00')
      if (!isFinite(t)) return padL
      return padL + ((t - tMin) / tSpan) * plotW
    }

    var swimHtml = ''
    if (state.showEpisodes) {
      var trs = prof.treatments || []
      swimHtml = '<g class="swimlanes">' + trs.map(function (t, idx) {
        var x1 = xOf(t.startDate)
        var x2 = t.endDate ? xOf(t.endDate) : (padL + plotW)
        var y = 14 + (idx % 3) * 18
        var color = swimColor(t.courseKind)
        if (Math.abs(x2 - x1) < 6) {
          return '<polygon points="' + x1.toFixed(1) + ',' + (y - 5) + ' ' + (x1 + 5).toFixed(1) + ',' + y + ' ' + x1.toFixed(1) + ',' + (y + 5) + ' ' + (x1 - 5).toFixed(1) + ',' + y + '" fill="' + color + '"/>' +
            '<line x1="' + x1.toFixed(1) + '" y1="' + padT + '" x2="' + x1.toFixed(1) + '" y2="' + (H - padB) + '" stroke="' + color + '" stroke-dasharray="3,3" opacity="0.35"/>' +
            '<text x="' + (x1 + 8).toFixed(1) + '" y="' + (y + 4) + '" font-size="10.5" fill="' + color + '">' + esc(t.title) + '</text>'
        }
        return '<rect x="' + x1.toFixed(1) + '" y="' + (y - 6) + '" width="' + Math.max(10, x2 - x1).toFixed(1) + '" height="12" rx="6" fill="' + color + '" opacity="0.20" stroke="' + color + '"/>' +
          '<text x="' + (x1 + 6).toFixed(1) + '" y="' + (y + 4) + '" font-size="10.5" fill="' + color + '">' + esc(t.title) + '</text>'
      }).join('') + '</g>'
    }

    var gridHtml = [0, 0.25, 0.5, 0.75, 1].map(function (frac) {
      var y = padT + (1 - frac) * plotH
      return '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + y.toFixed(1) + '" stroke="#d2e4de" stroke-dasharray="2,3"/>'
    }).join('')

    var endCandidates = []
    var curvesBody = series.map(function (s) {
      var def = s.def, rows = s.rows
      if (!rows.length) return ''
      var disc = isDiscrete(def)
      var vals = rows.map(function (r) { return Number(r.value) })
      var minV = disc ? 0 : Math.min.apply(null, vals)
      var maxV = disc ? 3 : Math.max.apply(null, vals)
      var span = (maxV - minV) || 1
      var pts = rows.map(function (r) {
        var norm = (Number(r.value) - minV) / span
        return { x: xOf(r.date), y: padT + (1 - norm) * plotH, row: r }
      })
      var pathEl = ''
      if (!disc && pts.length >= 2) {
        pathEl = '<path class="curve-path" data-metric="' + esc(def.key) + '" d="' + smoothPath(pts) + '" fill="none" stroke="' + esc(def.color) + '" stroke-width="2.5" pathLength="1"/>'
      }
      var dotsEl = pts.map(function (pt, idx) {
        var r = disc ? 6 : 4.5
        return '<circle class="chart-dot" cx="' + pt.x.toFixed(1) + '" cy="' + pt.y.toFixed(1) + '" r="' + r + '" fill="' + esc(def.color) + '" stroke="#fff" stroke-width="1.5" data-pin-metric="' + esc(def.key) + '" data-pin-idx="' + idx + '"><title>' + esc(shortTitleOf(def) + ' ' + pt.row.date + ': ' + fmtNum(pt.row.value, def.decimals) + ' ' + def.unit) + '</title></circle>'
      }).join('')
      var lastPt = pts[pts.length - 1]
      if (lastPt) {
        endCandidates.push({
          x: W - padR + 8,
          y: Math.max(padT + 10, Math.min(H - padB - 6, lastPt.y)),
          color: def.color,
          text: shortTitleOf(def) + ' ' + fmtNum(lastPt.row.value, def.decimals) + def.unit
        })
      }
      return '<g data-series="' + esc(def.key) + '">' + pathEl + dotsEl + '</g>'
    }).join('')

    /* 右侧末端标签防重叠算法（最小间距 16px，padR=168 完整不裁切） */
    endCandidates.sort(function (a, b) { return a.y - b.y })
    for (var ei = 1; ei < endCandidates.length; ei++) {
      if (endCandidates[ei].y - endCandidates[ei - 1].y < 16) endCandidates[ei].y = endCandidates[ei - 1].y + 16
    }
    var maxEndY = H - padB - 4
    if (endCandidates.length && endCandidates[endCandidates.length - 1].y > maxEndY) {
      endCandidates[endCandidates.length - 1].y = maxEndY
      for (var ej = endCandidates.length - 2; ej >= 0; ej--) {
        if (endCandidates[ej + 1].y - endCandidates[ej].y < 16) endCandidates[ej].y = endCandidates[ej + 1].y - 16
      }
    }
    var endLabelsHtml = endCandidates.map(function (c) {
      return '<text x="' + c.x.toFixed(1) + '" y="' + c.y.toFixed(1) + '" font-size="10.5" font-weight="600" fill="' + esc(c.color) + '">' + esc(c.text) + '</text>'
    }).join('')

    /* 5 刻度 X 轴 */
    var tickFracs = [0, 0.25, 0.5, 0.75, 1]
    var axisHtml = tickFracs.map(function (f, i) {
      var ts = new Date(tMin + f * tSpan)
      var lbl = ts.getFullYear() + '.' + String(ts.getMonth() + 1).padStart(2, '0')
      var x = padL + f * plotW
      var anchor = i === 0 ? 'start' : (i === tickFracs.length - 1 ? 'end' : 'middle')
      return '<text x="' + x.toFixed(1) + '" y="' + (H - 10) + '" font-size="10.5" fill="#56736c" text-anchor="' + anchor + '">' + esc(lbl) + '</text>'
    }).join('')

    var legendHtml = '<div class="chart-legend">' + series.map(function (s) {
      var d = s.def, rs = s.rows
      if (!rs.length) return '<span><i style="background:' + esc(d.color) + '"></i><b>' + esc(shortTitleOf(d)) + '</b><em>暂无记录</em></span>'
      var vs = rs.map(function (r) { return Number(r.value) })
      var last = rs[rs.length - 1]
      var lo = fmtNum(Math.min.apply(null, vs), d.decimals), hi = fmtNum(Math.max.apply(null, vs), d.decimals)
      return '<span><i style="background:' + esc(d.color) + '"></i><b>' + esc(shortTitleOf(d)) + ' ' + esc(fmtNum(last.value, d.decimals)) + ' ' + esc(d.unit) + '</b><em>全期 ' + esc(lo) + '–' + esc(hi) + '（' + rs.length + '点' + (isDiscrete(d) ? ' · 离散散点' : '') + '）</em></span>'
    }).join('') + '</div>'

    var swimLegendHtml = (state.showEpisodes && (prof.treatments || []).length)
      ? '<div class="swim-legend">' + (prof.treatments || []).map(function (t) {
          return '<span><i style="background:' + swimColor(t.courseKind) + '"></i>' + esc(t.title) + '（' + esc(t.startDate || '') + (t.endDate ? ' 至 ' + esc(t.endDate) : ' 至今') + '）</span>'
        }).join('') + '</div>' : ''

    var checks = defs.map(function (d) {
      var checked = state.sel.indexOf(d.key) >= 0
      return '<label class="chk-pill' + (checked ? ' on' : '') + '">' +
        '<input type="checkbox" data-pick-metric="' + esc(d.key) + '"' + (checked ? ' checked' : '') + '>' +
        '<span class="dot" style="background:' + esc(d.color) + '"></span>' +
        '<span>' + esc(shortTitleOf(d)) + (isDiscrete(d) ? '（离散）' : '') + '</span>' +
      '</label>'
    }).join('')

    var pinBox = state.pinnedPoint
      ? '<div class="pin-box"><strong>已固定点位：' + esc(state.pinnedPoint.title) + '</strong> · ' + esc(state.pinnedPoint.date) + ' · <b>' + esc(state.pinnedPoint.value) + ' ' + esc(state.pinnedPoint.unit) + '</b>（' + esc(state.pinnedPoint.org || '门诊/自录') + '）<button type="button" class="btn-mini" data-action="go-page" data-to="records">查看原件</button></div>'
      : ''

    return '<section class="card">' +
      '<div class="card-head"><div><h2>胆道减黄与引流多指标一图秀</h2><p>5 刻度时间轴 + 顶部 3 泳道引流/支架历程；陶土便尿色、瘙痒睡眠干扰与引流通畅分级严格以离散散点（dots）渲染不连折线</p></div>' +
      '<div class="toolbar">' +
        '<select id="chart-range" aria-label="时间窗">' +
          '<option value="all"' + (state.range === 'all' ? ' selected' : '') + '>全部时间</option>' +
          '<option value="1y"' + (state.range === '1y' ? ' selected' : '') + '>近 1 年</option>' +
          '<option value="6m"' + (state.range === '6m' ? ' selected' : '') + '>近 6 个月</option>' +
          '<option value="3m"' + (state.range === '3m' ? ' selected' : '') + '>近 3 个月</option>' +
        '</select>' +
        '<label class="chk-pill' + (state.showEpisodes ? ' on' : '') + '"><input type="checkbox" id="toggle-episodes"' + (state.showEpisodes ? ' checked' : '') + '><span>显示引流泳道</span></label>' +
      '</div></div>' +
      '<div class="metric-picker">' + checks + '</div>' +
      legendHtml +
      '<div class="chart-wrap"><svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="黄疸与胆道梗阻多指标一图秀">' +
        swimHtml + gridHtml + curvesBody + endLabelsHtml + axisHtml +
      '</svg></div>' +
      '<p class="chart-note">↑ 连续曲线按该指标全期范围独立归一化（0–100%），右侧末端标签已防重叠排布（padR=168）；离散分级仅绘制圆点</p>' +
      pinBox +
      swimLegendHtml +
    '</section>'
  }

  function renderModalityCardsSection(prof) {
    var mods = drainageModalities()
    var activeMod = mods[0]
    for (var i = 0; i < mods.length; i++) if (mods[i].key === state.selectedModality) activeMod = mods[i]
    var allHosps = getEmergencyHospitals(prof)
    var linkedHosps = activeMod ? allHosps.filter(function (h) { return h.modalityGroup === activeMod.resourceGroup }) : []

    var cardsHtml = '<div class="modality-grid">' + mods.map(function (m) {
      var isAct = activeMod && m.key === activeMod.key
      var cnt = allHosps.filter(function (h) { return h.modalityGroup === m.resourceGroup }).length
      return '<button type="button" class="modality-card' + (isAct ? ' active' : '') + '" data-action="select-modality" data-modality="' + esc(m.key) + '">' +
        '<div class="modality-head"><strong>' + esc(m.title) + '</strong><span class="modality-badge">' + esc(m.badge) + '</span></div>' +
        '<div class="modality-rows">' +
          '<div><b>路径：</b>' + esc(m.pathAndPrinciple) + '</div>' +
          '<div><b>带管/生活：</b>' + esc(m.tubeAndQol) + '</div>' +
          '<div><b>风险提醒：</b>' + esc(m.complications) + '</div>' +
          '<div><b>关联医疗资源：</b>已绑定 ' + cnt + ' 家对应医院/专家组（点击查看明细 →）</div>' +
        '</div>' +
      '</button>'
    }).join('') + '</div>'

    var detailHtml = activeMod ? (
      '<div class="modality-detail-box">' +
        '<div class="card-head">' +
          '<div><h3>' + esc(activeMod.title) + ' — 适应情景、风险提醒与关联医疗资源</h3><p>以下仅作客观信息整理与患者提醒；具体术式选择、评估与结论由主诊医生做出。</p></div>' +
          '<button type="button" class="btn-primary" data-action="jump-hosp-group" data-group="' + esc(activeMod.resourceGroup) + '">管理该术式关联医院和医生 →</button>' +
        '</div>' +
        '<div class="kv-grid">' +
          '<div class="kv-item"><span>常见讨论情景</span><strong>' + esc(activeMod.whenConsider) + '</strong></div>' +
          '<div class="kv-item"><span>胆汁去向与营养体重</span><strong>' + esc(activeMod.bileAndNutrition) + '</strong></div>' +
          '<div class="kv-item"><span>再次干预（换管/通管）与普及度</span><strong>' + esc(activeMod.reintervention + ' · ' + activeMod.thresholdAndAccess) + '</strong></div>' +
        '</div>' +
        '<h4 class="sub-h3">患者居家观察与防踩坑提醒</h4>' +
        '<ul class="list">' + activeMod.patientReminders.map(function (r) { return '<li><div>' + esc(r) + '</div></li>' }).join('') + '</ul>' +
        '<h4 class="sub-h3">复诊可带去问医生的问题</h4>' +
        '<ul class="list">' + activeMod.doctorQuestions.map(function (q) { return '<li><div>' + esc(q) + '</div></li>' }).join('') + '</ul>' +
        '<h4 class="sub-h3">该术式对应的医疗资源（' + esc(groupInfoOf(activeMod.resourceGroup).label) + '）</h4>' +
        (linkedHosps.length ? ('<ul class="list">' + linkedHosps.map(function (h, idx) {
          return '<li><div><strong>' + (idx === 0 ? '🏠❤️ ' : '') + esc(h.name) + ' · ' + esc(h.dept) + '</strong><small>专家/团队：' + esc(h.doctor || '值班团队') + ' · 电话：' + esc(h.phone || '—') + ' · 通道：' + esc(h.greenChannel || '—') + '</small></div></li>'
        }).join('') + '</ul>') : '<p class="muted">该术式暂未绑定医院，请点击右上角按钮添加。</p>') +
      '</div>'
    ) : ''

    var tableHtml = '<div class="table-wrap"><table class="compare-table">' +
      '<thead><tr><th>对比维度</th><th>ERCP（经内镜逆行胰胆管造影）</th><th>PTCD（经皮肝穿刺胆道外引流）</th><th>EUS-BD：EUS-CDS（经十二指肠胆总管）</th><th>EUS-BD：EUS-HGS（经胃左肝管）</th></tr></thead>' +
      '<tbody>' +
        '<tr><td><b>操作路径与原理</b></td>' + mods.map(function (m) { return '<td>' + esc(m.pathAndPrinciple) + '</td>' }).join('') + '</tr>' +
        '<tr><td><b>体表带管与生活质量</b></td>' + mods.map(function (m) { return '<td>' + esc(m.tubeAndQol) + '</td>' }).join('') + '</tr>' +
        '<tr><td><b>胆汁去向与营养体重</b></td>' + mods.map(function (m) { return '<td>' + esc(m.bileAndNutrition) + '</td>' }).join('') + '</tr>' +
        '<tr><td><b>感染与典型并发症</b></td>' + mods.map(function (m) { return '<td>' + esc(m.complications) + '</td>' }).join('') + '</tr>' +
        '<tr><td><b>再次干预（换管/通管）率</b></td>' + mods.map(function (m) { return '<td>' + esc(m.reintervention) + '</td>' }).join('') + '</tr>' +
        '<tr><td><b>技术门槛与普及度</b></td>' + mods.map(function (m) { return '<td>' + esc(m.thresholdAndAccess) + '</td>' }).join('') + '</tr>' +
      '</tbody></table></div>'

    return '<section class="card">' +
      '<div class="card-head"><div><h2>减黄引流术式管理卡与 6 维对比（ERCP vs PTCD vs EUS-CDS vs EUS-HGS）</h2><p>点击任意卡片了解适应情景、并发症预警与对应医疗资源；不同术式对应的医院与专家团队不同，评估与决策严格由医生做出。</p></div></div>' +
      cardsHtml + detailHtml +
      '<h3 class="sub-h3">四术式六维度横向对比一览表</h3>' + tableHtml +
    '</section>'
  }

  function renderTreatment(prof, sub) {
    if (sub === 'modality_cards') return renderModalityCardsSection(prof)
    var dg = prof.biliaryRecord || {}
    if (sub === 'diagnosis') {
      return '<section class="card">' +
        '<div class="card-head"><div><h2>胆道梗阻定位、病因与减黄方案病历原话照录</h2><p>系统绝不自动推算梗阻性质或分期，所有结论严格来自医院 MRCP/ERCP/PTCD 报告与病历原话</p></div></div>' +
        '<div class="kv-grid">' +
          '<div class="kv-item"><span>梗阻病因与性质原话</span><strong>' + esc(dg.etiologyVerbatimText || '未登记') + '</strong></div>' +
          '<div class="kv-item"><span>当前减黄与支架方案</span><strong>' + esc(dg.drainageModeText || '未登记') + '</strong></div>' +
          '<div class="kv-item"><span>支架台账与计划窗口</span><strong>' + esc(dg.stentPlanText || '未登记') + '</strong></div>' +
          '<div class="kv-item"><span>MRCP / CT 影像原话</span><strong>' + esc(dg.imagingMrcpText || '未登记') + '</strong></div>' +
          '<div class="kv-item"><span>胆管炎或胆汁培养原话</span><strong>' + esc(dg.cholangitisHistText || '未登记') + '</strong></div>' +
          '<div class="kv-item"><span>报告机构与日期</span><strong>' + esc((dg.diagnosisOrg || '—') + ' · ' + (dg.specimenDate || '—')) + '</strong></div>' +
        '</div>' +
        '<h3 class="sub-h3">受累胆道解剖定位原话（肝门部 / 胆总管远端）</h3><p class="para">' + esc(dg.obstructionSiteText || '暂无记录') + '</p>' +
        '<h3 class="sub-h3">减黄后衔接外科或全身方案原话</h3><p class="para">' + esc(dg.oncologyPlanText || '暂无记录') + '</p>' +
      '</section>'
    }

    if (sub === 'imaging_milestones') {
      var list = prof.imagingDrainAssessments || []
      return '<section class="card">' +
        '<div class="card-head"><div><h2>影像复查与减黄节点里程碑</h2><p>纵向核对 TBIL/DBIL 减黄曲线、引流胆汁量、陶土便尿色分级与内镜/介入影像原话</p></div></div>' +
        '<ul class="list">' + (list.map(function (m) {
          return '<li><div><strong>' + esc(m.assessedOn) + ' · ' + esc(m.timepointLabel) + ' · TBIL ' + fmtNum(m.tbilUmol, 1) + ' μmol/L · DBIL ' + fmtNum(m.dbilUmol, 1) + ' · 通畅 ' + esc(m.drainPatencyGrade != null ? m.drainPatencyGrade + ' 级' : '—') + (m.bileDailyMl != null ? ' · 引流 ' + fmtNum(m.bileDailyMl, 0) + ' mL/d' : '') + '</strong>' +
            '<p class="item-body">' + esc(m.reportNoteVerbatim || '') + '</p>' +
            '<small>影像征象：' + esc(m.imagingNoteVerbatim || '—') + (m.labOrg ? ' · ' + esc(m.labOrg) : '') + '</small></div></li>'
        }).join('') || '<li class="muted">暂无减黄里程碑记录</li>') + '</ul>' +
      '</section>'
    }

    var trs = prof.treatments || []
    return '<section class="card">' +
      '<div class="card-head"><div><h2>PTCD / ENBD 引流、胆道支架与抗感染历程（同步展示于一图秀泳道）</h2><p>覆盖经皮肝穿刺外引流（PTCD）、鼻胆管（ENBD）、塑料支架（PS）、全覆膜/未覆膜金属支架（SEMS）及胆管炎处理</p></div>' +
      '<button type="button" class="btn-primary" data-action="add-treatment">＋ 记录新引流/支架事件</button></div>' +
      '<ul class="list">' + (trs.map(function (t) {
        return '<li><div><strong><span class="dot" style="background:' + swimColor(t.courseKind) + ';margin-right:6px;"></span>' + esc(t.title) + '</strong> <span class="tag">' + esc(t.statusText || '记录中') + '</span>' +
          '<p class="item-body">' + esc(t.regimenText || '') + '</p>' +
          '<small>' + esc(t.startDate || '') + (t.endDate ? ' 至 ' + esc(t.endDate) : ' 至今') + ' · ' + esc(courseKindLabel(t.courseKind)) + (t.cumulativeNote ? ' · ' + esc(t.cumulativeNote) : '') + (t.org ? ' · ' + esc(t.org) : '') + '</small></div></li>'
      }).join('') || '<li class="muted">暂无引流/支架事件记录</li>') + '</ul>' +
      '<div class="card-foot-actions"><button type="button" class="btn-primary" data-action="add-treatment">＋ 记录新引流/支架事件</button></div>' +
    '</section>'
  }

  function scoreNumPresent(v) {
    return v != null && v !== '' && isFinite(Number(v))
  }

  function renderScoreVarRows(vars) {
    return '<div class="score-vars">' + vars.map(function (v) {
      var isMissing = v[1] == null
      return '<div class="score-var' + (isMissing ? ' missing' : '') + '"><span>' + esc(v[0]) + '</span><b>' + (isMissing ? '待补' : esc(v[1])) + '</b></div>'
    }).join('') + '</div>'
  }

  function renderScoreLiveArea(draft) {
    var sc = computeBiliaryScores(draft)
    var hasTemp = scoreNumPresent(draft.bodyTempC)
    var hasSbp = scoreNumPresent(draft.sbpMmhg)
    var hasTbil = scoreNumPresent(draft.tbilUmol)
    var hasInr = scoreNumPresent(draft.inr)
    var hasAlb = scoreNumPresent(draft.albuminGl)
    var hasCr = scoreNumPresent(draft.creatinineUmol)
    var hasWbc = scoreNumPresent(draft.wbc)
    var hasCrp = scoreNumPresent(draft.crp)

    var tempVal = hasTemp ? Number(draft.bodyTempC) : null
    var sbpVal = hasSbp ? Number(draft.sbpMmhg) : null
    var tbilVal = hasTbil ? Number(draft.tbilUmol) : null
    var inrVal = hasInr ? Number(draft.inr) : null
    var albVal = hasAlb ? Number(draft.albuminGl) : null
    var crVal = hasCr ? Number(draft.creatinineUmol) : null
    var wbcVal = hasWbc ? Number(draft.wbc) : null
    var crpVal = hasCrp ? Number(draft.crp) : null

    var tgVars = [
      ['体温 / 寒战', !hasTemp && !draft.chills ? null : ((hasTemp ? fmtNum(tempVal, 1) + '℃' : '未填体温') + ' · ' + (draft.chills ? '有寒战' : '无寒战') + ((tempVal >= 38.0 || draft.chills) ? ' (炎症+)' : ' (平稳)'))],
      ['WBC / CRP 炎症', !hasWbc && !hasCrp ? null : ('WBC ' + (hasWbc ? fmtNum(wbcVal, 2) : '—') + ' · CRP ' + (hasCrp ? fmtNum(crpVal, 1) : '—') + ((wbcVal != null && (wbcVal < 4.0 || wbcVal > 10.0) || crpVal != null && crpVal >= 10.0) ? ' (异常)' : ' (正常)'))],
      ['总胆红素 TBIL (≥34.2)', !hasTbil ? null : (fmtNum(tbilVal, 1) + ' μmol/L' + (tbilVal >= 34.2 ? ' (淤积+)' : ' (<34.2)'))],
      ['右上腹痛', draft.ruqPain ? '有右上腹痛 (淤积+)' : '无'],
      ['器官警示要素', (!hasSbp && !hasCr && !hasInr && !hasTemp && !hasWbc && !draft.mentalChanged) ? null : (sc.tgOrgan.length ? ('命中 ' + sc.tgOrgan.length + ' 项: ' + sc.tgOrgan.join('、')) : '无器官警示 (平稳)')]
    ]

    var cpVars = [
      ['总胆红素 TBIL', !hasTbil ? null : (fmtNum(tbilVal, 1) + ' μmol/L (+' + sc.cpParts.bil + ' 分)')],
      ['白蛋白 ALB', !hasAlb ? null : (fmtNum(albVal, 1) + ' g/L (+' + sc.cpParts.alb + ' 分)')],
      ['凝血 INR', !hasInr ? null : (fmtNum(inrVal, 2) + ' (+' + sc.cpParts.inr + ' 分)')],
      ['腹水（默认轻/无）', '无/控制 (+' + sc.cpParts.asc + ' 分)'],
      ['肝性脑病 / 意识', (draft.mentalChanged ? '意识改变' : '清醒') + ' (+' + sc.cpParts.enc + ' 分)']
    ]

    var meldVars = [
      ['总胆红素 TBIL', !hasTbil ? null : (fmtNum(tbilVal, 1) + ' μmol/L (' + sc.meldParts.tbilMg.toFixed(1) + ' mg/dL)')],
      ['凝血 INR', !hasInr ? null : (fmtNum(inrVal, 2) + ' (折算 ' + sc.meldParts.inrClamped.toFixed(2) + ')')],
      ['肌酐 Cr', !hasCr ? null : (fmtNum(crVal, 1) + ' μmol/L (' + sc.meldParts.crMg.toFixed(2) + ' mg/dL)')],
      ['UNOS 对数基线', '3.78·ln(TBIL)+11.2·ln(INR)+9.57·ln(Cr)+6.43']
    ]

    var cardsHtml = '<div class="score-cards-grid">' +
      '<div class="score-result-card">' +
        '<div class="fc-head"><strong>TG18 急性胆管炎要素对照</strong><span class="tag ' + (sc.tgOrgan.length ? 'danger' : (sc.tgInflam.length ? 'warn' : 'ok')) + '">' + (sc.tgOrgan.length ? '含器官警示要素 ' + sc.tgOrgan.length + ' 项' : (sc.tgInflam.length ? '炎症要素 ' + sc.tgInflam.length + ' 项' : '当前平稳')) + '</span></div>' +
        '<div class="score-big-num">' + (sc.tgInflam.length + sc.tgChol.length + sc.tgOrgan.length) + ' <small>项命中</small></div>' +
        renderScoreVarRows(tgVars) +
        '<small>仅作客观要素算术对照，不作临床诊断结论</small>' +
      '</div>' +
      '<div class="score-result-card">' +
        '<div class="fc-head"><strong>Child-Pugh 肝功能积分对照</strong><span class="tag ' + (sc.cpTotal >= 10 ? 'danger' : (sc.cpTotal >= 7 ? 'warn' : 'ok')) + '">' + sc.cpTotal + ' 分</span></div>' +
        '<div class="score-big-num">' + sc.cpTotal + ' <small>/ 15 分</small></div>' +
        renderScoreVarRows(cpVars) +
        '<small>仅作已录客观数值算术对照，供肝胆外科/介入医生参考</small>' +
      '</div>' +
      '<div class="score-result-card">' +
        '<div class="fc-head"><strong>MELD 终末期肝病积分对照</strong><span class="tag ' + (sc.meld >= 20 ? 'danger' : (sc.meld >= 15 ? 'warn' : 'ok')) + '">' + sc.meld + ' 分</span></div>' +
        '<div class="score-big-num">' + sc.meld + ' <small>分</small></div>' +
        renderScoreVarRows(meldVars) +
        '<small>按 UNOS 标准对数公式实时计算，与上表同源同步</small>' +
      '</div>' +
    '</div>'

    var sharedRows = [
      ['总胆红素 TBIL', '≥34.2 μmol/L (胆汁淤积)', '<34 (+1) / 34-51 (+2) / >51 (+3)', '3.78 × ln(TBIL mg/dL)', hasTbil ? fmtNum(tbilVal, 1) + ' μmol/L' : '待补'],
      ['凝血 INR', '>1.5 (凝血警示)', '<1.7 (+1) / 1.7-2.3 (+2) / >2.3 (+3)', '11.2 × ln(INR)', hasInr ? fmtNum(inrVal, 2) : '待补'],
      ['白蛋白 ALB', '—', '>35 (+1) / 28-35 (+2) / <28 (+3)', '—', hasAlb ? fmtNum(albVal, 1) + ' g/L' : '待补'],
      ['肌酐 Cr', '>176.8 μmol/L (肾脏警示)', '—', '9.57 × ln(Cr mg/dL)', hasCr ? fmtNum(crVal, 1) + ' μmol/L' : '待补'],
      ['体温 / 寒战', '≥38.0℃ 或寒战 (炎症)', '—', '—', (hasTemp ? fmtNum(tempVal, 1) + '℃' : '待补') + ' · ' + (draft.chills ? '有寒战' : '无寒战')],
      ['WBC / CRP', 'WBC<4或>10 / CRP≥10', '—', '—', 'WBC ' + (hasWbc ? fmtNum(wbcVal, 2) : '待补') + ' / CRP ' + (hasCrp ? fmtNum(crpVal, 1) : '待补')],
      ['收缩压 SBP / 腹痛', 'SBP<90 (警示) / 腹痛 (淤积)', '—', '—', (hasSbp ? fmtNum(sbpVal, 0) + ' mmHg' : '待补') + ' · ' + (draft.ruqPain ? '右上腹痛' : '无腹痛')],
      ['意识状态', '意识改变 (神经警示)', '清醒 (+1) / 改变 (+3)', '—', draft.mentalChanged ? '嗜睡/模糊/淡漠' : '清醒']
    ]

    var tableHtml = '<section class="card" style="margin-top:14px">' +
      '<div class="card-head"><div><h3>三套评分共享变量实时对照表</h3><p>同一份记录同步驱动 TG18 要素 · Child-Pugh · MELD。</p></div></div>' +
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>变量</th><th>TG18 要素</th><th>Child-Pugh</th><th>MELD</th><th>当前输入值</th></tr></thead><tbody>' +
      sharedRows.map(function (r) {
        return '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td><td>' + esc(r[2]) + '</td><td>' + esc(r[3]) + '</td><td>' + esc(r[4]) + '</td></tr>'
      }).join('') +
      '</tbody></table></div></section>'

    return cardsHtml + tableHtml
  }

  function renderScoresUnified(prof) {
    var dirty = Boolean(state.scoreDraft)
    var draft = state.scoreDraft || defaultScoreInputs(prof)
    var modeTabs = '<div class="score-mode-tabs">' +
      '<button type="button" class="score-mode-btn' + (state.scoreMode === 'manual' ? ' active' : '') + '" data-action="set-score-mode" data-mode="manual">⌨️ 手工快速输入（实时算分）</button>' +
      '<button type="button" class="score-mode-btn' + (state.scoreMode === 'voice' ? ' active' : '') + '" data-action="set-score-mode" data-mode="voice">🎙️ 语音/一句话急诊后录入（写库）</button>' +
      '<span id="score-live-badge" class="score-live-badge' + (dirty ? ' dirty' : '') + '">' + (dirty ? '⚡ 实时试算中（未保存）' : '✓ 已同步本机档案/SQLite') + '</span>' +
    '</div>'

    var voiceHtml = state.scoreMode === 'voice' ? (
      '<div class="score-voice-box">' +
        '<textarea id="unified-voice-input" rows="3" placeholder="直接说或粘贴急诊化验/体征，例如：今天体温 38.6 度伴寒战、右上腹痛，收缩压 102，总胆红素 195，INR 1.35，白蛋白 32，肌酐 118，白细胞 13.4，CRP 56">' + esc(state.voiceText || '') + '</textarea>' +
        '<div class="toolbar">' +
          '<button type="button" class="btn-primary" data-action="save-voice-score">保存并评分</button>' +
          '<button type="button" class="btn-ghost" data-action="fill-voice-sample">填入急诊口述示例</button>' +
          '<button type="button" class="btn-ghost" data-action="parse-voice-score">🎙️ 仅解析填入下方表单</button>' +
          '<small>解析后直接写入 SQLite，并同步更新三套评分与 3D 指标卡</small>' +
        '</div>' +
      '</div>'
    ) : ''

    var formHtml = '<form id="unified-score-form">' +
      '<div class="score-form-grid">' +
        '<label class="fld"><span>日期</span><input name="date" type="date" value="' + esc(draft.date || '') + '"></label>' +
        '<label class="fld"><span>体温 (℃)</span><input name="bodyTempC" type="number" step="0.1" value="' + (draft.bodyTempC == null ? '' : esc(draft.bodyTempC)) + '"></label>' +
        '<label class="fld"><span>收缩压 SBP (mmHg)</span><input name="sbpMmhg" type="number" step="1" value="' + (draft.sbpMmhg == null ? '' : esc(draft.sbpMmhg)) + '"></label>' +
        '<label class="fld"><span>总胆红素 TBIL (μmol/L)</span><input name="tbilUmol" type="number" step="0.1" value="' + (draft.tbilUmol == null ? '' : esc(draft.tbilUmol)) + '"></label>' +
        '<label class="fld"><span>INR 凝血比值</span><input name="inr" type="number" step="0.01" value="' + (draft.inr == null ? '' : esc(draft.inr)) + '"></label>' +
        '<label class="fld"><span>白蛋白 ALB (g/L)</span><input name="albuminGl" type="number" step="0.1" value="' + (draft.albuminGl == null ? '' : esc(draft.albuminGl)) + '"></label>' +
        '<label class="fld"><span>肌酐 Cr (μmol/L)</span><input name="creatinineUmol" type="number" step="0.1" value="' + (draft.creatinineUmol == null ? '' : esc(draft.creatinineUmol)) + '"></label>' +
        '<label class="fld"><span>白细胞 WBC (×10⁹/L)</span><input name="wbc" type="number" step="0.01" value="' + (draft.wbc == null ? '' : esc(draft.wbc)) + '"></label>' +
        '<label class="fld"><span>CRP (mg/L)</span><input name="crp" type="number" step="0.1" value="' + (draft.crp == null ? '' : esc(draft.crp)) + '"></label>' +
        '<label class="fld"><span>寒战</span><select name="chills"><option value="0"' + (!draft.chills ? ' selected' : '') + '>无</option><option value="1"' + (draft.chills ? ' selected' : '') + '>有寒战</option></select></label>' +
        '<label class="fld"><span>右上腹痛</span><select name="ruqPain"><option value="0"' + (!draft.ruqPain ? ' selected' : '') + '>无</option><option value="1"' + (draft.ruqPain ? ' selected' : '') + '>右上腹痛</option></select></label>' +
        '<label class="fld"><span>意识改变</span><select name="mentalChanged"><option value="0"' + (!draft.mentalChanged ? ' selected' : '') + '>清醒</option><option value="1"' + (draft.mentalChanged ? ' selected' : '') + '>嗜睡/模糊/淡漠</option></select></label>' +
      '</div>' +
      '<div class="toolbar">' +
        '<button type="button" class="btn-primary" data-action="save-unified-score">保存并评分</button>' +
        '<button type="button" class="btn-ghost" data-action="reset-unified-score">恢复档案已存值</button>' +
        '<small>修改上方任意字段，下方三套评分即时重算；点击保存写入 SQLite 并刷新看板 3D 指标卡</small>' +
      '</div>' +
    '</form>'

    return '<section class="card">' +
      '<div class="card-head"><div><h2>同源多评分统一工作台（TG18 要素 + Child-Pugh + MELD）</h2><p>急诊后通过语音或手工快速录入同一组化验与体征，实时试算并点击「保存并评分」写入本机 SQLite</p></div></div>' +
      '<div class="score-unified-box">' + modeTabs + voiceHtml + formHtml + '</div>' +
      '<div id="score-live-area">' + renderScoreLiveArea(draft) + '</div>' +
    '</section>'
  }

  function renderCare(prof, sub) {
    var today = data().TODAY || '2026-11-30'
    if (sub === 'scores_unified') return renderScoresUnified(prof)
    if (sub === 'cholangitis_redflag') {
      var list = filterPublicRecords(prof.cholangitisRedflagLogs)
      return '<section class="card">' +
        '<div class="card-head"><div><h2>Charcot 三联征 / Reynolds 五联征急诊红旗与胆管炎体征日志</h2><p>高热 ≥38.0℃ 伴寒战、右上腹痛及黄疸加深（或合并低血压/意识改变）请立即拨打 120 急诊</p></div>' +
        '<button type="button" class="btn-primary" data-action="add-redflag">＋ 登记红旗体征</button></div>' +
        '<ul class="list">' + (list.map(function (o) {
          var v = classifyCholangitisRedFlag(o)
          var tagCls = v.level === 'urgent' ? 'danger' : (v.level === 'watch' ? 'warn' : 'ok')
          return '<li><div><strong>' + esc(o.loggedOn) + ' · 体温 ' + fmtNum(o.bodyTempC, 1) + '℃ · ' + (o.chillsRigorFlag ? '有寒战' : '无寒战') + ' · ' + (o.ruqPainFlag ? '右上腹痛' : '无腹痛') + ' · WBC ' + fmtNum(o.wbcVal, 2) + ' · PCT ' + fmtNum(o.pctVal, 2) + '</strong> <span class="tag ' + tagCls + '">' + esc(v.level === 'urgent' ? '急诊红旗' : (v.level === 'watch' ? '重点观察' : '平稳')) + '</span>' +
            '<p class="item-body">神志与体征：' + esc(o.mentalStatusNote || '—') + '（' + esc(v.why) + '）</p>' +
            '<small>处置原话：' + esc(o.redflagActionNote || '—') + (o.org ? ' · ' + esc(o.org) : '') + '</small></div></li>'
        }).join('') || '<li class="muted">暂无胆管炎红旗监测日志</li>') + '</ul>' +
      '</section>'
    }

    if (sub === 'stent_registry') {
      var sts = filterPublicRecords(prof.stentRegistryLogs)
      return '<section class="card">' +
        '<div class="card-head"><div><h2>胆道支架台账（塑料 PS / 金属 SEMS）与通畅期提醒</h2><p>塑料支架（PS）通常约 90 天复评更换；全覆膜/未覆膜金属支架（SEMS）通畅期较长但仍需追踪 TBIL 反弹与胆泥堵塞信号</p></div>' +
        '<button type="button" class="btn-primary" data-action="add-stent">＋ 登记胆道支架</button></div>' +
        '<ul class="list">' + (sts.map(function (c) {
          var info = computeStentPatency(c, today)
          return '<li><div><strong>' + esc(c.placedOn) + ' · ' + esc(c.stentType) + ' · ' + esc(c.stentSpecText || '—') + ' · 通畅 ' + esc(c.drainPatencyGrade != null ? c.drainPatencyGrade + ' 级' : '—') + '</strong>' +
            '<p class="item-body">通畅期台账：已置入 ' + esc(info && info.elapsedDays != null ? info.elapsedDays + ' 天' : '—') + ' / 预期 ' + esc(c.expectedPatencyDays || '—') + ' 天 · 计划复查日 ' + esc(c.plannedReviewOn || '待定') + (info && info.remainDays != null ? '（剩余 ' + info.remainDays + ' 天）' : '') + '</p>' +
            '<small>拔除/更换医嘱原话：' + esc(c.removalExchangeNote || '—') + (c.org ? ' · ' + esc(c.org) : '') + '</small></div></li>'
        }).join('') || '<li class="muted">暂无胆道支架台账记录</li>') + '</ul>' +
      '</section>'
    }

    if (sub === 'symptom_nutrition') {
      var sns = filterPublicRecords(prof.symptomNutritionLogs)
      return '<section class="card">' +
        '<div class="card-head"><div><h2>陶土样便/尿色、皮肤瘙痒睡眠干扰、维生素 K 与营养吸收</h2><p>记录灰白陶土便与浓茶尿变化、瘙痒 VAS 与睡眠干扰分级、VitK/INR 凝血及低脂高蛋白营养情况</p></div>' +
        '<button type="button" class="btn-primary" data-action="add-symptom-nutrition">＋ 登记症状/营养</button></div>' +
        '<ul class="list">' + (sns.map(function (n) {
          return '<li><div><strong>' + esc(n.loggedOn) + ' · 便尿分级 ' + esc(n.stoolUrineColorGrade != null ? n.stoolUrineColorGrade + ' 级' : '—') + ' · 瘙痒睡眠 ' + esc(n.pruritusSleepGrade != null ? n.pruritusSleepGrade + ' 级' : '—') + '（VAS ' + fmtNum(n.pruritusVas, 1) + '）· 体重 ' + fmtNum(n.bodyWeightKg, 1) + ' kg</strong>' +
            '<p class="item-body">VitK 与 INR 核对：' + esc(n.vitkInrNote || '—') + '</p>' +
            '<small>饮食与皮肤护理：' + esc(n.nutritionCareNote || '—') + '</small></div></li>'
        }).join('') || '<li class="muted">暂无陶土便/瘙痒与营养记录</li>') + '</ul>' +
      '</section>'
    }

    var drs = filterPublicRecords(prof.drainOutputLogs)
    return '<section class="card">' +
      '<div class="card-head"><div><h2>PTCD / ENBD 外引流每日胆汁量、比色与导管固定护理</h2><p>记录每日 mL 量、颜色（金黄清亮/深绿/浑浊絮状/血性）与体外外露长度（cm）；严禁居家自行高压冲管或擅自夹管</p></div>' +
      '<button type="button" class="btn-primary" data-action="add-drain-output">＋ 登记引流胆汁</button></div>' +
      '<ul class="list">' + (drs.map(function (e) {
        return '<li><div><strong>' + esc(e.loggedOn) + ' · ' + esc(e.drainRoute || '外引流') + ' · 胆汁 ' + fmtNum(e.bileDailyMl, 0) + ' mL/d · 色泽「' + esc(e.bileColorText || '—') + '」· 通畅 ' + esc(e.drainPatencyGrade != null ? e.drainPatencyGrade + ' 级' : '—') + (e.tubeExternalLenCm != null ? ' · 外露 ' + fmtNum(e.tubeExternalLenCm, 1) + ' cm' : '') + '</strong>' +
          '<p class="item-body">冲洗与通畅核对：' + esc(e.flushActionNote || '—') + '</p>' +
          '<small>穿刺口与敷料：' + esc(e.dressingSkinNote || '—') + (e.org ? ' · ' + esc(e.org) : '') + '</small></div></li>'
      }).join('') || '<li class="muted">暂无 PTCD/ENBD 引流记录</li>') + '</ul>' +
    '</section>'
  }

  function renderTrials(prof, sub) {
    if (sub === 'saved') {
      var saved = prof.savedTrials || []
      return '<section class="card">' +
        '<div class="card-head"><div><h2>已收藏待问临床研究（' + saved.length + ' 项）</h2><p>登记状态一律未核实，仅供复诊与主诊医生讨论</p></div></div>' +
        '<ul class="list">' + (saved.map(function (s) {
          return '<li><div><strong>' + esc(s.nctId) + '</strong> <span class="tag ok">' + esc(s.tierLabel) + '</span><small>' + esc(s.statusNote || '登记状态，未核实') + ' · 命中 ' + esc(s.matchedCount) + '/' + esc(s.checkedCount) + '（待确认 ' + esc(s.unknownCount) + '）</small></div></li>'
        }).join('') || '<li class="muted">暂无已收藏研究</li>') + '</ul>' +
      '</section>'
    }

    var TM = window.TRIAL_MATCH || window.BiliObsTrialMatch
    var records = state.trialRecords || data().TRIAL_SAMPLES || []
    var kw = (state.trialPrefs.keyword || '').trim().toLowerCase()
    var filtered = records.filter(function (r) {
      if (!kw) return true
      return JSON.stringify(r).toLowerCase().includes(kw)
    })

    var cardsHtml = filtered.map(function (r) {
      var sc = TM ? TM.score(r, state.trialPrefs) : { pct: null, tier: '需补充信息', items: [], reason: '' }
      var scoreText = sc.pct == null ? '待补' : (sc.pct + '%')
      var tierCls = sc.pct >= 75 ? 'ok' : (sc.pct === 0 ? 'warn' : '')
      var evHtml = (sc.items || []).map(function (it) {
        return '<li><b>' + esc(it.state) + '</b> <span>' + esc(it.label) + '</span><small>' + esc(it.got) + '</small></li>'
      }).join('')
      return '<div class="trial-card">' +
        '<div class="tc-main">' +
          '<div class="tc-head"><h3>' + esc(r.title || r.fullTitle) + '</h3><span class="tag">' + esc(r.nctId) + '</span>' + (r.hasChinaSite ? '<span class="tag ok">含中国/港澳台中心</span>' : '') + '</div>' +
          '<p class="tc-meta">' + esc((r.phases || (r.phase ? [r.phase] : [])).join('/') || '未注明分期') + ' · ' + esc(r.studyType || r.rawStudyType || '') + ' · ' + esc(r.overallStatus || r.statusNote || '登记状态，未核实') + '</p>' +
          '<p class="tc-sub">干预方案：' + esc((r.interventions || []).join(' / ') || '—') + '</p>' +
          '<ul class="tc-ev">' + evHtml + '</ul>' +
          '<div class="tc-foot"><span>' + esc(sc.reason) + '</span><a class="btn-mini" href="' + esc(r.sourceUrl || r.url || '#') + '" target="_blank" rel="noopener noreferrer">官方登记页 ↗</a></div>' +
        '</div>' +
        '<div class="tc-score ' + tierCls + '"><small>登记字段符合度</small><strong>' + esc(scoreText) + '</strong><span>' + esc(sc.tier) + '</span><em>' + esc(sc.ok) + ' / ' + esc(sc.m) + ' 项对得上</em></div>' +
      '</div>'
    }).join('')

    return '<section class="card">' +
      '<div class="card-head"><div><h2>黄疸/胆道梗阻临床研究粗筛对照（快照共 ' + (state.trialSnapshotTotal || records.length) + ' 项）</h2><p>仅对照客观快照字段；健康志愿者/预防性疫苗试验一律硬排除（0%）；所有登记状态标注「未核实」</p></div></div>' +
      '<div class="toolbar wrap">' +
        '<select id="trial-type" aria-label="研究类型">' +
          '<option value="all"' + (state.trialPrefs.type === 'all' ? ' selected' : '') + '>全部类型</option>' +
          '<option value="interventional"' + (state.trialPrefs.type === 'interventional' ? ' selected' : '') + '>干预性研究</option>' +
          '<option value="observational"' + (state.trialPrefs.type === 'observational' ? ' selected' : '') + '>观察性研究</option>' +
        '</select>' +
        '<select id="trial-region" aria-label="地区偏好">' +
          '<option value="all"' + (state.trialPrefs.region === 'all' ? ' selected' : '') + '>全球多中心</option>' +
          '<option value="china"' + (state.trialPrefs.region === 'china' ? ' selected' : '') + '>优先含中国/港澳台中心</option>' +
        '</select>' +
        '<select id="trial-subtype" aria-label="场景偏好">' +
          '<option value="all"' + (state.trialPrefs.subtype === 'all' ? ' selected' : '') + '>全部胆道梗阻场景</option>' +
          '<option value="bili_drain_eus_ptcd"' + (state.trialPrefs.subtype === 'bili_drain_eus_ptcd' ? ' selected' : '') + '>PTCD / ERCP / EUS-BD 引流路径</option>' +
          '<option value="bili_stent_patency_rfa"' + (state.trialPrefs.subtype === 'bili_stent_patency_rfa' ? ' selected' : '') + '>胆道支架（SEMS/PS）与腔内 RFA/粒子</option>' +
          '<option value="bili_pruritus_cholestasis"' + (state.trialPrefs.subtype === 'bili_pruritus_cholestasis' ? ' selected' : '') + '>胆汁淤积皮肤瘙痒与睡眠干预</option>' +
          '<option value="bili_cholangitis_decompression"' + (state.trialPrefs.subtype === 'bili_cholangitis_decompression' ? ' selected' : '') + '>急性胆管炎早期减压与抗感染</option>' +
        '</select>' +
        '<input type="search" id="trial-kw" value="' + esc(state.trialPrefs.keyword) + '" placeholder="筛选 NCT / PTCD / EUS-BD / SEMS / RFA / 瘙痒…">' +
      '</div>' +
      '<div class="trial-list">' + (cardsHtml || '<p class="muted">没有匹配的研究快照</p>') + '</div>' +
    '</section>'
  }

  function renderRecords(prof, sub) {
    if (sub === 'meds') {
      var meds = filterPublicRecords(prof.meds)
      return '<section class="card">' +
        '<div class="card-head"><div><h2>当前在用药物与利胆/止痒医嘱原话</h2><p>原话照录，工作台不改剂量、不做医疗处方指令</p></div>' +
        '<button type="button" class="btn-primary" data-action="add-med">＋ 登记在用药物</button></div>' +
        '<ul class="list">' + (meds.map(function (m) {
          return '<li><div><strong>' + esc(m.name) + '</strong><p class="item-body">' + esc(m.schedule || '') + '</p><small>启用于 ' + esc(m.since || '—') + (m.note ? ' · ' + esc(m.note) : '') + '</small></div></li>'
        }).join('') || '<li class="muted">暂无在用药物记录</li>') + '</ul>' +
      '</section>'
    }

    if (sub === 'hospitals') {
      var allHosps = getEmergencyHospitals(prof)
      var groups = modalityGroups()
      var filteredHosps = state.hospGroupFilter === 'all'
        ? allHosps
        : allHosps.filter(function (h) { return h.modalityGroup === state.hospGroupFilter })

      var filterPills = '<div class="toolbar wrap">' +
        '<button type="button" class="loop-step-pill' + (state.hospGroupFilter === 'all' ? ' active' : '') + '" data-action="filter-hosp-group" data-group="all">全部术式资源（' + allHosps.length + '）</button>' +
        groups.map(function (g) {
          var c = allHosps.filter(function (h) { return h.modalityGroup === g.key }).length
          return '<button type="button" class="loop-step-pill' + (state.hospGroupFilter === g.key ? ' active' : '') + '" data-action="filter-hosp-group" data-group="' + esc(g.key) + '">' + esc(g.shortLabel) + '（' + c + '）</button>'
        }).join('') +
      '</div>'

      var hospCards = filteredHosps.map(function (h, idx) {
        var isTop = idx === 0
        var gInfo = groupInfoOf(h.modalityGroup)
        return '<div class="er-hosp-card' + (isTop ? ' top-choice' : '') + '" draggable="true" data-er-hosp-id="' + esc(h.id) + '">' +
          (isTop ? '<span class="er-heart-badge">🏠❤️ 首选送医</span>' : '<span class="er-heart-badge" style="background:var(--accent-soft);border-color:var(--line-strong);color:var(--accent-deep);">顺位 #' + (idx + 1) + '</span>') +
          '<div><span class="tag">' + esc(gInfo.shortLabel) + '</span></div>' +
          '<strong>' + esc(h.name) + '</strong>' +
          '<div class="er-hosp-meta">' +
            '<div>科室：' + esc(h.dept || '—') + '</div>' +
            '<div>医生/团队：' + esc(h.doctor || '值班团队') + '</div>' +
            '<div>急诊电话：<b>' + esc(h.phone || '120') + '</b></div>' +
            '<div>位置车程：' + esc(h.address || '—') + '</div>' +
            '<div>绿色通道：' + esc(h.greenChannel || '—') + '</div>' +
          '</div>' +
          '<div class="er-cap-list">' +
            (h.capabilityVerified ? '<span class="tag ok">✅ 已通过救治能力核查门禁</span>' : '<span class="tag danger">⚠️ 未完成救治能力核查</span>') +
            (h.capabilities || []).map(function (cap) { return '<span class="tag">' + esc(cap) + '</span>' }).join('') +
          '</div>' +
          (h.note ? '<small>' + esc(h.note) + '</small>' : '') +
          '<div class="er-hosp-actions">' +
            (!isTop ? '<button type="button" class="btn-mini" data-action="set-top-er-hosp" data-id="' + esc(h.id) + '">❤️ 设为首选</button>' : '') +
            '<button type="button" class="btn-mini" data-action="move-er-hosp" data-dir="up" data-id="' + esc(h.id) + '">↑</button>' +
            '<button type="button" class="btn-mini" data-action="move-er-hosp" data-dir="down" data-id="' + esc(h.id) + '">↓</button>' +
            '<button type="button" class="btn-mini" data-action="edit-er-hosp" data-id="' + esc(h.id) + '">编辑</button>' +
            '<button type="button" class="btn-mini" data-action="del-er-hosp" data-id="' + esc(h.id) + '">删除</button>' +
          '</div>' +
        '</div>'
      }).join('')

      return '<section class="card">' +
        '<div class="card-head"><div><h2>应急医院和医生（TOP 1–3 术式关联资源 · 可拖拽调序 · CRUD 存 SQLite）</h2><p>不同减黄术式（ERCP / PTCD / EUS-CDS / EUS-HGS / AOSC 抢救）对应不同的医院与专家团队；支持鼠标拖拽卡片调整送医顺位，排第 1 位自动亮起 🏠❤️ 首选送医</p></div>' +
        '<button type="button" class="btn-primary" data-action="add-er-hosp">＋ 新增应急医院和医生</button></div>' +
        filterPills +
        '<div class="er-hosp-grid">' + (hospCards || '<p class="muted">当前分组暂无医院记录，请点击右上角「＋ 新增应急医院和医生」添加</p>') + '</div>' +
      '</section>'
    }

    if (sub === 'import') {
      return '<section class="card">' +
        '<div class="card-head"><div><h2>本机报告文本解析（候选核对入库）</h2><p>粘贴肝功（TBIL/DBIL/ALP/GGT）、血常规/PCT 或 PTCD 胆汁引流文本，在本机抽取核心指标候选（in_use=0），核对后再写入事实层</p></div></div>' +
        '<textarea id="local-import-text" rows="5" placeholder="示例：\n2026-11-28\n总胆红素: 24.8 μmol/L\n直接胆红素: 14.2 μmol/L\n碱性磷酸酶: 118 U/L\n白蛋白: 41.2 g/L"></textarea>' +
        '<div class="card-foot-actions"><button type="button" class="btn-primary" data-action="run-local-extract">本机抽取候选</button></div>' +
        (state.lastImportCandidates.length
          ? '<ul class="list">' + state.lastImportCandidates.map(function (c) {
              return '<li><div><strong>' + esc(c.metricCode) + ' = ' + esc(c.valueNum) + ' ' + esc(c.unitRaw || '') + '</strong><small>日期：' + esc(c.occurredAt || '未识别') + ' · 原文：' + esc(c.sourceText || '') + '</small></div></li>'
            }).join('') + '</ul>'
          : '') +
      '</section>'
    }

    if (sub === 'settings') {
      var ms = state.mineruStatus
      return '<section class="card">' +
        '<div class="card-head"><div><h2>全局设置（资料目录 · MinerU 云解析凭据 · 隐私三出口隔离）</h2><p>资料目录与凭据仅保存在本机，密钥只显示末尾 4 位掩码且永不落库或写入导出</p></div>' +
        '<button type="button" class="btn-ghost" data-action="refresh-settings">刷新状态</button></div>' +
        '<div class="kv-grid">' +
          '<div class="kv-item"><span>当前本机资料目录</span><strong>' + esc(state.dataDir || '默认位置（服务端 config.root / 演示态）') + '</strong></div>' +
          '<div class="kv-item"><span>MinerU Token 状态</span><strong>' + esc(ms ? (ms.configured ? '已配置（' + (ms.masked || '****') + ' · ' + (ms.source || 'file') + '）' : '未配置') : '离线演示态 / 点击刷新') + '</strong></div>' +
          '<div class="kv-item"><span>隐私隔离口径</span><strong>is_private=1 三出口强制隔离</strong></div>' +
        '</div>' +
        '<div class="card-foot-actions"><button type="button" class="btn-primary" data-action="save-mineru-token">设置 / 更新 MinerU Token</button></div>' +
      '</section>'
    }

    var reps = filterPublicRecords(prof.reports)
    var docs = filterPublicRecords(prof.docs)
    return '<section class="card">' +
      '<div class="card-head"><div><h2>核心检查报告摘要（' + reps.length + ' 份）</h2><p>原始 MRCP / ERCP / PTCD 与肝功报告关键原话摘录，可与减黄趋势互证</p></div>' +
      '<button type="button" class="btn-primary" data-action="add-doc">＋ 登记资料原件</button></div>' +
      '<ul class="list">' + (reps.map(function (r) {
        return '<li><div><strong>' + esc(r.title) + '</strong> <span class="tag ok">' + esc(r.sourceState || '原件已登记') + '</span><p class="item-body">' + esc(r.keyFinding || '') + '</p><small>' + esc(r.reportedOn || '') + ' · ' + esc(r.kind || '') + '</small></div></li>'
      }).join('') || '<li class="muted">暂无报告摘要</li>') + '</ul>' +
      '<h3 class="sub-h3">已登记原件清单（' + docs.length + ' 件）</h3>' +
      '<ul class="list">' + (docs.map(function (d) {
        return '<li><div><strong>' + esc(d.name) + '</strong> <span class="tag">' + esc(d.state || '已登记') + '</span><small>' + esc(d.docType || '') + ' · ' + esc(d.docDate || '') + '</small></div></li>'
      }).join('') || '<li class="muted">暂无原件登记</li>') + '</ul>' +
    '</section>'
  }

  function renderVisits(prof, sub) {
    if (sub === 'feelings') {
      var feels = prof.feelings || []
      return '<section class="card">' +
        '<div class="card-head"><div><h2>私密感受与照护情绪区（严格三出口隔离）</h2><p>本区记录缺省标记 is_private=1，绝对不会出现在看板摘要、复诊导出或 AI 对话上下文中</p></div>' +
        '<button type="button" class="btn-primary" data-action="add-feeling">＋ 写一条私密记录</button></div>' +
        '<ul class="list">' + (feels.map(function (f) {
          return '<li><div><strong>' + esc(f.topic || '私密随记') + '</strong> <span class="tag warn">🔒 私密隔离</span><p class="item-body">' + esc(f.body || '') + '</p><small>' + esc(f.notedOn || '') + ' · ' + esc(f.author || '患者') + '</small></div></li>'
        }).join('') || '<li class="muted">暂无私密记录</li>') + '</ul>' +
      '</section>'
    }

    var prep = filterPublicRecords(prof.visitPrep)
    return '<section class="card">' +
      '<div class="card-head"><div><h2>肝胆外科与消化内镜复诊问题清单（' + prep.length + ' 条）</h2><p>勾选并一键整理脱敏草稿，带去胆道梗阻与支架随访门诊</p></div>' +
      '<div class="toolbar"><button type="button" class="btn-ghost" data-action="add-visit-prep">＋ 新增待问问题</button><button type="button" class="btn-primary" data-action="draft-visit">送到 AI 整理</button></div></div>' +
      '<ul class="list">' + (prep.map(function (v) {
        return '<li><div><strong>' + esc(v.content) + '</strong> <span class="tag ' + (v.answeredOn ? 'ok' : '') + '">' + (v.answeredOn ? '已答复' : '待问') + '</span><small>来源：' + esc(v.sourceRef || '患者整理') + ' · ' + esc(v.addedOn || '') + '</small></div></li>'
      }).join('') || '<li class="muted">暂无复诊问题</li>') + '</ul>' +
    '</section>'
  }

  function renderErHandoffModal(prof) {
    if (!state.erModalOpen) return ''
    var dg = prof.biliaryRecord || {}
    var stents = filterPublicRecords(prof.stentRegistryLogs)
    var latestStent = stents[stents.length - 1]
    var today = data().TODAY || '2026-11-30'
    var stentInfo = computeStentPatency(latestStent, today)
    var rf = filterPublicRecords(prof.cholangitisRedflagLogs).slice(-1)[0]
    var rfStatus = classifyCholangitisRedFlag(rf)
    var scores = computeBiliaryScores(defaultScoreInputs(prof))
    var topHosp = getEmergencyHospitals(prof)[0]
    var tbil = getLatestVal(prof, 'TBIL')
    var inr = getLatestVal(prof, 'INR_VALUE')
    var wbc = getLatestVal(prof, 'WBC')

    return '<div class="er-modal-mask" id="er-modal-mask">' +
      '<div class="er-modal" role="dialog" aria-modal="true" aria-label="急诊医生 30 秒接手卡">' +
        '<div class="er-modal-head">' +
          '<h2>🚑 急诊医生 30 秒接手卡（黄疸 / 胆道梗阻 / 急性胆管炎）</h2>' +
          '<button type="button" class="icon-btn" data-action="close-er-card" aria-label="关闭">✕</button>' +
        '</div>' +
        '<div class="er-modal-body">' +
          '<div class="er-modal-box"><strong>1. 患者与梗阻定位原话：</strong>' + esc(prof.name) + (prof.ageYears ? '（' + prof.ageYears + '岁）' : '') + ' · ' + esc(dg.etiologyVerbatimText || prof.tag || '未登记') + '；解剖部位：' + esc(dg.obstructionSiteText || '待核') + '</div>' +
          '<div class="er-modal-grid">' +
            '<div class="er-modal-box"><strong>2. 当前引流方式与支架台账：</strong><br>' + esc(dg.drainageModeText || '未登记') + '<br>最新支架：' + esc(latestStent ? (latestStent.stentType + ' ' + (latestStent.stentSpecText || '')) : '无') + (stentInfo && stentInfo.elapsedDays != null ? '（已置入 ' + stentInfo.elapsedDays + ' 天）' : '') + '</div>' +
            '<div class="er-modal-box"><strong>3. Charcot / Reynolds 红旗与关键化验：</strong><br>' + esc(rfStatus.why) + '<br>TBIL：<b>' + (tbil != null ? tbil + ' μmol/L' : '—') + '</b> · INR：<b>' + (inr != null ? inr : '—') + '</b> · WBC：<b>' + (wbc != null ? wbc : '—') + '</b></div>' +
            '<div class="er-modal-box"><strong>4. 同源评分算术对照：</strong><br>TG18 要素：炎症 ' + scores.tgInflam.length + ' / 淤积 ' + scores.tgChol.length + ' / 器官 ' + scores.tgOrgan.length + ' 项<br>Child-Pugh：<b>' + scores.cpTotal + ' 分</b> · MELD：<b>' + scores.meld + ' 分</b></div>' +
            '<div class="er-modal-box"><strong>5. 🏠❤️ 首选接手医院与医生：</strong><br>' + (topHosp ? (esc(topHosp.name) + '（' + esc(topHosp.dept) + '）<br>专家：' + esc(topHosp.doctor) + ' · 电话：<b>' + esc(topHosp.phone) + '</b><br>通道：' + esc(topHosp.greenChannel)) : '未设置应急医院') + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="er-modal-foot">' +
          '<button type="button" class="btn-ghost" data-action="go-sub" data-to="records" data-sub="hospitals">切换/管理应急医院</button>' +
          '<button type="button" class="btn-primary" data-action="close-er-card">已了解，关闭</button>' +
        '</div>' +
      '</div>' +
    '</div>'
  }

  function openErHospitalDialog(prof, existing) {
    var groups = modalityGroups()
    var curGroup = (existing && existing.modalityGroup) || (state.hospGroupFilter !== 'all' ? state.hospGroupFilter : 'ercp')
    var gOptions = groups.map(function (g) {
      return '<option value="' + esc(g.key) + '"' + (g.key === curGroup ? ' selected' : '') + '>' + esc(g.label) + '</option>'
    }).join('')
    var gPrompt = groupInfoOf(curGroup).gatePrompt

    openDialog(existing ? '编辑应急医院和医生' : '新增应急医院和医生（TOP 1-3 送医卡）',
      '<label class="fld"><span>关联减黄术式/救治组 *</span><select name="modalityGroup" id="er-hosp-group-sel">' + gOptions + '</select></label>' +
      '<label class="fld"><span>医院名称 *</span><input name="name" required value="' + esc(existing ? existing.name : '') + '" placeholder="如：示范肝胆中心 · 消化内镜中心"></label>' +
      '<label class="fld"><span>接诊科室 *</span><input name="dept" required value="' + esc(existing ? existing.dept : '') + '" placeholder="如：消化内镜中心 / 介入放射科 / 急诊抢救区"></label>' +
      '<label class="fld"><span>主诊/值班医生团队</span><input name="doctor" value="' + esc(existing ? existing.doctor : '') + '" placeholder="如：陈主任（ERCP 支架专家）"></label>' +
      '<label class="fld"><span>24小时急诊/科室电话 *</span><input name="phone" required value="' + esc(existing ? existing.phone : '') + '" placeholder="如：010-8000-1120"></label>' +
      '<label class="fld"><span>位置与车程</span><input name="address" value="' + esc(existing ? existing.address : '') + '" placeholder="如：住院部3楼（距家25分钟）"></label>' +
      '<label class="fld"><span>绿色通道说明</span><input name="greenChannel" value="' + esc(existing ? existing.greenChannel : '') + '" placeholder="如：24h 急诊 ERCP / PTCD 复位通道"></label>' +
      '<label class="fld"><span>备忘说明</span><input name="note" value="' + esc(existing ? existing.note : '') + '" placeholder="如：曾行支架置入原团队"></label>' +
      '<div class="er-cap-gate">' +
        '<strong>🔒 防送错医院救治能力强制打勾门禁</strong>' +
        '<label class="er-cap-check"><input type="checkbox" name="capabilityVerified" value="1"' + (existing && existing.capabilityVerified ? ' checked' : '') + '><span id="er-gate-prompt-text">' + esc(gPrompt) + '</span></label>' +
      '</div>',
      function (v) {
        if (v.capabilityVerified !== '1') {
          showToast('🔒 未通过防送错门禁：请先勾选确认该院具备对应术式救治能力！')
          return false
        }
        var list = getEmergencyHospitals(prof).slice()
        var rec = {
          id: existing ? existing.id : ('hosp-' + Date.now().toString(36)),
          rank: existing ? existing.rank : (list.length + 1),
          modalityGroup: v.modalityGroup || 'ercp',
          name: v.name.trim(),
          dept: v.dept.trim(),
          doctor: (v.doctor || '').trim(),
          phone: v.phone.trim(),
          address: (v.address || '').trim(),
          greenChannel: (v.greenChannel || '').trim(),
          capabilities: existing && Array.isArray(existing.capabilities) ? existing.capabilities : [groupInfoOf(v.modalityGroup).shortLabel + ' 专项救治能力已核'],
          capabilityVerified: true,
          note: (v.note || '').trim()
        }
        if (existing) {
          list = list.map(function (x) { return x.id === existing.id ? rec : x })
        } else {
          list.push(rec)
        }
        persistEmergencyHospitals(prof, list)
      })
    var sel = $('#er-hosp-group-sel')
    if (sel) sel.onchange = function () {
      var p = $('#er-gate-prompt-text')
      if (p) p.textContent = groupInfoOf(sel.value).gatePrompt
    }
  }

  function openDialog(title, bodyHtml, onSubmit) {
    var dlg = $('#dialog'), t = $('#dialog-title'), b = $('#dialog-body'), form = $('#dialog-form')
    if (!dlg || !form) return
    t.textContent = title
    b.innerHTML = bodyHtml
    form.onsubmit = function (ev) {
      ev.preventDefault()
      var fd = new FormData(form)
      var obj = {}
      fd.forEach(function (v, k) { obj[k] = v })
      if (onSubmit(obj) === false) return
      dlg.close()
    }
    dlg.showModal()
  }

  function persistRecord(kind, payload, localApply) {
    var prof = currentProfile()
    localApply(prof)
    render()
    if (window.BILI_OBS_LIVE_API) {
      fetch((window.BILI_OBS_API_BASE || '') + '/api/records', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind: kind, profileKey: prof.id, payload: payload })
      }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status)
        showToast('已写入本机 SQLite 数据库')
      }).catch(function () {
        showToast('已在当前页面更新（离线演示态）')
      })
    } else {
      showToast('已保存至当前演示档案')
    }
  }

  function handleAction(act, el) {
    var prof = currentProfile()
    var today = data().TODAY || '2026-11-28'

    if (act === 'go-page') {
      var to = el.getAttribute('data-to')
      if (to) { state.page = to; render() }
      return
    }
    if (act === 'go-sub') {
      var toPage = el.getAttribute('data-to'), subKey = el.getAttribute('data-sub')
      if (toPage) state.page = toPage
      if (subKey && toPage) state.sub[toPage] = subKey
      state.erModalOpen = false
      render()
      return
    }
    if (act === 'open-er-card') { state.erModalOpen = true; render(); return }
    if (act === 'close-er-card') { state.erModalOpen = false; render(); return }
    if (act === 'select-modality') {
      state.selectedModality = el.getAttribute('data-modality') || 'ERCP'
      render()
      return
    }
    if (act === 'jump-hosp-group') {
      state.hospGroupFilter = el.getAttribute('data-group') || 'all'
      state.page = 'records'
      state.sub.records = 'hospitals'
      render()
      return
    }
    if (act === 'filter-hosp-group') {
      state.hospGroupFilter = el.getAttribute('data-group') || 'all'
      render()
      return
    }
    if (act === 'add-er-hosp') { openErHospitalDialog(prof, null); return }
    if (act === 'edit-er-hosp') {
      var eid = el.getAttribute('data-id')
      var foundH = getEmergencyHospitals(prof).filter(function (x) { return x.id === eid })[0] || null
      if (foundH) openErHospitalDialog(prof, foundH)
      return
    }
    if (act === 'del-er-hosp') {
      var did = el.getAttribute('data-id')
      persistEmergencyHospitals(prof, getEmergencyHospitals(prof).filter(function (x) { return x.id !== did }))
      return
    }
    if (act === 'set-top-er-hosp') {
      var tid = el.getAttribute('data-id')
      var curList = getEmergencyHospitals(prof).slice()
      var idxT = -1
      for (var ti = 0; ti < curList.length; ti++) if (curList[ti].id === tid) idxT = ti
      if (idxT > 0) {
        var picked = curList.splice(idxT, 1)[0]
        curList.unshift(picked)
        persistEmergencyHospitals(prof, curList)
      }
      return
    }
    if (act === 'move-er-hosp') {
      var mid = el.getAttribute('data-id'), dir = el.getAttribute('data-dir')
      var mList = getEmergencyHospitals(prof).slice()
      var mIdx = -1
      for (var mi = 0; mi < mList.length; mi++) if (mList[mi].id === mid) mIdx = mi
      if (mIdx >= 0) {
        var targetIdx = dir === 'up' ? mIdx - 1 : mIdx + 1
        if (targetIdx >= 0 && targetIdx < mList.length) {
          var tmp = mList[mIdx]
          mList[mIdx] = mList[targetIdx]
          mList[targetIdx] = tmp
          persistEmergencyHospitals(prof, mList)
        }
      }
      return
    }
    function readOptNum(fd, key) {
      var raw = fd.get(key)
      if (raw == null || String(raw).trim() === '') return null
      var n = Number(raw)
      return isFinite(n) ? n : null
    }
    function buildScoreInputsFromForm(formEl, sourceMode) {
      var fd = new FormData(formEl)
      var mentalChanged = fd.get('mentalChanged') === '1'
      return {
        date: fd.get('date') || today,
        bodyTempC: readOptNum(fd, 'bodyTempC'),
        sbpMmhg: readOptNum(fd, 'sbpMmhg'),
        tbilUmol: readOptNum(fd, 'tbilUmol'),
        inr: readOptNum(fd, 'inr'),
        albuminGl: readOptNum(fd, 'albuminGl'),
        creatinineUmol: readOptNum(fd, 'creatinineUmol'),
        wbc: readOptNum(fd, 'wbc'),
        crp: readOptNum(fd, 'crp'),
        chills: fd.get('chills') === '1',
        ruqPain: fd.get('ruqPain') === '1',
        mentalChanged: mentalChanged,
        ascitesScore: 1,
        encephScore: mentalChanged ? 3 : 1,
        sourceMode: sourceMode || state.scoreMode
      }
    }
    function commitUnifiedScore(inp) {
      prof.scoreInputs = inp
      state.scoreDraft = null
      var labsToSave = [
        { metricKey: 'TBIL', value: inp.tbilUmol, unit: 'μmol/L' },
        { metricKey: 'INR_VALUE', value: inp.inr, unit: '' },
        { metricKey: 'ALBUMIN', value: inp.albuminGl, unit: 'g/L' },
        { metricKey: 'SERUM_CREATININE', value: inp.creatinineUmol, unit: 'μmol/L' },
        { metricKey: 'BODY_TEMP', value: inp.bodyTempC, unit: '℃' },
        { metricKey: 'WBC', value: inp.wbc, unit: '×10⁹/L' },
        { metricKey: 'CRP', value: inp.crp, unit: 'mg/L' }
      ]
      labsToSave.forEach(function (item) {
        if (item.value == null || !isFinite(item.value)) return
        prof.labs = (prof.labs || []).concat([{ metricKey: item.metricKey, date: inp.date, value: item.value, unit: item.unit, carePhase: '急诊/快速评分录入', method: inp.sourceMode === 'voice' ? '语音/一句话录入' : '手工快速录入', org: '患者自录' }])
      })
      var rfRec = { loggedOn: inp.date, bodyTempC: inp.bodyTempC, chillsRigorFlag: inp.chills, ruqPainFlag: inp.ruqPain, sbpMmhg: inp.sbpMmhg, wbcVal: inp.wbc, crpVal: inp.crp, mentalStatusNote: inp.mentalChanged ? '意识模糊/嗜睡' : '清醒平稳', redflagActionNote: '同源评分同步写入', org: '患者自录' }
      prof.cholangitisRedflagLogs = (prof.cholangitisRedflagLogs || []).concat([rfRec])
      render()
      if (window.BILI_OBS_LIVE_API) {
        fetch((window.BILI_OBS_API_BASE || '') + '/api/records', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ kind: 'unified_score', profileKey: prof.id, payload: { inputs: inp, labsToSave: labsToSave, redflagLog: rfRec } })
        }).then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status)
          showToast('已保存并完成 3 项同源评分（写入 SQLite）')
        }).catch(function () { showToast('已保存并更新评分（当前演示态）') })
      } else {
        showToast('已保存并完成 3 项同源评分')
      }
    }
    if (act === 'set-score-mode') {
      state.scoreMode = el.getAttribute('data-mode') || 'manual'
      render()
      return
    }
    if (act === 'fill-voice-sample') {
      var sampleText = '今天体温 38.6 度伴寒战、右上腹痛，收缩压 102，总胆红素 195，INR 1.35，白蛋白 32，肌酐 118，白细胞 13.4，CRP 56'
      state.voiceText = sampleText
      var voiceEl = $('#unified-voice-input')
      if (voiceEl) voiceEl.value = sampleText
      showToast('已填入急诊口述示例，可点击「保存并评分」直接入库')
      return
    }
    if (act === 'parse-voice-score') {
      var vtxt = ($('#unified-voice-input') && $('#unified-voice-input').value) || state.voiceText || ''
      if (!vtxt.trim()) { showToast('请先输入或粘贴语音识别文本'); return }
      state.voiceText = vtxt
      state.scoreDraft = parseVoiceToScoreInputs(vtxt, state.scoreDraft || defaultScoreInputs(prof))
      render()
      showToast('已识别语音指标并填入下方表单，请点击「保存并评分」入库')
      return
    }
    if (act === 'save-voice-score') {
      var vtxtSave = ($('#unified-voice-input') && $('#unified-voice-input').value) || state.voiceText || ''
      if (!vtxtSave.trim()) { showToast('请先输入或粘贴语音识别文本'); return }
      state.voiceText = vtxtSave
      var parsedInp = parseVoiceToScoreInputs(vtxtSave, state.scoreDraft || defaultScoreInputs(prof))
      parsedInp.sourceMode = 'voice'
      commitUnifiedScore(parsedInp)
      return
    }
    if (act === 'save-unified-score') {
      var formEl = $('#unified-score-form')
      if (!formEl) return
      commitUnifiedScore(buildScoreInputsFromForm(formEl, state.scoreMode))
      return
    }
    if (act === 'reset-unified-score') {
      state.scoreDraft = null
      render()
      showToast('已恢复档案已存值')
      return
    }
    if (act === 'draft-visit') { postDraftToAgent(buildVisitDraft(prof)); return }

    if (act === 'create-subject') {
      openDialog('新建患者档案',
        '<label class="fld"><span>患者称呼/姓名 *</span><input name="name" required placeholder="如：周明"></label>' +
        '<label class="fld"><span>年龄（岁）</span><input name="ageYears" type="number" min="18" max="100" placeholder="如：62"></label>' +
        '<label class="fld"><span>简要梗阻部位与引流标签</span><input name="tag" placeholder="如：肝门部狭窄 · PTCD外引流 / 远端梗阻 · 金属支架"></label>' +
        '<label class="fld"><span>减黄随访起点日期</span><input name="anchorDate" type="date" value="' + today + '"></label>',
        function (v) {
          var newId = 'bili-' + Date.now().toString(36)
          var newProf = {
            id: newId, name: v.name.trim(), ageYears: v.ageYears ? Number(v.ageYears) : null, isDemo: false,
            tag: v.tag || '新建胆道梗阻/黄疸随访档案', headline: v.name.trim() + ' 的本机胆道减黄随访档案，可陆续录入梗阻定位原话、引流胆汁量、支架台账及 9 组指标。',
            anchorDate: v.anchorDate || today, anchorLabel: '建档起点', dashKeys: ['TBIL', 'BILE_DAILY_ML', 'STOOL_URINE_COLOR_GRADE', 'DRAIN_PATENCY_GRADE'],
            biliaryRecord: {}, imagingDrainAssessments: [], treatments: [], labs: [], drainOutputLogs: [], cholangitisRedflagLogs: [], stentRegistryLogs: [], symptomNutritionLogs: [], meds: [], visitPrep: [], feelings: [], reports: [], docs: [], hospitals: [], savedTrials: []
          }
          data().profiles.push(newProf)
          state.profileId = newId
          render()
          if (window.BILI_OBS_LIVE_API) {
            fetch((window.BILI_OBS_API_BASE || '') + '/api/subjects', {
              method: 'POST', headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ profileKey: newId, name: newProf.name, ageYears: newProf.ageYears, tag: newProf.tag, anchorDate: newProf.anchorDate })
            }).then(function () { showToast('新患者档案已持久化至本机 SQLite') }).catch(function () {})
          } else { showToast('已新建患者档案：' + newProf.name) }
        })
      return
    }

    if (act === 'add-lab') {
      var cat = el.getAttribute('data-cat') || ''
      var opts = metricDefs().filter(function (d) { return !cat || d.category === cat }).map(function (d) {
        return '<option value="' + esc(d.key) + '">' + esc(shortTitleOf(d)) + '（' + esc(d.unit) + '）</option>'
      }).join('')
      openDialog('登记随访指标测量值',
        '<label class="fld"><span>选择指标 *</span><select name="metricKey">' + opts + '</select></label>' +
        '<label class="fld"><span>测量日期 *</span><input name="date" type="date" value="' + today + '" required></label>' +
        '<label class="fld"><span>测量数值 *</span><input name="value" type="number" step="any" required placeholder="输入客观数值"></label>' +
        '<label class="fld"><span>随访阶段</span><input name="carePhase" placeholder="如：PTCD第2周 / 支架置入后"></label>' +
        '<label class="fld"><span>检查机构/备注</span><input name="note" placeholder="选填"></label>',
        function (v) {
          var d = defOf(v.metricKey)
          var rec = { metricKey: v.metricKey, date: v.date || today, value: Number(v.value), unit: d ? d.unit : '', carePhase: v.carePhase || '随访期', method: '手工登记', org: '患者自录', note: v.note || '' }
          persistRecord('lab', rec, function (p) { p.labs = (p.labs || []).concat([rec]) })
        })
      return
    }

    if (act === 'add-treatment') {
      openDialog('记录新引流/支架/抗感染事件（同步显示于一图秀泳道）',
        '<label class="fld"><span>历程类别 *</span><select name="courseKind">' +
          '<option value="ptcd_external_drain">PTCD 经皮肝穿刺外引流</option>' +
          '<option value="enbd_nasobiliary_drain">ENBD 经鼻胆管外引流</option>' +
          '<option value="ercp_plastic_stent">ERCP 胆道塑料支架（PS）置入/更换</option>' +
          '<option value="ercp_sems_metal_stent">ERCP 自膨式金属支架（SEMS）置入</option>' +
          '<option value="cholangitis_anti_infect">急性胆管炎冲洗与抗感染处理</option>' +
          '<option value="other">其他减黄/协同事件</option>' +
        '</select></label>' +
        '<label class="fld"><span>简短标题（用于泳道展示）*</span><input name="title" required placeholder="如：ERCP 8.5Fr 塑料支架更换 / PTCD 置管"></label>' +
        '<label class="fld"><span>完整处置原话</span><textarea name="regimenText" rows="2" placeholder="引流路径、支架规格型号或冲洗抗感染医嘱原话"></textarea></label>' +
        '<label class="fld"><span>开始日期 *</span><input name="startDate" type="date" value="' + today + '" required></label>' +
        '<label class="fld"><span>结束日期（进行中可留空）</span><input name="endDate" type="date"></label>' +
        '<label class="fld"><span>预期通畅或引流备注</span><input name="cumulativeNote" placeholder="如：预期通畅 90 天 / 日引流 550 mL"></label>',
        function (v) {
          var rec = { courseKind: v.courseKind, title: v.title.trim(), regimenText: v.regimenText || '', startDate: v.startDate || today, endDate: v.endDate || null, cumulativeNote: v.cumulativeNote || '', statusText: v.endDate ? '已完成' : '进行中', org: '自录' }
          persistRecord('treatment', rec, function (p) { p.treatments = (p.treatments || []).concat([rec]) })
        })
      return
    }

    if (act === 'add-drain-output') {
      openDialog('登记 PTCD / ENBD 每日胆汁量与比色',
        '<label class="fld"><span>日期 *</span><input name="loggedOn" type="date" value="' + today + '" required></label>' +
        '<label class="fld"><span>引流路径</span><input name="drainRoute" value="右侧 PTCD 8.5Fr 外引流"></label>' +
        '<label class="fld"><span>24小时胆汁引流量 (mL)</span><input name="bileDailyMl" type="number" step="1"></label>' +
        '<label class="fld"><span>胆汁颜色描述</span><input name="bileColorText" placeholder="如：金黄清亮 / 深绿 / 浑浊絮状 / 血性"></label>' +
        '<label class="fld"><span>引流通畅度分级（0–3 级）</span><input name="drainPatencyGrade" type="number" min="0" max="3" value="3"></label>' +
        '<label class="fld"><span>导管体外外露长度 (cm)</span><input name="tubeExternalLenCm" type="number" step="0.1"></label>' +
        '<label class="fld"><span>冲洗与皮肤护理备注</span><input name="flushActionNote"></label>',
        function (v) {
          var rec = { loggedOn: v.loggedOn || today, drainRoute: v.drainRoute || '外引流', bileDailyMl: v.bileDailyMl !== '' ? Number(v.bileDailyMl) : null, bileColorText: v.bileColorText || '', drainPatencyGrade: v.drainPatencyGrade !== '' ? Number(v.drainPatencyGrade) : 3, tubeExternalLenCm: v.tubeExternalLenCm !== '' ? Number(v.tubeExternalLenCm) : null, flushActionNote: v.flushActionNote || '', org: '患者自录' }
          persistRecord('drain_output', rec, function (p) { p.drainOutputLogs = [rec].concat(p.drainOutputLogs || []) })
        })
      return
    }

    if (act === 'add-redflag') {
      openDialog('登记 Charcot / Reynolds 胆管炎红旗体征',
        '<label class="fld"><span>日期 *</span><input name="loggedOn" type="date" value="' + today + '" required></label>' +
        '<label class="fld"><span>最高体温 (℃)</span><input name="bodyTempC" type="number" step="0.1" value="36.6"></label>' +
        '<label class="fld"><span>是否寒战（0 无 / 1 有）</span><select name="chillsRigorFlag"><option value="0">0 无寒战</option><option value="1">1 有寒战</option></select></label>' +
        '<label class="fld"><span>是否右上腹痛（0 无 / 1 有）</span><select name="ruqPainFlag"><option value="0">0 无腹痛</option><option value="1">1 右上腹痛</option></select></label>' +
        '<label class="fld"><span>收缩压 SBP (mmHg)</span><input name="sbpMmhg" type="number" step="1"></label>' +
        '<label class="fld"><span>白细胞 WBC / PCT 备注</span><input name="wbcVal" type="number" step="0.01" placeholder="WBC ×10⁹/L"></label>' +
        '<label class="fld"><span>神志与急诊处置原话</span><input name="mentalStatusNote" placeholder="如：神志清醒 / 已至急诊科"></label>',
        function (v) {
          var rec = { loggedOn: v.loggedOn || today, bodyTempC: v.bodyTempC !== '' ? Number(v.bodyTempC) : null, chillsRigorFlag: v.chillsRigorFlag === '1', ruqPainFlag: v.ruqPainFlag === '1', sbpMmhg: v.sbpMmhg !== '' ? Number(v.sbpMmhg) : null, wbcVal: v.wbcVal !== '' ? Number(v.wbcVal) : null, mentalStatusNote: v.mentalStatusNote || '清醒平稳', redflagActionNote: '自录观察', org: '患者自录' }
          persistRecord('cholangitis_redflag', rec, function (p) { p.cholangitisRedflagLogs = [rec].concat(p.cholangitisRedflagLogs || []) })
        })
      return
    }

    if (act === 'add-stent') {
      openDialog('登记胆道支架台账',
        '<label class="fld"><span>置入日期 *</span><input name="placedOn" type="date" value="' + today + '" required></label>' +
        '<label class="fld"><span>支架类型 *</span><select name="stentType"><option value="塑料支架 PS">塑料支架 PS</option><option value="全覆膜金属支架 FCSEMS">全覆膜金属支架 FCSEMS</option><option value="未覆膜金属支架 USEMS">未覆膜金属支架 USEMS</option></select></label>' +
        '<label class="fld"><span>支架规格型号</span><input name="stentSpecText" placeholder="如：8.5Fr×12cm / 10×60mm"></label>' +
        '<label class="fld"><span>预期通畅/评估天数</span><input name="expectedPatencyDays" type="number" value="90"></label>' +
        '<label class="fld"><span>计划复查或换架日期</span><input name="plannedReviewOn" type="date"></label>' +
        '<label class="fld"><span>医生拔除/更换医嘱原话</span><input name="removalExchangeNote"></label>',
        function (v) {
          var rec = { placedOn: v.placedOn || today, stentType: v.stentType, stentSpecText: v.stentSpecText || '', expectedPatencyDays: v.expectedPatencyDays ? Number(v.expectedPatencyDays) : null, plannedReviewOn: v.plannedReviewOn || '', drainPatencyGrade: 3, removalExchangeNote: v.removalExchangeNote || '', org: '患者自录' }
          persistRecord('stent_registry', rec, function (p) { p.stentRegistryLogs = (p.stentRegistryLogs || []).concat([rec]) })
        })
      return
    }

    if (act === 'add-symptom-nutrition') {
      openDialog('登记陶土便/尿色、瘙痒睡眠与 VitK 营养',
        '<label class="fld"><span>日期 *</span><input name="loggedOn" type="date" value="' + today + '" required></label>' +
        '<label class="fld"><span>陶土便与深茶尿分级（0–3 级）</span><input name="stoolUrineColorGrade" type="number" min="0" max="3" value="0"></label>' +
        '<label class="fld"><span>瘙痒与睡眠干扰分级（0–3 级）</span><input name="pruritusSleepGrade" type="number" min="0" max="3" value="0"></label>' +
        '<label class="fld"><span>皮肤瘙痒 VAS（0–10 分）</span><input name="pruritusVas" type="number" step="0.5" min="0" max="10" value="0"></label>' +
        '<label class="fld"><span>体重 (kg)</span><input name="bodyWeightKg" type="number" step="0.1"></label>' +
        '<label class="fld"><span>VitK / INR 与营养护理备注</span><input name="nutritionCareNote"></label>',
        function (v) {
          var rec = { loggedOn: v.loggedOn || today, stoolUrineColorGrade: v.stoolUrineColorGrade !== '' ? Number(v.stoolUrineColorGrade) : null, pruritusSleepGrade: v.pruritusSleepGrade !== '' ? Number(v.pruritusSleepGrade) : null, pruritusVas: v.pruritusVas !== '' ? Number(v.pruritusVas) : null, bodyWeightKg: v.bodyWeightKg !== '' ? Number(v.bodyWeightKg) : null, nutritionCareNote: v.nutritionCareNote || '' }
          persistRecord('symptom_nutrition', rec, function (p) { p.symptomNutritionLogs = [rec].concat(p.symptomNutritionLogs || []) })
        })
      return
    }

    if (act === 'add-visit-prep') {
      openDialog('新增复诊待问问题',
        '<label class="fld"><span>问题内容 *</span><textarea name="content" rows="3" required placeholder="输入下次复诊想问肝胆外科或消化内镜医生的问题"></textarea></label>' +
        '<label class="fld"><span>关联来源</span><input name="sourceRef" placeholder="如：支架 90 天到期窗口 / TBIL 减黄趋势 / PTCD 护理"></label>',
        function (v) {
          var rec = { kind: 'question', content: v.content.trim(), sourceRef: v.sourceRef || '患者整理', addedOn: today, answeredOn: null, selectedForExport: true }
          persistRecord('visit_prep', rec, function (p) { p.visitPrep = (p.visitPrep || []).concat([rec]) })
        })
      return
    }

    if (act === 'add-feeling') {
      openDialog('写一条私密感受（严格三出口隔离）',
        '<label class="fld"><span>主题</span><input name="topic" placeholder="如：带着引流袋生活或夜间瘙痒的心情"></label>' +
        '<label class="fld"><span>内容 *</span><textarea name="body" rows="3" required></textarea></label>',
        function (v) {
          var rec = { kind: 'feel', notedOn: today, topic: v.topic || '私密随记', body: v.body.trim(), author: '患者', private: true }
          persistRecord('feeling', rec, function (p) { p.feelings = [rec].concat(p.feelings || []) })
        })
      return
    }

    if (act === 'add-med') {
      openDialog('登记在用药物',
        '<label class="fld"><span>药物名称 *</span><input name="name" required></label>' +
        '<label class="fld"><span>医嘱用法原话</span><input name="schedule" placeholder="如：熊去氧胆酸 250 mg tid 随餐"></label>' +
        '<label class="fld"><span>备注</span><input name="note"></label>',
        function (v) {
          var rec = { name: v.name.trim(), schedule: v.schedule || '', since: today, note: v.note || '' }
          persistRecord('med', rec, function (p) { p.meds = (p.meds || []).concat([rec]) })
        })
      return
    }

    if (act === 'add-doc') {
      openDialog('登记资料原件',
        '<label class="fld"><span>文件名称 *</span><input name="name" required placeholder="如：2026-11-28_肝功TBIL与支架超声报告.pdf"></label>' +
        '<label class="fld"><span>资料类型</span><input name="docType" value="检查报告原件"></label>',
        function (v) {
          var rec = { name: v.name.trim(), docType: v.docType || '检查报告原件', docDate: today, state: '已登记' }
          persistRecord('doc', rec, function (p) { p.docs = [rec].concat(p.docs || []) })
        })
      return
    }

    if (act === 'add-hospital') {
      openDialog('登记就诊医院',
        '<label class="fld"><span>医院名称 *</span><input name="name" required></label>' +
        '<label class="fld"><span>科室</span><input name="dept" placeholder="如：肝胆外科 / 介入科 / 消化内镜中心"></label>' +
        '<label class="fld"><span>门诊/联络备忘</span><input name="contact"></label>',
        function (v) {
          var rec = { name: v.name.trim(), dept: v.dept || '', contact: v.contact || '' }
          prof.hospitals = (prof.hospitals || []).concat([rec])
          render()
          if (window.BILI_OBS_LIVE_API) {
            fetch((window.BILI_OBS_API_BASE || '') + '/api/hospitals', {
              method: 'POST', headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ profileKey: prof.id, name: rec.name, dept: rec.dept, contact: rec.contact })
            }).catch(function () {})
          }
          showToast('已登记就诊医院')
        })
      return
    }

    if (act === 'refresh-settings') {
      if (window.BILI_OBS_LIVE_API) {
        var base = window.BILI_OBS_API_BASE || ''
        Promise.all([
          fetch(base + '/api/mineru/status').then(function (r) { return r.ok ? r.json() : null }),
          fetch(base + '/api/root').then(function (r) { return r.ok ? r.json() : null })
        ]).then(function (res) {
          if (res[0]) state.mineruStatus = res[0]
          if (res[1] && res[1].dir) state.dataDir = res[1].dir
          render()
          showToast('已刷新本机设置状态')
        }).catch(function () { showToast('当前为离线演示态') })
      } else {
        showToast('离线演示态无服务端配置')
      }
      return
    }

    if (act === 'save-mineru-token') {
      openDialog('保存 MinerU 云解析 Token（仅存本机密钥文件 0600）',
        '<label class="fld"><span>MinerU API Token *</span><input name="token" type="password" required placeholder="从 mineru.net/apiManage/token 获取"></label>',
        function (v) {
          if (!window.BILI_OBS_LIVE_API) { showToast('离线演示态不支持持久化密钥'); return }
          fetch((window.BILI_OBS_API_BASE || '') + '/api/mineru/token', {
            method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ token: v.token })
          }).then(function (r) { return r.json() }).then(function (res) {
            if (res.ok) {
              state.mineruStatus = { configured: true, source: 'file', masked: res.masked }
              render()
              showToast('Token 已保存（' + (res.masked || '****') + '）')
            } else {
              showToast(res.error || 'Token 保存失败')
            }
          }).catch(function () { showToast('保存失败') })
        })
      return
    }

    if (act === 'run-local-extract') {
      var txt = ($('#local-import-text') && $('#local-import-text').value) || ''
      if (!txt.trim()) { showToast('请先粘贴报告文本'); return }
      var found = []
      var lines = txt.split(/\r?\n/)
      var curDate = today
      lines.forEach(function (line) {
        var dm = line.match(/(\d{4}-\d{2}-\d{2})/)
        if (dm) curDate = dm[1]
        metricDefs().forEach(function (d) {
          var m = line.match(new RegExp('(?:' + d.key + '|' + shortTitleOf(d).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')\\s*[:：\\s]\\s*([+-]?\\d+(?:\\.\\d+)?)', 'i'))
          if (m) found.push({ metricCode: d.key, valueNum: Number(m[1]), unitRaw: d.unit, occurredAt: curDate, sourceText: line.trim() })
        })
      })
      state.lastImportCandidates = found
      render()
      showToast(found.length ? '本机抽取 ' + found.length + ' 条候选' : '未识别出胆道梗阻核心指标')
    }
  }

  function render() {
    var prof = currentProfile()
    var sel = $('#profile-select')
    if (sel) {
      sel.innerHTML = (data().profiles || []).map(function (p) {
        return '<option value="' + esc(p.id) + '"' + (p.id === prof.id ? ' selected' : '') + '>' + esc(p.name) + '</option>'
      }).join('')
    }
    var meta = $('#profile-meta')
    if (meta) meta.textContent = prof.tag || ''

    var nav = $('#nav')
    if (nav) {
      nav.innerHTML = NAV_ITEMS.map(function (item) {
        return '<button type="button" class="nav-btn' + (state.page === item.key ? ' active' : '') + '" data-nav="' + item.key + '"><span>' + esc(item.label) + '</span><small>' + esc(item.sub) + '</small></button>'
      }).join('')
    }

    var curNav = NAV_ITEMS[0]
    for (var i = 0; i < NAV_ITEMS.length; i++) if (NAV_ITEMS[i].key === state.page) curNav = NAV_ITEMS[i]
    if ($('#page-title')) $('#page-title').textContent = curNav.label
    if ($('#page-sub')) $('#page-sub').textContent = curNav.sub

    var curSub = state.sub[curNav.key] || curNav.subs[0].key
    var subtabs = $('#subtabs')
    if (subtabs) {
      subtabs.innerHTML = curNav.subs.map(function (s) {
        return '<button type="button" role="tab" class="subtab' + (curSub === s.key ? ' active' : '') + '" aria-selected="' + (curSub === s.key ? 'true' : 'false') + '" data-sub="' + s.key + '">' + esc(s.label) + '</button>'
      }).join('')
    }

    var main = $('#main')
    if (main) {
      if (state.page === 'dashboard') main.innerHTML = renderDashboard(prof, curSub)
      else if (state.page === 'metrics') main.innerHTML = renderMetrics(prof, curSub)
      else if (state.page === 'timeline') main.innerHTML = renderTimeline(prof, curSub)
      else if (state.page === 'treatment') main.innerHTML = renderTreatment(prof, curSub)
      else if (state.page === 'care') main.innerHTML = renderCare(prof, curSub)
      else if (state.page === 'trials') main.innerHTML = renderTrials(prof, curSub)
      else if (state.page === 'records') main.innerHTML = renderRecords(prof, curSub)
      else if (state.page === 'visits') main.innerHTML = renderVisits(prof, curSub)
      if (state.erModalOpen) main.innerHTML += renderErHandoffModal(prof)
    }
  }

  function bindEvents() {
    document.addEventListener('click', function (ev) {
      var navBtn = ev.target.closest('[data-nav]')
      if (navBtn) { state.page = navBtn.getAttribute('data-nav'); render(); return }

      var subBtn = ev.target.closest('[data-sub]')
      if (subBtn) { state.sub[state.page] = subBtn.getAttribute('data-sub'); render(); return }

      var flipCard = ev.target.closest('[data-flip]')
      if (flipCard) {
        var k = flipCard.getAttribute('data-flip')
        state.flipped[k] = !state.flipped[k]
        flipCard.classList.toggle('flipped', state.flipped[k])
        return
      }

      var dot = ev.target.closest('[data-pin-metric]')
      if (dot) {
        var mk = dot.getAttribute('data-pin-metric'), idx = Number(dot.getAttribute('data-pin-idx'))
        var def = defOf(mk), rows = labsFor(currentProfile(), mk, state.range)
        if (def && rows[idx]) {
          state.pinnedPoint = { title: shortTitleOf(def), date: rows[idx].date, value: fmtNum(rows[idx].value, def.decimals), unit: def.unit, org: rows[idx].org }
          render()
        }
        return
      }

      var actBtn = ev.target.closest('[data-action]')
      if (actBtn) { handleAction(actBtn.getAttribute('data-action'), actBtn); return }
    })

    function syncUnifiedScoreLive(formEl) {
      var fd = new FormData(formEl)
      var prof = currentProfile()
      var cur = Object.assign({}, state.scoreDraft || defaultScoreInputs(prof))
      function optNum(key) {
        var raw = fd.get(key)
        if (raw == null || String(raw).trim() === '') return null
        var n = Number(raw)
        return isFinite(n) ? n : null
      }
      cur.date = fd.get('date') || cur.date
      cur.bodyTempC = optNum('bodyTempC')
      cur.sbpMmhg = optNum('sbpMmhg')
      cur.tbilUmol = optNum('tbilUmol')
      cur.inr = optNum('inr')
      cur.albuminGl = optNum('albuminGl')
      cur.creatinineUmol = optNum('creatinineUmol')
      cur.wbc = optNum('wbc')
      cur.crp = optNum('crp')
      cur.chills = fd.get('chills') === '1'
      cur.ruqPain = fd.get('ruqPain') === '1'
      cur.mentalChanged = fd.get('mentalChanged') === '1'
      cur.encephScore = cur.mentalChanged ? 3 : 1
      state.scoreDraft = cur
      var liveArea = $('#score-live-area')
      if (liveArea) liveArea.innerHTML = renderScoreLiveArea(cur)
      var badge = $('#score-live-badge')
      if (badge) {
        badge.className = 'score-live-badge dirty'
        badge.textContent = '⚡ 实时试算中（未保存）'
      }
    }

    document.addEventListener('change', function (ev) {
      var t = ev.target
      if (t.id === 'profile-select') {
        state.profileId = t.value
        var prof = currentProfile()
        state.sel = (prof.dashKeys && prof.dashKeys.length) ? prof.dashKeys.slice() : ['TBIL', 'BILE_DAILY_ML', 'STOOL_URINE_COLOR_GRADE', 'DRAIN_PATENCY_GRADE']
        state.pinnedPoint = null
        state.scoreDraft = null
        state.voiceText = ''
        render()
      } else if (t.id === 'chart-range') {
        state.range = t.value; render()
      } else if (t.id === 'toggle-episodes') {
        state.showEpisodes = t.checked; render()
      } else if (t.hasAttribute('data-pick-metric')) {
        var k = t.getAttribute('data-pick-metric')
        var idx = state.sel.indexOf(k)
        if (t.checked && idx < 0) state.sel.push(k)
        if (!t.checked && idx >= 0) state.sel.splice(idx, 1)
        render()
      } else if (t.id === 'trial-type') { state.trialPrefs.type = t.value; render()
      } else if (t.id === 'trial-region') { state.trialPrefs.region = t.value; render()
      } else if (t.id === 'trial-subtype') { state.trialPrefs.subtype = t.value; render()
      } else {
        var formEl = t.closest('#unified-score-form')
        if (formEl) syncUnifiedScoreLive(formEl)
      }
    })

    document.addEventListener('input', function (ev) {
      if (ev.target.id === 'trial-kw') { state.trialPrefs.keyword = ev.target.value; render() }
      if (ev.target.id === 'unified-voice-input') { state.voiceText = ev.target.value }
      var formEl = ev.target.closest('#unified-score-form')
      if (formEl) syncUnifiedScoreLive(formEl)
    })

    document.addEventListener('dragstart', function (ev) {
      var card = ev.target.closest('[data-er-hosp-id]')
      if (card) state.dragErHospId = card.getAttribute('data-er-hosp-id')
    })
    document.addEventListener('dragover', function (ev) {
      if (ev.target.closest('[data-er-hosp-id]') && state.dragErHospId) ev.preventDefault()
    })
    document.addEventListener('drop', function (ev) {
      var card = ev.target.closest('[data-er-hosp-id]')
      if (!card || !state.dragErHospId) return
      ev.preventDefault()
      var toId = card.getAttribute('data-er-hosp-id')
      var fromId = state.dragErHospId
      state.dragErHospId = null
      if (!toId || fromId === toId) return
      var prof = currentProfile()
      var list = getEmergencyHospitals(prof).slice()
      var fromIdx = -1, toIdx = -1
      for (var i = 0; i < list.length; i++) {
        if (list[i].id === fromId) fromIdx = i
        if (list[i].id === toId) toIdx = i
      }
      if (fromIdx >= 0 && toIdx >= 0) {
        var moved = list.splice(fromIdx, 1)[0]
        list.splice(toIdx, 0, moved)
        persistEmergencyHospitals(prof, list)
      }
    })

    if ($('#btn-theme')) $('#btn-theme').onclick = function () {
      state.themeIdx = (state.themeIdx + 1) % THEMES.length
      document.documentElement.setAttribute('data-theme', THEMES[state.themeIdx])
    }
    if ($('#btn-font')) $('#btn-font').onclick = function () {
      state.largeFont = !state.largeFont
      document.documentElement.classList.toggle('large-font', state.largeFont)
    }
    if ($('#btn-menu')) $('#btn-menu').onclick = function () {
      var sb = $('#sidebar'); if (sb) sb.classList.toggle('open')
    }
    if ($('#agent-toggle')) $('#agent-toggle').onclick = function () {
      var p = $('#agent-pane'); if (p) p.classList.toggle('collapsed')
    }
    if ($('#btn-agent-close')) $('#btn-agent-close').onclick = function () {
      var p = $('#agent-pane'); if (p) p.classList.add('collapsed')
    }
    if ($('#btn-agent-send')) $('#btn-agent-send').onclick = function () {
      var inp = $('#agent-input'), body = $('#agent-body')
      if (!inp || !body || !inp.value.trim()) return
      var txt = inp.value.trim()
      body.innerHTML += '<div class="agent-msg user">' + esc(txt) + '</div>' +
        '<div class="agent-msg bot">（演示模式）已收到脱敏复诊草稿；在 DSH Desktop 宿主态中，右侧将直接承接原生 AI 对话引擎。</div>'
      inp.value = ''
      body.scrollTop = body.scrollHeight
    }
    if ($('#dialog-close')) $('#dialog-close').onclick = function () { $('#dialog').close() }
    if ($('#dialog-cancel')) $('#dialog-cancel').onclick = function () { $('#dialog').close() }
  }

  window.BILI_OBS_APP = {
    info: APP_INFO,
    state: state,
    render: render,
    classifyCholangitisRedFlag: classifyCholangitisRedFlag,
    computeStentPatency: computeStentPatency
  }

  document.addEventListener('DOMContentLoaded', function () {
    bindEvents()
    render()
  })
})()


/* ── 开发版/宿主态数据源（scripts/migrate-public.mjs 注入点；原型无此块）── */
;(function () {
  var apiBase = "__API_BASE__"
  if (location.protocol === 'file:') return
  if (window.parent !== window) {
    var dieIds = ['agent-pane', 'agent-splitter', 'agent-toggle']
    for (var i = 0; i < dieIds.length; i++) {
      var dead = document.getElementById(dieIds[i])
      if (dead && dead.parentNode) dead.parentNode.removeChild(dead)
    }
  }
  window.BILI_OBS_API_BASE = apiBase
  fetch(apiBase + '/api/bootstrap').then(function (r) {
    if (!r.ok) throw new Error('HTTP ' + r.status)
    return r.json()
  }).then(function (b) {
    if (!b || !Array.isArray(b.profiles) || !b.profiles.length || b.TODAY == null) throw new Error('bootstrap 形状不符')
    window.BILI_OBS_LIVE_API = true
    window.DEMO_DATA.TODAY = b.TODAY
    window.DEMO_DATA.profiles = b.profiles
    if (Array.isArray(b.METRIC_DEFS) && b.METRIC_DEFS.length) window.DEMO_DATA.METRIC_DEFS = b.METRIC_DEFS
    if (Array.isArray(b.METRIC_GROUPS) && b.METRIC_GROUPS.length) window.DEMO_DATA.METRIC_GROUPS = b.METRIC_GROUPS
    var app = window.BILI_OBS_APP
    if (app && app.render) {
      app.state.profileId = b.profiles[0].id
      app.render()
    }
  }).catch(function (e) {
    console.warn('[biliobspal] bootstrap 不可用，继续使用演示数据：', String((e && e.message) || e))
  })
  fetch(apiBase + '/api/trials').then(function (r) {
    return r.ok ? r.json() : null
  }).then(function (t) {
    if (t && Array.isArray(t.records) && t.records.length && window.BILI_OBS_APP) {
      window.BILI_OBS_APP.state.trialRecords = t.records
      if (t.total) window.BILI_OBS_APP.state.trialSnapshotTotal = t.total
      if (window.BILI_OBS_APP.state.page === 'trials') window.BILI_OBS_APP.render()
    }
  }).catch(function () {})
  fetch(apiBase + '/api/mineru/status').then(function (r) {
    return r.ok ? r.json() : null
  }).then(function (m) {
    if (m && window.BILI_OBS_APP) {
      window.BILI_OBS_APP.state.mineruStatus = m
      if (window.BILI_OBS_APP.state.page === 'records') window.BILI_OBS_APP.render()
    }
  }).catch(function () {})
  fetch(apiBase + '/api/root').then(function (r) {
    return r.ok ? r.json() : null
  }).then(function (d) {
    if (d && d.dir && window.BILI_OBS_APP) {
      window.BILI_OBS_APP.state.dataDir = d.dir
    }
  }).catch(function () {})
})()
