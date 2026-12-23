export type Role = 'ADMIN' | 'HR_HEAD' | 'TECH' | 'RESIDENT' | 'VIEWER';

export type UnitType = 'HOUSE' | 'DORM';
export type GenderPolicy = 'ALL' | 'MALE' | 'FEMALE';
export type Gender = 'MALE' | 'FEMALE';
export type ShiftType = 'DAY' | 'NIGHT' | 'ROTATING';
export type PositionLevel = 'OPERATOR' | 'SUPERVISOR' | 'ENGINEER';
export type OccupancyStatus = 'VACANT' | 'OCCUPIED' | 'RESERVED';
export type MaintenanceStatus = 'NORMAL' | 'MINOR_REPAIR' | 'URGENT' | 'HAZARDOUS' | 'MAJOR_REPAIR';
export type RepairUrgency = 'HAZARDOUS' | 'URGENT' | 'NORMAL';
export type RepairStatus = 'RECEIVED' | 'IN_PROGRESS' | 'ON_HOLD' | 'COMPLETED';

export type HousingRequestType = 'NEW' | 'TRANSFER' | 'RENEWAL';
export type HousingRequestStatus = 'PENDING_REVIEW' | 'IN_ALLOCATION_QUEUE' | 'APPROVED' | 'REJECTED';
export type ExitType = 'MOVE_OUT' | 'TERMINATION';
export type NotificationChannel = 'IN_APP' | 'IN_APP_AND_EMAIL' | 'IN_APP_CONFIRM_SCG';

export interface UnitAdjacency {
  unitId: string;
  relation: string;
  axis?: 'LEFT_RIGHT' | 'UP_DOWN' | 'OPPOSITE';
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
  dedicatedDepartment?: string | null;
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
  exitType?: ExitType;
}

export interface Household {
  id: string;
  residentName: string;
  employeeId: string;
  gender: Gender;
  positionLevel?: PositionLevel;
  originDepartment: string;
  currentDepartment: string;
  shift: ShiftType;
  householdSize: number;
  hasYoungChildren: boolean;
  hasPets: boolean;
  lifestyleClusterId: string;
  unitId: string;
  checkInDate: string;
  lastRenewalDate?: string;
  nextRenewalDate?: string;
  preference: string;
  history: OccupancyLogEntry[];
}

export interface PendingRequest {
  id: string;
  requestType?: HousingRequestType;
  housingRequestId?: string;
  applicantName: string;
  employeeId: string;
  gender: Gender;
  positionLevel?: PositionLevel;
  originDepartment: string;
  currentDepartment: string;
  shift: ShiftType;
  householdSize: number;
  hasYoungChildren: boolean;
  hasPets: boolean;
  requestedType: UnitType;
  lifestyleClusterId: string;
  preference: string;
  reason?: string;
  submittedAt: string;
  isRelocation: boolean;
  currentUnitId: string | null;
}

export interface HousingRequest {
  id: string;
  requestType: HousingRequestType;
  status: HousingRequestStatus;
  applicantName: string;
  employeeId: string;
  householdId?: string | null;
  gender: Gender;
  positionLevel: PositionLevel;
  originDepartment: string;
  currentDepartment: string;
  shift: ShiftType;
  householdSize: number;
  hasYoungChildren: boolean;
  hasPets: boolean;
  requestedType: UnitType;
  lifestyleClusterId: string;
  currentUnitId: string | null;
  targetPreference: string;
  reason: string;
  submittedAt: string;
  submittedByRole: 'RESIDENT' | 'ADMIN';
  decisionAt?: string;
  decisionBy?: string;
  decisionNote?: string;
  assignedUnitId?: string | null;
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
  type: 'HAZARDOUS_ALERT' | 'DAILY_DIGEST' | 'HOUSING_NOTICE';
  typeLabel: string;
  recipient: string;
  subject: string;
  sentAt: string;
  status: 'SENT' | 'FAILED';
  retryCount: number;
  idempotencyKey: string;
  bodyLines: string[];
}

export interface SystemPolicies {
  allowResidentSelfServiceRequests: boolean;
}

export type WorkflowApprovalDecision = 'PENDING_HR_APPROVAL' | 'APPROVED' | 'REVISION_REQUIRED';

export type OnboardingCaseStage =
  | 'STEP2_QUOTA_CHECK'
  | 'STEP3_PENDING_SPECIAL_MODEL'
  | 'STEP4_PENDING_ROOM_APPROVAL'
  | 'STEP5_TECH_ASSESSING'
  | 'STEP5_TECH_REVISION'
  | 'STEP6_PENDING_JR_APPROVAL'
  | 'STEP7_IN_REPAIR'
  | 'STEP8_READY_HANDOVER'
  | 'COMPLETED_OCCUPIED';

export interface RepairEstimateItem {
  id: string;
  description: string;
  material: string;
  costThb: number;
}

export interface CaseAuditEntry {
  at: string;
  by: string;
  role: Role | 'OFFLINE';
  action: string;
  note?: string;
}

export type StepEventStatus = 'DONE' | 'ACTIVE' | 'RETURNED';

export interface OnboardingStepEvent {
  step: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  status: StepEventStatus;
  at: string;
  by: string;
  note?: string;
}

export interface OnboardingCase {
  id: string;
  pendingRequestId?: string;
  applicantName: string;
  employeeId: string;
  gender: Gender;
  positionLevel: PositionLevel;
  departmentCode: string;
  departmentName: string;
  shift: ShiftType;
  householdSize: number;
  hasYoungChildren: boolean;
  hasPets: boolean;
  requestedType: UnitType;
  stage: OnboardingCaseStage;
  offlineApprovalRef?: string;
  offlineApprovedDate?: string;
  proposedUnitId?: string;
  aiScorePct?: number;
  aiReason?: string;
  specialModel?: {
    housingModelLabel: string;
    extraSlots: number;
    reason: string;
    effectivePeriod: string;
    proposedBy: string;
    proposedAt: string;
    decisionStatus: WorkflowApprovalDecision;
    decisionBy?: string;
    decisionAt?: string;
    decisionNote?: string;
  };
  roomApproval?: {
    decisionStatus: WorkflowApprovalDecision;
    decisionBy?: string;
    decisionAt?: string;
    decisionNote?: string;
  };
  assessment?: {
    items: RepairEstimateItem[];
    totalCostThb: number;
    durationDays: number;
    expectedHandoverDate: string;
    jrRequested: boolean;
    jrCode?: string;
    assessedBy: string;
    assessedAt: string;
  };
  jrApproval?: {
    decisionStatus: WorkflowApprovalDecision;
    decisionBy?: string;
    decisionAt?: string;
    decisionNote?: string;
  };
  repair?: {
    progressPct: number;
    startedAt: string;
    originalTargetDate: string;
    expectedHandoverDate: string;
    actualCostThb: number;
    latestNote?: string;
    completedAt?: string;
  };
  handover?: {
    moveInDate: string;
    checkedBy: string;
    note?: string;
  };
  updatedAt: string;
  stepHistory?: OnboardingStepEvent[];
  auditLog: CaseAuditEntry[];
}

export interface HousingDataset {
  units: HousingUnit[];
  clusters: LifestyleCluster[];
  compatibilityMatrix: Record<string, Record<string, number>>;
  households: Household[];
  pendingRequests: PendingRequest[];
  housingRequests: HousingRequest[];
  departments: DepartmentQuota[];
  repairs: RepairTicket[];
  inspections: InspectionItem[];
  emails: EmailLog[];
  unitLogs: Record<string, OccupancyLogEntry[]>;
  policies: SystemPolicies;
  onboardingCases?: OnboardingCase[];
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

export interface EligibilityCheckItem {
  label: string;
  passed: boolean;
  detail: string;
}

export interface EligibilityResult {
  passed: boolean;
  ruleSetLabel: string;
  summary: string;
  checks: EligibilityCheckItem[];
}

export interface HardFilterRuleStat {
  ruleCode: string;
  ruleLabel: string;
  rejectedCount: number;
  rejectedUnitIds: string[];
  sampleReason: string;
}

export interface HardConstraintReport {
  totalUnitsEvaluated: number;
  sameTypeCount: number;
  passedCount: number;
  eliminatedCount: number;
  breakdown: HardFilterRuleStat[];
}

export interface SoftScoreBreakdown {
  neighborLeftRightPct: number | null;
  neighborUpDownPct: number | null;
  neighborCombinedPct: number;
  neighborWeightPct: number;
  roommatePct: number | null;
  roommateWeightPct: number;
  roommateNote: string;
  commuteScore: number;
  commuteWeightPct: number;
  preferenceScore: number;
  preferenceWeightPct: number;
  preferenceNote: string;
  maintenancePenalty: number;
  weightedTotal: number;
}

export interface PrioritySummary {
  tierRank: 1 | 2;
  tierLabel: string;
  requestTypeLabel: string;
  hasCompetingNewRequests: boolean;
  hasHigherPriorityInQueue: boolean;
  priorityNote: string;
  tieBreakers: string[];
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
  breakdown: SoftScoreBreakdown;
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
  eligibility: EligibilityResult;
  hardFilterReport: HardConstraintReport;
  prioritySummary: PrioritySummary;
  options: AllocationOption[];
  reasons: string[];
  fairnessSummary: FairnessSummary | null;
}

export type HeatmapTimeRange = '30D' | '90D' | '1Y' | 'ALL';
export type HeatmapTierLevel = 'NONE' | 'LOW' | 'MEDIUM' | 'HIGH';

export interface HeatmapTierMeta {
  level: HeatmapTierLevel;
  label: string;
  rangeLabel: string;
  minCount: number;
  fillHex: string;
  strokeHex: string;
  textHex: string;
  pillBgHex: string;
  pillTextHex: string;
  badgeClass: string;
  barClass: string;
  threeBodyHex: number;
  threeRoofHex: number;
  threePillarHex: number;
}

export interface HeatmapCategoryCount {
  category: string;
  count: number;
  openCount: number;
  sharePct: number;
}

export interface UnitRepairFrequencyStat {
  unitId: string;
  count: number;
  openCount: number;
  completedCount: number;
  hazardCount: number;
  urgentCount: number;
  tier: HeatmapTierMeta;
  topCategory: string | null;
  categoryBreakdown: HeatmapCategoryCount[];
  latestRepairDate: string | null;
  tickets: RepairTicket[];
}

export interface BuildingRepairFrequencyStat {
  building: string;
  zoneLabel: string;
  unitCount: number;
  totalRepairs: number;
  openRepairs: number;
  highTierUnits: number;
  mediumTierUnits: number;
  maxUnitRepairs: number;
  avgRepairsPerUnit: number;
  topCategory: string | null;
  tier: HeatmapTierMeta;
}


export type AnalyticsUnitTypeFilter = 'ALL' | 'HOUSE' | 'DORM';

export interface RepairBreakdownCounts {
  total: number;
  open: number;
  completed: number;
  hazardous: number;
  urgent: number;
  normalOpen: number;
  houseCount: number;
  dormCount: number;
}

export interface RepairMonthlyBucket extends RepairBreakdownCounts {
  monthIndex: number; // 1..12
  monthKey: string; // '01'..'12'
  shortLabel: string; // 'ม.ค.'..'ธ.ค.'
  fullLabel: string; // 'มกราคม'..'ธันวาคม'
}

export interface RepairYearlyBucket extends RepairBreakdownCounts {
  year: string;
  thaiYear: string;
  yoyDeltaCount: number | null;
  yoyDeltaPct: number | null;
  activeCategoriesCount: number;
}

export interface RepairCategoryStat extends RepairBreakdownCounts {
  category: string;
  isSupportedCategory: boolean;
  hasActualRepairs: boolean;
  sharePct: number;
}

export interface RepairCategorySummaryResult {
  categories: RepairCategoryStat[];
  supportedTotal: number;
  supportedWithRepairsCount: number;
  extraActualCategoriesCount: number;
  totalRepairs: number;
}
