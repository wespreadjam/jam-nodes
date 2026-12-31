import { defineNode } from '@jam-nodes/core';
import { filled, fsomePost } from './client.js';
import { rows, toCompany } from './mappers.js';
import { FsomeSearchCompaniesInputSchema, FsomeSearchCompaniesOutputSchema } from './schemas.js';

/**
 * Search companies by name, country, industry and size with FSOME.
 * Requires `context.credentials.fsome.apiKey`. Returned records use the credits of the FSOME plan.
 */
export const fsomeSearchCompaniesNode = defineNode({
  type: 'fsomeSearchCompanies',
  name: 'FSOME Search Companies',
  description: 'Search companies by name, country, industry and size with FSOME',
  category: 'integration',
  inputSchema: FsomeSearchCompaniesInputSchema,
  outputSchema: FsomeSearchCompaniesOutputSchema,
  estimatedDuration: 5,
  capabilities: {
    supportsRerun: true,
  },

  executor: async (input, context) => {
    try {
      const answer = await fsomePost(context.credentials, '/companies/search', {
        limit: input.limit,
        filters: filled({
          name: input.name,
          countries: input.countries,
          industries: input.industries,
          employees: input.employees,
        }),
      });
      return {
        success: true,
        output: { companies: rows(answer).map(toCompany), hasMore: answer['has_more'] === true },
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'FSOME request failed',
      };
    }
  },
});
