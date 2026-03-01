/**
 * Tungsten Client - Framework-agnostic browser authentication
 */

import type {
  AuthState,
  AuthTokens,
  StorageAdapter,
  TungstenClientOptions,
  AuthStateData,
} from './types';

const STORAGE_KEYS = {
  ACCESS_TOKEN: 'tungsten:access_token',
  REFRESH_TOKEN: 'tungsten:refresh_token',
};

export class TungstenClient {
  private state: AuthState = 'unauthenticated';
  private accessToken?: string;
  private refreshToken?: string;
  private storage: StorageAdapter;
  private refreshEndpoint: string;
  private refreshPromise?: Promise<void>;
  private listeners: Set<(data: AuthStateData) => void> = new Set();
  private broadcastChannel?: BroadcastChannel;

  constructor(options: TungstenClientOptions = {}) {
    this.storage = options.storage || this.createDefaultStorage();
    this.refreshEndpoint = options.refreshEndpoint || '/api/auth/refresh';

    if (options.onStateChange) {
      this.listeners.add((data) => options.onStateChange!(data.state));
    }

    if (options.onError) {
      this.listeners.add((data) => {
        if (data.error) options.onError!(data.error);
      });
    }

    this.loadFromStorage();
    this.setupBroadcastChannel();
  }

  private createDefaultStorage(): StorageAdapter {
    return {
      get: (key) => localStorage.getItem(key),
      set: (key, value) => localStorage.setItem(key, value),
      remove: (key) => localStorage.removeItem(key),
    };
  }

  private setupBroadcastChannel(): void {
    if (typeof BroadcastChannel !== 'undefined') {
      this.broadcastChannel = new BroadcastChannel('tungsten:auth');
      this.broadcastChannel.onmessage = (event) => {
        if (event.data.type === 'logout') {
          this.handleLogout();
        } else if (event.data.type === 'login') {
          this.loadFromStorage();
        }
      };
    }
  }

  private loadFromStorage(): void {
    const accessToken = this.storage.get(STORAGE_KEYS.ACCESS_TOKEN);
    const refreshToken = this.storage.get(STORAGE_KEYS.REFRESH_TOKEN);

    if (accessToken) {
      this.accessToken = accessToken;
      this.refreshToken = refreshToken || undefined;
      this.setState('authenticated');
    }
  }

  private setState(state: AuthState, error?: Error): void {
    this.state = state;
    const data: AuthStateData = {
      state,
      accessToken: this.accessToken,
      error,
    };
    this.listeners.forEach((listener) => listener(data));
  }

  login(tokens: AuthTokens): void {
    this.accessToken = tokens.accessToken;
    this.refreshToken = tokens.refreshToken;

    this.storage.set(STORAGE_KEYS.ACCESS_TOKEN, tokens.accessToken);
    if (tokens.refreshToken) {
      this.storage.set(STORAGE_KEYS.REFRESH_TOKEN, tokens.refreshToken);
    }

    this.setState('authenticated');
    this.broadcastChannel?.postMessage({ type: 'login' });
  }

  logout(): void {
    this.handleLogout();
    this.broadcastChannel?.postMessage({ type: 'logout' });
  }

  private handleLogout(): void {
    this.accessToken = undefined;
    this.refreshToken = undefined;
    this.storage.remove(STORAGE_KEYS.ACCESS_TOKEN);
    this.storage.remove(STORAGE_KEYS.REFRESH_TOKEN);
    this.setState('unauthenticated');
  }

  getAccessToken(): string | undefined {
    return this.accessToken;
  }

  getState(): AuthState {
    return this.state;
  }

  subscribe(listener: (data: AuthStateData) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  async fetch(url: string, init?: RequestInit): Promise<Response> {
    const headers = new Headers(init?.headers);

    if (this.accessToken) {
      headers.set('Authorization', `Bearer ${this.accessToken}`);
    }

    let response = await fetch(url, { ...init, headers });

    if (response.status === 401 && this.refreshToken) {
      await this.refresh();

      if (this.accessToken) {
        headers.set('Authorization', `Bearer ${this.accessToken}`);
        response = await fetch(url, { ...init, headers });
      }
    }

    return response;
  }

  private async refresh(): Promise<void> {
    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    this.setState('refreshing');

    this.refreshPromise = (async () => {
      try {
        const response = await fetch(this.refreshEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken: this.refreshToken }),
        });

        if (!response.ok) {
          throw new Error('Refresh failed');
        }

        const data = await response.json();
        this.login(data);
      } catch (error) {
        this.setState('expired', error as Error);
        this.handleLogout();
        throw error;
      } finally {
        this.refreshPromise = undefined;
      }
    })();

    return this.refreshPromise;
  }
  destroy(): void {
    this.broadcastChannel?.close();
    this.listeners.clear();
  }
}
