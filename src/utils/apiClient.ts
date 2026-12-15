/**
 * NutriMind Resilient API Client
 * Automatically retries on status 429 (Rate Limit) and 503 (Service Unavailable)
 * and guarantees non-crashing fallbacks.
 */

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  mode?: string;
  error?: string;
  [key: string]: any;
}

export async function fetchWithRetry<T = any>(
  url: string,
  options: RequestInit = {},
  maxRetries = 2
): Promise<ApiResponse<T>> {
  let attempt = 0;

  while (attempt <= maxRetries) {
    try {
      const response = await fetch(url, options);

      // If status 429 or 503, wait and retry
      if ((response.status === 429 || response.status === 503) && attempt < maxRetries) {
        attempt++;
        const backoff = Math.min(2000, Math.pow(2, attempt) * 400 + Math.random() * 200);
        console.warn(`[ApiClient] Received HTTP ${response.status}. Retrying (${attempt}/${maxRetries}) after ${Math.round(backoff)}ms...`);
        await new Promise((r) => setTimeout(r, backoff));
        continue;
      }

      if (!response.ok) {
        // Attempt to parse json error if provided
        try {
          const errData = await response.json();
          return {
            success: false,
            error: errData.error || `HTTP ${response.status}`,
            ...errData,
          };
        } catch {
          return {
            success: false,
            error: `HTTP error ${response.status}: ${response.statusText}`,
          };
        }
      }

      const json = await response.json();
      return json;
    } catch (networkErr: any) {
      if (attempt < maxRetries) {
        attempt++;
        const backoff = Math.min(2000, Math.pow(2, attempt) * 400);
        await new Promise((r) => setTimeout(r, backoff));
      } else {
        return {
          success: false,
          error: networkErr?.message || 'Network connection issue',
        };
      }
    }
  }

  return {
    success: false,
    error: 'Request failed after retries',
  };
}
