import { localBackend } from './local';
import { supabaseBackend } from './supabase';
import type { Backend } from './types';

/** Flip provider to 'supabase' once the server is set up. Nothing else in the app changes. */
export const BACKEND_CONFIG = {
  provider: 'local' as 'local' | 'supabase',
  supabaseUrl: '',
  supabaseAnonKey: '',
};

export const api: Backend = BACKEND_CONFIG.provider === 'supabase' ? supabaseBackend : localBackend;
export const errMsg = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Try again.');
export * from './types';
