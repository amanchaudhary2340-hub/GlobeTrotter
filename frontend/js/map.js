// GlobeTrotter Map Module (Leaflet.js)

class TripMap {
  constructor(containerId = 'itinerary-map') {
    this.containerId = containerId;
    this.map = null;
    this.markers = [];
    this.polyline = null;
  }

  init() {
    const el = document.getElementById(this.containerId);
    if (!el) return;

    if (this.map) {
      this.map.remove();
      this.map = null;
    }

    this.map = L.map(this.containerId, {
      zoomControl: true,
      scrollWheelZoom: false
    }).setView([20, 0], 2);

    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; <a href="https://carto.com/">CARTO</a>',
      maxZoom: 19
    }).addTo(this.map);

    setTimeout(() => {
      if (this.map) this.map.invalidateSize();
    }, 200);
  }

  renderStops(stops = []) {
    if (!this.map) this.init();
    if (!this.map) return;

    // Clear existing
    this.markers.forEach(m => this.map.removeLayer(m));
    this.markers = [];
    if (this.polyline) {
      this.map.removeLayer(this.polyline);
      this.polyline = null;
    }

    if (!stops || stops.length === 0) {
      this.map.setView([20, 0], 2);
      return;
    }

    const latLngs = [];

    stops.forEach((stop, index) => {
      const lat = stop.city_lat || (stop.city && stop.city.lat);
      const lng = stop.city_lng || (stop.city && stop.city.lng);
      if (!lat || !lng) return;

      const pos = [lat, lng];
      latLngs.push(pos);

      // Custom HTML Numbered Pin
      const icon = L.divIcon({
        className: 'custom-pin-wrapper',
        html: `
          <div style="
            background: linear-gradient(135deg, #2563eb, #0ea5e9);
            color: white;
            width: 32px;
            height: 32px;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            font-weight: 700;
            font-size: 13px;
            border: 2px solid white;
            box-shadow: 0 4px 10px rgba(0,0,0,0.3);
          ">
            ${index + 1}
          </div>
        `,
        iconSize: [32, 32],
        iconAnchor: [16, 16]
      });

      const cityName = stop.city_name || (stop.city && stop.city.name) || 'City';
      const country = stop.city_country || (stop.city && stop.city.country) || '';
      const arrival = stop.arrival_date || '';
      const departure = stop.departure_date || '';
      const actCount = (stop.activities && stop.activities.length) || 0;
      const img = stop.city_image || 'https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=400&q=80';

      const popupHtml = `
        <div class="w-56 font-sans">
          <img src="${img}" class="w-full h-24 object-cover">
          <div class="p-3">
            <div class="text-xs font-bold text-blue-600 uppercase tracking-wider">Stop #${index + 1}</div>
            <h4 class="font-bold text-slate-900 text-sm mt-0.5">${cityName}, ${country}</h4>
            <p class="text-xs text-slate-500 mt-1">📅 ${arrival} to ${departure}</p>
            <div class="mt-2 text-xs text-slate-600 font-medium">🎯 ${actCount} activities planned</div>
          </div>
        </div>
      `;

      const marker = L.marker(pos, { icon })
        .bindPopup(popupHtml)
        .addTo(this.map);

      this.markers.push(marker);
    });

    // Draw route polyline
    if (latLngs.length > 1) {
      this.polyline = L.polyline(latLngs, {
        color: '#2563eb',
        weight: 3,
        opacity: 0.8,
        dashArray: '6, 8',
        lineCap: 'round'
      }).addTo(this.map);

      this.map.fitBounds(latLngs, { padding: [40, 40] });
    } else if (latLngs.length === 1) {
      this.map.setView(latLngs[0], 11);
    }
  }

  destroy() {
    if (this.map) {
      this.map.remove();
      this.map = null;
    }
  }
}

window.TripMap = TripMap;
