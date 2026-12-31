'use client';

import { useState, useCallback } from 'react';
import { usePin } from './usePin';
import { useAlert } from './useAlert';
import { useAuth } from './useAuth';
import { useAuthStore } from '@/store/auth.store';

interface PINVerificationOptions {
  onSuccess: () => Promise<void> | void;
  onError?: (error: Error) => void;
  onCancel?: () => void;
  requirePINSetup?: boolean;
}

interface PINVerificationState {
  showModal: boolean;
  isVerifying: boolean;
  error: string | null;
  isPinLocked: boolean;
  lockoutCountdown: number | null;
  showPinSetupPrompt: boolean;
}

/**
 * Hook for managing PIN verification in transaction flows
 * 
 * Usage:
 * ```typescript
 * const { openPINVerification, isPINVerified, ...state } = usePINVerification();
 * 
 * const handleWithdrawal = async () => {
 *   await openPINVerification({
 *     onSuccess: async () => {
 *       await performWithdrawal();
 *     },
 *     onError: (err) => console.error('Failed:', err),
 *   });
 * };
 * 
 * return (
 *   <>
 *     <Button onClick={handleWithdrawal}>Withdraw</Button>
 *     {state.modal}
 *   </>
 * );
 * ```
 */
export function usePINVerification() {
  const { user } = useAuth();
  const { pinStatus } = useAuthStore();
  const { verifyPin, isPinLocked, lockoutCountdown } = usePin();
  const { error: showError } = useAlert();

  const [state, setState] = useState<PINVerificationState>({
    showModal: false,
    isVerifying: false,
    error: null,
    isPinLocked: false,
    lockoutCountdown: null,
    showPinSetupPrompt: false,
  });

  const [options, setOptions] = useState<PINVerificationOptions | null>(null);

  /**
   * Check if user has PIN set and show setup modal if not
   */
  const checkPINSetup = useCallback((): boolean => {
    if (!pinStatus?.has_pin) {
      setState((prev) => ({
        ...prev,
        showModal: false,
        showPinSetupPrompt: true,
      }));
      showError(
        'You have not set a transaction PIN yet. Please set one up to continue.'
      );
      return false;
    }
    return true;
  }, [pinStatus?.has_pin, showError]);

  /**
   * Open PIN verification modal
   */
  const openPINVerification = useCallback(
    async (opts: PINVerificationOptions) => {
      // Check if PIN is set
      if (opts.requirePINSetup !== false && !checkPINSetup()) {
        opts.onError?.(new Error('PIN_NOT_SET'));
        return;
      }

      // Check if PIN is locked
      if (isPinLocked || pinStatus?.is_locked) {
        const remainingSeconds = pinStatus?.remaining_seconds || 1800; // Default to 30 minutes

        setState({
          showModal: false,
          isVerifying: false,
          error: `Your PIN is locked. Try again in ${Math.ceil(remainingSeconds / 60)} minutes.`,
          isPinLocked: true,
          lockoutCountdown: remainingSeconds > 0 ? remainingSeconds : null,
          showPinSetupPrompt: false,
        });
        opts.onError?.(new Error('PIN_LOCKED'));
        return;
      }

      // Store options and open modal
      setOptions(opts);
      setState({
        showModal: true,
        isVerifying: false,
        error: null,
        isPinLocked: false,
        lockoutCountdown: null,
        showPinSetupPrompt: false,
      });
    },
    [pinStatus?.is_locked, pinStatus?.remaining_seconds, isPinLocked, checkPINSetup]
  );

  /**
   * Handle PIN verification
   */
  const handlePINVerify = useCallback(
    async (pin: string) => {
      setState((prev) => ({ ...prev, isVerifying: true }));
      try {
        await verifyPin(pin);
        
        // Call the success callback
        if (options?.onSuccess) {
          await options.onSuccess();
        }
        
        // Close modal on success
        setState({
          showModal: false,
          isVerifying: false,
          error: null,
          isPinLocked: false,
          lockoutCountdown: null,
          showPinSetupPrompt: false,
        });
      } catch (error: any) {
        // Handle different error scenarios
        if (error.code === 'PIN_LOCKED' || error.message === 'PIN_LOCKED') {
          const remainingSeconds = error.data?.remaining_seconds || 1800;
          setState({
            showModal: true,
            isVerifying: false,
            error: `Your PIN is locked. Try again in ${Math.ceil(remainingSeconds / 60)} minutes.`,
            isPinLocked: true,
            lockoutCountdown: remainingSeconds,
            showPinSetupPrompt: false,
          });
        } else if (error.code === 'INVALID_PIN') {
          const remaining = error.data?.remaining_attempts;
          let message = 'Invalid PIN.';
          if (remaining === 0) {
            message = 'Too many failed attempts. Your PIN is now locked for 30 minutes.';
            setState({
              showModal: true,
              isVerifying: false,
              error: message,
              isPinLocked: true,
              lockoutCountdown: 1800,
              showPinSetupPrompt: false,
            });
          } else if (remaining === 1) {
            message = `Invalid PIN. 1 attempt remaining.`;
            setState({
              showModal: true,
              isVerifying: false,
              error: message,
              isPinLocked: false,
              lockoutCountdown: null,
              showPinSetupPrompt: false,
            });
          } else {
            message = `Invalid PIN. ${remaining} attempts remaining.`;
            setState({
              showModal: true,
              isVerifying: false,
              error: message,
              isPinLocked: false,
              lockoutCountdown: null,
              showPinSetupPrompt: false,
            });
          }
        } else if (error.code === 'PIN_NOT_SET') {
          setState({
            showModal: false,
            isVerifying: false,
            error: "You haven't set a transaction PIN yet. Please set one up to continue.",
            isPinLocked: false,
            lockoutCountdown: null,
            showPinSetupPrompt: true,
          });
        } else {
          setState({
            showModal: true,
            isVerifying: false,
            error: error.message || 'PIN verification failed. Please try again.',
            isPinLocked: false,
            lockoutCountdown: null,
            showPinSetupPrompt: false,
          });
        }
        options?.onError?.(error);
      } finally {
        setState((prev) => ({ ...prev, isVerifying: false }));
      }
    },
    [verifyPin, options]
  );

  /**
   * Close modal and cancel transaction
   */
  const closePINVerification = useCallback(() => {
    setState({
      showModal: false,
      isVerifying: false,
      error: null,
      isPinLocked: false,
      lockoutCountdown: null,
      showPinSetupPrompt: false,
    });
    options?.onCancel?.();
  }, [options]);

  const closePinSetupPrompt = useCallback(() => {
    setState((prev) => ({ ...prev, showPinSetupPrompt: false }));
  }, []);

  return {
    ...state,
    openPINVerification,
    closePINVerification,
    closePinSetupPrompt,
    handlePINVerify,
    hasPIN: !!pinStatus?.has_pin,
  };
}
