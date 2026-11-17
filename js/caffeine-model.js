/**
 * CaffeinO'Clock 2.0 - Pharmacokinetic Multi-Dose Model & Caffeine Lab
 * Mathematical model: 1-Compartment Oral Ingestion with 1st order absorption & elimination.
 */

window.CaffeineModel = {
  // Constants
  F: 0.99, // Oral bioavailability
  Ka: 2.7, // Absorption rate constant (peaking at ~30-45 mins)
  
  getKe() {
    const halfLife = window.DB.get('settings').caffeineHalfLife || 5.0;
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

  // Calculate current active caffeine at timestamp T across all historical logged doses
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
  }
};
