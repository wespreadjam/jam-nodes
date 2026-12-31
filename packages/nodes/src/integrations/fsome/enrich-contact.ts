import { defineNode } from '@jam-nodes/core';
import { filled, fsomePost } from './client.js';
import { toContact } from './mappers.js';
import { FsomeEnrichContactInputSchema, FsomeEnrichContactOutputSchema } from './schemas.js';

/**
 * Find one person in FSOME by email, LinkedIn URL, or name and company domain.
 * Requires `context.credentials.fsome.apiKey`. Returned records use the credits of the FSOME plan.
 */
export const fsomeEnrichContactNode = defineNode({
  type: 'fsomeEnrichContact',
  name: 'FSOME Enrich Contact',
  description: 'Find one person in FSOME by email, LinkedIn URL, or name and company domain',
  category: 'integration',
  inputSchema: FsomeEnrichContactInputSchema,
  outputSchema: FsomeEnrichContactOutputSchema,
  estimatedDuration: 5,
  capabilities: {
    supportsRerun: true,
  },

  executor: async (input, context) => {
    try {
      const answer = await fsomePost(context.credentials, '/contacts/enrich', {
        ...filled({ email: input.email, linkedin_url: input.linkedinUrl, name: input.name, domain: input.domain }),
        allow_empty: true,
      });
      const found = answer['found'] === true;
      return { success: true, output: { found, contact: found ? toContact(answer) : null } };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'FSOME request failed',
      };
    }
  },
});
