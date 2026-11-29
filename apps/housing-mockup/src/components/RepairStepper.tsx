import React from 'react';
import { Check, PauseCircle } from 'lucide-react';
import type { RepairTicket } from '../domain/types';
import { ProgressBar } from './ProgressIndicators';

export const RepairStepper: React.FC<{ repair: RepairTicket }> = ({ repair }) => {
  const isOnHold = repair.status === 'ON_HOLD';
  const isDone = repair.status === 'COMPLETED';
  const isInProgress = repair.status === 'IN_PROGRESS';
  const progressValue = isDone ? 100 : isInProgress || isOnHold ? 66 : 33;

  const steps = [
    {
      n: 1,
      label: 'รับเรื่อง',
      done: isInProgress || isOnHold || isDone,
      current: repair.status === 'RECEIVED',
      paused: false
    },
    {
      n: 2,
      label: isOnHold ? 'พักรอดำเนินการ' : 'กำลังดำเนินการ',
      done: isDone,
      current: isInProgress || isOnHold,
      paused: isOnHold
    },
    {
      n: 3,
      label: 'เสร็จสิ้น',
      done: isDone,
      current: isDone,
      paused: false
    }
  ];

  return (
    <div
      className="bg-slate-50 rounded-xl px-4 py-3 border border-slate-200/80 space-y-2"
      aria-label="ความคืบหน้าสถานะงานซ่อม"
    >
      <ol className="grid grid-cols-3 gap-2 text-center text-xs">
        {steps.map((s, idx) => {
          const circleClass = s.paused
            ? 'bg-amber-600 text-white ring-4 ring-amber-100'
            : s.done && !s.current
              ? 'bg-emerald-600 text-white'
              : s.current
                ? s.n === 3
                  ? 'bg-emerald-700 text-white ring-4 ring-emerald-100'
                  : 'bg-[#c8102e] text-white ring-4 ring-red-100'
                : 'bg-slate-200 text-slate-700';

          const lineDone = idx === 1 ? isInProgress || isOnHold || isDone : isDone;

          return (
            <li key={s.n} className="flex flex-col items-center gap-1 relative">
              {idx > 0 && (
                <span
                  className={`hidden sm:block absolute top-3.5 -left-1/2 w-full h-0.5 ${
                    lineDone ? (s.paused ? 'bg-amber-500' : 'bg-emerald-500') : 'bg-slate-300'
                  }`}
                  aria-hidden="true"
                />
              )}
              <span
                className={`relative z-10 w-7 h-7 rounded-full inline-flex items-center justify-center font-bold text-xs ${circleClass}`}
              >
                {s.done && !s.current ? (
                  <Check className="w-4 h-4" aria-hidden="true" />
                ) : s.paused ? (
                  <PauseCircle className="w-4 h-4" aria-hidden="true" />
                ) : (
                  s.n
                )}
              </span>
              <span
                className={
                  s.current
                    ? 'font-bold text-slate-900'
                    : s.done
                      ? 'font-semibold text-slate-800'
                      : 'font-medium text-slate-600'
                }
              >
                {s.label}
              </span>
            </li>
          );
        })}
      </ol>

      <ProgressBar
        value={progressValue}
        label="แถบความคืบหน้างานซ่อม"
        tone={isDone ? 'success' : isOnHold ? 'warning' : 'brand'}
        heightClass="h-1.5"
      />

      {isOnHold && repair.holdReason && (
        <div className="p-2.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-950 text-xs sm:text-sm">
          <strong>พักรอดำเนินการ:</strong> {repair.holdReason}
        </div>
      )}
    </div>
  );
};
