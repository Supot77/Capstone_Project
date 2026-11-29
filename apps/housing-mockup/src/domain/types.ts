export type Role = 'ADMIN' | 'RESIDENT' | 'VIEWER';

export type UnitType = 'HOUSE' | 'DORM';
export type GenderPolicy = 'ALL' | 'MALE' | 'FEMALE';
export type Gender = 'MALE' | 'FEMALE';
export type ShiftType = 'DAY' | 'NIGHT' | 'ROTATING';
export type OccupancyStatus = 'VACANT' | 'OCCUPIED' | 'RESERVED';
export type MaintenanceStatus = 'NORMAL' | 'MINOR_REPAIR' | 'URGENT' | 'HAZARDOUS' | 'MAJOR_REPAIR';
export type RepairUrgency = 'HAZARDOUS' | 'URGENT' | 'NORMAL';
export type RepairStatus = 'RECEIVED' | 'IN_PROGRESS' | 'ON_HOLD' | 'COMPLETED';

export interface UnitAdjacency {
  unitId: string;
  relation: string;
  weight: number;
}

export interface HousingUnit {
  id: string;
  zone: string;
  building: string;
  floor: number;
  type: UnitType;
  typeLabel: string;
  capacity: number;
  distanceMeters: number;
  petsAllowed: boolean;
  genderPolicy: GenderPolicy;
  occupancyStatus: OccupancyStatus;
  maintenanceStatus: MaintenanceStatus;
  maintenanceNote?: string;
  reservedNote?: string;
  svg: { x: number; y: number; w: number; h: number };
  adjacencies: UnitAdjacency[];
}

export interface LifestyleCluster {
  id: string;
  name: string;
  summary: string;
  criteria: string;
  badgeColor: string;
}

export interface OccupancyLogEntry {
  action: string;
  unitId?: string;
  date: string;
  note: string;
  residentName?: string;
  employeeId?: string;
  originDepartment?: string;
}

export interface Household {
  id: string;
  residentName: string;
  employeeId: string;
  gender: Gender;
  originDepartment: string;
  currentDepartment: string;
  shift: ShiftType;
  householdSize: number;
  hasYoungChildren: boolean;
  hasPets: boolean;
  lifestyleClusterId: string;
  unitId: string;
  checkInDate: string;
  preference: string;
  history: OccupancyLogEntry[];
}

export interface PendingRequest {
  id: string;
  applicantName: string;
  employeeId: string;
  gender: Gender;
  originDepartment: string;
  currentDepartment: string;
  shift: ShiftType;
  householdSize: number;
  hasYoungChildren: boolean;
  hasPets: boolean;
  requestedType: UnitType;
  lifestyleClusterId: string;
  preference: string;
  submittedAt: string;
  isRelocation: boolean;
  currentUnitId: string | null;
}

export interface DepartmentQuota {
  code: string;
  name: string;
  houseQuota: number;
  dormQuota: number;
  headcountQuota: number;
  note: string;
}

export interface DepartmentUsage {
  code: string;
  name: string;
  usedHouses: number;
  usedDormRooms: number;
  usedPeople: number;
  transferInCount: number;
  transferOutCount: number;
}

export interface RepairHistoryEntry {
  status: RepairStatus;
  by: string;
  at: string;
  note: string;
}

export interface RepairAiOriginal {
  category: string;
  locationInUnit: string;
  urgency: RepairUrgency;
  summary: string;
}

export interface RepairTicket {
  id: string;
  unitId: string;
  reporterName: string;
  category: string;
  locationInUnit: string;
  urgency: RepairUrgency;
  status: RepairStatus;
  rawText: string;
  maskedText: string;
  summary: string;
  aiOriginal: RepairAiOriginal | null;
  userEdited: boolean;
  isFallbackManual?: boolean;
  holdReason: string;
  createdAt: string;
  history: RepairHistoryEntry[];
}

export interface InspectionAdjustment {
  previousDueDate: string;
  newDueDate: string;
  reason: string;
  by: string;
  at: string;
}

export interface InspectionItem {
  id: string;
  title: string;
  area: string;
  intervalMonths: number;
  lastCompletedDate: string;
  nextDueDate: string;
  lastNote: string;
  adjustmentHistory: InspectionAdjustment[];
}

export interface EmailLog {
  id: string;
  type: 'HAZARDOUS_ALERT' | 'DAILY_DIGEST';
  typeLabel: string;
  recipient: string;
  subject: string;
  sentAt: string;
  status: 'SENT' | 'FAILED';
  retryCount: number;
  idempotencyKey: string;
  bodyLines: string[];
}

export interface HousingDataset {
  units: HousingUnit[];
  clusters: LifestyleCluster[];
  compatibilityMatrix: Record<string, Record<string, number>>;
  households: Household[];
  pendingRequests: PendingRequest[];
  departments: DepartmentQuota[];
  repairs: RepairTicket[];
  inspections: InspectionItem[];
  emails: EmailLog[];
  unitLogs: Record<string, OccupancyLogEntry[]>;
}

export interface UserAccount {
  role: Role;
  employeeId: string;
  demoPassword: string;
  fullName: string;
  shortName: string;
  initials: string;
  positionTitle: string;
  departmentLabel: string;
  portalLabel: string;
  portalHomePath: string;
  unitId?: string;
}

export interface AllocationOption {
  optionRank: number;
  strategyCode: string;
  strategyLabel: string;
  highlightBadge: string;
  unitId: string;
  zone: string;
  typeLabel: string;
  distanceMeters: number;
  compatibilityPct: number;
  commuteScore: number;
  overallScore: number;
  relocationCount: number;
  explanations: string[];
}

export interface FairnessSummary {
  maxDepartmentGapPct: number;
  isWithinTarget: boolean;
  shiftBalanceNote: string;
  bestScore: number;
}

export interface AllocationResult {
  feasible: boolean;
  options: AllocationOption[];
  reasons: string[];
  fairnessSummary: FairnessSummary | null;
}
