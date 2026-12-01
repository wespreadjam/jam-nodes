import { defineNode } from '@jam-nodes/core';
import {
  AIMLAPI_MISSING_KEY_ERROR,
  AIMLAPI_TOOLS,
  getAimlapiApiKey,
  runAimlapiTool,
} from './client.js';
import {
  AimlapiWebSearchInputSchema,
  AimlapiWebSearchOutputSchema,
  type AimlapiWebSearchOutput,
} from './schemas.js';

export {
  AimlapiWebSearchInputSchema,
  AimlapiWebSearchOutputSchema,
  type AimlapiWebSearchInput,
  type AimlapiWebSearchOutput,
} from './schemas.js';

interface WebSearchToolOutput {
  results?: Array<{
    url: string;
    title?: string;
    snippet?: string;
    published_at?: string;
  }>;
}

/**
 * AI/ML API Web Search Node
 *
 * Searches the web through the AI/ML API Toolbox (`web/search`) and returns
 * ranked pages with titles and snippets.
 *
 * @example
 * ```typescript
 * const result = await aimlapiWebSearchNode.executor({
 *   query: 'workflow automation frameworks',
 *   maxResults: 5,
 * }, context);
 * ```
 */
export const aimlapiWebSearchNode = defineNode({
  type: 'aimlapi_web_search',
  name: 'AI/ML API Web Search',
  description: 'Search the web and get ranked pages with titles and snippets via AI/ML API',
  category: 'integration',
  inputSchema: AimlapiWebSearchInputSchema,
  outputSchema: AimlapiWebSearchOutputSchema,
  estimatedDuration: 5,
  capabilities: {
    supportsRerun: true,
  },

  executor: async (input, context) => {
    try {
      const apiKey = getAimlapiApiKey(context.credentials);
      if (!apiKey) {
        return { success: false, error: AIMLAPI_MISSING_KEY_ERROR };
      }

      const toolInput: Record<string, unknown> = {
        query: input.query,
        max_results: input.maxResults,
      };
      if (input.includeDomains?.length) {
        toolInput['include_domains'] = input.includeDomains;
      }

      const run = await runAimlapiTool<WebSearchToolOutput>(
        apiKey,
        AIMLAPI_TOOLS.webSearch,
        toolInput
      );

      const output: AimlapiWebSearchOutput = {
        results: (run.output?.results ?? []).map((r) => ({
          url: r.url,
          title: r.title ?? '',
          snippet: r.snippet ?? '',
          ...(r.published_at ? { publishedAt: r.published_at } : {}),
        })),
        runId: run.runId,
        costUsd: run.costUsd,
      };

      return { success: true, output };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'AI/ML API web search failed',
      };
    }
  },
});
