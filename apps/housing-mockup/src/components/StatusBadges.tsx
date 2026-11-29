import React from 'react';
import { AlertTriangle } from 'lucide-react';
import {
  MAINTENANCE_META,
  OCCUPANCY_META,
  REPAIR_STATUS_META,
  URGENCY_META
} from '../domain/formatters';
import type { MaintenanceStatus, OccupancyStatus, RepairStatus, RepairUrgency } from '../domain/types';

export const OccupancyBadge: React.FC<{ status: OccupancyStatus }> = ({ status }) => {
  const m = OCCUPANCY_META[status];
  return <span className={`status-pill ${m.badgeClass}`}>{m.label}</span>;
};

export const MaintenanceBadge: React.FC<{ status: MaintenanceStatus }> = ({ status }) => {
  const m = MAINTENANCE_META[status];
  return (
    <span className={`status-pill ${m.badgeClass}`}>
      {status === 'HAZARDOUS' ? (
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <span className={`status-dot ${m.dotClass}`} aria-hidden="true" />
      )}
      {m.label}
    </span>
  );
};

export const UrgencyBadge: React.FC<{ urgency: RepairUrgency }> = ({ urgency }) => {
  const m = URGENCY_META[urgency];
  return (
    <span className={`status-pill ${m.badgeClass}`}>
      {urgency === 'HAZARDOUS' && <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
      {m.label}
    </span>
  );
};

export const RepairStatusBadge: React.FC<{ status: RepairStatus }> = ({ status }) => {
  const m = REPAIR_STATUS_META[status];
  return <span className={`status-pill border ${m.badgeClass}`}>{m.label}</span>;
};
