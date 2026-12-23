import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { ROLES } from '../domain/housingRules';
import { useHousing } from '../context/HousingContext';

interface SearchResultItem {
  badge: string;
  title: string;
  sub: string;
  to: string;
}

export const GlobalSearch: React.FC = () => {
  const { data, currentUser } = useHousing();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        return;
      }
      const target = e.target as HTMLElement | null;
      const inField =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
        if (query.trim()) setOpen(true);
      } else if (!inField && e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [query]);

  const results = useMemo<SearchResultItem[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q || !data || !currentUser) return [];

    const role = currentUser.role;
    const isExec = role === ROLES.VIEWER;
    const isHrHead = role === ROLES.HR_HEAD;
    const isTech = role === ROLES.TECH;
    const mapBase = isHrHead
      ? '/hr-head'
      : isTech
        ? '/tech'
        : isExec
          ? '/executive'
          : '/admin';
    const repairBase = isHrHead
      ? '/hr-head/approvals'
      : isTech
        ? '/tech/queue'
        : isExec
          ? '/executive/maintenance'
          : '/admin/repairs';
    const list: SearchResultItem[] = [];

    data.units
      .filter((u) => u.id.toLowerCase().includes(q) || u.zone.toLowerCase().includes(q))
      .slice(0, 4)
      .forEach((u) => {
        list.push({
          badge: 'แผนผัง',
          title: `${u.id} — ${u.zone}`,
          sub: `${u.typeLabel} • ${u.capacity} คน`,
          to: `${mapBase}?unit=${encodeURIComponent(u.id)}`
        });
      });

    if (role === ROLES.ADMIN || role === ROLES.HR_HEAD || role === ROLES.VIEWER) {
      data.households
        .filter((h) => h.residentName.toLowerCase().includes(q) || h.employeeId.toLowerCase().includes(q))
        .slice(0, 3)
        .forEach((h) => {
          list.push({
            badge: 'ผู้พัก',
            title: `${h.residentName} (${h.unitId})`,
            sub: h.employeeId,
            to: `${mapBase}?unit=${encodeURIComponent(h.unitId)}`
          });
        });
    }

    data.repairs
      .filter(
        (r) =>
          r.id.toLowerCase().includes(q) ||
          r.unitId.toLowerCase().includes(q) ||
          r.summary.toLowerCase().includes(q)
      )
      .slice(0, 3)
      .forEach((r) => {
        list.push({
          badge: 'งานซ่อม',
          title: `${r.id} (${r.unitId}) • ${r.category}`,
          sub: r.summary,
          to: `${repairBase}?ticket=${encodeURIComponent(r.id)}`
        });
      });

    return list;
  }, [query, data, currentUser]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  if (!currentUser || currentUser.role === ROLES.RESIDENT) return null;

  const placeholder = 'ค้นหาห้อง, ใบซ่อม, ชื่อ...';

  const selectResult = (res: SearchResultItem) => {
    setOpen(false);
    setQuery('');
    navigate(res.to);
  };

  return (
    <div className="w-full min-w-0 lg:flex-1 lg:max-w-md relative" ref={wrapRef}>
      <label htmlFor="global-search-input" className="sr-only">
        ค้นหาบ้านพัก ห้องพัก คำร้องแจ้งซ่อม
      </label>
      <div className="relative">
        <Search
          className="w-4 h-4 text-slate-600 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          id="global-search-input"
          type="search"
          autoComplete="off"
          role="combobox"
          aria-expanded={open && Boolean(query.trim())}
          aria-controls="global-search-listbox"
          aria-activedescendant={
            open && results[activeIdx] ? `global-search-opt-${activeIdx}` : undefined
          }
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => {
            if (query.trim()) setOpen(true);
          }}
          onKeyDown={(e) => {
            if (!open || results.length === 0) return;
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActiveIdx((i) => (i + 1) % results.length);
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActiveIdx((i) => (i - 1 + results.length) % results.length);
            } else if (e.key === 'Enter' && results[activeIdx]) {
              e.preventDefault();
              selectResult(results[activeIdx]);
            }
          }}
          placeholder={placeholder}
          className="w-full min-w-0 min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 focus:bg-white pl-10 pr-4 lg:pr-16 py-2 text-sm text-slate-900 placeholder:text-slate-600 transition-colors"
        />
        {!query && (
          <kbd
            aria-hidden="true"
            className="hidden lg:inline-flex items-center px-1.5 py-0.5 text-[11px] font-semibold text-slate-600 bg-white border border-slate-300 rounded-md absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
          >
            Ctrl+K
          </kbd>
        )}
      </div>

      {open && query.trim() && (
        <div
          id="global-search-listbox"
          role="listbox"
          aria-label="ผลลัพธ์การค้นหาด่วน"
          className="absolute left-0 right-0 top-[calc(100%+0.375rem)] z-50 bg-white border border-slate-200 rounded-2xl shadow-xl max-h-80 overflow-y-auto custom-scroll p-2"
        >
          {results.length > 0 ? (
            results.map((res, idx) => {
              const active = idx === activeIdx;
              return (
                <button
                  key={`${res.title}-${idx}`}
                  id={`global-search-opt-${idx}`}
                  role="option"
                  aria-selected={active}
                  type="button"
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => selectResult(res)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl flex items-start justify-between gap-2 min-h-[44px] cursor-pointer ${
                    active ? 'bg-red-50/70 ring-1 ring-inset ring-red-200' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900">{res.title}</div>
                    <div className="text-xs text-slate-600">{res.sub}</div>
                  </div>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 shrink-0">
                    {res.badge}
                  </span>
                </button>
              );
            })
          ) : (
            <div className="p-3 text-sm text-slate-600 text-center">ไม่พบรายการที่ตรงกับคำค้นหา</div>
          )}
        </div>
      )}
    </div>
  );
};
