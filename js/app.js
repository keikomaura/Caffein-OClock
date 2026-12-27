/**
 * CaffeinO'Clock 2.0 - Main Application Controller
 * Handles SPA navigation across 8 views, Pomodoro focus timer, caffeine logging,
 * audio chimes, scratchpad persistence, theme toggling, and module bootstrapping.
 */

window.App = {
  currentView: 'dashboard',
  timerSecondsLeft: 25 * 60,
  timerDurationSeconds: 25 * 60,
  timerInterval: null,
  isTimerRunning: false,
  kickinInterval: null,
  audioCtx: null,

  getAudioContext() {
    if (!this.audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      this.audioCtx = new AudioContextClass();
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
    return this.audioCtx;
  },

  playBellChime() {
    try {
      const ctx = this.getAudioContext();
      const now = ctx.currentTime;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(523.25, now);
      osc1.frequency.exponentialRampToValueAtTime(659.25, now + 0.15);

      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(783.99, now + 0.15);
      osc2.frequency.exponentialRampToValueAtTime(1046.50, now + 0.35);

      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(now);
      osc1.stop(now + 0.5);
      osc2.start(now + 0.15);
      osc2.stop(now + 1.2);
    } catch (e) {
      console.warn('Audio chime unsupported:', e);
    }
  },

  // ==========================================
  // SPA NAVIGATION SWITCHER (8 VIEWS)
  // ==========================================
  switchView(viewName) {
    this.currentView = viewName;
    document.querySelectorAll('.app-view').forEach(el => el.classList.add('hidden'));

    const target = document.getElementById(`view-${viewName}`);
    if (target) target.classList.remove('hidden');

    // Update active nav button styles
    document.querySelectorAll('.nav-tab-btn').forEach(btn => {
      const v = btn.getAttribute('data-view');
      if (v === viewName) {
        btn.className = 'nav-tab-btn neo-btn px-3.5 py-1.5 rounded-full text-xs font-black bg-butter-300 text-charcoal-900 transition-all flex items-center gap-1.5 shadow-neo-sm';
      } else {
        btn.className = 'nav-tab-btn neo-btn px-3.5 py-1.5 rounded-full text-xs font-bold bg-white hover:bg-zinc-100 text-charcoal-900 transition-all flex items-center gap-1.5 shadow-neo-sm';
      }
    });

    // View specific initializations
    if (viewName === 'dashboard') {
      this.renderDashboard();
    } else if (viewName === 'planner') {
      if (window.StudyPlanner) window.StudyPlanner.init();
    } else if (viewName === 'learning') {
      if (window.LearningEngine) window.LearningEngine.init();
    } else if (viewName === 'caffeine') {
      this.renderCaffeineView();
      if (window.CaffeineModel) window.CaffeineModel.renderHydrationWidget();
    } else if (viewName === 'brain-gym') {
      if (window.BrainGym) window.BrainGym.init();
    } else if (viewName === 'wellness') {
      if (window.StudyAnalytics) window.StudyAnalytics.init();
      if (window.StudyTools) window.StudyTools.init();
    } else if (viewName === 'cafes') {
      if (window.StudySpotFinder) {
        if (typeof window.StudySpotFinder.initOrRefresh === 'function') {
          window.StudySpotFinder.initOrRefresh();
        } else {
          window.StudySpotFinder.init();
        }
      }
    } else if (viewName === 'settings') {
      this.renderSettingsView();
    }
  },

  // ==========================================
  // DASHBOARD RENDERER
  // ==========================================
  renderDashboard() {
    // Focus Score
    if (window.WellnessEngine) {
      const focusData = window.WellnessEngine.calculateFocusScore();
      const scoreValEl = document.getElementById('dash-focus-score-val');
      if (scoreValEl) scoreValEl.textContent = focusData.totalScore;

      // Brain Pet
      const pet = window.WellnessEngine.getBrainPetStatus();
      const petContainer = document.getElementById('dash-brain-pet-container');
      if (petContainer) {
        petContainer.innerHTML = `
          <div class="flex items-center gap-3">
            <div class="w-14 h-14 rounded-2xl border-2 border-charcoal-900 shadow-neo flex items-center justify-center text-3xl" style="background-color: ${pet.color}">
              ${pet.emoji}
            </div>
            <div>
              <div class="flex items-center gap-2">
                <span class="font-black text-sm text-charcoal-900">${pet.name} (${pet.status})</span>
                <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-charcoal-900 shadow-neo-sm">${pet.mood}</span>
              </div>
              <p class="text-xs text-charcoal-700 font-semibold mt-0.5">${pet.message}</p>
            </div>
          </div>
        `;
      }
    }

    // Active caffeine
    const activeMg = window.CaffeineModel ? window.CaffeineModel.calculateActiveCaffeine() : 0;
    const activeEl = document.getElementById('dash-active-caffeine');
    if (activeEl) activeEl.textContent = `${activeMg} mg`;

    // Pinned task
    const tasks = window.DB.get('tasks') || [];
    const pinned = tasks.find(t => t.pinned && !t.completed) || tasks.find(t => !t.completed);
    const pinnedEl = document.getElementById('dash-pinned-task');
    const pomoPinnedEl = document.getElementById('pomo-pinned-task');
    const titleText = pinned ? `🎯 ${pinned.title}` : 'No active task pinned. Choose one in the Study Planner!';
    if (pinnedEl) pinnedEl.textContent = titleText;
    if (pomoPinnedEl) pomoPinnedEl.textContent = titleText;

    // Streak
    const stats = window.DB.get('stats') || {};
    const streakEl = document.getElementById('dash-streak-count');
    if (streakEl) streakEl.textContent = `${stats.streakDays || 1} Days`;

    // Mini habit preview
    if (window.StudyTools) {
      window.StudyTools.renderGoals();
    }
  },

  // ==========================================
  // CAFFEINE VIEW RENDERER
  // ==========================================
  renderCaffeineView() {
    if (!window.CaffeineModel) return;
    const totalMg = window.CaffeineModel.getTodayTotalMg();
    const activeMg = window.CaffeineModel.calculateActiveCaffeine();

    const countEl = document.getElementById('caffeine-counter');
    if (countEl) countEl.textContent = `${totalMg} mg`;

    const navSummary = document.getElementById('nav-caffeine-summary');
    if (navSummary) navSummary.textContent = `${totalMg} mg`;

    // Status badge
    const badge = document.getElementById('status-badge');
    const text = document.getElementById('status-text');
    const tip = document.getElementById('status-tip');
    const fill = document.getElementById('caffeine-meter-fill');

    if (badge && text) {
      if (totalMg < 200) {
        badge.className = 'inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs sm:text-sm font-black shadow-neo transition-all bg-mint-200 text-charcoal-900 border-2 border-charcoal-900';
        text.textContent = 'Optimal Zone';
        if (tip) tip.textContent = '<200mg: Alertness & Working Memory';
        if (fill) fill.className = 'h-full bg-emerald-400 rounded-full transition-all duration-500';
      } else if (totalMg <= 400) {
        badge.className = 'inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs sm:text-sm font-black shadow-neo transition-all bg-butter-200 text-charcoal-900 border-2 border-charcoal-900';
        text.textContent = 'High Intake';
        if (tip) tip.textContent = '200-400mg: Approaching FDA ceiling';
        if (fill) fill.className = 'h-full bg-amber-400 rounded-full transition-all duration-500';
      } else {
        badge.className = 'inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs sm:text-sm font-black shadow-neo transition-all bg-rose-200 text-charcoal-900 border-2 border-charcoal-900 animate-pulse';
        text.textContent = 'Over Limit';
        if (tip) tip.textContent = '>400mg: Stop caffeine; drink water!';
        if (fill) fill.className = 'h-full bg-rose-400 rounded-full transition-all duration-500';
      }
    }

    // Safe Sleep Indicator
    const sleep = window.CaffeineModel.calculateSafeSleepTime();
    const sleepEl = document.getElementById('safe-sleep-display');
    if (sleepEl) {
      sleepEl.innerHTML = `<span class="w-2.5 h-2.5 rounded-full ${sleep.safe ? 'bg-emerald-500' : 'bg-amber-500'} border border-charcoal-900 inline-block mr-1.5"></span><span>${sleep.text}</span>`;
    }

    // Render Pharmacokinetics Chart & Drinks Timeline
    this.renderCaffeineChart();
    this.renderDrinksTimeline();
    window.CaffeineModel.renderHydrationWidget();
  },

  caffeineChartInstance: null,
  renderCaffeineChart() {
    const canvas = document.getElementById('caffeineChart');
    if (!canvas || !window.CaffeineModel || !window.Chart) return;

    const data = window.CaffeineModel.generateProjectionData(14);
    const ctx = canvas.getContext('2d');

    const gradient = ctx.createLinearGradient(0, 0, 0, 180);
    gradient.addColorStop(0, 'rgba(245, 158, 11, 0.32)');
    gradient.addColorStop(1, 'rgba(245, 158, 11, 0.02)');

    if (this.caffeineChartInstance) {
      this.caffeineChartInstance.data.labels = data.labels;
      this.caffeineChartInstance.data.datasets[0].data = data.activeData;
      this.caffeineChartInstance.data.datasets[1].data = data.thresholdData;
      this.caffeineChartInstance.update();
    } else {
      this.caffeineChartInstance = new window.Chart(ctx, {
        type: 'line',
        data: {
          labels: data.labels,
          datasets: [
            {
              label: 'Active Plasma Caffeine (mg)',
              data: data.activeData,
              borderColor: '#F59E0B',
              backgroundColor: gradient,
              borderWidth: 3,
              fill: true,
              tension: 0.4,
              pointBackgroundColor: '#F59E0B',
              pointBorderColor: '#18181B',
              pointBorderWidth: 1.5,
              pointRadius: 4
            },
            {
              label: 'Safe Sleep Threshold (50mg)',
              data: data.thresholdData,
              borderColor: '#10B981',
              borderWidth: 2,
              borderDash: [5, 5],
              fill: false,
              pointRadius: 0
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#FFFFFF',
              titleColor: '#18181B',
              bodyColor: '#18181B',
              titleFont: { weight: '800' },
              borderColor: '#18181B',
              borderWidth: 2
            }
          },
          scales: {
            x: {
              grid: { color: 'rgba(24, 24, 27, 0.08)' },
              ticks: { color: '#18181B', font: { weight: '700' } }
            },
            y: {
              beginAtZero: true,
              grid: { color: 'rgba(24, 24, 27, 0.08)' },
              ticks: { color: '#18181B', font: { weight: '700' }, callback: val => `${val}mg` }
            }
          }
        }
      });
    }
  },

  renderDrinksTimeline() {
    const container = document.getElementById('drinks-log-container');
    if (!container) return;
    const logs = window.DB.get('caffeineLogs') || [];

    if (logs.length === 0) {
      container.innerHTML = `
        <div class="text-center py-6 text-xs text-charcoal-600 font-semibold bg-[#FAF8F5] rounded-2xl border-2 border-dashed border-zinc-300">
          No drinks logged yet today. Click a card above to record your first beverage!
        </div>
      `;
      return;
    }

    container.innerHTML = logs.map((item, idx) => `
      <div class="flex items-center justify-between p-3 rounded-2xl bg-[#FAF8F5] border-2 border-charcoal-900 shadow-neo-sm hover:bg-white transition-all">
        <div class="flex items-center gap-2.5">
          <span class="w-2.5 h-2.5 rounded-full bg-amber-500 border border-charcoal-900"></span>
          <div>
            <span class="font-black text-xs text-charcoal-900">${item.name}</span>
            <span class="text-[10px] text-charcoal-600 font-bold ml-2">${item.time || 'Today'}</span>
          </div>
        </div>
        <div class="flex items-center gap-3">
          <span class="font-mono text-xs font-black text-charcoal-900 bg-butter-200 border border-charcoal-900 px-2 py-0.5 rounded-full">+${item.mg} mg</span>
          <button
            type="button"
            onclick="window.App.deleteDrink(${idx})"
            class="w-6 h-6 rounded-full border border-charcoal-900 bg-white hover:bg-rose-100 flex items-center justify-center text-charcoal-900 font-black text-xs shadow-neo-sm"
            title="Delete entry"
          >
            ×
          </button>
        </div>
      </div>
    `).join('');
  },

  addDrink(name, mg, timeStr = null) {
    const logs = window.DB.get('caffeineLogs') || [];
    const now = new Date();
    logs.unshift({
      id: 'c_' + Date.now(),
      name,
      mg: parseInt(mg, 10),
      time: timeStr || now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
      timestamp: Date.now()
    });
    window.DB.set('caffeineLogs', logs);
    this.renderCaffeineView();
    this.renderDashboard();
    this.startKickinCountdown();
  },

  deleteDrink(index) {
    const logs = window.DB.get('caffeineLogs') || [];
    logs.splice(index, 1);
    window.DB.set('caffeineLogs', logs);
    this.renderCaffeineView();
    this.renderDashboard();
  },

  resetCaffeineLogs() {
    window.DB.set('caffeineLogs', []);
    this.renderCaffeineView();
    this.renderDashboard();
  },

  // 25m Absorption Countdown
  startKickinCountdown() {
    clearInterval(this.kickinInterval);
    const banner = document.getElementById('kickin-banner');
    if (banner) banner.classList.remove('hidden');

    let seconds = 25 * 60;
    const tick = () => {
      if (seconds <= 0) {
        clearInterval(this.kickinInterval);
        const msg = document.getElementById('kickin-message');
        if (msg) msg.innerHTML = `<span class="text-emerald-700 font-black">⚡ Peak Focus Window Active!</span> Caffeine plasma concentration has peaked. Ideal time for deep work!`;
        this.playBellChime();
        return;
      }
      seconds--;
      const m = Math.floor(seconds / 60);
      const s = seconds % 60;
      const str = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      const el1 = document.getElementById('kickin-text-countdown');
      const el2 = document.getElementById('kickin-timer-display');
      if (el1) el1.textContent = str;
      if (el2) el2.textContent = str;
    };
    tick();
    this.kickinInterval = setInterval(tick, 1000);
  },

  // ==========================================
  // POMODORO FOCUS TIMER
  // ==========================================
  startFocusTimer() {
    if (this.isTimerRunning) return;
    this.isTimerRunning = true;

    const startBtn = document.getElementById('timer-start-btn');
    if (startBtn) {
      startBtn.textContent = 'Running...';
      startBtn.classList.add('bg-butter-400');
    }

    this.timerInterval = setInterval(() => {
      if (this.timerSecondsLeft <= 0) {
        clearInterval(this.timerInterval);
        this.isTimerRunning = false;
        this.playBellChime();

        // Record completed session
        const stats = window.DB.get('stats') || {};
        stats.sessionsCompleted = (stats.sessionsCompleted || 0) + 1;
        stats.totalStudyMinutes = (stats.totalStudyMinutes || 0) + Math.round(this.timerDurationSeconds / 60);
        window.DB.set('stats', stats);

        // Record study session entry
        const sessions = window.DB.get('studySessions') || [];
        const tasks = window.DB.get('tasks') || [];
        const pinned = tasks.find(t => t.pinned) || tasks[0];

        sessions.unshift({
          id: 's_' + Date.now(),
          timestamp: Date.now(),
          durationMinutes: Math.round(this.timerDurationSeconds / 60),
          subjectId: pinned ? pinned.subjectId : 'general',
          taskId: pinned ? pinned.id : null
        });
        window.DB.set('studySessions', sessions);

        if (startBtn) {
          startBtn.textContent = 'Start Focus';
          startBtn.classList.remove('bg-butter-400');
        }

        // Trigger Smart Break Suggestions Modal
        if (window.StudyTools) {
          window.StudyTools.openBreakModal();
        }

        this.renderDashboard();
        return;
      }

      this.timerSecondsLeft--;
      this.updateTimerDisplay();
    }, 1000);
  },

  pauseFocusTimer() {
    clearInterval(this.timerInterval);
    this.isTimerRunning = false;
    const startBtn = document.getElementById('timer-start-btn');
    if (startBtn) {
      startBtn.textContent = 'Resume Focus';
      startBtn.classList.remove('bg-butter-400');
    }
  },

  resetFocusTimer(minutes = 25) {
    clearInterval(this.timerInterval);
    this.isTimerRunning = false;
    this.timerDurationSeconds = minutes * 60;
    this.timerSecondsLeft = minutes * 60;
    this.updateTimerDisplay();

    const startBtn = document.getElementById('timer-start-btn');
    if (startBtn) {
      startBtn.textContent = 'Start Focus';
      startBtn.classList.remove('bg-butter-400');
    }
  },

  updateTimerDisplay() {
    const m = Math.floor(this.timerSecondsLeft / 60);
    const s = this.timerSecondsLeft % 60;
    const timeStr = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;

    const timerEl = document.getElementById('pomodoro-timer-display');
    if (timerEl) timerEl.textContent = timeStr;
  },

  // ==========================================
  // CUSTOM DRINK MODAL
  // ==========================================
  openCustomDrinkModal() {
    const modal = document.getElementById('custom-drink-modal');
    if (modal) modal.classList.remove('hidden');
  },

  closeCustomDrinkModal() {
    const modal = document.getElementById('custom-drink-modal');
    if (modal) modal.classList.add('hidden');
  },

  submitCustomDrink() {
    const name = document.getElementById('custom-drink-name').value || 'Custom Coffee';
    const mg = document.getElementById('custom-drink-mg').value || 80;
    const time = document.getElementById('custom-drink-time').value || null;

    this.addDrink(name, mg, time);
    this.closeCustomDrinkModal();
    document.getElementById('custom-drink-name').value = '';
  },

  // ==========================================
  // SETTINGS & API KEY PERSISTENCE
  // ==========================================
  loadSettingsIntoUI() {
    let settings = (window.DB && window.DB.get('settings')) || {};
    try {
      const local = localStorage.getItem('caffeinoclock_settings');
      if (local) {
        const parsed = JSON.parse(local);
        settings = { ...settings, ...parsed };
      }
    } catch (_) {}

    // Auto-migrate legacy/deprecated models to gemini-3.8-flash
    if (settings.geminiModel === 'gemini-1.5-flash' || settings.geminiModel === 'gemini-2.5-flash' || !settings.geminiModel) {
      settings.geminiModel = 'gemini-3.8-flash';
      if (window.DB) window.DB.set('settings', settings);
      try {
        localStorage.setItem('caffeinoclock_settings', JSON.stringify(settings));
      } catch (_) {}
    }

    const directGemini = localStorage.getItem('gemini_api_key');
    if (directGemini && !settings.geminiApiKey) settings.geminiApiKey = directGemini;

    const directMaps = localStorage.getItem('google_maps_key');
    if (directMaps && !settings.googleMapsApiKey) settings.googleMapsApiKey = directMaps;

    const halfLifeInput = document.getElementById('setting-half-life');
    const waterGoalInput = document.getElementById('setting-water-goal');
    const studyStartInput = document.getElementById('setting-study-start');
    const studyEndInput = document.getElementById('setting-study-end');
    const geminiKeyInput = document.getElementById('setting-gemini-key');
    const mapsKeyInput = document.getElementById('setting-google-maps-key');
    const openaiKeyInput = document.getElementById('setting-openai-key');
    const providerSelect = document.getElementById('setting-ai-provider');
    const geminiModelSelect = document.getElementById('setting-gemini-model');
    const openaiModelSelect = document.getElementById('setting-openai-model');

    if (halfLifeInput) halfLifeInput.value = settings.caffeineHalfLife || 5.0;
    if (waterGoalInput) waterGoalInput.value = settings.dailyWaterGoal || 2500;
    if (studyStartInput) studyStartInput.value = settings.studyHoursStart || '08:00';
    if (studyEndInput) studyEndInput.value = settings.studyHoursEnd || '21:00';
    if (geminiKeyInput) geminiKeyInput.value = settings.geminiApiKey || settings.apiKey || '';
    if (mapsKeyInput) mapsKeyInput.value = settings.googleMapsApiKey || '';
    if (openaiKeyInput) openaiKeyInput.value = settings.openaiApiKey || '';
    if (providerSelect) providerSelect.value = settings.aiProvider || 'gemini';
    if (geminiModelSelect) geminiModelSelect.value = settings.geminiModel || 'gemini-3.8-flash';
    if (openaiModelSelect) openaiModelSelect.value = settings.openaiModel || 'gpt-4o-mini';

    return settings;
  },

  renderSettingsView() {
    this.loadSettingsIntoUI();
  },

  saveSettings() {
    let settings = (window.DB && window.DB.get('settings')) || {};
    const halfLifeInput = document.getElementById('setting-half-life');
    const waterGoalInput = document.getElementById('setting-water-goal');
    const studyStartInput = document.getElementById('setting-study-start');
    const studyEndInput = document.getElementById('setting-study-end');
    const geminiKeyInput = document.getElementById('setting-gemini-key');
    const mapsKeyInput = document.getElementById('setting-google-maps-key');
    const openaiKeyInput = document.getElementById('setting-openai-key');
    const providerSelect = document.getElementById('setting-ai-provider');
    const geminiModelSelect = document.getElementById('setting-gemini-model');
    const openaiModelSelect = document.getElementById('setting-openai-model');

    if (halfLifeInput) settings.caffeineHalfLife = parseFloat(halfLifeInput.value) || 5.0;
    if (waterGoalInput) settings.dailyWaterGoal = parseInt(waterGoalInput.value, 10) || 2500;
    if (studyStartInput) settings.studyHoursStart = studyStartInput.value || '08:00';
    if (studyEndInput) settings.studyHoursEnd = studyEndInput.value || '21:00';
    if (geminiKeyInput) settings.geminiApiKey = geminiKeyInput.value.trim();
    if (mapsKeyInput) settings.googleMapsApiKey = mapsKeyInput.value.trim();
    if (openaiKeyInput) settings.openaiApiKey = openaiKeyInput.value.trim();
    if (providerSelect) settings.aiProvider = providerSelect.value;
    if (geminiModelSelect) settings.geminiModel = geminiModelSelect.value;
    if (openaiModelSelect) settings.openaiModel = openaiModelSelect.value;

    if (window.DB) {
      window.DB.set('settings', settings);
    }
    try {
      localStorage.setItem('caffeinoclock_settings', JSON.stringify(settings));
      if (settings.geminiApiKey) localStorage.setItem('gemini_api_key', settings.geminiApiKey);
      if (settings.googleMapsApiKey) localStorage.setItem('google_maps_key', settings.googleMapsApiKey);
    } catch (_) {}

    // Trigger re-initialization of dependent modules
    if (window.LearningEngine && typeof window.LearningEngine.renderConversation === 'function') {
      window.LearningEngine.renderConversation();
    }
    if (window.StudySpotFinder) {
      if (typeof window.StudySpotFinder.initOrRefresh === 'function') {
        window.StudySpotFinder.initOrRefresh();
      } else if (typeof window.StudySpotFinder.init === 'function') {
        window.StudySpotFinder.init();
      }
    }

    alert('✅ Settings and API keys saved successfully!');
  },

  async testGeminiConnection() {
    const keyInput = document.getElementById('setting-gemini-key');
    let key = keyInput ? keyInput.value.trim() : '';
    if (!key) {
      const settings = (window.DB && window.DB.get('settings')) || {};
      key = settings.geminiApiKey || localStorage.getItem('gemini_api_key') || '';
    }

    const modelSelect = document.getElementById('setting-gemini-model');
    const model = (modelSelect && modelSelect.value) ? modelSelect.value : 'gemini-3.8-flash';
    const statusEl = document.getElementById('gemini-test-status');

    if (!key) {
      if (statusEl) statusEl.innerHTML = '<span class="text-rose-600 font-bold">❌ Please enter a Gemini API Key first.</span>';
      return;
    }

    if (statusEl) {
      statusEl.innerHTML = `<span class="text-amber-600 font-bold animate-pulse">⚡ Testing connection to Google Gemini API (${model})...</span>`;
    }

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: 'Hello, respond with OK.' }] }] })
      });

      if (res.ok) {
        if (statusEl) statusEl.innerHTML = `<span class="text-emerald-700 font-black">✓ Connected to ${model} successfully!</span>`;
      } else {
        const err = await res.text();
        let parsed;
        try { parsed = JSON.parse(err); } catch(_) {}
        const msg = (parsed && parsed.error && parsed.error.message) || `HTTP ${res.status}`;
        if (statusEl) statusEl.innerHTML = `<span class="text-rose-600 font-bold">❌ Error: ${msg}</span>`;
      }
    } catch (e) {
      if (statusEl) statusEl.innerHTML = `<span class="text-rose-600 font-bold">❌ Network Error: ${e.message}</span>`;
    }
  },

  // ==========================================
  // AMBIENT SOUND LIBRARY UI BINDINGS
  // ==========================================
  initAmbientSoundUI() {
    const grid = document.getElementById('soundscape-grid');
    if (!grid || !window.Soundscapes) return;

    grid.innerHTML = window.Soundscapes.sounds.map(s => `
      <div
        id="sound-card-${s.id}"
        class="sound-card p-3 rounded-2xl bg-white border-2 border-charcoal-900 shadow-neo-sm flex flex-col justify-between transition-all"
      >
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2">
            <span class="text-xl">${s.icon}</span>
            <div>
              <h5 class="text-xs font-black text-charcoal-900">${s.name}</h5>
              <p class="text-[10px] text-charcoal-500 font-bold">${s.desc}</p>
            </div>
          </div>
          <button
            id="sound-btn-${s.id}"
            onclick="window.App.toggleAmbientSound('${s.id}')"
            class="neo-btn p-2 rounded-full border border-charcoal-900 bg-zinc-100 hover:bg-butter-200 text-xs font-black"
            title="Play/Stop ${s.name}"
          >
            ▶
          </button>
        </div>
        <div class="mt-2.5 flex items-center gap-2">
          <span class="text-[10px] text-charcoal-500 font-bold">Vol:</span>
          <input
            id="sound-vol-${s.id}"
            type="range"
            min="0"
            max="1"
            step="0.05"
            value="0.5"
            oninput="window.Soundscapes.setSoundVolume('${s.id}', this.value)"
            class="w-full accent-amber-500 cursor-pointer h-1.5 bg-zinc-200 rounded-lg"
          />
        </div>
      </div>
    `).join('');

    // Master volume slider
    const masterVol = document.getElementById('soundscape-master-vol');
    if (masterVol) {
      masterVol.addEventListener('input', (e) => {
        window.Soundscapes.setMasterVolume(e.target.value);
      });
    }

    // Sleep timer buttons
    document.querySelectorAll('.sleep-timer-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const mins = parseInt(btn.dataset.min, 10);
        window.Soundscapes.setSleepTimer(mins);
      });
    });
  },

  toggleAmbientSound(soundId) {
    if (!window.Soundscapes) return;
    const isPlaying = window.Soundscapes.toggleSound(soundId);
    const btn = document.getElementById(`sound-btn-${soundId}`);
    const card = document.getElementById(`sound-card-${soundId}`);

    if (btn) btn.textContent = isPlaying ? '⏹' : '▶';
    if (card) {
      if (isPlaying) {
        card.classList.add('bg-butter-50', 'ring-2', 'ring-amber-400');
      } else {
        card.classList.remove('bg-butter-50', 'ring-2', 'ring-amber-400');
      }
    }
  },

  // ==========================================
  // BOOTSTRAP INITIALIZATION
  // ==========================================
  init() {
    // Clock
    const updateTime = () => {
      const now = new Date();
      const el = document.getElementById('top-date-time');
      if (el) el.textContent = `${now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })} • ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    };
    setInterval(updateTime, 1000);
    updateTime();

    // Nav Pill Buttons
    document.querySelectorAll('.nav-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const view = btn.getAttribute('data-view');
        this.switchView(view);
      });
    });

    // Scratchpad auto-save
    const scratchpad = document.getElementById('brain-scratchpad');
    if (scratchpad) {
      scratchpad.value = window.DB.get('scratchpad') || '';
      scratchpad.addEventListener('input', (e) => {
        window.DB.set('scratchpad', e.target.value);
      });
    }

    // Initialize modules
    if (window.SpotifyController) window.SpotifyController.init();
    this.initAmbientSoundUI();

    // Preload settings into UI elements
    this.loadSettingsIntoUI();

    // Default view
    this.switchView('dashboard');
  }
};

window.addEventListener('DOMContentLoaded', () => {
  window.App.init();
});
