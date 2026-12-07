// Cloudflare Worker for forwardkeyhomes.com.
// Serves the built site from ./dist, redirects www to the bare domain, and handles:
//
//   POST /api/request  options review form -> emailed to the owner (Resend)
//   POST /api/guide    options guide -> Cloudflare Workers AI
//
// Secrets (set with `npx wrangler secret put NAME`):
//   RESEND_API_KEY  API key from resend.com
// Vars (wrangler.jsonc):
//   REQUEST_TO      inbox that receives review requests
//   REQUEST_FROM    verified sender, e.g. "Forward Key Homes <requests@forwardkeyhomes.com>"

const SITUATIONS = ['behind on payments', 'pre-foreclosure notice received', 'exploring options'];
const TIMELINES = ['as soon as possible', 'within 30 days', 'within 1–3 months', 'just exploring'];
const PAYMENT = ['Current, but concerned', 'Behind on payments', 'Foreclosure notice received'];
const GUIDE_TIMELINES = ['No known deadline', 'Within 30 days', 'Within 1–3 months', 'Court or sale date scheduled'];

const AI_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

const str = (v, max) => (typeof v === 'string' ? v.trim() : '').slice(0, max + 1);

async function readJson(request) {
  if (!(request.headers.get('content-type') || '').includes('application/json')) return null;
  const raw = await request.text();
  if (raw.length > 20000) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function limited(env, request, key) {
  if (!env.LIMITER) return false;
  const ip = request.headers.get('cf-connecting-ip') || 'unknown';
  const { success } = await env.LIMITER.limit({ key: `${key}:${ip}` });
  return !success;
}

async function handleRequest(request, env) {
  if (await limited(env, request, 'request')) return json({ error: 'Too many requests. Please try again in a minute.' }, 429);
  const b = await readJson(request);
  if (!b) return json({ error: 'Invalid request.' }, 400);

  // Honeypot field: bots fill it, people never see it.
  if (str(b.website, 200)) return json({ ok: true });

  const d = {
    name: str(b.name, 100),
    phone: str(b.phone, 30),
    email: str(b.email, 255),
    property_address: str(b.property_address, 300),
    situation: str(b.situation, 100),
    timeline: str(b.timeline, 100),
    message: str(b.message, 3000),
  };
  const ok =
    d.name && d.name.length <= 100 &&
    /^[+()\d\s.-]+$/.test(d.phone) && d.phone.replace(/\D/g, '').length >= 7 && d.phone.length <= 30 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email) && d.email.length <= 255 &&
    d.property_address && d.property_address.length <= 300 &&
    SITUATIONS.includes(d.situation) && TIMELINES.includes(d.timeline) &&
    d.message.length <= 3000 && b.consent === true;
  if (!ok) return json({ error: 'Please check the form and try again.' }, 400);

  if (!env.RESEND_API_KEY || !env.REQUEST_TO || !env.REQUEST_FROM) {
    console.error('Email is not configured: set RESEND_API_KEY, REQUEST_TO and REQUEST_FROM.');
    return json({ error: 'Not configured.' }, 500);
  }

  const received = new Date().toLocaleString('en-US', { timeZone: 'America/Indiana/Indianapolis' });
  const body = [
    'New free options review request from forwardkeyhomes.com',
    '',
    `Name:              ${d.name}`,
    `Phone:             ${d.phone}`,
    `Email:             ${d.email}`,
    `Property address:  ${d.property_address}`,
    `Situation:         ${d.situation}`,
    `Timeline:          ${d.timeline}`,
    '',
    'Anything else:',
    d.message || '(nothing added)',
    '',
    `Received: ${received} (Indianapolis time)`,
    'The visitor agreed to be contacted by phone or email about this request.',
  ].join('\n');

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: env.REQUEST_FROM,
      to: env.REQUEST_TO.split(',').map((s) => s.trim()),
      reply_to: d.email,
      subject: `Options review request: ${d.name.replace(/[\r\n]/g, ' ')}`,
      text: body,
    }),
  });
  if (!res.ok) {
    console.error('Resend error', res.status, await res.text());
    return json({ error: 'Could not send.' }, 502);
  }
  return json({ ok: true });
}

const GUIDE_PROMPT = `You write short, plain-language options guides for Forward Key Homes, a locally owned company in Indianapolis, Indiana that helps homeowners who are behind on their mortgage or facing pre-foreclosure.

The reader is a stressed homeowner. Write calmly, warmly and plainly, like a knowledgeable neighbor. Never use pressure or urgency for sales. Use short paragraphs and simple words. Do not use Markdown headings, bold or tables; plain text with short paragraphs and simple "- " lists only.

Explain the options that may be relevant to their situation, including ones Forward Key Homes does not profit from. The options to consider are:
- Talking to the loan servicer: repayment plan, loan modification, or forbearance.
- Free help from a HUD-approved housing counselor (hud.gov/counseling) and Indiana legal aid (indianalegalhelp.org). Indiana also offers a settlement conference in foreclosure cases.
- A lender-approved short sale if they owe more than the home is worth (lender must agree; ask in writing about any remaining debt; tax and credit effects should be discussed with a professional).
- A deed in lieu of foreclosure.
- A reverse mortgage for homeowners 62 or older (no required monthly mortgage payment, but taxes, insurance and upkeep are still due; interest and fees add to the balance; HUD counseling is required).
- A traditional market sale with an agent.
- A cash sale to Forward Key Homes: as-is, can close in 7–14 days when title and closing requirements are met. Be honest that Forward Key Homes may profit and that a cash offer may be lower than a market sale.

Rules:
- General education only. Never give legal, financial or tax advice, never promise outcomes, and never invent deadlines, laws, numbers or prices.
- Say clearly that this guide does not pause a foreclosure or extend any deadline, and that any court papers or deadlines must be followed.
- If a court or sale date is scheduled or a foreclosure notice was received, encourage contacting the servicer, a HUD-approved counselor and legal aid promptly.
- End with 3 to 5 concrete questions they can ask their servicer, a HUD-approved counselor or an attorney.
- Keep it under 450 words.
- If the message is not about a home or mortgage situation, briefly say you can only help with homeowner options and suggest calling Forward Key Homes at 317-513-3306.`;

async function handleGuide(request, env) {
  if (await limited(env, request, 'guide')) return json({ error: 'Too many requests. Please wait a minute and try again.' }, 429);
  const b = await readJson(request);
  if (!b) return json({ error: 'Invalid request.' }, 400);
  const paymentStatus = str(b.paymentStatus, 100);
  const timeline = str(b.timeline, 100);
  const concerns = str(b.concerns, 2000);
  if (!PAYMENT.includes(paymentStatus) || !GUIDE_TIMELINES.includes(timeline) || !concerns || concerns.length > 2000 || b.consent !== true) {
    return json({ error: 'Choose your payment status and timeline, share your concern, and agree to AI processing.' }, 400);
  }

  try {
    const out = await env.AI.run(AI_MODEL, {
      messages: [
        { role: 'system', content: GUIDE_PROMPT },
        {
          role: 'user',
          content: `Payment status: ${paymentStatus}\nTimeline: ${timeline}\nIn my own words: ${concerns}`,
        },
      ],
      max_tokens: 900,
      temperature: 0.4,
    });
    const text = (out && typeof out.response === 'string' ? out.response : '').trim();
    if (!text) throw new Error('Empty AI response');
    return json({ text });
  } catch (err) {
    console.error('Guide error', err);
    return json({ error: 'The guide is unavailable. Please request a free options review instead.' }, 502);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // One address for search engines, as on the old site: https and the bare domain.
    const onDomain = url.hostname === 'forwardkeyhomes.com' || url.hostname === 'www.forwardkeyhomes.com';
    if (onDomain && (url.protocol === 'http:' || url.hostname === 'www.forwardkeyhomes.com')) {
      url.protocol = 'https:';
      url.hostname = 'forwardkeyhomes.com';
      return Response.redirect(url.toString(), 301);
    }
    const { pathname } = url;
    if (pathname === '/api/request' || pathname === '/api/guide') {
      if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);
      return pathname === '/api/request' ? handleRequest(request, env) : handleGuide(request, env);
    }
    if (pathname.startsWith('/api/')) return json({ error: 'Not found.' }, 404);
    return env.ASSETS.fetch(request);
  },
};
