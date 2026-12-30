/**
 * Single source of truth for the backend API base URL.
 *
 * `NEXT_PUBLIC_*` variables are inlined by Next.js at build time, so on Vercel
 * the value must exist in the project's environment variables before building.
 * The fallback intentionally points to the current production API so a missing
 * env var can never silently send traffic to a legacy gateway.
 */
export const DEFAULT_API_BASE_URL = 'https://api.remopay.remonode.com/api/v1';

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || DEFAULT_API_BASE_URL
).replace(/\/+$/, '');
