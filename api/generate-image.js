import { handleGenerateThumbnailRequest } from '../lib/cloudflareThumbnail.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  try {
    let body = req.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch {
        return res.status(400).json({ error: 'Invalid JSON request body.' });
      }
    }

    const result = await handleGenerateThumbnailRequest(body, process.env);
    return res.status(result.status).json(result.payload);
  } catch {
    return res.status(500).json({
      error: 'Image generation is busy right now. Please try again in a moment.',
    });
  }
}
