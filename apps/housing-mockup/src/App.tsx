import React, { useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import type { Role } from './domain/types';
import { HousingProvider, useHousing } from './context/HousingContext';
import { ToastBanner } from './components/ToastBanner';
import { AdminLayout } from './layouts/AdminLayout';
import { ResidentLayout } from './layouts/ResidentLayout';
import { ExecutiveLayout } from './layouts/ExecutiveLayout';
import { LoginPage } from './pages/LoginPage';
import { OverviewPage } from './pages/OverviewPage';
import { MapPage } from './pages/MapPage';
import { AllocationPage } from './pages/AllocationPage';
import { RegistryPage } from './pages/RegistryPage';
import { RepairSubmitPage } from './pages/RepairSubmitPage';
import { RepairQueuePage } from './pages/RepairQueuePage';
import { ExecutiveMaintenancePage, PreventivePage } from './pages/PreventivePage';
import { ResidentHomePage } from './pages/ResidentHomePage';
import { ResidentRequestsPage } from './pages/ResidentRequestsPage';
import { ExecutiveSummaryPage } from './pages/ExecutiveSummaryPage';
import { ExecutiveApprovalsPage } from './pages/ExecutiveApprovalsPage';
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
          <Route index element={<OverviewPage />} />
          <Route path="map" element={<MapPage />} />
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

        {/* Portal 3: Executive Portal — Lands directly on 3D Village Model with Approvals & Summary */}
        <Route
          path="/executive"
          element={
            <RequireRole allow="VIEWER">
              <ExecutiveLayout />
            </RequireRole>
          }
        >
          <Route index element={<MapPage readOnly showResidentNames executivePortal />} />
          <Route path="summary" element={<ExecutiveSummaryPage />} />
          <Route path="approvals" element={<ExecutiveApprovalsPage />} />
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
