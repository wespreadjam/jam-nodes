import { describe, it, expect } from "vitest";
import { multiChannelCampaignNode } from "../multi-channel-campaign.js";
import type { NodeExecutionContext } from "@jam-nodes/core";

const dummyContext: NodeExecutionContext = {
  userId: "test_user",
  workflowExecutionId: "wf_test",
  variables: {},
  resolveNestedPath: () => undefined,
};

describe("multiChannelCampaignNode", () => {
  it("generates campaign copy with correct placeholders", async () => {
    const input = {
      productDescription: "SpreadJam SuperTool",
      targetAudience: "developers",
      tone: "quirky" as const,
    };

    const result = await multiChannelCampaignNode.executor(input, dummyContext);
    expect(result.success).toBe(true);
    const out = result.output!;
    expect(out.emailSubject).toContain("Quirky");
    expect(out.emailSubject).toContain("SpreadJam SuperTool");
    expect(out.emailSubject).toContain("developers");
    expect(out.emailBody).toContain("Hey developers");
    expect(out.tweet).toContain("SpreadJam SuperTool");
    expect(out.tweet).toContain("developers");
    expect(out.tweet).toContain("quirky");
    expect(out.linkedInPost).toContain("SpreadJam SuperTool");
    expect(out.linkedInPost).toContain("developers");
    expect(out.linkedInPost).toContain("quirky");
  });
});
