export const MAX_CONDITIONS_PER_RULE = 50;
export const MAX_RULES_PER_USER = 1000;

export const TOO_MANY_CONDITIONS_MESSAGE = `Too many conditions. Maximum allowed: ${MAX_CONDITIONS_PER_RULE}`;
export const TOO_MANY_RULES_MESSAGE = `Too many rules. Maximum allowed: ${MAX_RULES_PER_USER}`;
export const INVALID_PATTERN_MESSAGE =
  'Invalid regular expression. Lookaheads, backreferences and patterns over 2000 characters are not supported.';
