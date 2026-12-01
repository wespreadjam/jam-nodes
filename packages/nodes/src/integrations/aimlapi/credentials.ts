import { z } from 'zod';
import { defineBearerCredential } from '@jam-nodes/core';

export const aimlapiCredential = defineBearerCredential({
  name: 'aimlapi',
  displayName: 'AI/ML API Key',
  documentationUrl: 'https://docs.aimlapi.com/',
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
