/**
 * The password rule shared by sign-up and reset password (P7-F15). It matches
 * the Supabase project's minimum length; Supabase still enforces it, this
 * only lets the form say it up front.
 */
export const MIN_PASSWORD_LENGTH = 8;

export const PASSWORD_HINT = `At least ${MIN_PASSWORD_LENGTH} characters.`;

/** Placeholders for the email and password fields on every auth form. */
export const EMAIL_PLACEHOLDER = "you@example.com";
export const PASSWORD_PLACEHOLDER = "••••••••";
