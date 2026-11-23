/**
 * CaffeinO'Clock 2.0 - Pharmacokinetic Multi-Dose Model & Hydration Tracker
 * Mathematical model: 1-Compartment Oral Ingestion with 1st order absorption & elimination.
 * Hydration Lab: Integrated water balance tracker with daily rollover and goal optimization.
 */

window.CaffeineModel = {
  // Model Constants
  F: 0.99, // Oral bioavailability
  Ka: 2.7, // Absorption rate constant (peaking at ~30-45 mins)

  getKe() {
    const halfLife = (window.DB.get('settings') && window.DB.get('settings').caffeineHalfLife) || 5.0;
    return Math.LN2 / halfLife;
  },

  // Calculate concentration of a single dose at time t (hours after ingestion)
  singleDoseConcentration(doseMg, deltaHours) {
    if (deltaHours <= 0) return 0;
    const Ke = this.getKe();
    const Ka = this.Ka;
    if (Math.abs(Ka - Ke) < 0.0001) return doseMg * Math.exp(-Ke * deltaHours);

    const factor = (doseMg * this.F * Ka) / (Ka - Ke);
    const concentration = factor * (Math.exp(-Ke * deltaHours) - Math.exp(-Ka * deltaHours));
    return Math.max(0, concentration);
  },

  // Calculate current active caffeine at timestamp targetTimestamp across all historical logged doses
  calculateActiveCaffeine(targetTimestamp = Date.now()) {
    const logs = window.DB.get('caffeineLogs') || [];
    let totalActive = 0;

    logs.forEach(item => {
      const itemTime = item.timestamp || Date.now();
      const deltaHours = (targetTimestamp - itemTime) / (3600 * 1000);
      if (deltaHours >= 0 && deltaHours <= 24) {
        totalActive += this.singleDoseConcentration(item.mg, deltaHours);
      }
    });

    return Math.round(totalActive);
  },

  // Calculate total consumed today (raw cumulative mg)
  getTodayTotalMg() {
    const logs = window.DB.get('caffeineLogs') || [];
    return logs.reduce((sum, item) => sum + (parseInt(item.mg, 10) || 0), 0);
  },

  // Project when active caffeine falls below 50mg (Safe Sleep threshold)
  calculateSafeSleepTime() {
    const currentActive = this.calculateActiveCaffeine();
    if (currentActive <= 50) {
      return {
        safe: true,
        text: 'Ready for restorative sleep now (<50mg active)',
        hoursLeft: 0,
        timeString: 'Now'
      };
    }

    const now = Date.now();
    // Simulate forward in 15-minute increments up to 24 hours
    for (let m = 15; m <= 24 * 60; m += 15) {
      const futureTime = now + m * 60 * 1000;
      const activeAtFuture = this.calculateActiveCaffeine(futureTime);
      if (activeAtFuture <= 50) {
        const sleepDate = new Date(futureTime);
        const hoursLeft = (m / 60).toFixed(1);
        return {
          safe: false,
          text: `Safe for restorative sleep around ${sleepDate.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`,
          hoursLeft: hoursLeft,
          timeString: sleepDate.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
        };
      }
    }

    return {
      safe: false,
      text: 'Projected safe sleep window is > 16 hours out. Pause caffeine intake.',
      hoursLeft: 16,
      timeString: 'Late tomorrow'
    };
  },

  // Generate 14-hour projection curve for Chart.js
  generateProjectionData(hoursAhead = 14) {
    const labels = [];
    const activeData = [];
    const thresholdData = [];
    const now = Date.now();

    for (let h = 0; h <= hoursAhead; h++) {
      const t = now + h * 3600 * 1000;
      const dateObj = new Date(t);
      labels.push(h === 0 ? 'Now' : dateObj.toLocaleTimeString([], { hour: 'numeric' }));
      activeData.push(this.calculateActiveCaffeine(t));
      thresholdData.push(50); // 50mg safe sleep limit
    }

    return { labels, activeData, thresholdData };
  },

  // ==========================================
  // HYDRATION TRACKER (CAFFEINE COMPANION)
  // ==========================================
  getHydrationData() {
    const wellness = window.DB.get('wellness') || {};
    const settings = window.DB.get('settings') || {};
    const target = settings.dailyWaterGoal || wellness.waterTarget || 2500;
    const current = wellness.waterMl || 0;
    const pct = Math.min(100, Math.round((current / target) * 100));
    const logs = (window.DB.get('hydrationLogs') || []).filter(l => l.date === new Date().toISOString().split('T')[0]);

    return { current, target, pct, logs };
  },

  addWater(amountMl) {
    const ml = parseInt(amountMl, 10);
    if (isNaN(ml) || ml <= 0) return;

    const wellness = window.DB.get('wellness') || {};
    const today = new Date().toISOString().split('T')[0];
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    wellness.waterMl = (wellness.waterMl || 0) + ml;
    window.DB.set('wellness', wellness);

    // Save individual log
    const hydrationLogs = window.DB.get('hydrationLogs') || [];
    hydrationLogs.unshift({
      id: 'w_' + Date.now(),
      amountMl: ml,
      time: timeStr,
      timestamp: Date.now(),
      date: today
    });
    window.DB.set('hydrationLogs', hydrationLogs);

    this.renderHydrationWidget();
    window.AppEvents.emit('hydration:updated', this.getHydrationData());
  },

  resetWaterToday() {
    const wellness = window.DB.get('wellness') || {};
    wellness.waterMl = 0;
    window.DB.set('wellness', wellness);
    this.renderHydrationWidget();
    window.AppEvents.emit('hydration:updated', this.getHydrationData());
  },

  setDailyWaterGoal(newGoalMl) {
    const goal = parseInt(newGoalMl, 10);
    if (isNaN(goal) || goal <= 500) return;

    const settings = window.DB.get('settings') || {};
    const wellness = window.DB.get('wellness') || {};
    settings.dailyWaterGoal = goal;
    wellness.waterTarget = goal;
    window.DB.set('settings', settings);
    window.DB.set('wellness', wellness);
    this.renderHydrationWidget();
  },

  renderHydrationWidget() {
    const { current, target, pct, logs } = this.getHydrationData();

    const currentEl = document.getElementById('hydration-current-ml');
    const targetEl = document.getElementById('hydration-target-ml');
    const barEl = document.getElementById('hydration-progress-bar');
    const pctEl = document.getElementById('hydration-pct-display');
    const statusTextEl = document.getElementById('hydration-status-desc');
    const historyEl = document.getElementById('hydration-recent-logs');

    if (currentEl) currentEl.textContent = `${current} ml`;
    if (targetEl) targetEl.textContent = `${target} ml`;
    if (barEl) barEl.style.width = `${pct}%`;
    if (pctEl) pctEl.textContent = `${pct}%`;

    if (statusTextEl) {
      if (pct >= 100) {
        statusTextEl.textContent = '💧 Superbly hydrated! Ideal cellular transport for cognitive performance.';
      } else if (pct >= 60) {
        statusTextEl.textContent = '🌊 Good hydration level. Maintain steady sips during focus sprints.';
      } else {
        statusTextEl.textContent = '⚠️ Mild dehydration impairs working memory. Drink a glass of water!';
      }
    }

    if (historyEl) {
      if (logs.length === 0) {
        historyEl.innerHTML = `<span class="text-xs text-charcoal-500 font-bold">No water intake logged yet today.</span>`;
      } else {
        historyEl.innerHTML = logs.slice(0, 4).map(l => `
          <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-charcoal-900 text-[11px] font-bold text-charcoal-900 shadow-neo-sm">
            💧 +${l.amountMl}ml <span class="text-charcoal-500 font-mono text-[10px]">(${l.time})</span>
          </span>
        `).join('');
      }
    }
  }
};
