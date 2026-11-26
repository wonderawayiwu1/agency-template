/**
 * WonderTech AI Assistant — provider configuration template
 * ---------------------------------------------------------
 * Copy ideas from this file into Netlify environment variables.
 * NEVER commit real API keys to the repository.
 *
 * Planned Netlify environment variables (Task 2+):
 *   GEMINI_API_KEY
 *   GROQ_API_KEY
 *   AI_PROVIDER_PRIMARY=gemini|groq
 *   AI_PROVIDER_FALLBACK=groq|gemini
 *
 * Browser JavaScript must never receive these secrets.
 * All provider calls must go through netlify/functions/chat.js.
 */

const WonderTechAIConfig = {
  assistantName: 'WonderTech AI Assistant',
  version: '0.1.0-foundation',
  providers: {
    gemini: {
      id: 'gemini',
      label: 'Google Gemini',
      // Model selection happens server-side in a later task.
      enabled: false
    },
    groq: {
      id: 'groq',
      label: 'Groq',
      enabled: false
    }
  },
  retrieval: {
    maxResults: 5,
    minScore: 0.12
  },
  safety: {
    refuseInventedPricing: true,
    refuseInventedTimelines: true,
    requireContactHandoffForUnknown: true
  }
};

if (typeof module === 'object' && module.exports) {
  module.exports = WonderTechAIConfig;
}
