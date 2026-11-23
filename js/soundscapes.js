/**
 * CaffeinO'Clock 2.0 - Soothing Ambient Soundscape Synthesizer
 * Pure Web Audio API: 12 peaceful, relaxing study soundscapes.
 * Supports dual-sound mixing, continuous playback across tabs, and sleep timers.
 */

window.Soundscapes = {
  audioCtx: null,
  masterGain: null,
  activeSounds: {}, // { [soundId]: { sourceNodes, gainNode, volume } }
  sleepTimerTimeout: null,
  sleepTimerInterval: null,
  sleepTimerSecondsLeft: 0,

  sounds: [
    { id: 'gentle_rain', name: 'Gentle Rain', icon: '🌧️', desc: 'Soft continuous rainfall' },
    { id: 'rain_window', name: 'Rain on Window', icon: '🪟', desc: 'Muffled droplets against glass' },
    { id: 'ocean_waves', name: 'Soft Ocean Waves', icon: '🌊', desc: 'Gentle rhythmic tide swells' },
    { id: 'forest_ambience', name: 'Forest Ambience', icon: '🌲', desc: 'Breeze in leaves & distant birds' },
    { id: 'river_flow', name: 'Gentle River Flow', icon: '🏞️', desc: 'Peaceful streaming water' },
    { id: 'night_crickets', name: 'Night Crickets', icon: '🦗', desc: 'Rhythmic evening chirps' },
    { id: 'soft_wind', name: 'Soft Wind', icon: '🍃', desc: 'Warm swaying breeze' },
    { id: 'fireplace', name: 'Fireplace Ambience', icon: '🪵', desc: 'Warm hearth with gentle crackles' },
    { id: 'cafe_ambience', name: 'Café Ambience', icon: '☕', desc: 'Cozy background coffeehouse' },
    { id: 'soft_white', name: 'Soft White Noise', icon: '📻', desc: 'Warm smoothed static' },
    { id: 'deep_brown', name: 'Deep Brown Noise', icon: '🍫', desc: 'Warm sub-bass soothing rumble' },
    { id: 'pink_noise', name: 'Pink Noise', icon: '🌸', desc: 'Balanced 1/f natural noise' }
  ],

  getAudioContext() {
    if (!this.audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      this.audioCtx = new AudioContextClass();
      this.masterGain = this.audioCtx.createGain();
      this.masterGain.gain.setValueAtTime(0.7, this.audioCtx.currentTime);
      this.masterGain.connect(this.audioCtx.destination);
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
    return this.audioCtx;
  },

  // Generate 5-second loopable noise buffer
  createNoiseBuffer(type = 'white') {
    const ctx = this.getAudioContext();
    const bufferSize = ctx.sampleRate * 5;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    if (type === 'white') {
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    } else if (type === 'pink') {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
        b6 = white * 0.115926;
      }
    } else if (type === 'brown') {
      let lastOut = 0.0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + (0.02 * white)) / 1.02;
        lastOut = data[i];
        data[i] *= 3.5;
      }
    }

    return buffer;
  },

  // Toggle or start sound
  toggleSound(soundId) {
    if (this.activeSounds[soundId]) {
      this.stopSound(soundId);
      return false;
    } else {
      // Limit to at most 2 simultaneous mixed sounds for clarity
      const activeKeys = Object.keys(this.activeSounds);
      if (activeKeys.length >= 2) {
        // Stop the oldest sound
        this.stopSound(activeKeys[0]);
      }
      this.startSound(soundId);
      return true;
    }
  },

  startSound(soundId, initialVolume = 0.5) {
    if (this.activeSounds[soundId]) return;
    const ctx = this.getAudioContext();

    const gainNode = ctx.createGain();
    gainNode.gain.setValueAtTime(initialVolume, ctx.currentTime);
    gainNode.connect(this.masterGain);

    const sourceNodes = [];

    // Synthesize based on soundId
    switch (soundId) {
      case 'gentle_rain': {
        const src = ctx.createBufferSource();
        src.buffer = this.createNoiseBuffer('pink');
        src.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1400, ctx.currentTime);

        src.connect(filter);
        filter.connect(gainNode);
        src.start(0);
        sourceNodes.push(src);
        break;
      }
      case 'rain_window': {
        const src = ctx.createBufferSource();
        src.buffer = this.createNoiseBuffer('pink');
        src.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(650, ctx.currentTime);

        src.connect(filter);
        filter.connect(gainNode);
        src.start(0);
        sourceNodes.push(src);
        break;
      }
      case 'ocean_waves': {
        const src = ctx.createBufferSource();
        src.buffer = this.createNoiseBuffer('brown');
        src.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(400, ctx.currentTime);

        // Modulate with slow LFO for wave swells
        const lfo = ctx.createOscillator();
        lfo.frequency.setValueAtTime(0.08, ctx.currentTime); // ~12s wave cycle
        const lfoGain = ctx.createGain();
        lfoGain.gain.setValueAtTime(0.4, ctx.currentTime);

        const waveGain = ctx.createGain();
        waveGain.gain.setValueAtTime(0.5, ctx.currentTime);

        lfo.connect(waveGain.gain);
        src.connect(filter);
        filter.connect(waveGain);
        waveGain.connect(gainNode);

        lfo.start(0);
        src.start(0);
        sourceNodes.push(src, lfo);
        break;
      }
      case 'forest_ambience': {
        // Wind in leaves
        const src = ctx.createBufferSource();
        src.buffer = this.createNoiseBuffer('pink');
        src.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(800, ctx.currentTime);
        filter.Q.setValueAtTime(1.5, ctx.currentTime);

        src.connect(filter);
        filter.connect(gainNode);
        src.start(0);
        sourceNodes.push(src);

        // Gentle chirping interval
        const chirpInterval = setInterval(() => {
          if (!this.activeSounds[soundId]) {
            clearInterval(chirpInterval);
            return;
          }
          try {
            const osc = ctx.createOscillator();
            const chirpGain = ctx.createGain();
            const now = ctx.currentTime;
            osc.frequency.setValueAtTime(3200 + Math.random() * 800, now);
            osc.frequency.exponentialRampToValueAtTime(2400 + Math.random() * 400, now + 0.12);
            chirpGain.gain.setValueAtTime(0.04, now);
            chirpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

            osc.connect(chirpGain);
            chirpGain.connect(gainNode);
            osc.start(now);
            osc.stop(now + 0.16);
          } catch(e) {}
        }, 3500);
        break;
      }
      case 'river_flow': {
        const src = ctx.createBufferSource();
        src.buffer = this.createNoiseBuffer('pink');
        src.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(600, ctx.currentTime);
        filter.Q.setValueAtTime(0.8, ctx.currentTime);

        src.connect(filter);
        filter.connect(gainNode);
        src.start(0);
        sourceNodes.push(src);
        break;
      }
      case 'night_crickets': {
        // High frequency rhythmic cricket oscillator
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(4600, ctx.currentTime);

        // AM modulator for rhythmic chirps
        const amOsc = ctx.createOscillator();
        amOsc.frequency.setValueAtTime(14, ctx.currentTime); // 14 Hz chirp flutter
        const amGain = ctx.createGain();
        amGain.gain.setValueAtTime(0.08, ctx.currentTime);

        const cricketGain = ctx.createGain();
        cricketGain.gain.setValueAtTime(0.05, ctx.currentTime);

        amOsc.connect(cricketGain.gain);
        osc.connect(cricketGain);
        cricketGain.connect(gainNode);

        osc.start(0);
        amOsc.start(0);
        sourceNodes.push(osc, amOsc);
        break;
      }
      case 'soft_wind': {
        const src = ctx.createBufferSource();
        src.buffer = this.createNoiseBuffer('brown');
        src.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(350, ctx.currentTime);
        filter.Q.setValueAtTime(2.0, ctx.currentTime);

        // Subtle slow frequency modulation
        const lfo = ctx.createOscillator();
        lfo.frequency.setValueAtTime(0.12, ctx.currentTime);
        const lfoGain = ctx.createGain();
        lfoGain.gain.setValueAtTime(120, ctx.currentTime);
        lfo.connect(filter.frequency);

        src.connect(filter);
        filter.connect(gainNode);

        lfo.start(0);
        src.start(0);
        sourceNodes.push(src, lfo);
        break;
      }
      case 'fireplace': {
        // Low warm rumble
        const src = ctx.createBufferSource();
        src.buffer = this.createNoiseBuffer('brown');
        src.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(250, ctx.currentTime);

        src.connect(filter);
        filter.connect(gainNode);
        src.start(0);
        sourceNodes.push(src);

        // Crackles generator
        const crackleInterval = setInterval(() => {
          if (!this.activeSounds[soundId]) {
            clearInterval(crackleInterval);
            return;
          }
          try {
            const crackleSrc = ctx.createBufferSource();
            crackleSrc.buffer = this.createNoiseBuffer('white');
            const crackFilter = ctx.createBiquadFilter();
            crackFilter.type = 'highpass';
            crackFilter.frequency.setValueAtTime(1800, ctx.currentTime);
            const cGain = ctx.createGain();
            const now = ctx.currentTime;
            cGain.gain.setValueAtTime(0.06, now);
            cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
            crackleSrc.connect(crackFilter);
            crackFilter.connect(cGain);
            cGain.connect(gainNode);
            crackleSrc.start(now);
            crackleSrc.stop(now + 0.05);
          } catch(e) {}
        }, 400);
        break;
      }
      case 'cafe_ambience': {
        const src = ctx.createBufferSource();
        src.buffer = this.createNoiseBuffer('pink');
        src.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(900, ctx.currentTime);

        src.connect(filter);
        filter.connect(gainNode);
        src.start(0);
        sourceNodes.push(src);
        break;
      }
      case 'soft_white': {
        const src = ctx.createBufferSource();
        src.buffer = this.createNoiseBuffer('white');
        src.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2200, ctx.currentTime);

        src.connect(filter);
        filter.connect(gainNode);
        src.start(0);
        sourceNodes.push(src);
        break;
      }
      case 'deep_brown': {
        const src = ctx.createBufferSource();
        src.buffer = this.createNoiseBuffer('brown');
        src.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(320, ctx.currentTime);

        src.connect(filter);
        filter.connect(gainNode);
        src.start(0);
        sourceNodes.push(src);
        break;
      }
      case 'pink_noise': {
        const src = ctx.createBufferSource();
        src.buffer = this.createNoiseBuffer('pink');
        src.loop = true;
        src.connect(gainNode);
        src.start(0);
        sourceNodes.push(src);
        break;
      }
    }

    this.activeSounds[soundId] = {
      sourceNodes,
      gainNode,
      volume: initialVolume
    };

    window.AppEvents.emit('soundscapes:changed', this.getActiveSoundsList());
  },

  setSoundVolume(soundId, volume) {
    if (this.activeSounds[soundId]) {
      const v = Math.max(0, Math.min(1, parseFloat(volume)));
      this.activeSounds[soundId].volume = v;
      this.activeSounds[soundId].gainNode.gain.setValueAtTime(v, this.audioCtx.currentTime);
    }
  },

  setMasterVolume(volume) {
    if (this.masterGain && this.audioCtx) {
      const v = Math.max(0, Math.min(1, parseFloat(volume)));
      this.masterGain.gain.setValueAtTime(v, this.audioCtx.currentTime);
    }
  },

  stopSound(soundId) {
    if (this.activeSounds[soundId]) {
      const { sourceNodes, gainNode } = this.activeSounds[soundId];
      try {
        sourceNodes.forEach(node => {
          if (node.stop) node.stop();
          node.disconnect();
        });
        gainNode.disconnect();
      } catch (e) {}
      delete this.activeSounds[soundId];
      window.AppEvents.emit('soundscapes:changed', this.getActiveSoundsList());
    }
  },

  stopAll() {
    Object.keys(this.activeSounds).forEach(id => this.stopSound(id));
    this.clearSleepTimer();
    window.AppEvents.emit('soundscapes:changed', []);
  },

  getActiveSoundsList() {
    return Object.keys(this.activeSounds).map(id => ({
      id,
      name: (this.sounds.find(s => s.id === id) || {}).name || id,
      volume: this.activeSounds[id].volume
    }));
  },

  // ==========================================
  // SLEEP TIMER (15, 30, 45, 60 MINS)
  // ==========================================
  setSleepTimer(minutes) {
    this.clearSleepTimer();
    if (!minutes || minutes <= 0) return;

    this.sleepTimerSecondsLeft = minutes * 60;
    const totalMs = minutes * 60 * 1000;

    this.sleepTimerInterval = setInterval(() => {
      if (this.sleepTimerSecondsLeft > 0) {
        this.sleepTimerSecondsLeft--;
        window.AppEvents.emit('soundscapes:timer_tick', this.sleepTimerSecondsLeft);
      } else {
        this.stopAll();
      }
    }, 1000);

    // Fade out during the last 30 seconds
    this.sleepTimerTimeout = setTimeout(() => {
      if (this.masterGain && this.audioCtx) {
        this.masterGain.gain.linearRampToValueAtTime(0.001, this.audioCtx.currentTime + 15);
      }
      setTimeout(() => this.stopAll(), 15000);
    }, Math.max(1000, totalMs - 15000));

    window.AppEvents.emit('soundscapes:timer_started', minutes);
  },

  clearSleepTimer() {
    if (this.sleepTimerTimeout) clearTimeout(this.sleepTimerTimeout);
    if (this.sleepTimerInterval) clearInterval(this.sleepTimerInterval);
    this.sleepTimerTimeout = null;
    this.sleepTimerInterval = null;
    this.sleepTimerSecondsLeft = 0;
    window.AppEvents.emit('soundscapes:timer_cleared');
  }
};
