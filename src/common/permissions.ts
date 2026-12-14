export enum Role {
  SUPER_ADMIN = 'super_admin',
  ADMIN = 'admin',
  MANAGER = 'manager',
  SALES = 'sales',
}

export enum Permission {
  LEADS_VIEW = 'leads.view',
  LEADS_CREATE = 'leads.create',
  LEADS_EDIT = 'leads.edit',
  LEADS_DELETE = 'leads.delete',
  LEADS_ASSIGN = 'leads.assign',
  LEADS_IMPORT = 'leads.import',
  LEADS_EXPORT = 'leads.export',
  LEADS_STATUS = 'leads.status',
  LEADS_COMMENT = 'leads.comment',
  LEADS_NOTE = 'leads.note',
  TASKS_MANAGE = 'tasks.manage',
  STATS_VIEW = 'stats.view',
  USERS_VIEW = 'users.view',
  USERS_MANAGE = 'users.manage',
}

/** Position in the strict tree: each user's parent must be exactly one level above. */
export const ROLE_LEVEL: Record<Role, number> = {
  [Role.SUPER_ADMIN]: 0,
  [Role.ADMIN]: 1,
  [Role.MANAGER]: 2,
  [Role.SALES]: 3,
};

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  [Role.SUPER_ADMIN]: Object.values(Permission),
  [Role.ADMIN]: [
    Permission.LEADS_VIEW,
    Permission.LEADS_IMPORT,
    Permission.LEADS_ASSIGN,
    Permission.LEADS_STATUS,
    Permission.LEADS_COMMENT,
    Permission.LEADS_NOTE,
    Permission.STATS_VIEW,
    Permission.USERS_VIEW,
    Permission.USERS_MANAGE,
  ],
  [Role.MANAGER]: [
    Permission.LEADS_VIEW,
    Permission.LEADS_EDIT,
    Permission.LEADS_ASSIGN,
    Permission.LEADS_STATUS,
    Permission.LEADS_COMMENT,
    Permission.LEADS_NOTE,
    Permission.USERS_VIEW,
  ],
  [Role.SALES]: [
    Permission.LEADS_VIEW,
    Permission.LEADS_EDIT,
    Permission.LEADS_STATUS,
    Permission.LEADS_COMMENT,
    Permission.LEADS_NOTE,
    Permission.TASKS_MANAGE,
  ],
};

export const LEAD_STATUSES = [
  'new',
  'contacted',
  'qualified',
  'proposal',
  'won',
  'lost',
  'Fresh',
  'New',
  'Follow Up',
  'Call Later',
  'Call Back',
  'No ANswer',
  'Intersted',
  'Interested',
  'FTD',
  'Will Deposit',
  'Not Intersted',
  'Not Interested',
  'Wrong Info',
  'Duplicate',
  'Moved',
] as const;
