/**
 * CaffeinO'Clock 2.0 - Spotify Study Hub Controller
 * Supports custom playlist URL conversion, search redirects, 7 curated study playlist categories,
 * localStorage persistence, and clear explanations for embedded player playback.
 */

window.SpotifyController = {
  // 7 Curated study playlist categories with verified Spotify embed URLs
  curatedPlaylists: {
    deep_focus: {
      name: 'Deep Focus & Concentration',
      icon: '🎯',
      embedUrl: 'https://open.spotify.com/embed/playlist/37i9dQZF1DWZeKCadgRdKQ?utm_source=generator',
      description: 'Atmospheric ambient & calm drone soundscapes to encourage deep work.'
    },
    lofi_beats: {
      name: 'Lo-fi Beats',
      icon: '☕',
      embedUrl: 'https://open.spotify.com/embed/playlist/37i9dQZF1DXdLEN7aqioXM?utm_source=generator',
      description: 'Chilled instrumental hip-hop and soft cozy beats.'
    },
    rainy_day: {
      name: 'Rainy Day Study',
      icon: '🌧️',
      embedUrl: 'https://open.spotify.com/embed/playlist/37i9dQZF1DXbvABJXBIyiY?utm_source=generator',
      description: 'Soothing rain textures blended with mellow acoustic chords.'
    },
    classical_piano: {
      name: 'Classical Piano',
      icon: '🎹',
      embedUrl: 'https://open.spotify.com/embed/playlist/37i9dQZF1DX4sWSpwq3LiO?utm_source=generator',
      description: 'Peaceful solo piano classics from Chopin, Debussy, and Satie.'
    },
    ambient_instrumental: {
      name: 'Ambient & Instrumental',
      icon: '🌌',
      embedUrl: 'https://open.spotify.com/embed/playlist/37i9dQZF1DX3Ogo9pFvBkY?utm_source=generator',
      description: 'Zero-distraction cinematic textures and relaxing soundfields.'
    },
    late_night: {
      name: 'Late Night Studying',
      icon: '🌙',
      embedUrl: 'https://open.spotify.com/embed/playlist/37i9dQZF1DX692WcMwfs2U?utm_source=generator',
      description: 'Quiet nighttime electronic vibes for late-evening cramming.'
    },
    calm_morning: {
      name: 'Calm Morning Study',
      icon: '🌅',
      embedUrl: 'https://open.spotify.com/embed/playlist/37i9dQZF1DX6tTW0xDxScH?utm_source=generator',
      description: 'Gentle morning acoustic and bright ambient melodies to start your day.'
    }
  },

  currentPlaylistKey: 'deep_focus',

  init() {
    this.renderCategoryPills();
    this.loadSavedPlaylist();
    this.bindEvents();
  },

  // Convert any Spotify public URL (playlist, album, track) to an embed URL
  convertToEmbedUrl(url) {
    if (!url || typeof url !== 'string') return null;
    const trimmed = url.trim();

    // Already an embed URL
    if (trimmed.includes('spotify.com/embed/')) {
      return trimmed;
    }

    // Match pattern: open.spotify.com/(playlist|album|track|artist)/[ID]
    const match = trimmed.match(/open\.spotify\.com\/(playlist|album|track|artist)\/([a-zA-Z0-9]+)/);
    if (match) {
      const type = match[1];
      const id = match[2];
      return `https://open.spotify.com/embed/${type}/${id}?utm_source=generator`;
    }

    // Match URI pattern: spotify:(playlist|album|track):[ID]
    const uriMatch = trimmed.match(/spotify:(playlist|album|track):([a-zA-Z0-9]+)/);
    if (uriMatch) {
      const type = uriMatch[1];
      const id = uriMatch[2];
      return `https://open.spotify.com/embed/${type}/${id}?utm_source=generator`;
    }

    return null;
  },

  // Set the Spotify iframe src
  setIframeSrc(embedUrl, title = 'Study Playlist') {
    const iframe = document.getElementById('spotify-player-iframe');
    const titleEl = document.getElementById('spotify-active-title');
    if (iframe) {
      iframe.src = embedUrl;
    }
    if (titleEl) {
      titleEl.textContent = title;
    }
  },

  // Switch to a curated playlist
  selectCurated(key) {
    const playlist = this.curatedPlaylists[key];
    if (!playlist) return;
    this.currentPlaylistKey = key;
    this.setIframeSrc(playlist.embedUrl, playlist.name);

    // Save in settings
    const settings = window.DB.get('settings') || {};
    settings.savedSpotifyUrl = playlist.embedUrl;
    window.DB.set('settings', settings);

    // Update active button state
    document.querySelectorAll('.spotify-cat-btn').forEach(btn => {
      const btnKey = btn.getAttribute('data-cat');
      if (btnKey === key) {
        btn.className = 'spotify-cat-btn neo-btn px-3 py-1.5 rounded-full text-xs font-black bg-butter-300 text-charcoal-900 border-2 border-charcoal-900 flex items-center gap-1.5 shadow-neo-sm';
      } else {
        btn.className = 'spotify-cat-btn neo-btn px-3 py-1.5 rounded-full text-xs font-bold bg-white hover:bg-zinc-100 text-charcoal-900 border-2 border-charcoal-900 flex items-center gap-1.5 shadow-neo-sm';
      }
    });

    const infoEl = document.getElementById('spotify-playlist-desc');
    if (infoEl) {
      infoEl.textContent = playlist.description;
    }
  },

  // Load custom URL from user input
  loadCustomUrl(customUrl) {
    if (!customUrl || customUrl.trim() === '') {
      this.showMessage('Please paste a valid Spotify playlist, album, or track URL.', 'error');
      return;
    }

    const embedUrl = this.convertToEmbedUrl(customUrl);
    if (!embedUrl) {
      this.showMessage('Could not parse Spotify link. Example: https://open.spotify.com/playlist/...', 'error');
      return;
    }

    this.currentPlaylistKey = 'custom';
    this.setIframeSrc(embedUrl, 'Custom Spotify Playlist');

    // Save to settings
    const settings = window.DB.get('settings') || {};
    settings.savedSpotifyUrl = embedUrl;
    window.DB.set('settings', settings);

    // Deselect all category buttons
    document.querySelectorAll('.spotify-cat-btn').forEach(btn => {
      btn.className = 'spotify-cat-btn neo-btn px-3 py-1.5 rounded-full text-xs font-bold bg-white hover:bg-zinc-100 text-charcoal-900 border-2 border-charcoal-900 flex items-center gap-1.5 shadow-neo-sm';
    });

    const infoEl = document.getElementById('spotify-playlist-desc');
    if (infoEl) {
      infoEl.textContent = 'Custom User Playlist loaded successfully.';
    }

    this.showMessage('Playlist loaded and saved to your preferences!', 'success');
  },

  // Redirect to Spotify Web Search
  searchSpotify(query) {
    if (!query || query.trim() === '') {
      query = 'deep study instrumental';
    }
    const searchUrl = `https://open.spotify.com/search/${encodeURIComponent(query.trim())}`;
    window.open(searchUrl, '_blank', 'noopener,noreferrer');
  },

  // Load saved preference on startup
  loadSavedPlaylist() {
    const settings = window.DB.get('settings') || {};
    const savedUrl = settings.savedSpotifyUrl;
    if (savedUrl) {
      // Check if it matches a curated one
      const foundKey = Object.keys(this.curatedPlaylists).find(k => this.curatedPlaylists[k].embedUrl === savedUrl);
      if (foundKey) {
        this.selectCurated(foundKey);
      } else {
        this.setIframeSrc(savedUrl, 'Saved Custom Playlist');
        const infoEl = document.getElementById('spotify-playlist-desc');
        if (infoEl) infoEl.textContent = 'Saved custom playlist loaded from your settings.';
      }
    } else {
      this.selectCurated('deep_focus');
    }
  },

  renderCategoryPills() {
    const container = document.getElementById('spotify-categories-container');
    if (!container) return;

    container.innerHTML = Object.entries(this.curatedPlaylists).map(([key, item]) => `
      <button
        data-cat="${key}"
        onclick="window.SpotifyController.selectCurated('${key}')"
        class="spotify-cat-btn neo-btn px-3 py-1.5 rounded-full text-xs font-bold bg-white hover:bg-zinc-100 text-charcoal-900 border-2 border-charcoal-900 flex items-center gap-1.5 shadow-neo-sm whitespace-nowrap"
      >
        <span>${item.icon}</span>
        <span>${item.name}</span>
      </button>
    `).join('');
  },

  bindEvents() {
    // Custom URL Form
    const loadBtn = document.getElementById('spotify-load-btn');
    const input = document.getElementById('spotify-custom-url-input');
    if (loadBtn && input) {
      loadBtn.addEventListener('click', () => {
        this.loadCustomUrl(input.value);
      });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.loadCustomUrl(input.value);
        }
      });
    }

    // Search redirect button
    const searchBtn = document.getElementById('spotify-search-btn');
    const searchInput = document.getElementById('spotify-search-input');
    if (searchBtn) {
      searchBtn.addEventListener('click', () => {
        const q = searchInput ? searchInput.value : '';
        this.searchSpotify(q);
      });
    }
    if (searchInput) {
      searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.searchSpotify(searchInput.value);
        }
      });
    }
  },

  showMessage(msg, type = 'info') {
    const msgEl = document.getElementById('spotify-status-message');
    if (!msgEl) return;
    msgEl.textContent = msg;
    msgEl.className = `text-xs font-bold px-3 py-1.5 rounded-xl border border-charcoal-900 ${
      type === 'error' ? 'bg-rose-100 text-rose-900' : 'bg-mint-100 text-emerald-900'
    }`;
    msgEl.classList.remove('hidden');
    setTimeout(() => {
      msgEl.classList.add('hidden');
    }, 4000);
  }
};
