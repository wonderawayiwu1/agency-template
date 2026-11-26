/**
 * WonderTech AI Assistant — Netlify Function
 * ------------------------------------------
 * - Validates HTTP method, JSON body, and message length
 * - Enforces configurable origin CORS + lightweight per-IP rate limiting
 * - Runs deterministic retrieval over chatbot/knowledge/*.json
 * - Uses Gemini or Groq when API keys are configured in Netlify env vars
 * - Falls back cleanly to retrieval-grounded answers when no LLM key is set
 */

const { createRetrievalEngine } = require('../../chatbot/retrieval/retrieval');
const { loadKnowledgeDocuments } = require('../../chatbot/retrieval/loadKnowledge');

const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 20;
const rateBuckets = new Map();

let retrievalEngine = null;

function getRetrievalEngine() {
  if (!retrievalEngine) {
    const documents = loadKnowledgeDocuments();
    retrievalEngine = createRetrievalEngine({
      documents,
      maxResults: 5,
      minScore: 0.12
    });
  }
  return retrievalEngine;
}

function getAllowedOrigins() {
  const raw = process.env.ALLOWED_ORIGINS || '';
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function buildCorsHeaders(event) {
  const headers = event && event.headers ? event.headers : {};
  const origin = headers.origin || headers.Origin || '';
  const allowed = getAllowedOrigins();

  let allowOrigin = '*';
  if (allowed.length > 0) {
    allowOrigin = allowed.includes(origin) ? origin : allowed[0];
  } else if (origin) {
    allowOrigin = origin;
  }

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
    'Content-Type': 'application/json; charset=utf-8'
  };
}

function isOriginAllowed(event) {
  const allowed = getAllowedOrigins();
  if (allowed.length === 0) return true;
  const headers = event && event.headers ? event.headers : {};
  const origin = headers.origin || headers.Origin || '';
  if (!origin) return true;
  return allowed.includes(origin);
}

function checkRateLimit(event) {
  const headers = event && event.headers ? event.headers : {};
  const ip =
    headers['x-nf-client-connection-ip'] ||
    (headers['x-forwarded-for'] || '').split(',')[0].trim() ||
    'unknown';

  if (ip === 'unknown') return true;

  const now = Date.now();
  const bucket = rateBuckets.get(ip);

  if (!bucket || now - bucket.start > RATE_LIMIT_WINDOW_MS) {
    rateBuckets.set(ip, { start: now, count: 1 });
    return true;
  }

  if (bucket.count >= RATE_LIMIT_MAX_REQUESTS) {
    return false;
  }

  bucket.count += 1;
  return true;
}

function jsonResponse(statusCode, payload, corsHeaders) {
  return {
    statusCode,
    headers: corsHeaders,
    body: JSON.stringify(payload)
  };
}

function parseBody(event) {
  if (!event.body) {
    return { ok: false, error: 'Request body is required.' };
  }

  try {
    const raw = event.isBase64Encoded
      ? Buffer.from(event.body, 'base64').toString('utf8')
      : event.body;
    const data = JSON.parse(raw);
    return { ok: true, data };
  } catch {
    return { ok: false, error: 'Request body must be valid JSON.' };
  }
}

function composeKnowledgeReply(query, matches) {
  if (!matches || matches.length === 0 || matches[0].score < 1.2) {
    return (
      "I can answer questions about WonderTech Solutions' services (websites, custom software, mobile apps, AI & chatbots, automation, and Power BI dashboards), technologies, portfolio, process, and how to get started.\n\n" +
      "For specifics about your project or a tailored quote, send a message on WhatsApp (+233 54 600 4395) or use the Start a Project form below."
    );
  }

  const primary = matches[0];
  const secondary = matches[1];
  const parts = [primary.content];

  if (
    secondary &&
    secondary.score >= primary.score * 0.68 &&
    secondary.sourceId !== primary.sourceId &&
    secondary.summary
  ) {
    parts.push(secondary.summary);
  }

  return parts.join('\n\n');
}

function buildSystemPrompt(matches) {
  const context = matches
    .map((m, idx) => `[${idx + 1}] ${m.title} (${m.category}): ${m.content}`)
    .join('\n\n');

  return (
    'You are the WonderTech AI Assistant for WonderTech Solutions, a founder-led software engineering, AI, business automation, and data intelligence studio based in Ghana serving clients locally and internationally.\n' +
    'Rules:\n' +
    '- Answer concisely, clearly, and helpfully in 2-4 short sentences (or brief bullet points when listing services/technologies).\n' +
    '- Stay strictly grounded in the provided knowledge context. Never invent prices, fixed timelines, team headcounts, fake clients, or unverified claims.\n' +
    '- If the question is outside WonderTech Solutions or asks for pricing/timelines, politely direct the visitor to WhatsApp (+233 54 600 4395), email (wonderawayiwu@gmail.com), or the Start a Project form.\n\n' +
    `Knowledge Context:\n${context || 'No direct knowledge chunks matched.'}`
  );
}

async function generateWithGemini(message, matches) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || typeof fetch !== 'function') return null;

  const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: buildSystemPrompt(matches) }] },
      contents: [{ role: 'user', parts: [{ text: message }] }],
      generationConfig: { temperature: 0.3, maxOutputTokens: 320 }
    })
  });

  if (!response.ok) return null;
  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  return typeof text === 'string' && text.trim() ? text.trim() : null;
}

async function generateWithGroq(message, matches) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey || typeof fetch !== 'function') return null;

  const model = process.env.GROQ_MODEL || 'llama-3.1-8b-instant';
  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      temperature: 0.3,
      max_tokens: 320,
      messages: [
        { role: 'system', content: buildSystemPrompt(matches) },
        { role: 'user', content: message }
      ]
    })
  });

  if (!response.ok) return null;
  const data = await response.json();
  const text = data?.choices?.[0]?.message?.content;
  return typeof text === 'string' && text.trim() ? text.trim() : null;
}

exports.handler = async function handler(event) {
  const corsHeaders = buildCorsHeaders(event);

  try {
    if (event.httpMethod === 'OPTIONS') {
      return {
        statusCode: 204,
        headers: corsHeaders,
        body: ''
      };
    }

    if (!isOriginAllowed(event)) {
      return jsonResponse(403, {
        ok: false,
        error: 'Origin not allowed.',
        code: 'origin_not_allowed'
      }, corsHeaders);
    }

    if (event.httpMethod !== 'POST') {
      return jsonResponse(405, {
        ok: false,
        error: 'Method not allowed. Use POST.',
        code: 'method_not_allowed'
      }, corsHeaders);
    }

    if (!checkRateLimit(event)) {
      return jsonResponse(429, {
        ok: false,
        error: 'Too many requests. Please wait a moment and try again.',
        code: 'rate_limited'
      }, corsHeaders);
    }

    const parsed = parseBody(event);
    if (!parsed.ok) {
      return jsonResponse(400, {
        ok: false,
        error: parsed.error,
        code: 'invalid_json'
      }, corsHeaders);
    }

    const message = typeof parsed.data.message === 'string'
      ? parsed.data.message.trim()
      : '';

    if (!message) {
      return jsonResponse(400, {
        ok: false,
        error: 'Field "message" is required and must be a non-empty string.',
        code: 'missing_message'
      }, corsHeaders);
    }

    if (message.length > 2000) {
      return jsonResponse(400, {
        ok: false,
        error: 'Message is too long (max 2000 characters).',
        code: 'message_too_long'
      }, corsHeaders);
    }

    const engine = getRetrievalEngine();
    const matches = engine.retrieve(message);

    let reply = null;
    let mode = 'knowledge_retrieval';

    try {
      reply = await generateWithGemini(message, matches);
      if (reply) mode = 'gemini_rag';
    } catch (providerErr) {
      console.warn('Gemini provider fallback:', providerErr.message);
    }

    if (!reply) {
      try {
        reply = await generateWithGroq(message, matches);
        if (reply) mode = 'groq_rag';
      } catch (providerErr) {
        console.warn('Groq provider fallback:', providerErr.message);
      }
    }

    if (!reply) {
      reply = composeKnowledgeReply(message, matches);
    }

    return jsonResponse(200, {
      ok: true,
      status: 'ready',
      mode,
      assistant: 'WonderTech AI Assistant',
      reply,
      query: message,
      retrieval: {
        count: matches.length,
        matches: matches.map((match) => ({
          id: match.id,
          sourceId: match.sourceId,
          category: match.category,
          title: match.title,
          score: match.score
        }))
      }
    }, corsHeaders);
  } catch (error) {
    console.error('WonderTech chat function error:', error);
    return jsonResponse(500, {
      ok: false,
      error: 'Unexpected server error.',
      code: 'server_error'
    }, corsHeaders);
  }
};
