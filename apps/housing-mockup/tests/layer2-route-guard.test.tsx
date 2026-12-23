import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import App from '../src/App';
import {
  ROLES,
  USER_ACCOUNTS,
  canAccessPortalPath,
  canApproveHousingRequests,
  canMutate
} from '../src/domain/housingRules';
import type { Role } from '../src/domain/types';
import { mockDataFetchError } from './setup';

const SESSION_STORAGE_KEY = 'scg_housing_portal_session_v2';

function seedSessionRole(role: Role): void {
  window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(role));
}

describe('Layer 2: Role Route Guards & Access Boundaries', () => {
  beforeEach(() => {
    window.location.hash = '';
  });

  it('enforces portal path and mutation permissions per role at the domain boundary', () => {
    expect(canAccessPortalPath(null, '/login')).toBe(true);
    expect(canAccessPortalPath(null, '/admin')).toBe(false);
    expect(canAccessPortalPath(null, '/resident')).toBe(false);
    expect(canAccessPortalPath(null, '/executive')).toBe(false);

    expect(canAccessPortalPath(ROLES.ADMIN, '/admin')).toBe(true);
    expect(canAccessPortalPath(ROLES.ADMIN, '/admin/allocation')).toBe(true);
    expect(canAccessPortalPath(ROLES.ADMIN, '/resident')).toBe(false);
    expect(canAccessPortalPath(ROLES.ADMIN, '/executive')).toBe(false);
    expect(canMutate(ROLES.ADMIN)).toBe(true);

    expect(canAccessPortalPath(ROLES.RESIDENT, '/resident')).toBe(true);
    expect(canAccessPortalPath(ROLES.RESIDENT, '/resident/repair-new')).toBe(true);
    expect(canAccessPortalPath(ROLES.RESIDENT, '/admin/allocation')).toBe(false);
    expect(canAccessPortalPath(ROLES.RESIDENT, '/executive/quotas')).toBe(false);
    expect(canMutate(ROLES.RESIDENT)).toBe(false);

    expect(canAccessPortalPath(ROLES.VIEWER, '/executive')).toBe(true);
    expect(canAccessPortalPath(ROLES.VIEWER, '/executive/summary')).toBe(true);
    expect(canAccessPortalPath(ROLES.VIEWER, '/executive/approvals')).toBe(true);
    expect(canAccessPortalPath(ROLES.VIEWER, '/executive/maintenance')).toBe(true);
    expect(canAccessPortalPath(ROLES.VIEWER, '/admin/registry')).toBe(false);
    expect(canAccessPortalPath(ROLES.VIEWER, '/resident/housing')).toBe(false);
    expect(canMutate(ROLES.VIEWER)).toBe(false);
    expect(canApproveHousingRequests(ROLES.VIEWER)).toBe(true);
    expect(canApproveHousingRequests(ROLES.ADMIN)).toBe(true);
    expect(canApproveHousingRequests(ROLES.RESIDENT)).toBe(false);
  });

  it('redirects unauthenticated users requesting protected routes to /login', async () => {
    window.location.hash = '#/admin/allocation';
    render(<App />);

    expect(
      await screen.findByRole('heading', { name: 'ระบบบริหารจัดการที่พักอาศัยพนักงาน' })
    ).toBeInTheDocument();
    expect(window.location.hash).toBe('#/login');
    expect(
      screen.queryByRole('heading', { name: 'คำร้องที่พักและจัดสรรห้องว่าง' })
    ).not.toBeInTheDocument();
  });

  it('falls back to /login when saved session JSON is corrupted or invalid', async () => {
    window.localStorage.setItem(SESSION_STORAGE_KEY, '{not-valid-json');
    window.location.hash = '#/admin/registry';
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'เข้าสู่ระบบ' })).toBeInTheDocument();
    expect(window.location.hash).toBe('#/login');
  });

  it('isolates RESIDENT from /admin/* routes and redirects to /resident', async () => {
    seedSessionRole(ROLES.RESIDENT);
    window.location.hash = '#/admin/allocation';
    render(<App />);

    expect(
      await screen.findByRole('heading', {
        name: `สวัสดีครับ ${USER_ACCOUNTS.RESIDENT.fullName}`
      })
    ).toBeInTheDocument();
    expect(window.location.hash).toBe('#/resident');
    expect(
      screen.queryByRole('heading', { name: 'คำร้องที่พักและจัดสรรห้องว่าง' })
    ).not.toBeInTheDocument();
  });

  it('isolates VIEWER from /admin/* and /resident/* routes and lands on /executive 3D map', async () => {
    seedSessionRole(ROLES.VIEWER);
    window.location.hash = '#/admin/allocation';
    render(<App />);

    expect(
      await screen.findByRole('heading', { name: 'แผนผัง 3 มิติสำหรับผู้บริหาร' })
    ).toBeInTheDocument();
    expect(window.location.hash).toBe('#/executive');
    expect(
      screen.queryByRole('heading', { name: 'คำร้องที่พักและจัดสรรห้องว่าง' })
    ).not.toBeInTheDocument();
  });

  it('allows authenticated VIEWER to navigate to /executive/summary', async () => {
    seedSessionRole(ROLES.VIEWER);
    window.location.hash = '#/executive/summary';
    render(<App />);

    expect(
      await screen.findByRole('heading', { name: 'รายงานภาพรวมผู้บริหาร' })
    ).toBeInTheDocument();
    expect(window.location.hash).toBe('#/executive/summary');
  });

  it('allows authenticated ADMIN access to /admin/allocation', async () => {
    seedSessionRole(ROLES.ADMIN);
    window.location.hash = '#/admin/allocation';
    render(<App />);

    expect(
      await screen.findByRole('heading', { name: 'คำร้องที่พักและจัดสรรห้องว่าง' })
    ).toBeInTheDocument();
    expect(window.location.hash).toBe('#/admin/allocation');
  });

  it('surfaces loadError alert and blocks routes when fixture fetch fails', async () => {
    mockDataFetchError(500, 'Mock network failure');
    seedSessionRole(ROLES.ADMIN);
    window.location.hash = '#/admin/allocation';
    render(<App />);

    const alertBox = await screen.findByRole('alert');
    expect(alertBox).toHaveTextContent('ไม่สามารถโหลดชุดข้อมูลได้');
    expect(screen.getByRole('button', { name: 'ลองโหลดใหม่' })).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'คำร้องที่พักและจัดสรรห้องว่าง' })
    ).not.toBeInTheDocument();
  });
});
