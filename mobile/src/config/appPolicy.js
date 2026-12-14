/**
 * Centralized Read-Only / Selective Write Access Policy for Vishwakarma CRM Mobile.
 * By default every module is strictly READ-ONLY; specific actions can be flipped later in one place.
 */
export const APP_POLICY = Object.freeze({
  readOnlyMode: process.env.EXPO_PUBLIC_APP_MODE !== 'CUSTOM_EDIT',
  allowedMutations: Object.freeze({
    // Flip any specific flag to true in future when requested (all false = strict read-only)
    addLeadRemark: false,
    completeFollowUp: false,
    updateLeadStatus: false
  })
});

export const canMobilePerform = (actionKey) => {
  if (!APP_POLICY.readOnlyMode) return true;
  return Boolean(APP_POLICY.allowedMutations[actionKey]);
};

