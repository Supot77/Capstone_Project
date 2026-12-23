import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  UserCheck,
  Users,
  Wrench
} from 'lucide-react';
import { USER_ACCOUNTS, authenticateAccount } from '../domain/housingRules';
import type { Role } from '../domain/types';
import { useHousing } from '../context/HousingContext';

export const LoginPage: React.FC = () => {
  const { loginAsRole, showToast } = useHousing();
  const navigate = useNavigate();

  const [employeeId, setEmployeeId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = authenticateAccount(employeeId, password);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setSubmitting(true);
    window.setTimeout(() => {
      const acc = loginAsRole(res.account.role);
      setSubmitting(false);
      showToast(`ยินดีต้อนรับ ${acc.fullName}`, 'success');
      navigate(acc.portalHomePath, { replace: true });
    }, 220);
  };

  const handleQuickLogin = (role: Role) => {
    const acc = loginAsRole(role);
    showToast(`เข้าสู่ระบบ: ${acc.portalLabel}`, 'success');
    navigate(acc.portalHomePath, { replace: true });
  };

  const quickAccounts: {
    role: Role;
    label: string;
    badge: string;
    icon: React.ReactNode;
    accent: string;
  }[] = [
    {
      role: 'ADMIN',
      label: 'ผู้ดูแลบ้านพัก',
      badge: 'แอดมิน HR',
      icon: <ShieldCheck className="w-5 h-5 text-[#c8102e]" aria-hidden="true" />,
      accent: 'hover:border-[#c8102e] hover:bg-red-50/40'
    },
    {
      role: 'HR_HEAD',
      label: 'หัวหน้า HR',
      badge: 'อนุมัติในระบบ',
      icon: <UserCheck className="w-5 h-5 text-amber-700" aria-hidden="true" />,
      accent: 'hover:border-amber-600 hover:bg-amber-50/40'
    },
    {
      role: 'TECH',
      label: 'ทีมช่างซ่อมบำรุง',
      badge: 'ประเมิน & ซ่อม',
      icon: <Wrench className="w-5 h-5 text-sky-700" aria-hidden="true" />,
      accent: 'hover:border-sky-600 hover:bg-sky-50/40'
    },
    {
      role: 'VIEWER',
      label: 'ผู้บริหาร',
      badge: 'ดูอย่างเดียว',
      icon: <Users className="w-5 h-5 text-slate-700" aria-hidden="true" />,
      accent: 'hover:border-slate-600 hover:bg-slate-50'
    },
    {
      role: 'RESIDENT',
      label: 'พนักงานผู้พักอาศัย',
      badge: 'ห้อง D1-203',
      icon: <UserCheck className="w-5 h-5 text-emerald-700" aria-hidden="true" />,
      accent: 'hover:border-emerald-600 hover:bg-emerald-50/40'
    }
  ];

  return (
    <div className="min-h-dvh bg-[#f6f7f9] flex flex-col">
      <div className="h-1.5 w-full bg-[#c8102e]" aria-hidden="true" />

      <div className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-10">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden">
          {/* Left Crisp SCG Corporate Identity */}
          <section className="lg:col-span-5 bg-white p-6 sm:p-8 lg:p-10 border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col justify-between gap-8">
            <div className="space-y-6">
              <img
                src="./assets/scg-logo.svg"
                alt="SCG — บริษัท ปูนซีเมนต์ไทย (ทุ่งสง) จำกัด"
                className="h-12 w-auto block"
              />

              <div className="space-y-2.5">
                <div className="inline-flex items-center px-3 py-1 rounded-full bg-red-50 border border-red-200 text-[#991b1b] text-xs font-bold">
                  ส่วนสวัสดิการบ้านพักพนักงาน • ทุ่งสง
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 leading-snug">
                  ระบบบริหารจัดการที่พักอาศัยพนักงาน
                </h1>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <span className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800">
                  แผนผัง 3 มิติ 24 หน่วย
                </span>
                <span className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800">
                  จัดสรรที่พักและโควตา
                </span>
                <span className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800">
                  แจ้งซ่อมและตรวจตามรอบ
                </span>
              </div>
            </div>

            <div className="text-xs text-slate-600 border-t border-slate-200 pt-4">
              บริษัท ปูนซีเมนต์ไทย (ทุ่งสง) จำกัด • นครศรีธรรมราช
            </div>
          </section>

          {/* Right Sign-In Form */}
          <section className="lg:col-span-7 p-6 sm:p-8 lg:p-10 bg-slate-50/50 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900">เข้าสู่ระบบ</h2>

              <form
                onSubmit={handleFormSubmit}
                className="space-y-4 bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-2xs"
                noValidate
              >
                <div>
                  <label htmlFor="login-emp-id" className="block text-sm font-semibold text-slate-800 mb-1.5">
                    รหัสพนักงาน
                  </label>
                  <input
                    id="login-emp-id"
                    type="text"
                    autoComplete="username"
                    value={employeeId}
                    onChange={(e) => {
                      setEmployeeId(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="SCG-TS-0101"
                    aria-invalid={error ? 'true' : undefined}
                    aria-describedby={error ? 'login-form-error' : undefined}
                    className={`input-control ${error ? 'input-invalid' : ''}`}
                  />
                </div>

                <div>
                  <label htmlFor="login-password" className="block text-sm font-semibold text-slate-800 mb-1.5">
                    รหัสผ่าน
                  </label>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder="••••••••"
                      aria-invalid={error ? 'true' : undefined}
                      aria-describedby={error ? 'login-form-error' : undefined}
                      className={`input-control pr-12 ${error ? 'input-invalid' : ''}`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                      className="absolute right-1 top-1/2 -translate-y-1/2 w-11 h-11 rounded-lg inline-flex items-center justify-center text-slate-600 hover:bg-slate-100 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {error && (
                  <div
                    id="login-form-error"
                    role="alert"
                    aria-live="assertive"
                    className="p-3 rounded-xl border border-orange-300 bg-orange-50 text-orange-950 text-sm font-medium"
                  >
                    {error}
                  </div>
                )}

                <button type="submit" disabled={submitting} className="btn-primary w-full">
                  <Lock className="w-4 h-4" aria-hidden="true" />
                  <span>{submitting ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}</span>
                </button>
              </form>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-700">เข้าใช้งานด่วน</span>
                <span className="text-slate-600">รหัสผ่าน: scg2026</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {quickAccounts.map((item) => {
                  const acc = USER_ACCOUNTS[item.role];
                  return (
                    <button
                      key={item.role}
                      type="button"
                      data-quick-login={item.role}
                      onClick={() => handleQuickLogin(item.role)}
                      className={`text-left p-3.5 rounded-xl border border-slate-200 bg-white transition-all min-h-[44px] flex flex-col justify-between gap-2 cursor-pointer ${item.accent}`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        {item.icon}
                        <ArrowRight className="w-4 h-4 text-slate-500" aria-hidden="true" />
                      </div>
                      <div>
                        <div className="font-bold text-sm text-slate-900">{item.label}</div>
                        <div className="text-xs text-slate-600 mt-0.5">{acc.shortName} • {item.badge}</div>
                        <div className="text-[11px] font-semibold text-slate-700 mt-1 tabular-nums">
                          {acc.employeeId}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
