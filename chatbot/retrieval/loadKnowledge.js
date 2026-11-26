/**
 * Node-only knowledge loader for WonderTech retrieval / Netlify functions.
 * Keeps JSON documents editable without changing application code.
 */
const fs = require('fs');
const path = require('path');

const KNOWLEDGE_DIR = path.join(__dirname, '..', 'knowledge');

const KNOWLEDGE_FILES = [
  'company.json',
  'services.json',
  'technologies.json',
  'portfolio.json',
  'process.json',
  'faq.json',
  'contact.json'
];

function loadKnowledgeDocuments(knowledgeDir) {
  const dir = knowledgeDir || KNOWLEDGE_DIR;

  return KNOWLEDGE_FILES.map((fileName) => {
    const filePath = path.join(dir, fileName);
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw);
  });
}

module.exports = {
  KNOWLEDGE_DIR,
  KNOWLEDGE_FILES,
  loadKnowledgeDocuments
};
