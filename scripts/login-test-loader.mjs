/**
 * ESM loader used only by `scripts/login-test-hooks.mjs`.
 * See that file for why this cannot activate in production.
 */
const mockUrl = new URL("./login-test-firebase-admin.mjs", import.meta.url).href;

function isFirebaseAdminSpecifier(specifier) {
  if (specifier === "firebase-admin" || specifier.startsWith("firebase-admin/")) {
    return true;
  }
  return /node_modules\/firebase-admin(?:\/|$)/.test(specifier);
}

export async function resolve(specifier, context, nextResolve) {
  if (isFirebaseAdminSpecifier(specifier)) {
    return { url: mockUrl, shortCircuit: true };
  }
  return nextResolve(specifier, context);
}
