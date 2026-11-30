import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  BarChart3,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Mail,
  Search,
  Wrench
} from 'lucide-react';
import {
  NOTIFICATION_EVENT_MATRIX,
  buildRepairInspectUrl,
  calculateNextDueDate,
  getInspectionDueStatus
} from '../domain/housingRules';
import { formatThaiDate, formatThaiDateTime } from '../domain/formatters';
import type { InspectionItem } from '../domain/types';
import { useHousing } from '../context/HousingContext';
import { AccessibleModal } from '../components/AccessibleModal';
import { FilterChipsBar, type ActiveFilterChip } from '../components/FilterChipsBar';
import { NotificationChannelBadge } from '../components/StatusBadges';
import { RepairAnalyticsPanel } from '../components/RepairAnalyticsPanel';
import { RepairQueuePage } from './RepairQueuePage';

const DUE_RANK: Record<'OVERDUE' | 'DUE_SOON' | 'OK', number> = {
  OVERDUE: 0,
  DUE_SOON: 1,
  OK: 2
};

export const PreventivePage: React.FC<{
  readOnly?: boolean;
  embedded?: boolean;
}> = ({ readOnly = false, embedded = false }) => {
  const { data, referenceDate, completeInspection, adjustInspectionDueDate, showToast } = useHousing();
  const [searchParams] = useSearchParams();
  const paramIns = searchParams.get('ins');

  // Inspection filters
  const [insSearch, setInsSearch] = useState('');
  const [insDueFilter, setInsDueFilter] = useState<'ALL' | 'OVERDUE' | 'DUE_SOON' | 'OK'>('ALL');
  const [insIntervalFilter, setInsIntervalFilter] = useState<string>('ALL');
  const [insAdjFilter, setInsAdjFilter] = useState<'ALL' | 'ADJUSTED' | 'ORIGINAL'>('ALL');

  // Email log filters
  const [mailSearch, setMailSearch] = useState('');
  const [mailTypeFilter, setMailTypeFilter] = useState<'ALL' | 'HAZARDOUS_ALERT' | 'DAILY_DIGEST'>('ALL');
  const [mailStatusFilter, setMailStatusFilter] = useState<'ALL' | 'SENT' | 'FAILED'>('ALL');

  // Complete inspection modal
  const [completeItem, setCompleteItem] = useState<InspectionItem | null>(null);
  const [completedDate, setCompletedDate] = useState(referenceDate);
  const [completeNote, setCompleteNote] = useState('');
  const [completeError, setCompleteError] = useState<string | null>(null);

  // Adjust due date modal
  const [adjustItem, setAdjustItem] = useState<InspectionItem | null>(null);
  const [newDueDate, setNewDueDate] = useState('');
  const [adjustReason, setAdjustReason] = useState('');
  const [adjustError, setAdjustError] = useState<string | null>(null);

  useEffect(() => {
    if (paramIns) {
      setInsSearch('');
      setInsDueFilter('ALL');
      setInsIntervalFilter('ALL');
      setInsAdjFilter('ALL');
      window.setTimeout(() => {
        const row = document.getElementById(`inspection-row-${paramIns}`);
        row?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 120);
    }
  }, [paramIns]);

  // Auto-sort overdue & due-soon items to the top + apply all filters
  const sortedFilteredInspections = useMemo(() => {
    if (!data) return [];
    const q = insSearch.trim().toLowerCase();
    return [...data.inspections]
      .filter((item) => {
        const st = getInspectionDueStatus(item.nextDueDate, referenceDate);
        if (insDueFilter !== 'ALL' && st !== insDueFilter) return false;
        if (insIntervalFilter !== 'ALL' && String(item.intervalMonths) !== insIntervalFilter) return false;
        if (insAdjFilter === 'ADJUSTED' && item.adjustmentHistory.length === 0) return false;
        if (insAdjFilter === 'ORIGINAL' && item.adjustmentHistory.length > 0) return false;
        if (q) {
          const hit =
            item.id.toLowerCase().includes(q) ||
            item.title.toLowerCase().includes(q) ||
            item.area.toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const sa = DUE_RANK[getInspectionDueStatus(a.nextDueDate, referenceDate)];
        const sb = DUE_RANK[getInspectionDueStatus(b.nextDueDate, referenceDate)];
        if (sa !== sb) return sa - sb;
        return a.nextDueDate.localeCompare(b.nextDueDate);
      });
  }, [data, referenceDate, insSearch, insDueFilter, insIntervalFilter, insAdjFilter]);

  const filteredEmails = useMemo(() => {
    if (!data) return [];
    const q = mailSearch.trim().toLowerCase();
    return data.emails.filter((mail) => {
      if (mailTypeFilter !== 'ALL' && mail.type !== mailTypeFilter) return false;
      if (mailStatusFilter !== 'ALL' && mail.status !== mailStatusFilter) return false;
      if (q) {
        const hit =
          mail.subject.toLowerCase().includes(q) ||
          mail.recipient.toLowerCase().includes(q) ||
          mail.bodyLines.some((l) => l.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });
  }, [data, mailSearch, mailTypeFilter, mailStatusFilter]);

  if (!data) return null;

  const resetInsFilters = () => {
    setInsSearch('');
    setInsDueFilter('ALL');
    setInsIntervalFilter('ALL');
    setInsAdjFilter('ALL');
  };

  const insChips: ActiveFilterChip[] = [];
  if (insSearch.trim()) {
    insChips.push({ key: 'iq', label: `คำค้น: "${insSearch.trim()}"`, onRemove: () => setInsSearch('') });
  }
  if (insDueFilter !== 'ALL') {
    const lblMap = { OVERDUE: 'เกินกำหนด', DUE_SOON: 'ใกล้ถึงกำหนด', OK: 'ปกติ' };
    insChips.push({ key: 'idue', label: `สถานะ: ${lblMap[insDueFilter]}`, onRemove: () => setInsDueFilter('ALL') });
  }
  if (insIntervalFilter !== 'ALL') {
    insChips.push({ key: 'iint', label: `ทุก ${insIntervalFilter} เดือน`, onRemove: () => setInsIntervalFilter('ALL') });
  }
  if (insAdjFilter !== 'ALL') {
    insChips.push({
      key: 'iadj',
      label: insAdjFilter === 'ADJUSTED' ? 'เคยเลื่อนวัน' : 'ตามรอบเดิม',
      onRemove: () => setInsAdjFilter('ALL')
    });
  }

  const resetMailFilters = () => {
    setMailSearch('');
    setMailTypeFilter('ALL');
    setMailStatusFilter('ALL');
  };

  const mailChips: ActiveFilterChip[] = [];
  if (mailSearch.trim()) {
    mailChips.push({ key: 'mq', label: `คำค้น: "${mailSearch.trim()}"`, onRemove: () => setMailSearch('') });
  }
  if (mailTypeFilter !== 'ALL') {
    mailChips.push({
      key: 'mt',
      label: mailTypeFilter === 'HAZARDOUS_ALERT' ? 'เคสอันตราย' : 'สรุปรายวัน',
      onRemove: () => setMailTypeFilter('ALL')
    });
  }
  if (mailStatusFilter !== 'ALL') {
    mailChips.push({
      key: 'ms',
      label: mailStatusFilter === 'SENT' ? 'ส่งสำเร็จ' : 'ส่งไม่สำเร็จ',
      onRemove: () => setMailStatusFilter('ALL')
    });
  }

  const openCompleteModal = (item: InspectionItem) => {
    setCompleteItem(item);
    setCompletedDate(referenceDate);
    setCompleteNote('');
    setCompleteError(null);
  };

  const handleCompleteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!completeItem) return;
    const res = completeInspection(completeItem.id, completedDate, completeNote);
    if (!res.ok) {
      setCompleteError(res.error);
      return;
    }
    setCompleteItem(null);
    showToast(`ปิดรอบตรวจ ${completeItem.id} แล้ว (รอบถัดไป ${formatThaiDate(res.nextDueDate)})`, 'success');
  };

  const openAdjustModal = (item: InspectionItem) => {
    setAdjustItem(item);
    setNewDueDate(item.nextDueDate);
    setAdjustReason('');
    setAdjustError(null);
  };

  const handleAdjustSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustItem) return;
    const res = adjustInspectionDueDate(adjustItem.id, newDueDate, adjustReason);
    if (!res.ok) {
      setAdjustError(res.error);
      return;
    }
    setAdjustItem(null);
    showToast(`ปรับกำหนดตรวจ ${adjustItem.id} เป็น ${formatThaiDate(newDueDate)} แล้ว`, 'info');
  };

  let previewNextDue = '-';
  if (completeItem && completedDate) {
    try {
      previewNextDue = formatThaiDate(calculateNextDueDate(completedDate, completeItem.intervalMonths));
    } catch {
      previewNextDue = '-';
    }
  }

  const availableIntervals = Array.from(new Set(data.inspections.map((i) => i.intervalMonths))).sort((a, b) => a - b);

  return (
    <div className="space-y-6">
      {!embedded && (
        <h1 className="text-2xl font-bold text-slate-900">ตรวจตามรอบและประวัติอีเมล</h1>
      )}

      {/* Preventive Inspection Checklist */}
      <section className="app-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-900">
            ตารางตรวจบำรุงรักษาตามรอบ ({data.inspections.length})
          </h2>
          <span className="text-xs font-semibold text-slate-600">
            ณ {formatThaiDate(referenceDate)}
          </span>
        </div>

        {/* Inspection Filter Bar */}
        <div className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-end">
            <div className="lg:col-span-5">
              <label htmlFor="ins-search" className="block text-xs font-semibold text-slate-700 mb-1">
                ค้นหารายการ / พื้นที่
              </label>
              <div className="relative">
                <Search
                  className="w-4 h-4 text-slate-600 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="ins-search"
                  type="search"
                  value={insSearch}
                  onChange={(e) => setInsSearch(e.target.value)}
                  placeholder="INS-001, ถังดับเพลิง, หอพัก..."
                  className="input-control pl-10"
                />
              </div>
            </div>

            <div className="lg:col-span-3">
              <label htmlFor="ins-due" className="block text-xs font-semibold text-slate-700 mb-1">
                สถานะกำหนดตรวจ
              </label>
              <select
                id="ins-due"
                value={insDueFilter}
                onChange={(e) => setInsDueFilter(e.target.value as 'ALL' | 'OVERDUE' | 'DUE_SOON' | 'OK')}
                className="input-control"
              >
                <option value="ALL">ทุกสถานะ</option>
                <option value="OVERDUE">เกินกำหนด</option>
                <option value="DUE_SOON">ใกล้ถึงกำหนด</option>
                <option value="OK">ปกติ</option>
              </select>
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="ins-int" className="block text-xs font-semibold text-slate-700 mb-1">
                รอบความถี่
              </label>
              <select
                id="ins-int"
                value={insIntervalFilter}
                onChange={(e) => setInsIntervalFilter(e.target.value)}
                className="input-control"
              >
                <option value="ALL">ทุกรอบ</option>
                {availableIntervals.map((m) => (
                  <option key={m} value={String(m)}>
                    ทุก {m} เดือน
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="ins-adj" className="block text-xs font-semibold text-slate-700 mb-1">
                การเลื่อนวัน
              </label>
              <select
                id="ins-adj"
                value={insAdjFilter}
                onChange={(e) => setInsAdjFilter(e.target.value as 'ALL' | 'ADJUSTED' | 'ORIGINAL')}
                className="input-control"
              >
                <option value="ALL">ทั้งหมด</option>
                <option value="ADJUSTED">เคยเลื่อนวัน</option>
                <option value="ORIGINAL">ตามรอบเดิม</option>
              </select>
            </div>
          </div>

          <FilterChipsBar
            chips={insChips}
            onResetAll={resetInsFilters}
            matchedCount={sortedFilteredInspections.length}
            totalCount={data.inspections.length}
            unitLabel="รายการ"
          />
        </div>

        <div className="table-scroll-wrap custom-scroll">
          <table className="w-full min-w-[760px] text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase text-slate-700">
                <th className="py-3 px-3 font-bold">รายการตรวจ / พื้นที่</th>
                <th className="py-3 px-3 font-bold text-center">รอบ</th>
                <th className="py-3 px-3 font-bold">ตรวจล่าสุด</th>
                <th className="py-3 px-3 font-bold">ครบกำหนด</th>
                <th className="py-3 px-3 font-bold text-center">สถานะ</th>
                {!readOnly && <th className="py-3 px-3 font-bold text-right">ดำเนินการ</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {sortedFilteredInspections.length > 0 ? (
                sortedFilteredInspections.map((item) => {
                  const st = getInspectionDueStatus(item.nextDueDate, referenceDate);
                  const isHighlighted = paramIns === item.id;
                  return (
                    <tr
                      key={item.id}
                      id={`inspection-row-${item.id}`}
                      className={`hover:bg-slate-50/70 ${isHighlighted ? 'bg-red-50/60 ring-2 ring-inset ring-[#c8102e]' : ''}`}
                    >
                      <td className="py-3.5 px-3">
                        <div className="font-bold text-slate-900">
                          {item.id} • {item.title}
                        </div>
                        <div className="text-xs text-slate-600">{item.area}</div>
                        {item.lastNote && (
                          <div className="text-xs text-slate-700 mt-0.5">{item.lastNote}</div>
                        )}
                        {item.adjustmentHistory.length > 0 && (
                          <details className="mt-1">
                            <summary className="text-xs font-semibold text-[#c8102e] cursor-pointer inline-flex items-center gap-1 min-h-[44px] py-2 list-none">
                              <span>ประวัติเลื่อนวัน ({item.adjustmentHistory.length})</span>
                              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                            </summary>
                            <ul className="mt-1 space-y-1 text-xs text-slate-700 bg-slate-50 p-2 rounded-lg border border-slate-200">
                              {item.adjustmentHistory.map((adj, idx) => (
                                <li key={idx}>
                                  {formatThaiDate(adj.previousDueDate)} →{' '}
                                  <strong>{formatThaiDate(adj.newDueDate)}</strong> ({adj.reason})
                                </li>
                              ))}
                            </ul>
                          </details>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-center font-semibold text-slate-800 whitespace-nowrap">
                        ทุก {item.intervalMonths} เดือน
                      </td>
                      <td className="py-3.5 px-3 text-slate-700 whitespace-nowrap">
                        {formatThaiDate(item.lastCompletedDate)}
                      </td>
                      <td className="py-3.5 px-3 font-bold text-slate-900 whitespace-nowrap">
                        {formatThaiDate(item.nextDueDate)}
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        <span
                          className={`status-pill ${
                            st === 'OVERDUE'
                              ? 'badge-maint-hazard'
                              : st === 'DUE_SOON'
                                ? 'badge-maint-urgent'
                                : 'badge-vacant'
                          }`}
                        >
                          {st === 'OVERDUE' ? 'เกินกำหนด' : st === 'DUE_SOON' ? 'ใกล้ถึงกำหนด' : 'ปกติ'}
                        </span>
                      </td>
                      {!readOnly && (
                        <td className="py-3.5 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => openCompleteModal(item)}
                              className="btn-primary text-xs px-3"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>บันทึกตรวจเสร็จ</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openAdjustModal(item)}
                              className="btn-secondary text-xs px-3"
                            >
                              <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>ปรับวัน</span>
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={readOnly ? 5 : 6} className="py-8 text-center space-y-2">
                    <div className="text-sm text-slate-700">ไม่พบรายการตรวจตามเงื่อนไข</div>
                    <button type="button" onClick={resetInsFilters} className="btn-secondary text-xs">
                      ล้างตัวกรอง
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Automated Email Logs with Full Filters */}
      <section className="app-card p-5 space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
          <Mail className="w-5 h-5 text-[#c8102e]" aria-hidden="true" />
          <h2 className="text-lg font-bold text-slate-900">
            ประวัติอีเมลแจ้งเตือน ({data.emails.length})
          </h2>
        </div>

        <div className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
            <div>
              <label htmlFor="mail-search" className="block text-xs font-semibold text-slate-700 mb-1">
                ค้นหาหัวข้อ / ผู้รับ / ห้อง
              </label>
              <div className="relative">
                <Search
                  className="w-4 h-4 text-slate-600 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="mail-search"
                  type="search"
                  value={mailSearch}
                  onChange={(e) => setMailSearch(e.target.value)}
                  placeholder="D1-203, ด่วนอันตราย..."
                  className="input-control pl-10"
                />
              </div>
            </div>

            <div>
              <label htmlFor="mail-type" className="block text-xs font-semibold text-slate-700 mb-1">
                ประเภทอีเมล
              </label>
              <select
                id="mail-type"
                value={mailTypeFilter}
                onChange={(e) =>
                  setMailTypeFilter(e.target.value as 'ALL' | 'HAZARDOUS_ALERT' | 'DAILY_DIGEST')
                }
                className="input-control"
              >
                <option value="ALL">ทุกประเภท</option>
                <option value="HAZARDOUS_ALERT">แจ้งเตือนเคสอันตราย</option>
                <option value="DAILY_DIGEST">สรุปรายวัน 07:00 น.</option>
              </select>
            </div>

            <div>
              <label htmlFor="mail-status" className="block text-xs font-semibold text-slate-700 mb-1">
                สถานะการส่ง
              </label>
              <select
                id="mail-status"
                value={mailStatusFilter}
                onChange={(e) => setMailStatusFilter(e.target.value as 'ALL' | 'SENT' | 'FAILED')}
                className="input-control"
              >
                <option value="ALL">ทุกสถานะ</option>
                <option value="SENT">ส่งสำเร็จ</option>
                <option value="FAILED">ส่งไม่สำเร็จ</option>
              </select>
            </div>
          </div>

          <FilterChipsBar
            chips={mailChips}
            onResetAll={resetMailFilters}
            matchedCount={filteredEmails.length}
            totalCount={data.emails.length}
            unitLabel="ฉบับ"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredEmails.length > 0 ? (
            filteredEmails.map((mail) => (
              <article
                key={mail.id}
                className={`rounded-xl border p-4 space-y-2.5 ${
                  mail.type === 'HAZARDOUS_ALERT'
                    ? 'border-orange-300 bg-orange-50/40'
                    : 'border-slate-200 bg-slate-50/60'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`status-pill ${
                      mail.type === 'HAZARDOUS_ALERT' ? 'badge-maint-hazard' : 'badge-occupied'
                    }`}
                  >
                    {mail.typeLabel}
                  </span>
                  <span className="text-xs font-semibold text-emerald-800">
                    {formatThaiDateTime(mail.sentAt)}
                  </span>
                </div>
                <h3 className="font-bold text-sm text-slate-900">{mail.subject}</h3>
                <div className="text-xs text-slate-600">
                  ผู้รับ: <span className="font-medium text-slate-800">{mail.recipient}</span>
                </div>
                <div className="p-3 rounded-lg bg-white border border-slate-200 text-xs text-slate-700 space-y-1">
                  {mail.bodyLines.map((line, i) => (
                    <div key={i}>{line}</div>
                  ))}
                </div>
              </article>
            ))
          ) : (
            <div className="lg:col-span-2 p-8 text-center bg-slate-50 rounded-xl space-y-2">
              <div className="text-sm text-slate-700">ไม่พบอีเมลตามเงื่อนไข</div>
              <button type="button" onClick={resetMailFilters} className="btn-secondary text-xs">
                ล้างตัวกรอง
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Notification Event & Channel Matrix for SCG Stakeholder Validation */}
      <section className="app-card p-5 space-y-4">
        <div className="border-b border-slate-200 pb-3">
          <h2 className="text-lg font-bold text-slate-900">
            เหตุการณ์และช่องทางแจ้งเตือนอัตโนมัติ (สำหรับยืนยันกติกากับ SCG ทุ่งสง)
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {NOTIFICATION_EVENT_MATRIX.map((evt) => (
            <article key={evt.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-800">
                  {evt.id} • {evt.roleLabel}
                </span>
                <NotificationChannelBadge channel={evt.channel} />
              </div>
              <div className="text-sm font-bold text-slate-900">{evt.eventTitle}</div>
              <div className="text-xs text-slate-700 bg-white border border-slate-200 rounded-lg px-3 py-2">
                <span className="font-bold text-[#991b1b]">จุดถามยืนยัน ({evt.scopeCode}):</span> {evt.questionForScg}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Complete Inspection Modal (with EOM Live Preview) */}
      <AccessibleModal
        open={Boolean(completeItem)}
        onClose={() => setCompleteItem(null)}
        title={`ปิดรอบตรวจ — ${completeItem?.id || ''}`}
        footer={
          <>
            <button type="button" onClick={() => setCompleteItem(null)} className="btn-secondary text-sm">
              ยกเลิก
            </button>
            <button type="submit" form="complete-ins-form" className="btn-primary text-sm">
              ยืนยันบันทึก
            </button>
          </>
        }
      >
        {completeItem && (
          <form id="complete-ins-form" onSubmit={handleCompleteSubmit} className="space-y-4 text-sm">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm space-y-1">
              <div className="font-bold text-slate-900">{completeItem.title}</div>
              <div className="text-slate-600">
                {completeItem.area} • ทุก <strong>{completeItem.intervalMonths} เดือน</strong>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setCompletedDate('2026-01-31');
                  setCompleteError(null);
                }}
                className="tab-pill text-xs"
              >
                31 ม.ค. 2569
              </button>
              <button
                type="button"
                onClick={() => {
                  setCompletedDate('2026-08-31');
                  setCompleteError(null);
                }}
                className="tab-pill text-xs"
              >
                31 ส.ค. 2569
              </button>
              <button
                type="button"
                onClick={() => {
                  setCompletedDate(referenceDate);
                  setCompleteError(null);
                }}
                className="tab-pill text-xs"
              >
                วันนี้ ({formatThaiDate(referenceDate)})
              </button>
            </div>

            <div>
              <label htmlFor="ins-completed-date" className="block text-sm font-semibold text-slate-900 mb-1.5">
                วันที่ตรวจเสร็จ <span className="text-[#c8102e]">*</span>
              </label>
              <input
                id="ins-completed-date"
                type="date"
                value={completedDate}
                onChange={(e) => {
                  setCompletedDate(e.target.value);
                  setCompleteError(null);
                }}
                className="input-control"
              />
            </div>

            <div className="p-3.5 rounded-xl bg-red-50/60 border border-red-200 text-sm">
              <div className="text-xs text-slate-700">กำหนดตรวจครั้งถัดไป:</div>
              <div className="text-lg font-bold text-[#c8102e] mt-0.5">{previewNextDue}</div>
            </div>

            <div>
              <label htmlFor="ins-complete-note" className="block text-sm font-semibold text-slate-900 mb-1.5">
                บันทึกผลการตรวจ
              </label>
              <textarea
                id="ins-complete-note"
                rows={2}
                value={completeNote}
                onChange={(e) => setCompleteNote(e.target.value)}
                placeholder="สภาพอุปกรณ์ปกติ"
                className="input-control py-2"
              />
            </div>

            {completeError && (
              <div role="alert" className="p-3 rounded-xl bg-orange-50 border border-orange-300 text-orange-950 font-medium">
                {completeError}
              </div>
            )}
          </form>
        )}
      </AccessibleModal>

      {/* Adjust Due Date Modal */}
      <AccessibleModal
        open={Boolean(adjustItem)}
        onClose={() => setAdjustItem(null)}
        title={`ปรับวันกำหนดตรวจ — ${adjustItem?.id || ''}`}
        footer={
          <>
            <button type="button" onClick={() => setAdjustItem(null)} className="btn-secondary text-sm">
              ยกเลิก
            </button>
            <button type="submit" form="adjust-ins-form" className="btn-primary text-sm">
              บันทึกวันใหม่
            </button>
          </>
        }
      >
        {adjustItem && (
          <form id="adjust-ins-form" onSubmit={handleAdjustSubmit} className="space-y-4 text-sm">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <strong>{adjustItem.title}</strong> • เดิม {formatThaiDate(adjustItem.nextDueDate)}
            </div>

            <div>
              <label htmlFor="ins-new-due" className="block text-sm font-semibold text-slate-900 mb-1.5">
                วันกำหนดตรวจใหม่ <span className="text-[#c8102e]">*</span>
              </label>
              <input
                id="ins-new-due"
                type="date"
                value={newDueDate}
                onChange={(e) => {
                  setNewDueDate(e.target.value);
                  setAdjustError(null);
                }}
                className="input-control"
              />
            </div>

            <div>
              <label htmlFor="ins-adjust-reason" className="block text-sm font-semibold text-slate-900 mb-1.5">
                เหตุผลการเลื่อนวัน <span className="text-[#c8102e]">*</span>
              </label>
              <textarea
                id="ins-adjust-reason"
                rows={2}
                value={adjustReason}
                onChange={(e) => {
                  setAdjustReason(e.target.value);
                  setAdjustError(null);
                }}
                placeholder="เช่น ตรงวันหยุดนักขัตฤกษ์"
                className={`input-control py-2 ${adjustError ? 'input-invalid' : ''}`}
              />
            </div>

            {adjustError && (
              <div role="alert" className="p-3 rounded-xl bg-orange-50 border border-orange-300 text-orange-950 font-medium">
                {adjustError}
              </div>
            )}
          </form>
        )}
      </AccessibleModal>
    </div>
  );
};

export const ExecutiveMaintenancePage: React.FC = () => {
  const { data } = useHousing();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const paramIns = searchParams.get('ins');
  const paramTicket = searchParams.get('ticket');
  const paramTab = searchParams.get('tab');
  const [tab, setTab] = useState<'analytics' | 'repairs' | 'preventive'>(
    paramIns ? 'preventive' : paramTab === 'analytics' ? 'analytics' : 'repairs'
  );

  useEffect(() => {
    if (paramIns) setTab('preventive');
    else if (paramTab === 'analytics') setTab('analytics');
    else if (paramTicket || searchParams.get('cat') || searchParams.get('from') || searchParams.get('month')) {
      setTab('repairs');
    }
  }, [paramIns, paramTicket, paramTab, searchParams]);

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-slate-900">รายงานงานซ่อมและตรวจตามรอบ</h1>

      <div role="tablist" aria-label="หมวดรายงานบำรุงรักษา" className="flex flex-wrap gap-2">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'repairs'}
          onClick={() => setTab('repairs')}
          className={`tab-pill min-h-[44px] ${tab === 'repairs' ? 'is-active' : ''}`}
        >
          <Wrench className="w-4 h-4" aria-hidden="true" />
          <span>รายการงานซ่อม</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'analytics'}
          onClick={() => setTab('analytics')}
          className={`tab-pill min-h-[44px] ${tab === 'analytics' ? 'is-active' : ''}`}
        >
          <BarChart3 className="w-4 h-4" aria-hidden="true" />
          <span>กราฟสรุปสถิติงานซ่อม</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'preventive'}
          onClick={() => setTab('preventive')}
          className={`tab-pill min-h-[44px] ${tab === 'preventive' ? 'is-active' : ''}`}
        >
          <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
          <span>ตรวจตามรอบและอีเมล</span>
        </button>
      </div>

      {tab === 'analytics' && data ? (
        <RepairAnalyticsPanel
          repairs={data.repairs}
          units={data.units}
          readOnly
          onInspectCategory={(cat, yr) => {
            setTab('repairs');
            navigate(buildRepairInspectUrl('/executive/maintenance', { category: cat, year: yr }));
          }}
          onInspectMonth={(yr, monthKey) => {
            setTab('repairs');
            navigate(buildRepairInspectUrl('/executive/maintenance', { year: yr, monthKey }));
          }}
        />
      ) : tab === 'repairs' ? (
        <RepairQueuePage scope="executive" embedded />
      ) : (
        <PreventivePage readOnly embedded />
      )}
    </div>
  );
};
