/**
 * Client-side authentication types
 */

export type AuthState =
  | 'unauthenticated'
  | 'authenticating'
  | 'authenticated'
  | 'refreshing'
  | 'expired'
  | 'error';

export interface AuthTokens {
  accessToken: string;
  refreshToken?: string;
}

export interface StorageAdapter {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

export interface TungstenClientOptions {
  storage?: StorageAdapter;
  refreshEndpoint?: string;
  onStateChange?: (state: AuthState) => void;
  onError?: (error: Error) => void;
}

export interface AuthStateData {
  state: AuthState;
  accessToken?: string;
  error?: Error;
}
