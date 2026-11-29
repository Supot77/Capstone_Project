import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarClock, CheckCircle2, FilePlus2, Lock, RefreshCw, Repeat } from 'lucide-react';
import { RESIDENT_DEMO_UNIT_ID, formatRenewalDueLabel, getRenewalDueStatus } from '../domain/housingRules';
import {
  DEPT_LABELS,
  HOUSING_REQ_TYPE_META,
  POSITION_LABELS,
  SHIFT_LABELS,
  formatThaiDateTime,
  formatThaiFullDate
} from '../domain/formatters';
import type { Gender, HousingRequestType, PositionLevel, ShiftType, UnitType } from '../domain/types';
import { useHousing } from '../context/HousingContext';
import { AccessibleModal } from '../components/AccessibleModal';
import { HousingRequestStatusBadge, HousingRequestTypeBadge } from '../components/StatusBadges';

export const ResidentRequestsPage: React.FC = () => {
  const { data, currentUser, referenceDate, submitHousingRequest, showToast } = useHousing();
  const [searchParams, setSearchParams] = useSearchParams();
  const paramType = searchParams.get('type');

  const residentHousehold = useMemo(() => {
    if (!data) return undefined;
    return (
      data.households.find((h) => currentUser && h.employeeId === currentUser.employeeId) ||
      data.households.find((h) => h.unitId === RESIDENT_DEMO_UNIT_ID)
    );
  }, [data, currentUser]);

  const [requestType, setRequestType] = useState<HousingRequestType>('RENEWAL');
  const [applicantName, setApplicantName] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [gender, setGender] = useState<Gender>('MALE');
  const [positionLevel, setPositionLevel] = useState<PositionLevel>('OPERATOR');
  const [originDepartment, setOriginDepartment] = useState('PROD');
  const [shift, setShift] = useState<ShiftType>('ROTATING');
  const [householdSize, setHouseholdSize] = useState(1);
  const [hasYoungChildren, setHasYoungChildren] = useState(false);
  const [hasPets, setHasPets] = useState(false);
  const [requestedType, setRequestedType] = useState<UnitType>('DORM');
  const [targetPreference, setTargetPreference] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    if (!residentHousehold) return;
    setApplicantName(residentHousehold.residentName);
    setEmployeeId(residentHousehold.employeeId);
    setGender(residentHousehold.gender);
    setPositionLevel(residentHousehold.positionLevel || 'OPERATOR');
    setOriginDepartment(residentHousehold.originDepartment);
    setShift(residentHousehold.shift);
    setHouseholdSize(residentHousehold.householdSize);
    setHasYoungChildren(residentHousehold.hasYoungChildren);
    setHasPets(residentHousehold.hasPets);
  }, [residentHousehold]);

  useEffect(() => {
    if (paramType === 'NEW' || paramType === 'TRANSFER' || paramType === 'RENEWAL') {
      switchRequestType(paramType, false);
    }
  }, [paramType]);

  if (!data) return null;

  const selfServiceAllowed = data.policies.allowResidentSelfServiceRequests;
  const renewalMeta = residentHousehold
    ? getRenewalDueStatus(residentHousehold.nextRenewalDate, referenceDate)
    : null;

  const empIdForFilter = residentHousehold?.employeeId || currentUser?.employeeId || 'EMP-2407';
  const myHousingRequests = [...(data.housingRequests ?? [])]
    .filter((r) => r.employeeId === empIdForFilter)
    .sort((a, b) => (a.submittedAt < b.submittedAt ? 1 : -1));

  const switchRequestType = (next: HousingRequestType, syncUrl = true) => {
    setRequestType(next);
    setError('');
    if (syncUrl) {
      const sp = new URLSearchParams(searchParams);
      sp.set('type', next);
      setSearchParams(sp, { replace: true });
    }
    if (next === 'RENEWAL' && residentHousehold) {
      setShift(residentHousehold.shift);
      setHouseholdSize(residentHousehold.householdSize);
      setHasYoungChildren(residentHousehold.hasYoungChildren);
      setHasPets(residentHousehold.hasPets);
      setTargetPreference(`ห้องเดิม ${residentHousehold.unitId}`);
      setReason('ยืนยันการพักต่อประจำปีตามรอบ');
    } else if (next === 'TRANSFER') {
      setTargetPreference('ห้องใกล้เคียงกะเดียวกัน / ชั้นสงบ');
      setReason('');
    } else {
      setTargetPreference('โซนใกล้จุดทำงาน');
      setReason('');
    }
  };

  const handleOpenConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!selfServiceAllowed) {
      setError('นโยบายปัจจุบันปิดการยื่นคำร้องด้วยตนเอง กรุณาติดต่อผู้ดูแลบ้านพัก');
      return;
    }
    if (requestType === 'NEW' && (!applicantName.trim() || !employeeId.trim())) {
      setError('กรุณาระบุชื่อ-นามสกุลและรหัสพนักงาน');
      return;
    }
    if (requestType === 'TRANSFER' && !reason.trim()) {
      setError('กรุณาระบุเหตุผลการขอย้ายห้อง / เปลี่ยนบ้านพัก');
      return;
    }
    if (requestType !== 'RENEWAL' && !reason.trim()) {
      setError('กรุณาระบุเหตุผลหรือรายละเอียดคำร้อง');
      return;
    }
    setConfirmOpen(true);
  };

  const handleConfirmedSubmit = () => {
    setError('');
    const res = submitHousingRequest({
      requestType,
      applicantName: applicantName.trim() || residentHousehold?.residentName || currentUser?.fullName || '',
      employeeId: employeeId.trim() || empIdForFilter,
      householdId: requestType === 'NEW' ? null : residentHousehold?.id ?? null,
      gender,
      positionLevel,
      originDepartment,
      currentDepartment: residentHousehold?.currentDepartment || originDepartment,
      shift,
      householdSize: Math.max(1, Number(householdSize) || 1),
      hasYoungChildren,
      hasPets,
      requestedType,
      currentUnitId: requestType === 'NEW' ? null : residentHousehold?.unitId ?? RESIDENT_DEMO_UNIT_ID,
      targetPreference:
        targetPreference.trim() || (requestType === 'RENEWAL' ? `ห้องเดิม ${residentHousehold?.unitId || ''}` : 'ห้องที่เหมาะสมตามเกณฑ์'),
      reason:
        reason.trim() ||
        (requestType === 'RENEWAL' ? 'ยืนยันการพักต่อประจำปีตามรอบและอัปเดตข้อมูลล่าสุด' : '')
    });

    setConfirmOpen(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }

    showToast(`ส่งคำร้อง ${res.request.id} เข้าสู่ระบบเรียบร้อย รอผู้ดูแลตรวจสิทธิ์`, 'success');
    if (requestType !== 'RENEWAL') {
      setReason('');
      setTargetPreference('');
    }
  };

  return (
    <div className="space-y-5 max-w-5xl mx-auto w-full">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">คำร้องที่พักอาศัย</h1>
          <div className="text-sm text-slate-600 mt-0.5">
            สิทธิ์ผู้พัก {residentHousehold?.residentName || currentUser?.fullName} •{' '}
            {POSITION_LABELS[residentHousehold?.positionLevel || 'OPERATOR']} • ห้อง{' '}
            {residentHousehold?.unitId || RESIDENT_DEMO_UNIT_ID}
          </div>
        </div>
        <span
          className={`status-pill border ${
            selfServiceAllowed
              ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
              : 'bg-amber-50 text-amber-950 border-amber-300'
          }`}
        >
          {selfServiceAllowed ? 'นโยบาย: พนักงานยื่นคำร้องเองได้' : 'นโยบาย: ผู้ดูแลบันทึกคำร้องแทนเท่านั้น'}
        </span>
      </div>

      {/* Annual Renewal Countdown Banner */}
      {residentHousehold?.nextRenewalDate && renewalMeta && (
        <section
          className={`app-card p-4 flex flex-wrap items-center justify-between gap-3 border-l-4 ${
            renewalMeta.status === 'OVERDUE' || renewalMeta.status === 'DUE_SOON'
              ? 'border-l-[#c8102e] bg-red-50/40'
              : 'border-l-slate-700'
          }`}
        >
          <div className="flex items-start gap-3">
            <CalendarClock
              className={`w-5 h-5 shrink-0 mt-0.5 ${
                renewalMeta.status === 'OK' ? 'text-slate-700' : 'text-[#c8102e]'
              }`}
              aria-hidden="true"
            />
            <div>
              <div className="font-bold text-slate-900 text-sm">
                รอบยืนยันการพักต่อประจำปี (ห้อง {residentHousehold.unitId})
              </div>
              <div className="text-sm text-slate-700 mt-0.5">
                ครบกำหนดวันที่ <span className="font-semibold">{formatThaiFullDate(residentHousehold.nextRenewalDate)}</span>{' '}
                • <span className="font-bold text-[#c8102e]">{formatRenewalDueLabel(renewalMeta)}</span>
              </div>
            </div>
          </div>
          {selfServiceAllowed && requestType !== 'RENEWAL' && (
            <button
              type="button"
              onClick={() => switchRequestType('RENEWAL')}
              className="btn-primary text-sm"
            >
              <Repeat className="w-4 h-4" aria-hidden="true" />
              <span>ยืนยันพักต่อเลย</span>
            </button>
          )}
        </section>
      )}

      {/* Policy Lock vs Self-Service Request Form */}
      {!selfServiceAllowed ? (
        <section
          role="status"
          className="app-card p-6 border-l-4 border-l-amber-600 bg-amber-50/50 space-y-2"
        >
          <div className="flex items-center gap-2 text-amber-950 font-bold text-base">
            <Lock className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>ปิดการยื่นคำร้องด้วยตัวเองชั่วคราวตามนโยบายบริษัท</span>
          </div>
          <p className="text-sm text-slate-800">
            ตอนนี้บริษัทให้ <strong>เจ้าหน้าที่ดูแลบ้านพัก</strong> เป็นคนรับเรื่องและบันทึกคำร้องเข้าพัก ขอย้ายห้อง
            และยืนยันพักต่อแทนพนักงาน คุณดูสถานะและผลพิจารณาของตัวเองด้านล่างได้ตามปกติ ถ้าต้องการยื่นเรื่องให้ติดต่อส่วนสวัสดิการบ้านพัก
          </p>
        </section>
      ) : (
        <section className="app-card p-5 space-y-5 border-t-4 border-t-[#c8102e]">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="ประเภทคำร้องที่พัก">
            {(
              [
                { id: 'RENEWAL', label: 'ยืนยันการพักต่อประจำปี', icon: Repeat },
                { id: 'TRANSFER', label: 'ขอย้ายห้อง / เปลี่ยนบ้านพัก', icon: RefreshCw },
                { id: 'NEW', label: 'ขอเข้าพักใหม่', icon: FilePlus2 }
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = requestType === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => switchRequestType(tab.id)}
                  className={`tab-pill ${active ? 'is-active' : ''}`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <form onSubmit={handleOpenConfirm} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {requestType === 'NEW' ? (
                <>
                  <label className="block space-y-1">
                    <span className="text-xs font-bold text-slate-700">ชื่อผู้ขอเข้าพัก</span>
                    <input
                      type="text"
                      className="input-control"
                      value={applicantName}
                      onChange={(e) => setApplicantName(e.target.value)}
                      required
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-bold text-slate-700">รหัสพนักงาน</span>
                    <input
                      type="text"
                      className="input-control"
                      value={employeeId}
                      onChange={(e) => setEmployeeId(e.target.value)}
                      required
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-bold text-slate-700">เพศผู้เข้าพัก</span>
                    <select
                      className="input-control"
                      value={gender}
                      onChange={(e) => setGender(e.target.value as Gender)}
                    >
                      <option value="MALE">ชาย</option>
                      <option value="FEMALE">หญิง</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-bold text-slate-700">ระดับตำแหน่ง</span>
                    <select
                      className="input-control"
                      value={positionLevel}
                      onChange={(e) => setPositionLevel(e.target.value as PositionLevel)}
                    >
                      <option value="OPERATOR">พนักงานปฏิบัติการ</option>
                      <option value="SUPERVISOR">หัวหน้างาน</option>
                      <option value="ENGINEER">วิศวกร / เจ้าหน้าที่อาวุโส</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-bold text-slate-700">แผนกต้นสังกัด (ตัดโควตา)</span>
                    <select
                      className="input-control"
                      value={originDepartment}
                      onChange={(e) => setOriginDepartment(e.target.value)}
                    >
                      {Object.entries(DEPT_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </label>
                </>
              ) : (
                <div className="sm:col-span-2 lg:col-span-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-600 font-semibold">ข้อมูลผู้พักปัจจุบัน</div>
                    <div className="font-bold text-slate-900">
                      {residentHousehold?.residentName} ({empIdForFilter}) • ห้อง {residentHousehold?.unitId}
                    </div>
                  </div>
                  <div className="text-xs text-slate-700 font-semibold">
                    {DEPT_LABELS[originDepartment] || originDepartment} • {POSITION_LABELS[positionLevel]}
                  </div>
                </div>
              )}

              {requestType !== 'RENEWAL' && (
                <label className="block space-y-1">
                  <span className="text-xs font-bold text-slate-700">ประเภทที่พักที่ขอ</span>
                  <select
                    className="input-control"
                    value={requestedType}
                    onChange={(e) => setRequestedType(e.target.value as UnitType)}
                  >
                    <option value="DORM">ห้องพักหอพัก</option>
                    <option value="HOUSE">บ้านพักเดี่ยว</option>
                  </select>
                </label>
              )}

              <label className="block space-y-1">
                <span className="text-xs font-bold text-slate-700">กะการทำงานล่าสุด</span>
                <select
                  className="input-control"
                  value={shift}
                  onChange={(e) => setShift(e.target.value as ShiftType)}
                >
                  {Object.entries(SHIFT_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-bold text-slate-700">จำนวนผู้พักในครัวเรือน (คน)</span>
                <input
                  type="number"
                  min={1}
                  max={6}
                  className="input-control"
                  value={householdSize}
                  onChange={(e) => setHouseholdSize(Number(e.target.value) || 1)}
                />
              </label>

              <label className="block space-y-1 sm:col-span-2">
                <span className="text-xs font-bold text-slate-700">ความต้องการประกอบ / โซนที่ต้องการ</span>
                <input
                  type="text"
                  className="input-control"
                  value={targetPreference}
                  onChange={(e) => setTargetPreference(e.target.value)}
                  placeholder="เช่น โซนสงบ ชั้นไม่สูง ใกล้โรงงาน"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-5 pt-1">
              <label className="inline-flex items-center gap-2 min-h-[44px] cursor-pointer text-sm text-slate-800 font-medium">
                <input
                  type="checkbox"
                  className="w-4 h-4 accent-[#c8102e]"
                  checked={hasYoungChildren}
                  onChange={(e) => setHasYoungChildren(e.target.checked)}
                />
                มีบุตร / เด็กเล็กพักอาศัยด้วย
              </label>
              <label className="inline-flex items-center gap-2 min-h-[44px] cursor-pointer text-sm text-slate-800 font-medium">
                <input
                  type="checkbox"
                  className="w-4 h-4 accent-[#c8102e]"
                  checked={hasPets}
                  onChange={(e) => setHasPets(e.target.checked)}
                />
                มีสัตว์เลี้ยง
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-700">
                เหตุผล / หมายเหตุคำร้อง {requestType === 'TRANSFER' && <span className="text-[#c8102e]">*</span>}
              </span>
              <textarea
                rows={2}
                className="input-control"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={
                  requestType === 'TRANSFER'
                    ? 'ระบุเหตุผลจำเป็น เช่น เปลี่ยนกะงาน ครอบครัวขยาย หรือสุขภาพ'
                    : requestType === 'RENEWAL'
                    ? 'ยืนยันพักต่อห้องเดิม หรือระบุข้อมูลครัวเรือนที่เปลี่ยน'
                    : 'ระบุเหตุผลการขอเข้าพักใหม่'
                }
              />
            </label>

            {error && (
              <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm font-semibold text-[#991b1b]">
                {error}
              </div>
            )}

            <div className="flex justify-end">
              <button type="submit" className="btn-primary">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>ส่งคำร้องเข้าสู่ระบบ</span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Personal Housing Request History & Decision Status */}
      <section className="app-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <h2 className="text-lg font-bold text-slate-900">สถานะคำร้องที่พักของฉัน ({myHousingRequests.length})</h2>
        </div>

        {myHousingRequests.length === 0 ? (
          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-600 text-center">
            ยังไม่มีประวัติคำร้องที่พักอาศัย
          </div>
        ) : (
          <div className="space-y-3">
            {myHousingRequests.map((req) => (
              <div
                key={req.id}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900">{req.id}</span>
                    <HousingRequestTypeBadge requestType={req.requestType} />
                    <HousingRequestStatusBadge status={req.status} />
                    <span className="text-xs px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700 font-medium">
                      {req.submittedByRole === 'ADMIN' ? 'ผู้ดูแลบันทึกให้' : 'ยื่นด้วยตนเอง'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600">ยื่นเมื่อ {formatThaiDateTime(req.submittedAt)}</div>
                </div>

                <div className="text-sm text-slate-800">
                  <span className="font-semibold">เหตุผล:</span> {req.reason}
                  {req.assignedUnitId && (
                    <span className="ml-2 font-bold text-emerald-800">• ห้องที่ได้: {req.assignedUnitId}</span>
                  )}
                </div>

                {req.decisionNote && (
                  <div className="text-xs bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-700">
                    <span className="font-bold">ผลพิจารณา ({req.decisionBy || 'ผู้ดูแล'}):</span> {req.decisionNote}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <AccessibleModal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title={`ยืนยันส่งคำร้อง — ${HOUSING_REQ_TYPE_META[requestType].label}`}
        footer={
          <>
            <button type="button" onClick={() => setConfirmOpen(false)} className="btn-secondary text-sm">
              แก้ไขข้อมูล
            </button>
            <button type="button" onClick={handleConfirmedSubmit} className="btn-primary text-sm">
              ยืนยันส่งคำร้อง
            </button>
          </>
        }
      >
        <div className="space-y-3 text-sm text-slate-800">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div>
              <span className="text-slate-600">ประเภท:</span>{' '}
              <strong>{HOUSING_REQ_TYPE_META[requestType].label}</strong>
            </div>
            <div>
              <span className="text-slate-600">ผู้ยื่น:</span>{' '}
              <strong>
                {applicantName || residentHousehold?.residentName} ({employeeId || empIdForFilter})
              </strong>
            </div>
            <div>
              <span className="text-slate-600">รายละเอียด:</span> {SHIFT_LABELS[shift]} • {householdSize} คน
            </div>
            <div>
              <span className="text-slate-600">เหตุผล:</span>{' '}
              {reason.trim() || 'ยืนยันการพักต่อประจำปีตามรอบและอัปเดตข้อมูลล่าสุด'}
            </div>
          </div>
          <p className="text-xs text-slate-600">เมื่อยืนยันแล้ว คำร้องจะเข้าสู่คิวตรวจสิทธิ์ของผู้ดูแลบ้านพักทันที</p>
        </div>
      </AccessibleModal>
    </div>
  );
};
