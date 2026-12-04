// Only a completed role check can deny access. Settings failures are not denials.
export async function initializeAdminPage(options: {
  check: () => Promise<{ isAdmin: boolean }>;
  onAccess: (allowed: boolean) => void;
  load: () => Promise<unknown>;
  onError: (error: unknown) => void;
}) {
  try {
    const result = await options.check();
    options.onAccess(result.isAdmin);
    if (!result.isAdmin) return;
  } catch (error) {
    options.onError(error);
    return;
  }
  try {
    await options.load();
  } catch (error) {
    options.onError(error);
  }
}