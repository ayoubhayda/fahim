// Fahim — minimal backend for BYD Maroc (Auto Nejma)
// Serves the web app and proxies chat requests to the Anthropic Messages API.
// The API key stays on the server; the browser never sees it.
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json({ limit: '12mb' })); // photos are sent as base64

const API_KEY = process.env.ANTHROPIC_API_KEY;
const MODEL_DEFAULT = process.env.FAHIM_MODEL || 'claude-sonnet-5-5';
const MODEL_QUICK = process.env.FAHIM_MODEL_QUICK || 'claude-haiku-5-5';
const PORT = process.env.PORT || 3000;
if (!API_KEY) console.warn('⚠️  ANTHROPIC_API_KEY is not set: /api/chat will fail.');

// Very small in-memory rate limit: 30 requests / 5 minutes per IP.
const hits = new Map();
function rateLimited(ip) {
  const now = Date.now(), win = 5 * 60 * 1000, max = 30;
  const list = (hits.get(ip) || []).filter(t => now - t < win);
  list.push(now); hits.set(ip, list);
  return list.length > max;
}

app.post('/api/chat', async (req, res) => {
  try {
    if (rateLimited(req.ip)) return res.status(429).json({ error: 'rate_limited' });
    const { messages, tools, tier } = req.body || {};
    if (!Array.isArray(messages) || !messages.length) return res.status(400).json({ error: 'messages required' });
    // The app puts Fahim's instructions in the first user message; move them to `system`.
    let system;
    const msgs = messages.slice();
    if (msgs[0].role === 'user' && typeof msgs[0].content === 'string' && msgs[0].content.includes('You are "Fahim"')) {
      system = msgs[0].content;
      msgs[0] = { role: 'user', content: '(start)' };
    }
    const body = {
      model: tier === 'quick' ? MODEL_QUICK : MODEL_DEFAULT,
      max_tokens: 1024,
      messages: msgs,
      ...(system ? { system } : {}),
      ...(Array.isArray(tools) && tools.length ? { tools } : {}),
    };
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify(body),
    });
    const data = await r.json();
    if (!r.ok) { console.error('Anthropic error', r.status, data); return res.status(r.status === 429 ? 429 : 502).json({ error: 'upstream', detail: data?.error?.message }); }
    res.json({ content: data.content, stop_reason: data.stop_reason });
  } catch (e) {
    console.error(e); res.status(500).json({ error: 'server' });
  }
});

app.use(express.static(path.join(__dirname, '..', 'web')));
app.listen(PORT, () => console.log(`Fahim running on http://localhost:${PORT}`));
