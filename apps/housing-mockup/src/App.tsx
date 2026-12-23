import React, { useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import type { Role } from './domain/types';
import { HousingProvider, useHousing } from './context/HousingContext';
import { ToastBanner } from './components/ToastBanner';
import { AdminLayout } from './layouts/AdminLayout';
import { ResidentLayout } from './layouts/ResidentLayout';
import { ExecutiveLayout } from './layouts/ExecutiveLayout';
import { HrHeadLayout } from './layouts/HrHeadLayout';
import { TechLayout } from './layouts/TechLayout';
import { LoginPage } from './pages/LoginPage';
import { OverviewPage } from './pages/OverviewPage';
import { MapPage } from './pages/MapPage';
import { AllocationPage } from './pages/AllocationPage';
import { AdminOnboardingPage } from './pages/AdminOnboardingPage';
import { RegistryPage } from './pages/RegistryPage';
import { RepairSubmitPage } from './pages/RepairSubmitPage';
import { RepairQueuePage } from './pages/RepairQueuePage';
import { ExecutiveMaintenancePage, PreventivePage } from './pages/PreventivePage';
import { ResidentHomePage } from './pages/ResidentHomePage';
import { ResidentRequestsPage } from './pages/ResidentRequestsPage';
import { ExecutiveSummaryPage } from './pages/ExecutiveSummaryPage';
import { ExecutiveCasesPage } from './pages/ExecutiveCasesPage';
import { HrHeadApprovalsPage } from './pages/HrHeadApprovalsPage';
import { TechQueuePage } from './pages/TechQueuePage';
import { Spinner } from './components/ProgressIndicators';

const RequireRole: React.FC<{ allow: Role; children: React.ReactElement }> = ({ allow, children }) => {
  const { currentUser } = useHousing();
  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }
  if (currentUser.role !== allow) {
    return <Navigate to={currentUser.portalHomePath} replace />;
  }
  return children;
};

const RootRedirect: React.FC = () => {
  const { currentUser } = useHousing();
  return <Navigate to={currentUser ? currentUser.portalHomePath : '/login'} replace />;
};

const ScrollToTop: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

const AppRoutes: React.FC = () => {
  const { loading, loadError } = useHousing();

  if (loading) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[#f6f7f9] p-6">
        <div className="app-card p-6 max-w-md w-full text-center space-y-3 border-t-4 border-t-[#c8102e]">
          <div className="flex justify-center">
            <Spinner size="lg" />
          </div>
          <div className="text-base font-bold text-slate-900">กำลังโหลดระบบบริหารจัดการที่พักอาศัย SCG ทุ่งสง...</div>
          <div className="text-xs text-slate-600">กำลังเตรียมข้อมูลบ้านพัก โควตา และงานซ่อม</div>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[#f6f7f9] p-6">
        <div role="alert" className="app-card p-6 max-w-md w-full space-y-3 border-t-4 border-t-[#c8102e]">
          <h1 className="text-lg font-bold text-slate-900">ไม่สามารถโหลดชุดข้อมูลได้</h1>
          <p className="text-sm text-slate-700">{loadError}</p>
          <button type="button" onClick={() => window.location.reload()} className="btn-primary text-sm">
            ลองโหลดใหม่
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        {/* Portal 1: Housing Admin Operational Workspace */}
        <Route
          path="/admin"
          element={
            <RequireRole allow="ADMIN">
              <AdminLayout />
            </RequireRole>
          }
        >
          <Route index element={<MapPage adminPortal />} />
          <Route path="overview" element={<OverviewPage />} />
          <Route path="map" element={<MapPage adminPortal />} />
          <Route path="onboarding" element={<AdminOnboardingPage />} />
          <Route path="allocation" element={<AllocationPage />} />
          <Route path="registry" element={<RegistryPage />} />
          <Route path="repairs/new" element={<RepairSubmitPage mode="admin" />} />
          <Route path="repairs" element={<RepairQueuePage scope="admin" />} />
          <Route path="preventive" element={<PreventivePage />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Route>

        {/* Portal 2: Employee Self-Service Resident Portal */}
        <Route
          path="/resident"
          element={
            <RequireRole allow="RESIDENT">
              <ResidentLayout />
            </RequireRole>
          }
        >
          <Route index element={<ResidentHomePage mode="home" />} />
          <Route path="housing" element={<ResidentHomePage mode="housing" />} />
          <Route path="housing-requests" element={<ResidentRequestsPage />} />
          <Route path="repair-new" element={<RepairSubmitPage mode="resident" />} />
          <Route path="repairs" element={<RepairQueuePage scope="resident" />} />
          <Route path="*" element={<Navigate to="/resident" replace />} />
        </Route>

        {/* Portal 3: HR Head (Map-first + Approver for Steps 3, 4, 6) */}
        <Route
          path="/hr-head"
          element={
            <RequireRole allow="HR_HEAD">
              <HrHeadLayout />
            </RequireRole>
          }
        >
          <Route index element={<MapPage readOnly showResidentNames hrHeadPortal />} />
          <Route path="approvals" element={<HrHeadApprovalsPage />} />
          <Route path="map" element={<MapPage readOnly showResidentNames hrHeadPortal />} />
          <Route path="summary" element={<ExecutiveSummaryPage portalBase="/hr-head" />} />
          <Route path="quotas" element={<RegistryPage readOnly showResidentNames />} />
          <Route path="*" element={<Navigate to="/hr-head" replace />} />
        </Route>

        {/* Portal 4: Maintenance Technician (Map-first + Steps 5 and 7) */}
        <Route
          path="/tech"
          element={
            <RequireRole allow="TECH">
              <TechLayout />
            </RequireRole>
          }
        >
          <Route index element={<MapPage readOnly showResidentNames techPortal />} />
          <Route path="queue" element={<TechQueuePage />} />
          <Route path="map" element={<MapPage readOnly showResidentNames techPortal />} />
          <Route path="*" element={<Navigate to="/tech" replace />} />
        </Route>

        {/* Portal 5: Executive Portal (Read-Only Oversight — Lands directly on 3D Village Model) */}
        <Route
          path="/executive"
          element={
            <RequireRole allow="VIEWER">
              <ExecutiveLayout />
            </RequireRole>
          }
        >
          <Route index element={<MapPage readOnly showResidentNames executivePortal />} />
          <Route path="cases" element={<ExecutiveCasesPage />} />
          <Route path="workflow" element={<Navigate to="/executive/cases" replace />} />
          <Route path="approvals" element={<Navigate to="/executive/cases" replace />} />
          <Route path="summary" element={<ExecutiveSummaryPage portalBase="/executive" />} />
          <Route path="quotas" element={<RegistryPage readOnly showResidentNames />} />
          <Route path="map" element={<MapPage readOnly showResidentNames executivePortal />} />
          <Route path="maintenance" element={<ExecutiveMaintenancePage />} />
          <Route path="*" element={<Navigate to="/executive" replace />} />
        </Route>

        <Route path="*" element={<RootRedirect />} />
      </Routes>
      <ToastBanner />
    </>
  );
};

export const App: React.FC = () => (
  <HousingProvider>
    <HashRouter>
      <ScrollToTop />
      <AppRoutes />
    </HashRouter>
  </HousingProvider>
);

export default App;
