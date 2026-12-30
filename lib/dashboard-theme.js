// Phase 17/74 — tenant dashboard menu-theme preference.
// Black (dark) is now the owner's default sidebar in BOTH
// dashboard designs; white (light) is the user's switch in
// Settings. Either way ONLY the left menu/sidebar panel changes
// (Phase 19 owner correction — the content area always stays
// white). The choice is stored server-side on the user record
// (modules.dashboard.theme, the existing per-tenant jsonb) so it
// follows the account, and the dashboard layout passes it down
// for a no-flash first paint.
//
// themeVersion 2 marks a choice made after the black-default
// switch (Phase 74). A theme saved before that — when white was
// the default and may never have been a deliberate pick — is
// ignored once, so everyone really gets the black default; the
// next Settings pick (white or black) saves with version 2 and
// sticks from then on.
export const DASHBOARD_THEMES = ['light', 'dark'];
export const DASHBOARD_THEME_VERSION = 2;

export function cleanDashboardTheme(value) {
  return value === 'light' ? 'light' : 'dark';
}

export function getDashboardTheme(user) {
  const dash = user?.modules?.dashboard;
  if (dash?.themeVersion !== DASHBOARD_THEME_VERSION) return 'dark';
  return cleanDashboardTheme(dash.theme);
}
