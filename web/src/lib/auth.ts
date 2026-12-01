// Helper for Editor Role Access using Session Storage
// Team verification is handled server-side via /api/auth/verify-pin against MySQL (table: team_accounts)

export interface TeamProfile {
  id: string;
  name: string;
  badgeColor: string; // e.g. 'emerald', 'blue', 'purple', 'amber', 'orange'
  role?: string;
  isActive?: boolean;
}

const AUTH_KEY = 'stepflow_editor_token';
const EDITOR_NAME_KEY = 'stepflow_editor_name';
const ACTIVE_TEAM_KEY = 'stepflow_active_team';

/**
 * Cek apakah user saat ini terautentikasi dalam sesi aktif.
 * Menggunakan sessionStorage agar otomatis terkunci kembali saat tab / browser ditutup.
 */
export function isEditorAuthenticated(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return sessionStorage.getItem(AUTH_KEY) === 'true';
  } catch {
    return false;
  }
}

/**
 * Mengambil profil tim yang sedang aktif pada sesi ini.
 */
export function getActiveTeam(): TeamProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(ACTIVE_TEAM_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * Mengambil nama editor (disimpan di localStorage untuk kenyamanan pre-fill nama).
 */
export function getStoredEditorName(): string {
  if (typeof window === 'undefined') return '';
  try {
    return localStorage.getItem(EDITOR_NAME_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredEditorName(name: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(EDITOR_NAME_KEY, name.trim());
  } catch { }
}

/**
 * Mengunci akses (logout) dan menghapus sesi aktif.
 */
export function logoutEditor(): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(AUTH_KEY);
    sessionStorage.removeItem(ACTIVE_TEAM_KEY);
    sessionStorage.removeItem('stepflow_teams_cache');
    localStorage.removeItem(AUTH_KEY);
  } catch { }
}

/**
 * Menyimpan sesi editor ke sessionStorage setelah lolos verifikasi server (PIN + reCAPTCHA v3).
 */
export function saveAuthenticatedSession(team: TeamProfile, editorName?: string): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(AUTH_KEY, 'true');
    sessionStorage.setItem(ACTIVE_TEAM_KEY, JSON.stringify(team));
    localStorage.removeItem(AUTH_KEY);

    if (editorName && editorName.trim()) {
      setStoredEditorName(editorName.trim());
    }
  } catch (err) {
    console.error('Failed to save session authentication:', err);
  }
}