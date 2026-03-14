require('dotenv').config();
const express = require('express');
const path = require('path');
const fs = require('fs');
const pdfParse = require('pdf-parse');
const Anthropic = require('@anthropic-ai/sdk').default;

const app = express();
const PORT = 3000;

const DATA_DIR = path.join(__dirname, 'data');
const CONTEXT_DIR = path.join(__dirname, 'context-docs');
const HISTORY_FILE = path.join(DATA_DIR, 'history.json');
const SYSTEM_PROMPT_FILE = path.join(__dirname, 'prompts', 'system-prompt.txt');

// Ensure directories exist
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(CONTEXT_DIR, { recursive: true });
if (!fs.existsSync(HISTORY_FILE)) {
  fs.writeFileSync(HISTORY_FILE, '[]');
}

// Anthropic client
const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// Middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// --- Helper functions ---

function readHistory() {
  try {
    return JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf-8'));
  } catch {
    return [];
  }
}

function writeHistory(history) {
  fs.writeFileSync(HISTORY_FILE, JSON.stringify(history, null, 2));
}

async function extractPdfText(filePath) {
  const buffer = fs.readFileSync(filePath);
  const data = await pdfParse(buffer);
  return data.text;
}

function getSystemPrompt() {
  return fs.readFileSync(SYSTEM_PROMPT_FILE, 'utf-8');
}

// Read all PDFs from the context-docs folder
async function loadAllContextDocs() {
  const files = fs.readdirSync(CONTEXT_DIR).filter(f => f.toLowerCase().endsWith('.pdf'));
  const docs = [];

  for (const file of files) {
    try {
      const text = await extractPdfText(path.join(CONTEXT_DIR, file));
      docs.push({ name: file, text });
    } catch (err) {
      console.error(`Failed to parse ${file}:`, err.message);
    }
  }
  return docs;
}

// --- Routes ---

// List context documents (reads from context-docs folder)
app.get('/api/context-docs', (req, res) => {
  const files = fs.readdirSync(CONTEXT_DIR).filter(f => f.toLowerCase().endsWith('.pdf'));
  res.json(files.map(name => ({ name })));
});

// Generate tailored resume
app.post('/api/generate', async (req, res) => {
  try {
    const { jobListing, guidance } = req.body;

    if (!jobListing || !jobListing.trim()) {
      return res.status(400).json({ error: 'Job listing is required' });
    }

    // Load context documents
    const contextDocs = await loadAllContextDocs();

    if (contextDocs.length === 0) {
      return res.status(400).json({
        error: 'No PDFs found in the context-docs folder. Please add your resume and other background documents there.'
      });
    }

    // Build the user prompt
    let userPrompt = '<my-resume-and-background>\n';
    for (const doc of contextDocs) {
      userPrompt += `\n--- Document: ${doc.name} ---\n${doc.text}\n`;
    }
    userPrompt += '</my-resume-and-background>\n\n';

    userPrompt += `<job-listing>\n${jobListing}\n</job-listing>\n\n`;

    if (guidance && guidance.trim()) {
      userPrompt += `<additional-guidance>\n${guidance}\n</additional-guidance>\n\n`;
    }

    userPrompt += `Please analyze this job listing and generate a fully tailored resume based on my background. Start your response with a JSON metadata line in this exact format, then a blank line, then the resume content:
{"jobTitle": "extracted title", "company": "extracted company"}

Then output the complete tailored resume in markdown.`;

    const systemPrompt = getSystemPrompt();

    const response = await anthropic.messages.create({
      model: 'claude-opus-4-6',
      max_tokens: 4096,
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }]
    });

    const content = response.content[0].text;

    // Parse metadata from first line
    let jobTitle = 'Unknown Position';
    let company = 'Unknown Company';
    let resumeContent = content;

    const lines = content.split('\n');
    try {
      const meta = JSON.parse(lines[0]);
      jobTitle = meta.jobTitle || jobTitle;
      company = meta.company || company;
      resumeContent = lines.slice(2).join('\n'); // Skip metadata line and blank line
    } catch {
      // If metadata parsing fails, use the full content
    }

    // Save to history
    const history = readHistory();
    const entry = {
      id: Date.now().toString(),
      jobTitle,
      company,
      date: new Date().toISOString(),
      jobListing,
      guidance: guidance || '',
      generatedContent: resumeContent
    };
    history.unshift(entry); // Newest first
    writeHistory(history);

    res.json({
      id: entry.id,
      jobTitle,
      company,
      generatedContent: resumeContent
    });
  } catch (err) {
    console.error('Generation error:', err);
    if (err.status === 401) {
      return res.status(401).json({ error: 'Invalid API key. Check your .env file.' });
    }
    res.status(500).json({ error: 'Failed to generate resume: ' + err.message });
  }
});

// Get all history entries (without full content for list view)
app.get('/api/history', (req, res) => {
  const history = readHistory();
  res.json(history.map(h => ({
    id: h.id,
    jobTitle: h.jobTitle,
    company: h.company,
    date: h.date
  })));
});

// Get specific history entry with full content
app.get('/api/history/:id', (req, res) => {
  const history = readHistory();
  const entry = history.find(h => h.id === req.params.id);
  if (!entry) return res.status(404).json({ error: 'Not found' });
  res.json(entry);
});

app.listen(PORT, () => {
  console.log(`Resume Tailor running at http://localhost:${PORT}`);
  console.log(`Context docs folder: ${CONTEXT_DIR}`);
  const pdfs = fs.readdirSync(CONTEXT_DIR).filter(f => f.toLowerCase().endsWith('.pdf'));
  console.log(`Found ${pdfs.length} PDF(s) in context-docs/`);
});
