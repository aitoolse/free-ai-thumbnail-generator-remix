import { handleRestGenerateHttp } from '../../lib/mcp-core.js';

export default async function handler(req, res) {
  return handleRestGenerateHttp(req, res, process.env);
}
