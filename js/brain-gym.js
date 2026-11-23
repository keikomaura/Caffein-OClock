/**
 * CaffeinO'Clock 2.0 - Brain Gym Cognitive Lab
 * 6 Full Interactive Mini-Games:
 * 1. Reaction Challenge (Visual Reflex in ms)
 * 2. Memory Match (12 Cards / 6 Pairs)
 * 3. Schulte Focus Grid (1 to 25 speed tapping)
 * 4. Stroop Test (Cognitive Interference)
 * 5. Sequence Memory (Digit span memory)
 * 6. Typing Speed Sprint (WPM Focus Sprint)
 *
 * Full performance tracking: logs every game attempt to window.DB.data.gameHistory.
 */

window.BrainGym = {
  activeGame: 'reaction',

  init() {
    this.renderGameTabs();
    this.switchGame(this.activeGame);
    this.renderPerformanceHistory();
  },

  // Record completed game attempt into DB
  logGameAttempt(gameName, score, metric, accuracy = 100) {
    const history = window.DB.get('gameHistory') || [];
    const attempt = {
      id: 'gh_' + Date.now(),
      game: gameName,
      score: score,
      metric: metric,
      accuracy: accuracy,
      timestamp: Date.now()
    };
    history.unshift(attempt);
    window.DB.set('gameHistory', history);

    // Update global stats highscore if applicable
    const stats = window.DB.get('stats') || {};
    if (metric === 'WPM' || metric === 'pts') {
      stats.miniGameHighScore = Math.max(stats.miniGameHighScore || 0, score);
      window.DB.set('stats', stats);
    }

    this.renderPerformanceHistory();
    window.AppEvents.emit('game:completed', attempt);
  },

  renderGameTabs() {
    const container = document.getElementById('brain-gym-tabs');
    if (!container) return;

    const games = [
      { id: 'reaction', name: 'Reaction Challenge', icon: '⚡' },
      { id: 'memory', name: 'Memory Match', icon: '🧠' },
      { id: 'schulte', name: 'Schulte Focus Grid', icon: '🔢' },
      { id: 'stroop', name: 'Stroop Test', icon: '🎨' },
      { id: 'sequence', name: 'Sequence Memory', icon: '🔁' },
      { id: 'typing', name: 'Typing Sprint', icon: '⌨️' }
    ];

    container.innerHTML = games.map(g => `
      <button
        onclick="window.BrainGym.switchGame('${g.id}')"
        class="brain-gym-tab-btn neo-btn px-3.5 py-1.5 rounded-full text-xs font-black border-2 border-charcoal-900 transition-all flex items-center gap-1.5 ${
          this.activeGame === g.id ? 'bg-butter-300 text-charcoal-900' : 'bg-white hover:bg-zinc-100 text-charcoal-700'
        }"
      >
        <span>${g.icon}</span>
        <span>${g.name}</span>
      </button>
    `).join('');
  },

  switchGame(gameId) {
    this.activeGame = gameId;
    this.renderGameTabs();

    if (gameId === 'reaction') this.renderReactionGame();
    else if (gameId === 'memory') this.renderMemoryGame();
    else if (gameId === 'schulte') this.renderSchulteGame();
    else if (gameId === 'stroop') this.renderStroopGame();
    else if (gameId === 'sequence') this.renderSequenceGame();
    else if (gameId === 'typing') this.renderTypingGame();
  },

  // ==========================================
  // GAME 1: REACTION CHALLENGE
  // ==========================================
  reactionState: { status: 'idle', startTime: 0, timerId: null },

  renderReactionGame() {
    const container = document.getElementById('brain-gym-screen');
    if (!container) return;

    container.innerHTML = `
      <div class="flex flex-col items-center justify-center p-6 sm:p-10 text-center space-y-6">
        <div class="max-w-md w-full">
          <div class="flex justify-between items-center text-xs font-black uppercase text-charcoal-700 mb-2">
            <span>⚡ Visual Reflex Benchmark</span>
            <span>Target: <b class="font-mono text-charcoal-900">&lt; 250 ms</b></span>
          </div>

          <div
            id="reaction-box"
            class="w-full h-64 rounded-3xl border-3 border-charcoal-900 shadow-neo-lg flex flex-col items-center justify-center cursor-pointer transition-all select-none bg-butter-200"
          >
            <span id="reaction-icon" class="text-4xl mb-2">⚡</span>
            <h3 id="reaction-title" class="text-2xl font-black text-charcoal-900">Click to Start</h3>
            <p id="reaction-sub" class="text-xs font-bold text-charcoal-700 mt-1">Wait for GREEN, then tap as fast as you can!</p>
          </div>
        </div>
        <p class="text-xs font-bold text-charcoal-600 max-w-sm">
          Reaction times below 250ms indicate peak central nervous system alertness, typically reached 30–60m after caffeine ingestion.
        </p>
      </div>
    `;

    const box = document.getElementById('reaction-box');
    box.addEventListener('click', () => this.handleReactionClick());
  },

  handleReactionClick() {
    const box = document.getElementById('reaction-box');
    const icon = document.getElementById('reaction-icon');
    const title = document.getElementById('reaction-title');
    const sub = document.getElementById('reaction-sub');

    if (this.reactionState.status === 'idle' || this.reactionState.status === 'result') {
      this.reactionState.status = 'waiting';
      box.className = 'w-full h-64 rounded-3xl border-3 border-charcoal-900 shadow-neo-lg flex flex-col items-center justify-center cursor-pointer transition-all select-none bg-rose-200';
      icon.textContent = '🛑';
      title.textContent = 'Wait for GREEN...';
      sub.textContent = 'Do not click yet!';

      const delay = Math.floor(Math.random() * 2500) + 1500;
      this.reactionState.timerId = setTimeout(() => {
        if (this.reactionState.status === 'waiting') {
          this.reactionState.status = 'ready';
          this.reactionState.startTime = performance.now();
          box.className = 'w-full h-64 rounded-3xl border-3 border-charcoal-900 shadow-neo-lg flex flex-col items-center justify-center cursor-pointer transition-all select-none bg-mint-300 animate-pulse';
          icon.textContent = '🟢';
          title.textContent = 'CLICK NOW!';
          sub.textContent = 'Tap as fast as possible!';
        }
      }, delay);
    } else if (this.reactionState.status === 'waiting') {
      clearTimeout(this.reactionState.timerId);
      this.reactionState.status = 'result';
      box.className = 'w-full h-64 rounded-3xl border-3 border-charcoal-900 shadow-neo-lg flex flex-col items-center justify-center cursor-pointer transition-all select-none bg-peachPop-200';
      icon.textContent = '⚠️';
      title.textContent = 'Too Early!';
      sub.textContent = 'Click to try again.';
    } else if (this.reactionState.status === 'ready') {
      const elapsed = Math.round(performance.now() - this.reactionState.startTime);
      this.reactionState.status = 'result';
      this.logGameAttempt('Reaction Challenge', elapsed, 'ms', 100);

      box.className = 'w-full h-64 rounded-3xl border-3 border-charcoal-900 shadow-neo-lg flex flex-col items-center justify-center cursor-pointer transition-all select-none bg-skyPop-200';
      icon.textContent = elapsed < 220 ? '🔥' : '⚡';
      title.textContent = `${elapsed} ms`;
      sub.textContent = elapsed < 220 ? 'Incredible reflexes! Click to try again.' : 'Good response! Click to try again.';
    }
  },

  // ==========================================
  // GAME 2: MEMORY MATCH
  // ==========================================
  renderMemoryGame() {
    const container = document.getElementById('brain-gym-screen');
    if (!container) return;

    const icons = ['☕', '🧠', '⚡', '🍵', '📚', '⏱️'];
    const cards = [...icons, ...icons].sort(() => Math.random() - 0.5);
    let flips = 0;
    let matchedPairs = 0;
    let firstCard = null;
    let lockBoard = false;

    container.innerHTML = `
      <div class="flex flex-col items-center p-6 max-w-lg mx-auto space-y-4">
        <div class="w-full flex justify-between items-center text-xs font-black uppercase text-charcoal-700">
          <span>🧠 Synaptic Pair Matching</span>
          <span>Flips: <b id="memory-flips" class="font-mono text-charcoal-900">0</b></span>
        </div>

        <div id="memory-grid" class="grid grid-cols-4 gap-3 w-full">
          ${cards.map((icon, idx) => `
            <div
              class="memory-card h-20 rounded-2xl bg-white border-2 border-charcoal-900 shadow-neo cursor-pointer flex items-center justify-center text-2xl font-black select-none hover:-translate-y-0.5 transition-all"
              data-icon="${icon}"
              data-index="${idx}"
            >
              <span class="card-back text-charcoal-400 font-mono text-base">?</span>
              <span class="card-front hidden">${icon}</span>
            </div>
          `).join('')}
        </div>

        <button
          onclick="window.BrainGym.renderMemoryGame()"
          class="neo-btn px-4 py-2 bg-butter-200 text-charcoal-900 font-black text-xs rounded-full border border-charcoal-900"
        >
          Reset Board
        </button>
      </div>
    `;

    const cardEls = document.querySelectorAll('.memory-card');
    cardEls.forEach(card => {
      card.addEventListener('click', () => {
        if (lockBoard || card.classList.contains('matched') || card === firstCard) return;

        // Flip card
        card.querySelector('.card-back').classList.add('hidden');
        card.querySelector('.card-front').classList.remove('hidden');
        card.classList.add('bg-butter-100');

        if (!firstCard) {
          firstCard = card;
        } else {
          flips++;
          const flipsEl = document.getElementById('memory-flips');
          if (flipsEl) flipsEl.textContent = flips;

          if (firstCard.dataset.icon === card.dataset.icon) {
            // Match!
            firstCard.classList.add('matched', 'bg-mint-200');
            card.classList.add('matched', 'bg-mint-200');
            firstCard = null;
            matchedPairs++;

            if (matchedPairs === 6) {
              this.logGameAttempt('Memory Match', flips, 'flips', 100);
              alert(`🎉 Board Cleared in ${flips} flips! Superb working memory recall.`);
            }
          } else {
            // No match
            lockBoard = true;
            setTimeout(() => {
              firstCard.querySelector('.card-back').classList.remove('hidden');
              firstCard.querySelector('.card-front').classList.add('hidden');
              firstCard.classList.remove('bg-butter-100');

              card.querySelector('.card-back').classList.remove('hidden');
              card.querySelector('.card-front').classList.add('hidden');
              card.classList.remove('bg-butter-100');

              firstCard = null;
              lockBoard = false;
            }, 800);
          }
        }
      });
    });
  },

  // ==========================================
  // GAME 3: SCHULTE FOCUS GRID (1 to 25)
  // ==========================================
  renderSchulteGame() {
    const container = document.getElementById('brain-gym-screen');
    if (!container) return;

    const numbers = Array.from({ length: 25 }, (_, i) => i + 1).sort(() => Math.random() - 0.5);
    let nextNum = 1;
    let startTime = null;

    container.innerHTML = `
      <div class="flex flex-col items-center p-6 max-w-md mx-auto space-y-4">
        <div class="w-full flex justify-between items-center text-xs font-black uppercase text-charcoal-700">
          <span>🔢 Schulte Attention Grid</span>
          <span>Find: <b id="schulte-target" class="font-mono text-charcoal-900 text-sm px-2 py-0.5 rounded-full bg-butter-300 border border-charcoal-900">1</b></span>
        </div>

        <div class="grid grid-cols-5 gap-2 w-full">
          ${numbers.map(num => `
            <button
              class="schulte-cell h-12 rounded-xl bg-white border-2 border-charcoal-900 shadow-neo font-mono font-black text-sm text-charcoal-900 hover:bg-zinc-100 active:scale-95 transition-all"
              data-num="${num}"
            >
              ${num}
            </button>
          `).join('')}
        </div>

        <p class="text-[11px] font-bold text-charcoal-600 text-center">
          Tap numbers from 1 to 25 in sequential order as quickly as your visual field can scan!
        </p>
      </div>
    `;

    const cells = document.querySelectorAll('.schulte-cell');
    cells.forEach(cell => {
      cell.addEventListener('click', () => {
        const val = parseInt(cell.dataset.num, 10);
        if (val === nextNum) {
          if (nextNum === 1) startTime = performance.now();

          cell.classList.add('bg-mint-300', 'line-through', 'opacity-60');
          cell.disabled = true;
          nextNum++;

          const targetEl = document.getElementById('schulte-target');
          if (targetEl) targetEl.textContent = nextNum <= 25 ? nextNum : 'Done!';

          if (nextNum > 25) {
            const durationSec = parseFloat(((performance.now() - startTime) / 1000).toFixed(1));
            this.logGameAttempt('Schulte Focus Grid', durationSec, 's', 100);
            alert(`⚡ Schulte Grid Completed in ${durationSec}s! Excellent visual scan speed.`);
          }
        }
      });
    });
  },

  // ==========================================
  // GAME 4: STROOP TEST (Cognitive Interference)
  // ==========================================
  renderStroopGame() {
    const container = document.getElementById('brain-gym-screen');
    if (!container) return;

    const colors = [
      { name: 'RED', hex: '#EF4444' },
      { name: 'BLUE', hex: '#3B82F6' },
      { name: 'GREEN', hex: '#10B981' },
      { name: 'YELLOW', hex: '#EAB308' },
      { name: 'PURPLE', hex: '#A855F7' }
    ];

    let currentRound = 0;
    const totalRounds = 10;
    let correctCount = 0;
    let roundStartTime = 0;
    let totalReactionTime = 0;
    let currentActualColor = null;

    container.innerHTML = `
      <div class="flex flex-col items-center p-6 max-w-md mx-auto space-y-5 text-center">
        <div class="w-full flex justify-between items-center text-xs font-black uppercase text-charcoal-700">
          <span>🎨 Stroop Interference Test</span>
          <span>Round: <b id="stroop-round" class="font-mono">1/10</b></span>
        </div>

        <p class="text-xs font-bold text-charcoal-600">
          Select the button matching the <span class="text-rose-600 font-extrabold underline">FONT COLOR</span>, not the written word!
        </p>

        <div id="stroop-display" class="h-28 w-full rounded-3xl border-3 border-charcoal-900 shadow-neo-lg flex items-center justify-center bg-white">
          <span id="stroop-word" class="text-4xl font-black tracking-widest font-mono">READY</span>
        </div>

        <div id="stroop-buttons" class="grid grid-cols-3 gap-2 w-full">
          ${colors.map(c => `
            <button
              class="stroop-btn neo-btn p-3 rounded-2xl border-2 border-charcoal-900 font-black text-xs text-charcoal-900 shadow-neo hover:-translate-y-0.5"
              style="background-color: ${c.hex}22;"
              data-name="${c.name}"
            >
              ${c.name}
            </button>
          `).join('')}
        </div>
      </div>
    `;

    const nextStroopRound = () => {
      if (currentRound >= totalRounds) {
        const avgMs = Math.round(totalReactionTime / totalRounds);
        const accuracy = Math.round((correctCount / totalRounds) * 100);
        this.logGameAttempt('Stroop Test', avgMs, 'ms', accuracy);
        alert(`🎯 Stroop Test Complete! Accuracy: ${accuracy}% • Avg Reaction: ${avgMs}ms`);
        this.renderStroopGame();
        return;
      }

      currentRound++;
      document.getElementById('stroop-round').textContent = `${currentRound}/${totalRounds}`;

      const wordColor = colors[Math.floor(Math.random() * colors.length)];
      let fontColor = colors[Math.floor(Math.random() * colors.length)];
      // High conflict probability
      currentActualColor = fontColor.name;

      const wordEl = document.getElementById('stroop-word');
      wordEl.textContent = wordColor.name;
      wordEl.style.color = fontColor.hex;

      roundStartTime = performance.now();
    };

    document.querySelectorAll('.stroop-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const chosen = btn.dataset.name;
        const reaction = performance.now() - roundStartTime;
        totalReactionTime += reaction;

        if (chosen === currentActualColor) {
          correctCount++;
        }
        nextStroopRound();
      });
    });

    nextStroopRound();
  },

  // ==========================================
  // GAME 5: SEQUENCE / NUMBER MEMORY
  // ==========================================
  renderSequenceGame() {
    const container = document.getElementById('brain-gym-screen');
    if (!container) return;

    let level = 3; // Starting sequence length
    let currentSequence = [];

    container.innerHTML = `
      <div class="flex flex-col items-center p-6 max-w-md mx-auto space-y-5 text-center">
        <div class="w-full flex justify-between items-center text-xs font-black uppercase text-charcoal-700">
          <span>🔁 Digit Span Sequence Memory</span>
          <span>Digits: <b id="seq-level" class="font-mono text-sm">3</b></span>
        </div>

        <div id="seq-screen" class="w-full h-32 rounded-3xl border-3 border-charcoal-900 shadow-neo-lg flex items-center justify-center bg-butter-100">
          <span id="seq-display-text" class="text-3xl font-black font-mono text-charcoal-900">Click to Memorize</span>
        </div>

        <div id="seq-input-area" class="hidden w-full space-y-3">
          <input
            id="seq-user-input"
            type="number"
            placeholder="Type remembered numbers..."
            class="w-full p-3 text-center text-xl font-mono font-black rounded-2xl border-2 border-charcoal-900 bg-white shadow-neo"
          />
          <button
            id="seq-submit-btn"
            class="w-full neo-btn py-2.5 bg-mint-300 text-charcoal-900 font-black rounded-full border-2 border-charcoal-900"
          >
            Submit Number
          </button>
        </div>

        <button
          id="seq-start-btn"
          class="neo-btn px-6 py-2.5 bg-butter-300 text-charcoal-900 font-black rounded-full border-2 border-charcoal-900 shadow-neo"
        >
          Start Round
        </button>
      </div>
    `;

    const startBtn = document.getElementById('seq-start-btn');
    const screenText = document.getElementById('seq-display-text');
    const inputArea = document.getElementById('seq-input-area');
    const userInput = document.getElementById('seq-user-input');
    const submitBtn = document.getElementById('seq-submit-btn');

    startBtn.addEventListener('click', () => {
      startBtn.classList.add('hidden');
      inputArea.classList.add('hidden');

      // Generate sequence
      currentSequence = Array.from({ length: level }, () => Math.floor(Math.random() * 10)).join('');
      screenText.textContent = currentSequence;

      // Show for 1.8s then prompt user
      setTimeout(() => {
        screenText.textContent = '???';
        inputArea.classList.remove('hidden');
        userInput.value = '';
        userInput.focus();
      }, 1800);
    });

    const checkSeq = () => {
      const entered = userInput.value.trim();
      if (entered === currentSequence) {
        level++;
        document.getElementById('seq-level').textContent = level;
        screenText.textContent = '✅ Correct!';
        inputArea.classList.add('hidden');
        startBtn.classList.remove('hidden');
        startBtn.textContent = `Next Level (${level} Digits)`;
      } else {
        screenText.textContent = `❌ Game Over! Reached ${level - 1} digits`;
        this.logGameAttempt('Sequence Memory', level - 1, 'digits', 100);
        inputArea.classList.add('hidden');
        startBtn.classList.remove('hidden');
        startBtn.textContent = 'Restart from 3 Digits';
        level = 3;
        document.getElementById('seq-level').textContent = level;
      }
    };

    submitBtn.addEventListener('click', checkSeq);
    userInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') checkSeq();
    });
  },

  // ==========================================
  // GAME 6: TYPING SPEED SPRINT
  // ==========================================
  renderTypingGame() {
    const container = document.getElementById('brain-gym-screen');
    if (!container) return;

    const quotes = [
      "Caffeine blocks adenosine receptors in the brain, thereby maintaining alertness and cognitive vigilance during intense study marathons.",
      "Spaced repetition algorithms like SuperMemo SM-2 systematically prevent the exponential decay of long-term memory traces.",
      "Deep focus requires eliminating multitasking, optimizing biological circadian rhythms, and maintaining disciplined hydration."
    ];

    const targetQuote = quotes[Math.floor(Math.random() * quotes.length)];
    let startTime = null;

    container.innerHTML = `
      <div class="flex flex-col items-center p-6 max-w-lg mx-auto space-y-4">
        <div class="w-full flex justify-between items-center text-xs font-black uppercase text-charcoal-700">
          <span>⌨️ Deep Focus Typing Sprint</span>
          <span>Speed: <b id="typing-wpm-live" class="font-mono text-charcoal-900">0 WPM</b></span>
        </div>

        <div class="p-4 rounded-2xl border-2 border-charcoal-900 bg-zinc-50 font-mono text-xs font-bold text-charcoal-800 leading-relaxed shadow-neo-sm">
          ${targetQuote}
        </div>

        <textarea
          id="typing-input"
          rows="3"
          placeholder="Start typing the exact quote above..."
          class="w-full p-3 font-mono text-xs font-bold rounded-2xl border-2 border-charcoal-900 bg-white shadow-neo focus:ring-0"
        ></textarea>

        <div id="typing-feedback" class="text-xs font-black text-charcoal-600">
          Tap the box and start typing to initiate the timer!
        </div>
      </div>
    `;

    const input = document.getElementById('typing-input');
    const feedback = document.getElementById('typing-feedback');
    const wpmEl = document.getElementById('typing-wpm-live');

    input.addEventListener('input', () => {
      if (!startTime) startTime = performance.now();

      const val = input.value;
      const elapsedMin = (performance.now() - startTime) / 60000;
      const wordsTyped = val.trim().split(/\s+/).filter(Boolean).length;
      const currentWpm = elapsedMin > 0 ? Math.round(wordsTyped / elapsedMin) : 0;
      wpmEl.textContent = `${currentWpm} WPM`;

      if (val === targetQuote) {
        input.disabled = true;
        this.logGameAttempt('Typing Sprint', currentWpm, 'WPM', 100);
        feedback.innerHTML = `🎉 Sprint Finished! Speed: <strong>${currentWpm} WPM</strong>. Peak cognitive processing!`;
      }
    });
  },

  // ==========================================
  // PERFORMANCE TRACKING & HISTORY TABLE
  // ==========================================
  renderPerformanceHistory() {
    const container = document.getElementById('brain-gym-history-table');
    if (!container) return;

    const history = window.DB.get('gameHistory') || [];

    if (history.length === 0) {
      container.innerHTML = `<tr><td colspan="4" class="p-4 text-center text-xs text-charcoal-500 font-bold">No game history yet. Play a game above!</td></tr>`;
      return;
    }

    container.innerHTML = history.slice(0, 6).map(h => {
      const date = new Date(h.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      return `
        <tr class="border-b border-zinc-200">
          <td class="p-2.5 text-xs font-black text-charcoal-900">${h.game}</td>
          <td class="p-2.5 text-xs font-mono font-bold text-charcoal-900">${h.score} ${h.metric}</td>
          <td class="p-2.5 text-xs font-mono font-bold text-emerald-700">${h.accuracy}%</td>
          <td class="p-2.5 text-[11px] font-mono text-charcoal-500">${date}</td>
        </tr>
      `;
    }).join('');
  }
};
