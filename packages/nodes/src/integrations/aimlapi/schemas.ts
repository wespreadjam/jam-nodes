import { z } from 'zod';

// =============================================================================
// Shared
// =============================================================================

/** Run metadata returned by every AI/ML API Toolbox call */
const AimlapiRunMetaSchema = {
  /** Toolbox run ID (useful for support and billing lookups) */
  runId: z.string(),
  /** Actual cost of the run in USD, if reported */
  costUsd: z.number().nullable(),
};

// =============================================================================
// Web Search
// =============================================================================

export const AimlapiWebSearchInputSchema = z.object({
  /** Search query */
  query: z.string().min(1),
  /** Number of results to return (1-20, default: 5) */
  maxResults: z.number().int().min(1).max(20).default(5),
  /** Only return pages from these domains (e.g. ['github.com']) */
  includeDomains: z.array(z.string().min(1)).optional(),
});

export const AimlapiSearchResultSchema = z.object({
  url: z.string(),
  title: z.string(),
  snippet: z.string(),
  publishedAt: z.string().optional(),
});

export const AimlapiWebSearchOutputSchema = z.object({
  results: z.array(AimlapiSearchResultSchema),
  ...AimlapiRunMetaSchema,
});

export type AimlapiWebSearchInput = z.infer<typeof AimlapiWebSearchInputSchema>;
export type AimlapiWebSearchOutput = z.infer<typeof AimlapiWebSearchOutputSchema>;
export type AimlapiSearchResult = z.infer<typeof AimlapiSearchResultSchema>;

// =============================================================================
// Read Page (URL -> Markdown)
// =============================================================================

export const AimlapiReadPageInputSchema = z.object({
  /** Full URL to read, including the http:// or https:// scheme */
  url: z.string().url(),
  /** Render the page in a real browser (needed for JavaScript-heavy sites) */
  browserRendering: z.boolean().default(false),
  /** Wait until this CSS selector appears before extracting (browser rendering only) */
  waitForSelector: z.string().min(1).optional(),
});

export const AimlapiReadPageOutputSchema = z.object({
  url: z.string(),
  markdown: z.string(),
  ...AimlapiRunMetaSchema,
});

export type AimlapiReadPageInput = z.infer<typeof AimlapiReadPageInputSchema>;
export type AimlapiReadPageOutput = z.infer<typeof AimlapiReadPageOutputSchema>;

// =============================================================================
// Screenshot
// =============================================================================

export const AimlapiScreenshotInputSchema = z.object({
  /** Page URL to capture, including the scheme */
  url: z.string().url(),
  /** Capture the full scrollable page instead of the first screen (default: true) */
  fullPage: z.boolean().default(true),
  /** Browser screen preset */
  device: z.enum(['desktop', 'mobile', 'tablet']).default('desktop'),
});

export const AimlapiScreenshotOutputSchema = z.object({
  url: z.string(),
  /** Link to the captured image */
  imageUrl: z.string(),
  ...AimlapiRunMetaSchema,
});

export type AimlapiScreenshotInput = z.infer<typeof AimlapiScreenshotInputSchema>;
export type AimlapiScreenshotOutput = z.infer<typeof AimlapiScreenshotOutputSchema>;
