// Phase 34 — the page editor opens FULL SCREEN like Elementor:
// no dashboard sidebar/menu on the editor route, the left editing
// panel + right canvas fill the whole screen. Every other
// dashboard route keeps the sidebar unchanged. Pure helper shared
// by DashboardNav (shell switch) and the tests.
const EDITOR_PATH = /^\/dashboard\/pages\/[^/]+\/edit\/?$/;

export function isEditorPath(pathname) {
  return EDITOR_PATH.test(String(pathname || ''));
}
