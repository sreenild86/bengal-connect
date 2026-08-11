import { z } from 'zod';
import { zite } from 'zitejs/db';
import { createEndpoint } from 'zitejs/backend';

export default createEndpoint({
  description: 'Log an API error/exception to the Error Logs table. Not authenticated so frontend errors can be captured too.',
  inputSchema: z.object({
    endpoint: z.string().max(200),
    errorMessage: z.string().max(2000),
    stackTrace: z.string().max(10000).optional(),
    severity: z.enum(['Error', 'Warning', 'Info']).optional(),
    userEmail: z.string().max(200).optional(),
    requestInput: z.string().max(5000).optional(),
    httpStatus: z.string().max(10).optional(),
    userAgent: z.string().max(500).optional(),
  }),
  outputSchema: z.object({ success: z.boolean() }),
  execute: async ({ input }) => {
    await zite.errorLogs.create({
      record: {
        endpoint: input.endpoint,
        errorMessage: input.errorMessage,
        stackTrace: input.stackTrace,
        severity: input.severity ?? 'Error',
        userEmail: input.userEmail,
        requestInput: input.requestInput,
        httpStatus: input.httpStatus,
        occurredAt: new Date().toISOString(),
        userAgent: input.userAgent,
      },
    });
    return { success: true };
  },
});
