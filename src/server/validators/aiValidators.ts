import type { ApiError } from '../middleware/errorHandler.ts';

function badRequest(message: string): never {
  const err: ApiError = new Error(message);
  err.statusCode = 400;
  throw err;
}

export function validateString(value: unknown, field: string, maxLen = 4000, required = false): string {
  if (value === undefined || value === null || value === '') {
    if (required) badRequest(`${field} is required.`);
    return '';
  }
  if (typeof value !== 'string') badRequest(`${field} must be a string.`);
  if (value.length > maxLen) badRequest(`${field} exceeds maximum length of ${maxLen} characters.`);
  return value.trim();
}

export function validateLanguage(lang: unknown): 'en' | 'kn' {
  if (lang === 'kn') return 'kn';
  return 'en';
}

export function validateJsonPayload(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    badRequest('Invalid JSON request body.');
  }
  return body as Record<string, unknown>;
}
