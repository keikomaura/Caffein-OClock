/**
 * CaffeinO'Clock 2.0 - Wellness Analytics, Focus Score & Brain Pet
 * Includes: Daily Focus Score (0-100), Virtual Brain Pet "Bean", and Learning Wrapped.
 */

window.WellnessEngine = {
  // Calculate transparent Daily Focus Score (0 - 100)
  calculateFocusScore() {
    const stats = window.DB.get('stats') || {};
    const tasks = window.DB.get('tasks') || [];
    const wellness = window.DB.get('wellness') || {};
    const checkIns = wellness.checkIns || [];
    const todayCheckIn = checkIns[0] || { energy: 3, mood: 3, stress: 3 };

    // 1. Completed Study Sessions (30%)
    const sessionScore = Math.min(30, (stats.sessionsCompleted || 0) * 10);

    // 2. Task Completion Rate (30%)
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(t => t.completed).length;
    const taskScore = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 30) : 15;

    // 3. Study Consistency / Streak (20%)
    const streakScore = Math.min(20, (stats.streakDays || 1) * 4);

    // 4. Energy & Focus Ratings (20%)
    const energy = todayCheckIn.energy || 3;
    const mood = todayCheckIn.mood || 3;
    const selfRatingScore = Math.round(((energy + mood) / 10) * 20);

    const totalScore = Math.min(100, sessionScore + taskScore + streakScore + selfRatingScore);

    return {
      totalScore,
      breakdown: {
        sessionScore,
        taskScore,
        streakScore,
        selfRatingScore
      }
    };
  },

  // Determine Brain Pet ("Bean") state & avatar
  getBrainPetStatus() {
    const activeCaffeine = window.CaffeineModel ? window.CaffeineModel.calculateActiveCaffeine() : 0;
    const wellness = window.DB.get('wellness') || {};
    const water = wellness.waterMl || 0;
    const target = wellness.waterTarget || 2000;

    if (water < target * 0.4) {
      return {
        name: 'Bean',
        emoji: '💧',
        status: 'Thirsty!',
        mood: 'Needs Water',
        color: '#BAE6FD',
        message: 'Your brain cells are 75% water. Drink a glass to stay sharp!'
      };
    }

    if (activeCaffeine > 250) {
      return {
        name: 'Bean',
        emoji: '⚡',
        status: 'Supercharged!',
        mood: 'High Energy',
        color: '#FEF08A',
        message: 'Metabolism is peaking! Channel this energy into complex problems.'
      };
    }

    if (activeCaffeine >= 75) {
      return {
        name: 'Bean',
        emoji: '🧠',
        status: 'In The Zone',
        mood: 'Optimal Focus',
        color: '#BBF7D0',
        message: 'Adenosine blocked and attention steady. Ready for a deep sprint.'
      };
    }

    return {
      name: 'Bean',
      emoji: '☕',
      status: 'Resting & Chill',
      mood: 'Calm Baseline',
      color: '#E9D5FF',
      message: 'Clean metabolic baseline. Great for creative writing or resting.'
    };
  },

  // Determine Study Persona
  getStudyPersona() {
    const totalMg = window.CaffeineModel ? window.CaffeineModel.getTodayTotalMg() : 0;
    const stats = window.DB.get('stats') || {};
    const sessions = stats.sessionsCompleted || 0;

    if (totalMg >= 250 && sessions >= 4) {
      return {
        title: 'The High-Octane Deep Diver',
        tagline: 'Fueled by high focus cycles and rigorous problem sprints.',
        badge: '⚡🚀'
      };
    } else if (totalMg <= 120 && sessions >= 3) {
      return {
        title: 'Matcha Zen Flow Master',
        tagline: 'Sustained calm attention with smooth L-theanine alpha waves.',
        badge: '🍵🧘'
      };
    } else {
      return {
        title: 'The Tactical Espresso Scholar',
        tagline: 'Balances strategic coffee doses with disciplined Pomodoro sprints.',
        badge: '☕🎯'
      };
    }
  }
};
