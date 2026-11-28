/* 35 号 · 黄疸/胆道梗阻与胆管炎临床试验粗筛纯函数（小清胆宝 BiliObsPal · 仅展示层计算）
 * 红线约束：
 *   1. 判据只来自快照真实字段（title/conditions/studyType/overallStatus/hasChinaSite/healthyVolunteers）；未结构化项标 '?' 不进已对照分母；
 *   2. 可对照项不足 2 条不出百分数（pct = null，归入「需补充信息」）；
 *   3. 待确认（'?'）按 0 符合计，不进已对照分母；
 *   4. 受试人群红线：健康人群 / 预防性疫苗试验一律判「硬性条件不满足」（pct: 0）；
 *   5. 符合度 pct 只在展示层计算，不写判读列、不称"入选资格"或"疗效预测"；
 *   6. 登记状态一律标注「未核实，以官方登记页与主诊医生为准 · 快照 2026-11-28」。
 */
;(function (global) {
  'use strict'

  var RELEVANT = /biliary\s+obstruct|obstructive\s+jaundice|biliary\s+stricture|biliary\s+stent|biliary\s+drainage|cholangit|charcot|cholestatic\s+pruritus|cholangiocarcinoma|hilar|\bptcd\b|\benbd\b|\bercp\b|eus[-\s]?bd|\bsems\b|fcsems|endobiliary\s+rfa|125i|ibat|胆道梗阻|梗阻性黄疸|胆管狭窄|胆道支架|胆道引流|胆管炎|胆汁淤积.*瘙痒|鼻胆管|金属支架|塑料支架|射频消融|粒子支架/i

  function items(facts, prefs) {
    var out = []
    var title = String((facts && (facts.fullTitle || facts.title)) || '')
    var conds = Array.isArray(facts && facts.conditions) ? facts.conditions.join(' / ') : String((facts && facts.conditions) || '')
    var haystack = title + ' ' + conds
    var rawType = String((facts && (facts.rawStudyType || facts.studyType)) || '')
    var status = String((facts && (facts.overallStatus || facts.status)) || '')
    var hasChina = Boolean(facts && facts.hasChinaSite)
    var prefType = prefs && prefs.type ? String(prefs.type) : 'all'
    var prefRegion = prefs && prefs.region ? String(prefs.region) : 'all'
    var prefSubtype = prefs && prefs.subtype ? String(prefs.subtype) : 'all'

    /* ① 疾病相关性（硬性条件） */
    var relOk = Boolean(facts && facts.isBiliaryObsSpecific) || RELEVANT.test(haystack)
    out.push({
      state: relOk ? '✓' : '✕',
      label: '与本台疾病相关（黄疸 / 胆道梗阻 / PTCD-ENBD-ERCP 支架引流 / 胆管炎 / 胆汁淤积性瘙痒）',
      hard: true,
      got: '题目「' + (title.length > 48 ? title.slice(0, 48) + '…' : title) + '」',
      req: '登记题目或适应症字段包含 Biliary Obstruction / Obstructive Jaundice / Stent / PTCD / Cholangitis / Cholestatic Pruritus 相关词条'
    })

    /* ①b 受试人群红线：健康人群 / 预防性疫苗试验不是胆道梗阻患者临床研究 */
    var healthyPop = Boolean(facts && facts.healthyVolunteers) ||
      /healthy\s+(volunteer|participant|female|male|adult|child|subject|women|men)s?|健康(人群|志愿者|受试者)/i.test(haystack + ' ' + title)
    var prophVaccine = /vaccin|疫苗/i.test(haystack + ' ' + title) &&
      /immunogenicity|prophylactic|preventive|phase\s*1\s*healthy|免疫原性|预防性/i.test(haystack + ' ' + title) &&
      !/therapeutic|treatment of|biliary|cholangit|jaundice|stent|治疗性|胆道|黄疸|支架/i.test(title)
    if (healthyPop || prophVaccine) {
      out.push({
        state: '✕',
        label: '受试人群为黄疸/胆道梗阻或胆管炎患者（非健康人群 / 预防性疫苗试验）',
        hard: true,
        got: '题目/入排字段提示：接受健康志愿者或属于预防性疫苗研究',
        req: '本台只对照胆道梗阻减黄、支架通畅、胆管炎及胆汁淤积瘙痒患者研究；健康人群或预防性疫苗试验不适用'
      })
    }

    /* ② 研究类型偏好 */
    if (prefType !== 'all') {
      var wantInterv = prefType === 'interventional'
      var isInterv = /INTERVENTIONAL|干预|介入/i.test(rawType)
      var isObs = /OBSERVATIONAL|观察/i.test(rawType)
      var typeKnown = isInterv || isObs
      out.push({
        state: !typeKnown ? '?' : ((wantInterv && isInterv) || (!wantInterv && isObs) ? '✓' : '✕'),
        label: '研究类型与偏好一致',
        hard: false,
        got: rawType ? '快照字段 studyType：「' + rawType + '」' : '快照未填 studyType（待核原登记页）',
        req: '建档偏好：' + (wantInterv ? '干预性研究（INTERVENTIONAL）' : '观察性研究（OBSERVATIONAL）')
      })
    } else if (rawType) {
      out.push({
        state: /INTERVENTIONAL|OBSERVATIONAL|干预|观察/i.test(rawType) ? '✓' : '?',
        label: '已登记明确研究类型',
        hard: false,
        got: '快照字段 studyType：「' + rawType + '」',
        req: '登记库具备明确研究类型字段'
      })
    }

    /* ③ 地区/中国中心偏好 */
    if (prefRegion === 'china') {
      out.push({
        state: hasChina ? '✓' : '✕',
        label: '登记信息含中国/港澳台研究中心',
        hard: false,
        got: hasChina ? '快照地区字段含中国/港澳台中心（待核实地开组状态）' : '快照地区字段未见中国中心',
        req: '建档偏好：优先查看含中国/港澳台中心的登记研究'
      })
    }

    /* ④ 胆道梗阻细分场景偏好 */
    if (prefSubtype === 'bili_drain_eus_ptcd') {
      var mDrain = /eus[-\s]?bd|ptcd|ercp|drainage|hilar|distal|引流|肝门|远端/i.test(haystack)
      out.push({
        state: mDrain ? '✓' : '?',
        label: '登记词条涉及 PTCD / ERCP / EUS-BD 胆道引流减黄路径对比',
        hard: false,
        got: mDrain ? '标题/适应症含 PTCD、ERCP 或 EUS-BD 胆道引流减黄相关词条' : '快照摘要未结构化标注引流路径，标为待确认',
        req: '档案关注不同胆道引流路径减黄研究，以方案原文为准'
      })
    } else if (prefSubtype === 'bili_stent_patency_rfa') {
      var mStent = /stent|sems|fcsems|plastic|rfa|125i|patency|支架|通畅|射频|粒子/i.test(haystack)
      out.push({
        state: mStent ? '✓' : '?',
        label: '登记词条涉及胆道支架（SEMS/PS）、腔内 RFA 或 125I 粒子延长通畅期',
        hard: false,
        got: mStent ? '标题/适应症含胆道支架、通畅期或射频/粒子支架相关词条' : '快照摘要未结构化标注支架通畅要求，标为待确认',
        req: '档案关注胆道支架选择与延长通畅期研究'
      })
    } else if (prefSubtype === 'bili_pruritus_cholestasis') {
      var mPrur = /pruritus|ibat|sleep|cholestatic|瘙痒|睡眠|胆汁淤积/i.test(haystack)
      out.push({
        state: mPrur ? '✓' : '?',
        label: '登记词条涉及胆汁淤积性皮肤瘙痒与睡眠障碍干预',
        hard: false,
        got: mPrur ? '标题/适应症含胆汁淤积性瘙痒或 IBAT 抑制剂词条' : '快照摘要未结构化标注瘙痒干预要求，标为待确认',
        req: '档案关注胆汁淤积性瘙痒与睡眠改善研究'
      })
    } else if (prefSubtype === 'bili_cholangitis_decompression') {
      var mChol = /cholangit|charcot|enbd|decompression|antibiotic|胆管炎|减压|鼻胆管/i.test(haystack)
      out.push({
        state: mChol ? '✓' : '?',
        label: '登记词条涉及急性胆管炎早期减压（ENBD/PTCD）与抗感染策略',
        hard: false,
        got: mChol ? '标题/适应症含急性胆管炎、ENBD 减压或抗感染相关词条' : '快照摘要未结构化标注胆管炎急诊减压要求，标为待确认',
        req: '档案关注胆管炎早期减压与抗感染研究'
      })
    }

    /* ⑤ 招募状态（硬口径：登记状态未核实，始终标待确认 '?' 不进分母） */
    out.push({
      state: '?',
      label: '当前招募与入排资格（待核官方登记页）',
      hard: false,
      got: '快照登记状态：' + (status || '未知') + '（登记状态一律未核实，条目无法结构化替代入排审核，标为待确认，需核方案原文 · 快照 2026-11-28）',
      req: '实时在招且符合全部胆红素基线、肝肾功、支架既往史与入排标准——以 ClinicalTrials.gov 官方登记页与主诊医师核实为准'
    })

    return out
  }

  function score(itemListOrFacts, prefs) {
    var list = Array.isArray(itemListOrFacts) ? itemListOrFacts : items(itemListOrFacts || {}, prefs || {})
    var hardFail = list.some(function (i) { return i.hard && i.state === '✕' })
    var comparable = list.filter(function (i) { return i.state !== '?' })
    var unknown = list.filter(function (i) { return i.state === '?' }).length
    if (hardFail) {
      var failReason = '未满足硬性条件（疾病相关性或受试人群为黄疸/胆道梗阻患者）；仅作粗筛参考，登记状态未核实 · 快照 2026-11-28'
      return {
        items: list,
        pct: 0,
        ok: 0,
        matched: 0,
        m: comparable.length,
        checked: comparable.length,
        unknown: unknown,
        tier: '硬性条件不满足',
        reason: failReason,
        note: failReason
      }
    }
    if (comparable.length < 2) {
      var okLow = comparable.filter(function (i) { return i.state === '✓' }).length
      var lowReason = '可对照项不足 2 条，暂不出粗筛百分数；待确认项按 0 符合计，需核方案原文 · 快照 2026-11-28'
      return {
        items: list,
        pct: null,
        ok: okLow,
        matched: okLow,
        m: comparable.length,
        checked: comparable.length,
        unknown: unknown,
        tier: '需补充信息',
        reason: lowReason,
        note: lowReason
      }
    }
    var ok = comparable.filter(function (i) { return i.state === '✓' }).length
    var pct = Math.round((ok / comparable.length) * 100)
    var okReason = '粗筛符合度仅反映已对照字段命中比例，不是入组资格，也不代表效果；登记状态未核实 · 快照 2026-11-28'
    return {
      items: list,
      pct: pct,
      ok: ok,
      matched: ok,
      m: comparable.length,
      checked: comparable.length,
      unknown: unknown,
      tier: tierOf(pct),
      reason: okReason,
      note: okReason
    }
  }

  function tierOf(pct) {
    if (pct == null) return '需补充信息'
    if (pct >= 75) return '字段都对得上'
    if (pct >= 40) return '部分对得上'
    if (pct >= 1) return '需补充信息'
    return '硬性条件不满足'
  }

  function tierLabel(pct) {
    if (pct == null) return '需补充信息（可对照不足 2 条）'
    if (pct >= 75) return '高 · 字段都对得上'
    if (pct >= 40) return '中 · 部分对得上'
    if (pct >= 1) return '低 · 少数对得上'
    return '硬性条件不满足'
  }

  var api = {
    items: items,
    score: score,
    tier: tierOf,
    tierLabel: tierLabel,
    RELEVANT: RELEVANT
  }

  global.TRIAL_MATCH = api
  global.BiliObsTrialMatch = api
})(typeof window !== 'undefined' ? window : globalThis)
