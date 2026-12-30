export interface CustomerPrincipal {
  userId: number;
  mobile: string;
  fullName: string;
}

export interface AdminPrincipal {
  adminId: number;
  username: string;
  displayName: string;
  role: 'OWNER' | 'STAFF';
}

export interface AppHonoEnv {
  Bindings: Env;
  Variables: {
    customer?: CustomerPrincipal;
    admin?: AdminPrincipal;
  };
}
