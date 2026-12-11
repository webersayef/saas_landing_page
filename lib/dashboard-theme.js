// Phase 17 — tenant dashboard menu-theme preference.
// Light is the owner's default design; dark swaps ONLY the left
// menu/sidebar panel tokens (Phase 19 owner correction — the
// content area always stays white). The choice is stored
// server-side on the user record (modules.dashboard.theme, the
// existing per-tenant jsonb) so it follows the account, and the
// dashboard layout passes it down for a no-flash first paint.
export const DASHBOARD_THEMES = ['light', 'dark'];

export function cleanDashboardTheme(value) {
  return value === 'dark' ? 'dark' : 'light';
}

export function getDashboardTheme(user) {
  return cleanDashboardTheme(user?.modules?.dashboard?.theme);
}
