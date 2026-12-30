import type { FsomeCompany, FsomeContact, FsomeFundingRound } from './schemas.js';

type Row = Record<string, unknown>;

const text = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null);
const num = (v: unknown): number | null => (typeof v === 'number' ? v : null);
const inner = (row: Row, key: string): Row => (row[key] as Row | null | undefined) ?? {};

/** The records of a search answer */
export function rows(answer: Row): Row[] {
  return Array.isArray(answer['data']) ? (answer['data'] as Row[]) : [];
}

/** A search answer nests the company, an enrich answer has company_* fields */
export function toContact(row: Row): FsomeContact {
  const company = inner(row, 'company');
  return {
    id: Number(row['id']),
    name: text(row['name']),
    jobTitle: text(row['job_title']),
    email: text(row['email']),
    phone: text(row['mobile']) ?? text(row['work_mobile']) ?? text(row['work_phone']),
    linkedinUrl: text(row['linkedin_url']),
    location: text(row['location']),
    companyId: num(row['company_id']) ?? num(company['id']),
    companyName: text(row['company_name']) ?? text(company['name']),
    companyWebsite: text(row['company_website']) ?? text(company['website']),
  };
}

export function toCompany(row: Row): FsomeCompany {
  return {
    id: Number(row['id']),
    name: text(row['name']),
    website: text(row['website']),
    industry: text(row['industry']),
    employees: text(row['employees']),
    country: text(row['country']) ?? text(inner(row, 'headquarters')['country']),
    linkedinUrl: text(row['linkedin_url']),
  };
}

export function toFundingRound(row: Row): FsomeFundingRound {
  return {
    id: Number(row['id']),
    name: text(row['name']),
    companyId: num(row['company_id']),
    companyName: text(row['company_name']),
    investmentType: text(row['investment_type']),
    amountUsd: num(row['amount_usd']),
    announcedOn: text(row['announced_on']),
  };
}
