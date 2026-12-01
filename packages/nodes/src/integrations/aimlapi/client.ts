import { fetchWithRetry } from '../../utils/http.js';

/**
 * AI/ML API Toolbox endpoint. The host is fixed on purpose: the API key is
 * only ever sent to tools.aimlapi.com, and redirects are refused so the
 * Authorization header cannot be forwarded to another host.
 */
export const AIMLAPI_TOOLS_RUN_URL = 'https://tools.aimlapi.com/v1/tools/run';

/** Toolbox IDs used by the AI/ML API nodes */
export const AIMLAPI_TOOLS = {
  webSearch: 'web/search',
  readPage: 'mrscraper/scrape-markdown',
  screenshot: 'dataforseo/onpage-page-screenshot',
} as const;

export interface AimlapiToolRunResponse<T = unknown> {
  id: string;
  tool: string;
  status: string;
  is_error?: boolean;
  output?: T;
  cost?: { actual_usd?: number | null; quoted_usd?: number | null } | null;
  error?: { message?: string } | null;
}

export interface AimlapiToolRunResult<T> {
  runId: string;
  output: T;
  costUsd: number | null;
}

/**
 * Read the AI/ML API key from the execution context credentials.
 */
export function getAimlapiApiKey(
  credentials: { aimlapi?: { apiKey?: string } } | undefined
): string | undefined {
  return credentials?.aimlapi?.apiKey || undefined;
}

export const AIMLAPI_MISSING_KEY_ERROR =
  'AI/ML API key not configured. Please provide context.credentials.aimlapi.apiKey.';

/**
 * Run one Toolbox tool synchronously and return its output.
 */
export async function runAimlapiTool<T>(
  apiKey: string,
  tool: string,
  input: Record<string, unknown>,
  timeoutMs = 120000
): Promise<AimlapiToolRunResult<T>> {
  const response = await fetchWithRetry(
    AIMLAPI_TOOLS_RUN_URL,
    {
      method: 'POST',
      redirect: 'error',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ tool, input }),
    },
    { maxRetries: 2, backoffMs: 1000, timeoutMs }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`AI/ML API tool error (${tool}): ${response.status} - ${errorText}`);
  }

  const data = (await response.json()) as AimlapiToolRunResponse<T>;

  if (data.is_error || data.status !== 'completed') {
    const detail =
      data.error?.message ??
      (data.output !== undefined ? JSON.stringify(data.output) : 'no output');
    throw new Error(
      `AI/ML API tool ${tool} did not complete (status: ${data.status}): ${detail}`
    );
  }

  return {
    runId: data.id,
    output: data.output as T,
    costUsd: data.cost?.actual_usd ?? data.cost?.quoted_usd ?? null,
  };
}
