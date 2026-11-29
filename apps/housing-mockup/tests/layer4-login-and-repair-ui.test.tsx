import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HousingProvider } from '../src/context/HousingContext';
import { RESIDENT_DEMO_UNIT_ID, ROLES, USER_ACCOUNTS } from '../src/domain/housingRules';
import { LoginPage } from '../src/pages/LoginPage';
import { RepairSubmitPage } from '../src/pages/RepairSubmitPage';

const SESSION_STORAGE_KEY = 'scg_housing_portal_session_v2';

describe('Layer 4: LoginPage & RepairSubmitPage UI Flows', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('validates invalid credentials, toggles password visibility, and completes quick login', async () => {
    render(
      <MemoryRouter initialEntries={['/login']}>
        <HousingProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/admin" element={<div>Admin Portal Ready</div>} />
          </Routes>
        </HousingProvider>
      </MemoryRouter>
    );

    expect(await screen.findByRole('heading', { name: 'เข้าสู่ระบบ' })).toBeInTheDocument();

    // Password toggle
    const pwdInput = screen.getByLabelText('รหัสผ่าน');
    expect(pwdInput).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: 'แสดงรหัสผ่าน' }));
    expect(pwdInput).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'ซ่อนรหัสผ่าน' })).toBeInTheDocument();

    // Invalid login renders alert and stays on /login
    fireEvent.change(screen.getByLabelText('รหัสพนักงาน'), { target: { value: 'SCG-TS-0101' } });
    fireEvent.change(pwdInput, { target: { value: 'wrong-pass' } });
    fireEvent.click(screen.getByRole('button', { name: 'เข้าสู่ระบบ' }));

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByText('Admin Portal Ready')).not.toBeInTheDocument();

    // Quick login navigates to admin portal
    fireEvent.click(screen.getByRole('button', { name: /ผู้ดูแลบ้านพัก/ }));
    expect(await screen.findByText('Admin Portal Ready')).toBeInTheDocument();
  });

  it('completes form sign-in after simulated 220ms auth delay', async () => {
    render(
      <MemoryRouter initialEntries={['/login']}>
        <HousingProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/resident" element={<div>Resident Portal Ready</div>} />
          </Routes>
        </HousingProvider>
      </MemoryRouter>
    );

    const empInput = await screen.findByLabelText('รหัสพนักงาน');
    vi.useFakeTimers();

    fireEvent.change(empInput, { target: { value: USER_ACCOUNTS.RESIDENT.employeeId } });
    fireEvent.change(screen.getByLabelText('รหัสผ่าน'), { target: { value: 'scg2026' } });
    fireEvent.click(screen.getByRole('button', { name: 'เข้าสู่ระบบ' }));

    expect(screen.getByRole('button', { name: /กำลังเข้าสู่ระบบ/ })).toBeDisabled();

    act(() => {
      vi.advanceTimersByTime(220);
    });

    expect(screen.getByText('Resident Portal Ready')).toBeInTheDocument();
  });

  it('extracts HAZARDOUS repair, opens confirmation modal, and navigates with masked PII', async () => {
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(ROLES.RESIDENT));

    render(
      <MemoryRouter initialEntries={['/resident/repair-new']}>
        <HousingProvider>
          <Routes>
            <Route path="/resident/repair-new" element={<RepairSubmitPage mode="resident" />} />
            <Route path="/resident/repairs" element={<div>Resident Repairs List</div>} />
          </Routes>
        </HousingProvider>
      </MemoryRouter>
    );

    expect(await screen.findByRole('heading', { name: 'แจ้งซ่อมออนไลน์' })).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`ห้อง ${RESIDENT_DEMO_UNIT_ID}`))).toBeInTheDocument();

    // Empty extraction shows validation alert without advancing to Step 2
    fireEvent.click(screen.getByRole('button', { name: 'ให้ระบบช่วยกรอกข้อมูล' }));
    expect(screen.getByRole('alert')).toHaveTextContent('กรุณาพิมพ์รายละเอียดอาการชำรุด');
    expect(screen.queryByRole('heading', { name: 'ตรวจสอบและแก้ไขก่อนส่งคำร้อง' })).not.toBeInTheDocument();

    // Enter hazardous symptom with PII, run extraction, advance 240ms timer
    vi.useFakeTimers();
    fireEvent.change(screen.getByLabelText(/อาการชำรุดที่พบ/), {
      target: { value: 'นายสมชาย ใจดี ปลั๊กไฟในห้องน้ำมีกลิ่นไหม้และไฟแลบ โทร 081-234-5678' }
    });
    fireEvent.click(screen.getByRole('button', { name: 'ให้ระบบช่วยกรอกข้อมูล' }));

    act(() => {
      vi.advanceTimersByTime(240);
    });
    vi.useRealTimers();

    expect(await screen.findByRole('heading', { name: 'ตรวจสอบและแก้ไขก่อนส่งคำร้อง' })).toBeInTheDocument();
    expect(screen.getByText(/ซ่อนข้อมูลส่วนตัว/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'ยืนยันส่งเคสอันตรายทันที' })).toBeInTheDocument();

    // Submit -> opens AccessibleModal -> confirm -> navigates to /resident/repairs
    fireEvent.click(screen.getByRole('button', { name: 'ยืนยันส่งเคสอันตรายทันที' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent(`ยืนยันส่งคำร้องแจ้งซ่อม — ห้อง ${RESIDENT_DEMO_UNIT_ID}`);

    fireEvent.click(screen.getByRole('button', { name: 'ยืนยันส่งคำร้อง' }));
    await waitFor(() => {
      expect(screen.getByText('Resident Repairs List')).toBeInTheDocument();
    });
  });
});
