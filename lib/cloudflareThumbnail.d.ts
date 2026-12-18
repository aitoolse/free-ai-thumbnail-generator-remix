export interface CloudflareAccount {
  accountId: string;
  apiToken: string;
}

export function parseCloudflareAccounts(env?: Record<string, string | undefined>): CloudflareAccount[];

export function handleGenerateThumbnailRequest(
  body: unknown,
  env?: Record<string, string | undefined>
): Promise<{
  status: number;
  payload: { image: string } | { error: string };
}>;
