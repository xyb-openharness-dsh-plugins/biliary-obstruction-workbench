/* 小清胆宝 BiliObsPal · 黄疸/胆道梗阻与胆管炎（CX-013）演示数据（prototypes/v0.1 & SQLite 唯一同源种子）
 * 诚实声明：0 患者访谈 · 0 临床审核；以下双档案均为高度贴合 ACG / ESGE / TG18 指南的虚构合成随访示例。
 */
;(function (global) {
  'use strict'

  var TODAY = '2026-11-30'

  var HOSPITAL_MODALITY_GROUPS = [
    {
      key: 'ercp',
      label: 'ERCP 消化内镜支架组',
      shortLabel: 'ERCP 组',
      desc: '负责经口十二指肠乳头逆行插管、塑料支架（PS 2–3 月更换）与金属支架（SEMS）置入及术后胰腺炎（PEP）监测',
      gatePrompt: '我已核实该院消化内镜中心具备 24 小时急诊 ERCP 胆道插管、支架更换及术后胰腺炎处置能力'
    },
    {
      key: 'ptcd',
      label: 'PTCD 介入置管与就近换管组',
      shortLabel: 'PTCD 组',
      desc: '负责经皮肝穿刺胆道外引流置管、意外脱管/堵管急诊重置、穿刺口感染处理及日常冲管换袋护理',
      gatePrompt: '我已核实该院介入放射科/超声介入科具备 PTCD 经皮肝穿刺置管、脱管急诊复位及低压冲管能力'
    },
    {
      key: 'eus_bd',
      label: 'EUS-BD (CDS/HGS) 超声内镜介入组',
      shortLabel: 'EUS-BD 组',
      desc: '具备顶级超声内镜介入资质，负责 ERCP 失败或改道术后的 EUS-CDS（经十二指肠）与 EUS-HGS（经胃左肝管）打孔架桥引流',
      gatePrompt: '我已核实该院确系具备 EUS-BD（EUS-CDS / EUS-HGS）超声内镜引导胆道引流资质与外科/介入兜底能力的高级内镜中心'
    },
    {
      key: 'aosc_er',
      label: 'AOSC 急性化脓性胆管炎抢救组',
      shortLabel: 'AOSC 急诊组',
      desc: '负责 Charcot 三联征 / Reynolds 五联征急诊绿色通道、液体复苏、广谱抗菌与紧急胆道减压（24h 值守）',
      gatePrompt: '我已核实该院具备 24 小时急性胆管炎急诊抢救绿色通道、ICU 监护与紧急胆道减压条件'
    }
  ]

  var DRAINAGE_MODALITIES = [
    {
      key: 'ERCP',
      resourceGroup: 'ercp',
      title: 'ERCP 经内镜逆行胰胆管造影（放支架）',
      badge: '一线首选 · 体内引流',
      subtitle: '走天然通道（十二指肠乳头）逆行插管置入塑料支架（PS）或金属支架（SEMS）',
      pathAndPrinciple: '经口进镜，走天然通道（十二指肠乳头）逆行插管放支架',
      tubeAndQol: '体内引流，无体外挂袋，日常起居不受限',
      bileAndNutrition: '内引流，胆汁正常入肠，不影响消化吸收',
      complications: '急性术后感染统计约 1%–3%，但恶性梗阻远期反复胆管炎高发；术后胰腺炎（PEP）最常见（约 9.7%）',
      reintervention: '塑料支架通常 2–3 个月需更换；金属支架易被肿瘤长入再堵塞',
      thresholdAndAccess: '成熟度最高，普及广，目前仍是一线首选',
      whenConsider: '远端胆总管或部分肝门部梗阻、十二指肠乳头可正常到达且凝血功能允许时，多作为一线减黄路径讨论；塑料支架需在台账记录 90 天左右复评更换窗口。',
      patientReminders: [
        '术后 24–48 小时重点观察有无中上腹剧痛向腰背部放射（警惕术后胰腺炎 PEP）；',
        '回家后仍需观察体温、大便颜色（是否重新变浅发白）和尿色（是否变深浓茶色）；',
        '记录支架材质（塑料 PS / 全覆膜 FCSEMS / 未覆膜 USEMS）与计划复查日期，避免超期胆泥堵塞。'
      ],
      doctorQuestions: [
        '本次置入的是塑料支架（PS）还是金属支架（SEMS），计划几个月后复查或更换？',
        '若出现发热寒战或大便重新变白，是回本院消化内镜中心急诊还是先就近抗感染？'
      ]
    },
    {
      key: 'PTCD',
      resourceGroup: 'ptcd',
      title: 'PTCD 经皮肝穿刺胆道外引流（挂引流袋）',
      badge: '快捷普及 · 体外引流',
      subtitle: '经肋间皮肤穿刺进肝内胆管，留置体外引流管并连接引流袋',
      pathAndPrinciple: '经右肋间皮肤穿刺进肝内胆管，留置体外引流管',
      tubeAndQol: '体表挂引流袋，穿衣、洗澡、翻身睡觉极不便，且有牵拉痛和脱管风险',
      bileAndNutrition: '外引流大量丢失胆汁，导致脂肪与脂溶性维生素吸收障碍、电解质紊乱、食欲差及体重明显下降',
      complications: '穿刺口皮肤感染、逆行胆道感染、出血、胆漏；长期带管易堵管',
      reintervention: '导管易滑脱、打折或堵塞，需频繁冲洗、定期换管',
      thresholdAndAccess: '成熟度高、操作快捷，几乎所有综合医院介入科均可开展',
      whenConsider: '肝门部高位复杂梗阻、ERCP 无法成功插管或急诊需要最快速度减压退黄时常见；后续部分患者可在条件允许时评估转为体内支架或对接吻合。',
      patientReminders: [
        '每日记录 24h 胆汁量（mL）、颜色及皮肤出口体外外露长度（cm），外露突然增加提示滑脱移位；',
        '引流袋始终低于穿刺口平面防逆流，严禁居家自行高压推注冲管或擅自夹管；',
        '长期外引流丢胆汁易低钾低钠及 VitK 缺乏，复查时留心电解质、INR 与体重变化。'
      ],
      doctorQuestions: [
        '每日胆汁丢失较多时，是否需要按医嘱口服补充电解质、维生素 K 或评估能否夹管/转内引流？',
        '导管堵管或意外脱出时，就近哪家医院介入科可以急诊复位或低压冲管？'
      ]
    },
    {
      key: 'EUS_CDS',
      resourceGroup: 'eus_bd',
      title: 'EUS-BD · EUS-CDS（经十二指肠胆总管吻合）',
      badge: '体内架桥 · ERCP 失败替代',
      subtitle: '超声内镜引导下经十二指肠球部穿刺肝外胆总管，直接“打孔架桥”放支架',
      pathAndPrinciple: '经口进镜，超声引导下经十二指肠球部穿刺胆总管，直接“打孔架桥”放支架',
      tubeAndQol: '体内引流，无体外挂袋，生活质量明显优于 PTCD',
      bileAndNutrition: '内引流，胆汁直接入十二指肠，保留正常消化功能，不因丢胆汁消瘦',
      complications: '整体不良事件约 10%–15%（胆漏、出血、支架移位）；不触碰胰管，几乎无胰腺炎；十二指肠胃肠液反流仍可能诱发胆管炎',
      reintervention: '吻合口常避开原发肿瘤段，通畅期更长，再次干预率显著低于 ERCP',
      thresholdAndAccess: '技术门槛极高，高度依赖顶级内镜中心和术者经验，目前主要作为 ERCP 失败后的优选替代',
      whenConsider: '远端胆总管恶性梗阻、ERCP 乳头插管失败（如肿瘤侵犯十二指肠乳头）但十二指肠球部可进镜且胆总管明显扩张时，由顶级内镜中心团队评估。',
      patientReminders: [
        '虽无体外引流袋，但内支架仍有食物残渣/肠液反流引发胆管炎或支架移位风险；',
        '若出现高热寒战、剧烈上腹痛或黑便，急诊接手时务必出示「EUS-CDS 十二指肠胆总管吻合支架」手术记录，避免普通医院误判解剖结构；',
        '并非所有三甲医院都常规开展 EUS-CDS，应急医院需单独绑定具备 EUS-BD 经验的中心。'
      ],
      doctorQuestions: [
        '我的梗阻位置与胆总管内径是否具备做 EUS-CDS 的解剖条件，还是更适合 EUS-HGS 或 PTCD？',
        '万一术后出现支架堵塞或胆管炎，是否必须回原超声内镜中心处理？'
      ]
    },
    {
      key: 'EUS_HGS',
      resourceGroup: 'eus_bd',
      title: 'EUS-BD · EUS-HGS（经胃左肝内胆管吻合）',
      badge: '体内架桥 · 肝门/改道适用',
      subtitle: '超声内镜引导下经胃壁穿刺左肝内胆管（B2/B3 支），“打孔架桥”置入支架',
      pathAndPrinciple: '经口进镜，超声引导下经胃壁穿刺左肝内胆管（B2/B3），直接“打孔架桥”放支架',
      tubeAndQol: '体内引流，无体外挂袋，免除长期带袋痛苦，生活质量明显优于 PTCD',
      bileAndNutrition: '内引流，胆汁直接入胃再入肠，保留正常消化功能，不因丢胆汁消瘦',
      complications: '整体不良事件约 10%–15%（腹腔胆漏、出血、支架向胃腔或肝内移位）；不触碰胰管，几乎无胰腺炎；胃液反流仍可能诱发胆管炎',
      reintervention: '吻合口完全避开胆总管与十二指肠肿瘤区，通畅期长，再次干预率显著低于 ERCP',
      thresholdAndAccess: '技术门槛极高，需左肝内胆管明显扩张且高度依赖顶级超声内镜介入专家经验',
      whenConsider: '肝门部梗阻、十二指肠狭窄无法进镜至球部、或既往胃大部切除/Roux-en-Y 改道术后无法做 ERCP 及 EUS-CDS 时，由顶级内镜中心团队评估。',
      patientReminders: [
        '术后早期需警惕突发剧烈上腹痛、腹肌紧张或发热（防范胆漏或支架向胃内/腹腔移位）；',
        '务必将「EUS-HGS 经胃左肝管支架」规格卡随身或存入本台接手卡，急诊胃镜检查前须告知医生避开吻合支架；',
        '饮食宜温软少渣、少量多餐，减少食物团块阻塞胃-肝吻合口支架。'
      ],
      doctorQuestions: [
        '左肝管扩张程度是否足够安全实施 EUS-HGS，术后若需调架由哪位超声内镜专家团队接手？',
        '饮食和抑酸护胃方面需要配合哪些注意事项以减少胃液反流性胆管炎？'
      ]
    }
  ]

  var METRIC_GROUPS = [
    { key: 'bilirubin_reduction', title: '1. 胆红素减黄核心曲线' },
    { key: 'cholestasis_enzymes', title: '2. 胆汁淤积与肝细胞酶谱' },
    { key: 'drainage_output_patency', title: '3. PTCD/ENBD 引流量与支架通畅度' },
    { key: 'cholangitis_infection', title: '4. 胆管炎红旗体温与炎症指标' },
    { key: 'stool_urine_color', title: '5. 陶土样便与深茶色尿观察' },
    { key: 'pruritus_sleep', title: '6. 胆汁淤积瘙痒与睡眠干扰' },
    { key: 'coagulation_vitk', title: '7. 维生素 K 吸收与凝血安全' },
    { key: 'nutrition_hepatic_synth', title: '8. 肝合成功能与营养储备' },
    { key: 'renal_tumor_markers', title: '9. 肾功水化与肿瘤标志物参考' }
  ]

  var METRIC_DEFS = [
    /* 组 1：胆红素减黄核心曲线 */
    {
      key: 'TBIL',
      title: '血清总胆红素（TBIL）',
      shortTitle: '总胆红素TBIL',
      category: 'bilirubin_reduction',
      unit: 'μmol/L',
      decimals: 1,
      chartMode: 'curve',
      changeMode: 'pct',
      color: '#0f6b63',
      ctcaeTerm: 'Blood bilirubin increased',
      note: '正常 3.4–20.5 μmol/L；引流后通常呈连续减黄下行，若下降停滞或反弹升高需核对引流管/支架通畅度。'
    },
    {
      key: 'DBIL',
      title: '血清直接胆红素（DBIL）',
      shortTitle: '直接胆红素DBIL',
      category: 'bilirubin_reduction',
      unit: 'μmol/L',
      decimals: 1,
      chartMode: 'curve',
      changeMode: 'pct',
      color: '#1f7a8c',
      ctcaeTerm: null,
      note: '正常 0–6.8 μmol/L；胆道梗阻时 DBIL 占 TBIL 比例常 >50%–70%，减黄有效时同步回落。'
    },
    {
      key: 'IBIL',
      title: '血清间接胆红素（IBIL）',
      shortTitle: '间接胆红素IBIL',
      category: 'bilirubin_reduction',
      unit: 'μmol/L',
      decimals: 1,
      chartMode: 'curve',
      changeMode: 'abs',
      color: '#3b8ea5',
      ctcaeTerm: null,
      note: '正常 1.7–13.7 μmol/L；辅助比对总胆红素构成与肝细胞摄取代谢状态。'
    },

    /* 组 2：胆汁淤积与肝细胞酶谱 */
    {
      key: 'ALP',
      title: '碱性磷酸酶（ALP）',
      shortTitle: '碱性磷酸酶ALP',
      category: 'cholestasis_enzymes',
      unit: 'U/L',
      decimals: 0,
      chartMode: 'curve',
      changeMode: 'pct',
      color: '#b7791f',
      ctcaeTerm: 'Alkaline phosphatase increased',
      note: '正常 45–125 U/L；胆汁淤积标志酶，胆管减压后往往较 TBIL 更慢回落。'
    },
    {
      key: 'GGT',
      title: 'γ-谷氨酰转肽酶（GGT）',
      shortTitle: 'γ-GT / GGT',
      category: 'cholestasis_enzymes',
      unit: 'U/L',
      decimals: 0,
      chartMode: 'curve',
      changeMode: 'pct',
      color: '#c05621',
      ctcaeTerm: 'GGT increased',
      note: '正常 10–60 U/L；胆道上皮受压及胆汁淤积敏感指标，与 ALP 协同观察引流后胆道通畅趋势。'
    },
    {
      key: 'ALT',
      title: '丙氨酸氨基转移酶（ALT）',
      shortTitle: '谷丙转氨酶ALT',
      category: 'cholestasis_enzymes',
      unit: 'U/L',
      decimals: 0,
      chartMode: 'curve',
      changeMode: 'pct',
      color: '#2b6cb0',
      ctcaeTerm: 'Alanine aminotransferase increased',
      note: '正常 7–40 U/L；反映胆道高压伴发的肝细胞损伤及引流减压后肝功修复情况。'
    },
    {
      key: 'AST',
      title: '天冬氨酸氨基转移酶（AST）',
      shortTitle: '谷草转氨酶AST',
      category: 'cholestasis_enzymes',
      unit: 'U/L',
      decimals: 0,
      chartMode: 'curve',
      changeMode: 'pct',
      color: '#4c51bf',
      ctcaeTerm: 'Aspartate aminotransferase increased',
      note: '正常 13–35 U/L；与 ALT 一同观察肝细胞急性受累变化。'
    },

    /* 组 3：PTCD/ENBD 引流量与支架通畅度 */
    {
      key: 'BILE_DAILY_ML',
      title: 'PTCD/ENBD 每日胆汁引流量',
      shortTitle: '每日胆汁引流量',
      category: 'drainage_output_patency',
      unit: 'mL/d',
      decimals: 0,
      chartMode: 'curve',
      changeMode: 'abs',
      color: '#0d9488',
      ctcaeTerm: null,
      note: '外引流期间通常 300–800 mL/d；若短时间内骤降至 <100 mL/d 或中断需核查导管堵塞、折弯或脱出；转体内支架后停测。'
    },
    {
      key: 'DRAIN_PATENCY_GRADE',
      title: '引流与支架通畅度分级（0–3 级）',
      shortTitle: '引流通畅分级',
      category: 'drainage_output_patency',
      unit: '级',
      decimals: 0,
      chartMode: 'dots',
      discrete: true,
      changeMode: 'abs',
      color: '#059669',
      ctcaeTerm: null,
      note: '离散散点（0–3 级）：0=阻塞/无引流中断 · 1=引流骤减伴絮状堵管或黄疸反弹 · 2=部分通畅流速偏慢 · 3=引流/支架通畅减黄稳定。'
    },
    {
      key: 'TUBE_EXTERNAL_LEN',
      title: '引流管体外外露长度（防脱管核对）',
      shortTitle: '导管外露长度',
      category: 'drainage_output_patency',
      unit: 'cm',
      decimals: 1,
      chartMode: 'curve',
      changeMode: 'abs',
      color: '#475569',
      ctcaeTerm: null,
      note: '出院时记录皮肤出口处固定刻度，每日核对是否外滑 >2 cm（警惕脱管移位）。'
    },

    /* 组 4：胆管炎红旗体温与炎症指标 */
    {
      key: 'BODY_TEMP',
      title: '最高体温（Charcot 红旗项）',
      shortTitle: '最高体温',
      category: 'cholangitis_infection',
      unit: '℃',
      decimals: 1,
      chartMode: 'curve',
      changeMode: 'abs',
      color: '#dc2626',
      ctcaeTerm: 'Fever',
      note: '正常 36.0–37.2 ℃；≥38.0 ℃ 伴寒战、右上腹痛及黄疸加深为 Charcot 三联征急诊红旗，需立即急诊。'
    },
    {
      key: 'WBC',
      title: '外周血白细胞计数（WBC）',
      shortTitle: '白细胞WBC',
      category: 'cholangitis_infection',
      unit: '×10⁹/L',
      decimals: 2,
      chartMode: 'curve',
      changeMode: 'pct',
      color: '#9c4221',
      ctcaeTerm: 'Leukocytosis',
      note: '正常 3.50–9.50 ×10⁹/L；胆道感染时明显升高，抗感染及引流减压后逐步恢复。'
    },
    {
      key: 'CRP',
      title: 'C-反应蛋白（CRP）',
      shortTitle: 'CRP',
      category: 'cholangitis_infection',
      unit: 'mg/L',
      decimals: 1,
      chartMode: 'curve',
      changeMode: 'pct',
      color: '#e53e3e',
      ctcaeTerm: null,
      note: '正常 0–8.0 mg/L；急性胆管炎窗口显著升高，退热通畅后迅速回落。'
    },
    {
      key: 'PCT',
      title: '降钙素原（PCT）',
      shortTitle: '降钙素原PCT',
      category: 'cholangitis_infection',
      unit: 'ng/mL',
      decimals: 2,
      chartMode: 'curve',
      changeMode: 'pct',
      color: '#b91c1c',
      ctcaeTerm: null,
      note: '正常 <0.50 ng/mL；≥0.50 ng/mL 提示细菌性胆道感染风险升高，≥2.0 警惕胆源性脓毒症。'
    },

    /* 组 5：陶土样便与深茶色尿观察 */
    {
      key: 'STOOL_URINE_COLOR_GRADE',
      title: '陶土样便与深茶尿分级（0–3 级）',
      shortTitle: '陶土便/尿色分级',
      category: 'stool_urine_color',
      unit: '级',
      decimals: 0,
      chartMode: 'dots',
      discrete: true,
      changeMode: 'abs',
      color: '#975a16',
      ctcaeTerm: null,
      note: '离散散点（0–3 级）：0=正常黄褐便/淡黄尿 · 1=便色偏浅/尿色偏黄 · 2=明显浅黄白陶土便/浓茶尿 · 3=完全灰白陶土便/酱油样深茶尿。'
    },

    /* 组 6：胆汁淤积瘙痒与睡眠干扰 */
    {
      key: 'PRURITUS_VAS',
      title: '胆汁淤积皮肤瘙痒 VAS 自评（0–10 分）',
      shortTitle: '瘙痒VAS评分',
      category: 'pruritus_sleep',
      unit: '分',
      decimals: 1,
      chartMode: 'curve',
      changeMode: 'abs',
      color: '#805ad5',
      ctcaeTerm: 'Pruritus',
      note: '0 分无痒，10 分难以忍受；随着胆道减压及胆汁酸回落，瘙痒评分同步下降。'
    },
    {
      key: 'PRURITUS_SLEEP_GRADE',
      title: '瘙痒与夜间睡眠干扰分级（0–3 级）',
      shortTitle: '瘙痒睡眠分级',
      category: 'pruritus_sleep',
      unit: '级',
      decimals: 0,
      chartMode: 'dots',
      discrete: true,
      changeMode: 'abs',
      color: '#6b4c9a',
      ctcaeTerm: 'Pruritus',
      note: '离散散点（0–3 级）：0=无瘙痒安睡 · 1=轻度偶发不影响入睡 · 2=中度夜间抓痕醒转 · 3=重度顽固瘙痒彻夜难眠。'
    },

    /* 组 7：维生素 K 吸收与凝血安全 */
    {
      key: 'INR_VALUE',
      title: '凝血酶原时间国际标准化比值（INR）',
      shortTitle: 'INR比值',
      category: 'coagulation_vitk',
      unit: '比值',
      decimals: 2,
      chartMode: 'curve',
      changeMode: 'abs',
      color: '#2c7a7b',
      ctcaeTerm: 'INR increased',
      note: '正常 0.85–1.15；梗阻期间脂溶性维生素 K 吸收受阻可致 INR 升高，PTCD/ERCP 操作前须复核凝血窗。'
    },
    {
      key: 'PT_SEC',
      title: '凝血酶原时间（PT）',
      shortTitle: '凝血酶原PT',
      category: 'coagulation_vitk',
      unit: 's',
      decimals: 1,
      chartMode: 'curve',
      changeMode: 'abs',
      color: '#319795',
      ctcaeTerm: null,
      note: '正常 10.0–14.0 s；肌注或静滴维生素 K1 及胆道通畅后逐步恢复正常。'
    },

    /* 组 8：肝合成功能与营养储备 */
    {
      key: 'ALBUMIN',
      title: '血清白蛋白（ALB）',
      shortTitle: '白蛋白ALB',
      category: 'nutrition_hepatic_synth',
      unit: 'g/L',
      decimals: 1,
      chartMode: 'curve',
      changeMode: 'abs',
      color: '#2f855a',
      ctcaeTerm: 'Hypoalbuminemia',
      note: '正常 40.0–55.0 g/L；黄疸减退与消化吸收改善后白蛋白逐步回升。'
    },
    {
      key: 'BODY_WEIGHT',
      title: '体重变化监测',
      shortTitle: '体重',
      category: 'nutrition_hepatic_synth',
      unit: 'kg',
      decimals: 1,
      chartMode: 'curve',
      changeMode: 'abs',
      color: '#38a169',
      ctcaeTerm: 'Weight loss',
      note: '胆道引流恢复脂肪乳化吸收后配合营养支持监测体重企稳与恢复情况。'
    },

    /* 组 9：肾功水化与肿瘤标志物参考 */
    {
      key: 'SERUM_CREATININE',
      title: '血清肌酐（SCr）',
      shortTitle: '血清肌酐SCr',
      category: 'renal_tumor_markers',
      unit: 'μmol/L',
      decimals: 1,
      chartMode: 'curve',
      changeMode: 'pct',
      color: '#2b6cb0',
      ctcaeTerm: 'Creatinine increased',
      note: '正常 44–106 μmol/L；重度高胆红素血症或外引流胆汁大量丢失期需关注水电解质与肾功平衡。'
    },
    {
      key: 'CA19_9',
      title: '糖类抗原 CA19-9（减黄前后比对）',
      shortTitle: 'CA19-9',
      category: 'renal_tumor_markers',
      unit: 'U/mL',
      decimals: 1,
      chartMode: 'curve',
      changeMode: 'pct',
      color: '#7c3aed',
      ctcaeTerm: null,
      note: '正常 <37.0 U/mL；胆道梗阻与胆管炎本身可致 CA19-9 假性显著升高，需在 TBIL 减黄正常后复测比对。'
    }
  ]

  function buildSeries(dates, phases, org, map) {
    var out = []
    var defMap = {}
    for (var i = 0; i < METRIC_DEFS.length; i++) defMap[METRIC_DEFS[i].key] = METRIC_DEFS[i]
    Object.keys(map).forEach(function (k) {
      var spec = map[k]
      var def = defMap[k] || {}
      for (var j = 0; j < dates.length; j++) {
        if (spec.vals[j] == null) continue
        out.push({
          metricKey: k,
          date: dates[j],
          carePhase: phases[j],
          value: spec.vals[j],
          unit: def.unit || '',
          refLow: spec.refLow != null ? spec.refLow : null,
          refHigh: spec.refHigh != null ? spec.refHigh : null,
          method: spec.method || '标准检验/患者自录',
          org: org,
          note: (spec.notes && spec.notes[j]) || ''
        })
      }
    })
    return out
  }

  var DATES_A = ['2026-07-02', '2026-07-16', '2026-08-06', '2026-09-18', '2026-11-20']
  var PHASES_A = ['梗阻初诊与 PTCD 置管基线', 'PTCD 减黄第2周', '第5周堵管发热冲洗窗口', '拔除 PTCD 转双塑料支架 PS', '支架置入满2月减黄达标']

  var DATES_B = ['2026-07-18', '2026-08-01', '2026-08-25', '2026-10-12', '2026-11-22']
  var PHASES_B = ['胰头梗阻初诊 + ENBD 过渡', 'SEMS 金属支架置入第10天', '减黄第5周（瘙痒缓解）', '满3月支架通畅维持', '满4月减黄完全达标']

  var TRIAL_SAMPLES = [
    {
      nctId: 'NCT04390269',
      recordId: 'CTGOV:NCT04390269',
      title: '超声内镜引导胆道引流（EUS-BD）对比常规 ERCP/PTCD 用于恶性远端胆道梗阻减黄随机对照研究（ELEMENT）',
      fullTitle: 'Endoscopic Ultrasound-Guided Biliary Drainage (EUS-BD) Versus Endoscopic Retrograde Cholangiopancreatography (ERCP) / PTCD for Malignant Distal Biliary Obstruction',
      conditions: ['Malignant Biliary Obstruction', 'Obstructive Jaundice', 'Distal Common Bile Duct Stricture'],
      interventions: ['EUS-Guided Choledochoduodenostomy With LAMS', 'ERCP SEMS or PTCD Drainage'],
      studyType: 'INTERVENTIONAL',
      phase: 'PHASE3',
      overallStatus: 'COMPLETED（登记状态，未核实）',
      hasChinaSite: false,
      healthyVolunteers: false,
      isBiliaryObsSpecific: true,
      url: 'https://clinicaltrials.gov/study/NCT04390269',
      summary: '针对不可切除或临界可切除恶性远端胆道梗阻患者，评估 EUS-BD 对比 ERCP/PTCD 的减黄成功率、支架 1 年通畅率及胆管炎再干预率。'
    },
    {
      nctId: 'NCT03200912',
      recordId: 'CTGOV:NCT03200912',
      title: '胆道腔内射频消融（Endobiliary RFA）联合自膨式金属支架（SEMS）对比单用 SEMS 延长恶性胆道梗阻通畅期研究',
      fullTitle: 'Endobiliary Radiofrequency Ablation Plus Self-Expandable Metal Stent Versus SEMS Alone in Unresectable Malignant Biliary Obstruction',
      conditions: ['Malignant Biliary Obstruction', 'Cholangiocarcinoma', 'Biliary Stent Patency'],
      interventions: ['Endobiliary RFA + Uncovered/Covered SEMS', 'SEMS Alone'],
      studyType: 'INTERVENTIONAL',
      phase: 'PHASE3',
      overallStatus: 'COMPLETED（登记状态，未核实）',
      hasChinaSite: true,
      healthyVolunteers: false,
      isBiliaryObsSpecific: true,
      url: 'https://clinicaltrials.gov/study/NCT03200912',
      summary: '评价 ERCP 或 PTCD 路径下胆道腔内射频消融联合金属支架置入对肝门部及远端恶性胆道梗阻患者支架通畅期与总胆红素（TBIL）下降维持时间的影响。'
    },
    {
      nctId: 'NCT04145219',
      recordId: 'CTGOV:NCT04145219',
      title: '碘-125（125I）放射性粒子胆道支架对比常规 SEMS 用于肝门部恶性梗阻性黄疸（Bismuth II–IV 型）多中心研究',
      fullTitle: 'Percutaneous Transhepatic Insertion of 125I Seed-Loaded Biliary Stent Versus Conventional SEMS for Hilar Malignant Biliary Obstruction',
      conditions: ['Hilar Biliary Obstruction', 'Obstructive Jaundice', 'Percutaneous Transhepatic Cholangial Drainage (PTCD)'],
      interventions: ['PTCD + 125I Seed-Loaded Biliary Stent', 'Conventional SEMS'],
      studyType: 'INTERVENTIONAL',
      phase: 'PHASE3',
      overallStatus: 'RECRUITING（登记状态，未核实）',
      hasChinaSite: true,
      healthyVolunteers: false,
      isBiliaryObsSpecific: true,
      url: 'https://clinicaltrials.gov/study/NCT04145219',
      summary: '国内多中心研究，评估经皮肝穿刺（PTCD）置入携 125I 粒子胆道支架在延长支架通畅期、减少再梗阻及胆管炎复发方面的临床获益。'
    },
    {
      nctId: 'NCT03138915',
      recordId: 'CTGOV:NCT03138915',
      title: '全覆膜自膨式金属支架（FCSEMS）对比多根塑料支架（MPS）用于良性胆道狭窄内镜减黄与再狭窄随访研究',
      fullTitle: 'Fully Covered Self-Expandable Metal Stent Versus Multiple Plastic Stents for Benign Biliary Strictures: Long-Term Patency and Cholangitis Study',
      conditions: ['Benign Biliary Stricture', 'Obstructive Jaundice', 'Biliary Stent Replacement'],
      interventions: ['Fully Covered SEMS (6-12 Months)', 'Multiple Plastic Stents Exchange Q3M'],
      studyType: 'INTERVENTIONAL',
      phase: 'PHASE3',
      overallStatus: 'ACTIVE_NOT_RECRUITING（登记状态，未核实）',
      hasChinaSite: false,
      healthyVolunteers: false,
      isBiliaryObsSpecific: true,
      url: 'https://clinicaltrials.gov/study/NCT03138915',
      summary: '对比全覆膜金属支架与每 3 个月更换多根塑料支架在胆管炎控制、ERCP 操作次数与 24 个月无复发通畅率上的差异。'
    },
    {
      nctId: 'NCT04950127',
      recordId: 'CTGOV:NCT04950127',
      title: '口服回肠胆汁酸转运体（IBAT）抑制剂治疗胆汁淤积性黄疸伴中重度皮肤瘙痒与睡眠障碍 II 期研究（GLIMMER）',
      fullTitle: 'Phase II Study of an Oral Ileal Bile Acid Transporter (IBAT) Inhibitor for Cholestatic Pruritus and Sleep Disturbance',
      conditions: ['Cholestatic Pruritus', 'Obstructive Jaundice', 'Sleep Disturbance Due to Pruritus'],
      interventions: ['Oral IBAT Inhibitor QD/BID', 'Placebo'],
      studyType: 'INTERVENTIONAL',
      phase: 'PHASE2',
      overallStatus: 'COMPLETED（登记状态，未核实）',
      hasChinaSite: true,
      healthyVolunteers: false,
      isBiliaryObsSpecific: true,
      url: 'https://clinicaltrials.gov/study/NCT04950127',
      summary: '采用每日瘙痒 VAS 评分与睡眠干扰分级追踪难治性胆汁淤积性皮肤瘙痒患者用药后的瘙痒缓解与夜间睡眠改善。'
    },
    {
      nctId: 'NCT03673865',
      recordId: 'CTGOV:NCT03673865',
      title: '急性梗阻性胆管炎（Charcot 三联征 / Reynolds 五联征）早期 ENBD/ERCP 减压时机与抗生素疗程前瞻观察队列',
      fullTitle: 'Prospective Registry of Early Endoscopic/Percutaneous Biliary Decompression and Antibiotic Duration in Acute Cholangitis With Charcot Triad',
      conditions: ['Acute Cholangitis', 'Charcot Triad', 'Biliary Obstruction', 'ENBD / PTCD'],
      interventions: ['Urgent Biliary Decompression (<24h ENBD/PTCD) + Targeted Antibiotics'],
      studyType: 'OBSERVATIONAL',
      phase: 'PROSPECTIVE',
      overallStatus: 'RECRUITING（登记状态，未核实）',
      hasChinaSite: true,
      healthyVolunteers: false,
      isBiliaryObsSpecific: true,
      url: 'https://clinicaltrials.gov/study/NCT03673865',
      summary: '前瞻性记录伴发热寒战黄疸（Charcot 征）患者 24 小时内急诊 ENBD/PTCD 引流减压与降钙素原（PCT）/TBIL 恢复曲线。'
    }
  ]

  var profiles = [
    {
      id: 'profile-a',
      name: '吴振华（模拟档案 A）',
      ageYears: 64,
      tag: '64岁男 · 肝门部胆管狭窄（Bismuth IIIa）· PTCD外引流减黄→8.5Fr双塑料支架替换随访',
      headline: '肝门部胆管狭窄伴梗阻性黄疸（初诊 TBIL 342.0 μmol/L、灰白陶土便、3 级顽固瘙痒）；经右侧 PTCD 外引流减黄 10 周（期间经历第 5 周絮状堵管伴发热 38.4℃ 冲洗抗感染化险为夷），于 2026-09-18 顺利经 ERCP 置入双枚 8.5Fr 塑料支架并拔除体外引流管，目前 TBIL 降至 24.8 μmol/L，进入支架 90 天通畅期复评窗口。',
      anchorDate: '2026-07-02',
      anchorLabel: 'PTCD 经皮肝穿刺外引流置管起点',
      actionPlan: '【主诊医生原话照录】1）两枚 8.5Fr 塑料胆道支架置入于 2026-09-18，预期通畅评估周期为 90 天，请于 2026-12-15 前后返院复查肝功与上腹部超声评估支架更换；2）居家继续观察大便颜色与皮肤巩膜黄染变化；3）若突发体温 ≥38.0℃ 伴寒战、右上腹剧痛或再次出现浓茶尿/陶土便（Charcot 征预警），立即前往急诊科或拨打 120。',
      dashKeys: ['TBIL', 'BILE_DAILY_ML', 'STOOL_URINE_COLOR_GRADE', 'DRAIN_PATENCY_GRADE'],
      isDemo: true,
      biliaryRecord: {
        specimenDate: '2026-07-02',
        obstructionSiteText: '肝门部胆管汇合部及右前/右后叶二级胆管开口狭窄（MRCP 提示 Bismuth-Corlette IIIa 型胆管受累征象），肝内胆管呈枯枝状明显扩张（左肝管内径 9.4 mm，右肝管 8.8 mm）',
        etiologyVerbatimText: '肝门部胆管良/恶性待定狭窄伴重度梗阻性黄疸（初诊 TBIL 342.0 μmol/L，INR 1.48，伴胆汁淤积性瘙痒及陶土样便）',
        subtypeLabel: '肝门部梗阻 Bismuth IIIa（PTCD 外引流减黄 → 双塑料支架 PS）',
        drainageModeText: '阶段一（07-02 至 09-17）：超声引导右侧 PTCD 8.5Fr 内外引流管外引流减黄；阶段二（09-18 至今）：ERCP 置入左右肝管双枚 8.5Fr×12 cm 胆道塑料支架（PS），体外 PTCD 管夹闭造影通畅后拔除',
        imagingMrcpText: '2026-07-02 MRCP 示肝门部胆总管上段截断，肝内胆管明显扩张，胆囊空虚；09-18 ERCP 造影见肝内胆管扩张较前显著回缩，双支架引流造影剂排空顺畅',
        cholangitisHistText: '2026-08-06 曾因 PTCD 管内胆泥絮状阻塞出现一过性胆管炎（T 38.4℃、寒战、引流量骤降至 110 mL/d），急诊生理盐水低压冲洗疏通并予头孢哌酮舒巴坦静脉抗感染 5 天后热退通畅，胆汁培养示大肠埃希菌（敏感）',
        oncologyPlanText: '胆红素已降至 24.8 μmol/L 且白蛋白回升至 41.2 g/L，待 12 月支架换管时复取胆管刷检/活检并联合肝胆外科评估后续精准方案',
        stentPlanText: '双枚 8.5Fr×12 cm 胆道塑料支架（PS），预期通畅期 90 天，计划复查/更换日期：2026-12-17',
        diagnosisOrg: '示范肝胆中心 · 介入放射科与消化内镜中心',
        reportRef: 'MRCP-2026-0702-01 / ERCP-2026-0918-04'
      },
      imagingDrainAssessments: [
        { assessedOn: '2026-07-02', timepointLabel: 'PTCD 置管基线', tbilUmol: 342.0, dbilUmol: 256.4, bileDailyMl: 520, drainPatencyGrade: 2, stoolUrineColorGrade: 3, imagingNoteVerbatim: 'MRCP 肝门部 Bismuth IIIa 截断，肝内胆管扩张 9.4 mm', reportNoteVerbatim: '超声引导右肝管 PTCD 8.5Fr 置管成功，引出深绿墨汁样粘稠胆汁', labOrg: '示范肝胆中心介入科' },
        { assessedOn: '2026-07-16', timepointLabel: '外引流第2周', tbilUmol: 168.5, dbilUmol: 122.0, bileDailyMl: 640, drainPatencyGrade: 3, stoolUrineColorGrade: 1, imagingNoteVerbatim: '肝内胆管扩张回缩至 5.2 mm', reportNoteVerbatim: 'PTCD 引流液转为金黄清亮，每日 640 mL，减黄斜率理想', labOrg: '示范肝胆中心' },
        { assessedOn: '2026-08-06', timepointLabel: '堵管发热预警窗口', tbilUmol: 184.2, dbilUmol: 136.8, bileDailyMl: 110, drainPatencyGrade: 1, stoolUrineColorGrade: 2, imagingNoteVerbatim: '急诊床旁超声未见肝脓肿，考虑管腔胆泥絮状半堵塞', reportNoteVerbatim: '急诊生理盐水脉冲冲洗排出絮状胆泥后引流恢复至 580 mL/d，抗感染 5 天平稳', labOrg: '示范肝胆中心急诊' },
        { assessedOn: '2026-09-18', timepointLabel: 'ERCP 转双塑料支架', tbilUmol: 42.6, dbilUmol: 26.5, bileDailyMl: null, drainPatencyGrade: 3, stoolUrineColorGrade: 0, imagingNoteVerbatim: 'ERCP 置入左右肝管双枚 8.5Fr 塑料支架，拔除体外 PTCD', reportNoteVerbatim: '造影剂 10 分钟内排空入十二指肠，大便完全转为正常黄褐色', labOrg: '示范肝胆中心消化内镜室' },
        { assessedOn: '2026-11-20', timepointLabel: '支架满2月随访', tbilUmol: 24.8, dbilUmol: 14.2, bileDailyMl: null, drainPatencyGrade: 3, stoolUrineColorGrade: 0, imagingNoteVerbatim: '腹部超声示肝内胆管无扩张，双支架在位通畅', reportNoteVerbatim: '胆红素接近正常，CA19-9 由 480 回落至 52.0 U/mL，白蛋白 41.2 g/L', labOrg: '示范肝胆中心' }
      ],
      treatments: [
        {
          courseKind: 'ptcd_external_drain',
          title: 'PTCD 经皮肝穿刺外引流 8.5Fr',
          regimenText: '超声引导右侧经皮肝穿刺置入 8.5Fr 猪尾型外引流管持续减黄，体外保留刻度 18.0 cm 并佩戴无菌抗返流引流袋',
          startDate: '2026-07-02',
          endDate: '2026-09-17',
          stentCount: 1,
          cycleCount: 1,
          cumulativeNote: '稳定期日引流胆汁 520–640 mL；减黄幅度达 87%',
          statusText: '拔管转支架',
          org: '示范肝胆中心介入科'
        },
        {
          courseKind: 'cholangitis_anti_infect',
          title: '第5周堵管胆管炎冲洗 + 抗感染',
          regimenText: '因絮状胆泥致引流骤降至 110 mL/d 伴 T 38.4℃/寒战，急诊行 PTCD 管低压生理盐水冲洗疏通 + 静脉头孢哌酮舒巴坦抗感染 5 天',
          startDate: '2026-08-06',
          endDate: '2026-08-11',
          stentCount: 0,
          cycleCount: 1,
          cumulativeNote: '48 小时热退，WBC 与 PCT 恢复正常',
          statusText: '已完成',
          org: '示范肝胆中心急诊与肝胆科'
        },
        {
          courseKind: 'ercp_plastic_stent',
          title: 'ERCP 双枚 8.5Fr 塑料支架置入（PS）',
          regimenText: '经内镜逆行胰胆管造影向左右肝管各置入 1 枚 8.5Fr×12 cm 胆道塑料支架，拔除体外 PTCD 引流管转为体内通畅引流',
          startDate: '2026-09-18',
          endDate: null,
          stentCount: 2,
          cycleCount: 1,
          cumulativeNote: '预期通畅期 90 天（计划 2026-12-17 复评更换）',
          statusText: '进行中',
          org: '示范肝胆中心消化内镜中心'
        }
      ],
      labs: buildSeries(DATES_A, PHASES_A, '示范肝胆中心检验科/患者自录', {
        TBIL: { vals: [342.0, 168.5, 184.2, 42.6, 24.8], refLow: 3.4, refHigh: 20.5, method: '重氮法肝功', notes: ['重度梗阻性黄疸基线', 'PTCD减黄第2周下降50%', '堵管一过性小幅反弹', '转双塑料支架持续减黄', '接近正常基线'] },
        DBIL: { vals: [256.4, 122.0, 136.8, 26.5, 14.2], refLow: 0, refHigh: 6.8, method: '重氮法肝功' },
        IBIL: { vals: [85.6, 46.5, 47.4, 16.1, 10.6], refLow: 1.7, refHigh: 13.7, method: '重氮法肝功' },
        ALP: { vals: [685, 420, 465, 196, 118], refLow: 45, refHigh: 125, method: '速率法肝功' },
        GGT: { vals: [812, 468, 510, 188, 76], refLow: 10, refHigh: 60, method: '速率法肝功' },
        ALT: { vals: [148, 86, 112, 42, 28], refLow: 7, refHigh: 40, method: '速率法肝功' },
        AST: { vals: [132, 74, 98, 38, 25], refLow: 13, refHigh: 35, method: '速率法肝功' },
        BILE_DAILY_ML: { vals: [520, 640, 110, null, null], refLow: 300, refHigh: 800, method: 'PTCD 引流袋每日定量', notes: ['初置管墨绿色520 mL', '金黄清亮640 mL顺畅', '絮状堵管骤降至110 mL！', null, null] },
        DRAIN_PATENCY_GRADE: { vals: [2, 3, 1, 3, 3], refLow: 3, refHigh: 3, method: '引流/支架通畅分级', notes: ['2级 刚置管待疏通', '3级 外引流通畅', '1级 絮状半堵塞伴发热', '3级 双PS支架通畅', '3级 持续通畅'] },
        TUBE_EXTERNAL_LEN: { vals: [18.0, 18.0, 18.2, null, null], refLow: 17.0, refHigh: 19.0, method: '体外固定刻度尺', notes: ['出院固定18.0 cm', '无移位', '无脱管', null, null] },
        BODY_TEMP: { vals: [36.8, 36.6, 38.4, 36.5, 36.5], refLow: 36.0, refHigh: 37.2, method: '腋温自测', notes: ['无发热', '平稳', '≥38.0℃ 伴寒战触发Charcot红旗', '平稳', '平稳'] },
        WBC: { vals: [7.80, 6.90, 12.60, 6.20, 5.80], refLow: 3.50, refHigh: 9.50, method: '血常规' },
        CRP: { vals: [18.5, 9.2, 48.2, 5.4, 3.1], refLow: 0, refHigh: 8.0, method: '免疫比浊法' },
        PCT: { vals: [0.18, 0.08, 0.85, 0.05, 0.04], refLow: 0, refHigh: 0.50, method: '化学发光法' },
        STOOL_URINE_COLOR_GRADE: { vals: [3, 1, 2, 0, 0], refLow: 0, refHigh: 0, method: '患者便尿比色自评', notes: ['3级 灰白陶土便+酱油浓茶尿', '1级 尿色转浅黄', '2级 堵管当日尿色又加深', '0级 支架入肠恢复正常黄褐便', '0级 便尿完全正常'] },
        PRURITUS_VAS: { vals: [8.0, 3.0, 4.5, 1.0, 0.0], refLow: 0, refHigh: 2.0, method: 'VAS 0–10自评' },
        PRURITUS_SLEEP_GRADE: { vals: [3, 1, 2, 0, 0], refLow: 0, refHigh: 0, method: '瘙痒睡眠分级', notes: ['3级 彻夜难眠抓破皮', '1级 偶痒可入睡', '2级 堵管日轻度返痒', '0级 无瘙痒安睡', '0级 安睡'] },
        INR_VALUE: { vals: [1.48, 1.12, 1.14, 1.02, 0.98], refLow: 0.85, refHigh: 1.15, method: '凝血四项', notes: ['VitK吸收障碍致1.48，补VitK1后置管', '恢复正常', '平稳', '正常', '正常'] },
        PT_SEC: { vals: [16.8, 12.6, 12.8, 11.4, 11.1], refLow: 10.0, refHigh: 14.0, method: '凝血四项' },
        ALBUMIN: { vals: [31.5, 34.0, 33.6, 38.2, 41.2], refLow: 40.0, refHigh: 55.0, method: '生化肝功' },
        BODY_WEIGHT: { vals: [59.0, 58.6, 58.2, 60.4, 62.1], refLow: 55.0, refHigh: 75.0, method: '晨起空腹称重' },
        SERUM_CREATININE: { vals: [104.0, 92.0, 96.0, 82.0, 78.0], refLow: 44, refHigh: 106, method: '生化肾功' },
        CA19_9: { vals: [480.0, 210.0, 240.0, 86.0, 52.0], refLow: 0, refHigh: 37.0, method: '电化学发光法', notes: ['重度梗阻期假性明显升高', '随减黄回落', '随炎性反应小幅波动', '明显回落', '减黄后复核52.0'] }
      }),
      drainOutputLogs: [
        { loggedOn: '2026-07-02', drainRoute: '右侧 PTCD 8.5Fr 外引流', bileDailyMl: 520, bileColorText: '深绿墨汁样', drainPatencyGrade: 2, tubeExternalLenCm: 18.0, flushActionNote: '置管首日妥善固定，嘱保持引流袋低于肝穿刺口平面', dressingSkinNote: '穿刺口敷料干洁，无胆汁渗漏', org: '示范肝胆中心介入科' },
        { loggedOn: '2026-07-16', drainRoute: '右侧 PTCD 8.5Fr 外引流', bileDailyMl: 640, bileColorText: '金黄清亮', drainPatencyGrade: 3, tubeExternalLenCm: 18.0, flushActionNote: '保持引流袋低于肝穿刺口平面，每周回院由介入护理团队低压维护（严禁居家自行高压推注冲管或夹管）', dressingSkinNote: '皮肤无红肿刺激，每 3 天换药一次', org: '示范肝胆中心介入护理门诊' },
        { loggedOn: '2026-08-06', drainRoute: '右侧 PTCD 8.5Fr 外引流', bileDailyMl: 110, bileColorText: '浑浊带絮状胆泥', drainPatencyGrade: 1, tubeExternalLenCm: 18.2, flushActionNote: '引流骤减伴寒战发热 38.4℃，急诊冲出絮状堵管物后通畅恢复 580 mL/d', dressingSkinNote: '冲管后敷料干洁', org: '示范肝胆中心急诊' }
      ],
      cholangitisRedflagLogs: [
        { loggedOn: '2026-08-06', bodyTempC: 38.4, chillsRigorFlag: true, ruqPainFlag: true, wbcVal: 12.60, crpVal: 48.2, pctVal: 0.85, sbpMmhg: 118, mentalStatusNote: '神志清醒，寒战明显，右上腹持续闷胀痛（符合 Charcot 三联征预警，无低血压休克或意识障碍）', redflagActionNote: '即刻急诊就诊：留取血/胆汁培养，低压生理盐水疏通 PTCD 管并予头孢哌酮舒巴坦静脉抗感染 5 天后恢复', org: '示范肝胆中心急诊科' },
        { loggedOn: '2026-11-20', bodyTempC: 36.5, chillsRigorFlag: false, ruqPainFlag: false, wbcVal: 5.80, crpVal: 3.1, pctVal: 0.04, sbpMmhg: 124, mentalStatusNote: '清醒平稳，无腹痛寒战', redflagActionNote: '无 Charcot/Reynolds 红旗体征，继续常规随访', org: '示范肝胆中心门诊' }
      ],
      stentRegistryLogs: [
        { placedOn: '2026-09-18', stentType: '塑料支架 PS（双枚）', stentSpecText: '左右肝管双枚 8.5Fr × 12 cm 圣诞树/直型胆道塑料支架', expectedPatencyDays: 90, plannedReviewOn: '2026-12-17', drainPatencyGrade: 3, removalExchangeNote: '塑料支架预期通畅 90 天，计划于 2026-12-15 前后返院评估择期 ERCP 更换支架与活检复核', org: '示范肝胆中心消化内镜室' }
      ],
      symptomNutritionLogs: [
        { loggedOn: '2026-07-02', stoolUrineColorGrade: 3, pruritusSleepGrade: 3, pruritusVas: 8.0, bodyWeightKg: 59.0, vitkInrNote: '初诊 INR 1.48，术前连续 3 天补充维生素 K1 10 mg 肌注降至 1.12 安全置管', nutritionCareNote: '低脂高蛋白温软饮食，PTCD 外引流期适量补充淡盐水及口服补液盐', note: '基线记录' },
        { loggedOn: '2026-11-20', stoolUrineColorGrade: 0, pruritusSleepGrade: 0, pruritusVas: 0.0, bodyWeightKg: 62.1, vitkInrNote: 'INR 0.98 稳定在正常窗', nutritionCareNote: '双支架入肠后脂肪吸收恢复，大便转为正常黄褐色，体重回升至 62.1 kg', note: '减黄达标随访' }
      ],
      meds: [
        { name: '熊去氧胆酸胶囊（UDCA）', schedule: '250 mg 口服 tid 随餐（辅助利胆防胆泥淤积）', since: '2026-09-18', note: '保持支架通畅期间规律随餐口服' },
        { name: '多酶片 / 胰酶肠溶胶囊', schedule: '随餐吞服（改善脂类与蛋白吸收）', since: '2026-07-10', note: '大便恢复成形黄褐后按医嘱维持' }
      ],
      visitPrep: [
        { kind: 'question', content: '双枚 8.5Fr 塑料支架置入于 2026-09-18，12 月中旬即满 90 天通畅评估窗，是否安排在 12 月第 3 周行 ERCP 换架并复取肝门部胆管刷检病理？', sourceRef: '支架台账 90 天到期窗口', selectedForExport: true, addedOn: '2026-11-24' },
        { kind: 'checklist', content: '携带 7 月初至 11 月末 5 次 TBIL/DBIL/ALP/GGT 化验单、09-18 ERCP 支架规格记录单与最近一次 CA19-9 复查结果', sourceRef: '复诊必带资料', selectedForExport: true, addedOn: '2026-11-24' }
      ],
      feelings: [
        { kind: 'drain_burden', notedOn: '2026-08-07', topic: '昨晚堵管发烧去急诊时吓出一身冷汗', body: '看到引流袋一下子没怎么出水、夜里又打寒战烧到 38.4℃，真的以为病情恶化了。多亏按急诊红旗卡片马上打车去医院冲管消炎，半夜退烧才缓过来。', author: '患者', private: true },
        { kind: 'family', notedOn: '2026-09-19', topic: '终于拔掉体外引流管可以好好洗个澡了', body: '挂了两个半月袋子出门总要遮遮掩掩，昨天内镜放完内支架把管子拔了，老伴高兴得昨晚终于睡了个整觉。', author: '家属', private: true }
      ],
      reports: [
        { reportKey: 'RPT-A-01', title: '上腹部 MRCP + 肝门部胆管狭窄首诊报告', kind: 'MRCP', reportedOn: '2026-07-02', sourceState: '原件已登记', keyFinding: '肝门部胆管 Bismuth IIIa 狭窄截断，肝内胆管明显扩张，TBIL 342.0 μmol/L' },
        { reportKey: 'RPT-A-02', title: 'ERCP 双塑料支架置入暨 PTCD 拔管造影报告', kind: 'ERCP 造影', reportedOn: '2026-09-18', sourceState: '原件已登记', keyFinding: '置入左右肝管双枚 8.5Fr×12cm 塑料支架，造影排空顺畅，预期通畅 90 天' },
        { reportKey: 'RPT-A-03', title: '支架置入满 2 月肝功与腹部超声复查', kind: '肝功 / 超声', reportedOn: '2026-11-20', sourceState: '原件已登记', keyFinding: 'TBIL 24.8 μmol/L、DBIL 14.2 μmol/L、ALB 41.2 g/L，肝内胆管无扩张，支架通畅 3 级' }
      ],
      docs: [
        { name: '2026-07-02_MRCP与PTCD置管首诊原件.pdf', docType: '影像与介入原件', docDate: '2026-07-02', state: '已核对' },
        { name: '2026-08-06_急诊胆管炎冲洗与胆汁培养单.pdf', docType: '急诊记录原件', docDate: '2026-08-06', state: '已核对' },
        { name: '2026-09-18_ERCP双塑料支架台账记录单.pdf', docType: '内镜手术原件', docDate: '2026-09-18', state: '已核对' }
      ],
      hospitals: [
        { name: '示范肝胆中心', dept: '肝胆外科 / 介入科与消化内镜中心', contact: '胆道梗阻与支架随访门诊' }
      ],
      emergencyHospitals: [
        {
          id: 'hosp-a-ercp-1',
          rank: 1,
          modalityGroup: 'ercp',
          name: '示范肝胆中心 · 消化内镜中心',
          dept: '消化内镜中心（ERCP 胆胰亚专科）',
          doctor: '陈主任（ERCP 支架专家）',
          phone: '010-8000-1120（内镜急诊台）',
          address: '住院部 3 楼内镜介入中心（距家 25 分钟）',
          greenChannel: '24h 急诊 ERCP 支架清理/更换绿色通道',
          capabilities: ['ERCP 急诊插管与塑料/金属支架更换', '胆泥冲洗与取石', '术后胰腺炎 PEP 监护'],
          capabilityVerified: true,
          note: '2026-09-18 双 8.5Fr 塑料支架置入原操作团队，掌握完整造影与解剖路径'
        },
        {
          id: 'hosp-a-ptcd-1',
          rank: 2,
          modalityGroup: 'ptcd',
          name: '示范肝胆中心 · 介入放射科',
          dept: '介入放射与超声介入病房',
          doctor: '李主任（PTCD 置管与换管组）',
          phone: '010-8000-1135（介入值班室）',
          address: '医技楼 2 层介入导管室（距家 25 分钟）',
          greenChannel: 'PTCD 脱管/堵管 2 小时急诊复位通道',
          capabilities: ['PTCD 经皮肝穿刺置管与复位', '低压冲管疏通', '胆汁培养留样'],
          capabilityVerified: true,
          note: '曾于 2026-07-02 行右侧 PTCD 置管，熟悉肝门部 Bismuth IIIa 胆管走形'
        },
        {
          id: 'hosp-a-eus-1',
          rank: 3,
          modalityGroup: 'eus_bd',
          name: '国家消化内镜疑难转诊中心（协和/肿瘤合作基地）',
          dept: '超声内镜微创介入中心（EUS-BD）',
          doctor: '周教授团队（EUS-CDS / EUS-HGS）',
          phone: '010-8000-2299（转诊专员）',
          address: '中心院区内科楼 5 层（距家 45 分钟）',
          greenChannel: 'ERCP 失败转 EUS-HGS/CDS 体内架桥会诊通道',
          capabilities: ['EUS-HGS 经胃左肝管吻合', 'EUS-CDS 经十二指肠胆总管吻合', '外科与介入科双兜底'],
          capabilityVerified: true,
          note: '若后续双塑料支架失效且 ERCP 无法再通，作为 EUS-HGS 体内架桥备选转诊中心'
        },
        {
          id: 'hosp-a-er-1',
          rank: 4,
          modalityGroup: 'aosc_er',
          name: '示范肝胆中心 · 急诊抢救区',
          dept: '急诊科 / 肝胆外科二线',
          doctor: '急诊肝胆联合值班组',
          phone: '120 / 010-8000-1199',
          address: '急诊楼 1 层抢救室（距家 22 分钟）',
          greenChannel: 'Charcot / Reynolds 五联征急诊抗感染与液体复苏通道',
          capabilities: ['24h 双套血培养与广谱抗菌药', '去甲肾上腺素升压与 ICU 监护', '急诊床旁超声评估'],
          capabilityVerified: true,
          note: '突发 ≥38.0℃ 寒战 + 右上腹痛 + 低血压时第一顺位直奔急诊抢救区'
        }
      ],
      savedTrials: [
        { nctId: 'NCT04145219', recordId: 'CTGOV:NCT04145219', tierLabel: '字段都对得上', matchedCount: 3, checkedCount: 3, unknownCount: 1, statusNote: '登记状态，未核实' },
        { nctId: 'NCT03673865', recordId: 'CTGOV:NCT03673865', tierLabel: '字段都对得上', matchedCount: 3, checkedCount: 3, unknownCount: 1, statusNote: '登记状态，未核实' }
      ]
    },
    {
      id: 'profile-b',
      name: '唐梅英（模拟档案 B）',
      ageYears: 58,
      tag: '58岁女 · 胰头占位伴远端胆总管梗阻 · ENBD过渡→全覆膜金属支架 FCSEMS 减黄与瘙痒控制',
      headline: '胰头占位压迫胆总管下段引发重度梗阻性黄疸（TBIL 286.0 μmol/L）及彻夜难眠 3 级皮肤瘙痒（VAS 8.5）；先行 ENBD 鼻胆管减压 4 天后于 2026-07-22 置入 10×60 mm 全覆膜自膨式金属支架（FCSEMS），经考来烯胺协同止痒后 4 周彻底消除瘙痒并顺利衔接全身治疗，当前 TBIL 18.4 μmol/L、金属支架持续 3 级通畅。',
      anchorDate: '2026-07-18',
      anchorLabel: 'ENBD 减压与全覆膜金属支架置入起点',
      actionPlan: '【主诊医生原话照录】1）10×60 mm 全覆膜金属支架（FCSEMS）预期通畅期 180–270 天，当前每 4 周随访肝功 TBIL/DBIL/ALP 与血常规；2）皮肤瘙痒完全缓解后已停用考来烯胺，保持皮肤温和保湿即可；3）如在化疗周期期间出现体温 ≥38.0℃ 寒战、右上腹痛或大便重新变白、尿色变深，第一时间到急诊核查支架是否胆泥堵塞。',
      dashKeys: ['TBIL', 'DBIL', 'PRURITUS_SLEEP_GRADE', 'DRAIN_PATENCY_GRADE'],
      isDemo: true,
      biliaryRecord: {
        specimenDate: '2026-07-18',
        obstructionSiteText: '胆总管下段胰头段长约 2.6 cm 呈偏心性向心狭窄截断，胆总管上段扩张内径 14.5 mm 伴胆囊肿大',
        etiologyVerbatimText: '胰头占位伴胆总管下段恶性梗阻性黄疸及顽固胆汁淤积性皮肤瘙痒',
        subtypeLabel: '远端胆总管恶性梗阻（ENBD 4天过渡 → 全覆膜金属支架 FCSEMS）',
        drainageModeText: '07-18 至 07-21 行 ERCP 下 7Fr 鼻胆管（ENBD）外引流减压；07-22 经内镜置入 10×60 mm 全覆膜自膨式金属支架（FCSEMS）',
        imagingMrcpText: '2026-07-18 增强 CT/MRCP 示胰头部 2.8 cm 低血供占位压迫胆总管下段（双管征），肝内胆管明显扩张',
        cholangitisHistText: '全程严密控制未发生急性胆管炎，ENBD 期间体温、PCT 全程正常',
        oncologyPlanText: '支架置入第 3 周 TBIL 降至 <50 μmol/L 达标窗口后，已顺利启动 mFOLFIRINOX / AG 全身新辅助方案',
        stentPlanText: '10×60 mm 全覆膜自膨式金属支架（FCSEMS），预期通畅期 180–270 天，计划下次影像/支架评估窗口：2027-01-18',
        diagnosisOrg: '示范肿瘤中心 · 胰腺外科与消化内镜中心',
        reportRef: 'CT-2026-0718-02 / ERCP-2026-0722-05'
      },
      imagingDrainAssessments: [
        { assessedOn: '2026-07-18', timepointLabel: 'ENBD 减压基线', tbilUmol: 286.0, dbilUmol: 218.0, bileDailyMl: 480, drainPatencyGrade: 2, stoolUrineColorGrade: 3, imagingNoteVerbatim: '胆总管下段截断，上段扩张 14.5 mm', reportNoteVerbatim: '急诊 ERCP 置入 7Fr ENBD 鼻胆管减压，引出深褐胆汁 480 mL/d', labOrg: '示范肿瘤中心内镜室' },
        { assessedOn: '2026-08-01', timepointLabel: 'SEMS 置入第10天', tbilUmol: 114.0, dbilUmol: 82.0, bileDailyMl: null, drainPatencyGrade: 3, stoolUrineColorGrade: 1, imagingNoteVerbatim: '金属支架膨胀良好（>90%）', reportNoteVerbatim: '大便转浅黄色，全身皮肤瘙痒由 3 级降至 2 级', labOrg: '示范肿瘤中心' },
        { assessedOn: '2026-08-25', timepointLabel: '减黄第5周达标', tbilUmol: 48.0, dbilUmol: 31.2, bileDailyMl: null, drainPatencyGrade: 3, stoolUrineColorGrade: 0, imagingNoteVerbatim: '胆总管上段回缩至 7.5 mm，支架内积气提示排空良好', reportNoteVerbatim: 'TBIL <50 μmol/L 达标，顺利衔接全身方案，夜间可安睡', labOrg: '示范肿瘤中心' },
        { assessedOn: '2026-10-12', timepointLabel: '满3月维持', tbilUmol: 21.5, dbilUmol: 11.4, bileDailyMl: null, drainPatencyGrade: 3, stoolUrineColorGrade: 0, imagingNoteVerbatim: 'FCSEMS 位置稳固无移位', reportNoteVerbatim: '白蛋白回升至 39.2 g/L，瘙痒完全消失', labOrg: '示范肿瘤中心' },
        { assessedOn: '2026-11-22', timepointLabel: '满4月复评', tbilUmol: 18.4, dbilUmol: 8.6, bileDailyMl: null, drainPatencyGrade: 3, stoolUrineColorGrade: 0, imagingNoteVerbatim: '支架完全通畅无胆泥堵塞征象', reportNoteVerbatim: '黄疸彻底消退，体重较基线增加 3.4 kg', labOrg: '示范肿瘤中心' }
      ],
      treatments: [
        {
          courseKind: 'enbd_nasobiliary_drain',
          title: 'ENBD 鼻胆管外引流过渡 4 天',
          regimenText: '先行 ERCP 7Fr 鼻胆管（ENBD）引流减压 4 天并留取胆汁细胞学，降低胆管内压后无缝切换金属支架',
          startDate: '2026-07-18',
          endDate: '2026-07-21',
          stentCount: 1,
          cycleCount: 1,
          cumulativeNote: '日均引流 480 mL，零胆管炎发作',
          statusText: '已完成',
          org: '示范肿瘤中心内镜室'
        },
        {
          courseKind: 'ercp_sems_metal_stent',
          title: 'ERCP 全覆膜金属支架 FCSEMS 10×60mm',
          regimenText: '经内镜置入 10×60 mm 全覆膜自膨式金属支架（FCSEMS）解除远端胆总管压迫并拔除鼻胆管',
          startDate: '2026-07-22',
          endDate: null,
          stentCount: 1,
          cycleCount: 1,
          cumulativeNote: '预期通畅期 180–270 天，当前持续通畅 3 级，TBIL 降至 18.4 μmol/L',
          statusText: '进行中',
          org: '示范肿瘤中心消化内镜与胰腺外科'
        }
      ],
      labs: buildSeries(DATES_B, PHASES_B, '示范肿瘤中心检验科/患者自录', {
        TBIL: { vals: [286.0, 114.0, 48.0, 21.5, 18.4], refLow: 3.4, refHigh: 20.5, method: '重氮法肝功', notes: ['胰头压迫重度黄疸', 'FCSEMS置入10天快速减黄', '达到全身治疗安全窗口', '基本正常', '彻底减黄达标'] },
        DBIL: { vals: [218.0, 82.0, 31.2, 11.4, 8.6], refLow: 0, refHigh: 6.8, method: '重氮法肝功' },
        IBIL: { vals: [68.0, 32.0, 16.8, 10.1, 9.8], refLow: 1.7, refHigh: 13.7, method: '重氮法肝功' },
        ALP: { vals: [590, 340, 198, 128, 106], refLow: 45, refHigh: 125, method: '速率法肝功' },
        GGT: { vals: [740, 385, 180, 92, 64], refLow: 10, refHigh: 60, method: '速率法肝功' },
        ALT: { vals: [162, 78, 44, 30, 24], refLow: 7, refHigh: 40, method: '速率法肝功' },
        AST: { vals: [144, 68, 39, 27, 22], refLow: 13, refHigh: 35, method: '速率法肝功' },
        BILE_DAILY_ML: { vals: [480, null, null, null, null], refLow: 300, refHigh: 800, method: 'ENBD 鼻胆管定量', notes: ['ENBD过渡期每日480 mL', null, null, null, null] },
        DRAIN_PATENCY_GRADE: { vals: [2, 3, 3, 3, 3], refLow: 3, refHigh: 3, method: '引流/支架通畅分级', notes: ['2级 ENBD引流减压', '3级 金属支架通畅', '3级 金属支架通畅', '3级 持续通畅', '3级 持续通畅'] },
        TUBE_EXTERNAL_LEN: { vals: [45.0, null, null, null, null], refLow: 43.0, refHigh: 47.0, method: '鼻胆管外露刻度' },
        BODY_TEMP: { vals: [36.7, 36.6, 36.5, 36.6, 36.5], refLow: 36.0, refHigh: 37.2, method: '腋温自测' },
        WBC: { vals: [8.20, 7.10, 5.40, 4.90, 5.20], refLow: 3.50, refHigh: 9.50, method: '血常规' },
        CRP: { vals: [14.0, 8.6, 4.8, 3.6, 2.9], refLow: 0, refHigh: 8.0, method: '免疫比浊法' },
        PCT: { vals: [0.12, 0.06, 0.04, 0.04, 0.03], refLow: 0, refHigh: 0.50, method: '化学发光法' },
        STOOL_URINE_COLOR_GRADE: { vals: [3, 1, 0, 0, 0], refLow: 0, refHigh: 0, method: '便尿比色分级', notes: ['3级 灰白陶土便+深茶尿', '1级 便色转浅黄', '0级 恢复正常黄褐便', '0级 正常', '0级 正常'] },
        PRURITUS_VAS: { vals: [8.5, 4.5, 1.5, 0.5, 0.0], refLow: 0, refHigh: 2.0, method: 'VAS 0–10自评', notes: ['抓挠破溃难以入睡', '考来烯胺联合减黄明显缓解', '仅傍晚偶痒', '基本消退', '完全缓解'] },
        PRURITUS_SLEEP_GRADE: { vals: [3, 2, 1, 0, 0], refLow: 0, refHigh: 0, method: '瘙痒睡眠分级', notes: ['3级 彻夜抓挠无法入睡', '2级 夜间醒1次', '1级 可安稳入睡', '0级 无瘙痒安睡', '0级 安睡'] },
        INR_VALUE: { vals: [1.32, 1.08, 1.02, 0.99, 0.97], refLow: 0.85, refHigh: 1.15, method: '凝血四项' },
        PT_SEC: { vals: [15.1, 12.1, 11.5, 11.2, 11.0], refLow: 10.0, refHigh: 14.0, method: '凝血四项' },
        ALBUMIN: { vals: [33.5, 35.2, 37.8, 39.2, 40.8], refLow: 40.0, refHigh: 55.0, method: '生化肝功' },
        BODY_WEIGHT: { vals: [48.0, 48.4, 49.5, 50.6, 51.4], refLow: 46.0, refHigh: 65.0, method: '晨起空腹称重' },
        SERUM_CREATININE: { vals: [76.0, 68.0, 64.0, 62.0, 61.0], refLow: 41, refHigh: 81, method: '生化肾功' },
        CA19_9: { vals: [620.0, 310.0, 145.0, 74.0, 48.0], refLow: 0, refHigh: 37.0, method: '电化学发光法' }
      }),
      drainOutputLogs: [
        { loggedOn: '2026-07-18', drainRoute: 'ENBD 7Fr 鼻胆管外引流', bileDailyMl: 480, bileColorText: '深绿混浊胆汁', drainPatencyGrade: 2, tubeExternalLenCm: 45.0, flushActionNote: '鼻胆管妥善固定于鼻翼颊侧，生理盐水 5 mL 每日冲洗 2 次防堵管', dressingSkinNote: '鼻腔黏膜涂石蜡油保护，无压疮', org: '示范肿瘤中心内镜室' }
      ],
      cholangitisRedflagLogs: [
        { loggedOn: '2026-07-22', bodyTempC: 36.6, chillsRigorFlag: false, ruqPainFlag: false, wbcVal: 7.10, crpVal: 8.6, pctVal: 0.06, sbpMmhg: 116, mentalStatusNote: '清醒平稳，支架置入术后无腹痛寒战', redflagActionNote: '术后留观 24 小时无发热及淀粉酶升高，顺利出院', org: '示范肿瘤中心胰腺外科' }
      ],
      stentRegistryLogs: [
        { placedOn: '2026-07-22', stentType: '全覆膜金属支架 FCSEMS', stentSpecText: '10 × 60 mm 胆道全覆膜自膨式金属支架（FCSEMS）', expectedPatencyDays: 210, plannedReviewOn: '2027-01-18', drainPatencyGrade: 3, removalExchangeNote: '金属支架预期通畅 180–270 天；若中途出现黄疸反弹或发热即刻内镜评估清理胆泥', org: '示范肿瘤中心消化内镜室' }
      ],
      symptomNutritionLogs: [
        { loggedOn: '2026-07-18', stoolUrineColorGrade: 3, pruritusSleepGrade: 3, pruritusVas: 8.5, bodyWeightKg: 48.0, vitkInrNote: '术前 INR 1.32，静滴维生素 K1 10 mg 后降至 1.08 顺利行 ERCP', nutritionCareNote: '夜间温凉水擦浴+无香保湿霜缓解瘙痒，考来烯胺间隔其他口服药 4 小时服用' },
        { loggedOn: '2026-11-22', stoolUrineColorGrade: 0, pruritusSleepGrade: 0, pruritusVas: 0.0, bodyWeightKg: 51.4, vitkInrNote: 'INR 0.97 正常', nutritionCareNote: '瘙痒完全消退，体重增加 3.4 kg，睡眠质量恢复良好' }
      ],
      meds: [
        { name: '得每通（胰酶肠溶胶囊）', schedule: '随正餐吞服（胰头占位伴消化吸收辅助）', since: '2026-08-01', note: '配合低脂均衡营养饮食' },
        { name: '熊去氧胆酸片', schedule: '250 mg 口服 bid（按主诊医嘱随访维持）', since: '2026-07-22', note: '规律复查肝功 TBIL/DBIL/ALP' }
      ],
      visitPrep: [
        { kind: 'question', content: '全覆膜金属支架（10×60mm）置入已满 4 个月且当前 TBIL 稳定在 18.4 μmol/L，后续全身方案阶段每隔多久需要复查一次上腹部超声观察支架内胆泥情况？', sourceRef: '金属支架通畅期随访', selectedForExport: true, addedOn: '2026-11-24' },
        { kind: 'checklist', content: '携带 07-22 FCSEMS 支架规格卡、近 5 次 TBIL/ALP/GGT/ALB 趋势记录及瘙痒睡眠改善日志', sourceRef: '复诊必带资料', selectedForExport: true, addedOn: '2026-11-24' }
      ],
      feelings: [
        { kind: 'pruritus_distress', notedOn: '2026-07-19', topic: '没放支架前夜里全身痒得抓破流血', body: '黄疸最重那几天一到夜里腿和背就像有蚂蚁爬，整宿睡不着，脾气也急。放完金属支架后第 10 天就开始不那么痒了，终于能睡踏实觉。', author: '患者', private: true }
      ],
      reports: [
        { reportKey: 'RPT-B-01', title: '胰头部增强 CT / MRCP 暨 ENBD 鼻胆管置入报告', kind: 'CT / MRCP / ERCP', reportedOn: '2026-07-18', sourceState: '原件已登记', keyFinding: '胆总管下段截断伴双管征，TBIL 286.0 μmol/L，先行 ENBD 过渡减压' },
        { reportKey: 'RPT-B-02', title: 'ERCP 全覆膜金属支架（FCSEMS 10×60mm）置入报告', kind: 'ERCP 造影', reportedOn: '2026-07-22', sourceState: '原件已登记', keyFinding: '金属支架释放定位精准，造影剂排空通畅，预期通畅期 180–270 天' }
      ],
      docs: [
        { name: '2026-07-18_胰头MRCP与ENBD引流记录单.pdf', docType: '影像与内镜原件', docDate: '2026-07-18', state: '已核对' },
        { name: '2026-07-22_FCSEMS金属支架规格卡.pdf', docType: '支架台账原件', docDate: '2026-07-22', state: '已核对' }
      ],
      hospitals: [
        { name: '示范肿瘤中心', dept: '胰腺外科 / 消化内镜中心', contact: '胆道支架与减黄随访团队' }
      ],
      emergencyHospitals: [
        {
          id: 'hosp-b-ercp-1',
          rank: 1,
          modalityGroup: 'ercp',
          name: '示范肿瘤中心 · 消化内镜中心',
          dept: '胰腺外科与消化内镜联合团队',
          doctor: '林主任（FCSEMS 金属支架团队）',
          phone: '021-6000-3310',
          address: '肿瘤中心 2 号楼 4 层内镜室（距家 20 分钟）',
          greenChannel: '金属支架胆泥清理与急诊 ERCP 通道',
          capabilities: ['FCSEMS 全覆膜金属支架清理/调整', 'ERCP 球囊取泥', '术后胰腺炎 PEP 预防处理'],
          capabilityVerified: true,
          note: '2026-07-22 置入 10×60mm FCSEMS 原操作团队'
        },
        {
          id: 'hosp-b-eus-1',
          rank: 2,
          modalityGroup: 'eus_bd',
          name: '示范肿瘤中心 · 超声内镜介入组',
          dept: 'EUS-BD 胆道微创介入亚专科',
          doctor: '王教授团队（EUS-CDS 专项）',
          phone: '021-6000-3388',
          address: '肿瘤中心 2 号楼 5 层（距家 20 分钟）',
          greenChannel: '十二指肠受累 ERCP 受阻时 EUS-CDS 备选通道',
          capabilities: ['EUS-CDS 经十二指肠球部穿刺胆总管支架', 'EUS-HGS 备选', '外科介入兜底'],
          capabilityVerified: true,
          note: '若胰头占位进展累及十二指肠乳头导致 ERCP 无法进镜时的首选体内引流备选'
        },
        {
          id: 'hosp-b-ptcd-1',
          rank: 3,
          modalityGroup: 'ptcd',
          name: '区人民医院 · 介入与急诊科',
          dept: '介入放射科 / 急诊科',
          doctor: '赵医生（就近应急介入值班）',
          phone: '021-6000-5500',
          address: '区中心医院急诊楼（距家 8 分钟）',
          greenChannel: '突发高热黄疸就近急诊抗感染与紧急 PTCD 减压',
          capabilities: ['PTCD 急诊穿刺外引流', '急诊血培养与广谱抗菌药', '转诊前生命体征稳定'],
          capabilityVerified: true,
          note: '离家仅 8 分钟，夜间突发高热寒战或休克征象时就近先稳住生命体征'
        }
      ],
      savedTrials: [
        { nctId: 'NCT04390269', recordId: 'CTGOV:NCT04390269', tierLabel: '字段都对得上', matchedCount: 3, checkedCount: 3, unknownCount: 1, statusNote: '登记状态，未核实' },
        { nctId: 'NCT04950127', recordId: 'CTGOV:NCT04950127', tierLabel: '字段都对得上', matchedCount: 3, checkedCount: 3, unknownCount: 1, statusNote: '登记状态，未核实' }
      ]
    }
  ]

  global.DEMO_DATA = {
    TODAY: TODAY,
    METRIC_GROUPS: METRIC_GROUPS,
    METRIC_DEFS: METRIC_DEFS,
    DRAINAGE_MODALITIES: DRAINAGE_MODALITIES,
    HOSPITAL_MODALITY_GROUPS: HOSPITAL_MODALITY_GROUPS,
    TRIAL_SAMPLES: TRIAL_SAMPLES,
    profiles: profiles
  }
})(typeof window !== 'undefined' ? window : globalThis)
