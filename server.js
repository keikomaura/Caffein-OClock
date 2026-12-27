/**
 * CaffeinO'Clock 2.0 - Backend API Proxy & Static Server
 * Pure Node.js (zero external dependencies required).
 * Provides secure endpoints for Google Gemini API, OpenAI API, and Google Maps config.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

// -----------------------------------------------------------------------------
// Simple .env file loader
// -----------------------------------------------------------------------------
function loadEnv() {
  const envPath = path.join(__dirname, '.env');
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, 'utf-8').split('\n');
    lines.forEach(line => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) return;
      const idx = trimmed.indexOf('=');
      if (idx !== -1) {
        const key = trimmed.slice(0, idx).trim();
        const val = trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
        if (!process.env[key]) {
          process.env[key] = val;
        }
      }
    });
  }
}
loadEnv();

const PORT = parseInt(process.env.PORT, 10) || 3000;

// -----------------------------------------------------------------------------
// MIME types for static assets
// -----------------------------------------------------------------------------
const MIME_TYPES = {
  '.html': 'text/html; charset=UTF-8',
  '.js': 'application/javascript; charset=UTF-8',
  '.json': 'application/json; charset=UTF-8',
  '.css': 'text/css; charset=UTF-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=UTF-8'
};

// -----------------------------------------------------------------------------
// Helper: Send JSON response
// -----------------------------------------------------------------------------
function sendJSON(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=UTF-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
  });
  res.end(JSON.stringify(data));
}

// -----------------------------------------------------------------------------
// Real Google Gemini API Handler
// -----------------------------------------------------------------------------
async function handleGeminiChat(reqBody) {
  const apiKey = reqBody.userApiKey || process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.includes('your_gemini_api_key')) {
    throw new Error('Google Gemini API Key is not configured. Add GEMINI_API_KEY to your .env file or enter it in Settings.');
  }

  const model = reqBody.model || process.env.GEMINI_MODEL || 'gemini-3.8-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  // Build system prompt based on mode, context chunks, and dashboard context
  const { mode = 'qa', query = '', messages = [], contextChunks = [], dashboardContext = {} } = reqBody;

  let systemInstruction = `You are CaffeinO'Clock's Intelligent Academic & Pharmacology Study Assistant.
You assist pharmacy and healthcare students with deep focus, course materials, problem-solving, and cognitive study optimization.

CRITICAL INSTRUCTIONS:
1. Always respond in the SAME language as the student's question (primarily Indonesian or English).
2. If document context is provided below, PRIORITIZE it as ground truth. Cite document names and chunk IDs (e.g. [Document: name, Excerpt #X]).
3. If the answer is NOT present in the provided document excerpts, state explicitly in the target language:
   - Indonesian: "Informasi mengenai hal ini tidak ditemukan dalam materi kuliah/dokumen yang Anda ungggah. Berdasarkan konsep akademik umum:"
   - English: "This information is not found in your uploaded study documents. Based on general academic knowledge:"
   DO NOT pretend information comes from the document if it does not.
4. Format responses cleanly with Markdown: bold key terms, use bullet points, numbered steps, and LaTeX formatting for formulas when relevant.
5. Provide actionable takeaways and 2 suggested follow-up study questions at the end under "### 🔍 Pertanyaan Lanjutan" or "### 🔍 Suggested Follow-ups".`;

  if (mode === 'explain') {
    systemInstruction += `\nMode: EXPLAIN SIMPLY (ELI10). Use vivid metaphors, analogies (like coffee bars, locks and keys for receptors), and a step-by-step breakdown.`;
  } else if (mode === 'summarize') {
    systemInstruction += `\nMode: STRUCTURED EXECUTIVE SUMMARY. Provide: 1) Core Foundations, 2) Critical Variables & Rate Constants, 3) High-Yield Exam Takeaways.`;
  } else if (mode === 'flashcards') {
    systemInstruction += `\nMode: FLASHCARD GENERATION. Extract 3 to 5 high-yield question-answer pairs. Format each as:
**Card [Number]: [Topic]**
- **Q:** [Clear question testing recall]
- **A:** [Concise, accurate answer]`;
  } else if (mode === 'quiz') {
    systemInstruction += `\nMode: QUIZ GENERATOR. Create 3 multiple choice questions with 4 options each (A, B, C, D). Clearly state the correct answer and a 2-sentence explanation for why it is correct and others are wrong.`;
  } else if (mode === 'recall') {
    systemInstruction += `\nMode: ACTIVE RECALL DRILL. Present a challenging diagnostic question, give hints, and prompt the student to answer before checking.`;
  } else if (mode === 'exam_prep') {
    systemInstruction += `\nMode: EXAM PREPARATION DRILL. Include both multiple-choice and short-essay conceptual scenario problems likely to appear on semester exams.`;
  }

  // Append context excerpts
  let contextPrompt = '';
  if (contextChunks && contextChunks.length > 0) {
    contextPrompt = '\n\n--- UPLOADED DOCUMENT EXCERPTS ---\n' + contextChunks.map(c => `[Excerpt #${c.id} from ${c.source}]:\n"${c.text}"`).join('\n\n') + '\n--- END EXCERPTS ---\n';
  }

  // Append Dashboard Context if relevant
  let dashPrompt = '';
  if (dashboardContext && Object.keys(dashboardContext).length > 0) {
    dashPrompt = `\n[Student Dashboard Context: Active Tasks: ${dashboardContext.pendingTasksCount || 0}, Upcoming Exams: ${dashboardContext.upcomingExams || 'None'}, Streak: ${dashboardContext.streak || 1}d]\n`;
  }

  // Construct Gemini API contents
  const contents = [];

  // Convert previous messages
  if (messages && messages.length > 0) {
    messages.slice(-8).forEach(m => {
      contents.push({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }]
      });
    });
  }

  // Current query with context
  const currentText = `${systemInstruction}\n${dashPrompt}${contextPrompt}\n\nStudent Query: ${query}`;
  contents.push({
    role: 'user',
    parts: [{ text: currentText }]
  });

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: contents,
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: 2048,
        topP: 0.95
      }
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    let parsedError;
    try { parsedError = JSON.parse(errorText); } catch (_) {}
    const msg = (parsedError && parsedError.error && parsedError.error.message) || `Gemini API error (${response.status}): ${response.statusText}`;
    throw new Error(msg);
  }

  const json = await response.json();
  const candidate = json.candidates && json.candidates[0];
  const answer = candidate && candidate.content && candidate.content.parts && candidate.content.parts[0] && candidate.content.parts[0].text;

  if (!answer) {
    throw new Error('No response text generated by Gemini.');
  }

  return {
    answer: answer,
    citations: contextChunks.map(c => `[${c.source} #${c.id}]`),
    model: model,
    provider: 'gemini'
  };
}

// -----------------------------------------------------------------------------
// Real OpenAI API Handler (Alternative Provider)
// -----------------------------------------------------------------------------
async function handleOpenAIChat(reqBody) {
  const apiKey = reqBody.userApiKey || process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey.includes('your_openai_api_key')) {
    throw new Error('OpenAI API Key is not configured. Add OPENAI_API_KEY to your .env file or enter it in Settings.');
  }

  const model = reqBody.model || process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const { mode = 'qa', query = '', messages = [], contextChunks = [], dashboardContext = {} } = reqBody;

  let systemPrompt = `You are CaffeinO'Clock's Intelligent Pharmacology & Study Assistant.
Match the student's language (Indonesian or English). Prioritize uploaded materials if provided. Cite documents as [Document, Excerpt #X]. If missing from documents, explicitly note that it is not in the uploaded notes.`;

  const apiMessages = [{ role: 'system', content: systemPrompt }];

  if (contextChunks && contextChunks.length > 0) {
    const contextText = contextChunks.map(c => `[Excerpt #${c.id} from ${c.source}]:\n${c.text}`).join('\n\n');
    apiMessages.push({ role: 'system', content: `DOCUMENT CONTEXT:\n${contextText}` });
  }

  if (messages && messages.length > 0) {
    messages.slice(-8).forEach(m => {
      apiMessages.push({ role: m.role, content: m.content });
    });
  }

  apiMessages.push({ role: 'user', content: query });

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: model,
      messages: apiMessages,
      temperature: 0.4,
      max_tokens: 2000
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    let parsed;
    try { parsed = JSON.parse(errorText); } catch (_) {}
    throw new Error((parsed && parsed.error && parsed.error.message) || `OpenAI error (${response.status})`);
  }

  const json = await response.json();
  const answer = json.choices && json.choices[0] && json.choices[0].message && json.choices[0].message.content;

  return {
    answer: answer || '',
    citations: contextChunks.map(c => `[${c.source} #${c.id}]`),
    model: model,
    provider: 'openai'
  };
}

// -----------------------------------------------------------------------------
// Request Dispatcher
// -----------------------------------------------------------------------------
const server = http.createServer(async (req, res) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    });
    return res.end();
  }

  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;

  // ---------------------------------------------------------------------------
  // API ROUTE: /api/config
  // ---------------------------------------------------------------------------
  if (pathname === '/api/config' && req.method === 'GET') {
    const hasGemini = !!(process.env.GEMINI_API_KEY && !process.env.GEMINI_API_KEY.includes('your_gemini'));
    const hasGoogleMaps = !!(process.env.GOOGLE_MAPS_API_KEY && !process.env.GOOGLE_MAPS_API_KEY.includes('your_google_maps'));
    const hasOpenAI = !!(process.env.OPENAI_API_KEY && !process.env.OPENAI_API_KEY.includes('your_openai'));

    return sendJSON(res, 200, {
      success: true,
      hasGemini,
      hasGoogleMaps,
      hasOpenAI,
      googleMapsApiKey: hasGoogleMaps ? process.env.GOOGLE_MAPS_API_KEY : '',
      defaultProvider: process.env.AI_PROVIDER || 'gemini',
      geminiModel: process.env.GEMINI_MODEL || 'gemini-3.8-flash',
      openaiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini'
    });
  }

  // ---------------------------------------------------------------------------
  // API ROUTE: /api/ai/chat
  // ---------------------------------------------------------------------------
  if (pathname === '/api/ai/chat' && req.method === 'POST') {
    let bodyStr = '';
    req.on('data', chunk => { bodyStr += chunk; });
    req.on('end', async () => {
      try {
        const body = JSON.parse(bodyStr || '{}');
        const provider = body.provider || process.env.AI_PROVIDER || 'gemini';

        let result;
        if (provider === 'openai') {
          result = await handleOpenAIChat(body);
        } else {
          result = await handleGeminiChat(body);
        }

        return sendJSON(res, 200, { success: true, ...result });
      } catch (err) {
        return sendJSON(res, 400, {
          success: false,
          error: err.message || 'Error processing AI study request.'
        });
      }
    });
    return;
  }

  // ---------------------------------------------------------------------------
  // STATIC ASSET SERVING
  // ---------------------------------------------------------------------------
  let filePath = path.join(__dirname, pathname === '/' ? 'index.html' : pathname);

  // Security check: prevent directory traversal
  if (!filePath.startsWith(__dirname)) {
    res.writeHead(403);
    return res.end('Access denied');
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      // Fallback to index.html for SPA routes if not found
      filePath = path.join(__dirname, 'index.html');
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    fs.readFile(filePath, (readErr, content) => {
      if (readErr) {
        res.writeHead(500);
        res.end('Server file read error');
        return;
      }
      res.writeHead(200, {
        'Content-Type': contentType,
        'Cache-Control': 'no-cache'
      });
      res.end(content);
    });
  });
});

server.listen(PORT, () => {
  console.log(`\n======================================================`);
  console.log(` ☕ CaffeinO'Clock 2.0 Server Active!`);
  console.log(` 🚀 URL: http://localhost:${PORT}`);
  console.log(` ⚡ Gemini AI Proxy: /api/ai/chat`);
  console.log(` 📍 Google Maps Config: /api/config`);
  console.log(`======================================================\n`);
});
