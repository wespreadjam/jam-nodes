import { z } from 'zod';

const limit = z.number().int().min(1).max(100).optional().default(25);
const text = z.string().nullable().optional();

export const FsomeContactSchema = z.object({
  id: z.number(),
  name: text,
  jobTitle: text,
  email: text,
  phone: text,
  linkedinUrl: text,
  location: text,
  companyId: z.number().nullable().optional(),
  companyName: text,
  companyWebsite: text,
});
export type FsomeContact = z.infer<typeof FsomeContactSchema>;

export const FsomeCompanySchema = z.object({
  id: z.number(),
  name: text,
  website: text,
  industry: text,
  employees: text,
  country: text,
  linkedinUrl: text,
});
export type FsomeCompany = z.infer<typeof FsomeCompanySchema>;

export const FsomeFundingRoundSchema = z.object({
  id: z.number(),
  name: text,
  companyId: z.number().nullable().optional(),
  companyName: text,
  investmentType: text,
  amountUsd: z.number().nullable().optional(),
  announcedOn: text,
});
export type FsomeFundingRound = z.infer<typeof FsomeFundingRoundSchema>;

export const FsomeSearchContactsInputSchema = z.object({
  /** Job titles, such as "VP of Sales" */
  jobTitles: z.array(z.string()).optional(),
  /** Job levels, any of them */
  levels: z.array(z.enum(['board', 'c_level', 'vp', 'director', 'manager', 'staff'])).optional(),
  /** Countries people are based in */
  countries: z.array(z.string()).optional(),
  /** Industries of their company */
  industries: z.array(z.string()).optional(),
  /** Maximum number of contacts to return (1-100) */
  limit,
});
export type FsomeSearchContactsInput = z.infer<typeof FsomeSearchContactsInputSchema>;
export const FsomeSearchContactsOutputSchema = z.object({
  contacts: z.array(FsomeContactSchema),
  hasMore: z.boolean(),
});
export type FsomeSearchContactsOutput = z.infer<typeof FsomeSearchContactsOutputSchema>;

export const FsomeSearchCompaniesInputSchema = z.object({
  /** Start of the company name */
  name: z.string().optional(),
  /** Countries of the head office */
  countries: z.array(z.string()).optional(),
  /** Industries */
  industries: z.array(z.string()).optional(),
  /** Number of employees, such as { min: 51, max: 200 } */
  employees: z.object({ min: z.number().min(0).optional(), max: z.number().min(0).optional() }).optional(),
  /** Maximum number of companies to return (1-100) */
  limit,
});
export type FsomeSearchCompaniesInput = z.infer<typeof FsomeSearchCompaniesInputSchema>;
export const FsomeSearchCompaniesOutputSchema = z.object({
  companies: z.array(FsomeCompanySchema),
  hasMore: z.boolean(),
});
export type FsomeSearchCompaniesOutput = z.infer<typeof FsomeSearchCompaniesOutputSchema>;

export const FsomeEnrichContactInputSchema = z
  .object({
    email: z.string().optional(),
    linkedinUrl: z.string().optional(),
    /** Full name, together with domain */
    name: z.string().optional(),
    /** Company website domain, together with name */
    domain: z.string().optional(),
  })
  .refine((v) => Boolean(v.email || v.linkedinUrl || (v.name && v.domain)), {
    message: 'Give an email, a LinkedIn URL, or a name together with a domain',
  });
export type FsomeEnrichContactInput = z.infer<typeof FsomeEnrichContactInputSchema>;
export const FsomeEnrichContactOutputSchema = z.object({
  found: z.boolean(),
  contact: FsomeContactSchema.nullable(),
});
export type FsomeEnrichContactOutput = z.infer<typeof FsomeEnrichContactOutputSchema>;

export const FsomeSearchFundingRoundsInputSchema = z.object({
  /** Types of round, such as "seed" or "series_a" */
  investmentTypes: z.array(z.string()).optional(),
  /** How recent: past30, past90, past1y, past2y or past5y */
  announcedWithin: z.enum(['past30', 'past90', 'past1y', 'past2y', 'past5y']).optional(),
  /** Maximum number of rounds to return (1-100) */
  limit,
});
export type FsomeSearchFundingRoundsInput = z.infer<typeof FsomeSearchFundingRoundsInputSchema>;
export const FsomeSearchFundingRoundsOutputSchema = z.object({
  fundingRounds: z.array(FsomeFundingRoundSchema),
  hasMore: z.boolean(),
});
export type FsomeSearchFundingRoundsOutput = z.infer<typeof FsomeSearchFundingRoundsOutputSchema>;
