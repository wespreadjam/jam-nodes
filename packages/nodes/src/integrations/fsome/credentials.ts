import { z } from 'zod';
import { defineBearerCredential } from '@jam-nodes/core';

export const fsomeCredential = defineBearerCredential({
  name: 'fsome',
  displayName: 'FSOME API Key',
  documentationUrl: 'https://fsome.com/api-docs',
  schema: z.object({
    apiKey: z.string(),
  }),
  authenticate: {
    type: 'header',
    properties: {
      Authorization: 'Bearer {{apiKey}}',
    },
  },
});
