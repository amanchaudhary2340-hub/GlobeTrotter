// GlobeTrotter API Client

const API_BASE = '/api';

class ApiClient {
  constructor() {
    this.token = localStorage.getItem('gt_token') || null;
  }

  setToken(token) {
    this.token = token;
    if (token) {
      localStorage.setItem('gt_token', token);
    } else {
      localStorage.removeItem('gt_token');
    }
  }

  getHeaders() {
    const headers = {
      'Content-Type': 'application/json'
    };
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }
    return headers;
  }

  async request(endpoint, options = {}) {
    const config = {
      ...options,
      headers: {
        ...this.getHeaders(),
        ...(options.headers || {})
      }
    };

    try {
      const response = await fetch(`${API_BASE}${endpoint}`, config);
      
      if (response.status === 401 && !endpoint.includes('/auth/login') && !endpoint.includes('/auth/demo-login')) {
        this.setToken(null);
        window.dispatchEvent(new CustomEvent('gt_auth_expired'));
      }

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.detail || `Request failed with status ${response.status}`);
      }
      return data;
    } catch (err) {
      console.error(`API Error on ${endpoint}:`, err);
      throw err;
    }
  }

  // 1. Auth APIs
  async signup(payload) {
    const res = await this.request('/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    this.setToken(res.token);
    return res;
  }

  async login(email, password) {
    const res = await this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    this.setToken(res.token);
    return res;
  }

  async demoLogin(role) {
    const res = await this.request('/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify({ role })
    });
    this.setToken(res.token);
    return res;
  }

  async getMe() {
    return await this.request('/auth/me');
  }

  async updateProfile(payload) {
    return await this.request('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
  }

  async deleteAccount() {
    const res = await this.request('/auth/account', {
      method: 'DELETE'
    });
    this.setToken(null);
    return res;
  }

  logout() {
    this.setToken(null);
  }

  // 2. Trips APIs
  async listTrips(filter = 'all') {
    return await this.request(`/trips?filter=${filter}`);
  }

  async createTrip(payload) {
    return await this.request('/trips', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async getTrip(tripId) {
    return await this.request(`/trips/${tripId}`);
  }

  async updateTrip(tripId, payload) {
    return await this.request(`/trips/${tripId}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
  }

  async deleteTrip(tripId) {
    return await this.request(`/trips/${tripId}`, {
      method: 'DELETE'
    });
  }

  async copyTrip(tripId) {
    return await this.request(`/trips/${tripId}/copy`, {
      method: 'POST'
    });
  }

  // 3. Stops APIs
  async addStop(tripId, payload) {
    return await this.request(`/trips/${tripId}/stops`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async updateStop(stopId, payload) {
    return await this.request(`/stops/${stopId}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
  }

  async deleteStop(stopId) {
    return await this.request(`/stops/${stopId}`, {
      method: 'DELETE'
    });
  }

  async reorderStops(tripId, stopIds) {
    return await this.request(`/trips/${tripId}/stops/reorder`, {
      method: 'POST',
      body: JSON.stringify({ stop_ids: stopIds })
    });
  }

  // 4. Activities APIs
  async addActivity(stopId, payload) {
    return await this.request(`/stops/${stopId}/activities`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async updateActivity(activityId, payload) {
    return await this.request(`/activities/${activityId}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
  }

  async deleteActivity(activityId) {
    return await this.request(`/activities/${activityId}`, {
      method: 'DELETE'
    });
  }

  // 5. Cities & Search APIs
  async searchCities(q = '', region = 'all', costIndex = null) {
    let url = `/cities?q=${encodeURIComponent(q)}&region=${encodeURIComponent(region)}`;
    if (costIndex) url += `&cost_index=${costIndex}`;
    return await this.request(url);
  }

  async getCityDetails(cityId) {
    return await this.request(`/cities/${cityId}`);
  }

  async toggleSaveCity(cityId) {
    return await this.request(`/cities/${cityId}/save`, {
      method: 'POST'
    });
  }

  async getSavedCities() {
    return await this.request('/user/saved-cities');
  }

  // 6. Catalog Activities
  async searchCatalogActivities(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return await this.request(`/activities/catalog?${qs}`);
  }

  // 7. Budget APIs
  async getTripBudget(tripId) {
    return await this.request(`/trips/${tripId}/budget`);
  }

  async addBudgetItem(tripId, payload) {
    return await this.request(`/trips/${tripId}/budget-items`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async deleteBudgetItem(itemId) {
    return await this.request(`/budget-items/${itemId}`, {
      method: 'DELETE'
    });
  }

  // 8. Public Sharing & Explore APIs
  async getPublicTrip(tripId) {
    return await this.request(`/public/trips/${tripId}`);
  }

  async getPublicExplore() {
    return await this.request('/public/explore');
  }

  // 9. Admin APIs
  async getAdminStats() {
    return await this.request('/admin/stats');
  }

  async getAdminTrips() {
    return await this.request('/admin/trips');
  }

  async getAdminUsers() {
    return await this.request('/admin/users');
  }
}

window.api = new ApiClient();
