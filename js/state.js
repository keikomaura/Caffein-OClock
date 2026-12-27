/**
 * CaffeinO'Clock 2.0 - Global State & Data Store
 * Handles persistence, migration, demo data, export/import, theme, and language toggles.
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
      this.events[event].forEach(fn => {
        try { fn(data); } catch (e) { console.error('Event listener error:', e); }
      });
    }
  }
};

const TODAY_DATE = new Date().toISOString().split('T')[0];

// Initial Demo Dataset
const DEMO_DATA = {
  settings: {
    theme: 'light', // 'light' | 'dark'
    lang: 'en', // 'en' | 'id'
    caffeineHalfLife: 5.0, // hours
    studyHoursStart: '08:00',
    studyHoursEnd: '21:00',
    apiKey: '',
    apiEndpoint: '',
    aiProvider: 'gemini', // 'local' | 'endpoint' | 'openai' | 'gemini'
    geminiModel: 'gemini-3.8-flash',
    dailyWaterGoal: 2500, // ml
    dailyStudyGoalHours: 3.5,
    weeklyStudyGoalHours: 20.0,
    savedSpotifyUrl: 'https://open.spotify.com/playlist/37i9dQZF1DWZeKCadgRdKQ'
  },
  caffeineLogs: [
    { id: 'c1', name: 'Espresso / Americano', mg: 100, time: '08:15 AM', timestamp: Date.now() - 3.5 * 3600 * 1000 },
    { id: 'c2', name: 'Matcha Latte', mg: 60, time: '11:30 AM', timestamp: Date.now() - 0.8 * 3600 * 1000 }
  ],
  hydrationLogs: [
    { id: 'w1', amountMl: 250, time: '08:00 AM', timestamp: Date.now() - 4 * 3600 * 1000, date: TODAY_DATE },
    { id: 'w2', amountMl: 500, time: '10:15 AM', timestamp: Date.now() - 2 * 3600 * 1000, date: TODAY_DATE },
    { id: 'w3', amountMl: 250, time: '12:00 PM', timestamp: Date.now() - 0.5 * 3600 * 1000, date: TODAY_DATE }
  ],
  subjects: [
    { id: 'sub_farmako', name: 'Farmakologi', code: 'FAR201', color: '#FEF08A', icon: '💊' },
    { id: 'sub_farmakokinetika', name: 'Farmakokinetika', code: 'FAR302', color: '#BBF7D0', icon: '🧪' },
    { id: 'sub_fitokimia', name: 'Fitokimia', code: 'FTO101', color: '#FED7AA', icon: '🌿' },
    { id: 'sub_farmasetika', name: 'Farmasetika', code: 'FMS204', color: '#BAE6FD', icon: '🥣' },
    { id: 'sub_kimia_med', name: 'Kimia Medisinal', code: 'MED301', color: '#E9D5FF', icon: '🔬' },
    { id: 'sub_biostat', name: 'Biostatistika', code: 'STA202', color: '#FDE047', icon: '📊' }
  ],
  tasks: [
    { id: 't1', title: 'Analisis Kurva Eliminasi Kafein & Teofilin', subjectId: 'sub_farmakokinetika', deadline: new Date(Date.now() + 1 * 86400000).toISOString().split('T')[0], duration: 45, importance: 5, difficulty: 4, completed: false, pinned: true },
    { id: 't2', title: 'Review Mekanisme Kerja Antagonis Reseptor Adenosin', subjectId: 'sub_farmako', deadline: new Date(Date.now() + 2 * 86400000).toISOString().split('T')[0], duration: 40, importance: 4, difficulty: 3, completed: false, pinned: false },
    { id: 't3', title: 'Skrining Senyawa Metabolit Sekunder Daun Teh', subjectId: 'sub_fitokimia', deadline: new Date(Date.now() + 4 * 86400000).toISOString().split('T')[0], duration: 50, importance: 4, difficulty: 5, completed: false, pinned: false },
    { id: 't4', title: 'Latihan Soal Uji ANOVA & Regresi Linear', subjectId: 'sub_biostat', deadline: new Date(Date.now() + 5 * 86400000).toISOString().split('T')[0], duration: 35, importance: 3, difficulty: 3, completed: true, pinned: false }
  ],
  exams: [
    { id: 'ex1', name: 'Ujian Tengah Semester Farmakokinetika', subjectId: 'sub_farmakokinetika', date: new Date(Date.now() + 4 * 86400000).toISOString().split('T')[0], targetScore: 90, notes: 'Fokus pada kompartemen satu oral dan klirens renal.' },
    { id: 'ex2', name: 'Kuis Kimia Medisinal: SAR Agonis & Antagonis', subjectId: 'sub_kimia_med', date: new Date(Date.now() + 8 * 86400000).toISOString().split('T')[0], targetScore: 85, notes: 'Hafalkan gugus farmakofor xantin.' }
  ],
  habits: [
    { id: 'h1', name: 'Review 10 Flashcards SM-2', icon: '🗂️', completedDates: [TODAY_DATE] },
    { id: 'h2', name: 'Selesaikan 2 Sesi Pomodoro 25m', icon: '⏱️', completedDates: [TODAY_DATE] },
    { id: 'h3', name: 'Minum 2000 ml Air Putih', icon: '💧', completedDates: [] },
    { id: 'h4', name: 'Refleksi Jurnal Belajar Harian', icon: '📝', completedDates: [] }
  ],
  journalEntries: [
    {
      id: 'j1',
      date: TODAY_DATE,
      studied: 'Menghitung parameter farmakokinetika kafein (Ke, Ka, Vd) dan membaca jurnal bioavailabilitas.',
      understood: 'Model 1-kompartemen oral dengan absorpsi first-order dan eliminasi eksponensial.',
      difficult: 'Penentuan waktu konsentrasi puncak plasma (Tmax) saat Ka dan Ke bernilai berdekatan.',
      reviewTomorrow: 'Kerjakan soal latihan nomor 4 s.d 8 dan review flashcards fitokimia alkaloid.'
    }
  ],
  documents: [
    {
      id: 'doc_caffeine_study',
      name: 'Farmakokinetika_Kafein_Review.txt',
      type: 'text/plain',
      size: 4200,
      uploadDate: new Date().toLocaleDateString(),
      chunks: [
        { id: 1, source: 'Farmakokinetika_Kafein_Review.txt', text: 'Kafein (1,3,7-trimetilxantina) diabsorpsi secara cepat dan hampir lengkap (bioavailabilitas F ~ 0.99) dari saluran cerna. Konsentrasi puncak plasma (Cmax) umumnya dicapai antara 30 hingga 60 menit setelah konsumsi per oral.' },
        { id: 2, source: 'Farmakokinetika_Kafein_Review.txt', text: 'Kafein mengalami metabolisme hepatik melalui enzim sitokrom P450 1A2 (CYP1A2) menjadi tiga metabolit utama: paraxantina (84%), teobromina (12%), dan teofilina (4%). Waktu paruh eliminasi (t1/2) pada orang dewasa sehat rata-rata berkisar 4.0 hingga 6.0 jam.' },
        { id: 3, source: 'Farmakokinetika_Kafein_Review.txt', text: 'Mekanisme kerja utama pada dosis fisiologis adalah antagonisme kompetitif terhadap reseptor adenosin A1 dan A2A di susunan saraf pusat, mencegah perlambatan aktivitas saraf yang diinduksi adenosin dan meningkatkan pelepasan dopamin dan noradrenalin.' },
        { id: 4, source: 'Farmakokinetika_Kafein_Review.txt', text: 'Kadar kafein dalam plasma di atas 50 mg/L saat mendekati waktu tidur dapat secara signifikan mengganggu arsitektur tidur fase gelombang lambat (Slow-Wave Sleep / NREM 3) dan fase REM, memicu fragmentasi tidur.' }
      ]
    }
  ],
  flashcards: [
    { id: 'fc1', subjectId: 'sub_farmakokinetika', topic: 'Eliminasi Kafein', question: 'Enzim hepar apa yang bertanggung jawab memetabolisme >90% kafein dalam tubuh?', answer: 'Enzim sitokrom P450 1A2 (CYP1A2) di organ hati, menghasilkan paraxantina, teobromina, dan teofilina.', repetitions: 3, interval: 6, easinessFactor: 2.6, nextReviewDate: TODAY_DATE, mastery: 85 },
    { id: 'fc2', subjectId: 'sub_farmako', topic: 'Reseptor Adenosin', question: 'Bagaimana mekanisme farmakodinamik kafein meningkatkan kewaspadaan belajar?', answer: 'Kafein bertindak sebagai antagonis kompetitif pada reseptor adenosin A1 dan A2A di otak, mencegah ikatan adenosin yang biasanya memicu rasa kantuk dan relaksasi saraf.', repetitions: 2, interval: 3, easinessFactor: 2.5, nextReviewDate: TODAY_DATE, mastery: 72 },
    { id: 'fc3', subjectId: 'sub_fitokimia', topic: 'Alkaloid Purin', question: 'Gugus kimia apa yang menyusun struktur dasar kafein?', answer: 'Alkaloid turunan purin (xantina) dengan substitusi 1,3,7-trimetilxantina.', repetitions: 4, interval: 9, easinessFactor: 2.7, nextReviewDate: TODAY_DATE, mastery: 92 },
    { id: 'fc4', subjectId: 'sub_biostat', topic: 'Distribusi Normal', question: 'Apa syarat utama penggunaan uji parametrik independen t-test?', answer: 'Data berdistribusi normal, berskala numerik (interval/rasio), dan memiliki varians yang homogen.', repetitions: 1, interval: 1, easinessFactor: 2.3, nextReviewDate: TODAY_DATE, mastery: 50 }
  ],
  quizzes: [
    {
      id: 'q1',
      subjectId: 'sub_farmakokinetika',
      title: 'Kuis Cepat: Farmakokinetika & Metabolisme Kafein',
      difficulty: 'Medium',
      questions: [
        {
          id: 'qq1',
          type: 'mcq',
          question: 'Berapa waktu paruh eliminasi (t1/2) rata-rata kafein pada orang dewasa sehat?',
          options: ['1–2 jam', '4–6 jam', '10–12 jam', '24 jam'],
          answerIndex: 1,
          explanation: 'Waktu paruh eliminasi kafein pada dewasa sehat rata-rata berkisar antara 4 sampai 6 jam (patokan model 5 jam).'
        },
        {
          id: 'qq2',
          type: 'tf',
          question: 'Kafein meningkatkan konsentrasi molekul adenosin dalam darah secara langsung.',
          options: ['Benar', 'Salah'],
          answerIndex: 1,
          explanation: 'Salah. Kafein tidak mengubah jumlah molekul adenosin; ia menduduki reseptor adenosin sehingga molekul adenosin tidak dapat berikatan.'
        },
        {
          id: 'qq3',
          type: 'mcq',
          question: 'Metabolit utama hasil demetilasi kafein oleh CYP1A2 adalah:',
          options: ['Teobromina (60%)', 'Teofilina (50%)', 'Paraxantina (~84%)', 'Asam urat'],
          answerIndex: 2,
          explanation: 'Paraxantina merupakan metabolit primer (~84%), yang berperan meningkatkan lipolisis dan kadar gliserol plasma.'
        }
      ]
    }
  ],
  wellness: {
    waterMl: 1000,
    waterTarget: 2500,
    lastWaterResetDate: TODAY_DATE,
    checkIns: [
      { date: TODAY_DATE, sleepHours: 7.5, sleepQuality: 4, mood: 4, energy: 4, stress: 2, notes: 'Fokus belajar sangat optimal di pagi hari.' },
      { date: new Date(Date.now() - 86400000).toISOString().split('T')[0], sleepHours: 6.5, sleepQuality: 3, mood: 3, energy: 3, stress: 3, notes: 'Selesai mereview farmakologi.' }
    ]
  },
  studySessions: [
    { id: 's1', timestamp: Date.now() - 4 * 3600 * 1000, durationMinutes: 25, subjectId: 'sub_farmakokinetika', taskId: 't1' },
    { id: 's2', timestamp: Date.now() - 2.5 * 3600 * 1000, durationMinutes: 25, subjectId: 'sub_farmakokinetika', taskId: 't1' },
    { id: 's3', timestamp: Date.now() - 1 * 3600 * 1000, durationMinutes: 25, subjectId: 'sub_farmako', taskId: 't2' }
  ],
  gameHistory: [
    { id: 'gh1', game: 'Reaction Challenge', score: 232, metric: 'ms', accuracy: 100, timestamp: Date.now() - 5 * 3600 * 1000 },
    { id: 'gh2', game: 'Schulte Focus Grid', score: 14.2, metric: 's', accuracy: 100, timestamp: Date.now() - 3 * 3600 * 1000 },
    { id: 'gh3', game: 'Memory Match', score: 26, metric: 'flips', accuracy: 100, timestamp: Date.now() - 1 * 3600 * 1000 }
  ],
  favoriteCafes: [
    {
      id: 'fav_1',
      name: 'Kopi Toko Djawa (Braga)',
      address: 'Jl. Braga No.81, Bandung',
      distanceKm: 0.8,
      rating: 4.7,
      wifi: 'High Speed (50 Mbps)',
      outlets: 'Ample Outlets',
      noise: 'Moderate Study-Friendly',
      price: 'Affordable (Rp 20k - 35k)',
      openNow: true,
      notes: 'Suasana tenang di lantai 2, kopi es awan sangat recommended.'
    },
    {
      id: 'fav_2',
      name: 'Kineruku Bookshop & Cafe',
      address: 'Jl. Hegarmanah No.52, Bandung',
      distanceKm: 2.4,
      rating: 4.9,
      wifi: 'Verified Fast',
      outlets: 'Available at desks',
      noise: 'Whisper Quiet Library Vibe',
      price: 'Affordable (Rp 25k - 40k)',
      openNow: true,
      notes: 'Tempat paling ideal untuk deep study dan membaca buku tanpa distraksi.'
    }
  ],
  stats: {
    sessionsCompleted: 4,
    totalStudyMinutes: 100,
    streakDays: 5,
    lastActiveDate: TODAY_DATE,
    miniGameHighScore: 840,
    badges: ['caffeine_novice', 'deep_diver', 'hydration_hero', 'matrix_master', 'study_scholar']
  },
  scratchpad: "🧠 Catatan Formulasi & Target Hari Ini:\n- Rumus Ke = ln(2) / t1/2 = 0.693 / 5 = 0.1386 jam^-1\n- C(t) = (Dose * Ka) / (Ka - Ke) * (e^-Ke*t - e^-Ka*t)\n- Jangan lupa review flashcards fitokimia sebelum jam 5 sore!"
};

// DataStore Manager Class
class DataStore {
  constructor() {
    this.data = this.loadAll();
    this.checkDailyRollover();
  }

  loadAll() {
    try {
      const raw = localStorage.getItem(STORAGE_PREFIX + 'state');
      if (raw) {
        const parsed = JSON.parse(raw);
        // Deep merge with default schema to preserve new structures
        const merged = {
          ...DEMO_DATA,
          ...parsed,
          settings: { ...DEMO_DATA.settings, ...(parsed.settings || {}) },
          wellness: { ...DEMO_DATA.wellness, ...(parsed.wellness || {}) },
          stats: { ...DEMO_DATA.stats, ...(parsed.stats || {}) }
        };
        if (merged.settings.geminiModel === 'gemini-1.5-flash' || merged.settings.geminiModel === 'gemini-2.5-flash' || !merged.settings.geminiModel) {
          merged.settings.geminiModel = 'gemini-3.8-flash';
        }
        return merged;
      }
    } catch (e) {
      console.warn('Failed to parse state from localStorage:', e);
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

  checkDailyRollover() {
    const today = new Date().toISOString().split('T')[0];
    const wellness = this.data.wellness || {};
    if (wellness.lastWaterResetDate && wellness.lastWaterResetDate !== today) {
      // New day: reset today's water intake
      wellness.waterMl = 0;
      wellness.lastWaterResetDate = today;
      this.data.wellness = wellness;
      this.saveAll();
    }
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
      hydrationLogs: [],
      subjects: [...DEMO_DATA.subjects],
      tasks: [],
      exams: [],
      habits: [...DEMO_DATA.habits],
      journalEntries: [],
      documents: [],
      flashcards: [],
      quizzes: [],
      studySessions: [],
      gameHistory: [],
      favoriteCafes: [...DEMO_DATA.favoriteCafes],
      wellness: { waterMl: 0, waterTarget: 2500, lastWaterResetDate: new Date().toISOString().split('T')[0], checkIns: [] },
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
      if (parsed && typeof parsed === 'object') {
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
