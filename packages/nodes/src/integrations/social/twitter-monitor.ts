import { z } from 'zod';
import { defineNode } from '@jam-nodes/core';
import { fetchWithRetry } from '../../utils/http.js';

// =============================================================================
// Constants
// =============================================================================

const TWITTERAPI_BASE_URL = 'https://api.twitterapi.io';
const XQUIK_BASE_URL = 'https://xquik.com/api/v1';
const XQUIK_API_CONTRACT = '2026-04-29';

type TwitterSearchProvider = 'auto' | 'twitterapi_io' | 'xquik';

// =============================================================================
// Types
// =============================================================================

/**
 * TwitterAPI.io tweet response format
 */
interface TwitterApiTweet {
  id: string;
  url: string;
  text: string;
  source: string;
  retweetCount: number;
  replyCount: number;
  likeCount: number;
  quoteCount: number;
  viewCount: number;
  createdAt: string;
  lang: string;
  bookmarkCount: number;
  isReply: boolean;
  author: {
    id: string;
    userName: string;
    name: string;
    profileImageUrl: string;
    followers: number;
    following: number;
    isVerified: boolean;
  };
  entities: {
    hashtags: string[];
    mentions: { userName: string; id: string }[];
    urls: { url: string; expandedUrl: string }[];
  };
}

interface TwitterApiSearchResponse {
  tweets: TwitterApiTweet[];
  has_next_page: boolean;
  next_cursor: string;
}

interface XquikTweet {
  id: string;
  url?: string;
  text: string;
  retweetCount?: number;
  replyCount?: number;
  likeCount?: number;
  quoteCount?: number;
  viewCount?: number;
  createdAt?: string;
  author?: {
    id?: string;
    username?: string;
    userName?: string;
    name?: string;
    followers?: number;
    isVerified?: boolean;
    verified?: boolean;
  };
}

interface XquikSearchResponse {
  tweets?: XquikTweet[];
  has_next_page?: boolean;
  next_cursor?: string;
}

/**
 * Twitter/X post in unified social format
 */
export interface TwitterPost {
  id: string;
  platform: 'twitter';
  url: string;
  text: string;
  authorName: string;
  authorHandle: string;
  authorUrl: string;
  authorFollowers: number;
  engagement: {
    likes: number;
    comments: number;
    shares: number;
    views: number;
  };
  postedAt: string;
}

// =============================================================================
// Schemas
// =============================================================================

export const TwitterMonitorInputSchema = z.object({
  /** Keywords to search for */
  keywords: z.array(z.string()),
  /** Exclude retweets from results */
  excludeRetweets: z.boolean().optional().default(true),
  /** Minimum likes filter */
  minLikes: z.number().optional(),
  /** Maximum number of results */
  maxResults: z.number().optional().default(50),
  /** Cursor returned by a previous search */
  cursor: z.string().min(1).optional(),
  /** Language filter (e.g., 'en') */
  lang: z.string().optional(),
  /** Search tweets from last N days */
  sinceDays: z.number().optional(),
  /** Search provider to use */
  apiProvider: z.enum(['auto', 'twitterapi_io', 'xquik']).optional().default('auto'),
});

export type TwitterMonitorInput = z.infer<typeof TwitterMonitorInputSchema>;

export const TwitterMonitorOutputSchema = z.object({
  posts: z.array(z.object({
    id: z.string(),
    platform: z.literal('twitter'),
    url: z.string(),
    text: z.string(),
    authorName: z.string(),
    authorHandle: z.string(),
    authorUrl: z.string(),
    authorFollowers: z.number(),
    engagement: z.object({
      likes: z.number(),
      comments: z.number(),
      shares: z.number(),
      views: z.number(),
    }),
    postedAt: z.string(),
  })),
  totalFound: z.number(),
  hasMore: z.boolean(),
  cursor: z.string().optional(),
});

export type TwitterMonitorOutput = z.infer<typeof TwitterMonitorOutputSchema>;

// =============================================================================
// Query Builder
// =============================================================================

/**
 * Build Twitter search query with proper syntax
 */
function buildTwitterSearchQuery(
  keywords: string[],
  options: {
    excludeRetweets?: boolean;
    minLikes?: number;
    since?: string;
    lang?: string;
  } = {}
): string {
  // Join keywords with OR
  const keywordQuery = keywords
    .map((k) => (k.includes(' ') ? `"${k}"` : k))
    .join(' OR ');

  let query = `(${keywordQuery})`;

  if (options.excludeRetweets) {
    query += ' -is:retweet';
  }

  if (options.minLikes) {
    query += ` min_faves:${options.minLikes}`;
  }

  if (options.since) {
    query += ` since:${options.since}`;
  }

  if (options.lang) {
    query += ` lang:${options.lang}`;
  }

  return query;
}

/**
 * Search Twitter using TwitterAPI.io
 */
async function searchTwitter(
  apiKey: string,
  query: string,
  queryType: 'Latest' | 'Top' = 'Latest',
  cursor?: string
): Promise<TwitterApiSearchResponse> {
  const url = new URL(`${TWITTERAPI_BASE_URL}/twitter/tweet/advanced_search`);
  url.searchParams.set('query', query);
  url.searchParams.set('queryType', queryType);
  if (cursor) {
    url.searchParams.set('cursor', cursor);
  }

  const response = await fetchWithRetry(
    url.toString(),
    {
      method: 'GET',
      headers: {
        'X-API-Key': apiKey,
      },
    },
    { maxRetries: 3, backoffMs: 1000, timeoutMs: 30000 }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Twitter API error: ${response.status} - ${errorText}`);
  }

  return response.json() as Promise<TwitterApiSearchResponse>;
}

async function searchXquik(
  apiKey: string,
  query: string,
  queryType: 'Latest' | 'Top',
  limit: number,
  cursor?: string
): Promise<XquikSearchResponse> {
  const url = new URL(`${XQUIK_BASE_URL}/x/tweets/search`);
  url.searchParams.set('q', query);
  url.searchParams.set('queryType', queryType);
  url.searchParams.set('limit', String(limit));
  if (cursor) {
    url.searchParams.set('cursor', cursor);
  }

  const response = await fetchWithRetry(
    url.toString(),
    {
      method: 'GET',
      headers: {
        'x-api-key': apiKey,
        'xquik-api-contract': XQUIK_API_CONTRACT,
      },
    },
    { maxRetries: 3, backoffMs: 1000, timeoutMs: 30000 }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Xquik API error: ${response.status} - ${errorText}`);
  }

  return response.json() as Promise<XquikSearchResponse>;
}

function getSearchProvider(
  inputProvider: TwitterSearchProvider,
  credentials: {
    twitterApiIoKey?: string;
    xquikApiKey?: string;
  } = {}
): { provider: Exclude<TwitterSearchProvider, 'auto'>; apiKey: string } | { error: string } {
  if (inputProvider === 'twitterapi_io') {
    if (!credentials.twitterApiIoKey) {
      return {
        error: 'TwitterAPI.io key not configured. Please provide context.credentials.twitter.twitterApiIoKey.',
      };
    }
    return { provider: 'twitterapi_io', apiKey: credentials.twitterApiIoKey };
  }

  if (inputProvider === 'xquik') {
    if (!credentials.xquikApiKey) {
      return {
        error: 'Xquik API key not configured. Please provide context.credentials.twitter.xquikApiKey.',
      };
    }
    return { provider: 'xquik', apiKey: credentials.xquikApiKey };
  }

  if (credentials.twitterApiIoKey) {
    return { provider: 'twitterapi_io', apiKey: credentials.twitterApiIoKey };
  }

  if (credentials.xquikApiKey) {
    return { provider: 'xquik', apiKey: credentials.xquikApiKey };
  }

  return {
    error: 'Twitter search key not configured. Provide context.credentials.twitter.twitterApiIoKey or context.credentials.twitter.xquikApiKey.',
  };
}

function normalizeTwitterApiPost(tweet: TwitterApiTweet): TwitterPost {
  return {
    id: tweet.id,
    platform: 'twitter',
    url: tweet.url,
    text: tweet.text,
    authorName: tweet.author.name,
    authorHandle: tweet.author.userName,
    authorUrl: `https://twitter.com/${tweet.author.userName}`,
    authorFollowers: tweet.author.followers,
    engagement: {
      likes: tweet.likeCount,
      comments: tweet.replyCount,
      shares: tweet.retweetCount,
      views: tweet.viewCount || 0,
    },
    postedAt: tweet.createdAt,
  };
}

function normalizeXquikPost(tweet: XquikTweet): TwitterPost {
  const author = tweet.author || {};
  const authorHandle = author.username || author.userName || 'unknown';

  return {
    id: tweet.id,
    platform: 'twitter',
    url: tweet.url || `https://x.com/${authorHandle}/status/${tweet.id}`,
    text: tweet.text,
    authorName: author.name || authorHandle,
    authorHandle,
    authorUrl: authorHandle === 'unknown' ? '' : `https://x.com/${authorHandle}`,
    authorFollowers: author.followers || 0,
    engagement: {
      likes: tweet.likeCount || 0,
      comments: tweet.replyCount || 0,
      shares: tweet.retweetCount || 0,
      views: tweet.viewCount || 0,
    },
    postedAt: tweet.createdAt || '',
  };
}

// =============================================================================
// Node Definition
// =============================================================================

/**
 * Twitter Monitor Node
 *
 * Searches Twitter/X for posts matching keywords using TwitterAPI.io or Xquik.
 * Requires `context.credentials.twitter.twitterApiIoKey` or `xquikApiKey`.
 *
 * @example
 * ```typescript
 * const result = await twitterMonitorNode.executor({
 *   keywords: ['typescript', 'nodejs'],
 *   excludeRetweets: true,
 *   maxResults: 25,
 *   sinceDays: 7
 * }, context);
 * ```
 */
export const twitterMonitorNode = defineNode({
  type: 'twitter_monitor',
  name: 'Twitter Monitor',
  description: 'Search Twitter/X for posts matching keywords',
  category: 'integration',
  inputSchema: TwitterMonitorInputSchema,
  outputSchema: TwitterMonitorOutputSchema,
  estimatedDuration: 15,
  capabilities: {
    supportsRerun: true,
  },

  executor: async (input, context) => {
    try {
      if (!input.keywords || input.keywords.length === 0) {
        return {
          success: false,
          error: 'No keywords provided for Twitter search',
        };
      }

      const provider = getSearchProvider(
        input.apiProvider || 'auto',
        context.credentials?.twitter
      );
      if ('error' in provider) {
        return {
          success: false,
          error: provider.error,
        };
      }

      // Build the search query
      const sinceDate = input.sinceDays
        ? new Date(Date.now() - input.sinceDays * 24 * 60 * 60 * 1000)
            .toISOString()
            .split('T')[0]
        : undefined;

      const query = buildTwitterSearchQuery(input.keywords, {
        excludeRetweets: input.excludeRetweets ?? true,
        minLikes: input.minLikes,
        since: sinceDate,
        lang: input.lang,
      });

      const maxResults = input.maxResults || 50;
      const response = provider.provider === 'xquik'
        ? await searchXquik(provider.apiKey, query, 'Latest', maxResults, input.cursor)
        : await searchTwitter(provider.apiKey, query, 'Latest', input.cursor);

      const posts: TwitterPost[] = (response.tweets || [])
        .slice(0, maxResults)
        .map((tweet) => provider.provider === 'xquik'
          ? normalizeXquikPost(tweet as XquikTweet)
          : normalizeTwitterApiPost(tweet as TwitterApiTweet));

      return {
        success: true,
        output: {
          posts,
          totalFound: posts.length,
          hasMore: Boolean(response.has_next_page),
          cursor: response.next_cursor || undefined,
        },
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to monitor Twitter',
      };
    }
  },
});
