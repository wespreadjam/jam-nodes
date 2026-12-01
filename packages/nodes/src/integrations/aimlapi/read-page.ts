import { defineNode } from '@jam-nodes/core';
import {
  AIMLAPI_MISSING_KEY_ERROR,
  AIMLAPI_TOOLS,
  getAimlapiApiKey,
  runAimlapiTool,
} from './client.js';
import {
  AimlapiReadPageInputSchema,
  AimlapiReadPageOutputSchema,
  type AimlapiReadPageOutput,
} from './schemas.js';

export {
  AimlapiReadPageInputSchema,
  AimlapiReadPageOutputSchema,
  type AimlapiReadPageInput,
  type AimlapiReadPageOutput,
} from './schemas.js';

interface ReadPageToolOutput {
  markdown?: string;
}

/**
 * AI/ML API Read Page Node
 *
 * Converts any web page into clean Markdown through the AI/ML API Toolbox
 * (`mrscraper/scrape-markdown`).
 *
 * @example
 * ```typescript
 * const result = await aimlapiReadPageNode.executor({
 *   url: 'https://example.com/blog/post',
 * }, context);
 * ```
 */
export const aimlapiReadPageNode = defineNode({
  type: 'aimlapi_read_page',
  name: 'AI/ML API Read Page',
  description: 'Read a web page and return its content as clean Markdown via AI/ML API',
  category: 'integration',
  inputSchema: AimlapiReadPageInputSchema,
  outputSchema: AimlapiReadPageOutputSchema,
  estimatedDuration: 10,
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
        url: input.url,
        // Plain fetch by default; anti-bot routing is slower and only needed for hard sites.
        super: false,
        browserRendering: input.browserRendering,
      };
      if (input.waitForSelector) {
        toolInput['waitForSelector'] = input.waitForSelector;
      }

      const run = await runAimlapiTool<ReadPageToolOutput>(
        apiKey,
        AIMLAPI_TOOLS.readPage,
        toolInput
      );

      const output: AimlapiReadPageOutput = {
        url: input.url,
        markdown: run.output?.markdown ?? '',
        runId: run.runId,
        costUsd: run.costUsd,
      };

      return { success: true, output };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'AI/ML API read page failed',
      };
    }
  },
});
