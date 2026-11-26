/**
 * WonderTech lightweight semantic retrieval engine
 * ------------------------------------------------
 * Plain JavaScript keyword / phrase retrieval over knowledge chunks.
 * Independent of Gemini, Groq and any vector database.
 *
 * Future upgrade path: replace `retrieve()` internals with embedding
 * similarity while keeping the same public interface:
 *   createRetrievalEngine(options) -> { retrieve, getStats, getChunkById }
 *
 * Works in Node (CommonJS) and browsers (global WonderTechRetrieval).
 */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.WonderTechRetrieval = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DEFAULTS = {
    maxResults: 5,
    minScore: 0.12,
    titleWeight: 2.4,
    keywordWeight: 3.2,
    phraseWeight: 4.0,
    contentWeight: 1.0,
    summaryWeight: 1.6,
    priorityBoost: 0.15
  };

  const STOP_WORDS = new Set([
    'a', 'an', 'the', 'and', 'or', 'but', 'if', 'then', 'else', 'when', 'at', 'by',
    'for', 'with', 'about', 'against', 'between', 'into', 'through', 'during',
    'before', 'after', 'above', 'below', 'to', 'from', 'up', 'down', 'in', 'out',
    'on', 'off', 'over', 'under', 'again', 'further', 'once', 'here', 'there',
    'all', 'any', 'both', 'each', 'few', 'more', 'most', 'other', 'some', 'such',
    'no', 'nor', 'not', 'only', 'own', 'same', 'so', 'than', 'too', 'very', 'can',
    'will', 'just', 'don', 'should', 'now', 'is', 'are', 'was', 'were', 'be',
    'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did', 'of', 'as', 'it',
    'its', 'i', 'me', 'my', 'we', 'our', 'you', 'your', 'they', 'them', 'their',
    'this', 'that', 'these', 'those', 'what', 'which', 'who', 'whom', 'how'
  ]);

  function normalizeText(value) {
    return String(value || '')
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s.+#-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function tokenize(value) {
    const normalized = normalizeText(value);
    if (!normalized) return [];

    return normalized
      .split(' ')
      .map((token) => token.trim())
      .filter((token) => token.length > 1 && !STOP_WORDS.has(token));
  }

  function unique(values) {
    return [...new Set(values)];
  }

  function buildSearchBlob(entry, sourceId, category) {
    const keywordText = Array.isArray(entry.keywords) ? entry.keywords.join(' ') : '';
    const techText = Array.isArray(entry.technologies) ? entry.technologies.join(' ') : '';
    return normalizeText([
      entry.title,
      entry.summary,
      entry.content,
      keywordText,
      techText,
      sourceId,
      category
    ].join(' '));
  }

  function flattenKnowledgeDocuments(documents) {
    const chunks = [];

    (documents || []).forEach((doc) => {
      if (!doc || !Array.isArray(doc.entries)) return;

      doc.entries.forEach((entry) => {
        if (!entry || !entry.id) return;

        const keywords = unique(
          (entry.keywords || []).map((keyword) => normalizeText(keyword)).filter(Boolean)
        );

        chunks.push({
          id: entry.id,
          sourceId: doc.id || 'unknown',
          category: doc.category || doc.id || 'general',
          title: entry.title || entry.id,
          summary: entry.summary || '',
          content: entry.content || '',
          keywords,
          priority: typeof entry.priority === 'number' ? entry.priority : 1,
          metadata: {
            projectType: entry.projectType || null,
            url: entry.url || null,
            relatedServices: entry.relatedServices || [],
            technologies: entry.technologies || []
          },
          searchBlob: buildSearchBlob(entry, doc.id, doc.category),
          titleTokens: tokenize(entry.title || ''),
          contentTokens: tokenize(`${entry.summary || ''} ${entry.content || ''}`)
        });
      });
    });

    return chunks;
  }

  function scoreChunk(query, chunk, config) {
    const queryNorm = normalizeText(query);
    const queryTokens = unique(tokenize(query));
    if (!queryNorm || queryTokens.length === 0) {
      return { score: 0, matchedKeywords: [], matchedPhrases: [], coverage: 0 };
    }

    let score = 0;
    let strongSignals = 0;
    const matchedKeywords = [];
    const matchedPhrases = [];

    // Exact / partial phrase matches against curated keywords
    chunk.keywords.forEach((keyword) => {
      if (!keyword || keyword.length < 3 || STOP_WORDS.has(keyword)) return;

      if (queryNorm.includes(keyword)) {
        score += config.phraseWeight;
        matchedPhrases.push(keyword);
        strongSignals += 1;
        return;
      }

      // Only allow reverse inclusion for reasonably specific queries
      if (keyword.length >= 8 && keyword.includes(queryNorm) && queryNorm.length >= 6) {
        score += config.phraseWeight * 0.8;
        matchedPhrases.push(keyword);
        strongSignals += 1;
        return;
      }

      const keywordTokens = tokenize(keyword);
      if (!keywordTokens.length) return;
      const overlap = keywordTokens.filter((token) => queryTokens.includes(token));
      if (overlap.length && overlap.length / keywordTokens.length >= 0.6) {
        score += config.keywordWeight * (overlap.length / keywordTokens.length);
        matchedKeywords.push(keyword);
        strongSignals += 1;
      }
    });

    // Title token overlap
    const titleHits = chunk.titleTokens.filter((token) => queryTokens.includes(token));
    if (titleHits.length) {
      score += config.titleWeight * (titleHits.length / Math.max(chunk.titleTokens.length, 1));
      if (titleHits.length >= 2) strongSignals += 1;
    }

    // Content / summary token overlap
    const contentHits = chunk.contentTokens.filter((token) => queryTokens.includes(token));
    if (contentHits.length) {
      score += config.contentWeight * Math.min(1, contentHits.length / Math.max(queryTokens.length, 1));
    }

    // Full query phrase inside search blob
    if (queryNorm.length > 12 && chunk.searchBlob.includes(queryNorm)) {
      score += config.phraseWeight * 0.75;
      matchedPhrases.push(queryNorm);
      strongSignals += 1;
    }

    // Token coverage across search blob
    const blobHits = queryTokens.filter((token) => chunk.searchBlob.includes(token));
    const coverage = blobHits.length / queryTokens.length;
    score += coverage * config.contentWeight;

    // Reject weak accidental matches (e.g. unrelated questions that share a stop-ish token)
    if (strongSignals === 0 && coverage < 0.34) {
      return {
        score: 0,
        matchedKeywords: [],
        matchedPhrases: [],
        coverage
      };
    }

    // Mild priority boost for core company / contact / faq docs
    score *= 1 + ((chunk.priority - 1) * config.priorityBoost);

    return {
      score,
      matchedKeywords: unique(matchedKeywords),
      matchedPhrases: unique(matchedPhrases),
      coverage
    };
  }

  function createRetrievalEngine(options) {
    const config = { ...DEFAULTS, ...(options || {}) };
    const documents = options && options.documents ? options.documents : [];
    const chunks = flattenKnowledgeDocuments(documents);

    function retrieve(query, retrieveOptions) {
      const settings = { ...config, ...(retrieveOptions || {}) };
      const scored = chunks.map((chunk) => {
        const result = scoreChunk(query, chunk, settings);
        return {
          id: chunk.id,
          sourceId: chunk.sourceId,
          category: chunk.category,
          title: chunk.title,
          summary: chunk.summary,
          content: chunk.content,
          priority: chunk.priority,
          metadata: chunk.metadata,
          score: Number(result.score.toFixed(4)),
          matchedKeywords: result.matchedKeywords,
          matchedPhrases: result.matchedPhrases
        };
      });

      return scored
        .filter((item) => item.score >= settings.minScore)
        .sort((a, b) => b.score - a.score || b.priority - a.priority)
        .slice(0, settings.maxResults);
    }

    function getChunkById(id) {
      return chunks.find((chunk) => chunk.id === id) || null;
    }

    function getStats() {
      const byCategory = {};
      chunks.forEach((chunk) => {
        byCategory[chunk.category] = (byCategory[chunk.category] || 0) + 1;
      });

      return {
        documentCount: documents.length,
        chunkCount: chunks.length,
        categories: byCategory,
        defaults: {
          maxResults: config.maxResults,
          minScore: config.minScore
        }
      };
    }

    return {
      retrieve,
      getChunkById,
      getStats,
      // Exposed for future embedding adapters
      _internal: {
        normalizeText,
        tokenize,
        flattenKnowledgeDocuments
      }
    };
  }

  return {
    createRetrievalEngine,
    flattenKnowledgeDocuments,
    normalizeText,
    tokenize,
    DEFAULTS
  };
});
