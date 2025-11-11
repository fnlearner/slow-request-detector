// Global type declarations for Chrome extension environment
/// <reference types="chrome" />

// Legacy window augmentation removed (React uses postMessage only)
declare global {
  interface Window {}
}

export {};