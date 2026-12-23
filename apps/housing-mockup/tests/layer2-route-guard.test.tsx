import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import App from '../src/App';
import {
  ROLES,
  USER_ACCOUNTS,
  canAccessPortalPath,
  canApproveHousingRequests,
  canHrHeadApprove,
  canMutate,
  canTechOperate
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
    expect(canAccessPortalPath(ROLES.VIEWER, '/executive/cases')).toBe(true);
    expect(canAccessPortalPath(ROLES.VIEWER, '/executive/summary')).toBe(true);
    expect(canAccessPortalPath(ROLES.VIEWER, '/executive/maintenance')).toBe(true);
    expect(canAccessPortalPath(ROLES.VIEWER, '/hr-head')).toBe(false);
    expect(canAccessPortalPath(ROLES.VIEWER, '/tech')).toBe(false);
    expect(canAccessPortalPath(ROLES.VIEWER, '/admin/registry')).toBe(false);
    expect(canAccessPortalPath(ROLES.VIEWER, '/resident/housing')).toBe(false);
    expect(canMutate(ROLES.VIEWER)).toBe(false);
    expect(canHrHeadApprove(ROLES.VIEWER)).toBe(false);
    expect(canTechOperate(ROLES.VIEWER)).toBe(false);
    expect(canApproveHousingRequests(ROLES.VIEWER)).toBe(false);

    expect(canAccessPortalPath(ROLES.HR_HEAD, '/hr-head')).toBe(true);
    expect(canAccessPortalPath(ROLES.HR_HEAD, '/hr-head/map')).toBe(true);
    expect(canAccessPortalPath(ROLES.HR_HEAD, '/hr-head/summary')).toBe(true);
    expect(canAccessPortalPath(ROLES.HR_HEAD, '/executive')).toBe(false);
    expect(canAccessPortalPath(ROLES.HR_HEAD, '/tech')).toBe(false);
    expect(canAccessPortalPath(ROLES.HR_HEAD, '/admin/registry')).toBe(false);
    expect(canMutate(ROLES.HR_HEAD)).toBe(false);
    expect(canHrHeadApprove(ROLES.HR_HEAD)).toBe(true);
    expect(canApproveHousingRequests(ROLES.HR_HEAD)).toBe(true);

    expect(canAccessPortalPath(ROLES.TECH, '/tech')).toBe(true);
    expect(canAccessPortalPath(ROLES.TECH, '/tech/map')).toBe(true);
    expect(canAccessPortalPath(ROLES.TECH, '/hr-head')).toBe(false);
    expect(canAccessPortalPath(ROLES.TECH, '/admin')).toBe(false);
    expect(canAccessPortalPath(ROLES.TECH, '/executive')).toBe(false);
    expect(canTechOperate(ROLES.TECH)).toBe(true);
    expect(canHrHeadApprove(ROLES.TECH)).toBe(false);
    expect(canMutate(ROLES.TECH)).toBe(false);

    expect(canApproveHousingRequests(ROLES.ADMIN)).toBe(true);
    expect(canHrHeadApprove(ROLES.ADMIN)).toBe(false);
    expect(canTechOperate(ROLES.ADMIN)).toBe(false);
    expect(canApproveHousingRequests(ROLES.RESIDENT)).toBe(false);
    expect(canHrHeadApprove(ROLES.RESIDENT)).toBe(false);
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

  it('allows authenticated VIEWER to navigate to /executive/cases (redirecting legacy /executive/workflow)', async () => {
    seedSessionRole(ROLES.VIEWER);
    window.location.hash = '#/executive/workflow';
    render(<App />);

    expect(
      await screen.findByRole('heading', { name: 'ติดตามคำขอเข้าพัก' })
    ).toBeInTheDocument();
    expect(window.location.hash).toBe('#/executive/cases');
  });

  it('isolates HR_HEAD from /admin/* and /executive/* routes and lands on /hr-head 3D map', async () => {
    seedSessionRole(ROLES.HR_HEAD);
    window.location.hash = '#/executive';
    render(<App />);

    expect(
      await screen.findByRole('heading', { name: 'แผนผัง 3 มิติสำหรับหัวหน้า HR' })
    ).toBeInTheDocument();
    expect(window.location.hash).toBe('#/hr-head');
  });

  it('allows authenticated HR_HEAD access to /hr-head/approvals', async () => {
    seedSessionRole(ROLES.HR_HEAD);
    window.location.hash = '#/hr-head/approvals';
    render(<App />);

    expect(
      await screen.findByRole('heading', { name: 'รายการรออนุมัติ (หัวหน้า HR)' })
    ).toBeInTheDocument();
    expect(window.location.hash).toBe('#/hr-head/approvals');
  });

  it('isolates TECH from /admin/* and /hr-head/* routes and lands on /tech 3D map', async () => {
    seedSessionRole(ROLES.TECH);
    window.location.hash = '#/hr-head';
    render(<App />);

    expect(
      await screen.findByRole('heading', { name: 'แผนผัง 3 มิติสำหรับทีมช่าง' })
    ).toBeInTheDocument();
    expect(window.location.hash).toBe('#/tech');
  });

  it('allows authenticated TECH access to /tech/queue', async () => {
    seedSessionRole(ROLES.TECH);
    window.location.hash = '#/tech/queue';
    render(<App />);

    expect(
      await screen.findByRole('heading', { name: 'คิวงานทีมช่าง' })
    ).toBeInTheDocument();
    expect(window.location.hash).toBe('#/tech/queue');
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
