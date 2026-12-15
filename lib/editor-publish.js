// Phase 29 — editor Publish state (Elementor model): the Publish
// button stays disabled until something actually changes, enables
// on any change, and disables again once published. Pure helpers
// shared by the editor UI and the tests.

// Snapshot comparison: `savedSnap` is the JSON of the last
// loaded/published editor state; anything different is unpublished.
export function isEditorDirty(current, savedSnap) {
  if (savedSnap == null) return false; // still loading
  return JSON.stringify(current) !== savedSnap;
}

export function canPublish({ dirty, saving } = {}) {
  return !!dirty && !saving;
}
