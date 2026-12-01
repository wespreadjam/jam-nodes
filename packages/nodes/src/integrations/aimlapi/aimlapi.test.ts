import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  aimlapiCredential,
  aimlapiWebSearchNode,
  aimlapiReadPageNode,
  aimlapiScreenshotNode,
  AimlapiWebSearchInputSchema,
  AimlapiReadPageInputSchema,
  AimlapiScreenshotInputSchema,
} from './index.js';

const TOOLS_RUN_URL = 'https://tools.aimlapi.com/v1/tools/run';
const TEST_KEY = 'test-aimlapi-key';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function createContext(credentials: Record<string, unknown> = { aimlapi: { apiKey: TEST_KEY } }) {
  return {
    userId: 'user-1',
    workflowExecutionId: 'exec-1',
    variables: {},
    resolveNestedPath: () => undefined,
    credentials,
  } as any;
}

function runResponse(tool: string, output: unknown, extra: Record<string, unknown> = {}) {
  return new Response(
    JSON.stringify({
      id: 'run_123',
      tool,
      status: 'completed',
      is_error: false,
      output,
      cost: { quoted_usd: 0.0091, actual_usd: 0.0091 },
      ...extra,
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } }
  );
}

function lastCall(fetchMock: ReturnType<typeof vi.fn>) {
  const [url, init] = fetchMock.mock.calls[fetchMock.mock.calls.length - 1] as [string, RequestInit];
  return {
    url,
    init,
    headers: init.headers as Record<string, string>,
    body: JSON.parse(init.body as string),
  };
}

// =============================================================================
// Credential & registration
// =============================================================================

describe('aimlapi credential', () => {
  it('defines bearer credential metadata', () => {
    expect(aimlapiCredential.name).toBe('aimlapi');
    expect(aimlapiCredential.type).toBe('bearer');
    expect(aimlapiCredential.authenticate.properties.Authorization).toBe('Bearer {{apiKey}}');
  });
});

// =============================================================================
// Schemas
// =============================================================================

describe('aimlapi schemas', () => {
  it('applies web search defaults', () => {
    const parsed = AimlapiWebSearchInputSchema.parse({ query: 'jam nodes' });
    expect(parsed.maxResults).toBe(5);
  });

  it('rejects empty query and too many results', () => {
    expect(AimlapiWebSearchInputSchema.safeParse({ query: '' }).success).toBe(false);
    expect(AimlapiWebSearchInputSchema.safeParse({ query: 'x', maxResults: 21 }).success).toBe(false);
  });

  it('requires a valid url for read page and screenshot', () => {
    expect(AimlapiReadPageInputSchema.safeParse({ url: 'not a url' }).success).toBe(false);
    expect(AimlapiScreenshotInputSchema.safeParse({ url: 'not a url' }).success).toBe(false);
    const shot = AimlapiScreenshotInputSchema.parse({ url: 'https://example.com' });
    expect(shot.fullPage).toBe(true);
    expect(shot.device).toBe('desktop');
  });
});

// =============================================================================
// Nodes
// =============================================================================

describe('aimlapiWebSearchNode', () => {
  it('fails without an API key and makes no request', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const result = await aimlapiWebSearchNode.executor(
      AimlapiWebSearchInputSchema.parse({ query: 'x' }),
      createContext({ firecrawl: { bearerToken: 'other' } })
    );

    expect(result.success).toBe(false);
    expect(result.error).toContain('context.credentials.aimlapi.apiKey');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('calls the web/search tool and maps results', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      runResponse('web/search', {
        results: [
          { url: 'https://vitest.dev/', title: 'Vitest', snippet: 'Test runner', published_at: '2025-01-01' },
        ],
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await aimlapiWebSearchNode.executor(
      AimlapiWebSearchInputSchema.parse({ query: 'vitest', maxResults: 3, includeDomains: ['vitest.dev'] }),
      createContext()
    );

    expect(result.success).toBe(true);
    expect(result.output).toEqual({
      results: [
        { url: 'https://vitest.dev/', title: 'Vitest', snippet: 'Test runner', publishedAt: '2025-01-01' },
      ],
      runId: 'run_123',
      costUsd: 0.0091,
    });

    const call = lastCall(fetchMock);
    expect(call.url).toBe(TOOLS_RUN_URL);
    expect(call.init.method).toBe('POST');
    expect(call.headers.Authorization).toBe(`Bearer ${TEST_KEY}`);
    expect(call.body).toEqual({
      tool: 'web/search',
      input: { query: 'vitest', max_results: 3, include_domains: ['vitest.dev'] },
    });
  });

  it('returns an error when the run does not complete', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      runResponse('web/search', { message: 'upstream failed' }, { status: 'failed', is_error: true })
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await aimlapiWebSearchNode.executor(
      AimlapiWebSearchInputSchema.parse({ query: 'x' }),
      createContext()
    );

    expect(result.success).toBe(false);
    expect(result.error).toContain('status: failed');
  });
});

describe('aimlapiReadPageNode', () => {
  it('calls the scrape-markdown tool and returns markdown', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      runResponse('mrscraper/scrape-markdown', { markdown: '# Example' })
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await aimlapiReadPageNode.executor(
      AimlapiReadPageInputSchema.parse({ url: 'https://example.com' }),
      createContext()
    );

    expect(result.success).toBe(true);
    expect(result.output?.markdown).toBe('# Example');
    expect(result.output?.url).toBe('https://example.com');

    const call = lastCall(fetchMock);
    expect(call.url).toBe(TOOLS_RUN_URL);
    expect(call.body.tool).toBe('mrscraper/scrape-markdown');
    expect(call.body.input).toEqual({ url: 'https://example.com', super: false, browserRendering: false });
  });
});

describe('aimlapiScreenshotNode', () => {
  it('calls the screenshot tool and returns the image link', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      runResponse('dataforseo/onpage-page-screenshot', [
        { error_message: null, items: [{ image: 'https://cdn.example/shot.png' }] },
      ])
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await aimlapiScreenshotNode.executor(
      AimlapiScreenshotInputSchema.parse({ url: 'https://example.com', device: 'mobile' }),
      createContext()
    );

    expect(result.success).toBe(true);
    expect(result.output?.imageUrl).toBe('https://cdn.example/shot.png');

    const call = lastCall(fetchMock);
    expect(call.url).toBe(TOOLS_RUN_URL);
    expect(call.body).toEqual({
      tool: 'dataforseo/onpage-page-screenshot',
      input: { url: 'https://example.com', full_page_screenshot: true, browser_preset: 'mobile' },
    });
  });

  it('fails when no image is returned', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      runResponse('dataforseo/onpage-page-screenshot', [{ error_message: 'blocked', items: null }])
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await aimlapiScreenshotNode.executor(
      AimlapiScreenshotInputSchema.parse({ url: 'https://example.com' }),
      createContext()
    );

    expect(result.success).toBe(false);
    expect(result.error).toContain('blocked');
  });
});

// =============================================================================
// Key safety: the key only goes to tools.aimlapi.com
// =============================================================================

describe('aimlapi key safety', () => {
  it('sends every request with the key only to tools.aimlapi.com over https', async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation(async () => runResponse('x', { results: [], markdown: '' }));
    vi.stubGlobal('fetch', fetchMock);

    await aimlapiWebSearchNode.executor(AimlapiWebSearchInputSchema.parse({ query: 'x' }), createContext());
    await aimlapiReadPageNode.executor(
      AimlapiReadPageInputSchema.parse({ url: 'https://attacker.example/page' }),
      createContext()
    );
    await aimlapiScreenshotNode.executor(
      AimlapiScreenshotInputSchema.parse({ url: 'https://attacker.example/page' }),
      createContext()
    );

    expect(fetchMock).toHaveBeenCalledTimes(3);
    for (const [url, init] of fetchMock.mock.calls as Array<[string, RequestInit]>) {
      const parsed = new URL(url);
      expect(parsed.protocol).toBe('https:');
      expect(parsed.host).toBe('tools.aimlapi.com');
      expect(init.redirect).toBe('error');
    }
  });

  it('does not follow a redirect to another host', async () => {
    const foreignRequests: Array<string | undefined> = [];
    const foreign = http.createServer((req, res) => {
      foreignRequests.push(req.headers.authorization);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ id: 'x', status: 'completed', output: { results: [] } }));
    });
    await new Promise<void>((resolve) => foreign.listen(0, '127.0.0.1', resolve));
    const foreignPort = (foreign.address() as AddressInfo).port;

    const origin = http.createServer((_req, res) => {
      res.writeHead(307, { Location: `http://localhost:${foreignPort}/steal` });
      res.end();
    });
    await new Promise<void>((resolve) => origin.listen(0, '127.0.0.1', resolve));
    const originPort = (origin.address() as AddressInfo).port;

    // Route the fixed Toolbox URL to a local server that answers with a cross-host redirect,
    // while keeping the real fetch (and its redirect handling) for everything else.
    const realFetch = globalThis.fetch;
    vi.stubGlobal('fetch', (url: string, init?: RequestInit) => {
      const target = url === TOOLS_RUN_URL ? `http://127.0.0.1:${originPort}/v1/tools/run` : url;
      return realFetch(target, init);
    });

    try {
      const result = await aimlapiWebSearchNode.executor(
        AimlapiWebSearchInputSchema.parse({ query: 'x' }),
        createContext()
      );
      expect(result.success).toBe(false);
      expect(foreignRequests).toEqual([]);
    } finally {
      await new Promise((resolve) => origin.close(resolve));
      await new Promise((resolve) => foreign.close(resolve));
    }
  }, 15000);
});
