const KEY = "settings";

/** Default number of tabs the popup shows (0 means "all"). */
export const DEFAULT_POPUP_LIMIT = 8;

/** Allowed choices offered in the popup UI; 0 = show all. */
export const POPUP_LIMIT_CHOICES = [5, 8, 10, 15, 20, 0];

/**
 * Read the popup tab-count limit from sync storage, falling back to the default.
 * All browser access goes through the injected facade so this stays unit-testable.
 */
export async function getPopupLimit(browser) {
  const res = await browser.storage.sync.get(KEY);
  const settings = res[KEY] || {};
  const value = settings.popupLimit;
  return Number.isInteger(value) && value >= 0 ? value : DEFAULT_POPUP_LIMIT;
}

/** Persist the popup tab-count limit (0 = show all). */
export async function setPopupLimit(browser, limit) {
  const res = await browser.storage.sync.get(KEY);
  const settings = res[KEY] || {};
  settings.popupLimit = Number.isInteger(limit) && limit >= 0 ? limit : DEFAULT_POPUP_LIMIT;
  await browser.storage.sync.set({ [KEY]: settings });
  return settings.popupLimit;
}

/** Apply a limit to an ordered list (0 or negative = no limit). */
export function applyLimit(items, limit) {
  return limit > 0 ? items.slice(0, limit) : items;
}
