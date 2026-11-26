# WonderTech Solutions

Official business website for **WonderTech Solutions** — an independent software engineering, AI, business automation, and data intelligence studio based in Ghana serving clients locally and internationally.

## What's Inside

- `index.html` — Main single-page business site with semantic HTML, Open Graph/Twitter metadata, JSON-LD structured data, and Netlify Forms project enquiry intake.
- `styles.css` — Dark-mode design system (deep navy, electric blue, cyan, violet) with responsive layouts and reduced-motion accessibility.
- `script.js` — Lightweight UI interactions (navigation, scroll reveal animations, mouse parallax, magnetic CTAs, Netlify form handler).
- `privacy.html` & `terms.html` — Legal pages covering project enquiries and terms of engagement.
- `404.html` — Custom not-found page configured via `netlify.toml`.
- `chatbot/` — WonderTech AI Assistant widget, curated JSON knowledge base (`chatbot/knowledge/`), and deterministic retrieval engine (`chatbot/retrieval/`).
- `netlify/functions/chat.js` — Serverless function supporting retrieval-grounded answers with optional Gemini/Groq LLM generation, CORS controls, and basic rate limiting.
- `assets/brand/` & `assets/images/og-wondertech-solutions.png` — Vector logos, favicons, and social share image (regenerated via `scripts/generate-brand-pngs.py`).

## Pre-Launch Checklist

1. **Replace domain placeholder:** Search and replace `YOUR-PRODUCTION-DOMAIN.example` with your real production domain (e.g. `https://wondertechsolutions.com`) in:
   - `index.html`
   - `privacy.html` & `terms.html`
   - `robots.txt`
   - `sitemap.xml`
2. **Optional AI LLM keys (Netlify environment variables):**
   - `GEMINI_API_KEY` and/or `GROQ_API_KEY` — when set on Netlify, the assistant upgrades automatically from direct knowledge-base answers to natural LLM-generated RAG answers.
   - `ALLOWED_ORIGINS` — comma-separated list of allowed origins for production CORS (e.g. `https://wondertechsolutions.com,https://www.wondertechsolutions.com`).
3. **Domain email:** Once your domain is live, update `wonderawayiwu@gmail.com` to your branded business email across `index.html`, `privacy.html`, `terms.html`, `script.js`, and `chatbot/knowledge/`.
4. **Live portfolio screenshots:** Replace the portfolio browser mockups in `index.html` with real screenshots of FreeCoat Ghana and DigiTour Ghana as desired.

## Validation Scripts

```bash
# Test chatbot knowledge base, retrieval engine, and Netlify function
node scripts/test-chatbot-foundation.js

# Run repository security / malware scan
node scripts/scan-malware.cjs

# Regenerate PNG favicons and Open Graph social image
python scripts/generate-brand-pngs.py
```
