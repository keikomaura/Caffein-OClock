/**
 * CaffeinO'Clock 2.0 - Study Spot Finder ☕
 * Location-based café discovery with Leaflet.js interactive map,
 * study-friendly amenity filters (Wi-Fi, outlets, noise, price, open now),
 * Google Maps directions links, and favorite bookmarks.
 */

window.StudySpotFinder = {
  map: null,
  markersLayer: null,
  userLocation: { lat: -6.9175, lng: 107.6191 }, // Default: Bandung Center
  activeFilters: {
    wifi: false,
    outlets: false,
    quiet: false,
    budget: false,
    openNow: false
  },
  searchQuery: '',

  // Curated database of verified student study cafés
  cafes: [
    {
      id: 'c_djawa',
      name: 'Kopi Toko Djawa (Braga)',
      address: 'Jl. Braga No.81, Bandung',
      lat: -6.9182,
      lng: 107.6098,
      rating: 4.7,
      wifi: true,
      wifiSpeed: '50 Mbps',
      outlets: true,
      quiet: false,
      noiseLevel: 'Moderate Acoustic Vibe',
      budget: true,
      priceRange: 'Rp 20k - 35k',
      openNow: true,
      hours: '08:00 - 22:00',
      description: 'Classic vintage atmosphere. 2nd floor has spacious desks and good outlets.'
    },
    {
      id: 'c_kineruku',
      name: 'Kineruku Bookshop & Café',
      address: 'Jl. Hegarmanah No.52, Bandung',
      lat: -6.8778,
      lng: 107.5996,
      rating: 4.9,
      wifi: true,
      wifiSpeed: '35 Mbps',
      outlets: true,
      quiet: true,
      noiseLevel: 'Whisper Quiet Library',
      budget: true,
      priceRange: 'Rp 25k - 40k',
      openNow: true,
      hours: '10:00 - 18:00',
      description: 'Lush green garden library. Zero loud music, ideal for intense reading and deep focus.'
    },
    {
      id: 'c_wheelhaus',
      name: 'Wheels Coffee Roasters (Heritage)',
      address: 'Jl. LLRE Martadinata No.65, Bandung',
      lat: -6.9062,
      lng: 107.6183,
      rating: 4.8,
      wifi: true,
      wifiSpeed: '80 Mbps',
      outlets: true,
      quiet: false,
      noiseLevel: 'Bustling Specialty Roastery',
      budget: false,
      priceRange: 'Rp 35k - 65k',
      openNow: true,
      hours: '07:00 - 22:00',
      description: 'World-class specialty single-origin coffees. Ergonomic seating and ample charging stations.'
    },
    {
      id: 'c_two_cents',
      name: 'Two Cents Brew & Diner',
      address: 'Jl. Lombok No.28a, Bandung',
      lat: -6.9103,
      lng: 107.6195,
      rating: 4.6,
      wifi: true,
      wifiSpeed: '45 Mbps',
      outlets: true,
      quiet: true,
      noiseLevel: 'Quiet Focus Zone (Indoor)',
      budget: false,
      priceRange: 'Rp 30k - 50k',
      openNow: true,
      hours: '07:00 - 21:00',
      description: 'Indoor air-conditioned study sanctuary with reliable Wi-Fi and artisan pour-overs.'
    },
    {
      id: 'c_cultivar',
      name: 'Cultivar Coffeehouse',
      address: 'Jl. Anggrek No.34, Bandung',
      lat: -6.9118,
      lng: 107.6256,
      rating: 4.7,
      wifi: true,
      wifiSpeed: '60 Mbps',
      outlets: true,
      quiet: true,
      noiseLevel: 'Calm Minimalist Hub',
      budget: true,
      priceRange: 'Rp 25k - 38k',
      openNow: false,
      hours: '09:00 - 21:00',
      description: 'Minimalist Scandinavian aesthetic, very quiet, popular among thesis writers.'
    },
    {
      id: 'c_bluedoors',
      name: 'Blue Doors Specialty Coffee',
      address: 'Jl. Alkateri No.2, Bandung',
      lat: -6.9215,
      lng: 107.6074,
      rating: 4.8,
      wifi: true,
      wifiSpeed: '40 Mbps',
      outlets: false,
      quiet: true,
      noiseLevel: 'Mellow Instrumental Jazz',
      budget: false,
      priceRange: 'Rp 35k - 55k',
      openNow: true,
      hours: '08:00 - 20:00',
      description: 'Cozy hidden gem. Excellent manual brews and peaceful ambient background.'
    }
  ],

  init() {
    this.initMap();
    this.renderCafeList();
    this.bindEvents();
    this.detectUserLocation();
  },

  // Calculate distance in km (Haversine formula)
  calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; // Earth radius in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return parseFloat((R * c).toFixed(1));
  },

  detectUserLocation() {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          this.userLocation = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude
          };
          if (this.map) {
            this.map.setView([this.userLocation.lat, this.userLocation.lng], 13);
          }
          this.renderMapMarkers();
          this.renderCafeList();
        },
        (err) => {
          console.log('Geolocation permission skipped or unavailable, using curated city coordinates.');
        },
        { timeout: 6000 }
      );
    }
  },

  initMap() {
    const mapEl = document.getElementById('cafe-leaflet-map');
    if (!mapEl || !window.L || this.map) return;

    this.map = window.L.map('cafe-leaflet-map').setView([this.userLocation.lat, this.userLocation.lng], 13);

    // High performance OpenStreetMap tiles
    window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap contributors'
    }).addTo(this.map);

    this.markersLayer = window.L.layerGroup().addTo(this.map);
    this.renderMapMarkers();
  },

  renderMapMarkers() {
    if (!this.map || !this.markersLayer || !window.L) return;
    this.markersLayer.clearLayers();

    // User marker
    const userIcon = window.L.divIcon({
      className: 'custom-user-marker',
      html: `<div style="background-color: #38BDF8; width: 22px; height: 22px; border-radius: 50%; border: 2.5px solid #18181B; box-shadow: 2px 2px 0px #18181B; display: flex; align-items: center; justify-content: center; font-size: 11px;">📍</div>`,
      iconSize: [22, 22],
      iconAnchor: [11, 11]
    });
    window.L.marker([this.userLocation.lat, this.userLocation.lng], { icon: userIcon })
      .bindPopup('<b>Your Current Location</b>')
      .addTo(this.markersLayer);

    const filtered = this.getFilteredCafes();

    filtered.forEach(cafe => {
      const cafeIcon = window.L.divIcon({
        className: 'custom-cafe-marker',
        html: `<div style="background-color: #FEF08A; width: 32px; height: 32px; border-radius: 12px; border: 2px solid #18181B; box-shadow: 2px 2px 0px #18181B; display: flex; align-items: center; justify-content: center; font-size: 16px; cursor: pointer;">☕</div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16]
      });

      const dist = this.calculateDistance(this.userLocation.lat, this.userLocation.lng, cafe.lat, cafe.lng);

      const marker = window.L.marker([cafe.lat, cafe.lng], { icon: cafeIcon })
        .bindPopup(`
          <div style="font-family: 'Plus Jakarta Sans', sans-serif; padding: 4px;">
            <h4 style="font-weight: 900; margin: 0 0 4px 0; font-size: 13px;">${cafe.name}</h4>
            <p style="font-size: 11px; margin: 0 0 6px 0; color: #4B5563;">${cafe.address} • <b>${dist} km</b></p>
            <p style="font-size: 11px; margin: 0 0 6px 0;">⚡ ${cafe.wifiSpeed} • 🔌 ${cafe.outlets ? 'Outlets' : 'Few outlets'}</p>
            <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cafe.name + ' ' + cafe.address)}" target="_blank" style="display: inline-block; background-color: #BBF7D0; border: 1.5px solid #18181B; padding: 3px 8px; border-radius: 999px; font-size: 10px; font-weight: 800; color: #18181B; text-decoration: none;">Get Directions →</a>
          </div>
        `)
        .addTo(this.markersLayer);
    });
  },

  getFilteredCafes() {
    return this.cafes.filter(cafe => {
      // Query filter
      if (this.searchQuery) {
        const q = this.searchQuery.toLowerCase();
        const matches = cafe.name.toLowerCase().includes(q) || cafe.address.toLowerCase().includes(q);
        if (!matches) return false;
      }
      // Amenities
      if (this.activeFilters.wifi && !cafe.wifi) return false;
      if (this.activeFilters.outlets && !cafe.outlets) return false;
      if (this.activeFilters.quiet && !cafe.quiet) return false;
      if (this.activeFilters.budget && !cafe.budget) return false;
      if (this.activeFilters.openNow && !cafe.openNow) return false;

      return true;
    });
  },

  toggleFilter(key) {
    this.activeFilters[key] = !this.activeFilters[key];
    this.renderFilterPills();
    this.renderCafeList();
    this.renderMapMarkers();
  },

  renderFilterPills() {
    const filters = [
      { key: 'wifi', label: '⚡ Fast Wi-Fi' },
      { key: 'outlets', label: '🔌 Power Outlets' },
      { key: 'quiet', label: '🤫 Quiet Vibe' },
      { key: 'budget', label: '🏷️ Student Budget' },
      { key: 'openNow', label: '🟢 Open Now' }
    ];

    const container = document.getElementById('cafe-filters-container');
    if (!container) return;

    container.innerHTML = filters.map(f => {
      const active = this.activeFilters[f.key];
      return `
        <button
          onclick="window.StudySpotFinder.toggleFilter('${f.key}')"
          class="neo-btn px-3 py-1.5 rounded-full text-xs font-black border-2 border-charcoal-900 transition-all ${
            active ? 'bg-mint-300 text-charcoal-900 shadow-neo-sm' : 'bg-white hover:bg-zinc-100 text-charcoal-700'
          }"
        >
          ${f.label}
        </button>
      `;
    }).join('');
  },

  renderCafeList() {
    const container = document.getElementById('cafe-cards-container');
    if (!container) return;

    const filtered = this.getFilteredCafes();
    const favorites = window.DB.get('favoriteCafes') || [];

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="col-span-full p-8 text-center bg-zinc-50 rounded-2xl border-2 border-dashed border-zinc-200">
          <span class="text-3xl">☕</span>
          <h4 class="font-black text-sm text-charcoal-900 mt-2">No cafés match your study filters</h4>
          <p class="text-xs text-charcoal-600 mt-1">Try relaxing some filters or changing your search terms.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = filtered.map(cafe => {
      const dist = this.calculateDistance(this.userLocation.lat, this.userLocation.lng, cafe.lat, cafe.lng);
      const isFav = favorites.some(f => f.id === cafe.id || f.name === cafe.name);

      return `
        <div class="bento-card p-5 bg-white flex flex-col justify-between space-y-4 hover:-translate-y-1 transition-all">
          <div>
            <div class="flex justify-between items-start gap-2">
              <span class="text-[10px] font-black px-2.5 py-0.5 rounded-full border border-charcoal-900 ${
                cafe.openNow ? 'bg-mint-200 text-emerald-900' : 'bg-rose-100 text-rose-900'
              }">
                ${cafe.openNow ? '🟢 Open Now' : '🔴 Closed'}
              </span>
              <div class="flex items-center gap-1 text-xs font-black">
                <span>⭐</span>
                <span>${cafe.rating}</span>
                <span class="text-charcoal-500 font-mono text-[11px]">(${dist} km)</span>
              </div>
            </div>

            <h4 class="font-black text-base text-charcoal-900 mt-2">${cafe.name}</h4>
            <p class="text-xs text-charcoal-600 font-semibold mt-0.5">${cafe.address}</p>
            <p class="text-xs text-charcoal-700 font-bold mt-2.5 leading-relaxed bg-zinc-50 p-2.5 rounded-xl border border-zinc-200">
              "${cafe.description}"
            </p>

            <!-- Amenities Badges -->
            <div class="flex flex-wrap gap-1.5 mt-3">
              <span class="text-[10px] font-bold px-2 py-0.5 rounded-md bg-skyPop-100 border border-charcoal-900 text-charcoal-900">
                ⚡ ${cafe.wifiSpeed}
              </span>
              <span class="text-[10px] font-bold px-2 py-0.5 rounded-md ${cafe.outlets ? 'bg-butter-100' : 'bg-zinc-100'} border border-charcoal-900 text-charcoal-900">
                🔌 ${cafe.outlets ? 'Ample Outlets' : 'Few Outlets'}
              </span>
              <span class="text-[10px] font-bold px-2 py-0.5 rounded-md bg-lavender-100 border border-charcoal-900 text-charcoal-900">
                🤫 ${cafe.noiseLevel}
              </span>
              <span class="text-[10px] font-bold px-2 py-0.5 rounded-md bg-mint-100 border border-charcoal-900 text-charcoal-900">
                🏷️ ${cafe.priceRange}
              </span>
            </div>
          </div>

          <!-- Actions -->
          <div class="flex items-center justify-between pt-2 border-t border-zinc-100">
            <button
              onclick="window.StudySpotFinder.toggleFavorite('${cafe.id}')"
              class="neo-btn p-2 rounded-xl text-xs font-bold border border-charcoal-900 ${
                isFav ? 'bg-rose-200 text-rose-900' : 'bg-white hover:bg-zinc-100 text-charcoal-700'
              }"
              title="${isFav ? 'Remove from Saved Cafés' : 'Save as Favorite Study Spot'}"
            >
              ${isFav ? '❤️ Saved' : '🤍 Bookmark'}
            </button>

            <div class="flex items-center gap-1.5">
              <button
                onclick="window.StudySpotFinder.centerMapOnCafe(${cafe.lat}, ${cafe.lng})"
                class="neo-btn px-2.5 py-1.5 rounded-xl bg-butter-200 text-charcoal-900 text-xs font-black border border-charcoal-900"
              >
                🗺️ Show on Map
              </button>
              <a
                href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cafe.name + ' ' + cafe.address)}"
                target="_blank"
                rel="noopener noreferrer"
                class="neo-btn px-3 py-1.5 rounded-xl bg-mint-300 text-charcoal-900 text-xs font-black border border-charcoal-900 flex items-center gap-1 shadow-neo-sm"
              >
                <span>Navigate</span>
                <span>↗</span>
              </a>
            </div>
          </div>
        </div>
      `;
    }).join('');
  },

  centerMapOnCafe(lat, lng) {
    if (this.map) {
      this.map.setView([lat, lng], 15);
      window.scrollTo({ top: document.getElementById('cafe-leaflet-map').offsetTop - 80, behavior: 'smooth' });
    }
  },

  toggleFavorite(cafeId) {
    const cafe = this.cafes.find(c => c.id === cafeId);
    if (!cafe) return;

    let favorites = window.DB.get('favoriteCafes') || [];
    const index = favorites.findIndex(f => f.id === cafeId || f.name === cafe.name);

    if (index !== -1) {
      favorites.splice(index, 1);
    } else {
      favorites.push({
        id: cafe.id,
        name: cafe.name,
        address: cafe.address,
        rating: cafe.rating,
        wifi: cafe.wifiSpeed,
        outlets: cafe.outlets ? 'Available' : 'Few',
        notes: cafe.description
      });
    }

    window.DB.set('favoriteCafes', favorites);
    this.renderCafeList();
  },

  bindEvents() {
    const searchInput = document.getElementById('cafe-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.searchQuery = e.target.value.trim();
        this.renderCafeList();
        this.renderMapMarkers();
      });
    }
  }
};
