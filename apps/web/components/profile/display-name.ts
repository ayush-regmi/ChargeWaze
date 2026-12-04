/** Longest display name the API accepts (`PATCH /api/v1/me`, api §3.1e). */
export const MAX_DISPLAY_NAME_LENGTH = 128;

/**
 * The API's rule for a display name (trimmed, 1–128 characters): the error to
 * show, or `null` when `value` is fine.
 */
export function displayNameError(value: string): string | null {
  const name = value.trim();
  if (!name) return "Enter a name.";
  if (name.length > MAX_DISPLAY_NAME_LENGTH) {
    return `Use at most ${MAX_DISPLAY_NAME_LENGTH} characters.`;
  }
  return null;
}
