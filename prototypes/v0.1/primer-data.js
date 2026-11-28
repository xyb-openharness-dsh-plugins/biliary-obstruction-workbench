/* 36 号 · 疾病概要（黄疸/胆道梗阻与胆管炎 Biliary Obstruction · 小清胆宝 BiliObsPal · CX-013）
 * 四段固定顺序：definition → evidence → landscape → trend
 * 仅陈述公开指南与实采事实，不作诊断或个体推荐。 */
window.DISEASE_PRIMER = {
  disease: '黄疸 / 胆道梗阻与胆管炎（Biliary Obstruction & Cholangitis · ICD-10: K83.1 / K83.0）',
  brand: '小清胆宝 BiliObsPal',
  updated: '2026-11-28',
  disclaimer: '本概要基于公开医学指南与本地整理资料撰写（当前 0 患者访谈 · 0 临床审核），仅供胰胆肝肿瘤或良性胆道狭窄伴梗阻性黄疸患者及照护者复诊沟通准备，不构成诊断或医疗处置建议。急诊安全边界：如出现发热/寒战、右上腹剧痛、黄疸骤然加深（Charcot 三联征）或伴低血压休克、意识模糊（Reynolds 五联征），请立即拨打 120 急诊救治！',
  sections: [
    {
      id: 'definition',
      title: '1. 定义与核心减黄临床场景',
      intro: '胆道梗阻（Biliary Obstruction）是指肝内外胆管因胰头占位、肝门部/胆总管病变、胆道结石或术后良性狭窄等原因导致胆汁排泄受阻，引发血清总胆红素（TBIL）与直接胆红素（DBIL）升高、尿色深茶、陶土样大便及胆汁淤积性皮肤瘙痒的综合征。及时安全引流减黄是解除肝损伤与衔接后续外科/全身抗肿瘤治疗的关键前提。',
      points: [
        'Charcot 三联征与 Reynolds 五联征急诊红旗：当出现「发热/寒战 + 右上腹痛 + 黄疸加深」（Charcot 三联征），或进一步合并「低血压休克 + 意识状态改变」（Reynolds 五联征）时，提示可能存在急性梗阻性化脓性胆管炎（AOSC），属急危重症，必须立即前往急诊科或拨打 120，严禁居家观望或自行退烧。',
        '三大常见引流与支架减黄路径：经皮肝穿刺胆道外引流（PTCD，体外引流袋需记录每日 mL 量、比色、外露长度与无菌敷料护理）、内镜鼻胆管引流（ENBD，经鼻临时减压冲洗）以及内镜下胆道支架（ERCP 置入塑料支架 PS 或自膨式金属支架 SEMS，各自存在预期通畅期与定期复评更换窗口）。',
        '陶土样便与胆汁淤积瘙痒：胆汁无法进入肠道时大便呈灰白陶土色（STOOL_URINE_COLOR_GRADE）、尿液呈浓茶色；胆汁酸盐沉积刺激末梢神经导致顽固瘙痒与夜间失眠（PRURITUS_SLEEP_GRADE），同时脂溶性维生素 K 吸收受阻可能伴随 INR 升高。'
      ],
      sources: [
        {
          org: 'ESGE (European Society of Gastrointestinal Endoscopy)',
          doc: 'Endoscopic biliary stenting: indications, choice of stents, and results',
          version: '公开指南入口',
          original: false,
          secondaryUrl: 'https://www.esge.com/esge-guidelines/',
          note: 'ESGE 胆道支架选择与恶性/良性胆道梗阻内镜引流公开指南目录'
        },
        {
          org: 'ACG (American College of Gastroenterology)',
          doc: 'Management of Benign and Malignant Biliary Strictures',
          version: '公开指南入口',
          original: false,
          secondaryUrl: 'https://gi.org/guidelines/',
          note: 'ACG 胆道狭窄与胆管炎诊疗指南官网目录'
        }
      ]
    },
    {
      id: 'evidence',
      title: '2. 医学资料规范和指南情况',
      intro: '本工作台严格对照 ACG、ESGE 与 Tokyo Guidelines（TG18）胆管炎分级公开框架整理患者侧客观随访字段，仅原话照录 MRCP/ERCP/PTCD 报告、支架规格与主诊医生医嘱，所有抗生素调整、支架更换及拔管时机决策均归肝胆外科、介入科与消化内镜主诊医生。',
      table: {
        head: ['机构', '文件', '版本 / 年份', '原件状态', '本台的用途'],
        rows: [
          ['ESGE', 'Endoscopic biliary stenting & Malignant biliary obstruction', '公开指南目录', { url: 'https://www.esge.com/esge-guidelines/', kind: 'hub', text: '官方指南目录入口 ↗', note: 'ESGE 官网指南合集入口，完整 PDF 需按官网期刊权限获取' }, '对齐塑料支架（PS）与金属支架（SEMS）通畅期台账及减黄随访口径'],
          ['ACG / TG18', 'Acute Cholangitis & Biliary Strictures Guidelines', '公开文献口径', { url: 'https://gi.org/guidelines/', kind: 'hub', text: 'ACG 官方指南入口 ↗', note: '官网指南目录页，用于核对 Charcot/Reynolds 红旗体征与胆道减压边界' }, '明确高热寒战/腹痛/黄疸急诊红旗提示与 PTCD/ENBD 引流观察指标'],
          ['NCI CTCAE', 'Common Terminology Criteria for Adverse Events', 'v5.0', { url: 'https://ctep.cancer.gov/protocoldevelopment/electronic_applications/docs/CTCAE_v5_Quick_Reference_5x7.pdf', kind: 'pdf', text: '官方 PDF 原件 ↗' }, '胆红素（TBIL）、转氨酶（ALP/GGT/ALT）、发热、瘙痒与胆管感染事件对照'],
          ['ClinicalTrials.gov', '黄疸/胆道梗阻与胆管炎临床研究离线快照（6 项研究）', '2026-11-28', { url: 'https://clinicaltrials.gov/search?cond=Biliary+Obstruction', kind: 'hub', text: '官方检索入口 ↗', note: '官方检索入口，本台仅保存离线快照供粗筛对账' }, '展示研究三要素与粗筛符合度（登记状态未核实）']
        ]
      },
      sources: [
        {
          org: 'ESGE',
          doc: 'ESGE Clinical Guidelines',
          version: '官方入口',
          entry: true,
          url: 'https://www.esge.com/esge-guidelines/',
          note: 'ESGE 胆道内镜与支架指南官网目录（部分全文需注册/订阅）'
        },
        {
          org: 'NCI CTCAE',
          doc: 'CTCAE v5.0 Quick Reference',
          version: 'v5.0',
          original: true,
          kind: 'pdf',
          url: 'https://ctep.cancer.gov/protocoldevelopment/electronic_applications/docs/CTCAE_v5_Quick_Reference_5x7.pdf',
          note: '公开 PDF 原件'
        }
      ]
    },
    {
      id: 'landscape',
      title: '3. 减黄引流方式与居家照护安全边界',
      ordering: {
        mode: 'source-order',
        sourceUrl: 'https://www.esge.com/esge-guidelines/',
        rationale: '严格按照 ESGE / ACG 公开指南结构依次列出 PTCD 外引流、ENBD 鼻胆管、ERCP 塑料/金属支架与胆汁淤积对症照护框架，不作个体排序或干预推荐。'
      },
      intro: '胆道梗阻患者在院外随访期间的核心任务是记录「胆红素减黄斜率是否稳步下行」「引流管或支架是否保持通畅」以及「是否出现早期胆管炎红旗信号」。',
      points: [
        'PTCD / ENBD 外引流管居家记录要点：每日固定时间读取引流袋 24 小时胆汁总量（mL）并观察色泽（金黄清亮、深绿或浑浊絮状/血性），核对导管皮肤出口外露长度（cm）是否移位，引流袋始终低于穿刺口水平防胆汁逆流；若引流量骤减、导管脱落或冲洗遇阻需联系介入/内镜团队。',
        '胆道支架（塑料 PS vs 自膨金属 SEMS）台账与通畅期提醒：塑料支架（PS）因管径较细易被胆泥堵塞，常有 3 个月左右的预期复评/更换窗口；全覆膜或未覆膜自膨金属支架（SEMS）管径更宽、通畅期较长，但仍需追踪 TBIL 反弹、陶土便再现或低热寒战等再梗阻信号。',
        '胆汁淤积性瘙痒与维生素 K 监测：胆道梗阻常伴顽固皮肤瘙痒影响夜间睡眠及脂溶性维生素 K 吸收不良（导致 INR/PT 延长），复诊前整理瘙痒睡眠分级、考来烯胺/利福平或外用保湿护理记录与最新 INR 值供医生核对。',
        '以上仅为公开指南中的常见胆道减黄与照护框架，不代表任何一项适合你；具体引流方式、支架更换与抗感染用药需要问你的医生。'
      ],
      sources: [
        {
          org: 'ESGE',
          doc: 'ESGE Clinical Guidelines on Biliary Stenting',
          version: '公开指南',
          original: false,
          url: 'https://www.esge.com/esge-guidelines/',
          secondaryUrl: 'https://www.esge.com/esge-guidelines/',
          note: '覆盖内镜塑料支架、金属支架与 EUS-BD 引流路径说明'
        }
      ]
    },
    {
      id: 'trend',
      title: '4. 临床研究进展与居家记录闭环',
      intro: '国际与国内多中心已开展多项聚焦胆道引流路径与延长支架通畅期的临床研究，包括超声内镜引导胆道引流（EUS-BD）对比 PTCD、腔内射频消融（RFA）或碘-125 粒子支架联合 SEMS，以及针对胆汁淤积性瘙痒的 IBAT 抑制剂随机试验。',
      points: [
        '减黄后衔接核对：部分患者经 PTCD/ERCP 引流使 TBIL 稳步回落至目标窗口后，主诊团队会结合白蛋白、INR 与体能状态评估后续外科切除或系统治疗时机，本工作台仅按日期客观呈现 TBIL/DBIL/ALP/GGT 曲线。',
        '支架通畅期周期提醒：依据支架置入日期与医生交代的预期通畅天数建立本机台账，复诊前一键汇总至待问清单，避免错过塑料支架计划更换窗口。',
        '情绪与照护私密隔离：携带体外引流袋出门顾虑、彻夜瘙痒疲惫及照护者压力记录默认开启三出口私密隔离，不进入复诊导出与 AI 上下文。'
      ],
      sources: [
        {
          org: 'ClinicalTrials.gov',
          doc: 'Biliary Obstruction & Cholangitis Clinical Trials Registry',
          version: '2026-11-28 快照',
          original: false,
          url: 'https://clinicaltrials.gov/search?cond=Biliary+Obstruction',
          secondaryUrl: 'https://clinicaltrials.gov/search?cond=Biliary+Obstruction',
          note: '登记状态一律未核实，请以官方登记页与主诊医生核实为准'
        }
      ]
    }
  ]
}
