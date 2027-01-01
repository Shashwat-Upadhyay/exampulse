/// <reference types="vite/client" />

interface Window {
  mindcase?: {
    start?: () => void;
    finish?: () => void;
  };
}
