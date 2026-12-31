/**
 * Helpers for identifying transaction PIN related errors returned by the API.
 */

export const PIN_SETUP_ROUTE = '/dashboard/settings/pin';

export const PIN_NOT_SET_MESSAGE =
  "You haven't set a transaction PIN yet. Please set one up to continue.";

/**
 * Returns true when an error indicates the authenticated user has not set a
 * transaction PIN yet. The backend can return this either as:
 * - { code: 'PIN_NOT_SET' } from the PIN endpoints
 * - a 403/400 with a message such as "Transaction PIN is required..." from VTU
 */
export function isPinNotSetError(error: any): boolean {
  if (!error) return false;

  const code =
    error.code ||
    error.error_code ||
    error.response?.data?.code ||
    error.response?.data?.error_code;

  if (code === 'PIN_NOT_SET') return true;

  const messages = [
    error.message,
    error.originalMessage,
    error.response?.data?.message,
  ]
    .filter(Boolean)
    .map((message: unknown) => String(message).toLowerCase());

  return messages.some(
    (message) =>
      message.includes('pin not set') ||
      message.includes('transaction pin is not set') ||
      message.includes('transaction pin is required') ||
      (message.includes('set your pin') && message.includes('before')) ||
      (message.includes('set a pin') && message.includes('transaction'))
  );
}
