/**
 * WonderTech AI Assistant — foundation & live handler validation
 * Run: node scripts/test-chatbot-foundation.js
 */
const assert = require('assert');
const { createRetrievalEngine } = require('../chatbot/retrieval/retrieval');
const { loadKnowledgeDocuments, KNOWLEDGE_FILES } = require('../chatbot/retrieval/loadKnowledge');
const chat = require('../netlify/functions/chat');

function rankTitles(matches) {
  return matches.map((match) => `${match.sourceId}:${match.id} (${match.score})`);
}

async function invokeChat(event) {
  return chat.handler(event);
}

async function main() {
  console.log('=== WonderTech chatbot tests ===\n');

  // 1) Valid JSON knowledge files
  const documents = loadKnowledgeDocuments();
  assert.strictEqual(documents.length, KNOWLEDGE_FILES.length, 'All knowledge files should load');
  documents.forEach((doc) => {
    assert.ok(doc.id, 'document id required');
    assert.ok(Array.isArray(doc.entries) && doc.entries.length > 0, `${doc.id} needs entries`);
  });
  console.log(`JSON knowledge files: OK (${documents.length} documents)`);

  const engine = createRetrievalEngine({ documents, maxResults: 5, minScore: 0.12 });
  console.log('Retrieval stats:', engine.getStats());

  // 2) Retrieval sample questions
  const cases = [
    { q: 'What does WonderTech Solutions do?', expectSource: ['company', 'faq', 'services'] },
    { q: 'Who builds the projects on your team?', expectSource: ['company'] },
    { q: 'Can WonderTech develop mobile applications?', expectSource: ['faq', 'services', 'technologies'] },
    { q: 'What is a RAG chatbot?', expectSource: ['faq', 'services', 'portfolio'] },
    { q: 'Does WonderTech build Power BI dashboards?', expectSource: ['faq', 'services', 'technologies'] },
    { q: 'How can I contact WonderTech?', expectSource: ['contact', 'faq'] },
    { q: 'Tell me about FreeCoat Ghana', expectSource: ['portfolio'] },
    { q: 'Is DigiTour Ghana a client project?', expectSource: ['portfolio'] },
    { q: 'What technologies does WonderTech use for backend?', expectSource: ['technologies', 'services'] },
    { q: 'How does your development process work?', expectSource: ['process'] },
    { q: 'Can WonderTech automate business processes?', expectSource: ['faq', 'services'] },
    { q: 'Do you work with international clients?', expectSource: ['faq', 'company'] },
    { q: 'How do I start a project?', expectSource: ['contact', 'faq'] }
  ];

  console.log('\nRetrieval tests:');
  cases.forEach((testCase) => {
    const matches = engine.retrieve(testCase.q);
    assert.ok(matches.length > 0, `Expected matches for: ${testCase.q}`);
    const sources = new Set(matches.map((match) => match.sourceId));
    const hit = testCase.expectSource.some((source) => sources.has(source));
    assert.ok(hit, `Expected one of [${testCase.expectSource}] for "${testCase.q}", got ${[...sources]}`);
    console.log(`✔ ${testCase.q}`);
    console.log(`  → ${rankTitles(matches).slice(0, 3).join(' | ')}`);
  });

  // 3) Unrelated query should not produce high-confidence company claims
  const unrelated = engine.retrieve('What is the weather in Accra tomorrow and who won the football match?');
  const top = unrelated[0];
  assert.ok(!top || top.score < 2.5, 'Unrelated query should not score very highly');
  console.log('\nUnrelated query matches:', unrelated.length, 'top score:', top ? top.score : 'none');

  // 4) Netlify function validation
  const methodDenied = await invokeChat({ httpMethod: 'GET', body: null });
  assert.strictEqual(methodDenied.statusCode, 405);

  const badJson = await invokeChat({ httpMethod: 'POST', body: '{bad' });
  assert.strictEqual(badJson.statusCode, 400);

  const missingMessage = await invokeChat({
    httpMethod: 'POST',
    body: JSON.stringify({ foo: 'bar' })
  });
  assert.strictEqual(missingMessage.statusCode, 400);

  const ok = await invokeChat({
    httpMethod: 'POST',
    body: JSON.stringify({ message: 'How can I contact WonderTech?' })
  });
  assert.strictEqual(ok.statusCode, 200);
  const okBody = JSON.parse(ok.body);
  assert.strictEqual(okBody.ok, true);
  assert.strictEqual(okBody.status, 'ready');
  assert.ok(typeof okBody.reply === 'string' && okBody.reply.includes('wonderawayiwu@gmail.com'), 'Reply should include real contact details');
  assert.ok(Array.isArray(okBody.retrieval.matches));

  console.log('\nNetlify function validation: OK (mode:', okBody.mode, ')');
  console.log('\nAll chatbot tests passed.');
}

main().catch((error) => {
  console.error('\nChatbot tests failed:', error);
  process.exit(1);
});
