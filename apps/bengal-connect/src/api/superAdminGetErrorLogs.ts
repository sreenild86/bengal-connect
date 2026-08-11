import { enrichCurrentUser } from '../lib/currentUser';
import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint, ZiteError } from 'zitejs/backend';

export default createEndpoint({
  description: 'Super Admin: fetch recent error logs with pagination and filters',
  authenticated: true,
  inputSchema: z.object({
    page: z.number().int().min(1).optional(),
    pageSize: z.number().int().min(1).max(100).optional(),
    severity: z.enum(['Error', 'Warning', 'Info']).optional(),
    search: z.string().max(200).optional(),
    userEmail: z.string().max(200).optional(),
    sinceMinutesAgo: z.number().int().min(1).optional(),
  }),
  outputSchema: z.object({
    logs: z.array(z.object({
      id: z.string(),
      endpoint: z.string().optional(),
      errorMessage: z.string().optional(),
      stackTrace: z.string().optional(),
      severity: z.string().optional(),
      userEmail: z.string().optional(),
      requestInput: z.string().optional(),
      httpStatus: z.string().optional(),
      occurredAt: z.string().optional(),
      userAgent: z.string().optional(),
    })),
    total: z.number(),
    page: z.number(),
    pageSize: z.number(),
    totalPages: z.number(),
    uniqueUsers: z.array(z.string()),
  }),
  execute: async ({ context, input }) => {
    await enrichCurrentUser(context);
    if (context.user.role !== 'Super Admin') {
      throw new ZiteError({ code: 'FORBIDDEN', message: 'Super Admins only' });
    }

    const page = input.page ?? 1;
    const pageSize = input.pageSize ?? 25;

    // Fetch all logs (up to 2000) sorted by most recent first
    const filters: Record<string, unknown> = {};
    if (input.severity) filters.severity = input.severity;

    const { records } = await zite.errorLogs.findAll({
      filters,
      limit: 2000,
    });

    // Sort by occurredAt descending
    records.sort((a, b) => {
      const ta = a.occurredAt ? new Date(a.occurredAt).getTime() : 0;
      const tb = b.occurredAt ? new Date(b.occurredAt).getTime() : 0;
      return tb - ta;
    });

    // Filter by time window if specified
    let filtered = records;
    if (input.sinceMinutesAgo) {
      const cutoff = Date.now() - input.sinceMinutesAgo * 60 * 1000;
      filtered = filtered.filter(r => r.occurredAt && new Date(r.occurredAt).getTime() >= cutoff);
    }

    // Filter by user email
    if (input.userEmail === '__public__') {
      filtered = filtered.filter(r => !r.userEmail || r.userEmail.trim() === '');
    } else if (input.userEmail) {
      filtered = filtered.filter(r => r.userEmail === input.userEmail);
    }

    // Text search
    if (input.search) {
      const q = input.search.toLowerCase();
      filtered = filtered.filter(r =>
        (r.endpoint ?? '').toLowerCase().includes(q) ||
        (r.errorMessage ?? '').toLowerCase().includes(q) ||
        (r.userEmail ?? '').toLowerCase().includes(q) ||
        (r.stackTrace ?? '').toLowerCase().includes(q)
      );
    }

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const offset = (page - 1) * pageSize;
    const paged = filtered.slice(offset, offset + pageSize);

    // Collect unique user emails from ALL records (before pagination) for the filter dropdown
    const uniqueUsersSet = new Set<string>();
    for (const r of records) {
      if (r.userEmail && r.userEmail.trim()) uniqueUsersSet.add(r.userEmail);
    }

    return {
      logs: paged,
      total,
      page,
      pageSize,
      totalPages,
      uniqueUsers: Array.from(uniqueUsersSet).sort(),
    };
  },
});
