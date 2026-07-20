// Multi-Channel Campaign Node
// Generates campaign copy for email, tweet, and LinkedIn post based on a product description,
// target audience, and tone. Pure TypeScript, no external API calls.

import { defineNode } from "@jam-nodes/core";
import { z } from "zod";

// ---------------------------------------------------------------------------
// Schemas
// ---------------------------------------------------------------------------

export const MultiChannelCampaignInputSchema = z.object({
  /** Brief description of the product or service */
  productDescription: z.string().min(1),
  /** Who the campaign is aimed at — e.g., "developers", "marketers" */
  targetAudience: z.string().min(1),
  /** Desired writing tone */
  tone: z.enum(["friendly", "professional", "quirky"] as const),
});

export const MultiChannelCampaignOutputSchema = z.object({
  /** Subject line for the email */
  emailSubject: z.string(),
  /** Full email body */
  emailBody: z.string(),
  /** A tweet-sized message (max 280 chars) */
  tweet: z.string(),
  /** LinkedIn post copy */
  linkedInPost: z.string(),
});

export type MultiChannelCampaignInput = z.infer<
  typeof MultiChannelCampaignInputSchema
>;
export type MultiChannelCampaignOutput = z.infer<
  typeof MultiChannelCampaignOutputSchema
>;

// ---------------------------------------------------------------------------
// Helpers – simple template fillers
// ---------------------------------------------------------------------------

function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function generateEmailSubject(input: MultiChannelCampaignInput): string {
  const { productDescription, targetAudience, tone } = input;
  return `${capitalize(tone)} ${productDescription} for ${targetAudience}`;
}

function generateEmailBody(input: MultiChannelCampaignInput): string {
  const { productDescription, targetAudience, tone } = input;
  return `Hey ${targetAudience},\n\nWe’re thrilled to launch ${productDescription}. It’s designed to be ${tone} and will help you achieve great results.\n\nCheers,\nYour Team`;
}

function generateTweet(input: MultiChannelCampaignInput): string {
  const { productDescription, targetAudience, tone } = input;
  const tag = productDescription.replace(/\s+/g, "");
  return `🚀 ${productDescription} is now ${tone} for ${targetAudience}! #${tag}`;
}

function generateLinkedInPost(input: MultiChannelCampaignInput): string {
  const { productDescription, targetAudience, tone } = input;
  return `Introducing ${productDescription} — a ${tone} solution built for ${targetAudience}. We’ve crafted it to empower you and drive success. Learn more at https://example.com`;
}

// ---------------------------------------------------------------------------
// Node definition
// ---------------------------------------------------------------------------

export const multiChannelCampaignNode = defineNode({
  type: "multi_channel_campaign",
  name: "Multi‑Channel Campaign",
  description: "Generate email, tweet, and LinkedIn copy for a product launch",
  category: "action",
  inputSchema: MultiChannelCampaignInputSchema,
  outputSchema: MultiChannelCampaignOutputSchema,
  estimatedDuration: 5,
  capabilities: {
    supportsRerun: true,
    supportsBulkActions: true,
  },
  executor: async (input, _context) => {
    const emailSubject = generateEmailSubject(input);
    const emailBody = generateEmailBody(input);
    const tweet = generateTweet(input);
    const linkedInPost = generateLinkedInPost(input);

    return {
      success: true,
      output: {
        emailSubject,
        emailBody,
        tweet,
        linkedInPost,
      },
    };
  },
});
