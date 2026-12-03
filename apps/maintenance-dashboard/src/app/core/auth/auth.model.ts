export interface AuthUser {
  id: string;
  username: string;
  email: string;
  role: 'admin' | 'operator' | 'viewer';
  token: string;
  permissions: string[];
}

export interface LoginCredentials {
  username: string;
  password: string;
}

export interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
}

export const initialAuthState: AuthState = {
  user: null,
  isAuthenticated: false,
  isLoading: false,
  error: null,
};

export const ROLES = {
  ADMIN: 'admin',
  OPERATOR: 'operator',
  VIEWER: 'viewer',
} as const;

export const PERMISSIONS = {
  VIEW_APPLICATIONS: 'view:applications',
  VIEW_INCIDENTS: 'view:incidents',
  VIEW_DASHBOARD: 'view:dashboard',
  APPROVE_RECOVERY: 'approve:recovery',
  EXECUTE_RECOVERY: 'execute:recovery',
  MANAGE_POLICIES: 'manage:policies',
  VIEW_AI_INSIGHTS: 'view:ai-insights',
} as const;

export const ROLE_PERMISSIONS: Record<string, string[]> = {
  [ROLES.ADMIN]: Object.values(PERMISSIONS),
  [ROLES.OPERATOR]: [
    PERMISSIONS.VIEW_APPLICATIONS,
    PERMISSIONS.VIEW_INCIDENTS,
    PERMISSIONS.VIEW_DASHBOARD,
    PERMISSIONS.APPROVE_RECOVERY,
    PERMISSIONS.VIEW_AI_INSIGHTS,
  ],
  [ROLES.VIEWER]: [
    PERMISSIONS.VIEW_APPLICATIONS,
    PERMISSIONS.VIEW_INCIDENTS,
    PERMISSIONS.VIEW_DASHBOARD,
    PERMISSIONS.VIEW_AI_INSIGHTS,
  ],
};
