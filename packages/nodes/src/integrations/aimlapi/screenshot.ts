import { defineNode } from '@jam-nodes/core';
import {
  AIMLAPI_MISSING_KEY_ERROR,
  AIMLAPI_TOOLS,
  getAimlapiApiKey,
  runAimlapiTool,
} from './client.js';
import {
  AimlapiScreenshotInputSchema,
  AimlapiScreenshotOutputSchema,
  type AimlapiScreenshotOutput,
} from './schemas.js';

export {
  AimlapiScreenshotInputSchema,
  AimlapiScreenshotOutputSchema,
  type AimlapiScreenshotInput,
  type AimlapiScreenshotOutput,
} from './schemas.js';

type ScreenshotToolOutput = Array<{
  error_message?: string | null;
  items?: Array<{ image?: string }> | null;
}>;

/**
 * AI/ML API Screenshot Node
 *
 * Captures a rendered screenshot of a web page through the AI/ML API Toolbox
 * (`dataforseo/onpage-page-screenshot`) and returns a link to the image.
 *
 * @example
 * ```typescript
 * const result = await aimlapiScreenshotNode.executor({
 *   url: 'https://example.com',
 *   fullPage: true,
 * }, context);
 * ```
 */
export const aimlapiScreenshotNode = defineNode({
  type: 'aimlapi_screenshot',
  name: 'AI/ML API Screenshot',
  description: 'Capture a screenshot of a web page and get an image link via AI/ML API',
  category: 'integration',
  inputSchema: AimlapiScreenshotInputSchema,
  outputSchema: AimlapiScreenshotOutputSchema,
  estimatedDuration: 15,
  capabilities: {
    supportsRerun: true,
  },

  executor: async (input, context) => {
    try {
      const apiKey = getAimlapiApiKey(context.credentials);
      if (!apiKey) {
        return { success: false, error: AIMLAPI_MISSING_KEY_ERROR };
      }

      const run = await runAimlapiTool<ScreenshotToolOutput>(
        apiKey,
        AIMLAPI_TOOLS.screenshot,
        {
          url: input.url,
          full_page_screenshot: input.fullPage,
          browser_preset: input.device,
        }
      );

      const task = Array.isArray(run.output) ? run.output[0] : undefined;
      const imageUrl = task?.items?.find((item) => item.image)?.image;
      if (!imageUrl) {
        return {
          success: false,
          error: `AI/ML API screenshot returned no image${
            task?.error_message ? `: ${task.error_message}` : ''
          }`,
        };
      }

      const output: AimlapiScreenshotOutput = {
        url: input.url,
        imageUrl,
        runId: run.runId,
        costUsd: run.costUsd,
      };

      return { success: true, output };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'AI/ML API screenshot failed',
      };
    }
  },
});
