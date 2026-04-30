/**
 * Application-wide constants
 * Centralized constants to avoid typos and ensure consistency
 */

// User Roles
export const ROLES = {
  SUPERADMIN: 'superadmin',
  ADMIN: 'admin',
  COMPANY: 'company',
  EMPLOYEE: 'employee',
  USER: 'user',
};

// User Statuses
export const USER_STATUS = {
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  ACTIVE: 'active',
  INACTIVE: 'inactive',
};

// Company Statuses
export const COMPANY_STATUS = {
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  BLOCKED: 'blocked',
};

// Job Application Statuses
export const JOB_APPLICATION_STATUS = {
  APPLIED: 'applied',
  SCREENING: 'screening',
  INTERVIEW: 'interview',
  ACCEPTED: 'accepted',
  REJECTED: 'rejected',
  WITHDRAWN: 'withdrawn',
};

// KYC Statuses
export const KYC_STATUS = {
  VERIFIED: 'VERIFIED',
  PENDING: 'PENDING',
  REJECTED: 'REJECTED',
};

// Employment Statuses
export const EMPLOYMENT_STATUS = {
  EMPLOYED: 'employed',
  UNEMPLOYED: 'unemployed',
};

// Subscription Plans
export const SUBSCRIPTION_PLANS = {
  BASIC: 'Basic',
  STANDARD: 'Standard',
  PREMIUM: 'Premium',
};

// Ticket Statuses (if needed)
export const TICKET_STATUS = {
  OPEN: 'open',
  IN_PROGRESS: 'in_progress',
  RESOLVED: 'resolved',
  CLOSED: 'closed',
};

// Helper functions to check roles
export const isSuperAdmin = (role) => role === ROLES.SUPERADMIN;
export const isAdmin = (role) => role === ROLES.ADMIN;
export const isCompany = (role) => role === ROLES.COMPANY;
export const isEmployee = (role) => role === ROLES.EMPLOYEE;
export const isHR = (role) => role === ROLES.HR;

// Helper functions to check statuses
export const isApproved = (status) => status === USER_STATUS.APPROVED || status === COMPANY_STATUS.APPROVED;
export const isPending = (status) => status === USER_STATUS.PENDING || status === COMPANY_STATUS.PENDING;
export const isRejected = (status) => status === USER_STATUS.REJECTED || status === COMPANY_STATUS.REJECTED;
export const isBlocked = (status) => status === COMPANY_STATUS.BLOCKED;

