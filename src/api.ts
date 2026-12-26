export const BACKEND_URL = (import.meta.env.VITE_BACKEND_URL || '').replace(/\/+$/, '');

export function apiUrl(path: string): string {
  return `${BACKEND_URL}${path}`;
}

export function mediaUrl(path?: string | null): string | null | undefined {
  if (!path) return path;
  if (/^https?:\/\//i.test(path)) return path;
  return `${BACKEND_URL}${path}`;
}
