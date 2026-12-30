import { defineNode } from '@jam-nodes/core';
import { filled, fsomePost } from './client.js';
import { rows, toContact } from './mappers.js';
import { FsomeSearchContactsInputSchema, FsomeSearchContactsOutputSchema } from './schemas.js';

/**
 * Search human-verified business contacts by job title, level, country and industry with FSOME.
 * Requires `context.credentials.fsome.apiKey`. Returned records use the credits of the FSOME plan.
 */
export const fsomeSearchContactsNode = defineNode({
  type: 'fsomeSearchContacts',
  name: 'FSOME Search Contacts',
  description: 'Search human-verified business contacts by job title, level, country and industry with FSOME',
  category: 'integration',
  inputSchema: FsomeSearchContactsInputSchema,
  outputSchema: FsomeSearchContactsOutputSchema,
  estimatedDuration: 5,
  capabilities: {
    supportsRerun: true,
  },

  executor: async (input, context) => {
    try {
      const answer = await fsomePost(context.credentials, '/contacts/search', {
        limit: input.limit,
        filters: filled({
          job_titles: input.jobTitles,
          levels: input.levels,
          person_countries: input.countries,
          industries: input.industries,
        }),
      });
      return {
        success: true,
        output: { contacts: rows(answer).map(toContact), hasMore: answer['has_more'] === true },
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'FSOME request failed',
      };
    }
  },
});
