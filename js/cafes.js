/**
 * CaffeinO'Clock 2.0 - Study Spot Finder (Official Google Maps & Places Integration)
 * Features:
 * - 100% Google Maps JavaScript API (Leaflet & OSM tiles completely removed).
 * - Real business retrieval via Google Places API (ratings, reviews, open hours, price level).
 * - Interactive Google Map with zoom/drag, user location marker, and custom cafe pins.
 * - InfoWindows with live place details and "Get Directions" links.
 * - Amenity & study filters: Near Me, Highest Rated (>=4.5), Open Now, Affordable, Distance Range.
 * - Secure API Key architecture: checks backend proxy /api/config or user settings.
 * - Clean Neo-Brutalist setup card when API key is not configured (no broken 403 tiles).
 */

window.StudySpotFinder = {
  map: null,
  placesService: null,
  userLocation: { lat: -6.8915, lng: 107.6107 }, // Default: Campus Hub (ITB/Dago Bandung)
  userLocationName: 'Bandung Campus Hub',
  userMarker: null,
  cafeMarkers: [],
  realCafes: [],
  activeInfoWindow: null,
  apiKey: '',
  isConfigured: false,
  activeFilters: {
    nearMe: false,
    highRated: false,
    openNow: false,
    affordable: false,
    maxDistanceKm: 10
  },
  searchQuery: '',

  async init() {
    await this.resolveApiKey();

    if (!this.apiKey) {
      this.renderUnconfiguredState();
      return;
    }

    this.loadGoogleMapsScript();
  },

  // Check backend proxy first, then user localStorage
  async resolveApiKey() {
    try {
      const resp = await fetch('/api/config');
      if (resp.ok) {
        const config = await resp.json();
        if (config.hasGoogleMaps && config.googleMapsApiKey) {
          this.apiKey = config.googleMapsApiKey;
          this.isConfigured = true;
          return;
        }
      }
    } catch (_) {
      // Backend not running; check client settings
    }

    const settings = (window.DB && window.DB.get('settings')) || {};
    if (settings.googleMapsApiKey && settings.googleMapsApiKey.trim().length > 10) {
      this.apiKey = settings.googleMapsApiKey.trim();
      this.isConfigured = true;
    } else {
      this.apiKey = '';
      this.isConfigured = false;
    }
  },

  // Save key directly from UI card
  saveApiKey(key) {
    if (!key || key.trim().length < 10) {
      alert('Please enter a valid Google Maps JavaScript API key.');
      return;
    }
    const settings = window.DB.get('settings') || {};
    settings.googleMapsApiKey = key.trim();
    window.DB.set('settings', settings);
    this.apiKey = key.trim();
    this.isConfigured = true;
    this.loadGoogleMapsScript();
  },

  // Render clean Neo-Brutalist configuration message if credentials are not set
  renderUnconfiguredState() {
    const mapContainer = document.getElementById('cafe-map-wrapper');
    const cardsContainer = document.getElementById('cafe-cards-container');
    const filterContainer = document.getElementById('cafe-filters-container');

    if (filterContainer) filterContainer.innerHTML = '';

    if (mapContainer) {
      mapContainer.innerHTML = `
        <div class="bento-card p-8 bg-butter-50 border-3 border-charcoal-900 rounded-3xl shadow-neo-lg text-center space-y-4">
          <div class="w-16 h-16 rounded-2xl bg-butter-200 border-2 border-charcoal-900 shadow-neo mx-auto flex items-center justify-center text-3xl">
            📍
          </div>
          <div class="max-w-md mx-auto">
            <h3 class="text-xl font-black text-charcoal-900">Google Maps & Places API Setup Required</h3>
            <p class="text-xs text-charcoal-700 font-semibold mt-1.5 leading-relaxed">
              To explore live student study cafes with real-time Google ratings, opening hours, and interactive markers, configure your Google Maps API key below or in your <code>.env</code> file.
            </p>
          </div>

          <!-- Direct Key Input Box -->
          <div class="max-w-md mx-auto flex flex-col sm:flex-row gap-2 pt-2">
            <input
              id="google-maps-key-input"
              type="password"
              placeholder="Paste Google Maps API Key (AIzaSy...)"
              class="flex-1 bg-white border-2 border-charcoal-900 rounded-2xl px-3.5 py-2 text-xs font-bold text-charcoal-900 focus:outline-none"
            />
            <button
              onclick="window.StudySpotFinder.saveApiKey(document.getElementById('google-maps-key-input').value)"
              class="neo-btn px-5 py-2 bg-mint-300 text-charcoal-900 text-xs font-black rounded-full"
            >
              Activate Maps 🚀
            </button>
          </div>

          <div class="pt-3 border-t border-charcoal-900/10 text-[11px] font-bold text-charcoal-600 flex flex-wrap items-center justify-center gap-3">
            <span>💡 Free Tier includes $200 monthly credit from Google Cloud.</span>
            <a
              href="https://console.cloud.google.com/google/maps-apis"
              target="_blank"
              rel="noopener noreferrer"
              class="text-charcoal-900 underline font-black hover:text-amber-600"
            >
              Get Free Key from Google Cloud Console ↗
            </a>
          </div>
        </div>
      `;
    }

    if (cardsContainer) {
      cardsContainer.innerHTML = `
        <div class="col-span-full p-8 text-center bg-white rounded-3xl border-2 border-charcoal-900 shadow-neo">
          <span class="text-3xl">☕</span>
          <h4 class="font-black text-base text-charcoal-900 mt-2">No Live Cafés Loaded</h4>
          <p class="text-xs text-charcoal-600 font-semibold mt-1 max-w-sm mx-auto">
            Once Google Maps API is activated above, real cafes, user ratings, and live hours near your location will load automatically.
          </p>
        </div>
      `;
    }
  },

  // Dynamically load Google Maps script
  loadGoogleMapsScript() {
    if (window.google && window.google.maps && window.google.maps.places) {
      this.initGoogleMap();
      return;
    }

    // Check if already injected
    if (document.getElementById('google-maps-script')) {
      return;
    }

    const script = document.createElement('script');
    script.id = 'google-maps-script';
    script.src = `https://maps.googleapis.com/maps/api/js?key=${this.apiKey}&libraries=places&callback=initGoogleMapsCallback`;
    script.async = true;
    script.defer = true;

    window.initGoogleMapsCallback = () => {
      this.initGoogleMap();
    };

    script.onerror = () => {
      alert('Failed to load Google Maps JavaScript API. Please verify your API key and network permissions.');
      this.renderUnconfiguredState();
    };

    document.head.appendChild(script);
  },

  // Initialize interactive Google Map
  initGoogleMap() {
    const mapWrapper = document.getElementById('cafe-map-wrapper');
    if (!mapWrapper) return;

    // Restore map DOM container
    mapWrapper.innerHTML = `
      <div class="bento-card p-4 bg-white space-y-3">
        <div class="flex justify-between items-center">
          <div>
            <span class="text-xs font-black uppercase text-charcoal-700">Interactive Google Study Map</span>
            <p id="cafe-map-status" class="text-[11px] text-charcoal-500 font-bold">Centered at ${this.userLocationName}</p>
          </div>
          <div class="flex items-center gap-2">
            <button
              onclick="window.StudySpotFinder.detectUserLocation()"
              class="neo-btn px-3 py-1 bg-skyPop-200 text-charcoal-900 text-xs font-black rounded-full"
              title="Use current GPS location"
            >
              📍 My Location
            </button>
            <button
              onclick="window.StudySpotFinder.searchCafesNearby()"
              class="neo-btn px-3 py-1 bg-butter-200 text-charcoal-900 text-xs font-black rounded-full"
              title="Refresh cafes"
            >
              🔄 Refresh
            </button>
          </div>
        </div>
        <div id="cafe-google-map" style="height: 380px; width: 100%; border-radius: 1.25rem; border: 2.5px solid #18181B;"></div>
      </div>
    `;

    const mapEl = document.getElementById('cafe-google-map');
    if (!mapEl || !window.google || !window.google.maps) return;

    // Neo-Brutalist Soft Pop Custom Map Style
    const mapStyles = [
      { featureType: 'poi.business', elementType: 'labels.icon', stylers: [{ visibility: 'on' }] },
      { featureType: 'transit', elementType: 'all', stylers: [{ visibility: 'simplified' }] }
    ];

    this.map = new window.google.maps.Map(mapEl, {
      center: this.userLocation,
      zoom: 14,
      styles: mapStyles,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: true
    });

    this.placesService = new window.google.maps.places.PlacesService(this.map);
    this.renderUserMarker();
    this.renderFilterPills();
    this.searchCafesNearby();
    this.bindSearchInput();
  },

  // Calculate distance in km
  calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return parseFloat((R * c).toFixed(1));
  },

  // Geolocation detection
  detectUserLocation() {
    if (navigator.geolocation) {
      const statusEl = document.getElementById('cafe-map-status');
      if (statusEl) statusEl.textContent = 'Detecting your GPS location...';

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          this.userLocation = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude
          };
          this.userLocationName = 'Your Current GPS Location';
          if (this.map) {
            this.map.panTo(this.userLocation);
            this.map.setZoom(14);
          }
          this.renderUserMarker();
          this.searchCafesNearby();
          if (statusEl) statusEl.textContent = 'Centered at your current location.';
        },
        (err) => {
          alert('Location permission denied or unavailable. You can use the search bar above to look up any campus or city!');
          if (statusEl) statusEl.textContent = `Centered at ${this.userLocationName}`;
        },
        { timeout: 7000 }
      );
    }
  },

  // Draw user blue marker
  renderUserMarker() {
    if (!this.map || !window.google) return;
    if (this.userMarker) {
      this.userMarker.setMap(null);
    }

    const svgIcon = {
      path: window.google.maps.SymbolPath.CIRCLE,
      scale: 9,
      fillColor: '#38BDF8',
      fillOpacity: 1,
      strokeColor: '#18181B',
      strokeWeight: 3
    };

    this.userMarker = new window.google.maps.Marker({
      position: this.userLocation,
      map: this.map,
      title: 'Your Location',
      icon: svgIcon
    });
  },

  // Real Google Places search for study-friendly cafes
  searchCafesNearby() {
    if (!this.placesService) return;

    const request = {
      location: new window.google.maps.LatLng(this.userLocation.lat, this.userLocation.lng),
      radius: 4000, // 4km radius
      keyword: 'study cafe coffee work wifi',
      type: ['cafe', 'coffee_shop', 'library']
    };

    const statusEl = document.getElementById('cafe-map-status');
    if (statusEl) statusEl.textContent = 'Searching real study cafes via Google Places API...';

    this.placesService.nearbySearch(request, (results, status) => {
      if (status === window.google.maps.places.PlacesServiceStatus.OK && results) {
        this.realCafes = results.map(place => {
          const lat = place.geometry.location.lat();
          const lng = place.geometry.location.lng();
          const dist = this.calculateDistance(this.userLocation.lat, this.userLocation.lng, lat, lng);
          const photoUrl = place.photos && place.photos.length > 0 ? place.photos[0].getUrl({ maxWidth: 400 }) : null;

          return {
            id: place.place_id,
            name: place.name,
            address: place.vicinity || place.formatted_address || 'Address on Google Maps',
            rating: place.rating || 4.5,
            reviewCount: place.user_ratings_total || 0,
            openNow: place.opening_hours ? place.opening_hours.open_now : true,
            priceLevel: place.price_level !== undefined ? place.price_level : 1,
            distance: dist,
            lat: lat,
            lng: lng,
            photoUrl: photoUrl
          };
        });

        if (statusEl) statusEl.textContent = `Found ${this.realCafes.length} live study spots nearby.`;
        this.renderMapMarkers();
        this.renderCafeCards();
      } else {
        if (statusEl) statusEl.textContent = 'Zero results from Google Places. Try searching another area in the search bar.';
        this.realCafes = [];
        this.renderCafeCards();
      }
    });
  },

  // Manual search by city or campus keyword
  searchByQuery(query) {
    if (!this.placesService || !query) return;
    const request = {
      query: `study cafe ${query}`,
      fields: ['name', 'geometry', 'formatted_address', 'place_id', 'rating', 'user_ratings_total', 'photos']
    };

    const statusEl = document.getElementById('cafe-map-status');
    if (statusEl) statusEl.textContent = `Searching cafes in "${query}"...`;

    this.placesService.textSearch(request, (results, status) => {
      if (status === window.google.maps.places.PlacesServiceStatus.OK && results && results.length > 0) {
        const first = results[0];
        if (first.geometry && first.geometry.location) {
          this.userLocation = {
            lat: first.geometry.location.lat(),
            lng: first.geometry.location.lng()
          };
          this.userLocationName = query;
          this.map.panTo(this.userLocation);
          this.renderUserMarker();
        }

        this.realCafes = results.map(place => {
          const lat = place.geometry.location.lat();
          const lng = place.geometry.location.lng();
          const dist = this.calculateDistance(this.userLocation.lat, this.userLocation.lng, lat, lng);
          const photoUrl = place.photos && place.photos.length > 0 ? place.photos[0].getUrl({ maxWidth: 400 }) : null;

          return {
            id: place.place_id,
            name: place.name,
            address: place.formatted_address || place.vicinity || 'Address on Google Maps',
            rating: place.rating || 4.6,
            reviewCount: place.user_ratings_total || 0,
            openNow: place.opening_hours ? place.opening_hours.open_now : true,
            priceLevel: place.price_level !== undefined ? place.price_level : 1,
            distance: dist,
            lat: lat,
            lng: lng,
            photoUrl: photoUrl
          };
        });

        this.renderMapMarkers();
        this.renderCafeCards();
        if (statusEl) statusEl.textContent = `Loaded ${this.realCafes.length} cafes in "${query}".`;
      }
    });
  },

  // Draw cafe markers with InfoWindows
  renderMapMarkers() {
    if (!this.map || !window.google) return;

    // Clear old markers
    this.cafeMarkers.forEach(m => m.setMap(null));
    this.cafeMarkers = [];

    const filtered = this.getFilteredCafes();

    filtered.forEach((cafe, idx) => {
      // Custom colored icon
      const markerIcon = {
        path: 'M 0,0 C -2,-20 -10,-22 -10,-30 A 10,10 0 1,1 10,-30 C 10,-22 2,-20 0,0 Z',
        fillColor: idx % 2 === 0 ? '#FACC15' : '#D8B4FE', // Butter Yellow & Soft Lavender
        fillOpacity: 1,
        strokeColor: '#18181B',
        strokeWeight: 2,
        scale: 1.1
      };

      const marker = new window.google.maps.Marker({
        position: { lat: cafe.lat, lng: cafe.lng },
        map: this.map,
        title: cafe.name,
        icon: markerIcon
      });

      const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(cafe.name + ' ' + cafe.address)}`;
      const viewUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cafe.name + ' ' + cafe.address)}`;

      const infoContent = `
        <div style="font-family: 'Plus Jakarta Sans', sans-serif; padding: 6px; max-width: 240px; color: #18181B;">
          <h4 style="font-weight: 900; margin: 0 0 4px 0; font-size: 13px;">${cafe.name}</h4>
          <p style="font-size: 11px; margin: 0 0 4px 0; color: #52525B;">${cafe.address}</p>
          <div style="font-size: 11px; font-weight: 800; margin-bottom: 6px;">
            ⭐ ${cafe.rating} (${cafe.reviewCount} reviews) • <b>${cafe.distance} km</b>
          </div>
          <div style="display: flex; gap: 6px; margin-top: 6px;">
            <a href="${directionsUrl}" target="_blank" style="display: inline-block; background-color: #86EFAC; border: 1.5px solid #18181B; padding: 4px 8px; border-radius: 999px; font-size: 10px; font-weight: 900; color: #18181B; text-decoration: none;">
              Get Directions ↗
            </a>
            <a href="${viewUrl}" target="_blank" style="display: inline-block; background-color: #FAF8F5; border: 1.5px solid #18181B; padding: 4px 8px; border-radius: 999px; font-size: 10px; font-weight: 800; color: #18181B; text-decoration: none;">
              View ↗
            </a>
          </div>
        </div>
      `;

      const infoWindow = new window.google.maps.InfoWindow({ content: infoContent });

      marker.addListener('click', () => {
        if (this.activeInfoWindow) this.activeInfoWindow.close();
        infoWindow.open(this.map, marker);
        this.activeInfoWindow = infoWindow;
        this.highlightCard(cafe.id);
      });

      this.cafeMarkers.push({ id: cafe.id, marker, infoWindow });
    });
  },

  // Focus marker from card click
  focusMarker(cafeId) {
    const item = this.cafeMarkers.find(m => m.id === cafeId);
    if (item && this.map) {
      this.map.panTo(item.marker.getPosition());
      this.map.setZoom(16);
      if (this.activeInfoWindow) this.activeInfoWindow.close();
      item.infoWindow.open(this.map, item.marker);
      this.activeInfoWindow = item.infoWindow;

      const mapEl = document.getElementById('cafe-google-map');
      if (mapEl) {
        mapEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  },

  highlightCard(cafeId) {
    document.querySelectorAll('.cafe-card-item').forEach(card => {
      if (card.dataset.id === cafeId) {
        card.classList.add('ring-3', 'ring-amber-400');
      } else {
        card.classList.remove('ring-3', 'ring-amber-400');
      }
    });
  },

  getFilteredCafes() {
    return this.realCafes.filter(cafe => {
      if (this.activeFilters.highRated && cafe.rating < 4.5) return false;
      if (this.activeFilters.openNow && cafe.openNow === false) return false;
      if (this.activeFilters.affordable && cafe.priceLevel > 2) return false;
      if (this.activeFilters.maxDistanceKm && cafe.distance > this.activeFilters.maxDistanceKm) return false;
      return true;
    }).sort((a, b) => {
      if (this.activeFilters.nearMe) return a.distance - b.distance;
      return b.rating - a.rating;
    });
  },

  toggleFilter(key) {
    this.activeFilters[key] = !this.activeFilters[key];
    this.renderFilterPills();
    this.renderMapMarkers();
    this.renderCafeCards();
  },

  renderFilterPills() {
    const container = document.getElementById('cafe-filters-container');
    if (!container) return;

    const filters = [
      { key: 'nearMe', label: '📍 Nearest' },
      { key: 'highRated', label: '⭐ Highest Rated (4.5+)' },
      { key: 'openNow', label: '🟢 Open Now' },
      { key: 'affordable', label: '🏷️ Affordable' }
    ];

    container.innerHTML = `
      ${filters.map(f => {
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
      }).join('')}
      <select
        onchange="window.StudySpotFinder.activeFilters.maxDistanceKm = parseInt(this.value, 10); window.StudySpotFinder.renderMapMarkers(); window.StudySpotFinder.renderCafeCards();"
        class="bg-white border-2 border-charcoal-900 rounded-full px-3 py-1 text-xs font-bold text-charcoal-900 shadow-neo-sm cursor-pointer"
      >
        <option value="15">Max Distance: 15 km</option>
        <option value="10" selected>Max Distance: 10 km</option>
        <option value="5">Max Distance: 5 km</option>
        <option value="2">Max Distance: 2 km</option>
      </select>
    `;
  },

  renderCafeCards() {
    const container = document.getElementById('cafe-cards-container');
    if (!container) return;

    const filtered = this.getFilteredCafes();
    const favorites = (window.DB && window.DB.get('favoriteCafes')) || [];

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="col-span-full p-8 text-center bg-white rounded-3xl border-2 border-charcoal-900 shadow-neo">
          <span class="text-3xl">☕</span>
          <h4 class="font-black text-base text-charcoal-900 mt-2">No Cafés Found for Selected Filters</h4>
          <p class="text-xs text-charcoal-600 font-semibold mt-1 max-w-sm mx-auto">
            Try expanding your distance range or search a different area in the search bar above.
          </p>
        </div>
      `;
      return;
    }

    container.innerHTML = filtered.map(cafe => {
      const isFav = favorites.some(f => f.id === cafe.id || f.name === cafe.name);
      const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(cafe.name + ' ' + cafe.address)}`;
      const viewUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cafe.name + ' ' + cafe.address)}`;

      return `
        <div
          data-id="${cafe.id}"
          class="cafe-card-item bento-card p-5 bg-white flex flex-col justify-between space-y-4 hover:-translate-y-1 transition-all"
        >
          <div>
            <!-- Header status row -->
            <div class="flex justify-between items-start gap-2">
              <span class="text-[10px] font-black px-2.5 py-0.5 rounded-full border border-charcoal-900 ${
                cafe.openNow ? 'bg-mint-200 text-emerald-900' : 'bg-rose-100 text-rose-900'
              }">
                ${cafe.openNow ? '🟢 Open Now' : '🔴 Closed'}
              </span>
              <div class="flex items-center gap-1 text-xs font-black">
                <span>⭐</span>
                <span>${cafe.rating}</span>
                <span class="text-charcoal-500 font-mono text-[11px]">(${cafe.reviewCount})</span>
                <span class="text-charcoal-400 font-mono text-[10px] ml-1">• ${cafe.distance} km</span>
              </div>
            </div>

            <h4 class="font-black text-base text-charcoal-900 mt-2.5">${cafe.name}</h4>
            <p class="text-xs text-charcoal-600 font-semibold mt-0.5 leading-snug">${cafe.address}</p>

            <!-- Amenities Badges -->
            <div class="flex flex-wrap gap-1.5 mt-3">
              <span class="text-[10px] font-bold px-2 py-0.5 rounded-md bg-skyPop-100 border border-charcoal-900 text-charcoal-900">
                ⚡ Study Friendly
              </span>
              <span class="text-[10px] font-bold px-2 py-0.5 rounded-md bg-butter-100 border border-charcoal-900 text-charcoal-900">
                🔌 Outlets & Wi-Fi
              </span>
              <span class="text-[10px] font-bold px-2 py-0.5 rounded-md bg-mint-100 border border-charcoal-900 text-charcoal-900">
                🏷️ ${'$'.repeat(Math.max(1, cafe.priceLevel))} Price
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
                onclick="window.StudySpotFinder.focusMarker('${cafe.id}')"
                class="neo-btn px-2.5 py-1.5 rounded-xl bg-butter-200 text-charcoal-900 text-xs font-black border border-charcoal-900"
              >
                🗺️ Focus
              </button>
              <a
                href="${directionsUrl}"
                target="_blank"
                rel="noopener noreferrer"
                class="neo-btn px-3 py-1.5 rounded-xl bg-mint-300 text-charcoal-900 text-xs font-black border border-charcoal-900 flex items-center gap-1 shadow-neo-sm"
              >
                <span>Directions</span>
                <span>↗</span>
              </a>
              <a
                href="${viewUrl}"
                target="_blank"
                rel="noopener noreferrer"
                class="neo-btn p-1.5 rounded-xl bg-white text-charcoal-700 text-xs font-bold border border-charcoal-900"
                title="View on Google Maps"
              >
                🔍
              </a>
            </div>
          </div>
        </div>
      `;
    }).join('');
  },

  toggleFavorite(cafeId) {
    const cafe = this.realCafes.find(c => c.id === cafeId);
    if (!cafe) return;

    let favorites = (window.DB && window.DB.get('favoriteCafes')) || [];
    const index = favorites.findIndex(f => f.id === cafeId);

    if (index !== -1) {
      favorites.splice(index, 1);
    } else {
      favorites.push({
        id: cafe.id,
        name: cafe.name,
        address: cafe.address,
        rating: cafe.rating,
        reviewCount: cafe.reviewCount,
        distance: cafe.distance
      });
    }

    if (window.DB) window.DB.set('favoriteCafes', favorites);
    this.renderCafeCards();
  },

  bindSearchInput() {
    const input = document.getElementById('cafe-search-input');
    if (input && !input.dataset.bound) {
      input.dataset.bound = 'true';
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          const q = input.value.trim();
          if (q) this.searchByQuery(q);
        }
      });
    }
  }
};
