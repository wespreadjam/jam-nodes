import { defineNode } from '@jam-nodes/core';
import { filled, fsomePost } from './client.js';
import { rows, toFundingRound } from './mappers.js';
import { FsomeSearchFundingRoundsInputSchema, FsomeSearchFundingRoundsOutputSchema } from './schemas.js';

/**
 * Search funding rounds by type and date with FSOME.
 * Requires `context.credentials.fsome.apiKey`. Returned records use the credits of the FSOME plan.
 */
export const fsomeSearchFundingRoundsNode = defineNode({
  type: 'fsomeSearchFundingRounds',
  name: 'FSOME Search Funding Rounds',
  description: 'Search funding rounds by type and date with FSOME',
  category: 'integration',
  inputSchema: FsomeSearchFundingRoundsInputSchema,
  outputSchema: FsomeSearchFundingRoundsOutputSchema,
  estimatedDuration: 5,
  capabilities: {
    supportsRerun: true,
  },

  executor: async (input, context) => {
    try {
      const answer = await fsomePost(context.credentials, '/funding_rounds/search', {
        limit: input.limit,
        filters: filled({ investment_types: input.investmentTypes, announced_within: input.announcedWithin }),
      });
      return {
        success: true,
        output: { fundingRounds: rows(answer).map(toFundingRound), hasMore: answer['has_more'] === true },
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'FSOME request failed',
      };
    }
  },
});
