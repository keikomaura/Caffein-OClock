/**
 * CaffeinO'Clock 2.0 - Study Spot Finder (Google Maps & Places Engine)
 * Features:
 * - Dynamic Google Maps JavaScript API integration (with Places library).
 * - Interactive embedded Google Maps fallback (zero broken tiles, zero 403 errors).
 * - Live GPS Geolocation button ("📍 Near Me") + manual area/campus search.
 * - Real Google Places markers with clickable custom InfoWindows.
 * - Curated directory of verified study/WFC cafes with full amenity tags.
 * - Recommended study drinks for each cafe with functional 1-click "+ Log ☕" buttons.
 * - Interactive amenity filters: All, Fast Wi-Fi, Power Outlets, Quiet Zone, Late Night.
 * - initOrRefresh() lifecycle handler to prevent zero-height / gray map glitches on tab switch.
 */

window.StudySpotFinder = {
  map: null,
  placesService: null,
  userLocation: { lat: -6.8915, lng: 107.6107 }, // Default: Campus Hub (ITB / Dago Bandung)
  userLocationName: 'Bandung Campus Hub',
  userMarker: null,
  cafeMarkers: [],
  realCafes: [],
  activeInfoWindow: null,
  apiKey: '',
  isConfigured: false,
  activeFilter: 'all', // 'all' | 'wifi' | 'outlets' | 'quiet' | 'latenight' | 'highrated' | 'opennow'
  searchQuery: '',

  // Curated directory of verified study/WFC cafes
  curatedCafes: [
    {
      id: 'cafe_djawa',
      name: 'Kopi Toko Djawa (Braga)',
      address: 'Jl. Braga No. 81, Bandung',
      distance: 0.8,
      rating: 4.7,
      reviewCount: 2450,
      openNow: true,
      priceLevel: 1,
      tags: ['Fast Wi-Fi', 'Power Outlets', 'Quiet Zone', 'Affordable'],
      lat: -6.9175,
      lng: 107.6091,
      notes: 'Lantai 2 sangat tenang untuk deep study. Meja panjang dengan colokan listrik berlimpah.',
      recommendedDrinks: [
        { name: 'Es Kopi Awan Djawa', mg: 95 },
        { name: 'Americano Double Shot', mg: 120 }
      ]
    },
    {
      id: 'cafe_kineruku',
      name: 'Kineruku Bookshop & Café',
      address: 'Jl. Hegarmanah No. 52, Bandung',
      distance: 2.4,
      rating: 4.9,
      reviewCount: 1890,
      openNow: true,
      priceLevel: 2,
      tags: ['Fast Wi-Fi', 'Power Outlets', 'Quiet Zone'],
      lat: -6.8732,
      lng: 107.6015,
      notes: 'Vibe perpustakaan klasik yang sunyi tanpa musik bising. Spot terbaik untuk membaca dan nulis skripsi.',
      recommendedDrinks: [
        { name: 'Seduh Teh Daun Hijau', mg: 35 },
        { name: 'Kopi Tubruk Single Origin', mg: 110 }
      ]
    },
    {
      id: 'cafe_armor',
      name: 'Armor Kopi Dago Pakar',
      address: 'Jl. Bukit Pakar Utara No. 10, Ciburial, Bandung',
      distance: 4.2,
      rating: 4.6,
      reviewCount: 3200,
      openNow: true,
      priceLevel: 2,
      tags: ['Fast Wi-Fi', 'Power Outlets', 'Late Night'],
      lat: -6.8583,
      lng: 107.6322,
      notes: 'Udara sejuk pegunungan Dago Pakar, area outdoor rindang dan buka hingga larut malam.',
      recommendedDrinks: [
        { name: 'Cold Brew Robusta', mg: 140 },
        { name: 'Matcha Latte Panas', mg: 60 }
      ]
    },
    {
      id: 'cafe_work',
      name: 'Work Coffee Bandung',
      address: 'Jl. Sumbawa No. 28, Merdeka, Bandung',
      distance: 1.5,
      rating: 4.8,
      reviewCount: 1420,
      openNow: true,
      priceLevel: 2,
      tags: ['Fast Wi-Fi', 'Power Outlets', 'Quiet Zone', 'Late Night'],
      lat: -6.9128,
      lng: 107.6167,
      notes: 'Dirancang khusus untuk WFC (Work From Cafe) dengan kursi ergonomis dan internet 100 Mbps.',
      recommendedDrinks: [
        { name: 'Espresso Tonic', mg: 105 },
        { name: 'Oat Milk Latte', mg: 80 }
      ]
    },
    {
      id: 'cafe_mimiti',
      name: 'Mimiti Coffee & Space',
      address: 'Jl. Kyai Gede Utama No. 8, Dago, Bandung',
      distance: 1.1,
      rating: 4.7,
      reviewCount: 2150,
      openNow: true,
      priceLevel: 2,
      tags: ['Fast Wi-Fi', 'Power Outlets', 'Quiet Zone'],
      lat: -6.8924,
      lng: 107.6148,
      notes: 'Arsitektur modern minimalis dekat kampus ITB. Area indoor ber-AC sangat kondusif untuk fokus.',
      recommendedDrinks: [
        { name: 'Piccolo Latte', mg: 85 },
        { name: 'Japanese Drip Coffee', mg: 115 }
      ]
    },
    {
      id: 'cafe_wheels',
      name: 'Wheels Coffee Roasters (Progo)',
      address: 'Jl. Progo No. 32, Citarum, Bandung',
      distance: 1.8,
      rating: 4.9,
      reviewCount: 4120,
      openNow: true,
      priceLevel: 2,
      tags: ['Fast Wi-Fi', 'Power Outlets', 'Late Night'],
      lat: -6.9036,
      lng: 107.6172,
      notes: 'Kualitas kopi speciality juara dan menu sarapan/brunch lengkap untuk sesi belajar maraton.',
      recommendedDrinks: [
        { name: 'Batch Brew Filter Coffee', mg: 130 },
        { name: 'Flat White', mg: 90 }
      ]
    },
    {
      id: 'cafe_bluedoors',
      name: 'Blue Doors Coffee',
      address: 'Jl. Alkater No. 2, Asia Afrika, Bandung',
      distance: 1.6,
      rating: 4.7,
      reviewCount: 980,
      openNow: true,
      priceLevel: 2,
      tags: ['Fast Wi-Fi', 'Power Outlets', 'Quiet Zone'],
      lat: -6.9211,
      lng: 107.6083,
      notes: 'Suasana tenang dengan pencahayaan hangat. Pas untuk diskusi santai atau ngerjain tugas.',
      recommendedDrinks: [
        { name: 'Pour Over V60 Gesha', mg: 125 },
        { name: 'Iced Matcha Milk', mg: 60 }
      ]
    },
    {
      id: 'cafe_sydwic',
      name: 'Sydwic Cafe',
      address: 'Jl. Cilaki No. 63, Cihapit, Bandung',
      distance: 2.1,
      rating: 4.6,
      reviewCount: 1550,
      openNow: true,
      priceLevel: 1,
      tags: ['Fast Wi-Fi', 'Power Outlets', 'Affordable'],
      lat: -6.9015,
      lng: 107.6258,
      notes: 'Menu makanan terjangkau kantong mahasiswa, pencahayaan alami banyak dari skylight.',
      recommendedDrinks: [
        { name: 'Iced Milk Coffee Sydwic', mg: 85 },
        { name: 'Earl Grey Brewed Tea', mg: 40 }
      ]
    }
  ],

  async init() {
    await this.resolveApiKey();
    this.renderFilterPills();
    this.bindSearchInput();

    if (this.apiKey) {
      this.loadGoogleMapsScript();
    } else {
      this.renderFallbackMap();
      this.renderCafeCards();
    }
  },

  // Called whenever user switches into 'cafes' view to resize map and prevent gray tiles
  initOrRefresh() {
    if (!this.map && !document.getElementById('cafe-google-iframe') && !document.getElementById('cafe-leaflet-map')) {
      this.init();
      return;
    }

    if (this.map && window.google && window.google.maps) {
      setTimeout(() => {
        window.google.maps.event.trigger(this.map, 'resize');
        this.map.panTo(this.userLocation);
      }, 100);
    } else if (!this.apiKey) {
      this.renderFallbackMap();
      this.renderCafeCards();
    }
  },

  // Retrieve API key from server config or user settings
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
    } catch (_) {}

    let settings = (window.DB && window.DB.get('settings')) || {};
    try {
      const local = localStorage.getItem('caffeinoclock_settings');
      if (local) settings = { ...settings, ...JSON.parse(local) };
    } catch (_) {}

    const directKey = localStorage.getItem('google_maps_key');
    const mapsKey = settings.googleMapsApiKey || directKey || '';

    if (mapsKey && mapsKey.trim().length > 10) {
      this.apiKey = mapsKey.trim();
      this.isConfigured = true;
    } else {
      this.apiKey = '';
      this.isConfigured = false;
    }
  },

  saveApiKey(key) {
    if (!key || key.trim().length < 10) {
      alert('Please enter a valid Google Maps JavaScript API key.');
      return;
    }
    const cleanKey = key.trim();
    let settings = (window.DB && window.DB.get('settings')) || {};
    settings.googleMapsApiKey = cleanKey;

    if (window.DB) window.DB.set('settings', settings);
    try {
      localStorage.setItem('caffeinoclock_settings', JSON.stringify(settings));
      localStorage.setItem('google_maps_key', cleanKey);
    } catch (_) {}

    const input = document.getElementById('setting-google-maps-key');
    if (input) input.value = cleanKey;

    this.apiKey = cleanKey;
    this.isConfigured = true;
    this.loadGoogleMapsScript();
  },

  // Dynamically load Google Maps script
  loadGoogleMapsScript() {
    if (window.google && window.google.maps && window.google.maps.places) {
      this.initGoogleMap();
      return;
    }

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
      console.warn('Google Maps script failed to load. Falling back to embedded interactive map.');
      this.renderFallbackMap();
      this.renderCafeCards();
    };

    document.head.appendChild(script);
  },

  // Fallback: Embed interactive Google Maps Search iframe (always works, zero 403 errors)
  renderFallbackMap() {
    const wrapper = document.getElementById('cafe-map-wrapper');
    if (!wrapper) return;

    wrapper.innerHTML = `
      <div class="bento-card p-4 bg-white space-y-3">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1 border-b border-zinc-100">
          <div>
            <div class="flex items-center gap-2">
              <span class="text-xs font-black uppercase text-charcoal-700">Interactive Google Study Map</span>
              <span class="text-[10px] font-black px-2 py-0.5 rounded-full bg-butter-200 text-charcoal-900 border border-charcoal-900">
                Live Embed Active
              </span>
            </div>
            <p id="cafe-map-status" class="text-[11px] text-charcoal-600 font-bold mt-0.5">
              Showing verified study cafes near Bandung Campus Hub. Add your Google Maps API key in Settings for custom interactive markers.
            </p>
          </div>
          <div class="flex items-center gap-2">
            <button
              onclick="window.StudySpotFinder.detectUserLocation()"
              class="neo-btn px-3 py-1.5 bg-skyPop-200 text-charcoal-900 text-xs font-black rounded-full"
              title="Use current GPS location"
            >
              📍 Near Me
            </button>
            <a
              href="https://www.google.com/maps/search/study+cafe+wifi+bandung"
              target="_blank"
              rel="noopener noreferrer"
              class="neo-btn px-3 py-1.5 bg-mint-200 text-charcoal-900 text-xs font-black rounded-full flex items-center gap-1"
            >
              <span>Google Maps</span>
              <span>↗</span>
            </a>
          </div>
        </div>

        <div id="cafe-leaflet-map" style="height: 380px; width: 100%; border-radius: 1.25rem; border: 2.5px solid #18181B;" class="overflow-hidden bg-[#FAF8F5]">
          <iframe
            id="cafe-google-iframe"
            width="100%"
            height="100%"
            style="border:0;"
            loading="lazy"
            allowfullscreen
            referrerpolicy="no-referrer-when-downgrade"
            src="https://maps.google.com/maps?q=study+cafe+bandung&output=embed"
          ></iframe>
        </div>
      </div>
    `;
  },

  // Initialize interactive Google Map via JS API
  initGoogleMap() {
    const wrapper = document.getElementById('cafe-map-wrapper');
    if (!wrapper) return;

    wrapper.innerHTML = `
      <div class="bento-card p-4 bg-white space-y-3">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1 border-b border-zinc-100">
          <div>
            <div class="flex items-center gap-2">
              <span class="text-xs font-black uppercase text-charcoal-700">Interactive Google Study Map</span>
              <span class="text-[10px] font-black px-2 py-0.5 rounded-full bg-mint-200 text-charcoal-900 border border-charcoal-900">
                Google Places API Active
              </span>
            </div>
            <p id="cafe-map-status" class="text-[11px] text-charcoal-600 font-bold mt-0.5">Centered at ${this.userLocationName}</p>
          </div>
          <div class="flex items-center gap-2">
            <button
              onclick="window.StudySpotFinder.detectUserLocation()"
              class="neo-btn px-3 py-1.5 bg-skyPop-200 text-charcoal-900 text-xs font-black rounded-full"
              title="Use current GPS location"
            >
              📍 Near Me
            </button>
            <button
              onclick="window.StudySpotFinder.searchCafesNearby()"
              class="neo-btn px-3 py-1.5 bg-butter-200 text-charcoal-900 text-xs font-black rounded-full"
              title="Refresh cafes"
            >
              🔄 Refresh
            </button>
          </div>
        </div>
        <div id="cafe-leaflet-map" style="height: 380px; width: 100%; border-radius: 1.25rem; border: 2.5px solid #18181B;" class="overflow-hidden"></div>
      </div>
    `;

    const mapEl = document.getElementById('cafe-leaflet-map');
    if (!mapEl || !window.google || !window.google.maps) return;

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
    this.searchCafesNearby();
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
    const statusEl = document.getElementById('cafe-map-status');
    if (navigator.geolocation) {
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
            this.renderUserMarker();
            this.searchCafesNearby();
          } else {
            const iframe = document.getElementById('cafe-google-iframe');
            if (iframe) {
              iframe.src = `https://maps.google.com/maps?q=study+cafe&ll=${this.userLocation.lat},${this.userLocation.lng}&z=14&output=embed`;
            }
          }

          if (statusEl) statusEl.textContent = 'Centered at your current GPS location.';
        },
        (err) => {
          alert('GPS location permission denied or unavailable. You can use the search bar to find cafes in any city or campus!');
          if (statusEl) statusEl.textContent = `Centered at ${this.userLocationName}`;
        },
        { timeout: 8000 }
      );
    }
  },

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

  searchCafesNearby() {
    if (!this.placesService) {
      this.renderCafeCards();
      return;
    }

    const request = {
      location: new window.google.maps.LatLng(this.userLocation.lat, this.userLocation.lng),
      radius: 4000,
      keyword: 'study cafe coffee work wifi',
      type: ['cafe', 'coffee_shop', 'library']
    };

    const statusEl = document.getElementById('cafe-map-status');
    if (statusEl) statusEl.textContent = 'Searching live study cafes via Google Places API...';

    this.placesService.nearbySearch(request, (results, status) => {
      if (status === window.google.maps.places.PlacesServiceStatus.OK && results && results.length > 0) {
        this.realCafes = results.map(place => {
          const lat = place.geometry.location.lat();
          const lng = place.geometry.location.lng();
          const dist = this.calculateDistance(this.userLocation.lat, this.userLocation.lng, lat, lng);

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
            tags: ['Fast Wi-Fi', 'Power Outlets', 'Quiet Zone'],
            recommendedDrinks: [
              { name: 'Iced Americano', mg: 100 },
              { name: 'Matcha Latte', mg: 60 }
            ]
          };
        });

        if (statusEl) statusEl.textContent = `Found ${this.realCafes.length} live study spots near your location.`;
        this.renderMapMarkers();
        this.renderCafeCards();
      } else {
        if (statusEl) statusEl.textContent = 'Loaded curated study cafes directory.';
        this.realCafes = [];
        this.renderCafeCards();
      }
    });
  },

  searchByQuery(query) {
    if (!query) return;

    if (this.placesService) {
      const request = {
        query: `study cafe ${query}`,
        fields: ['name', 'geometry', 'formatted_address', 'place_id', 'rating', 'user_ratings_total']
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
              tags: ['Fast Wi-Fi', 'Power Outlets', 'Quiet Zone'],
              recommendedDrinks: [
                { name: 'Iced Americano', mg: 100 },
                { name: 'Matcha Latte', mg: 60 }
              ]
            };
          });

          this.renderMapMarkers();
          this.renderCafeCards();
          if (statusEl) statusEl.textContent = `Loaded ${this.realCafes.length} cafes in "${query}".`;
        }
      });
    } else {
      // Fallback mode: update iframe embed source
      const iframe = document.getElementById('cafe-google-iframe');
      if (iframe) {
        iframe.src = `https://maps.google.com/maps?q=study+cafe+${encodeURIComponent(query)}&output=embed`;
      }
      this.searchQuery = query;
      this.renderCafeCards();
    }
  },

  renderMapMarkers() {
    if (!this.map || !window.google) return;

    this.cafeMarkers.forEach(m => m.marker.setMap(null));
    this.cafeMarkers = [];

    const cafesToDisplay = this.getFilteredCafes();

    cafesToDisplay.forEach((cafe, idx) => {
      const markerIcon = {
        path: 'M 0,0 C -2,-20 -10,-22 -10,-30 A 10,10 0 1,1 10,-30 C 10,-22 2,-20 0,0 Z',
        fillColor: idx % 2 === 0 ? '#FACC15' : '#D8B4FE',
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
        <div style="font-family: 'Plus Jakarta Sans', sans-serif; padding: 6px; max-width: 250px; color: #18181B;">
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

  focusMarker(cafeId) {
    const item = this.cafeMarkers.find(m => m.id === cafeId);
    if (item && this.map) {
      this.map.panTo(item.marker.getPosition());
      this.map.setZoom(16);
      if (this.activeInfoWindow) this.activeInfoWindow.close();
      item.infoWindow.open(this.map, item.marker);
      this.activeInfoWindow = item.infoWindow;

      const mapEl = document.getElementById('cafe-leaflet-map');
      if (mapEl) {
        mapEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    } else {
      const cafe = this.curatedCafes.find(c => c.id === cafeId);
      if (cafe) {
        const iframe = document.getElementById('cafe-google-iframe');
        if (iframe) {
          iframe.src = `https://maps.google.com/maps?q=${encodeURIComponent(cafe.name + ' ' + cafe.address)}&output=embed`;
          iframe.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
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
    const source = (this.realCafes && this.realCafes.length > 0) ? this.realCafes : this.curatedCafes;

    return source.filter(cafe => {
      // Text query match
      if (this.searchQuery) {
        const q = this.searchQuery.toLowerCase();
        const matchesName = cafe.name.toLowerCase().includes(q);
        const matchesAddr = cafe.address.toLowerCase().includes(q);
        const matchesTags = (cafe.tags || []).some(t => t.toLowerCase().includes(q));
        if (!matchesName && !matchesAddr && !matchesTags) return false;
      }

      // Filter pill match
      if (this.activeFilter === 'wifi') {
        return (cafe.tags || []).some(t => t.toLowerCase().includes('wi-fi') || t.toLowerCase().includes('wifi'));
      }
      if (this.activeFilter === 'outlets') {
        return (cafe.tags || []).some(t => t.toLowerCase().includes('outlet') || t.toLowerCase().includes('power'));
      }
      if (this.activeFilter === 'quiet') {
        return (cafe.tags || []).some(t => t.toLowerCase().includes('quiet') || t.toLowerCase().includes('library'));
      }
      if (this.activeFilter === 'latenight') {
        return (cafe.tags || []).some(t => t.toLowerCase().includes('late') || t.toLowerCase().includes('night'));
      }
      if (this.activeFilter === 'highrated') {
        return cafe.rating >= 4.7;
      }
      if (this.activeFilter === 'opennow') {
        return cafe.openNow === true;
      }

      return true;
    }).sort((a, b) => a.distance - b.distance);
  },

  setFilter(filterKey) {
    this.activeFilter = filterKey;
    this.renderFilterPills();
    this.renderMapMarkers();
    this.renderCafeCards();
  },

  renderFilterPills() {
    const container = document.getElementById('cafe-filters-container');
    if (!container) return;

    const filters = [
      { key: 'all', label: 'All Cafés' },
      { key: 'wifi', label: '⚡ Fast Wi-Fi' },
      { key: 'outlets', label: '🔌 Power Outlets' },
      { key: 'quiet', label: '🤫 Quiet Zone' },
      { key: 'latenight', label: '🌙 Late Night' },
      { key: 'highrated', label: '⭐ Highest Rated (4.7+)' }
    ];

    container.innerHTML = filters.map(f => {
      const active = this.activeFilter === f.key;
      return `
        <button
          onclick="window.StudySpotFinder.setFilter('${f.key}')"
          class="neo-btn px-3 py-1.5 rounded-full text-xs font-black border-2 border-charcoal-900 transition-all ${
            active ? 'bg-mint-300 text-charcoal-900 shadow-neo-sm' : 'bg-white hover:bg-zinc-100 text-charcoal-700'
          }"
        >
          ${f.label}
        </button>
      `;
    }).join('');
  },

  // Log recommended drink directly into daily tracker
  logDrinkFromCafe(name, mg) {
    if (window.App && typeof window.App.addDrink === 'function') {
      window.App.addDrink(name, mg);
      alert(`☕ Logged "${name}" (+${mg} mg) to your daily caffeine log!`);
    }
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
            Try clearing the search query or selecting "All Cafés" above.
          </p>
        </div>
      `;
      return;
    }

    container.innerHTML = filtered.map(cafe => {
      const isFav = favorites.some(f => f.id === cafe.id || f.name === cafe.name);
      const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(cafe.name + ' ' + cafe.address)}`;
      const viewUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cafe.name + ' ' + cafe.address)}`;
      const drinks = cafe.recommendedDrinks || [
        { name: 'Iced Americano', mg: 100 },
        { name: 'Matcha Latte', mg: 60 }
      ];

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

            ${cafe.notes ? `
              <p class="text-[11px] text-charcoal-700 font-medium italic mt-2 bg-amber-50 p-2 rounded-xl border border-charcoal-900/10">
                "${cafe.notes}"
              </p>
            ` : ''}

            <!-- Amenities Badges -->
            <div class="flex flex-wrap gap-1.5 mt-2.5">
              ${(cafe.tags || ['Fast Wi-Fi', 'Power Outlets']).map(t => `
                <span class="text-[10px] font-bold px-2 py-0.5 rounded-md bg-butter-100 border border-charcoal-900 text-charcoal-900">
                  ${t}
                </span>
              `).join('')}
            </div>

            <!-- Recommended Study Drinks with 1-Click Logging -->
            <div class="mt-3 pt-2.5 border-t border-zinc-100 space-y-1.5">
              <span class="text-[10px] font-black uppercase text-charcoal-700 block">Recommended Study Drinks:</span>
              <div class="space-y-1">
                ${drinks.map(d => `
                  <div class="flex items-center justify-between p-1.5 rounded-xl bg-[#FAF8F5] border border-charcoal-900/40 text-xs">
                    <div class="flex items-center gap-1.5 font-bold text-charcoal-900">
                      <span>☕</span>
                      <span class="truncate">${d.name}</span>
                      <span class="font-mono text-[10px] text-amber-700 bg-amber-100 px-1.5 py-0.2 rounded-md">${d.mg}mg</span>
                    </div>
                    <button
                      onclick="window.StudySpotFinder.logDrinkFromCafe('${d.name.replace(/'/g, "\\'")}', ${d.mg})"
                      class="neo-btn px-2 py-0.5 rounded-full bg-butter-300 hover:bg-butter-400 text-charcoal-900 font-black text-[10px] border border-charcoal-900 shadow-neo-sm"
                      title="Log this beverage to your intake tracker"
                    >
                      + Log ☕
                    </button>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>

          <!-- Bottom Actions -->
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
    const all = [...this.curatedCafes, ...this.realCafes];
    const cafe = all.find(c => c.id === cafeId);
    if (!cafe) return;

    let favorites = (window.DB && window.DB.get('favoriteCafes')) || [];
    const index = favorites.findIndex(f => f.id === cafeId || f.name === cafe.name);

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

      input.addEventListener('input', (e) => {
        this.searchQuery = e.target.value.trim();
        this.renderCafeCards();
      });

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
