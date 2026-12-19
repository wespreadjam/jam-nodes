import { afterEach, describe, expect, it, vi } from 'vitest';
import { twitterMonitorNode } from './twitter-monitor.js';

afterEach(() => vi.unstubAllGlobals());

function monitor(twitter: { blipbirdApiKey?: string; twitterApiIoKey?: string }) {
  return twitterMonitorNode.executor(
    { keywords: ['typescript'], maxResults: 5, excludeRetweets: true },
    {
      userId: 'u1',
      workflowExecutionId: 'w1',
      variables: {},
      resolveNestedPath: () => undefined,
      credentials: { twitter },
    }
  );
}

describe('twitter_monitor', () => {
  it('uses only the selected read key and preserves outer pagination', async () => {
    const request = vi.fn().mockResolvedValue(Response.json({
      data: { tweets: [] }, has_next_page: true, next_cursor: 'next',
    }));
    vi.stubGlobal('fetch', request);
    const result = await monitor({ blipbirdApiKey: 'new', twitterApiIoKey: 'old' });
    const [url, init] = request.mock.calls[0];
    expect(new URL(url).origin).toBe('https://api.blipbird.com');
    expect(new URL(url).searchParams.get('queryType')).toBe('Latest');
    expect(init.headers['X-API-Key']).toBe('new');
    expect(init.redirect).toBe('error');
    expect(result.output).toMatchObject({ hasMore: true, cursor: 'next', totalFound: 0 });
  });

  it('keeps a legacy key on its original host and surfaces 410', async () => {
    const request = vi.fn().mockResolvedValue(new Response(null, { status: 410 }));
    vi.stubGlobal('fetch', request);
    const result = await monitor({ twitterApiIoKey: 'old' });
    expect(new URL(request.mock.calls[0][0]).origin).toBe('https://api.twitterapi.io');
    expect(result.error).toContain('410');
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('does not report provider errors as an empty search', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ status: 'error', tweets: [] })));
    expect((await monitor({ blipbirdApiKey: 'new' })).success).toBe(false);
  });
});
