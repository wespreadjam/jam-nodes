import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  fsomeCredential,
  fsomeEnrichContactNode,
  fsomeSearchCompaniesNode,
  fsomeSearchContactsNode,
  fsomeSearchFundingRoundsNode,
  FsomeEnrichContactInputSchema,
  FsomeSearchContactsInputSchema,
} from '../index.js';

const context = { credentials: { fsome: { apiKey: 'test-key' } } } as any;
const person = {
  id: 2001,
  name: 'Jane Doe',
  job_title: 'VP of Sales',
  email: 'jane@example.com',
  mobile: null,
  work_mobile: '+1 512 555 0143',
  linkedin_url: 'linkedin.com/in/jane-doe-example',
};

function answer(status: number, body: unknown) {
  const mock = vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal('fetch', mock);
  return { mock, sent: () => JSON.parse(String(mock.mock.calls[0]![1].body)) };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('fsome', () => {
  it('defines the credential and the input rules', () => {
    expect(fsomeCredential.name).toBe('fsome');
    expect(FsomeSearchContactsInputSchema.parse({}).limit).toBe(25);
    expect(FsomeSearchContactsInputSchema.safeParse({ limit: 101 }).success).toBe(false);
    expect(FsomeEnrichContactInputSchema.safeParse({ name: 'Jane Doe' }).success).toBe(false);
    expect(FsomeEnrichContactInputSchema.safeParse({ name: 'Jane Doe', domain: 'example.com' }).success).toBe(true);
  });

  it('searches contacts with only the filters that were set', async () => {
    const { mock, sent } = answer(200, {
      data: [{ ...person, company: { id: 1001, name: 'Example Robotics Inc.', website: 'example.com' } }],
      has_more: true,
    });
    const result = await fsomeSearchContactsNode.executor({ jobTitles: ['VP of Sales'], levels: [], limit: 10 }, context);
    expect(sent()).toEqual({ limit: 10, filters: { job_titles: ['VP of Sales'] } });
    expect(mock.mock.calls[0]![0]).toBe('https://fsome.com/api/v2/contacts/search');
    expect((mock.mock.calls[0]![1].headers as any).Authorization).toBe('Bearer test-key');
    expect(result.output).toMatchObject({
      hasMore: true,
      contacts: [{ id: 2001, phone: '+1 512 555 0143', companyId: 1001, companyName: 'Example Robotics Inc.' }],
    });
  });

  it('searches companies and funding rounds', async () => {
    answer(200, { data: [{ id: 1001, name: 'Example Robotics Inc.', headquarters: { country: 'United States' } }], has_more: false });
    const companies = await fsomeSearchCompaniesNode.executor({ countries: ['United States'], employees: { min: 51 }, limit: 1 }, context);
    expect(companies.output).toMatchObject({ companies: [{ id: 1001, country: 'United States' }], hasMore: false });

    const { sent } = answer(200, { data: [{ id: 4001, company_id: 1001, amount_usd: 12000000, announced_on: '2026-11-04' }] });
    const rounds = await fsomeSearchFundingRoundsNode.executor({ investmentTypes: ['series_a'], announcedWithin: 'past90', limit: 5 }, context);
    expect(sent().filters).toEqual({ investment_types: ['series_a'], announced_within: 'past90' });
    expect(rounds.output).toMatchObject({ fundingRounds: [{ amountUsd: 12000000, companyId: 1001 }] });
  });

  it('enriches a person, and says so when there is no match', async () => {
    const { sent } = answer(200, { ...person, company_id: 1001, company_name: 'Example Robotics Inc.', found: true });
    const hit = await fsomeEnrichContactNode.executor({ email: 'jane@example.com' }, context);
    expect(sent()).toEqual({ email: 'jane@example.com', allow_empty: true });
    expect(hit.output).toMatchObject({ found: true, contact: { email: 'jane@example.com', companyId: 1001 } });

    answer(200, { object: 'contact', found: false });
    const miss = await fsomeEnrichContactNode.executor({ email: 'nobody@example.com' }, context);
    expect(miss).toEqual({ success: true, output: { found: false, contact: null } });
  });

  it('reports a missing key and an API error', async () => {
    const none = await fsomeSearchContactsNode.executor({ limit: 1 }, {} as any);
    expect(none.success).toBe(false);
    expect(none.error).toContain('API key not configured');
    answer(400, { title: 'unknown filter' });
    const bad = await fsomeSearchContactsNode.executor({ limit: 1 }, context);
    expect(bad.success).toBe(false);
    expect(bad.error).toContain('unknown filter');
  });
});
