/**
 * WonderTech AI Assistant — visitor chat interface
 * ------------------------------------------------
 * Connects to /.netlify/functions/chat when deployed on Netlify (supporting
 * Gemini/Groq RAG or server retrieval), and automatically falls back to
 * client-side retrieval over chatbot/knowledge/*.json for local/static hosting.
 */
(function () {
  'use strict';

  function assetPath(pathFromRoot) {
    const inChatbotFolder = /\/chatbot\//.test(window.location.pathname);
    return inChatbotFolder ? `../${pathFromRoot}` : pathFromRoot;
  }

  const KNOWLEDGE_FILES = [
    'company.json',
    'services.json',
    'technologies.json',
    'portfolio.json',
    'process.json',
    'faq.json',
    'contact.json'
  ];

  const CONFIG = {
    version: '1.0.0',
    endpoint: '/.netlify/functions/chat',
    assistantName: 'WonderTech AI Assistant',
    brandName: 'WonderTech Solutions',
    whatsappUrl:
      'https://wa.me/233546004395?text=Hello%20WonderTech%20Solutions%2C%20I%27m%20interested%20in%20discussing%20a%20project.',
    contactHash: '#contact',
    symbolSrc: assetPath('assets/brand/wondertech-symbol.svg'),
    suggestedQuestions: [
      'What services does WonderTech offer?',
      'Can you build a custom web application?',
      'How can AI help my business?',
      'Do you build mobile applications?',
      'How do I start a project?'
    ],
    welcomeMessage:
      'Hello! I am the WonderTech AI Assistant. Ask me about our services, technologies, portfolio projects, process, or how to start your project.'
  };

  const ICONS = {
    sparkles:
      '<svg class="wt-ai-launcher-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3l1.2 4.2L17.5 8.5 13.2 9.8 12 14l-1.2-4.2L6.5 8.5l4.3-1.3L12 3z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M18.5 13.5l.7 2.3 2.3.7-2.3.7-.7 2.3-.7-2.3-2.3-.7 2.3-.7.7-2.3z" fill="currentColor"/></svg>',
    close:
      '<svg class="wt-ai-launcher-close-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    send:
      '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h12M13 6l6 6-6 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    minimise:
      '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 12h12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    clear:
      '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 7h14M9 7V5h6v2M8 7l1 12h6l1-12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };

  function composeLocalReply(matches) {
    if (!matches || matches.length === 0 || matches[0].score < 1.2) {
      return (
        "I can help with questions about WonderTech Solutions' services (websites, custom software, mobile apps, AI chatbots, automation, and Power BI dashboards), tech stack, projects, and how to start.\n\n" +
        'For project quotes or timelines tailored to your goals, chat directly on WhatsApp (+233 54 600 4395) or click "Start a Project" below.'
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

  const WonderTechChatbot = {
    version: CONFIG.version,
    endpoint: CONFIG.endpoint,
    state: {
      open: false,
      sending: false,
      hasInteracted: false,
      localEngine: null,
      localEnginePromise: null
    },
    els: {},

    init() {
      if (document.getElementById('wt-ai-root')) return;

      this.mount();
      this.bindEvents();
      this.resetConversation(true);
      this.updateSendEnabled();
    },

    mount() {
      const root = document.createElement('div');
      root.id = 'wt-ai-root';
      root.className = 'wt-ai-root';
      root.innerHTML = this.getTemplate();
      document.body.appendChild(root);

      this.els = {
        root,
        launcher: root.querySelector('#wt-ai-launcher'),
        panel: root.querySelector('#wt-ai-panel'),
        messages: root.querySelector('#wt-ai-messages'),
        typing: root.querySelector('#wt-ai-typing'),
        form: root.querySelector('#wt-ai-form'),
        input: root.querySelector('#wt-ai-input'),
        send: root.querySelector('#wt-ai-send'),
        clear: root.querySelector('#wt-ai-clear'),
        close: root.querySelector('#wt-ai-close'),
        live: root.querySelector('#wt-ai-live')
      };
    },

    getTemplate() {
      return `
        <button
          type="button"
          class="wt-ai-launcher"
          id="wt-ai-launcher"
          aria-label="Open WonderTech AI Assistant"
          aria-controls="wt-ai-panel"
          aria-expanded="false"
        >
          ${ICONS.sparkles}
          ${ICONS.close}
          <span class="wt-ai-launcher-badge" aria-hidden="true"></span>
        </button>

        <section
          class="wt-ai-panel"
          id="wt-ai-panel"
          role="dialog"
          aria-modal="false"
          aria-labelledby="wt-ai-title"
          hidden
        >
          <header class="wt-ai-header">
            <img
              class="wt-ai-brand-mark"
              src="${CONFIG.symbolSrc}"
              alt=""
              width="38"
              height="38"
            >
            <div class="wt-ai-header-copy">
              <h2 class="wt-ai-header-title" id="wt-ai-title">${CONFIG.assistantName}</h2>
              <p class="wt-ai-header-sub">Your guide to our technology solutions.</p>
              <div class="wt-ai-status">
                <span class="wt-ai-status-dot" aria-hidden="true"></span>
                <span>Online · Knowledge Assistant</span>
              </div>
            </div>
            <div class="wt-ai-header-actions">
              <button type="button" class="wt-ai-icon-btn" id="wt-ai-clear" aria-label="Clear conversation">
                ${ICONS.clear}
              </button>
              <button type="button" class="wt-ai-icon-btn" id="wt-ai-close" aria-label="Close WonderTech AI Assistant">
                ${ICONS.minimise}
              </button>
            </div>
          </header>

          <div class="wt-ai-messages" id="wt-ai-messages" aria-live="polite"></div>
          <div class="wt-ai-typing" id="wt-ai-typing" aria-hidden="true">
            <span></span><span></span><span></span>
          </div>
          <div class="wt-ai-visually-hidden" id="wt-ai-live" aria-live="assertive"></div>

          <form class="wt-ai-composer" id="wt-ai-form">
            <label class="wt-ai-visually-hidden" for="wt-ai-input">Message WonderTech AI Assistant</label>
            <div class="wt-ai-composer-row">
              <textarea
                id="wt-ai-input"
                class="wt-ai-input"
                rows="1"
                placeholder="Ask about services, stack, or projects..."
                autocomplete="off"
              ></textarea>
              <button type="submit" class="wt-ai-send" id="wt-ai-send" aria-label="Send message" disabled>
                ${ICONS.send}
              </button>
            </div>
            <div class="wt-ai-footer">
              <p class="wt-ai-disclaimer">Grounded in WonderTech knowledge. Contact directly for quotes.</p>
              <div class="wt-ai-shortcuts">
                <a
                  class="wt-ai-shortcut wt-ai-shortcut--whatsapp"
                  href="${CONFIG.whatsappUrl}"
                  target="_blank"
                  rel="noopener noreferrer"
                >WhatsApp</a>
                <a class="wt-ai-shortcut" href="${CONFIG.contactHash}">Start a Project</a>
              </div>
            </div>
          </form>
        </section>
      `;
    },

    bindEvents() {
      this.els.launcher.addEventListener('click', () => this.toggle());
      this.els.close.addEventListener('click', () => this.close());
      this.els.clear.addEventListener('click', () => this.clearConversation());
      this.els.form.addEventListener('submit', (event) => {
        event.preventDefault();
        this.handleSend();
      });

      this.els.input.addEventListener('input', () => {
        this.autoResizeInput();
        this.updateSendEnabled();
      });

      this.els.input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && !event.shiftKey) {
          event.preventDefault();
          this.handleSend();
        }
      });

      document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && this.state.open) {
          this.close();
          this.els.launcher.focus();
        }
      });

      this.els.panel.querySelectorAll('a[href="#contact"]').forEach((link) => {
        link.addEventListener('click', () => this.close());
      });
    },

    toggle() {
      if (this.state.open) this.close();
      else this.open();
    },

    open() {
      this.state.open = true;
      this.els.panel.hidden = false;
      this.els.panel.classList.add('is-open');
      this.els.launcher.classList.add('is-open');
      this.els.launcher.setAttribute('aria-expanded', 'true');
      this.els.launcher.setAttribute('aria-label', 'Close WonderTech AI Assistant');
      this.els.input.focus({ preventScroll: true });
      this.scrollToBottom();
    },

    close() {
      this.state.open = false;
      this.els.panel.classList.remove('is-open');
      this.els.panel.hidden = true;
      this.els.launcher.classList.remove('is-open');
      this.els.launcher.setAttribute('aria-expanded', 'false');
      this.els.launcher.setAttribute('aria-label', 'Open WonderTech AI Assistant');
    },

    formatTime(date) {
      try {
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      } catch {
        return '';
      }
    },

    addMessage(role, text, options) {
      const opts = options || {};
      const article = document.createElement('article');
      article.className = `wt-ai-msg wt-ai-msg--${role}`;

      const bubble = document.createElement('div');
      bubble.className = 'wt-ai-bubble';
      bubble.textContent = text;
      article.appendChild(bubble);

      if (!opts.hideTime) {
        const time = document.createElement('div');
        time.className = 'wt-ai-time';
        time.textContent = this.formatTime(new Date());
        article.appendChild(time);
      }

      if (opts.suggestions) {
        article.appendChild(this.renderSuggestedQuestions());
      }

      this.els.messages.appendChild(article);
      this.scrollToBottom();
      return article;
    },

    renderSuggestedQuestions() {
      const wrap = document.createElement('div');
      wrap.className = 'wt-ai-suggestions';
      wrap.setAttribute('aria-label', 'Suggested questions');

      CONFIG.suggestedQuestions.forEach((question) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'wt-ai-chip';
        chip.textContent = question;
        chip.addEventListener('click', () => {
          this.els.input.value = question;
          this.updateSendEnabled();
          this.handleSend(question);
        });
        wrap.appendChild(chip);
      });

      return wrap;
    },

    showTyping(visible) {
      this.els.typing.classList.toggle('is-visible', Boolean(visible));
      this.els.typing.setAttribute('aria-hidden', visible ? 'false' : 'true');
      if (visible) this.scrollToBottom();
    },

    announce(text) {
      this.els.live.textContent = text;
    },

    updateSendEnabled() {
      const hasText = this.els.input.value.trim().length > 0;
      this.els.send.disabled = !hasText || this.state.sending;
    },

    autoResizeInput() {
      const input = this.els.input;
      input.style.height = 'auto';
      input.style.height = `${Math.min(input.scrollHeight, 120)}px`;
    },

    scrollToBottom() {
      requestAnimationFrame(() => {
        this.els.messages.scrollTop = this.els.messages.scrollHeight;
      });
    },

    resetConversation(silent) {
      this.els.messages.innerHTML = '';
      this.state.hasInteracted = false;
      this.addMessage('assistant', CONFIG.welcomeMessage, { suggestions: true });
      if (!silent) {
        this.announce('Conversation cleared.');
      }
    },

    clearConversation() {
      this.resetConversation(false);
      this.els.input.value = '';
      this.autoResizeInput();
      this.updateSendEnabled();
      this.els.input.focus({ preventScroll: true });
    },

    async getLocalRetrievalEngine() {
      if (this.state.localEngine) return this.state.localEngine;
      if (this.state.localEnginePromise) return this.state.localEnginePromise;

      this.state.localEnginePromise = (async () => {
        if (!window.WonderTechRetrieval) return null;
        const docs = await Promise.all(
          KNOWLEDGE_FILES.map(async (file) => {
            const res = await fetch(assetPath(`chatbot/knowledge/${file}`));
            if (!res.ok) throw new Error(`Failed loading ${file}`);
            return res.json();
          })
        );
        this.state.localEngine = window.WonderTechRetrieval.createRetrievalEngine({
          documents: docs,
          maxResults: 5,
          minScore: 0.12
        });
        return this.state.localEngine;
      })().catch(() => null);

      return this.state.localEnginePromise;
    },

    async queryNetlifyFunction(userText) {
      try {
        const response = await fetch(this.endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: userText })
        });
        if (!response.ok) return null;
        const data = await response.json();
        if (data && data.ok && typeof data.reply === 'string' && data.reply.trim()) {
          return data.reply.trim();
        }
        return null;
      } catch {
        return null;
      }
    },

    async handleSend(presetText) {
      if (this.state.sending) return;

      const text = String(presetText != null ? presetText : this.els.input.value).trim();
      if (!text) return;

      this.state.sending = true;
      this.updateSendEnabled();

      this.els.messages.querySelectorAll('.wt-ai-suggestions').forEach((node) => node.remove());

      this.addMessage('user', text);
      this.els.input.value = '';
      this.autoResizeInput();
      this.state.hasInteracted = true;

      this.showTyping(true);

      try {
        await this.requestAssistantReply(text);
      } finally {
        this.showTyping(false);
        this.state.sending = false;
        this.updateSendEnabled();
        this.els.input.focus({ preventScroll: true });
      }
    },

    async requestAssistantReply(userText) {
      // 1. Try Netlify Function first (handles Gemini/Groq RAG or server-side retrieval)
      let reply = await this.queryNetlifyFunction(userText);

      // 2. Fallback to browser-side retrieval (works seamlessly on WAMP / static hosting)
      if (!reply) {
        const engine = await this.getLocalRetrievalEngine();
        if (engine) {
          await new Promise((resolve) => window.setTimeout(resolve, 260));
          const matches = engine.retrieve(userText);
          reply = composeLocalReply(matches);
        }
      }

      if (reply) {
        this.addMessage('assistant', reply);
        this.announce('Assistant replied.');
        return reply;
      }

      this.addMessage(
        'system',
        'I could not reach the assistant right now. Please message us directly on WhatsApp (+233 54 600 4395) or use the Start a Project form below.'
      );
      this.announce('Assistant unavailable.');
      return null;
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => WonderTechChatbot.init());
  } else {
    WonderTechChatbot.init();
  }

  window.WonderTechChatbot = WonderTechChatbot;
})();
