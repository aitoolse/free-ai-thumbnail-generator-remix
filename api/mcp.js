import { handleMcpHttp } from '../lib/mcp-core.js';

export default async function handler(req, res) {
  return handleMcpHttp(req, res, process.env);
}
