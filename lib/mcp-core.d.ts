import type { IncomingMessage, ServerResponse } from 'node:http';

export function handleMcpHttp(
  req: IncomingMessage & { body?: unknown },
  res: ServerResponse,
  env?: Record<string, string | undefined>
): Promise<void>;

export function handleRestGenerateHttp(
  req: IncomingMessage & { body?: unknown },
  res: ServerResponse,
  env?: Record<string, string | undefined>
): Promise<void>;
