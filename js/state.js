/**
 * CaffeinO'Clock 2.0 - Global State & Data Store
 * Handles persistence, demo data, export/import, theme, and language toggles.
 */

const STORAGE_PREFIX = 'caffeinoclock_';

// Global Event Emitter
window.AppEvents = {
  events: {},
  on(event, listener) {
    if (!this.events[event]) this.events[event] = [];
    this.events[event].push(listener);
  },
  emit(event, data) {
    if (this.events[event]) {
      this.events[event].forEach(fn => fn(data));
    }
  }
};

// Initial Demo Dataset
const DEMO_DATA = {
  settings: {
    theme: 'light', // 'light' | 'dark'
    lang: 'en', // 'en' | 'id'
    caffeineHalfLife: 5.0, // hours
    studyHoursStart: '08:00',
    studyHoursEnd: '21:00',
    apiKey: '',
    aiProvider: 'simulated' // 'simulated' | 'openai' | 'gemini'
  },
  caffeineLogs: [
    { id: 'c1', name: 'Espresso / Americano', mg: 100, time: '08:15 AM', timestamp: Date.now() - 3.5 * 3600 * 1000 },
    { id: 'c2', name: 'Matcha Latte', mg: 60, time: '11:30 AM', timestamp: Date.now() - 0.8 * 3600 * 1000 }
  ],
  subjects: [
    { id: 'sub_cs', name: 'Computer Science', code: 'CS201', color: '#38BDF8', icon: '💻' },
    { id: 'sub_math', name: 'Calculus & Linear Alg', code: 'MATH105', color: '#FACC15', icon: '📐' },
    { id: 'sub_bio', name: 'Cognitive Neuroscience', code: 'NEURO310', color: '#4ADE80', icon: '🧠' },
    { id: 'sub_lit', name: 'World Literature', code: 'LIT120', color: '#C084FC', icon: '📚' }
  ],
  tasks: [
    { id: 't1', title: 'Implement Binary Search Tree in Python', subjectId: 'sub_cs', deadline: new Date(Date.now() + 2 * 86400000).toISOString().split('T')[0], duration: 45, importance: 5, difficulty: 4, completed: false, pinned: true },
    { id: 't2', title: 'Calculus Problem Set #4: Integration by Parts', subjectId: 'sub_math', deadline: new Date(Date.now() + 1 * 86400000).toISOString().split('T')[0], duration: 60, importance: 4, difficulty: 5, completed: false, pinned: false },
    { id: 't3', title: 'Neurotransmitters Review for Midterm', subjectId: 'sub_bio', deadline: new Date(Date.now() + 4 * 86400000).toISOString().split('T')[0], duration: 30, importance: 4, difficulty: 3, completed: true, pinned: false },
    { id: 't4', title: 'Draft Essay Outline on Magical Realism', subjectId: 'sub_lit', deadline: new Date(Date.now() + 5 * 86400000).toISOString().split('T')[0], duration: 35, importance: 3, difficulty: 2, completed: false, pinned: false }
  ],
  flashcards: [
    { id: 'fc1', subjectId: 'sub_bio', topic: 'Adenosine & Caffeine', question: 'How does caffeine chemically prevent drowsiness?', answer: 'Caffeine is an antagonist that binds to adenosine receptors (A1 and A2A) without activating them, competitively blocking adenosine from signaling fatigue to the brain.', repetitions: 3, interval: 6, easinessFactor: 2.6, nextReviewDate: new Date().toISOString().split('T')[0], mastery: 85 },
    { id: 'fc2', subjectId: 'sub_bio', topic: 'Synaptic Plasticity', question: 'What is Long-Term Potentiation (LTP)?', answer: 'A persistent strengthening of synapses based on recent patterns of activity, forming the cellular basis of learning and memory formation.', repetitions: 2, interval: 3, easinessFactor: 2.5, nextReviewDate: new Date().toISOString().split('T')[0], mastery: 70 },
    { id: 'fc3', subjectId: 'sub_cs', topic: 'Data Structures', question: 'What is the average time complexity of searching a balanced BST?', answer: 'O(log n) because the search space halves at every level of the tree.', repetitions: 4, interval: 10, easinessFactor: 2.7, nextReviewDate: new Date().toISOString().split('T')[0], mastery: 95 },
    { id: 'fc4', subjectId: 'sub_math', topic: 'Calculus', question: 'What is the formula for Integration by Parts?', answer: '∫ u dv = u·v - ∫ v du (derived from the product rule of differentiation).', repetitions: 1, interval: 1, easinessFactor: 2.3, nextReviewDate: new Date().toISOString().split('T')[0], mastery: 45 }
  ],
  quizzes: [
    {
      id: 'q1',
      subjectId: 'sub_bio',
      title: 'Caffeine Pharmacokinetics & Neurochemistry',
      difficulty: 'Medium',
      questions: [
        {
          id: 'qq1',
          type: 'mcq',
          question: 'What is the average elimination half-life of caffeine in a healthy adult?',
          options: ['1–2 hours', '4–6 hours', '12–14 hours', '24 hours'],
          answerIndex: 1,
          explanation: 'In healthy adults, caffeine elimination half-life typically ranges from 4 to 6 hours (standard baseline ~5.0 hours).'
        },
        {
          id: 'qq2',
          type: 'tf',
          question: 'Caffeine directly increases physical adenosine levels in the blood.',
          options: ['True', 'False'],
          answerIndex: 1,
          explanation: 'False. Caffeine does not reduce or increase adenosine molecules; it blocks adenosine receptors so the brain cannot detect them.'
        },
        {
          id: 'qq3',
          type: 'mcq',
          question: 'What active ingredient in Matcha helps smooth out caffeine jitteriness?',
          options: ['Theobromine', 'L-Theanine', 'Chlorogenic Acid', 'Taurine'],
          answerIndex: 1,
          explanation: 'L-Theanine is an amino acid in green tea that promotes alpha brain waves, creating relaxed alertness without the spike-crash.'
        }
      ]
    }
  ],
  wellness: {
    waterMl: 1250,
    waterTarget: 2250,
    checkIns: [
      { date: new Date().toISOString().split('T')[0], sleepHours: 7.5, sleepQuality: 4, mood: 4, energy: 4, stress: 2, notes: 'Felt very alert after morning coffee.' },
      { date: new Date(Date.now() - 86400000).toISOString().split('T')[0], sleepHours: 6.0, sleepQuality: 3, mood: 3, energy: 3, stress: 4, notes: 'Studied late; mild caffeine jitter.' }
    ]
  },
  stats: {
    sessionsCompleted: 4,
    totalStudyMinutes: 100,
    streakDays: 5,
    lastActiveDate: new Date().toISOString().split('T')[0],
    miniGameHighScore: 840,
    badges: ['caffeine_novice', 'deep_diver', 'hydration_hero']
  },
  scratchpad: "🧠 Today's formulas to memorize:\n- ∫ u dv = u·v - ∫ v du\n- Caffeine half-life: C(t) = C0 * (0.5)^(t/5)\n- Meeting with study group at 4:30 PM!"
};

// State Store Class
class DataStore {
  constructor() {
    this.data = this.loadAll();
  }

  loadAll() {
    try {
      const raw = localStorage.getItem(STORAGE_PREFIX + 'state');
      if (raw) {
        const parsed = JSON.parse(raw);
        // Deep merge with DEMO_DATA to ensure any new schema fields exist
        return { ...DEMO_DATA, ...parsed, settings: { ...DEMO_DATA.settings, ...(parsed.settings || {}) } };
      }
    } catch (e) {
      console.warn('Failed to load local storage state:', e);
    }
    this.saveAll(DEMO_DATA);
    return JSON.parse(JSON.stringify(DEMO_DATA));
  }

  saveAll(data = null) {
    if (data) this.data = data;
    try {
      localStorage.setItem(STORAGE_PREFIX + 'state', JSON.stringify(this.data));
      window.AppEvents.emit('state:updated', this.data);
    } catch (e) {
      console.error('Failed to save to localStorage:', e);
    }
  }

  get(key) {
    return this.data[key];
  }

  set(key, val) {
    this.data[key] = val;
    this.saveAll();
  }

  loadDemo() {
    this.data = JSON.parse(JSON.stringify(DEMO_DATA));
    this.saveAll();
    window.location.reload();
  }

  resetAll() {
    this.data = {
      settings: { ...DEMO_DATA.settings },
      caffeineLogs: [],
      subjects: [...DEMO_DATA.subjects],
      tasks: [],
      flashcards: [],
      quizzes: [],
      wellness: { waterMl: 0, waterTarget: 2000, checkIns: [] },
      stats: { sessionsCompleted: 0, totalStudyMinutes: 0, streakDays: 1, lastActiveDate: new Date().toISOString().split('T')[0], miniGameHighScore: 0, badges: [] },
      scratchpad: ''
    };
    this.saveAll();
    window.location.reload();
  }

  exportJSON() {
    const jsonStr = JSON.stringify(this.data, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `caffeinoclock_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  importJSON(jsonString) {
    try {
      const parsed = JSON.parse(jsonString);
      if (parsed.settings && parsed.caffeineLogs !== undefined) {
        this.data = { ...DEMO_DATA, ...parsed };
        this.saveAll();
        return true;
      }
    } catch (e) {
      console.error('Invalid JSON import:', e);
    }
    return false;
  }
}

window.DB = new DataStore();
