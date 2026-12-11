export interface ConnectivityState {
  browserOnline: boolean;
  simulatedOffline: boolean;
  effectiveOnline: boolean;
}

type ConnectivityListener = (state: ConnectivityState) => void;

export class ConnectivityMonitor {
  private simulatedOffline = false;
  private listeners: Set<ConnectivityListener> = new Set();
  private boundHandleOnline = () => this.notify();
  private boundHandleOffline = () => this.notify();
  private started = false;

  start(): void {
    if (this.started || typeof window === 'undefined') {
      return;
    }
    window.addEventListener('online', this.boundHandleOnline);
    window.addEventListener('offline', this.boundHandleOffline);
    this.started = true;
  }

  stop(): void {
    if (!this.started || typeof window === 'undefined') {
      return;
    }
    window.removeEventListener('online', this.boundHandleOnline);
    window.removeEventListener('offline', this.boundHandleOffline);
    this.started = false;
  }

  getState(): ConnectivityState {
    const browserOnline =
      typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
        ? navigator.onLine
        : true;
    return {
      browserOnline,
      simulatedOffline: this.simulatedOffline,
      effectiveOnline: browserOnline && !this.simulatedOffline,
    };
  }

  setSimulatedOffline(offline: boolean): void {
    if (this.simulatedOffline === offline) {
      return;
    }
    this.simulatedOffline = offline;
    this.notify();
  }

  subscribe(listener: ConnectivityListener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    const snapshot = this.getState();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }
}

export const connectivityMonitor = new ConnectivityMonitor();
