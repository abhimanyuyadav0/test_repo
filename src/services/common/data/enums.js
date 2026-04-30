/**
 * Central enum config for all frontend apps.
 * Single source of truth – backend defines enums, frontends fetch on load.
 * Add new apps here; each app gets its enums via GET /api/common/enums?app=<appId>
 *
 * Structure per app is flexible – use whatever keys your app needs.
 *
 * task-deck boardColumns: default columns when a project has no custom columns.
 * Projects can override via project.boardColumns (add/remove/reorder).
 */
export const ENUMS = {
  'task-deck': {
    /** Default board columns – used when project has no custom boardColumns */
    boardColumns: [
      { id: 'open', label: 'To Do' },
      { id: 'in-progress', label: 'In Progress' },
      { id: 'resolved', label: 'Resolved' },
      { id: 'closed', label: 'Closed' },
    ],
    priorityLabels: {
      low: 'Low',
      medium: 'Medium',
      high: 'High',
      urgent: 'Urgent',
    },
    priorityColors: {
      low: 'bg-zinc-500',
      medium: 'bg-blue-500',
      high: 'bg-amber-500',
      urgent: 'bg-red-500',
    },
    categoryLabels: {
      technical: 'Technical',
      billing: 'Billing',
      account: 'Account',
      feature: 'Feature',
      bug: 'Bug',
      other: 'Other',
    },
    categories: ['feature', 'bug', 'technical', 'billing', 'account', 'other'],
    priorities: ['low', 'medium', 'high', 'urgent'],
  },
  // Future: add community, managements, etc.
  // community: { ... },
  // managements: { ... },
};
