import test from 'node:test'
import assert from 'node:assert/strict'
import { openStore, closeStore, seedDemoData, readBootstrap, createSubject, deleteSubject, addRecord, saveHospital } from '../lib/db.mjs'

test('SQLite 演示播种、建档、新增胆道梗阻记录与删档闭环', () => {
  const db = openStore(':memory:')
  try {
    const seeded = seedDemoData(db)
    assert.equal(seeded.skipped, false)
    assert.equal(seeded.profiles, 2)

    const boot = readBootstrap(db)
    assert.equal(boot.METRIC_GROUPS.length, 9)
    assert.ok(boot.METRIC_DEFS.length >= 22)
    assert.equal(boot.profiles[0].id, 'profile-a')
    assert.equal(boot.profiles[0].name, '吴振华（模拟档案 A）')
    assert.equal(boot.profiles[1].name, '唐梅英（模拟档案 B）')
    assert.ok(boot.profiles[0].biliaryRecord.obstructionSiteText.includes('Bismuth'))

    const dotsKeys = boot.METRIC_DEFS.filter((m) => m.chartMode === 'dots').map((m) => m.key)
    assert.ok(dotsKeys.includes('STOOL_URINE_COLOR_GRADE'))
    assert.ok(dotsKeys.includes('PRURITUS_SLEEP_GRADE'))
    assert.ok(dotsKeys.includes('DRAIN_PATENCY_GRADE'))

    const created = createSubject(db, { name: '周明', ageYears: 62, tag: '肝门部狭窄 · PTCD外引流', obstructionSiteText: '肝门部胆总管上段', etiologyVerbatimText: '肝门部胆管狭窄伴黄疸' })
    assert.equal(created.ok, true)

    const r1 = addRecord(db, { kind: 'lab', profileKey: created.profileKey, payload: { metricKey: 'TBIL', value: 142.5, unit: 'μmol/L' } })
    assert.equal(r1.ok, true)
    const r2 = addRecord(db, { kind: 'treatment', profileKey: created.profileKey, payload: { courseKind: 'ptcd_external_drain', title: 'PTCD 8.5Fr 外引流', startDate: '2026-11-20' } })
    assert.equal(r2.ok, true)
    const r3 = addRecord(db, { kind: 'drain_output', profileKey: created.profileKey, payload: { drainRoute: '右侧 PTCD', bileDailyMl: 480, bileColorText: '金黄清亮', drainPatencyGrade: 3 } })
    assert.equal(r3.ok, true)
    const r4 = addRecord(db, { kind: 'cholangitis_redflag', profileKey: created.profileKey, payload: { bodyTempC: 38.4, chillsRigorFlag: true, ruqPainFlag: true, sbpMmhg: 118 } })
    assert.equal(r4.ok, true)
    const r5 = saveHospital(db, { profileKey: created.profileKey, name: '示范肝胆中心', dept: '肝胆外科 / 介入内镜门诊' })
    assert.equal(r5.ok, true)

    const r6 = addRecord(db, {
      kind: 'emergency_hospitals',
      profileKey: created.profileKey,
      payload: { list: [{ id: 'h1', rank: 1, modalityGroup: 'eus_bd', name: '超声内镜中心', dept: 'EUS-BD 团队', phone: '010-1234', capabilityVerified: true }] },
    })
    assert.equal(r6.ok, true)
    const r7 = addRecord(db, {
      kind: 'unified_score',
      profileKey: created.profileKey,
      payload: {
        inputs: { date: '2026-11-30', tbilUmol: 188, inr: 1.32, albuminGl: 33, creatinineUmol: 112, bodyTempC: 38.5, sbpMmhg: 105, chills: true, ruqPain: true, mentalChanged: false },
        labsToSave: [{ metricKey: 'TBIL', value: 188, unit: 'μmol/L' }, { metricKey: 'INR_VALUE', value: 1.32, unit: '' }],
        redflagLog: { bodyTempC: 38.5, chillsRigorFlag: true, ruqPainFlag: true, sbpMmhg: 105 },
      },
    })
    assert.equal(r7.ok, true)
    const afterBoot = readBootstrap(db)
    const createdProf = afterBoot.profiles.find((p) => p.id === created.profileKey)
    assert.equal(createdProf.emergencyHospitals.length, 1)
    assert.equal(createdProf.emergencyHospitals[0].modalityGroup, 'eus_bd')
    assert.equal(createdProf.scoreInputs.tbilUmol, 188)

    const del = deleteSubject(db, created.profileKey)
    assert.equal(del.ok, true)
  } finally {
    closeStore(db)
  }
})
