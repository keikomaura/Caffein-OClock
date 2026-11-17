/**
 * CaffeinO'Clock 2.0 - Brain Gym Cognitive Mini-Games
 * Includes: Memory Match, Reaction Challenge, Speed Quiz, Word Recall, and Focus Grid.
 */

window.BrainGym = {
  activeGame: 'reaction',
  stats: {
    reactionBestMs: 240,
    memoryBestTime: 28,
    speedQuizHigh: 120,
    recallBestLevel: 6,
    gridBestSeconds: 14.5
  },

  init() {
    this.renderReactionGame();
  },

  // ==========================================
  // GAME 1: REACTION CHALLENGE
  // ==========================================
  reactionState: {
    status: 'idle', // 'idle' | 'waiting' | 'ready' | 'result'
    startTime: 0,
    timerId: null
  },

  renderReactionGame() {
    const container = document.getElementById('brain-gym-screen');
    if (!container) return;

    container.innerHTML = `
      <div class="flex flex-col items-center justify-center p-6 sm:p-10 text-center space-y-6">
        <div class="max-w-md w-full">
          <div class="flex justify-between items-center text-xs font-black uppercase text-charcoal-700 mb-2">
            <span>⚡ Visual Reflex Benchmark</span>
            <span>Best: <b id="reaction-best-display" class="font-mono text-charcoal-900">${this.stats.reactionBestMs} ms</b></span>
          </div>

          <!-- Tactile Neo-Brutalist Reaction Box -->
          <div
            id="reaction-box"
            class="w-full h-64 rounded-3xl border-3 border-charcoal-900 shadow-neo-lg flex flex-col items-center justify-center cursor-pointer transition-all select-none bg-butter-200"
          >
            <span id="reaction-icon" class="text-4xl mb-2">⚡</span>
            <h3 id="reaction-title" class="text-2xl font-black text-charcoal-900">Click to Start</h3>
            <p id="reaction-sub" class="text-xs font-bold text-charcoal-700 mt-1">Wait for GREEN, then click as fast as you can!</p>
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
      // Start waiting
      this.reactionState.status = 'waiting';
      box.className = 'w-full h-64 rounded-3xl border-3 border-charcoal-900 shadow-neo-lg flex flex-col items-center justify-center cursor-pointer transition-all select-none bg-rose-200';
      icon.textContent = '🛑';
      title.textContent = 'Wait for GREEN...';
      sub.textContent = 'Do not click yet!';

      const delay = Math.floor(Math.random() * 2500) + 1500; // 1.5s - 4s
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
      // Clicked too early!
      clearTimeout(this.reactionState.timerId);
      this.reactionState.status = 'result';
      box.className = 'w-full h-64 rounded-3xl border-3 border-charcoal-900 shadow-neo-lg flex flex-col items-center justify-center cursor-pointer transition-all select-none bg-peachPop-200';
      icon.textContent = '⚠️';
      title.textContent = 'Too Early!';
      sub.textContent = 'Click to try again.';
    } else if (this.reactionState.status === 'ready') {
      // Success!
      const elapsed = Math.round(performance.now() - this.reactionState.startTime);
      this.reactionState.status = 'result';

      if (elapsed < this.stats.reactionBestMs) {
        this.stats.reactionBestMs = elapsed;
      }

      box.className = 'w-full h-64 rounded-3xl border-3 border-charcoal-900 shadow-neo-lg flex flex-col items-center justify-center cursor-pointer transition-all select-none bg-skyPop-200';
      icon.textContent = elapsed < 220 ? '🔥' : '⚡';
      title.textContent = `${elapsed} ms`;
      sub.textContent = elapsed < 220 ? 'Incredible reflexes! Click to try again.' : 'Good response! Click to try again.';
      document.getElementById('reaction-best-display').textContent = `${this.stats.reactionBestMs} ms`;
    }
  },

  // ==========================================
  // GAME 2: MEMORY MATCH (6 PAIRS)
  // ==========================================
  renderMemoryGame() {
    const container = document.getElementById('brain-gym-screen');
    if (!container) return;

    const icons = ['☕', '🧠', '⚡', '🍵', '📚', '⏱️'];
    const cards = [...icons, ...icons].sort(() => Math.random() - 0.5);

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
          class="neo-btn px-4 py-2 bg-butter-200 text-charcoal-900 font-black text-xs rounded-full"
        >
          Reset Board
        </button>
      </div>
    `;

    let flipped = [];
    let matched = 0;
    let flips = 0;

    document.querySelectorAll('.memory-card').forEach(card => {
      card.addEventListener('click', () => {
        if (flipped.length >= 2 || card.classList.contains('matched') || flipped.includes(card)) return;

        // Flip card
        card.querySelector('.card-back').classList.add('hidden');
        card.querySelector('.card-front').classList.remove('hidden');
        card.classList.add('bg-butter-100');
        flipped.push(card);
        flips++;
        document.getElementById('memory-flips').textContent = flips;

        if (flipped.length === 2) {
          const [c1, c2] = flipped;
          if (c1.dataset.icon === c2.dataset.icon) {
            c1.classList.add('matched', 'bg-mint-200');
            c2.classList.add('matched', 'bg-mint-200');
            matched += 2;
            flipped = [];
            if (matched === cards.length) {
              setTimeout(() => alert(`🎉 Perfect Recall! Completed in ${flips} flips!`), 300);
            }
          } else {
            setTimeout(() => {
              c1.querySelector('.card-back').classList.remove('hidden');
              c1.querySelector('.card-front').classList.add('hidden');
              c2.querySelector('.card-back').classList.remove('hidden');
              c2.querySelector('.card-front').classList.add('hidden');
              c1.classList.remove('bg-butter-100');
              c2.classList.remove('bg-butter-100');
              flipped = [];
            }, 750);
          }
        }
      });
    });
  },

  // ==========================================
  // GAME 3: FOCUS GRID (SCHULTE TABLE 1-16)
  // ==========================================
  renderFocusGrid() {
    const container = document.getElementById('brain-gym-screen');
    if (!container) return;

    const numbers = Array.from({ length: 16 }, (_, i) => i + 1).sort(() => Math.random() - 0.5);

    container.innerHTML = `
      <div class="flex flex-col items-center p-6 max-w-md mx-auto space-y-4">
        <div class="w-full flex justify-between items-center text-xs font-black uppercase text-charcoal-700">
          <span>🎯 Schulte Visual Grid</span>
          <span>Next Number: <b id="grid-next-target" class="font-mono text-base text-amber-600 font-black">1</b></span>
        </div>

        <div id="schulte-grid" class="grid grid-cols-4 gap-2.5 w-full">
          ${numbers.map(num => `
            <button
              type="button"
              data-num="${num}"
              class="schulte-tile h-16 rounded-2xl bg-white border-2 border-charcoal-900 shadow-neo font-mono text-xl font-black text-charcoal-900 hover:bg-butter-100 active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all"
            >
              ${num}
            </button>
          `).join('')}
        </div>

        <p class="text-[11px] font-bold text-charcoal-600 text-center">
          Click numbers from 1 to 16 in order as fast as possible without moving your eyes away from the center!
        </p>
      </div>
    `;

    let expected = 1;
    let startTime = performance.now();

    document.querySelectorAll('.schulte-tile').forEach(tile => {
      tile.addEventListener('click', () => {
        const num = parseInt(tile.dataset.num, 10);
        if (num === expected) {
          tile.classList.add('bg-mint-200', 'opacity-40');
          tile.disabled = true;
          expected++;
          const targetEl = document.getElementById('grid-next-target');
          if (targetEl) targetEl.textContent = expected <= 16 ? expected : 'Done! 🎉';

          if (expected > 16) {
            const timeTaken = ((performance.now() - startTime) / 1000).toFixed(1);
            setTimeout(() => alert(`⚡ Focus Grid Cleared in ${timeTaken} seconds! Outstanding peripheral awareness!`), 200);
          }
        } else {
          tile.classList.add('bg-rose-200');
          setTimeout(() => tile.classList.remove('bg-rose-200'), 250);
        }
      });
    });
  }
};
