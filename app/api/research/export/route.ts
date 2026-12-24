/**
 * GET /api/research/export
 *
 * Researcher-only: export participant data as JSON or CSV.
 *
 * Only rows of users whose profiles.consented_at is set are exported — i.e.
 * the researcher has checked their signed paper consent form (vault ADR-007).
 * Signing in no longer implies consent, so an unfiltered export would include
 * people who never agreed to research use. Rows with no user (guest
 * beta_feedback) are excluded for the same reason.
 *
 * Rows dated before a participant's study day 0 (profiles.study_start_at,
 * migration 026 — e.g. family-trial rows of a carried-over participant) are
 * exported too: the default analysis drops them (vault ADR-008), but the
 * sensitivity analysis needs them. The full JSON export therefore carries
 * `participants` (participant, day0) so the day-0 rule can be applied; day 0
 * = the Asia/Tokyo date of study_start_at, as in cohort-queries.sql.
 *
 * Output is pseudonymised (lib/research-export.ts): user ids are replaced by
 * participant codes and only allow-listed columns are included.
 *
 * Query params:
 *   participant — a participant code (optional; omit for all).
 *   table    — one of EXPORT_TABLES (optional; omit for full nested JSON)
 *   format   — 'json' (default) | 'csv'
 *
 * Response: application/json or text/csv with Content-Disposition attachment.
 *
 * 401 — not authenticated
 * 403 — not a researcher
 * 400 — invalid table param
 */

import { NextResponse } from 'next/server';
import { getServerUser, createServerSupabase, createServiceSupabase } from '@/lib/supabase-server';
import { getParticipantCodes } from '@/lib/participant-codes';
import { EXPORT_COLUMNS, EXPORT_TABLES, isExportTable, pseudonymise, toCsv, type ExportTable } from '@/lib/research-export';
import { toJstDate } from '@/lib/format-date';
import type { ResearcherAccessLogInsert } from '@/lib/database.types';

/** PostgREST returns at most this many rows per request; more needs paging. */
const PAGE = 1000;

export async function GET(request: Request): Promise<NextResponse> {
  const user = await getServerUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = await createServerSupabase();

  // Role check
  const { data: self } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  if (self?.role !== 'researcher') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const params      = new URL(request.url).searchParams;
  const participant = params.get('participant');
  const table       = params.get('table');
  const format      = params.get('format') ?? 'json';

  if (table !== null && !isExportTable(table)) {
    return NextResponse.json({ error: `Invalid table. Choose one of: ${EXPORT_TABLES.join(', ')}` }, { status: 400 });
  }

  // Service client bypasses RLS for cross-user reads.
  const svc = await createServiceSupabase();

  try {
    // Consent filter: the only users whose rows may leave this endpoint.
    const { data: consented, error: consentErr } = await svc
      .from('profiles')
      .select('id, study_start_at')
      .not('consented_at', 'is', null);
    if (consentErr) throw consentErr;

    const allCodes = await getParticipantCodes(svc, consented.map((p) => p.id));
    const people = consented.filter((p) => participant === null || allCodes.get(p.id) === participant);
    const codes = new Map(people.flatMap((p) => { const c = allCodes.get(p.id); return c ? [[p.id, c] as const] : []; }));
    const ids = [...codes.keys()];

    // IRB audit log. Awaited: data does not leave without a record of it.
    const logEntry: ResearcherAccessLogInsert = {
      researcher_id:  user.id,
      endpoint:       '/api/research/export',
      filter_user_id: participant !== null ? ids[0] ?? null : null,
      table_name:     table,
    };
    const { error: auditErr } = await svc.from('researcher_access_log').insert(logEntry);
    if (auditErr) throw auditErr;

    const fetchTable = async (name: ExportTable): Promise<Record<string, unknown>[]> => {
      if (ids.length === 0) return [];
      const rows: Record<string, unknown>[] = [];
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await svc.from(name).select(`user_id, ${EXPORT_COLUMNS[name].join(', ')}`)
          .in('user_id', ids).order('id').range(from, from + PAGE - 1);
        if (error) throw error;
        const page = (data ?? []) as unknown as Record<string, unknown>[];
        rows.push(...page);
        if (page.length < PAGE) break;
      }
      return pseudonymise(name, rows, codes);
    };

    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const attachment = (name: string) => ({ 'Content-Disposition': `attachment; filename="diet-tracker_${name}_${stamp}.${format === 'csv' && table ? 'csv' : 'json'}"` });

    if (table !== null) {
      const rows = await fetchTable(table);
      if (format === 'csv') {
        return new NextResponse(toCsv(rows), { headers: { 'Content-Type': 'text/csv; charset=utf-8', ...attachment(table) } });
      }
      return NextResponse.json(rows, { headers: attachment(table) });
    }

    const tables = await Promise.all(EXPORT_TABLES.map(async (name) => [name, await fetchTable(name)] as const));
    return NextResponse.json({
      exported_at: new Date().toISOString(),
      participants: people.map((p) => ({
        participant: codes.get(p.id),
        day0: p.study_start_at ? toJstDate(Date.parse(p.study_start_at)) : null,
      })),
      ...Object.fromEntries(tables),
    }, { headers: attachment('full_export') });
  } catch (err) {
    // An empty array must mean "no rows", never "the query failed".
    console.error('[RESEARCH_EXPORT_ERROR]', err);
    return NextResponse.json({ error: 'Export failed. Please try again.' }, { status: 500 });
  }
}
