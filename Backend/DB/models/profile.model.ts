export type UserRole = 'admin' | 'staff';
export type UserStatus = 'online' | 'offline';

export interface Profile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  created_at: string;
}

export const PROFILES_TABLE = 'profiles';
export const PROFILE_COLUMNS = 'id,name,email,role,status,created_at';
