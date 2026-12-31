import type { NodeCredentials } from '@jam-nodes/core';
import { fetchWithRetry } from '../../utils/http.js';

const FSOME_API_BASE = 'https://fsome.com/api/v2';

/**
 * POST a JSON body to the FSOME API and return the parsed answer.
 */
export async function fsomePost(
  credentials: NodeCredentials | undefined,
  path: string,
  body: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const apiKey = credentials?.fsome?.apiKey;
  if (!apiKey) {
    throw new Error('FSOME API key not configured. Please provide context.credentials.fsome.apiKey.');
  }

  const response = await fetchWithRetry(
    `${FSOME_API_BASE}${path}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'X-FSOME-Client': 'jam-nodes',
      },
      body: JSON.stringify(body),
    },
    { maxRetries: 3, backoffMs: 1000, timeoutMs: 40000 }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`FSOME API error: ${response.status} - ${errorText}`);
  }
  return (await response.json()) as Record<string, unknown>;
}

/** Drop filters that were left empty */
export function filled(filters: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(filters).filter(([, v]) => v !== undefined && v !== '' && !(Array.isArray(v) && v.length === 0))
  );
}
