/**
 * Max height for the Find results so the search field and rows stay above the keyboard.
 * `chrome` is the title, field, and sheet padding above the list.
 */
export function findListMaxHeight(windowHeight: number, keyboardHeight: number, topInset: number, chrome = 160): number {
  const available = windowHeight - Math.max(0, keyboardHeight) - Math.max(0, topInset) - chrome;
  if (keyboardHeight > 0) return Math.max(0, Math.round(available));
  return Math.max(120, Math.round(Math.min(available, 440)));
}
