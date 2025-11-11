declare global {
  interface Window {
    __SRD_RELOAD_STATUS?: {
      state: string;
      attempts?: number;
      lastError?: string | null;
    };
  }
}
export {};