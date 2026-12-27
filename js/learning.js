/**
 * CaffeinO'Clock 2.0 - Adaptive AI Study Assistant & Real AI Engine
 * Features:
 * - Real Google Gemini API (primary, default: gemini-3.8-flash) & OpenAI API (alternative).
 * - Multi-Document RAG (PDF via pdf.js, DOCX via mammoth.js, TXT/MD via FileReader).
 * - Storage sync: localStorage ('uploaded_docs') & window.DB ('documents').
 * - Grounded responses with citations [Document, Excerpt #X] & explicit missing-content notice.
 * - 6 Real AI Learning Modes: Explain, Summarize, Flashcards, Quiz, Active Recall, Exam Prep.
 * - Flashcard Mode auto-parsing into SM-2 deck with #ai-flashcard-auto-saved feedback.
 * - Quick actions: Plan from Tasks, Target Exam Revision, Performance Analytics.
 * - Interactive conversation history: New Chat, Clear Chat, Copy, Regenerate.
 * - Zero fake simulated responses: clear setup state when API key is unconfigured.
 */

window.LearningEngine = {
  activeFlashcardIndex: 0,
  flashcardFlipped: false,
  conversationHistory: [], // [ { role: 'user' | 'assistant', content, citations, timestamp } ]
  isGenerating: false,
  currentMode: 'qa',
  serverConfig: null,
  _eventsBound: false,

  async init() {
    await this.checkBackendConfig();
    this.renderDocumentList();
    this.renderFlashcardDeck();
    this.renderMasteryOverview();
    this.renderQuizList();
    this.renderConversation();
    this.bindEvents();
  },

  // Check if backend proxy /api/config is running
  async checkBackendConfig() {
    try {
      const resp = await fetch('/api/config');
      if (resp.ok) {
        this.serverConfig = await resp.json();
      }
    } catch (_) {
      this.serverConfig = null;
    }
  },

  // Get active settings with auto-migration of legacy models
  getEffectiveSettings() {
    let settings = (window.DB && window.DB.get('settings')) || {};
    try {
      const local = localStorage.getItem('caffeinoclock_settings');
      if (local) {
        settings = { ...settings, ...JSON.parse(local) };
      }
    } catch (_) {}

    // Auto-migrate legacy/deprecated models (gemini-1.5-flash, gemini-2.5-flash) to gemini-3.8-flash
    if (settings.geminiModel === 'gemini-1.5-flash' || settings.geminiModel === 'gemini-2.5-flash' || !settings.geminiModel) {
      settings.geminiModel = 'gemini-3.8-flash';
      if (window.DB) window.DB.set('settings', settings);
      try {
        localStorage.setItem('caffeinoclock_settings', JSON.stringify(settings));
      } catch (_) {}
    }

    return settings;
  },

  // Get active API key (from server config, user settings, or localStorage)
  getEffectiveApiKey(provider = 'gemini') {
    if (this.serverConfig && ((provider === 'gemini' && this.serverConfig.hasGemini) || (provider === 'openai' && this.serverConfig.hasOpenAI))) {
      return '__SERVER_CONFIGURED__';
    }

    const settings = this.getEffectiveSettings();

    if (provider === 'openai') {
      return settings.openaiApiKey || localStorage.getItem('openai_api_key') || settings.apiKey || '';
    }
    return settings.geminiApiKey || localStorage.getItem('gemini_api_key') || settings.apiKey || '';
  },

  // ==========================================
  // MULTI-DOCUMENT MANAGEMENT & RAG
  // ==========================================
  getDocuments() {
    try {
      const stored = localStorage.getItem('uploaded_docs');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          if (window.DB) window.DB.set('documents', parsed);
          return parsed;
        }
      }
    } catch (_) {}

    const docs = (window.DB && window.DB.get('documents')) || [];
    try {
      localStorage.setItem('uploaded_docs', JSON.stringify(docs));
    } catch (_) {}
    return docs;
  },

  // Chunk text into semantic fragments
  createChunks(fullText, sourceName) {
    if (!fullText) return [];
    const paragraphs = fullText.split(/\n\s*\n/).filter(p => p.trim().length > 15);
    const chunks = [];
    let chunkId = 1;

    paragraphs.forEach(para => {
      const trimmed = para.trim().replace(/\s+/g, ' ');
      if (trimmed.length <= 450) {
        chunks.push({ id: chunkId++, source: sourceName, text: trimmed });
      } else {
        const sentences = trimmed.match(/[^.!?]+[.!?]+/g) || [trimmed];
        let currentBlock = '';
        sentences.forEach(s => {
          if ((currentBlock + s).length > 420) {
            if (currentBlock) chunks.push({ id: chunkId++, source: sourceName, text: currentBlock.trim() });
            currentBlock = s;
          } else {
            currentBlock += ' ' + s;
          }
        });
        if (currentBlock.trim().length > 15) {
          chunks.push({ id: chunkId++, source: sourceName, text: currentBlock.trim() });
        }
      }
    });

    return chunks;
  },

  // Extract text from PDF via PDF.js
  async extractTextFromPDF(file) {
    if (!window.pdfjsLib) throw new Error("PDF.js library is not loaded.");
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await window.pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    let fullText = '';

    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const pageStrings = textContent.items.map(item => item.str);
      fullText += `\n[Page ${i}]\n` + pageStrings.join(' ');
    }
    return fullText;
  },

  // Extract text from DOCX via Mammoth.js
  async extractTextFromDOCX(file) {
    if (!window.mammoth) throw new Error("Mammoth.js library is not loaded.");
    const arrayBuffer = await file.arrayBuffer();
    const result = await window.mammoth.extractRawText({ arrayBuffer: arrayBuffer });
    return result.value;
  },

  // Upload and process documents
  async uploadDocument(file) {
    if (!file) return;
    const name = file.name;
    const size = file.size;
    const ext = name.split('.').pop().toLowerCase();
    let text = '';

    if (ext === 'pdf') {
      text = await this.extractTextFromPDF(file);
    } else if (ext === 'docx') {
      text = await this.extractTextFromDOCX(file);
    } else {
      text = await file.text();
    }

    if (!text || text.trim().length === 0) {
      throw new Error("Could not extract readable text from document.");
    }

    const wordCount = text.trim().split(/\s+/).length;
    const chunks = this.createChunks(text, name);

    const newDoc = {
      id: 'doc_' + Date.now(),
      name: name,
      type: file.type || ext.toUpperCase(),
      size: size,
      wordCount: wordCount,
      uploadDate: new Date().toLocaleDateString(),
      chunks: chunks,
      fullTextPreview: text.slice(0, 1000)
    };

    const documents = this.getDocuments();
    documents.push(newDoc);

    // Save to both DB and localStorage
    if (window.DB) window.DB.set('documents', documents);
    try {
      localStorage.setItem('uploaded_docs', JSON.stringify(documents));
    } catch (_) {}

    this.renderDocumentList();
    if (window.AppEvents) window.AppEvents.emit('documents:updated', documents);
    return newDoc;
  },

  deleteDocument(docId) {
    let docs = this.getDocuments();
    docs = docs.filter(d => d.id !== docId);

    if (window.DB) window.DB.set('documents', docs);
    try {
      localStorage.setItem('uploaded_docs', JSON.stringify(docs));
    } catch (_) {}

    this.renderDocumentList();
    if (window.AppEvents) window.AppEvents.emit('documents:updated', docs);
  },

  getAllChunks() {
    const docs = this.getDocuments();
    let allChunks = [];
    docs.forEach(doc => {
      if (doc.chunks && Array.isArray(doc.chunks)) {
        allChunks = allChunks.concat(doc.chunks);
      }
    });
    return allChunks;
  },

  // RAG: Retrieve top K chunks matching query tokens
  retrieveContext(query, topK = 5) {
    const allChunks = this.getAllChunks();
    if (allChunks.length === 0 || !query || query.trim() === '') return [];

    const queryTokens = query.toLowerCase().split(/\s+/).filter(w => w.length > 2);
    if (queryTokens.length === 0) return allChunks.slice(0, topK);

    const scored = allChunks.map(chunk => {
      let score = 0;
      const lower = chunk.text.toLowerCase();
      queryTokens.forEach(token => {
        if (lower.includes(token)) {
          score += 2;
        }
      });
      return { ...chunk, score };
    });

    scored.sort((a, b) => b.score - a.score);
    const relevant = scored.filter(c => c.score > 0);
    return relevant.length > 0 ? relevant.slice(0, topK) : allChunks.slice(0, topK);
  },

  renderDocumentList() {
    const container = document.getElementById('uploaded-docs-list');
    const badgeEl = document.getElementById('docs-count-badge');
    if (!container) return;

    const docs = this.getDocuments();
    if (badgeEl) badgeEl.textContent = `${docs.length} indexed`;

    if (docs.length === 0) {
      container.innerHTML = `
        <div class="p-3 text-center bg-[#FAF8F5] rounded-xl border border-dashed border-zinc-300">
          <p class="text-[11px] text-charcoal-500 font-bold">No documents uploaded yet. Upload PDF, DOCX, or TXT notes to ground your AI assistant!</p>
        </div>
      `;
      return;
    }

    container.innerHTML = docs.map(doc => {
      const sizeKb = Math.round(doc.size / 1024) || 1;
      const chunkCount = (doc.chunks && doc.chunks.length) || 0;
      const words = doc.wordCount || (chunkCount * 60);

      let icon = '📄';
      if (doc.name.endsWith('.pdf')) icon = '📕';
      else if (doc.name.endsWith('.docx')) icon = '📘';
      else if (doc.name.endsWith('.md')) icon = '📝';

      return `
        <div class="flex items-center justify-between p-2 rounded-xl border border-charcoal-900 bg-white shadow-neo-sm">
          <div class="flex items-center gap-2 overflow-hidden">
            <span class="text-base">${icon}</span>
            <div class="truncate">
              <h5 class="text-xs font-black text-charcoal-900 truncate">${doc.name}</h5>
              <div class="flex items-center gap-2 text-[10px] text-charcoal-500 font-bold">
                <span>${sizeKb} KB</span>
                <span>•</span>
                <span>${chunkCount} chunks</span>
                <span>•</span>
                <span>~${words} words</span>
              </div>
            </div>
          </div>
          <button
            onclick="window.LearningEngine.deleteDocument('${doc.id}')"
            class="neo-btn p-1 rounded-lg text-xs text-rose-600 hover:bg-rose-50"
            title="Delete document"
          >
            🗑️
          </button>
        </div>
      `;
    }).join('');
  },

  // ==========================================
  // REAL AI API DISPATCHER (GEMINI / OPENAI)
  // ==========================================
  async callRealAI(query, mode = 'qa') {
    const settings = this.getEffectiveSettings();
    const provider = settings.aiProvider || 'gemini';
    const effectiveKey = this.getEffectiveApiKey(provider);

    if (!effectiveKey) {
      throw new Error(`NO_API_KEY_${provider.toUpperCase()}`);
    }

    const contextChunks = this.retrieveContext(query);
    const tasks = (window.DB && window.DB.get('tasks')) || [];
    const exams = (window.DB && window.DB.get('exams')) || [];
    const stats = (window.DB && window.DB.get('stats')) || {};

    const dashboardContext = {
      pendingTasksCount: tasks.filter(t => !t.completed).length,
      upcomingExams: exams.map(e => `${e.name} (${e.date})`).join(', ') || 'None scheduled',
      streak: stats.streakDays || 1
    };

    // 1. Try backend proxy first if available
    if (this.serverConfig || effectiveKey === '__SERVER_CONFIGURED__') {
      try {
        const resp = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            provider: provider,
            model: provider === 'openai' ? (settings.openaiModel || 'gpt-4o-mini') : (settings.geminiModel || 'gemini-3.8-flash'),
            query: query,
            mode: mode,
            messages: this.conversationHistory,
            contextChunks: contextChunks,
            dashboardContext: dashboardContext
          })
        });

        const data = await resp.json();
        if (!resp.ok || !data.success) {
          throw new Error(data.error || `Server proxy error: ${resp.status}`);
        }
        return data;
      } catch (err) {
        if (effectiveKey === '__SERVER_CONFIGURED__') {
          throw err;
        }
      }
    }

    // 2. Direct client-side call using BYOK from Settings
    if (provider === 'gemini') {
      return await this.callGeminiDirect(effectiveKey, query, mode, contextChunks, dashboardContext, settings);
    } else {
      return await this.callOpenAIDirect(effectiveKey, query, mode, contextChunks, dashboardContext, settings);
    }
  },

  // Direct client call to Google Gemini REST API
  async callGeminiDirect(apiKey, query, mode, contextChunks, dashboardContext, settings) {
    const model = settings.geminiModel || 'gemini-3.8-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    let promptInstructions = `You are CaffeinO'Clock's Intelligent Pharmacology & Academic Study Assistant.
1. Match the student's question language (Indonesian or English).
2. PRIORITIZE uploaded document excerpts below if present. Cite sources explicitly with [Document, Excerpt #X].
3. If the answer is NOT present in the provided document excerpts, state explicitly:
   - Indonesian: "Informasi mengenai hal ini tidak ditemukan dalam dokumen yang diunggah. Berdasarkan konsep akademik umum:"
   - English: "This information is not found in your uploaded study documents. Based on general academic knowledge:"
   DO NOT pretend information comes from the document if it does not.
4. Format in clean, readable Markdown with bold terms and clear sections.`;

    if (mode === 'explain') {
      promptInstructions += `\nMode: EXPLAIN SIMPLY (ELI10). Use vivid metaphors, analogies, and a step-by-step breakdown.`;
    } else if (mode === 'summarize') {
      promptInstructions += `\nMode: EXECUTIVE SUMMARY. 1) Core Foundations, 2) Rate Constants/Formulas, 3) High-Yield Exam Takeaways.`;
    } else if (mode === 'flashcards') {
      promptInstructions += `\nMode: FLASHCARD GENERATION. Produce 3-5 Q&A pairs. MUST follow this exact format for every card:
**Card [Number]: [Topic]**
- **Q:** [Question]
- **A:** [Concise Answer]`;
    } else if (mode === 'quiz') {
      promptInstructions += `\nMode: MULTIPLE CHOICE QUIZ. 3 questions with 4 options each (A, B, C, D). Clearly state the correct answer and a brief explanation.`;
    } else if (mode === 'recall') {
      promptInstructions += `\nMode: ACTIVE RECALL DRILL. Present a diagnostic question, hide the full answer, and provide 2 progressive hints before revealing the answer.`;
    } else if (mode === 'exam_prep') {
      promptInstructions += `\nMode: EXAM PREPARATION. Present a high-yield exam problem/case scenario with a detailed marking rubric.`;
    }

    let excerptsText = '';
    if (contextChunks && contextChunks.length > 0) {
      excerptsText = '\n\n--- DOCUMENT EXCERPTS ---\n' + contextChunks.map(c => `[Excerpt #${c.id} from ${c.source}]: "${c.text}"`).join('\n\n') + '\n--- END EXCERPTS ---\n';
    }

    const contents = [];
    this.conversationHistory.slice(-6).forEach(m => {
      contents.push({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }]
      });
    });

    contents.push({
      role: 'user',
      parts: [{ text: `${promptInstructions}\n${excerptsText}\n\nStudent Query: ${query}` }]
    });

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: contents })
    });

    if (!response.ok) {
      const errText = await response.text();
      let parsed;
      try { parsed = JSON.parse(errText); } catch (_) {}
      throw new Error((parsed && parsed.error && parsed.error.message) || `Gemini API error (${response.status})`);
    }

    const data = await response.json();
    const answer = data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts[0].text;
    if (!answer) throw new Error('No response text generated by Gemini.');

    return {
      answer: answer,
      citations: contextChunks.map(c => `[${c.source} #${c.id}]`),
      model: model,
      provider: 'gemini'
    };
  },

  // Direct client call to OpenAI REST API
  async callOpenAIDirect(apiKey, query, mode, contextChunks, dashboardContext, settings) {
    const model = settings.openaiModel || 'gpt-4o-mini';
    const url = 'https://api.openai.com/v1/chat/completions';

    const systemPrompt = `You are CaffeinO'Clock's Intelligent Pharmacology & Study Assistant.
Match the student's language (Indonesian or English). Prioritize uploaded materials if provided. Cite documents as [Document, Excerpt #X]. If missing from documents, explicitly note that it is not in the uploaded notes.`;

    const apiMessages = [{ role: 'system', content: systemPrompt }];

    if (contextChunks && contextChunks.length > 0) {
      const contextText = contextChunks.map(c => `[${c.source} #${c.id}]: ${c.text}`).join('\n\n');
      apiMessages.push({ role: 'system', content: `DOCUMENT CONTEXT:\n${contextText}` });
    }

    this.conversationHistory.slice(-6).forEach(m => {
      apiMessages.push({ role: m.role, content: m.content });
    });

    apiMessages.push({ role: 'user', content: query });

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: model,
        messages: apiMessages,
        temperature: 0.4
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      let parsed;
      try { parsed = JSON.parse(errText); } catch (_) {}
      throw new Error((parsed && parsed.error && parsed.error.message) || `OpenAI error (${response.status})`);
    }

    const data = await response.json();
    const answer = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;

    return {
      answer: answer || '',
      citations: contextChunks.map(c => `[${c.source} #${c.id}]`),
      model: model,
      provider: 'openai'
    };
  },

  // ==========================================
  // CONVERSATION UI & RENDERING
  // ==========================================
  renderConversation() {
    const container = document.getElementById('ai-chat-thread');
    const badgeEl = document.getElementById('ai-assistant-badge');
    if (!container) return;

    const settings = this.getEffectiveSettings();
    const provider = settings.aiProvider || 'gemini';
    const effectiveKey = this.getEffectiveApiKey(provider);
    const hasKey = !!effectiveKey;

    if (badgeEl) {
      const modelName = provider === 'gemini' ? (settings.geminiModel || 'gemini-3.8-flash') : (settings.openaiModel || 'gpt-4o-mini');
      badgeEl.textContent = hasKey ? `🟢 ${modelName}` : '⚠️ API Key Needed';
      badgeEl.className = `text-[10px] font-black px-2.5 py-0.5 rounded-full border border-charcoal-900 ${
        hasKey ? 'bg-mint-200 text-charcoal-900' : 'bg-butter-200 text-charcoal-900'
      }`;
    }

    if (!hasKey) {
      container.innerHTML = `
        <div class="bento-card p-6 bg-butter-50 border-2 border-charcoal-900 rounded-2xl shadow-neo text-center space-y-3">
          <span class="text-3xl">🔑</span>
          <h4 class="text-base font-black text-charcoal-900">Connect Google Gemini API to Chat with Notes</h4>
          <p class="text-xs text-charcoal-700 font-semibold max-w-md mx-auto leading-relaxed">
            CaffeinO'Clock connects directly to the official <b>Google Gemini Developer API</b> for real document understanding, grounded citations, and study drills.
          </p>
          <div class="flex flex-col sm:flex-row gap-2 max-w-md mx-auto pt-1">
            <input
              id="ai-quick-gemini-key"
              type="password"
              placeholder="Paste Gemini API Key (AIzaSy...)"
              class="flex-1 bg-white border-2 border-charcoal-900 rounded-xl px-3 py-1.5 text-xs font-bold text-charcoal-900 focus:outline-none"
            />
            <button
              onclick="window.LearningEngine.saveApiKeyDirect(document.getElementById('ai-quick-gemini-key').value)"
              class="neo-btn px-4 py-1.5 bg-mint-300 text-charcoal-900 text-xs font-black rounded-xl"
            >
              Connect 🚀
            </button>
          </div>
          <div class="text-[11px] font-bold text-charcoal-600 pt-1">
            <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer" class="underline text-charcoal-900 font-black">
              Get free Gemini API Key from Google AI Studio ↗
            </a>
          </div>
        </div>
      `;
      return;
    }

    if (this.conversationHistory.length === 0) {
      container.innerHTML = `
        <div class="p-6 text-center bg-white rounded-2xl border-2 border-dashed border-zinc-300 space-y-2">
          <span class="text-2xl">🎓</span>
          <h5 class="text-xs font-black text-charcoal-900">Ready to study with real AI!</h5>
          <p class="text-[11px] text-charcoal-600 font-semibold max-w-sm mx-auto">
            Upload course slides or notes above, select a learning mode, or ask any question. Answers are grounded in your materials with instant citations!
          </p>
          <!-- Quick Starter Prompts -->
          <div class="flex flex-wrap gap-1.5 justify-center pt-2">
            <button onclick="window.LearningEngine.sendPrompt('Jelaskan mekanisme kerja kafein dan eliminasi CYP1A2 secara sederhana!')" class="neo-btn px-2.5 py-1 bg-butter-100 hover:bg-butter-200 text-charcoal-900 text-[10px] font-bold rounded-lg border border-charcoal-900">
              💡 Jelaskan CYP1A2 (ELI10)
            </button>
            <button onclick="window.LearningEngine.sendPrompt('Buatkan 3 kartu flashcard konsep kunci dari catatan kuliah saya!')" class="neo-btn px-2.5 py-1 bg-mint-100 hover:bg-mint-200 text-charcoal-900 text-[10px] font-bold rounded-lg border border-charcoal-900">
              🗂️ Buatkan 3 Flashcards
            </button>
            <button onclick="window.LearningEngine.sendPrompt('Buat kuis pilihan ganda 3 soal untuk menguji pemahaman saya!')" class="neo-btn px-2.5 py-1 bg-lavender-100 hover:bg-lavender-200 text-charcoal-900 text-[10px] font-bold rounded-lg border border-charcoal-900">
              🎯 Kuis Uji Pemahaman
            </button>
          </div>
        </div>
      `;
      return;
    }

    container.innerHTML = this.conversationHistory.map((msg, idx) => {
      const isUser = msg.role === 'user';
      return `
        <div class="flex gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}">
          ${!isUser ? `<div class="w-8 h-8 rounded-xl bg-butter-300 border-2 border-charcoal-900 shadow-neo-sm flex items-center justify-center text-sm font-black flex-shrink-0">🤖</div>` : ''}
          <div class="max-w-[85%] space-y-1.5">
            <div class="p-3.5 rounded-2xl border-2 border-charcoal-900 shadow-neo-sm text-xs font-semibold leading-relaxed ${
              isUser ? 'bg-mint-100 text-charcoal-900 rounded-tr-none' : 'bg-white text-charcoal-900 rounded-tl-none'
            }">
              ${this.formatMarkdown(msg.content)}
            </div>
            ${!isUser && msg.citations && msg.citations.length > 0 ? `
              <div class="flex gap-1 flex-wrap">
                ${msg.citations.map(c => `
                  <span class="text-[9px] font-mono font-bold bg-skyPop-100 text-charcoal-900 px-2 py-0.5 rounded-md border border-charcoal-900">
                    🏷️ ${c}
                  </span>
                `).join('')}
              </div>
            ` : ''}
            ${!isUser ? `
              <div class="flex items-center gap-2 pt-0.5">
                <button
                  onclick="window.LearningEngine.copyResponse(${idx})"
                  class="text-[10px] text-charcoal-500 hover:text-charcoal-900 font-bold underline cursor-pointer"
                >
                  Copy Response
                </button>
                <span class="text-[10px] text-charcoal-400">•</span>
                <button
                  onclick="window.LearningEngine.regenerateLastResponse()"
                  class="text-[10px] text-charcoal-500 hover:text-charcoal-900 font-bold underline cursor-pointer"
                >
                  Regenerate
                </button>
              </div>
            ` : ''}
          </div>
          ${isUser ? `<div class="w-8 h-8 rounded-xl bg-skyPop-200 border-2 border-charcoal-900 shadow-neo-sm flex items-center justify-center text-sm font-black flex-shrink-0">🎓</div>` : ''}
        </div>
      `;
    }).join('');

    container.scrollTop = container.scrollHeight;
  },

  // Save key directly from AI panel
  saveApiKeyDirect(key) {
    if (!key || key.trim().length < 10) {
      alert('Please enter a valid Gemini API key.');
      return;
    }
    const cleanKey = key.trim();
    let settings = (window.DB && window.DB.get('settings')) || {};
    settings.geminiApiKey = cleanKey;
    settings.aiProvider = 'gemini';

    if (window.DB) window.DB.set('settings', settings);
    try {
      localStorage.setItem('caffeinoclock_settings', JSON.stringify(settings));
      localStorage.setItem('gemini_api_key', cleanKey);
    } catch (_) {}

    const keyInput = document.getElementById('setting-gemini-key');
    if (keyInput) keyInput.value = cleanKey;

    this.renderConversation();
  },

  // Simple Markdown & Math Formatter
  formatMarkdown(text) {
    if (!text) return '';
    return text
      .replace(/### (.*?)\n/g, '<h4 class="font-black text-sm text-charcoal-900 mt-2 mb-1">$1</h4>')
      .replace(/## (.*?)\n/g, '<h3 class="font-black text-sm text-charcoal-900 mt-2 mb-1">$1</h3>')
      .replace(/\*\*(.*?)\*\*/g, '<strong class="font-black text-charcoal-900">$1</strong>')
      .replace(/\*(.*?)\*/g, '<em class="italic">$1</em>')
      .replace(/```([\s\S]*?)```/g, '<pre class="bg-zinc-100 p-2 rounded-xl border border-charcoal-900 font-mono text-[11px] overflow-x-auto my-2">$1</pre>')
      .replace(/`([^`]+)`/g, '<code class="bg-zinc-100 px-1 py-0.5 rounded font-mono text-[10px]">$1</code>')
      .replace(/\n/g, '<br/>');
  },

  // Send Prompt to AI
  async sendPrompt(rawQuery = null) {
    const input = document.getElementById('ai-assistant-input');
    const query = rawQuery || (input ? input.value.trim() : '');
    if (!query) return;

    if (input) input.value = '';
    const modeSelect = document.getElementById('ai-assistant-action');
    const mode = modeSelect ? modeSelect.value : 'qa';

    // Add user message
    this.conversationHistory.push({
      role: 'user',
      content: query,
      timestamp: Date.now()
    });
    this.renderConversation();

    // Show loading indicator
    const thread = document.getElementById('ai-chat-thread');
    const loadingDiv = document.createElement('div');
    loadingDiv.id = 'ai-loading-indicator';
    loadingDiv.className = 'flex items-center gap-2.5 p-3 rounded-2xl bg-zinc-50 border-2 border-charcoal-900 text-xs font-black text-charcoal-900';
    loadingDiv.innerHTML = `<span class="w-3 h-3 rounded-full bg-amber-400 animate-ping"></span><span>Connecting to Google Gemini API & checking notes...</span>`;
    if (thread) {
      thread.appendChild(loadingDiv);
      thread.scrollTop = thread.scrollHeight;
    }

    try {
      this.isGenerating = true;
      const result = await this.callRealAI(query, mode);

      if (loadingDiv.parentNode) loadingDiv.parentNode.removeChild(loadingDiv);

      this.conversationHistory.push({
        role: 'assistant',
        content: result.answer,
        citations: result.citations || [],
        timestamp: Date.now()
      });

      this.renderConversation();

      // Check if Flashcards were generated and offer 1-click Deck Import
      if (mode === 'flashcards' || query.toLowerCase().includes('flashcard')) {
        this.extractAndSaveFlashcardsFromAI(result.answer);
      }

    } catch (err) {
      if (loadingDiv.parentNode) loadingDiv.parentNode.removeChild(loadingDiv);

      let errorMsg = err.message || 'Unknown error occurred.';
      if (errorMsg.includes('NO_API_KEY')) {
        errorMsg = 'API Key is not configured. Please paste your Gemini API key in the box above or in Settings.';
      }

      this.conversationHistory.push({
        role: 'assistant',
        content: `❌ **API Error:** ${errorMsg}\n\n*Check your API key in Settings to resume.*`,
        citations: [],
        timestamp: Date.now()
      });
      this.renderConversation();
    } finally {
      this.isGenerating = false;
    }
  },

  // Auto-extract Q&A pairs from AI answer and append to SM-2 deck
  extractAndSaveFlashcardsFromAI(aiAnswer) {
    const qMatches = [...aiAnswer.matchAll(/Q:\s*(.*?)(?=\nA:|$)/gs)];
    const aMatches = [...aiAnswer.matchAll(/A:\s*(.*?)(?=\n\*\*|\nQ:|$)/gs)];

    if (qMatches.length > 0 && aMatches.length > 0) {
      const flashcards = (window.DB && window.DB.get('flashcards')) || [];
      const newCount = Math.min(qMatches.length, aMatches.length);

      for (let i = 0; i < newCount; i++) {
        const qText = qMatches[i][1].trim();
        const aText = aMatches[i][1].trim();
        flashcards.push({
          id: 'fc_ai_' + Date.now() + '_' + i,
          subjectId: 'sub_farmakokinetika',
          topic: 'AI Generated Note',
          question: qText,
          answer: aText,
          repetitions: 0,
          interval: 1,
          easinessFactor: 2.5,
          nextReviewDate: new Date().toISOString().split('T')[0],
          mastery: 40
        });
      }

      if (window.DB) window.DB.set('flashcards', flashcards);
      try {
        localStorage.setItem('caffeinoclock_flashcards', JSON.stringify(flashcards));
      } catch (_) {}

      this.renderFlashcardDeck();
      this.renderMasteryOverview();

      const notif = document.getElementById('ai-flashcard-auto-saved');
      if (notif) {
        notif.textContent = `✨ Automatically added ${newCount} new flashcards to your SM-2 Spaced Repetition deck!`;
        notif.classList.remove('hidden');
        setTimeout(() => notif.classList.add('hidden'), 5000);
      }
    }
  },

  newChat() {
    this.conversationHistory = [];
    this.renderConversation();
  },

  clearChat() {
    if (confirm('Clear entire AI conversation history?')) {
      this.conversationHistory = [];
      this.renderConversation();
    }
  },

  copyResponse(index) {
    const msg = this.conversationHistory[index];
    if (msg && msg.content) {
      navigator.clipboard.writeText(msg.content);
      alert('Response copied to clipboard!');
    }
  },

  regenerateLastResponse() {
    if (this.conversationHistory.length < 2) return;
    const lastUserMsg = [...this.conversationHistory].reverse().find(m => m.role === 'user');
    if (lastUserMsg) {
      if (this.conversationHistory[this.conversationHistory.length - 1].role === 'assistant') {
        this.conversationHistory.pop();
      }
      this.sendPrompt(lastUserMsg.content);
    }
  },

  // ==========================================
  // DASHBOARD INTERCONNECTION HELPERS
  // ==========================================
  generateStudyPlanFromTasks() {
    const tasks = (window.DB && window.DB.get('tasks')) || [];
    const uncompleted = tasks.filter(t => !t.completed);
    if (uncompleted.length === 0) {
      alert('All tasks in your Study Planner are marked complete! Add new assignments to generate an AI study plan.');
      return;
    }

    const taskListStr = uncompleted.map((t, idx) => `${idx + 1}. ${t.title} (Duration: ${t.duration}m, Due: ${t.deadline}, Importance: ${t.importance}/5)`).join('\n');
    const prompt = `Analisis tugas-tugas kuliah saya berikut dan buatkan rencana belajar hari ini yang terstruktur beserta alokasi waktu dan jeda istirahat:\n${taskListStr}`;
    this.sendPrompt(prompt);
  },

  recommendRevisionFromExams() {
    const exams = (window.DB && window.DB.get('exams')) || [];
    if (exams.length === 0) {
      alert('No exams registered in your Study Planner. Add an upcoming exam to generate targeted revision!');
      return;
    }

    const examListStr = exams.map(e => `• ${e.name} pada tanggal ${e.date} (Target skor: ${e.targetScore}%, Catatan: ${e.notes})`).join('\n');
    const prompt = `Berdasarkan jadwal ujian saya berikut:\n${examListStr}\n\nTopik-topik kunci apa yang memiliki probabilitas tertinggi diuji dan bagaimana strategi review SM-2 terbaik selama 3 hari ke depan?`;
    this.sendPrompt(prompt);
  },

  analyzeStudyPerformance() {
    const sessions = (window.DB && window.DB.get('studySessions')) || [];
    const stats = (window.DB && window.DB.get('stats')) || {};
    const prompt = `Saya telah menyelesaikan ${sessions.length} sesi Pomodoro fokus dan memiliki streak ${stats.streakDays || 1} hari. Berikan analisis performa belajar, rekomendasi pencegahan burnout, dan waktu konsumsi kafein yang optimal untuk menjaga konsentrasi.`;
    this.sendPrompt(prompt);
  },

  // ==========================================
  // SM-2 FLASHCARDS & REPETITION
  // ==========================================
  rateFlashcard(cardId, qualityRating) {
    const flashcards = (window.DB && window.DB.get('flashcards')) || [];
    const cardIndex = flashcards.findIndex(c => c.id === cardId);
    if (cardIndex === -1) return null;

    const card = flashcards[cardIndex];
    let { repetitions = 0, interval = 1, easinessFactor = 2.5 } = card;

    if (qualityRating >= 3) {
      if (repetitions === 0) interval = 1;
      else if (repetitions === 1) interval = 6;
      else interval = Math.round(interval * easinessFactor);
      repetitions++;
    } else {
      repetitions = 0;
      interval = 1;
    }

    const qDiff = 5 - qualityRating;
    easinessFactor = easinessFactor + (0.1 - qDiff * (0.08 + qDiff * 0.02));
    easinessFactor = Math.max(1.3, parseFloat(easinessFactor.toFixed(2)));

    const nextDate = new Date();
    nextDate.setDate(nextDate.getDate() + interval);
    const nextReviewDate = nextDate.toISOString().split('T')[0];
    const mastery = Math.min(100, Math.round((repetitions * 15) + ((easinessFactor - 1.3) / 1.7) * 40));

    flashcards[cardIndex] = {
      ...card,
      repetitions,
      interval,
      easinessFactor,
      nextReviewDate,
      mastery
    };

    if (window.DB) window.DB.set('flashcards', flashcards);
    try {
      localStorage.setItem('caffeinoclock_flashcards', JSON.stringify(flashcards));
    } catch (_) {}

    this.renderFlashcardDeck();
    this.renderMasteryOverview();
    return flashcards[cardIndex];
  },

  calculateMasteryMetrics() {
    const flashcards = (window.DB && window.DB.get('flashcards')) || [];
    const topicsMap = {};

    flashcards.forEach(card => {
      const topic = card.topic || 'General';
      if (!topicsMap[topic]) {
        topicsMap[topic] = { total: 0, count: 0, weakCount: 0 };
      }
      topicsMap[topic].total += (card.mastery || 50);
      topicsMap[topic].count += 1;
      if ((card.mastery || 50) < 65) topicsMap[topic].weakCount++;
    });

    const metrics = Object.keys(topicsMap).map(topic => ({
      topic,
      masteryPct: Math.round(topicsMap[topic].total / topicsMap[topic].count),
      cardCount: topicsMap[topic].count,
      weakCount: topicsMap[topic].weakCount
    }));

    metrics.sort((a, b) => a.masteryPct - b.masteryPct);
    const recommendedTopic = metrics.length > 0 ? metrics[0] : null;

    return { metrics, recommendedTopic };
  },

  renderMasteryOverview() {
    const container = document.getElementById('learning-mastery-list');
    if (!container) return;

    const { metrics } = this.calculateMasteryMetrics();
    if (metrics.length === 0) {
      container.innerHTML = `<p class="text-xs text-charcoal-500 font-bold">No flashcards yet to compute mastery.</p>`;
      return;
    }

    container.innerHTML = metrics.map(m => `
      <div class="p-2.5 rounded-xl border border-charcoal-900 bg-white shadow-neo-sm">
        <div class="flex justify-between items-center text-xs font-black text-charcoal-900">
          <span>${m.topic}</span>
          <span class="font-mono ${m.masteryPct >= 75 ? 'text-emerald-700' : m.masteryPct >= 50 ? 'text-amber-700' : 'text-rose-700'}">${m.masteryPct}%</span>
        </div>
        <div class="w-full h-2 rounded-full bg-zinc-200 border border-charcoal-900 mt-1.5 overflow-hidden">
          <div class="h-full bg-emerald-400 rounded-full" style="width: ${m.masteryPct}%;"></div>
        </div>
        <div class="flex justify-between items-center text-[10px] text-charcoal-600 font-bold mt-1">
          <span>${m.cardCount} cards</span>
          <span>${m.weakCount > 0 ? `⚠️ ${m.weakCount} needs review` : '✅ Mastered'}</span>
        </div>
      </div>
    `).join('');
  },

  renderFlashcardDeck() {
    const qEl = document.getElementById('flashcard-question');
    const aEl = document.getElementById('flashcard-answer');
    const topicEl = document.getElementById('flashcard-topic');
    const counterEl = document.getElementById('flashcard-counter');
    const efEl = document.getElementById('flashcard-ef');

    const flashcards = (window.DB && window.DB.get('flashcards')) || [];
    if (flashcards.length === 0) {
      if (qEl) qEl.textContent = 'No flashcards in your deck yet. Upload notes and ask AI to generate flashcards!';
      if (aEl) aEl.classList.add('hidden');
      return;
    }

    if (this.activeFlashcardIndex >= flashcards.length) {
      this.activeFlashcardIndex = 0;
    }

    const current = flashcards[this.activeFlashcardIndex];
    if (topicEl) topicEl.textContent = current.topic || 'General';
    if (counterEl) counterEl.textContent = `${this.activeFlashcardIndex + 1} / ${flashcards.length}`;
    if (efEl) efEl.textContent = `EF: ${current.easinessFactor || 2.5} • Interval: ${current.interval || 1}d`;

    if (qEl) qEl.textContent = current.question;
    if (aEl) {
      aEl.textContent = current.answer;
      if (this.flashcardFlipped) {
        aEl.classList.remove('hidden');
      } else {
        aEl.classList.add('hidden');
      }
    }
  },

  flipActiveCard() {
    this.flashcardFlipped = !this.flashcardFlipped;
    const aEl = document.getElementById('flashcard-answer');
    if (aEl) {
      if (this.flashcardFlipped) aEl.classList.remove('hidden');
      else aEl.classList.add('hidden');
    }
  },

  rateCurrentCard(quality) {
    const flashcards = (window.DB && window.DB.get('flashcards')) || [];
    if (flashcards.length === 0) return;

    const current = flashcards[this.activeFlashcardIndex];
    this.rateFlashcard(current.id, quality);

    this.flashcardFlipped = false;
    this.activeFlashcardIndex = (this.activeFlashcardIndex + 1) % flashcards.length;
    this.renderFlashcardDeck();
  },

  nextFlashcard() {
    const flashcards = (window.DB && window.DB.get('flashcards')) || [];
    if (flashcards.length === 0) return;
    this.flashcardFlipped = false;
    this.activeFlashcardIndex = (this.activeFlashcardIndex + 1) % flashcards.length;
    this.renderFlashcardDeck();
  },

  prevFlashcard() {
    const flashcards = (window.DB && window.DB.get('flashcards')) || [];
    if (flashcards.length === 0) return;
    this.flashcardFlipped = false;
    this.activeFlashcardIndex = (this.activeFlashcardIndex - 1 + flashcards.length) % flashcards.length;
    this.renderFlashcardDeck();
  },

  renderQuizList() {
    const container = document.getElementById('learning-quiz-list');
    if (!container) return;

    const quizzes = (window.DB && window.DB.get('quizzes')) || [];
    if (quizzes.length === 0) {
      container.innerHTML = `<p class="text-xs text-charcoal-500 font-bold">No quizzes saved yet. Ask AI to generate a quiz from your notes!</p>`;
      return;
    }

    container.innerHTML = quizzes.map(q => `
      <div class="p-3 rounded-2xl border-2 border-charcoal-900 bg-white shadow-neo-sm flex justify-between items-center">
        <div>
          <span class="text-[10px] font-black px-2 py-0.5 rounded-full bg-mint-200 text-charcoal-900 border border-charcoal-900">${q.difficulty || 'Medium'}</span>
          <h5 class="text-xs font-black text-charcoal-900 mt-1">${q.title}</h5>
          <span class="text-[10px] text-charcoal-500 font-bold">${(q.questions && q.questions.length) || 0} questions</span>
        </div>
        <button
          onclick="window.LearningEngine.startQuiz('${q.id}')"
          class="neo-btn px-3 py-1.5 bg-butter-200 hover:bg-butter-300 text-charcoal-900 text-xs font-black rounded-xl border border-charcoal-900"
        >
          Take Quiz
        </button>
      </div>
    `).join('');
  },

  startQuiz(quizId) {
    const quizzes = (window.DB && window.DB.get('quizzes')) || [];
    const quiz = quizzes.find(q => q.id === quizId);
    if (!quiz || !quiz.questions || quiz.questions.length === 0) return;

    const modal = document.getElementById('quiz-active-modal');
    const titleEl = document.getElementById('quiz-modal-title');
    const container = document.getElementById('quiz-modal-content');
    if (!modal || !container) return;

    if (titleEl) titleEl.textContent = quiz.title;

    container.innerHTML = quiz.questions.map((q, idx) => `
      <div class="p-4 rounded-2xl border-2 border-charcoal-900 bg-zinc-50 space-y-2.5">
        <div class="flex justify-between items-center">
          <span class="text-xs font-black text-charcoal-900">Question ${idx + 1} of ${quiz.questions.length}</span>
          <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-charcoal-900 uppercase">${q.type || 'MCQ'}</span>
        </div>
        <p class="text-xs font-extrabold text-charcoal-900">${q.question}</p>
        <div class="space-y-1.5">
          ${q.options.map((opt, optIdx) => `
            <label class="flex items-center gap-2 p-2 rounded-xl bg-white border border-charcoal-900 cursor-pointer text-xs font-bold text-charcoal-800 hover:bg-butter-50">
              <input type="radio" name="quiz_q_${idx}" value="${optIdx}" class="text-charcoal-900 focus:ring-0">
              <span>${opt}</span>
            </label>
          `).join('')}
        </div>
        <div id="quiz-feedback-${idx}" class="hidden text-xs font-bold p-2 rounded-xl border border-charcoal-900"></div>
      </div>
    `).join('');

    modal.classList.remove('hidden');
  },

  closeQuizModal() {
    const modal = document.getElementById('quiz-active-modal');
    if (modal) modal.classList.add('hidden');
  },

  submitQuizAnswers() {
    const quizzes = (window.DB && window.DB.get('quizzes')) || [];
    const quiz = quizzes[0];
    if (!quiz || !quiz.questions) return;

    let score = 0;
    quiz.questions.forEach((q, idx) => {
      const selected = document.querySelector(`input[name="quiz_q_${idx}"]:checked`);
      const feedbackEl = document.getElementById(`quiz-feedback-${idx}`);
      if (!feedbackEl) return;

      if (selected && parseInt(selected.value, 10) === q.answerIndex) {
        score++;
        feedbackEl.className = 'text-xs font-bold p-2 rounded-xl border border-charcoal-900 bg-mint-100 text-emerald-900';
        feedbackEl.textContent = `✅ Correct! ${q.explanation || ''}`;
      } else {
        feedbackEl.className = 'text-xs font-bold p-2 rounded-xl border border-charcoal-900 bg-rose-100 text-rose-900';
        feedbackEl.textContent = `❌ Incorrect. Correct answer: ${q.options[q.answerIndex]}. ${q.explanation || ''}`;
      }
      feedbackEl.classList.remove('hidden');
    });

    const resultBanner = document.getElementById('quiz-result-banner');
    if (resultBanner) {
      resultBanner.textContent = `🎯 Quiz Finished! You scored ${score} out of ${quiz.questions.length} (${Math.round((score / quiz.questions.length) * 100)}%)`;
      resultBanner.classList.remove('hidden');
    }
  },

  bindEvents() {
    if (this._eventsBound) return;
    this._eventsBound = true;

    // Document Upload Input
    const fileInput = document.getElementById('doc-file-upload');
    if (fileInput) {
      fileInput.addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const statusEl = document.getElementById('doc-upload-status');
        if (statusEl) {
          statusEl.textContent = `Extracting ${file.name}...`;
          statusEl.className = 'text-xs font-bold text-charcoal-700 bg-amber-100 p-2 rounded-xl border border-charcoal-900';
          statusEl.classList.remove('hidden');
        }

        try {
          const doc = await this.uploadDocument(file);
          if (statusEl) {
            statusEl.textContent = `✅ Indexed ${doc.name} (${doc.chunks.length} chunks, ~${doc.wordCount} words)`;
            statusEl.className = 'text-xs font-bold text-emerald-800 bg-mint-100 p-2 rounded-xl border border-charcoal-900';
            setTimeout(() => statusEl.classList.add('hidden'), 4000);
          }
          fileInput.value = '';
        } catch (err) {
          if (statusEl) {
            statusEl.textContent = `❌ Error: ${err.message}`;
            statusEl.className = 'text-xs font-bold text-rose-800 bg-rose-100 p-2 rounded-xl border border-charcoal-900';
          }
        }
      });
    }

    // AI Send Button & Enter Key
    const sendBtn = document.getElementById('ai-assistant-send-btn');
    const input = document.getElementById('ai-assistant-input');
    if (sendBtn) {
      sendBtn.addEventListener('click', () => this.sendPrompt());
    }
    if (input) {
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.sendPrompt();
        }
      });
    }
  }
};
