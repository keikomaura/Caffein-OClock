/**
 * CaffeinO'Clock 2.0 - Study Companion Tools & Wellness Modules
 * Features:
 * - Study Streak & Habit Tracker (daily checklist, custom habits)
 * - Personal Study Goals (daily & weekly study hour targets)
 * - Exam Countdown & Deadline Tracker (linked to priority scoring)
 * - Smart Break Suggestions (20-20-20, stretches, 4-7-8 breathing)
 * - Daily Study Journal (4-prompt academic reflection)
 */

window.StudyTools = {
  init() {
    this.renderHabits();
    this.renderGoals();
    this.renderExams();
    this.renderJournal();
    this.bindEvents();
  },

  // ==========================================
  // HABIT & STREAK TRACKER
  // ==========================================
  getHabits() {
    return window.DB.get('habits') || [];
  },

  toggleHabit(habitId) {
    const habits = this.getHabits();
    const today = new Date().toISOString().split('T')[0];
    const habit = habits.find(h => h.id === habitId);
    if (!habit) return;

    if (!habit.completedDates) habit.completedDates = [];

    const index = habit.completedDates.indexOf(today);
    if (index === -1) {
      habit.completedDates.push(today);
    } else {
      habit.completedDates.splice(index, 1);
    }

    window.DB.set('habits', habits);
    this.renderHabits();
    window.AppEvents.emit('habits:updated', habits);
  },

  addHabit(name, icon = '✨') {
    if (!name || name.trim() === '') return;
    const habits = this.getHabits();
    habits.push({
      id: 'h_' + Date.now(),
      name: name.trim(),
      icon: icon || '✨',
      completedDates: []
    });
    window.DB.set('habits', habits);
    this.renderHabits();
  },

  deleteHabit(habitId) {
    let habits = this.getHabits();
    habits = habits.filter(h => h.id !== habitId);
    window.DB.set('habits', habits);
    this.renderHabits();
  },

  renderHabits() {
    const container = document.getElementById('habits-checklist-container');
    if (!container) return;

    const habits = this.getHabits();
    const today = new Date().toISOString().split('T')[0];

    if (habits.length === 0) {
      container.innerHTML = `<p class="text-xs text-charcoal-500 font-bold">No habits added. Create a daily study routine above!</p>`;
      return;
    }

    container.innerHTML = habits.map(h => {
      const isDone = (h.completedDates || []).includes(today);
      return `
        <div class="flex items-center justify-between p-2.5 rounded-xl border border-charcoal-900 bg-white shadow-neo-sm ${isDone ? 'bg-mint-50/60' : ''}">
          <label class="flex items-center gap-2.5 cursor-pointer text-xs font-black text-charcoal-900 select-none">
            <input
              type="checkbox"
              ${isDone ? 'checked' : ''}
              onchange="window.StudyTools.toggleHabit('${h.id}')"
              class="w-4 h-4 rounded-md border-2 border-charcoal-900 text-charcoal-900 focus:ring-0 cursor-pointer"
            />
            <span class="text-base">${h.icon}</span>
            <span class="${isDone ? 'line-through text-zinc-500' : ''}">${h.name}</span>
          </label>
          <button
            onclick="window.StudyTools.deleteHabit('${h.id}')"
            class="text-xs text-zinc-400 hover:text-rose-600 p-1"
            title="Delete Habit"
          >
            ×
          </button>
        </div>
      `;
    }).join('');
  },

  // ==========================================
  // PERSONAL STUDY GOALS
  // ==========================================
  renderGoals() {
    const settings = window.DB.get('settings') || {};
    const sessions = window.DB.get('studySessions') || [];
    const today = new Date().toISOString().split('T')[0];

    const dailyTargetHours = settings.dailyStudyGoalHours || 3.5;
    const weeklyTargetHours = settings.weeklyStudyGoalHours || 20.0;

    // Calculate actual today hours
    const todayMinutes = sessions.filter(s => {
      return new Date(s.timestamp).toISOString().split('T')[0] === today;
    }).reduce((sum, s) => sum + (s.durationMinutes || 25), 0);
    const todayHours = Math.round((todayMinutes / 60) * 10) / 10;
    const dailyPct = Math.min(100, Math.round((todayHours / dailyTargetHours) * 100));

    // Calculate actual past 7 days hours
    const cutoff = Date.now() - 7 * 86400000;
    const weekMinutes = sessions.filter(s => s.timestamp >= cutoff)
      .reduce((sum, s) => sum + (s.durationMinutes || 25), 0);
    const weekHours = Math.round((weekMinutes / 60) * 10) / 10;
    const weeklyPct = Math.min(100, Math.round((weekHours / weeklyTargetHours) * 100));

    const dailyValEl = document.getElementById('goal-daily-val');
    const dailyTargetEl = document.getElementById('goal-daily-target');
    const dailyBarEl = document.getElementById('goal-daily-bar');

    const weeklyValEl = document.getElementById('goal-weekly-val');
    const weeklyTargetEl = document.getElementById('goal-weekly-target');
    const weeklyBarEl = document.getElementById('goal-weekly-bar');

    if (dailyValEl) dailyValEl.textContent = `${todayHours}h`;
    if (dailyTargetEl) dailyTargetEl.textContent = `${dailyTargetHours}h`;
    if (dailyBarEl) dailyBarEl.style.width = `${dailyPct}%`;

    if (weeklyValEl) weeklyValEl.textContent = `${weekHours}h`;
    if (weeklyTargetEl) weeklyTargetEl.textContent = `${weeklyTargetHours}h`;
    if (weeklyBarEl) weeklyBarEl.style.width = `${weeklyPct}%`;
  },

  // ==========================================
  // EXAM COUNTDOWN & DEADLINES
  // ==========================================
  getExams() {
    return window.DB.get('exams') || [];
  },

  addExam(data) {
    if (!data.name || !data.date) return;
    const exams = this.getExams();
    exams.push({
      id: 'ex_' + Date.now(),
      name: data.name.trim(),
      subjectId: data.subjectId,
      date: data.date,
      targetScore: data.targetScore || 90,
      notes: data.notes || ''
    });
    window.DB.set('exams', exams);
    this.renderExams();
  },

  deleteExam(examId) {
    let exams = this.getExams();
    exams = exams.filter(e => e.id !== examId);
    window.DB.set('exams', exams);
    this.renderExams();
  },

  renderExams() {
    const container = document.getElementById('exams-list-container');
    if (!container) return;

    const exams = this.getExams();
    const subjects = window.DB.get('subjects') || [];
    const now = new Date();
    now.setHours(0,0,0,0);

    if (exams.length === 0) {
      container.innerHTML = `<p class="text-xs text-charcoal-500 font-bold">No exams scheduled. Add major exams to prioritize related study tasks!</p>`;
      return;
    }

    container.innerHTML = exams.map(exam => {
      const examDate = new Date(exam.date);
      examDate.setHours(0,0,0,0);
      const diffDays = Math.ceil((examDate - now) / (1000 * 60 * 60 * 24));
      const subject = subjects.find(s => s.id === exam.subjectId) || { name: 'Exam', color: '#FEF08A', icon: '📝' };

      let badgeBg = 'bg-butter-200 text-charcoal-900';
      let statusText = `${diffDays} days left`;
      if (diffDays <= 0) {
        badgeBg = 'bg-rose-200 text-rose-900';
        statusText = 'TODAY!';
      } else if (diffDays <= 3) {
        badgeBg = 'bg-rose-100 text-rose-900';
        statusText = `⚡ ${diffDays} days! Urgent`;
      }

      return `
        <div class="p-3 rounded-2xl border-2 border-charcoal-900 bg-white shadow-neo-sm flex justify-between items-center">
          <div>
            <div class="flex items-center gap-2">
              <span class="text-[10px] font-black px-2 py-0.5 rounded-full border border-charcoal-900" style="background-color: ${subject.color}">
                ${subject.icon} ${subject.name}
              </span>
              <span class="text-[10px] font-black px-2 py-0.5 rounded-full border border-charcoal-900 ${badgeBg}">
                ${statusText}
              </span>
            </div>
            <h5 class="text-xs font-black text-charcoal-900 mt-1">${exam.name}</h5>
            <span class="text-[10px] text-charcoal-600 font-bold">Target: ${exam.targetScore}% • ${exam.notes || 'No extra notes'}</span>
          </div>
          <button
            onclick="window.StudyTools.deleteExam('${exam.id}')"
            class="text-xs text-zinc-400 hover:text-rose-600 p-1"
            title="Delete Exam"
          >
            🗑️
          </button>
        </div>
      `;
    }).join('');
  },

  // ==========================================
  // SMART BREAK SUGGESTIONS
  // ==========================================
  openBreakModal() {
    const modal = document.getElementById('smart-break-modal');
    if (modal) modal.classList.remove('hidden');
  },

  closeBreakModal() {
    const modal = document.getElementById('smart-break-modal');
    if (modal) modal.classList.add('hidden');
  },

  startBreathingGuide() {
    const container = document.getElementById('breathing-guide-display');
    if (!container) return;

    container.classList.remove('hidden');
    const circle = document.getElementById('breathing-circle');
    const text = document.getElementById('breathing-step-text');

    let phase = 0;
    const runCycle = () => {
      if (phase === 0) {
        text.textContent = 'Inhale slowly... (4s)';
        circle.className = 'w-32 h-32 rounded-full border-3 border-charcoal-900 bg-mint-200 transition-all duration-4000 scale-125 flex items-center justify-center font-black';
        setTimeout(() => { phase = 1; runCycle(); }, 4000);
      } else if (phase === 1) {
        text.textContent = 'Hold breath... (7s)';
        circle.className = 'w-32 h-32 rounded-full border-3 border-charcoal-900 bg-butter-200 transition-all duration-7000 scale-125 flex items-center justify-center font-black';
        setTimeout(() => { phase = 2; runCycle(); }, 7000);
      } else {
        text.textContent = 'Exhale completely... (8s)';
        circle.className = 'w-32 h-32 rounded-full border-3 border-charcoal-900 bg-skyPop-200 transition-all duration-8000 scale-75 flex items-center justify-center font-black';
        setTimeout(() => { phase = 0; runCycle(); }, 8000);
      }
    };
    runCycle();
  },

  // ==========================================
  // DAILY STUDY JOURNAL
  // ==========================================
  getTodayJournal() {
    const entries = window.DB.get('journalEntries') || [];
    const today = new Date().toISOString().split('T')[0];
    return entries.find(e => e.date === today) || null;
  },

  saveJournal() {
    const studied = document.getElementById('journal-studied-input').value;
    const understood = document.getElementById('journal-understood-input').value;
    const difficult = document.getElementById('journal-difficult-input').value;
    const reviewTomorrow = document.getElementById('journal-review-input').value;
    const today = new Date().toISOString().split('T')[0];

    let entries = window.DB.get('journalEntries') || [];
    const existingIndex = entries.findIndex(e => e.date === today);

    const newEntry = {
      id: existingIndex !== -1 ? entries[existingIndex].id : 'j_' + Date.now(),
      date: today,
      studied: studied.trim(),
      understood: understood.trim(),
      difficult: difficult.trim(),
      reviewTomorrow: reviewTomorrow.trim()
    };

    if (existingIndex !== -1) {
      entries[existingIndex] = newEntry;
    } else {
      entries.unshift(newEntry);
    }

    window.DB.set('journalEntries', entries);
    const feedback = document.getElementById('journal-feedback');
    if (feedback) {
      feedback.textContent = '✅ Daily study reflection saved!';
      feedback.className = 'text-xs font-bold text-emerald-800 bg-mint-100 p-2 rounded-xl border border-charcoal-900';
      feedback.classList.remove('hidden');
      setTimeout(() => feedback.classList.add('hidden'), 3500);
    }
  },

  renderJournal() {
    const todayEntry = this.getTodayJournal();
    if (!todayEntry) return;

    const studiedEl = document.getElementById('journal-studied-input');
    const understoodEl = document.getElementById('journal-understood-input');
    const difficultEl = document.getElementById('journal-difficult-input');
    const reviewEl = document.getElementById('journal-review-input');

    if (studiedEl && todayEntry.studied) studiedEl.value = todayEntry.studied;
    if (understoodEl && todayEntry.understood) understoodEl.value = todayEntry.understood;
    if (difficultEl && todayEntry.difficult) difficultEl.value = todayEntry.difficult;
    if (reviewEl && todayEntry.reviewTomorrow) reviewEl.value = todayEntry.reviewTomorrow;
  },

  bindEvents() {
    const saveJournalBtn = document.getElementById('save-journal-btn');
    if (saveJournalBtn) {
      saveJournalBtn.addEventListener('click', () => this.saveJournal());
    }

    const addHabitBtn = document.getElementById('add-habit-btn');
    const habitInput = document.getElementById('new-habit-input');
    if (addHabitBtn && habitInput) {
      addHabitBtn.addEventListener('click', () => {
        this.addHabit(habitInput.value);
        habitInput.value = '';
      });
      habitInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.addHabit(habitInput.value);
          habitInput.value = '';
        }
      });
    }

    const addExamBtn = document.getElementById('add-exam-btn');
    if (addExamBtn) {
      addExamBtn.addEventListener('click', () => {
        const name = document.getElementById('new-exam-name').value;
        const date = document.getElementById('new-exam-date').value;
        const subjectId = document.getElementById('new-exam-subject').value;
        const score = document.getElementById('new-exam-score').value;
        const notes = document.getElementById('new-exam-notes').value;

        if (name && date) {
          this.addExam({ name, date, subjectId, targetScore: parseInt(score, 10), notes });
          document.getElementById('new-exam-name').value = '';
        }
      });
    }
  }
};
