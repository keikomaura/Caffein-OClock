/**
 * CaffeinO'Clock 2.0 - Main Application Controller
 * Handles SPA navigation, UI rendering across 7 views, Pomodoro clock, audio, and themes.
 */

window.App = {
  currentView: 'dashboard',
  timerSecondsLeft: 25 * 60,
  timerInterval: null,
  isTimerRunning: false,

  // Audio Context
  audioCtx: null,
  getAudioContext() {
    if (!this.audioCtx) {
      this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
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

      gain.gain.setValueAtTime(0.28, now);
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
  // BROWN NOISE WEB AUDIO SYNTHESIZER
  // ==========================================
  brownNoiseSource: null,
  brownGainNode: null,
  isBrownNoisePlaying: false,

  toggleBrownNoise() {
    const toggleBtn = document.getElementById('brown-noise-toggle-btn');
    const noiseDot = document.getElementById('noise-dot');
    const noiseText = document.getElementById('noise-btn-text');
    const volumeSlider = document.getElementById('noise-volume-slider');

    if (!this.isBrownNoisePlaying) {
      const ctx = this.getAudioContext();
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let lastOut = 0.0;

      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + (0.02 * white)) / 1.02;
        lastOut = output[i];
        output[i] *= 3.5;
      }

      this.brownNoiseSource = ctx.createBufferSource();
      this.brownNoiseSource.buffer = noiseBuffer;
      this.brownNoiseSource.loop = true;

      this.brownGainNode = ctx.createGain();
      this.brownGainNode.gain.setValueAtTime(parseFloat(volumeSlider ? volumeSlider.value : 0.3), ctx.currentTime);

      this.brownNoiseSource.connect(this.brownGainNode);
      this.brownGainNode.connect(ctx.destination);
      this.brownNoiseSource.start(0);

      this.isBrownNoisePlaying = true;
      if (toggleBtn) toggleBtn.className = 'neo-btn px-2.5 py-0.5 rounded-full text-[11px] font-black bg-butter-300 text-charcoal-900 transition-all flex items-center gap-1';
      if (noiseDot) noiseDot.className = 'w-1.5 h-1.5 rounded-full bg-charcoal-900 animate-ping';
      if (noiseText) noiseText.textContent = 'ON';
    } else {
      if (this.brownNoiseSource) {
        this.brownNoiseSource.stop();
        this.brownNoiseSource.disconnect();
        this.brownNoiseSource = null;
      }
      this.isBrownNoisePlaying = false;
      if (toggleBtn) toggleBtn.className = 'neo-btn px-2.5 py-0.5 rounded-full text-[11px] font-black bg-white text-charcoal-900 transition-all flex items-center gap-1';
      if (noiseDot) noiseDot.className = 'w-1.5 h-1.5 rounded-full bg-zinc-400';
      if (noiseText) noiseText.textContent = 'OFF';
    }
  },

  // ==========================================
  // SPA NAVIGATION SWITCHER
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
        btn.className = 'nav-tab-btn neo-btn px-3.5 py-1.5 rounded-full text-xs font-black bg-butter-300 text-charcoal-900 transition-all flex items-center gap-1.5';
      } else {
        btn.className = 'nav-tab-btn neo-btn px-3.5 py-1.5 rounded-full text-xs font-black bg-white hover:bg-zinc-100 text-charcoal-900 transition-all flex items-center gap-1.5';
      }
    });

    // Re-render view specific charts/data
    if (viewName === 'dashboard') {
      this.renderDashboard();
    } else if (viewName === 'caffeine') {
      this.renderCaffeineView();
    } else if (viewName === 'planner') {
      this.renderPlannerView();
    } else if (viewName === 'learning') {
      this.renderLearningView();
    } else if (viewName === 'brain-gym') {
      window.BrainGym.init();
    } else if (viewName === 'wellness') {
      this.renderWellnessView();
    }
  },

  // ==========================================
  // VIEW RENDERERS
  // ==========================================
  renderDashboard() {
    // Focus Score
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

    // Active caffeine
    const activeMg = window.CaffeineModel ? window.CaffeineModel.calculateActiveCaffeine() : 0;
    const activeEl = document.getElementById('dash-active-caffeine');
    if (activeEl) activeEl.textContent = `${activeMg} mg`;

    // Pinned task
    const tasks = window.DB.get('tasks') || [];
    const pinned = tasks.find(t => t.pinned) || tasks[0];
    const pinnedEl = document.getElementById('dash-pinned-task');
    if (pinnedEl) {
      pinnedEl.textContent = pinned ? `🎯 ${pinned.title}` : 'No active task pinned. Choose one in the Study Planner!';
    }

    // Streak
    const stats = window.DB.get('stats') || {};
    const streakEl = document.getElementById('dash-streak-count');
    if (streakEl) streakEl.textContent = `${stats.streakDays || 1} Days`;
  },

  renderCaffeineView() {
    if (!window.CaffeineModel) return;
    const totalMg = window.CaffeineModel.getTodayTotalMg();
    const activeMg = window.CaffeineModel.calculateActiveCaffeine();

    const countEl = document.getElementById('caffeine-counter');
    if (countEl) countEl.textContent = totalMg;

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

    // Safe Sleep
    const sleep = window.CaffeineModel.calculateSafeSleepTime();
    const sleepEl = document.getElementById('safe-sleep-display');
    if (sleepEl) sleepEl.innerHTML = `<span class="w-2.5 h-2.5 rounded-full ${sleep.safe ? 'bg-emerald-500' : 'bg-amber-500'} border border-charcoal-900"></span><span>${sleep.text}</span>`;

    // Render Chart.js
    this.renderCaffeineChart();
    this.renderDrinksTimeline();
  },

  caffeineChartInstance: null,
  renderCaffeineChart() {
    const canvas = document.getElementById('caffeineChart');
    if (!canvas || !window.CaffeineModel) return;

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
      this.caffeineChartInstance = new Chart(ctx, {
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

  // 25m Absorption Countdown
  kickinInterval: null,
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

  // Planner View
  renderPlannerView() {
    const tasks = window.DB.get('tasks') || [];
    const subjects = window.DB.get('subjects') || [];
    const list = document.getElementById('planner-task-list');

    if (list) {
      list.innerHTML = tasks.map(task => {
        const sub = subjects.find(s => s.id === task.subjectId) || { name: 'General', color: '#FEF08A' };
        const score = window.StudyPlanner ? window.StudyPlanner.calculatePriorityScore(task) : 50;
        return `
          <div class="p-3.5 rounded-2xl bg-white border-2 border-charcoal-900 shadow-neo flex items-center justify-between gap-3">
            <div class="flex items-center gap-3">
              <input
                type="checkbox"
                ${task.completed ? 'checked' : ''}
                onchange="window.App.toggleTaskComplete('${task.id}')"
                class="w-5 h-5 rounded accent-emerald-500 cursor-pointer border-2 border-charcoal-900"
              />
              <div>
                <div class="flex items-center gap-2">
                  <span class="font-black text-sm text-charcoal-900 ${task.completed ? 'line-through text-charcoal-400' : ''}">${task.title}</span>
                  <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full border border-charcoal-900" style="background-color: ${sub.color}">${sub.name}</span>
                </div>
                <div class="flex items-center gap-3 text-xs text-charcoal-600 font-semibold mt-1">
                  <span>⏱️ ${task.duration} mins</span>
                  <span>📅 Due: ${task.deadline || 'No deadline'}</span>
                  <span>Priority: <b class="font-mono text-amber-600 font-black">${score}</b></span>
                </div>
              </div>
            </div>
            <div class="flex items-center gap-2">
              <button
                onclick="window.App.pinTask('${task.id}')"
                class="neo-btn px-3 py-1 rounded-full text-xs font-black ${task.pinned ? 'bg-butter-300 text-charcoal-900' : 'bg-white text-charcoal-700'}"
              >
                ${task.pinned ? '★ Pinned' : 'Pin'}
              </button>
              <button
                onclick="window.App.deleteTask('${task.id}')"
                class="w-7 h-7 rounded-full border border-charcoal-900 bg-white hover:bg-rose-100 flex items-center justify-center font-black text-xs shadow-neo-sm"
              >
                ×
              </button>
            </div>
          </div>
        `;
      }).join('');
    }
  },

  toggleTaskComplete(id) {
    const tasks = window.DB.get('tasks') || [];
    const t = tasks.find(x => x.id === id);
    if (t) t.completed = !t.completed;
    window.DB.set('tasks', tasks);
    this.renderPlannerView();
    this.renderDashboard();
  },

  pinTask(id) {
    const tasks = window.DB.get('tasks') || [];
    tasks.forEach(t => t.pinned = (t.id === id ? !t.pinned : false));
    window.DB.set('tasks', tasks);
    this.renderPlannerView();
    this.renderDashboard();
  },

  deleteTask(id) {
    let tasks = window.DB.get('tasks') || [];
    tasks = tasks.filter(t => t.id !== id);
    window.DB.set('tasks', tasks);
    this.renderPlannerView();
    this.renderDashboard();
  },

  generateTimetableUI() {
    if (!window.StudyPlanner) return;
    const plan = window.StudyPlanner.generateTimetable();
    const container = document.getElementById('planner-timetable-container');
    if (!container) return;

    if (plan.length === 0) {
      container.innerHTML = `<p class="text-xs text-charcoal-600 font-bold p-4">All tasks are completed! Enjoy your rest.</p>`;
      return;
    }

    container.innerHTML = plan.map((slot, i) => `
      <div class="p-3 rounded-2xl bg-white border-2 border-charcoal-900 shadow-neo-sm flex items-center justify-between">
        <div class="flex items-center gap-3">
          <span class="w-7 h-7 rounded-full bg-butter-200 border border-charcoal-900 flex items-center justify-center font-mono font-black text-xs">${i + 1}</span>
          <div>
            <span class="font-black text-xs text-charcoal-900">${slot.title}</span>
            <div class="text-[11px] text-charcoal-600 font-bold">${slot.startTime} – ${slot.endTime} (${slot.durationMinutes}m)</div>
          </div>
        </div>
        <button
          onclick="window.App.pinTask('${slot.taskId}'); window.App.switchView('caffeine');"
          class="neo-btn px-3 py-1 rounded-full text-[11px] font-black bg-mint-200 text-charcoal-900"
        >
          Focus Now ⏱️
        </button>
      </div>
    `).join('');
  },

  // Learning View
  currentFlashcardIdx: 0,
  renderLearningView() {
    const cards = window.DB.get('flashcards') || [];
    const card = cards[this.currentFlashcardIdx] || null;

    const cardBox = document.getElementById('flashcard-display-box');
    if (cardBox && card) {
      cardBox.innerHTML = `
        <div class="w-full text-left">
          <div class="flex justify-between items-center text-xs font-black uppercase text-charcoal-600 mb-2">
            <span>Topic: <b>${card.topic}</b></span>
            <span>Mastery: <b class="font-mono text-emerald-700">${card.mastery || 50}%</b></span>
          </div>
          <div class="min-h-[140px] flex items-center justify-center p-4 bg-[#FAF8F5] rounded-2xl border-2 border-charcoal-900 text-center text-sm font-black text-charcoal-900 select-none">
            <span id="flashcard-text">${card.question}</span>
          </div>
        </div>
      `;
    }

    // Mastery Analytics
    if (window.LearningEngine) {
      const { metrics, recommendedTopic } = window.LearningEngine.calculateMasteryMetrics();
      const recEl = document.getElementById('weak-topic-recommendation');
      if (recEl && recommendedTopic) {
        recEl.innerHTML = `⚠️ <b>Recommended Review:</b> Focus on <u>${recommendedTopic.topic}</u> (Current mastery: ${recommendedTopic.masteryPct}%).`;
      }
    }
  },

  flipCurrentCard() {
    const cards = window.DB.get('flashcards') || [];
    const card = cards[this.currentFlashcardIdx];
    const textEl = document.getElementById('flashcard-text');
    if (textEl && card) {
      if (textEl.textContent === card.question) {
        textEl.textContent = card.answer;
        textEl.classList.add('text-indigo-900');
      } else {
        textEl.textContent = card.question;
        textEl.classList.remove('text-indigo-900');
      }
    }
  },

  rateCurrentCard(quality) {
    const cards = window.DB.get('flashcards') || [];
    const card = cards[this.currentFlashcardIdx];
    if (card && window.LearningEngine) {
      window.LearningEngine.rateFlashcard(card.id, quality);
      this.currentFlashcardIdx = (this.currentFlashcardIdx + 1) % cards.length;
      this.renderLearningView();
    }
  },

  // Wellness View
  renderWellnessView() {
    const persona = window.WellnessEngine.getStudyPersona();
    const personaEl = document.getElementById('wrapped-persona-display');
    if (personaEl) {
      personaEl.innerHTML = `
        <div class="text-4xl mb-2">${persona.badge}</div>
        <h4 class="text-xl font-black text-charcoal-900">${persona.title}</h4>
        <p class="text-xs text-charcoal-700 font-semibold mt-1">${persona.tagline}</p>
      `;
    }
  },

  init() {
    // Setup Top Clock
    const updateTime = () => {
      const now = new Date();
      const el = document.getElementById('top-date-time');
      if (el) el.textContent = `${now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })} • ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    };
    setInterval(updateTime, 1000);
    updateTime();

    // Setup Nav Buttons
    document.querySelectorAll('.nav-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const view = btn.getAttribute('data-view');
        this.switchView(view);
      });
    });

    // Default view
    this.switchView('dashboard');
  }
};

window.addEventListener('DOMContentLoaded', () => {
  window.App.init();
});
