import type { Sector } from './asset.contract.js';
import type { SoftwareCategory } from './software.contract.js';

export type DashboardPhysical = {
  active: number;
  inactive: number;
  totalValueCents: number;
  addedLast30: number;
  byType: { typeId: string; label: string; count: number }[];
  bySector: { sector: Sector; count: number }[];
  employeeOwned: number;
  createdPerMonth: { month: string; count: number }[];
  warrantiesExpiring: {
    id: string;
    identifier: string;
    label: string | null;
    typeId: string;
    brand: string;
    model: string;
    warrantyEndDate: string;
  }[];
  expiredWarranties: number;
};

export type DashboardSoftware = {
  active: number;
  annualCostCents: number;
  oneTimeCents: number;
  byCategory: { category: SoftwareCategory; count: number; annualCostCents: number }[];
  expiring: {
    id: string;
    name: string;
    publisher: string;
    version: string | null;
    expiryDate: string;
    autoRenew: boolean;
  }[];
  expiredCount: number;
  manualExpiring: number;
  seats: { id: string; name: string; seats: number; used: number }[];
  totalSeats: number;
  usedSeats: number;
  overAllocated: number;
};

export type DashboardTasks = {
  /** `team`: own tasks plus those of the teams open to the user. */
  scope: 'all' | 'team' | 'mine';
  overdue: number;
  dueThisWeek: number;
  dueThisMonth: number;
  noDueDate: number;
  unassigned: number | null;
  doneLast30: number;
  byTeam: { teamId: string | null; name: string; overdue: number; upcoming: number }[];
  mine: { overdue: number; upcoming: number } | null;
};

export type Dashboard = {
  generatedAt: string;
  months: number;
  physical: DashboardPhysical | null;
  software: DashboardSoftware | null;
  tasks: DashboardTasks | null;
};
