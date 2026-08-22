// GlobeTrotter - Main Application Controller

class GlobeTrotterApp {
  constructor() {
    this.currentUser = null;
    this.currentView = 'dashboard';
    this.activeTripId = null;
    this.activeTrip = null;
    this.mapInstance = null;
    this.chartsInstance = new TripCharts();
    this.cachedCities = [];

    // Initialize event listeners and routing
    window.addEventListener('gt_auth_expired', () => this.handleAuthExpired());
    window.addEventListener('popstate', (e) => this.handlePopState(e));
  }

  async init() {
    // 1. Check for shared public trip in URL params (e.g. ?share=1)
    const urlParams = new URLSearchParams(window.location.search);
    const shareId = urlParams.get('share');
    if (shareId) {
      this.navigate('public-share', { tripId: parseInt(shareId) });
      return;
    }

    // 2. Check token and fetch user
    if (window.api.token) {
      try {
        this.currentUser = await window.api.getMe();
      } catch (e) {
        console.warn('Session expired or invalid token');
        window.api.setToken(null);
        this.currentUser = null;
      }
    }

    // Preload cities catalog for selectors
    try {
      this.cachedCities = await window.api.searchCities();
    } catch (e) {
      console.warn('Failed to preload cities');
    }

    this.renderNav();

    if (!this.currentUser) {
      // Default to Planner demo login if no token for instant frictionless testing
      this.navigate('dashboard');
    } else {
      this.navigate('dashboard');
    }
  }

  // ================= NOTIFICATIONS & TOASTS =================
  toast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    const bgColors = {
      success: 'bg-emerald-600 text-white',
      error: 'bg-rose-600 text-white',
      info: 'bg-blue-600 text-white',
      warning: 'bg-amber-600 text-white'
    };
    const icons = {
      success: 'check-circle-2',
      error: 'alert-triangle',
      info: 'info',
      warning: 'alert-circle'
    };

    toast.className = `px-4 py-3 rounded-xl shadow-lg flex items-center space-x-3 pointer-events-auto transition-all transform duration-300 translate-y-2 opacity-0 text-sm font-medium ${bgColors[type] || bgColors.info}`;
    toast.innerHTML = `
      <i data-lucide="${icons[type] || 'info'}" class="w-5 h-5 flex-shrink-0"></i>
      <span>${message}</span>
    `;

    container.appendChild(toast);
    lucide.createIcons();

    setTimeout(() => {
      toast.classList.remove('translate-y-2', 'opacity-0');
    }, 10);

    setTimeout(() => {
      toast.classList.add('opacity-0', 'translate-y-2');
      setTimeout(() => toast.remove(), 300);
    }, 4000);
  }

  // ================= ROUTING & VIEW CONTROLLER =================
  async navigate(viewName, params = {}) {
    this.currentView = viewName;
    const main = document.getElementById('main-content');
    if (!main) return;

    // Scroll to top
    window.scrollTo({ top: 0, behavior: 'smooth' });

    // Update active nav button
    document.querySelectorAll('.nav-item').forEach(el => {
      el.classList.remove('bg-blue-50', 'text-blue-600', 'font-semibold');
    });

    switch (viewName) {
      case 'dashboard':
        await this.renderDashboard(main);
        break;
      case 'my-trips':
        await this.renderMyTrips(main, params.filter || 'all');
        break;
      case 'itinerary-builder':
        await this.renderItineraryBuilder(main, params.tripId);
        break;
      case 'itinerary-view':
        await this.renderItineraryView(main, params.tripId);
        break;
      case 'calendar-view':
        await this.renderCalendarView(main, params.tripId);
        break;
      case 'budget-view':
        await this.renderBudgetView(main, params.tripId);
        break;
      case 'city-search':
        await this.renderCitySearch(main);
        break;
      case 'activity-search':
        await this.renderActivitySearch(main);
        break;
      case 'community':
        await this.renderCommunity(main);
        break;
      case 'public-share':
        await this.renderPublicShare(main, params.tripId);
        break;
      case 'profile':
        await this.renderProfile(main);
        break;
      case 'admin':
        await this.renderAdminDashboard(main);
        break;
      default:
        await this.renderDashboard(main);
    }

    lucide.createIcons();
  }

  // ================= NAVIGATION BAR RENDERER =================
  renderNav() {
    const authContainer = document.getElementById('auth-controls');
    const adminBtn = document.getElementById('nav-admin-btn');
    if (!authContainer) return;

    if (this.currentUser) {
      if (adminBtn) {
        if (this.currentUser.is_admin) adminBtn.classList.remove('hidden');
        else adminBtn.classList.add('hidden');
      }

      authContainer.innerHTML = `
        <div class="flex items-center space-x-2">
          <!-- Persona Selector quick pill -->
          <div class="hidden lg:flex items-center bg-slate-100 rounded-lg p-0.5 border border-slate-200 text-xs">
            <span class="px-2 text-slate-500 font-medium">Switch Role:</span>
            <button onclick="app.quickDemoLogin('planner')" class="px-2 py-1 rounded ${this.currentUser.email.includes('planner') ? 'bg-white shadow text-blue-600 font-bold' : 'text-slate-600 hover:text-slate-900'}">Planner</button>
            <button onclick="app.quickDemoLogin('explorer')" class="px-2 py-1 rounded ${this.currentUser.email.includes('explorer') ? 'bg-white shadow text-blue-600 font-bold' : 'text-slate-600 hover:text-slate-900'}">Explorer</button>
            <button onclick="app.quickDemoLogin('sharer')" class="px-2 py-1 rounded ${this.currentUser.email.includes('sharer') ? 'bg-white shadow text-blue-600 font-bold' : 'text-slate-600 hover:text-slate-900'}">Sharer</button>
            <button onclick="app.quickDemoLogin('admin')" class="px-2 py-1 rounded ${this.currentUser.is_admin ? 'bg-white shadow text-purple-600 font-bold' : 'text-slate-600 hover:text-slate-900'}">Admin</button>
          </div>

          <!-- User Profile Dropdown Button -->
          <button onclick="app.navigate('profile')" class="flex items-center space-x-2 p-1.5 rounded-xl hover:bg-slate-100 border border-slate-200 transition">
            <img src="${this.currentUser.avatar_url || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80'}" class="w-8 h-8 rounded-lg object-cover">
            <div class="hidden sm:block text-left pr-1">
              <div class="text-xs font-bold text-slate-800 leading-tight">${this.currentUser.name}</div>
              <div class="text-[10px] text-blue-600 font-medium leading-tight">${this.currentUser.travel_style || 'Traveler'}</div>
            </div>
          </button>
          
          <button onclick="app.logout()" title="Logout" class="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition">
            <i data-lucide="log-out" class="w-4 h-4"></i>
          </button>
        </div>
      `;
    } else {
      if (adminBtn) adminBtn.classList.add('hidden');
      authContainer.innerHTML = `
        <div class="flex items-center space-x-2">
          <button onclick="app.openAuthModal('login')" class="px-3.5 py-1.5 rounded-xl text-sm font-semibold text-slate-700 hover:text-blue-600 hover:bg-slate-100 transition">
            Log In
          </button>
          <button onclick="app.openAuthModal('signup')" class="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm transition">
            Sign Up
          </button>
        </div>
      `;
    }
    lucide.createIcons();
  }

  toggleMobileNav() {
    const el = document.getElementById('mobile-nav');
    if (el) el.classList.toggle('hidden');
  }

  // ================= 1. AUTH & PERSONA CONTROLLER =================
  openAuthModal(mode = 'login') {
    const modal = document.getElementById('auth-modal');
    if (!modal) return;

    modal.innerHTML = `
      <div class="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl relative animate-fadeIn border border-slate-100">
        <button onclick="app.closeAuthModal()" class="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1 rounded-lg">
          <i data-lucide="x" class="w-5 h-5"></i>
        </button>

        <div class="text-center mb-6">
          <div class="w-12 h-12 bg-blue-100 text-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-3">
            <i data-lucide="compass" class="w-6 h-6"></i>
          </div>
          <h2 class="text-2xl font-bold font-heading text-slate-900">${mode === 'login' ? 'Welcome Back' : 'Create Your Account'}</h2>
          <p class="text-xs text-slate-500 mt-1">Plan, budget, and visualize multi-city journeys effortlessly.</p>
        </div>

        <!-- Quick Demo Switcher Card -->
        <div class="mb-5 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
          <div class="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 flex items-center space-x-1">
            <i data-lucide="zap" class="w-3.5 h-3.5 text-amber-500"></i>
            <span>Instant Demo Auto-Login:</span>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <button onclick="app.quickDemoLogin('planner')" class="px-2.5 py-1.5 rounded-lg bg-white hover:bg-blue-50 hover:text-blue-600 border border-slate-200 text-xs font-semibold text-left transition flex items-center justify-between">
              <span>👩‍💼 Planner</span>
              <i data-lucide="arrow-right" class="w-3 h-3 text-slate-400"></i>
            </button>
            <button onclick="app.quickDemoLogin('explorer')" class="px-2.5 py-1.5 rounded-lg bg-white hover:bg-blue-50 hover:text-blue-600 border border-slate-200 text-xs font-semibold text-left transition flex items-center justify-between">
              <span>🎒 Explorer</span>
              <i data-lucide="arrow-right" class="w-3 h-3 text-slate-400"></i>
            </button>
            <button onclick="app.quickDemoLogin('sharer')" class="px-2.5 py-1.5 rounded-lg bg-white hover:bg-blue-50 hover:text-blue-600 border border-slate-200 text-xs font-semibold text-left transition flex items-center justify-between">
              <span>📸 Social Sharer</span>
              <i data-lucide="arrow-right" class="w-3 h-3 text-slate-400"></i>
            </button>
            <button onclick="app.quickDemoLogin('admin')" class="px-2.5 py-1.5 rounded-lg bg-white hover:bg-purple-50 hover:text-purple-600 border border-slate-200 text-xs font-semibold text-left transition flex items-center justify-between">
              <span>🛡️ Admin</span>
              <i data-lucide="arrow-right" class="w-3 h-3 text-slate-400"></i>
            </button>
          </div>
        </div>

        <!-- Auth Form -->
        <form onsubmit="app.handleAuthSubmit(event, '${mode}')" class="space-y-4">
          ${mode === 'signup' ? `
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
              <input type="text" id="auth-name" required placeholder="Sarah Jenkins" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
            </div>
          ` : ''}

          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Email Address</label>
            <input type="email" id="auth-email" required placeholder="name@example.com" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Password</label>
            <input type="password" id="auth-password" required placeholder="••••••••" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
          </div>

          ${mode === 'signup' ? `
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Travel Style</label>
                <select id="auth-style" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
                  <option value="Balanced">Balanced</option>
                  <option value="Backpacker">Backpacker</option>
                  <option value="Luxury">Luxury</option>
                </select>
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Currency</label>
                <select id="auth-currency" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                  <option value="INR">INR (₹)</option>
                  <option value="JPY">JPY (¥)</option>
                </select>
              </div>
            </div>
          ` : ''}

          <button type="submit" class="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md transition transform active:scale-98">
            ${mode === 'login' ? 'Sign In to GlobeTrotter' : 'Create My Account'}
          </button>
        </form>

        <div class="mt-5 text-center text-xs text-slate-500">
          ${mode === 'login' ? `
            Don't have an account? <button onclick="app.openAuthModal('signup')" class="text-blue-600 font-bold hover:underline">Sign up now</button>
          ` : `
            Already have an account? <button onclick="app.openAuthModal('login')" class="text-blue-600 font-bold hover:underline">Log in</button>
          `}
        </div>
      </div>
    `;

    modal.classList.remove('hidden');
    lucide.createIcons();
  }

  closeAuthModal() {
    const modal = document.getElementById('auth-modal');
    if (modal) modal.classList.add('hidden');
  }

  async handleAuthSubmit(event, mode) {
    event.preventDefault();
    const email = document.getElementById('auth-email').value;
    const password = document.getElementById('auth-password').value;

    try {
      if (mode === 'login') {
        const res = await window.api.login(email, password);
        this.currentUser = res.user;
        this.toast(`Welcome back, ${res.user.name}!`, 'success');
      } else {
        const name = document.getElementById('auth-name').value;
        const travel_style = document.getElementById('auth-style').value;
        const currency = document.getElementById('auth-currency').value;
        const res = await window.api.signup({ name, email, password, travel_style, currency });
        this.currentUser = res.user;
        this.toast(`Welcome to GlobeTrotter, ${res.user.name}!`, 'success');
      }
      this.closeAuthModal();
      this.renderNav();
      this.navigate('dashboard');
    } catch (err) {
      this.toast(err.message || 'Authentication error', 'error');
    }
  }

  async quickDemoLogin(role) {
    try {
      const res = await window.api.demoLogin(role);
      this.currentUser = res.user;
      this.closeAuthModal();
      this.renderNav();
      this.toast(`Logged in as demo persona: ${res.user.name}`, 'success');
      this.navigate(role === 'admin' ? 'admin' : 'dashboard');
    } catch (err) {
      this.toast(err.message || 'Demo login error', 'error');
    }
  }

  logout() {
    window.api.logout();
    this.currentUser = null;
    this.renderNav();
    this.toast('Logged out successfully', 'info');
    this.navigate('dashboard');
  }

  handleAuthExpired() {
    this.currentUser = null;
    this.renderNav();
    this.toast('Session expired. Please log in again.', 'warning');
    this.openAuthModal('login');
  }

  // ================= 2. DASHBOARD / HOME SCREEN =================
  async renderDashboard(container) {
    let trips = [];
    let savedCities = [];
    if (this.currentUser) {
      try {
        trips = await window.api.listTrips();
        savedCities = await window.api.getSavedCities();
      } catch (e) {
        console.warn(e);
      }
    }

    const featuredCities = this.cachedCities.slice(0, 4);

    const totalPlannedCost = trips.reduce((acc, t) => acc + (t.total_estimated_cost || 0), 0);
    const totalTargetBudget = trips.reduce((acc, t) => acc + (t.target_budget || 0), 0);

    container.innerHTML = `
      <div class="space-y-8 animate-fadeIn">
        
        <!-- Welcome Hero Banner -->
        <div class="relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-700 via-blue-600 to-sky-500 text-white p-8 md:p-10 shadow-xl">
          <div class="absolute -right-12 -bottom-12 w-64 h-64 rounded-full bg-white/10 blur-2xl pointer-events-none"></div>
          <div class="relative z-10 max-w-2xl">
            <div class="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-white/20 backdrop-blur-sm text-xs font-semibold text-blue-100 mb-4 border border-white/20">
              <i data-lucide="sparkles" class="w-3.5 h-3.5"></i>
              <span>Intelligent Multi-City Travel Hub</span>
            </div>
            <h1 class="text-3xl sm:text-4xl font-extrabold font-heading tracking-tight text-white leading-tight">
              ${this.currentUser ? `Welcome back, ${this.currentUser.name}!` : 'Design Your Next Multi-City Adventure'}
            </h1>
            <p class="mt-3 text-blue-100 text-sm sm:text-base leading-relaxed">
              Sequence stops effortlessly, search global experiences, automate budget limits, and visualize dynamic interactive route maps.
            </p>
            <div class="mt-6 flex flex-wrap items-center gap-3">
              <button onclick="app.openCreateTripModal()" class="px-5 py-2.5 rounded-xl bg-white text-blue-700 font-bold text-sm shadow-md hover:bg-blue-50 transition transform active:scale-95 flex items-center space-x-2">
                <i data-lucide="plus-circle" class="w-4 h-4"></i>
                <span>Plan New Trip</span>
              </button>
              <button onclick="app.navigate('city-search')" class="px-5 py-2.5 rounded-xl bg-blue-800/60 hover:bg-blue-800 text-white font-semibold text-sm border border-white/20 transition flex items-center space-x-2">
                <i data-lucide="compass" class="w-4 h-4"></i>
                <span>Explore 20+ Destinations</span>
              </button>
            </div>
          </div>
        </div>

        <!-- Metric KPI Cards -->
        <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center space-x-4">
            <div class="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
              <i data-lucide="map" class="w-6 h-6"></i>
            </div>
            <div>
              <div class="text-xs font-bold text-slate-500 uppercase tracking-wider">Active Trips</div>
              <div class="text-2xl font-extrabold text-slate-900 font-heading">${trips.length}</div>
            </div>
          </div>

          <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center space-x-4">
            <div class="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0">
              <i data-lucide="wallet" class="w-6 h-6"></i>
            </div>
            <div>
              <div class="text-xs font-bold text-slate-500 uppercase tracking-wider">Target Budget</div>
              <div class="text-2xl font-extrabold text-slate-900 font-heading">$${totalTargetBudget.toLocaleString()}</div>
            </div>
          </div>

          <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center space-x-4">
            <div class="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center flex-shrink-0">
              <i data-lucide="pie-chart" class="w-6 h-6"></i>
            </div>
            <div>
              <div class="text-xs font-bold text-slate-500 uppercase tracking-wider">Est. Spend</div>
              <div class="text-2xl font-extrabold text-slate-900 font-heading">$${totalPlannedCost.toLocaleString()}</div>
            </div>
          </div>

          <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center space-x-4">
            <div class="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center flex-shrink-0">
              <i data-lucide="heart" class="w-6 h-6"></i>
            </div>
            <div>
              <div class="text-xs font-bold text-slate-500 uppercase tracking-wider">Saved Cities</div>
              <div class="text-2xl font-extrabold text-slate-900 font-heading">${savedCities.length}</div>
            </div>
          </div>
        </div>

        <!-- Recent Trips Section -->
        <div class="space-y-4">
          <div class="flex items-center justify-between">
            <div>
              <h2 class="text-xl font-bold font-heading text-slate-900">Your Itineraries</h2>
              <p class="text-xs text-slate-500">Manage and customize your day-by-day travel plans</p>
            </div>
            <button onclick="app.navigate('my-trips')" class="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center space-x-1">
              <span>View All (${trips.length})</span>
              <i data-lucide="arrow-right" class="w-3.5 h-3.5"></i>
            </button>
          </div>

          ${trips.length === 0 ? `
            <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center">
              <div class="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-3">
                <i data-lucide="plane-takeoff" class="w-7 h-7"></i>
              </div>
              <h3 class="text-base font-bold text-slate-800 font-heading">No Trips Planned Yet</h3>
              <p class="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-4">Start your journey by setting up a trip name, dates, and adding your favorite destinations.</p>
              <button onclick="app.openCreateTripModal()" class="px-4 py-2 bg-blue-600 text-white text-xs font-bold rounded-xl shadow hover:bg-blue-700 transition">
                + Start Planning First Trip
              </button>
            </div>
          ` : `
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              ${trips.map(trip => this.renderTripCardHtml(trip)).join('')}
            </div>
          `}
        </div>

        <!-- Recommended Destinations Section -->
        <div class="space-y-4">
          <div class="flex items-center justify-between">
            <div>
              <h2 class="text-xl font-bold font-heading text-slate-900">Recommended Destinations</h2>
              <p class="text-xs text-slate-500">Popular global hubs with curated activities and estimated budgets</p>
            </div>
            <button onclick="app.navigate('city-search')" class="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center space-x-1">
              <span>Browse All Destinations</span>
              <i data-lucide="arrow-right" class="w-3.5 h-3.5"></i>
            </button>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            ${featuredCities.map(city => this.renderCityCardHtml(city)).join('')}
          </div>
        </div>

      </div>
    `;
  }

  // ================= 3. CREATE / EDIT TRIP MODAL =================
  openCreateTripModal(trip = null) {
    const modal = document.getElementById('trip-modal');
    if (!modal) return;

    const isEdit = !!trip;
    const today = new Date().toISOString().split('T')[0];

    const presetCovers = [
      "https://images.unsplash.com/photo-1499856871958-5b9627545d1a?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1506973035872-a4ec16b8e8d9?auto=format&fit=crop&w=1200&q=80"
    ];

    modal.innerHTML = `
      <div class="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl relative animate-fadeIn border border-slate-100">
        <button onclick="app.closeTripModal()" class="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1 rounded-lg">
          <i data-lucide="x" class="w-5 h-5"></i>
        </button>

        <div class="flex items-center space-x-3 mb-5">
          <div class="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center">
            <i data-lucide="${isEdit ? 'edit-3' : 'plane'}" class="w-5 h-5"></i>
          </div>
          <div>
            <h2 class="text-xl font-bold font-heading text-slate-900">${isEdit ? 'Edit Trip Details' : 'Plan a New Journey'}</h2>
            <p class="text-xs text-slate-500">Set basic itinerary details and budget goals</p>
          </div>
        </div>

        <form onsubmit="app.handleTripSubmit(event, ${isEdit ? trip.id : 'null'})" class="space-y-4">
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Trip Name *</label>
            <input type="text" id="trip-name" required value="${trip ? trip.name : ''}" placeholder="e.g., Summer Mediterranean Odyssey" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Start Date *</label>
              <input type="date" id="trip-start" required value="${trip ? trip.start_date : today}" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">End Date *</label>
              <input type="date" id="trip-end" required value="${trip ? trip.end_date : today}" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
            </div>
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Description / Notes</label>
            <textarea id="trip-desc" rows="2" placeholder="Brief summary of travel goals, companion notes..." class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">${trip ? trip.description || '' : ''}</textarea>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Target Budget ($)</label>
              <input type="number" step="50" min="0" id="trip-budget" value="${trip ? trip.target_budget || 0 : 2500}" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Visibility</label>
              <select id="trip-public" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
                <option value="0" ${trip && trip.is_public === 0 ? 'selected' : ''}>🔒 Private (Only Me)</option>
                <option value="1" ${trip && trip.is_public === 1 ? 'selected' : ''}>🌍 Public (Shareable Link)</option>
              </select>
            </div>
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1.5">Select Cover Photo</label>
            <div class="grid grid-cols-5 gap-2 mb-2">
              ${presetCovers.map((url, i) => `
                <img src="${url}" onclick="document.getElementById('trip-cover').value = '${url}'; document.querySelectorAll('.cover-thumb').forEach(el=>el.classList.remove('ring-2', 'ring-blue-600')); this.classList.add('ring-2', 'ring-blue-600');" class="cover-thumb h-12 w-full object-cover rounded-lg cursor-pointer hover:opacity-90 transition ${i === 0 ? 'ring-2 ring-blue-600' : ''}">
              `).join('')}
            </div>
            <input type="url" id="trip-cover" value="${trip ? trip.cover_photo : presetCovers[0]}" placeholder="Or paste custom image URL..." class="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none">
          </div>

          <div class="pt-2 flex items-center justify-end space-x-2">
            <button type="button" onclick="app.closeTripModal()" class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition">Cancel</button>
            <button type="submit" class="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md transition transform active:scale-95">
              ${isEdit ? 'Save Changes' : 'Create & Open Builder'}
            </button>
          </div>
        </form>
      </div>
    `;

    modal.classList.remove('hidden');
    lucide.createIcons();
  }

  closeTripModal() {
    const modal = document.getElementById('trip-modal');
    if (modal) modal.classList.add('hidden');
  }

  async handleTripSubmit(event, editTripId) {
    event.preventDefault();
    if (!this.currentUser) {
      this.toast('Please log in to manage trips', 'warning');
      this.openAuthModal('login');
      return;
    }

    const name = document.getElementById('trip-name').value;
    const start_date = document.getElementById('trip-start').value;
    const end_date = document.getElementById('trip-end').value;
    const description = document.getElementById('trip-desc').value;
    const target_budget = parseFloat(document.getElementById('trip-budget').value) || 0;
    const is_public = parseInt(document.getElementById('trip-public').value) || 0;
    const cover_photo = document.getElementById('trip-cover').value;

    if (new Date(end_date) < new Date(start_date)) {
      this.toast('End date cannot be earlier than start date', 'error');
      return;
    }

    const payload = { name, start_date, end_date, description, target_budget, is_public, cover_photo };

    try {
      if (editTripId) {
        await window.api.updateTrip(editTripId, payload);
        this.toast('Trip updated successfully', 'success');
        this.closeTripModal();
        if (this.currentView === 'itinerary-builder' || this.currentView === 'itinerary-view') {
          this.navigate(this.currentView, { tripId: editTripId });
        } else {
          this.navigate('my-trips');
        }
      } else {
        const newTrip = await window.api.createTrip(payload);
        this.toast('Trip created! Adding your stops...', 'success');
        this.closeTripModal();
        if (window.confetti) window.confetti({ particleCount: 60, spread: 60, origin: { y: 0.7 } });
        this.navigate('itinerary-builder', { tripId: newTrip.id });
      }
    } catch (err) {
      this.toast(err.message || 'Error saving trip', 'error');
    }
  }

  // ================= 4. MY TRIPS SCREEN =================
  async renderMyTrips(container, filter = 'all') {
    if (!this.currentUser) {
      container.innerHTML = `
        <div class="text-center py-16">
          <h2 class="text-xl font-bold text-slate-800">Please Log In</h2>
          <p class="text-xs text-slate-500 mt-1 mb-4">You must be logged in to view and manage your travel itineraries.</p>
          <button onclick="app.openAuthModal('login')" class="px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold">Log In</button>
        </div>
      `;
      return;
    }

    let trips = [];
    try {
      trips = await window.api.listTrips(filter);
    } catch (e) {
      this.toast('Failed to load trips', 'error');
    }

    container.innerHTML = `
      <div class="space-y-6 animate-fadeIn">
        
        <!-- Header -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 class="text-2xl font-extrabold font-heading text-slate-900">My Travel Itineraries</h1>
            <p class="text-xs text-slate-500 mt-0.5">Manage, customize, and share all your multi-city journeys</p>
          </div>
          <button onclick="app.openCreateTripModal()" class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow transition flex items-center space-x-2 self-start">
            <i data-lucide="plus-circle" class="w-4 h-4"></i>
            <span>+ Plan New Trip</span>
          </button>
        </div>

        <!-- Filter Bar -->
        <div class="flex items-center space-x-2 border-b border-slate-200 pb-3 text-xs">
          <button onclick="app.renderMyTrips(document.getElementById('main-content'), 'all')" class="px-3 py-1.5 rounded-lg font-bold transition ${filter === 'all' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'}">
            All Trips
          </button>
          <button onclick="app.renderMyTrips(document.getElementById('main-content'), 'public')" class="px-3 py-1.5 rounded-lg font-bold transition ${filter === 'public' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'}">
            🌍 Public & Shared
          </button>
        </div>

        <!-- Trips Grid -->
        ${trips.length === 0 ? `
          <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
            <i data-lucide="map-pin-off" class="w-10 h-10 text-slate-400 mx-auto mb-2"></i>
            <h3 class="text-base font-bold text-slate-800">No Itineraries in this Category</h3>
            <p class="text-xs text-slate-500 mt-1 mb-4">Start planning an adventure with stops, activities, and budget goals.</p>
            <button onclick="app.openCreateTripModal()" class="px-4 py-2 bg-blue-600 text-white text-xs font-bold rounded-xl shadow">
              + Plan New Trip
            </button>
          </div>
        ` : `
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            ${trips.map(trip => this.renderTripCardHtml(trip)).join('')}
          </div>
        `}

      </div>
    `;
  }

  renderTripCardHtml(trip) {
    const isOver = trip.target_budget > 0 && trip.total_estimated_cost > trip.target_budget;
    const percent = trip.target_budget > 0 ? Math.min(Math.round((trip.total_estimated_cost / trip.target_budget) * 100), 100) : 0;

    return `
      <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover-lift flex flex-col justify-between">
        <div>
          <!-- Card Image & Badges -->
          <div class="relative h-44 w-full bg-slate-100 overflow-hidden cursor-pointer" onclick="app.navigate('itinerary-view', { tripId: ${trip.id} })">
            <img src="${trip.cover_photo || 'https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=800&q=80'}" class="w-full h-full object-cover transition-transform duration-500 hover:scale-105">
            <div class="absolute top-3 left-3 flex items-center space-x-1.5">
              <span class="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider backdrop-blur-md shadow-sm ${trip.is_public ? 'bg-emerald-500/90 text-white' : 'bg-slate-800/80 text-white'}">
                ${trip.is_public ? '🌍 Public' : '🔒 Private'}
              </span>
            </div>
            <div class="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white drop-shadow-md text-xs font-semibold">
              <span class="bg-black/40 backdrop-blur-sm px-2 py-0.5 rounded-md">📅 ${trip.start_date} to ${trip.end_date}</span>
            </div>
          </div>

          <!-- Card Content -->
          <div class="p-5">
            <h3 class="font-heading font-bold text-lg text-slate-900 hover:text-blue-600 transition cursor-pointer line-clamp-1" onclick="app.navigate('itinerary-view', { tripId: ${trip.id} })">
              ${trip.name}
            </h3>
            <p class="text-xs text-slate-500 mt-1 line-clamp-2">${trip.description || 'Custom multi-city travel itinerary.'}</p>

            <!-- Destinations Summary -->
            <div class="mt-3 flex flex-wrap gap-1.5">
              ${(trip.destinations || []).slice(0, 3).map(dest => `
                <span class="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-100 text-[11px] font-medium flex items-center space-x-1">
                  <i data-lucide="map-pin" class="w-3 h-3"></i>
                  <span>${dest}</span>
                </span>
              `).join('')}
              ${(trip.destinations || []).length > 3 ? `
                <span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-medium">+${trip.destinations.length - 3} more</span>
              ` : ''}
              ${(!trip.destinations || trip.destinations.length === 0) ? `
                <span class="text-xs text-slate-400 italic">No stops added yet</span>
              ` : ''}
            </div>

            <!-- Budget Progress -->
            <div class="mt-4 pt-3 border-t border-slate-100">
              <div class="flex items-center justify-between text-xs mb-1 font-medium">
                <span class="text-slate-600">Est. Spend: <strong class="text-slate-900">$${(trip.total_estimated_cost || 0).toLocaleString()}</strong></span>
                <span class="${isOver ? 'text-rose-600 font-bold' : 'text-slate-500'}">Target: $${(trip.target_budget || 0).toLocaleString()}</span>
              </div>
              <div class="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                <div class="h-full rounded-full ${isOver ? 'bg-rose-500' : 'bg-blue-600'}" style="width: ${percent}%"></div>
              </div>
            </div>
          </div>
        </div>

        <!-- Card Footer Actions -->
        <div class="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
          <div class="flex items-center space-x-1 text-xs text-slate-500">
            <span>📍 ${trip.stop_count || 0} stops</span>
            <span>•</span>
            <span>🎯 ${trip.activity_count || 0} activities</span>
          </div>

          <div class="flex items-center space-x-1">
            <button onclick="app.navigate('itinerary-builder', { tripId: ${trip.id} })" title="Open Builder" class="p-1.5 text-slate-600 hover:text-blue-600 hover:bg-white rounded-lg border border-transparent hover:border-slate-200 transition">
              <i data-lucide="edit-3" class="w-4 h-4"></i>
            </button>
            <button onclick="app.copyTripAction(${trip.id})" title="Fork / Copy Trip" class="p-1.5 text-slate-600 hover:text-emerald-600 hover:bg-white rounded-lg border border-transparent hover:border-slate-200 transition">
              <i data-lucide="copy" class="w-4 h-4"></i>
            </button>
            <button onclick="app.deleteTripAction(${trip.id})" title="Delete Trip" class="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-white rounded-lg border border-transparent hover:border-slate-200 transition">
              <i data-lucide="trash-2" class="w-4 h-4"></i>
            </button>
          </div>
        </div>
      </div>
    `;
  }

  async copyTripAction(tripId) {
    try {
      const res = await window.api.copyTrip(tripId);
      this.toast('Trip copied to your itineraries!', 'success');
      if (window.confetti) window.confetti({ particleCount: 50, spread: 50 });
      this.navigate('itinerary-builder', { tripId: res.new_trip_id });
    } catch (e) {
      this.toast(e.message || 'Error copying trip', 'error');
    }
  }

  async deleteTripAction(tripId) {
    if (!confirm('Are you sure you want to delete this trip and all its stops?')) return;
    try {
      await window.api.deleteTrip(tripId);
      this.toast('Trip deleted', 'info');
      this.navigate('my-trips');
    } catch (e) {
      this.toast(e.message || 'Error deleting trip', 'error');
    }
  }

  // ================= 5. ITINERARY BUILDER SCREEN =================
  async renderItineraryBuilder(container, tripId) {
    if (!tripId) {
      this.navigate('my-trips');
      return;
    }

    let trip;
    try {
      trip = await window.api.getTrip(tripId);
      this.activeTrip = trip;
      this.activeTripId = tripId;
    } catch (e) {
      this.toast('Failed to load trip', 'error');
      this.navigate('my-trips');
      return;
    }

    container.innerHTML = `
      <div class="space-y-6 animate-fadeIn">
        
        <!-- Header with Sub-Navigation Tabs -->
        <div class="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div class="flex items-center space-x-2 text-xs text-blue-600 font-bold uppercase tracking-wider mb-1">
              <button onclick="app.navigate('my-trips')" class="hover:underline flex items-center space-x-1">
                <i data-lucide="chevron-left" class="w-3.5 h-3.5"></i>
                <span>All Trips</span>
              </button>
              <span>/</span>
              <span>Itinerary Builder</span>
            </div>
            <h1 class="text-2xl font-extrabold font-heading text-slate-900">${trip.name}</h1>
            <p class="text-xs text-slate-500 mt-0.5">📅 ${trip.start_date} to ${trip.end_date} &bull; Target Budget: <strong>$${(trip.target_budget || 0).toLocaleString()}</strong></p>
          </div>

          <!-- Trip View Mode Switcher -->
          <div class="flex flex-wrap items-center gap-2">
            <button onclick="app.navigate('itinerary-builder', { tripId: ${trip.id} })" class="px-3 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold shadow-sm flex items-center space-x-1.5">
              <i data-lucide="sliders" class="w-4 h-4"></i>
              <span>Builder</span>
            </button>
            <button onclick="app.navigate('itinerary-view', { tripId: ${trip.id} })" class="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition flex items-center space-x-1.5">
              <i data-lucide="list-ordered" class="w-4 h-4"></i>
              <span>Day View</span>
            </button>
            <button onclick="app.navigate('calendar-view', { tripId: ${trip.id} })" class="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition flex items-center space-x-1.5">
              <i data-lucide="calendar" class="w-4 h-4"></i>
              <span>Calendar</span>
            </button>
            <button onclick="app.navigate('budget-view', { tripId: ${trip.id} })" class="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition flex items-center space-x-1.5">
              <i data-lucide="pie-chart" class="w-4 h-4"></i>
              <span>Budget</span>
            </button>
            <button onclick="app.openShareModal(${trip.id})" class="px-3 py-2 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-bold transition flex items-center space-x-1.5 border border-emerald-200">
              <i data-lucide="share-2" class="w-4 h-4"></i>
              <span>Share</span>
            </button>
          </div>
        </div>

        <!-- 2 Column Layout: Stops Builder + Interactive Map -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          <!-- Left: Ordered Stops & Activity Management (7 Cols) -->
          <div class="lg:col-span-7 space-y-6">
            <div class="flex items-center justify-between">
              <div>
                <h2 class="text-lg font-bold font-heading text-slate-900">Trip Stops & Sequence</h2>
                <p class="text-xs text-slate-500">Order your city destinations, transit methods, and daily activities</p>
              </div>
              <button onclick="app.openAddStopModal(${trip.id})" class="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition flex items-center space-x-1.5">
                <i data-lucide="plus" class="w-4 h-4"></i>
                <span>Add Stop</span>
              </button>
            </div>

            <!-- Stops List Container -->
            <div id="stops-container" class="space-y-4">
              ${(trip.stops || []).length === 0 ? `
                <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center">
                  <i data-lucide="map-pin" class="w-8 h-8 text-blue-500 mx-auto mb-2"></i>
                  <h4 class="font-bold text-slate-800 text-sm">No City Stops Added Yet</h4>
                  <p class="text-xs text-slate-500 mt-1 mb-3">Add your first city stop to begin scheduling daily activities.</p>
                  <button onclick="app.openAddStopModal(${trip.id})" class="px-4 py-2 bg-blue-600 text-white text-xs font-bold rounded-xl shadow">
                    + Add First Stop
                  </button>
                </div>
              ` : (trip.stops || []).map((stop, index) => this.renderStopBuilderCardHtml(stop, index, trip.stops.length)).join('')}
            </div>
          </div>

          <!-- Right: Interactive Route Map (5 Cols) -->
          <div class="lg:col-span-5 space-y-4">
            <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm sticky top-24">
              <div class="p-4 border-b border-slate-100 flex items-center justify-between">
                <div class="flex items-center space-x-2">
                  <i data-lucide="map" class="w-4 h-4 text-blue-600"></i>
                  <h3 class="font-bold text-sm text-slate-800">Visual Journey Map</h3>
                </div>
                <span class="text-xs text-slate-500 font-medium">${(trip.stops || []).length} stops connected</span>
              </div>
              <div id="itinerary-map" class="w-full h-96 bg-slate-100 z-0"></div>
              <div class="p-3 bg-slate-50 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
                <span>Pins represent ordered stops with transit path</span>
                <span>Zoom / Pan enabled</span>
              </div>
            </div>
          </div>

        </div>

      </div>
    `;

    // Initialize map with trip stops
    setTimeout(() => {
      this.mapInstance = new TripMap('itinerary-map');
      this.mapInstance.init();
      this.mapInstance.renderStops(trip.stops || []);
    }, 150);
  }

  renderStopBuilderCardHtml(stop, index, totalStops) {
    const arrival = new Date(stop.arrival_date);
    const departure = new Date(stop.departure_date);
    const durationDays = Math.max(1, Math.round((departure - arrival) / (1000 * 60 * 60 * 24)));

    return `
      <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden transition-all hover:border-slate-300">
        
        <!-- Stop Top Bar -->
        <div class="p-4 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between">
          <div class="flex items-center space-x-3">
            <div class="w-7 h-7 rounded-lg bg-blue-600 text-white font-bold text-xs flex items-center justify-center shadow-sm">
              ${index + 1}
            </div>
            <div>
              <h3 class="font-bold text-slate-900 text-base">${stop.city_name}, ${stop.city_country}</h3>
              <div class="text-xs text-slate-500 font-medium flex items-center space-x-2">
                <span>📅 ${stop.arrival_date} &rarr; ${stop.departure_date} (${durationDays} days)</span>
                <span>•</span>
                <span>🚆 ${stop.transport_mode || 'Flight'} ($${stop.transport_cost || 0})</span>
              </div>
            </div>
          </div>

          <!-- Stop Actions -->
          <div class="flex items-center space-x-1">
            ${index > 0 ? `
              <button onclick="app.moveStopOrder(${stop.trip_id}, ${stop.id}, 'up')" title="Move Up" class="p-1 text-slate-500 hover:text-blue-600 rounded">
                <i data-lucide="arrow-up" class="w-4 h-4"></i>
              </button>
            ` : ''}
            ${index < totalStops - 1 ? `
              <button onclick="app.moveStopOrder(${stop.trip_id}, ${stop.id}, 'down')" title="Move Down" class="p-1 text-slate-500 hover:text-blue-600 rounded">
                <i data-lucide="arrow-down" class="w-4 h-4"></i>
              </button>
            ` : ''}
            <button onclick="app.openEditStopModal(${stop.id})" title="Edit Stop" class="p-1 text-slate-500 hover:text-blue-600 rounded">
              <i data-lucide="edit-2" class="w-4 h-4"></i>
            </button>
            <button onclick="app.deleteStopAction(${stop.id}, ${stop.trip_id})" title="Delete Stop" class="p-1 text-slate-400 hover:text-rose-600 rounded">
              <i data-lucide="trash-2" class="w-4 h-4"></i>
            </button>
          </div>
        </div>

        <!-- Stop Activities Body -->
        <div class="p-4 space-y-3">
          <div class="flex items-center justify-between text-xs font-bold text-slate-600">
            <span>Planned Activities (${(stop.activities || []).length})</span>
            <button onclick="app.openAddActivityModal(${stop.id}, ${stop.city_id})" class="text-blue-600 hover:text-blue-800 flex items-center space-x-1">
              <i data-lucide="plus" class="w-3.5 h-3.5"></i>
              <span>+ Add Activity</span>
            </button>
          </div>

          ${(!stop.activities || stop.activities.length === 0) ? `
            <div class="p-3 bg-slate-50 rounded-xl text-center text-xs text-slate-400">
              No activities scheduled for ${stop.city_name}. Click "+ Add Activity" or search the catalog.
            </div>
          ` : `
            <div class="space-y-2">
              ${stop.activities.map(act => `
                <div class="p-2.5 rounded-xl border border-slate-100 bg-slate-50 hover:bg-blue-50/50 transition flex items-center justify-between text-xs">
                  <div class="flex items-center space-x-2.5">
                    <span class="px-2 py-0.5 rounded-md font-bold text-[10px] ${
                      act.time_slot === 'Morning' ? 'bg-amber-100 text-amber-800' :
                      act.time_slot === 'Afternoon' ? 'bg-sky-100 text-sky-800' :
                      act.time_slot === 'Evening' ? 'bg-purple-100 text-purple-800' : 'bg-slate-200 text-slate-800'
                    }">
                      ${act.time_slot || 'Morning'} (Day ${act.day_number || 1})
                    </span>
                    <div>
                      <div class="font-bold text-slate-800">${act.name}</div>
                      <div class="text-[11px] text-slate-500 font-medium">${act.category} &bull; ${act.duration_hours || 2}h</div>
                    </div>
                  </div>
                  <div class="flex items-center space-x-3">
                    <span class="font-bold text-slate-700">$${act.cost || 0}</span>
                    <button onclick="app.deleteActivityAction(${act.id}, ${stop.trip_id})" class="text-slate-400 hover:text-rose-600">
                      <i data-lucide="x" class="w-3.5 h-3.5"></i>
                    </button>
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        </div>

      </div>
    `;
  }

  // ================= STOP & ACTIVITY MODALS =================
  openAddStopModal(tripId) {
    const modal = document.getElementById('stop-modal');
    if (!modal) return;

    modal.innerHTML = `
      <div class="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl relative animate-fadeIn border border-slate-100">
        <button onclick="app.closeStopModal()" class="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1 rounded-lg">
          <i data-lucide="x" class="w-5 h-5"></i>
        </button>

        <div class="flex items-center space-x-3 mb-5">
          <div class="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center">
            <i data-lucide="map-pin" class="w-5 h-5"></i>
          </div>
          <div>
            <h2 class="text-xl font-bold font-heading text-slate-900">Add City Destination Stop</h2>
            <p class="text-xs text-slate-500">Pick from our global catalog of cities</p>
          </div>
        </div>

        <form onsubmit="app.handleAddStopSubmit(event, ${tripId})" class="space-y-4">
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Select City *</label>
            <select id="stop-city-id" required class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
              ${this.cachedCities.map(c => `
                <option value="${c.id}">${c.name}, ${c.country} (${c.region})</option>
              `).join('')}
            </select>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Arrival Date *</label>
              <input type="date" id="stop-arrival" required value="${this.activeTrip ? this.activeTrip.start_date : ''}" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Departure Date *</label>
              <input type="date" id="stop-departure" required value="${this.activeTrip ? this.activeTrip.end_date : ''}" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Transit Mode</label>
              <select id="stop-transport-mode" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
                <option value="Flight">✈️ Flight</option>
                <option value="Train">🚆 Train</option>
                <option value="Car">🚗 Rental Car</option>
                <option value="Bus">🚌 Bus</option>
                <option value="Ferry">🚢 Ferry</option>
              </select>
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Transit Cost ($)</label>
              <input type="number" step="10" min="0" id="stop-transport-cost" value="100" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
            </div>
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Est. Accommodation Cost ($)</label>
            <input type="number" step="50" min="0" id="stop-accom-cost" value="300" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Notes / Hotel Info</label>
            <input type="text" id="stop-notes" placeholder="e.g. Near Central Station, breakfast included" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
          </div>

          <div class="pt-2 flex items-center justify-end space-x-2">
            <button type="button" onclick="app.closeStopModal()" class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition">Cancel</button>
            <button type="submit" class="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md transition transform active:scale-95">Add Stop</button>
          </div>
        </form>
      </div>
    `;

    modal.classList.remove('hidden');
    lucide.createIcons();
  }

  closeStopModal() {
    const modal = document.getElementById('stop-modal');
    if (modal) modal.classList.add('hidden');
  }

  async handleAddStopSubmit(event, tripId) {
    event.preventDefault();
    const city_id = parseInt(document.getElementById('stop-city-id').value);
    const arrival_date = document.getElementById('stop-arrival').value;
    const departure_date = document.getElementById('stop-departure').value;
    const transport_mode = document.getElementById('stop-transport-mode').value;
    const transport_cost = parseFloat(document.getElementById('stop-transport-cost').value) || 0;
    const accommodation_cost = parseFloat(document.getElementById('stop-accom-cost').value) || 0;
    const notes = document.getElementById('stop-notes').value;

    try {
      await window.api.addStop(tripId, { city_id, arrival_date, departure_date, transport_mode, transport_cost, accommodation_cost, notes });
      this.toast('Stop added to itinerary!', 'success');
      this.closeStopModal();
      this.navigate('itinerary-builder', { tripId });
    } catch (e) {
      this.toast(e.message || 'Error adding stop', 'error');
    }
  }

  async deleteStopAction(stopId, tripId) {
    if (!confirm('Remove this destination stop and its activities?')) return;
    try {
      await window.api.deleteStop(stopId);
      this.toast('Stop removed', 'info');
      this.navigate('itinerary-builder', { tripId });
    } catch (e) {
      this.toast(e.message || 'Error deleting stop', 'error');
    }
  }

  async moveStopOrder(tripId, stopId, direction) {
    if (!this.activeTrip || !this.activeTrip.stops) return;
    const stops = [...this.activeTrip.stops];
    const currentIndex = stops.findIndex(s => s.id === stopId);
    if (currentIndex === -1) return;

    const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    if (targetIndex < 0 || targetIndex >= stops.length) return;

    // Swap
    const temp = stops[currentIndex];
    stops[currentIndex] = stops[targetIndex];
    stops[targetIndex] = temp;

    const reorderedIds = stops.map(s => s.id);
    try {
      await window.api.reorderStops(tripId, reorderedIds);
      this.toast('Stops reordered', 'success');
      this.navigate('itinerary-builder', { tripId });
    } catch (e) {
      this.toast(e.message || 'Error reordering stops', 'error');
    }
  }

  async openAddActivityModal(stopId, cityId) {
    const modal = document.getElementById('activity-modal');
    if (!modal) return;

    // Fetch catalog activities for this city
    let catalog = [];
    try {
      catalog = await window.api.searchCatalogActivities({ city_id: cityId });
    } catch (e) {
      console.warn(e);
    }

    modal.innerHTML = `
      <div class="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl relative animate-fadeIn border border-slate-100">
        <button onclick="app.closeActivityModal()" class="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1 rounded-lg">
          <i data-lucide="x" class="w-5 h-5"></i>
        </button>

        <div class="flex items-center space-x-3 mb-5">
          <div class="w-10 h-10 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center">
            <i data-lucide="sparkles" class="w-5 h-5"></i>
          </div>
          <div>
            <h2 class="text-xl font-bold font-heading text-slate-900">Add Experience / Activity</h2>
            <p class="text-xs text-slate-500">Pick from top city highlights or create a custom plan</p>
          </div>
        </div>

        ${catalog.length > 0 ? `
          <div class="mb-4">
            <label class="block text-xs font-bold text-slate-700 mb-1.5">⚡ Quick Add Recommended Attractions:</label>
            <div class="max-h-36 overflow-y-auto space-y-1.5 border border-slate-200 rounded-xl p-2 bg-slate-50">
              ${catalog.map(c => `
                <div class="p-2 rounded-lg bg-white border border-slate-200 flex items-center justify-between text-xs hover:border-blue-300 transition">
                  <div>
                    <div class="font-bold text-slate-800">${c.name}</div>
                    <div class="text-[10px] text-slate-500">${c.category} &bull; $${c.cost} &bull; ${c.duration_hours}h</div>
                  </div>
                  <button onclick="app.quickAddCatalogActivity(${stopId}, ${c.id})" class="px-2 py-1 bg-blue-50 text-blue-700 hover:bg-blue-600 hover:text-white rounded-md font-bold text-[11px] transition">
                    + Add
                  </button>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <form onsubmit="app.handleAddActivitySubmit(event, ${stopId}, ${cityId})" class="space-y-3 pt-2 border-t border-slate-100">
          <div class="text-xs font-bold text-slate-800 uppercase tracking-wider">Or Enter Custom Activity:</div>
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Activity Name *</label>
            <input type="text" id="act-name" required placeholder="e.g. Sunset Dinner Cruise" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Category</label>
              <select id="act-category" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
                <option value="Sightseeing">🏛️ Sightseeing</option>
                <option value="Food & Dining">🍽️ Food & Dining</option>
                <option value="Adventure">🧗 Adventure</option>
                <option value="Culture & History">🎨 Culture & History</option>
                <option value="Nature">🌿 Nature</option>
                <option value="Nightlife">🍸 Nightlife</option>
              </select>
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Time Slot</label>
              <select id="act-slot" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
                <option value="Morning">🌅 Morning</option>
                <option value="Afternoon">☀️ Afternoon</option>
                <option value="Evening">🌇 Evening</option>
                <option value="Night">🌙 Night</option>
              </select>
            </div>
          </div>

          <div class="grid grid-cols-3 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Day #</label>
              <input type="number" min="1" max="30" id="act-day" value="1" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Est. Cost ($)</label>
              <input type="number" step="5" min="0" id="act-cost" value="25" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Duration (hrs)</label>
              <input type="number" step="0.5" min="0.5" id="act-duration" value="2.0" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
            </div>
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Description / Notes</label>
            <input type="text" id="act-desc" placeholder="Details, ticket info..." class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
          </div>

          <div class="pt-2 flex items-center justify-end space-x-2">
            <button type="button" onclick="app.closeActivityModal()" class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition">Cancel</button>
            <button type="submit" class="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md transition transform active:scale-95">Save Activity</button>
          </div>
        </form>
      </div>
    `;

    modal.classList.remove('hidden');
    lucide.createIcons();
  }

  closeActivityModal() {
    const modal = document.getElementById('activity-modal');
    if (modal) modal.classList.add('hidden');
  }

  async quickAddCatalogActivity(stopId, catalogId) {
    try {
      const catalog = await window.api.searchCatalogActivities();
      const item = catalog.find(c => c.id === catalogId);
      if (!item) return;

      await window.api.addActivity(stopId, {
        city_id: item.city_id,
        name: item.name,
        category: item.category,
        cost: item.cost,
        duration_hours: item.duration_hours,
        day_number: 1,
        time_slot: item.time_slot || 'Morning',
        description: item.description,
        image_url: item.image_url,
        rating: item.rating
      });

      this.toast(`Added "${item.name}"!`, 'success');
      this.closeActivityModal();
      this.navigate('itinerary-builder', { tripId: this.activeTripId });
    } catch (e) {
      this.toast(e.message || 'Error adding activity', 'error');
    }
  }

  async handleAddActivitySubmit(event, stopId, cityId) {
    event.preventDefault();
    const name = document.getElementById('act-name').value;
    const category = document.getElementById('act-category').value;
    const time_slot = document.getElementById('act-slot').value;
    const day_number = parseInt(document.getElementById('act-day').value) || 1;
    const cost = parseFloat(document.getElementById('act-cost').value) || 0;
    const duration_hours = parseFloat(document.getElementById('act-duration').value) || 2.0;
    const description = document.getElementById('act-desc').value;

    try {
      await window.api.addActivity(stopId, { city_id: cityId, name, category, time_slot, day_number, cost, duration_hours, description });
      this.toast('Activity added!', 'success');
      this.closeActivityModal();
      this.navigate('itinerary-builder', { tripId: this.activeTripId });
    } catch (e) {
      this.toast(e.message || 'Error saving activity', 'error');
    }
  }

  async deleteActivityAction(activityId, tripId) {
    try {
      await window.api.deleteActivity(activityId);
      this.toast('Activity removed', 'info');
      this.navigate('itinerary-builder', { tripId });
    } catch (e) {
      this.toast(e.message || 'Error removing activity', 'error');
    }
  }

  // ================= 6. ITINERARY DAY-WISE VIEW SCREEN =================
  async renderItineraryView(container, tripId) {
    if (!tripId) {
      this.navigate('my-trips');
      return;
    }

    let trip;
    try {
      trip = await window.api.getTrip(tripId);
      this.activeTrip = trip;
    } catch (e) {
      this.toast('Failed to load trip', 'error');
      return;
    }

    container.innerHTML = `
      <div class="space-y-6 animate-fadeIn">
        
        <!-- Header -->
        <div class="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div class="flex items-center space-x-2 text-xs text-blue-600 font-bold uppercase tracking-wider mb-1">
              <button onclick="app.navigate('my-trips')" class="hover:underline flex items-center space-x-1">
                <i data-lucide="chevron-left" class="w-3.5 h-3.5"></i>
                <span>All Trips</span>
              </button>
              <span>/</span>
              <span>Day-by-Day Itinerary Plan</span>
            </div>
            <h1 class="text-2xl font-extrabold font-heading text-slate-900">${trip.name}</h1>
            <p class="text-xs text-slate-500 mt-0.5">${trip.description || 'Full structured travel schedule'}</p>
          </div>

          <!-- Controls -->
          <div class="flex flex-wrap items-center gap-2 no-print">
            <button onclick="app.navigate('itinerary-builder', { tripId: ${trip.id} })" class="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition flex items-center space-x-1.5">
              <i data-lucide="sliders" class="w-4 h-4"></i>
              <span>Builder</span>
            </button>
            <button onclick="app.navigate('calendar-view', { tripId: ${trip.id} })" class="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition flex items-center space-x-1.5">
              <i data-lucide="calendar" class="w-4 h-4"></i>
              <span>Calendar</span>
            </button>
            <button onclick="app.navigate('budget-view', { tripId: ${trip.id} })" class="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition flex items-center space-x-1.5">
              <i data-lucide="pie-chart" class="w-4 h-4"></i>
              <span>Budget</span>
            </button>
            <button onclick="window.print()" class="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition flex items-center space-x-1.5">
              <i data-lucide="printer" class="w-4 h-4"></i>
              <span>Print / PDF</span>
            </button>
            <button onclick="app.openShareModal(${trip.id})" class="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition flex items-center space-x-1.5 shadow-sm">
              <i data-lucide="share-2" class="w-4 h-4"></i>
              <span>Share Itinerary</span>
            </button>
          </div>
        </div>

        <!-- Day-Wise Breakdown Content -->
        <div class="space-y-6">
          ${(trip.stops || []).length === 0 ? `
            <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center">
              <p class="text-xs text-slate-500">No destinations in this itinerary yet.</p>
              <button onclick="app.navigate('itinerary-builder', { tripId: ${trip.id} })" class="mt-3 px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold">
                Open Builder to Add Stops
              </button>
            </div>
          ` : (trip.stops || []).map((stop, stopIndex) => `
            <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              
              <!-- Stop Header Banner -->
              <div class="relative h-32 w-full bg-slate-800 flex items-end p-5 text-white overflow-hidden">
                <img src="${stop.city_image || 'https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=800&q=80'}" class="absolute inset-0 w-full h-full object-cover opacity-40">
                <div class="relative z-10 flex items-center justify-between w-full">
                  <div>
                    <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-blue-600/90 text-white">Stop #${stopIndex + 1} &bull; ${stop.city_region}</span>
                    <h2 class="text-2xl font-bold font-heading mt-1">${stop.city_name}, ${stop.city_country}</h2>
                  </div>
                  <div class="text-right text-xs">
                    <div>📅 ${stop.arrival_date} &rarr; ${stop.departure_date}</div>
                    <div class="text-slate-300 mt-0.5">Transit: ${stop.transport_mode} ($${stop.transport_cost || 0})</div>
                  </div>
                </div>
              </div>

              <!-- Day & Activities List -->
              <div class="p-6 space-y-4">
                ${(!stop.activities || stop.activities.length === 0) ? `
                  <p class="text-xs text-slate-400 italic">No scheduled activities for this destination.</p>
                ` : `
                  <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    ${stop.activities.map(act => `
                      <div class="p-4 rounded-xl border border-slate-100 bg-slate-50 hover:bg-slate-100/80 transition flex items-start space-x-3">
                        <div class="w-9 h-9 rounded-lg bg-blue-100 text-blue-600 font-bold flex items-center justify-center flex-shrink-0 text-sm">
                          ${act.day_number || 1}
                        </div>
                        <div class="flex-1">
                          <div class="flex items-center justify-between">
                            <span class="px-2 py-0.5 rounded text-[10px] font-bold ${
                              act.time_slot === 'Morning' ? 'bg-amber-100 text-amber-800' :
                              act.time_slot === 'Afternoon' ? 'bg-sky-100 text-sky-800' :
                              act.time_slot === 'Evening' ? 'bg-purple-100 text-purple-800' : 'bg-slate-200 text-slate-800'
                            }">${act.time_slot || 'Morning'}</span>
                            <span class="font-bold text-slate-900 text-xs">$${act.cost || 0}</span>
                          </div>
                          <h4 class="font-bold text-slate-900 text-sm mt-1">${act.name}</h4>
                          <p class="text-xs text-slate-500 mt-0.5 line-clamp-2">${act.description || ''}</p>
                          <div class="mt-2 text-[11px] text-slate-400 font-medium flex items-center space-x-2">
                            <span>🏷️ ${act.category}</span>
                            <span>•</span>
                            <span>⏱️ ${act.duration_hours || 2} hours</span>
                          </div>
                        </div>
                      </div>
                    `).join('')}
                  </div>
                `}
              </div>

            </div>
          `).join('')}
        </div>

      </div>
    `;
  }

  // ================= 7. CITY SEARCH & DISCOVERY SCREEN =================
  async renderCitySearch(container) {
    container.innerHTML = `
      <div class="space-y-6 animate-fadeIn">
        
        <!-- Search Header -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 class="text-2xl font-extrabold font-heading text-slate-900">Explore Global Destinations</h1>
            <p class="text-xs text-slate-500 mt-0.5">Discover top travel hubs, cost indexes, and popular attractions</p>
          </div>
        </div>

        <!-- Filters & Search Bar -->
        <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-center gap-3">
          <div class="relative flex-1 w-full">
            <i data-lucide="search" class="w-4 h-4 text-slate-400 absolute left-3.5 top-3"></i>
            <input type="text" id="city-search-input" oninput="app.filterCities()" placeholder="Search cities, countries, or keywords..." class="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
          </div>

          <div class="flex items-center space-x-2 w-full md:w-auto">
            <select id="city-region-filter" onchange="app.filterCities()" class="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold focus:ring-2 focus:ring-blue-500 focus:outline-none">
              <option value="all">All Regions</option>
              <option value="Europe">Europe</option>
              <option value="Asia">Asia</option>
              <option value="Americas">Americas</option>
              <option value="Africa">Africa</option>
              <option value="Oceania">Oceania</option>
            </select>

            <select id="city-cost-filter" onchange="app.filterCities()" class="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold focus:ring-2 focus:ring-blue-500 focus:outline-none">
              <option value="">All Budgets</option>
              <option value="1">Budget ($)</option>
              <option value="2">Moderate ($$)</option>
              <option value="3">Luxury ($$$)</option>
            </select>
          </div>
        </div>

        <!-- City Results Grid -->
        <div id="city-grid" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          ${this.cachedCities.map(city => this.renderCityCardHtml(city)).join('')}
        </div>

      </div>
    `;
    lucide.createIcons();
  }

  async filterCities() {
    const q = document.getElementById('city-search-input').value;
    const region = document.getElementById('city-region-filter').value;
    const costIndex = document.getElementById('city-cost-filter').value;

    try {
      const cities = await window.api.searchCities(q, region, costIndex ? parseInt(costIndex) : null);
      const grid = document.getElementById('city-grid');
      if (grid) {
        if (cities.length === 0) {
          grid.innerHTML = `
            <div class="col-span-full py-12 text-center text-slate-500 text-xs">
              No matching destinations found for "${q}".
            </div>
          `;
        } else {
          grid.innerHTML = cities.map(c => this.renderCityCardHtml(c)).join('');
        }
        lucide.createIcons();
      }
    } catch (e) {
      console.warn(e);
    }
  }

  renderCityCardHtml(city) {
    const costLabels = { 1: 'Budget ($)', 2: 'Moderate ($$)', 3: 'Luxury ($$$)' };
    const costColors = { 1: 'text-emerald-700 bg-emerald-50 border-emerald-200', 2: 'text-blue-700 bg-blue-50 border-blue-200', 3: 'text-purple-700 bg-purple-50 border-purple-200' };

    return `
      <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover-lift flex flex-col justify-between">
        <div>
          <div class="relative h-40 w-full overflow-hidden cursor-pointer" onclick="app.openCityModal(${city.id})">
            <img src="${city.image_url || 'https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=600&q=80'}" class="w-full h-full object-cover transition-transform duration-500 hover:scale-105">
            <button onclick="event.stopPropagation(); app.toggleBookmarkCity(${city.id})" class="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-white/80 backdrop-blur-sm text-slate-600 hover:text-rose-500 transition shadow">
              <i data-lucide="heart" class="w-4 h-4 ${city.is_saved ? 'fill-rose-500 text-rose-500' : ''}"></i>
            </button>
            <div class="absolute bottom-2.5 left-2.5">
              <span class="px-2 py-0.5 rounded-md text-[10px] font-bold border backdrop-blur-md bg-white/90 text-slate-800 shadow-sm">
                ⭐ ${city.popularity_score || 4.8}
              </span>
            </div>
          </div>

          <div class="p-4">
            <div class="flex items-center justify-between mb-1">
              <span class="text-[11px] font-bold uppercase tracking-wider text-slate-400">${city.region}</span>
              <span class="px-2 py-0.5 rounded text-[10px] font-bold border ${costColors[city.cost_index] || costColors[2]}">
                ${costLabels[city.cost_index] || 'Moderate'}
              </span>
            </div>
            <h3 class="font-heading font-bold text-base text-slate-900 hover:text-blue-600 transition cursor-pointer" onclick="app.openCityModal(${city.id})">
              ${city.name}, ${city.country}
            </h3>
            <p class="text-xs text-slate-500 mt-1 line-clamp-2">${city.description || ''}</p>
          </div>
        </div>

        <div class="p-4 pt-0 flex items-center justify-between">
          <span class="text-xs text-slate-600 font-medium">~$${city.avg_daily_cost || 120}/day</span>
          <button onclick="app.openCityModal(${city.id})" class="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white text-xs font-bold transition">
            Explore &bull; View
          </button>
        </div>
      </div>
    `;
  }

  async openCityModal(cityId) {
    const modal = document.getElementById('city-modal');
    if (!modal) return;

    let city;
    try {
      city = await window.api.getCityDetails(cityId);
    } catch (e) {
      this.toast('Failed to load city info', 'error');
      return;
    }

    modal.innerHTML = `
      <div class="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl relative animate-fadeIn border border-slate-100">
        <div class="relative h-48 w-full bg-slate-900">
          <img src="${city.image_url}" class="w-full h-full object-cover opacity-80">
          <button onclick="app.closeCityModal()" class="absolute top-4 right-4 bg-black/40 text-white p-1.5 rounded-full hover:bg-black/60 transition">
            <i data-lucide="x" class="w-4 h-4"></i>
          </button>
          <div class="absolute bottom-4 left-4 right-4 text-white">
            <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-600">${city.region}</span>
            <h2 class="text-2xl font-bold font-heading mt-1">${city.name}, ${city.country}</h2>
          </div>
        </div>

        <div class="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
          <p class="text-xs text-slate-600 leading-relaxed">${city.description}</p>

          <div class="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs">
            <div>
              <span class="text-slate-400">Average Daily Cost:</span>
              <div class="font-bold text-slate-800 text-sm">$${city.avg_daily_cost}/day</div>
            </div>
            <div>
              <span class="text-slate-400">Popularity Score:</span>
              <div class="font-bold text-slate-800 text-sm">⭐ ${city.popularity_score} / 5.0</div>
            </div>
          </div>

          <div>
            <h4 class="font-bold text-slate-900 text-xs uppercase tracking-wider mb-2">Curated Highlights & Activities</h4>
            <div class="space-y-2">
              ${(city.catalog_activities || []).map(a => `
                <div class="p-2.5 rounded-xl border border-slate-100 bg-slate-50 flex items-center justify-between text-xs">
                  <div>
                    <div class="font-bold text-slate-800">${a.name}</div>
                    <div class="text-[11px] text-slate-500">${a.category} &bull; ${a.duration_hours}h</div>
                  </div>
                  <span class="font-bold text-slate-700">$${a.cost}</span>
                </div>
              `).join('')}
            </div>
          </div>
        </div>

        <div class="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end space-x-2">
          <button onclick="app.closeCityModal()" class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600">Close</button>
          <button onclick="app.closeCityModal(); app.openCreateTripModal()" class="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold shadow hover:bg-blue-700">
            + Plan Trip to ${city.name}
          </button>
        </div>
      </div>
    `;

    modal.classList.remove('hidden');
    lucide.createIcons();
  }

  closeCityModal() {
    const modal = document.getElementById('city-modal');
    if (modal) modal.classList.add('hidden');
  }

  async toggleBookmarkCity(cityId) {
    if (!this.currentUser) {
      this.toast('Please log in to save destinations', 'warning');
      this.openAuthModal('login');
      return;
    }
    try {
      const res = await window.api.toggleSaveCity(cityId);
      this.toast(res.saved ? 'Added to Saved Destinations!' : 'Removed from saved', 'info');
      // update cache
      const item = this.cachedCities.find(c => c.id === cityId);
      if (item) item.is_saved = res.saved;
      if (this.currentView === 'city-search') this.filterCities();
    } catch (e) {
      this.toast(e.message || 'Error updating bookmark', 'error');
    }
  }

  // ================= 8. ACTIVITY SEARCH SCREEN =================
  async renderActivitySearch(container) {
    let activities = [];
    try {
      activities = await window.api.searchCatalogActivities();
    } catch (e) {
      console.warn(e);
    }

    container.innerHTML = `
      <div class="space-y-6 animate-fadeIn">
        
        <!-- Header -->
        <div>
          <h1 class="text-2xl font-extrabold font-heading text-slate-900">Curated Experiences & Activities</h1>
          <p class="text-xs text-slate-500 mt-0.5">Filter sightseeing, food tours, outdoor adventures, and nightlife</p>
        </div>

        <!-- Filter Controls -->
        <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-center gap-3">
          <div class="relative flex-1 w-full">
            <i data-lucide="search" class="w-4 h-4 text-slate-400 absolute left-3.5 top-3"></i>
            <input type="text" id="act-search-input" oninput="app.filterActivities()" placeholder="Search activities..." class="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
          </div>

          <select id="act-category-filter" onchange="app.filterActivities()" class="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold focus:ring-2 focus:ring-blue-500 focus:outline-none w-full md:w-auto">
            <option value="all">All Categories</option>
            <option value="Sightseeing">Sightseeing</option>
            <option value="Food & Dining">Food & Dining</option>
            <option value="Adventure">Adventure</option>
            <option value="Culture & History">Culture & History</option>
            <option value="Nature">Nature</option>
            <option value="Nightlife">Nightlife</option>
          </select>
        </div>

        <!-- Activities Grid -->
        <div id="act-catalog-grid" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          ${activities.map(a => this.renderActivityCardHtml(a)).join('')}
        </div>

      </div>
    `;
    lucide.createIcons();
  }

  async filterActivities() {
    const q = document.getElementById('act-search-input').value;
    const category = document.getElementById('act-category-filter').value;
    try {
      const activities = await window.api.searchCatalogActivities({ q, category });
      const grid = document.getElementById('act-catalog-grid');
      if (grid) {
        grid.innerHTML = activities.map(a => this.renderActivityCardHtml(a)).join('');
        lucide.createIcons();
      }
    } catch (e) {
      console.warn(e);
    }
  }

  renderActivityCardHtml(act) {
    return `
      <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover-lift flex flex-col justify-between">
        <div>
          <div class="relative h-40 w-full overflow-hidden">
            <img src="${act.image_url || 'https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=600&q=80'}" class="w-full h-full object-cover">
            <div class="absolute top-2.5 left-2.5">
              <span class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-900/80 text-white backdrop-blur-sm">
                ${act.city_name || ''}
              </span>
            </div>
            <div class="absolute bottom-2.5 right-2.5">
              <span class="px-2 py-0.5 rounded-md text-[11px] font-bold bg-blue-600 text-white shadow">
                $${act.cost || 0}
              </span>
            </div>
          </div>

          <div class="p-4">
            <span class="text-[10px] font-bold uppercase tracking-wider text-blue-600">${act.category}</span>
            <h3 class="font-heading font-bold text-sm text-slate-900 mt-0.5 line-clamp-1">${act.name}</h3>
            <p class="text-xs text-slate-500 mt-1 line-clamp-2">${act.description || ''}</p>
          </div>
        </div>

        <div class="p-4 pt-0 flex items-center justify-between text-xs text-slate-500 border-t border-slate-100 mt-2">
          <span>⏱️ ${act.duration_hours || 2} hours</span>
          <span>⭐ ${act.rating || 4.8} / 5</span>
        </div>
      </div>
    `;
  }

  // ================= 9. TRIP BUDGET & COST BREAKDOWN SCREEN =================
  async renderBudgetView(container, tripId) {
    if (!tripId) {
      this.navigate('my-trips');
      return;
    }

    let budget;
    try {
      budget = await window.api.getTripBudget(tripId);
    } catch (e) {
      this.toast('Failed to load budget', 'error');
      return;
    }

    const { target_budget, grand_total, is_overbudget, difference, categories, budget_items } = budget;
    const percent = target_budget > 0 ? Math.min(Math.round((grand_total / target_budget) * 100), 100) : 0;

    container.innerHTML = `
      <div class="space-y-6 animate-fadeIn">
        
        <!-- Header -->
        <div class="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div class="flex items-center space-x-2 text-xs text-blue-600 font-bold uppercase tracking-wider mb-1">
              <button onclick="app.navigate('itinerary-builder', { tripId })" class="hover:underline flex items-center space-x-1">
                <i data-lucide="chevron-left" class="w-3.5 h-3.5"></i>
                <span>Back to Builder</span>
              </button>
              <span>/</span>
              <span>Financial Overview</span>
            </div>
            <h1 class="text-2xl font-extrabold font-heading text-slate-900">Trip Budget & Cost Breakdown</h1>
            <p class="text-xs text-slate-500 mt-0.5">${budget.trip_name}</p>
          </div>

          <div class="flex items-center space-x-2">
            <button onclick="app.openAddBudgetItemModal(${tripId})" class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition flex items-center space-x-1.5">
              <i data-lucide="plus-circle" class="w-4 h-4"></i>
              <span>+ Add Custom Expense</span>
            </button>
          </div>
        </div>

        <!-- Overbudget / Underbudget Alert Banner -->
        ${is_overbudget ? `
          <div class="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 flex items-center space-x-3 shadow-sm">
            <div class="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center flex-shrink-0">
              <i data-lucide="alert-triangle" class="w-5 h-5"></i>
            </div>
            <div>
              <div class="font-bold text-sm">Over Budget Alert!</div>
              <div class="text-xs text-rose-700 mt-0.5">Your planned expenses ($${grand_total.toLocaleString()}) exceed your target budget ($${target_budget.toLocaleString()}) by $${Math.abs(difference).toLocaleString()}. Consider adjusting accommodations or activities.</div>
            </div>
          </div>
        ` : `
          <div class="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center space-x-3 shadow-sm">
            <div class="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center flex-shrink-0">
              <i data-lucide="check-circle-2" class="w-5 h-5"></i>
            </div>
            <div>
              <div class="font-bold text-sm">On Track with Budget!</div>
              <div class="text-xs text-emerald-700 mt-0.5">Total estimated spend is $${grand_total.toLocaleString()} of your $${target_budget.toLocaleString()} target limit. ($${difference.toLocaleString()} remaining buffer).</div>
            </div>
          </div>
        `}

        <!-- Key Financial KPI Cards -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <div class="text-xs font-bold text-slate-500 uppercase">Target Budget</div>
            <div class="text-2xl font-extrabold text-slate-900 font-heading mt-1">$${target_budget.toLocaleString()}</div>
          </div>
          <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <div class="text-xs font-bold text-slate-500 uppercase">Total Estimated Spend</div>
            <div class="text-2xl font-extrabold text-blue-600 font-heading mt-1">$${grand_total.toLocaleString()}</div>
          </div>
          <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <div class="text-xs font-bold text-slate-500 uppercase">Budget Utilization</div>
            <div class="text-2xl font-extrabold ${is_overbudget ? 'text-rose-600' : 'text-emerald-600'} font-heading mt-1">${percent}%</div>
          </div>
        </div>

        <!-- 2 Chart Visualizations -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div class="lg:col-span-6 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <h3 class="font-bold text-sm text-slate-800 mb-4 font-heading">Expense Category Breakdown</h3>
            <div class="h-64 relative">
              <canvas id="budget-category-chart"></canvas>
            </div>
          </div>

          <div class="lg:col-span-6 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <h3 class="font-bold text-sm text-slate-800 mb-4 font-heading">Spending by Destination Stop</h3>
            <div class="h-64 relative">
              <canvas id="budget-stops-chart"></canvas>
            </div>
          </div>
        </div>

        <!-- Custom Line Items Manager -->
        <div class="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
          <div class="flex items-center justify-between">
            <h3 class="font-bold text-sm text-slate-800 font-heading">Custom Expense Line Items</h3>
            <button onclick="app.openAddBudgetItemModal(${tripId})" class="text-xs font-bold text-blue-600 hover:text-blue-800">
              + Add Item
            </button>
          </div>

          ${(budget_items || []).length === 0 ? `
            <p class="text-xs text-slate-400 italic">No custom line items (flights, insurance, dining allowances) added yet.</p>
          ` : `
            <div class="divide-y divide-slate-100">
              ${budget_items.map(item => `
                <div class="py-3 flex items-center justify-between text-xs">
                  <div>
                    <div class="font-bold text-slate-800">${item.title}</div>
                    <div class="text-[11px] text-slate-400 capitalize">${item.category} &bull; ${item.notes || ''}</div>
                  </div>
                  <div class="flex items-center space-x-3">
                    <span class="font-bold text-slate-900 text-sm">$${item.amount.toLocaleString()}</span>
                    <button onclick="app.deleteBudgetItemAction(${item.id}, ${tripId})" class="text-slate-400 hover:text-rose-600">
                      <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                    </button>
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        </div>

      </div>
    `;

    // Render Charts
    setTimeout(() => {
      this.chartsInstance.renderBudgetCharts(budget);
    }, 100);
  }

  openAddBudgetItemModal(tripId) {
    const modal = document.getElementById('trip-modal');
    if (!modal) return;

    modal.innerHTML = `
      <div class="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl relative animate-fadeIn border border-slate-100">
        <button onclick="app.closeTripModal()" class="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1 rounded-lg">
          <i data-lucide="x" class="w-5 h-5"></i>
        </button>

        <div class="flex items-center space-x-3 mb-5">
          <div class="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
            <i data-lucide="plus-circle" class="w-5 h-5"></i>
          </div>
          <div>
            <h2 class="text-xl font-bold font-heading text-slate-900">Add Budget Line Item</h2>
            <p class="text-xs text-slate-500">Record flights, accommodation, food allowances</p>
          </div>
        </div>

        <form onsubmit="app.handleAddBudgetItemSubmit(event, ${tripId})" class="space-y-4">
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Expense Title *</label>
            <input type="text" id="bi-title" required placeholder="e.g. Travel Health Insurance" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Category</label>
              <select id="bi-cat" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
                <option value="transport">Transport</option>
                <option value="stay">Accommodation</option>
                <option value="activities">Activities</option>
                <option value="meals">Meals & Food</option>
                <option value="misc">Miscellaneous</option>
              </select>
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Amount ($) *</label>
              <input type="number" step="10" min="1" id="bi-amount" required value="100" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
            </div>
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Notes</label>
            <input type="text" id="bi-notes" placeholder="Optional details..." class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
          </div>

          <div class="pt-2 flex items-center justify-end space-x-2">
            <button type="button" onclick="app.closeTripModal()" class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600">Cancel</button>
            <button type="submit" class="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow">Save Item</button>
          </div>
        </form>
      </div>
    `;

    modal.classList.remove('hidden');
    lucide.createIcons();
  }

  async handleAddBudgetItemSubmit(event, tripId) {
    event.preventDefault();
    const title = document.getElementById('bi-title').value;
    const category = document.getElementById('bi-cat').value;
    const amount = parseFloat(document.getElementById('bi-amount').value) || 0;
    const notes = document.getElementById('bi-notes').value;

    try {
      await window.api.addBudgetItem(tripId, { title, category, amount, notes });
      this.toast('Expense item added!', 'success');
      this.closeTripModal();
      this.renderBudgetView(document.getElementById('main-content'), tripId);
    } catch (e) {
      this.toast(e.message || 'Error saving expense', 'error');
    }
  }

  async deleteBudgetItemAction(itemId, tripId) {
    try {
      await window.api.deleteBudgetItem(itemId);
      this.toast('Item removed', 'info');
      this.renderBudgetView(document.getElementById('main-content'), tripId);
    } catch (e) {
      this.toast(e.message || 'Error deleting item', 'error');
    }
  }

  // ================= 10. TRIP CALENDAR / TIMELINE SCREEN =================
  async renderCalendarView(container, tripId) {
    if (!tripId) {
      this.navigate('my-trips');
      return;
    }

    let trip;
    try {
      trip = await window.api.getTrip(tripId);
    } catch (e) {
      this.toast('Failed to load trip', 'error');
      return;
    }

    container.innerHTML = `
      <div class="space-y-6 animate-fadeIn">
        
        <!-- Header -->
        <div class="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div class="flex items-center space-x-2 text-xs text-blue-600 font-bold uppercase tracking-wider mb-1">
              <button onclick="app.navigate('itinerary-builder', { tripId })" class="hover:underline flex items-center space-x-1">
                <i data-lucide="chevron-left" class="w-3.5 h-3.5"></i>
                <span>Back to Builder</span>
              </button>
              <span>/</span>
              <span>Visual Calendar</span>
            </div>
            <h1 class="text-2xl font-extrabold font-heading text-slate-900">${trip.name} — Schedule Grid</h1>
            <p class="text-xs text-slate-500 mt-0.5">Day-by-day activity allocations across all journey stops</p>
          </div>
        </div>

        <!-- Visual Days Columns -->
        <div class="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4">
          ${(trip.stops || []).map((stop, sIndex) => `
            <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
              <div class="p-3 bg-blue-600 text-white">
                <div class="text-[10px] font-bold uppercase tracking-wider text-blue-200">Stop #${sIndex + 1}</div>
                <div class="font-bold text-sm">${stop.city_name}</div>
                <div class="text-[11px] text-blue-100">📅 ${stop.arrival_date} &rarr; ${stop.departure_date}</div>
              </div>

              <div class="p-3 space-y-2 flex-1 bg-slate-50/50">
                ${(!stop.activities || stop.activities.length === 0) ? `
                  <p class="text-[11px] text-slate-400 italic py-4 text-center">No activities planned</p>
                ` : stop.activities.map(a => `
                  <div class="p-2.5 rounded-xl bg-white border border-slate-200 shadow-xs text-xs space-y-1">
                    <div class="flex items-center justify-between">
                      <span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700">${a.time_slot}</span>
                      <span class="font-bold text-slate-800">$${a.cost}</span>
                    </div>
                    <div class="font-bold text-slate-900">${a.name}</div>
                    <div class="text-[10px] text-slate-500">${a.duration_hours} hrs</div>
                  </div>
                `).join('')}
              </div>
            </div>
          `).join('')}
        </div>

      </div>
    `;
    lucide.createIcons();
  }

  // ================= 11. PUBLIC / SHARED ITINERARY & FORK SCREEN =================
  async renderPublicShare(container, tripId) {
    let trip;
    try {
      trip = await window.api.getPublicTrip(tripId);
    } catch (e) {
      container.innerHTML = `
        <div class="text-center py-16">
          <i data-lucide="lock" class="w-12 h-12 text-slate-400 mx-auto mb-3"></i>
          <h2 class="text-xl font-bold text-slate-800">Trip is Private or Not Found</h2>
          <p class="text-xs text-slate-500 mt-1">This itinerary may not be published publicly.</p>
        </div>
      `;
      lucide.createIcons();
      return;
    }

    container.innerHTML = `
      <div class="space-y-6 animate-fadeIn">
        
        <!-- Public Banner -->
        <div class="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 text-white p-8 md:p-10 shadow-2xl">
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <div class="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-blue-500/20 text-blue-300 text-xs font-semibold border border-blue-400/30 mb-3">
                <i data-lucide="globe-2" class="w-3.5 h-3.5"></i>
                <span>Public Travel Itinerary</span>
              </div>
              <h1 class="text-3xl sm:text-4xl font-extrabold font-heading text-white">${trip.name}</h1>
              <p class="mt-2 text-slate-300 text-sm max-w-xl">${trip.description || 'Shared community itinerary on GlobeTrotter.'}</p>
              <div class="mt-4 flex items-center space-x-3 text-xs text-slate-400">
                <img src="${trip.creator_avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80'}" class="w-6 h-6 rounded-full object-cover">
                <span>Created by <strong class="text-white">${trip.creator_name}</strong> (${trip.creator_style || 'Traveler'})</span>
                <span>•</span>
                <span>📅 ${trip.start_date} to ${trip.end_date}</span>
              </div>
            </div>

            <!-- Copy Trip CTA -->
            <div class="flex flex-col sm:flex-row items-center gap-3">
              <button onclick="app.copyPublicTrip(${trip.id})" class="w-full sm:w-auto px-6 py-3 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm shadow-lg transition transform active:scale-95 flex items-center justify-center space-x-2">
                <i data-lucide="copy" class="w-4 h-4"></i>
                <span>Copy Trip to My Itineraries</span>
              </button>
              <button onclick="app.copyShareLink(${trip.id})" class="w-full sm:w-auto px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs border border-white/20 transition flex items-center justify-center space-x-1.5">
                <i data-lucide="link" class="w-4 h-4"></i>
                <span>Copy Share Link</span>
              </button>
            </div>
          </div>
        </div>

        <!-- 2 Column Layout: Interactive Map + Day Schedule -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div class="lg:col-span-5">
            <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm sticky top-24">
              <div class="p-4 border-b border-slate-100 font-bold text-sm text-slate-800 flex items-center space-x-2">
                <i data-lucide="map" class="w-4 h-4 text-blue-600"></i>
                <span>Route Topology</span>
              </div>
              <div id="public-map" class="w-full h-80 bg-slate-100"></div>
            </div>
          </div>

          <div class="lg:col-span-7 space-y-4">
            ${(trip.stops || []).map((stop, idx) => `
              <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                <div class="flex items-center justify-between">
                  <div class="flex items-center space-x-2">
                    <span class="w-6 h-6 rounded-md bg-blue-600 text-white text-xs font-bold flex items-center justify-center">${idx + 1}</span>
                    <h3 class="font-bold text-base text-slate-900">${stop.city_name}, ${stop.city_country}</h3>
                  </div>
                  <span class="text-xs text-slate-500">📅 ${stop.arrival_date} &rarr; ${stop.departure_date}</span>
                </div>

                <div class="space-y-1.5">
                  ${(stop.activities || []).map(a => `
                    <div class="p-2.5 rounded-xl bg-slate-50 text-xs flex items-center justify-between">
                      <div>
                        <span class="font-bold text-slate-800">${a.name}</span>
                        <div class="text-[10px] text-slate-500">${a.category} &bull; ${a.time_slot}</div>
                      </div>
                      <span class="font-bold text-slate-700">$${a.cost}</span>
                    </div>
                  `).join('')}
                </div>
              </div>
            `).join('')}
          </div>
        </div>

      </div>
    `;

    setTimeout(() => {
      const pMap = new TripMap('public-map');
      pMap.init();
      pMap.renderStops(trip.stops || []);
    }, 150);
  }

  async copyPublicTrip(tripId) {
    if (!this.currentUser) {
      this.toast('Please log in to clone this trip into your account', 'warning');
      this.openAuthModal('login');
      return;
    }

    try {
      const res = await window.api.copyTrip(tripId);
      this.toast('Trip copied into your account!', 'success');
      if (window.confetti) window.confetti({ particleCount: 70, spread: 70 });
      this.navigate('itinerary-builder', { tripId: res.new_trip_id });
    } catch (e) {
      this.toast(e.message || 'Error copying trip', 'error');
    }
  }

  copyShareLink(tripId) {
    const url = `${window.location.origin}/?share=${tripId}`;
    navigator.clipboard.writeText(url).then(() => {
      this.toast('Shareable URL copied to clipboard!', 'success');
    });
  }

  openShareModal(tripId) {
    const modal = document.getElementById('trip-modal');
    if (!modal) return;

    const url = `${window.location.origin}/?share=${tripId}`;

    modal.innerHTML = `
      <div class="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl relative animate-fadeIn border border-slate-100">
        <button onclick="app.closeTripModal()" class="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1 rounded-lg">
          <i data-lucide="x" class="w-5 h-5"></i>
        </button>

        <div class="text-center mb-5">
          <div class="w-12 h-12 bg-blue-100 text-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-2">
            <i data-lucide="share-2" class="w-6 h-6"></i>
          </div>
          <h3 class="text-xl font-bold font-heading text-slate-900">Share Public Itinerary</h3>
          <p class="text-xs text-slate-500 mt-1">Anyone with this link can view the itinerary and fork it to their account.</p>
        </div>

        <div class="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between text-xs mb-4">
          <span class="truncate text-slate-600 pr-2">${url}</span>
          <button onclick="app.copyShareLink(${tripId})" class="px-3 py-1.5 bg-blue-600 text-white rounded-lg font-bold flex-shrink-0">
            Copy
          </button>
        </div>

        <div class="flex items-center justify-center space-x-3 text-xs text-slate-500">
          <a href="https://twitter.com/intent/tweet?text=Check%20out%20my%20travel%20itinerary%20on%20GlobeTrotter!&url=${encodeURIComponent(url)}" target="_blank" class="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 flex items-center space-x-1.5">
            <span>𝕏 Share</span>
          </a>
          <a href="https://api.whatsapp.com/send?text=Check%20out%20my%20itinerary%20on%20GlobeTrotter:%20${encodeURIComponent(url)}" target="_blank" class="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 flex items-center space-x-1.5">
            <span>💬 WhatsApp</span>
          </a>
        </div>
      </div>
    `;

    modal.classList.remove('hidden');
    lucide.createIcons();
  }

  // ================= COMMUNITY TRIPS SHOWCASE =================
  async renderCommunity(container) {
    let trips = [];
    try {
      trips = await window.api.getPublicExplore();
    } catch (e) {
      console.warn(e);
    }

    container.innerHTML = `
      <div class="space-y-6 animate-fadeIn">
        <div>
          <h1 class="text-2xl font-extrabold font-heading text-slate-900">Community Travel Itineraries</h1>
          <p class="text-xs text-slate-500 mt-0.5">Explore published journeys from travelers around the globe and clone them to start your own trip</p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          ${trips.map(trip => `
            <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover-lift flex flex-col justify-between">
              <div>
                <div class="relative h-44 w-full cursor-pointer" onclick="app.navigate('public-share', { tripId: ${trip.id} })">
                  <img src="${trip.cover_photo || 'https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=800&q=80'}" class="w-full h-full object-cover">
                  <div class="absolute bottom-2.5 left-2.5 text-white text-xs font-semibold drop-shadow-md">
                    <span class="bg-black/40 backdrop-blur-sm px-2 py-0.5 rounded-md">📅 ${trip.start_date} to ${trip.end_date}</span>
                  </div>
                </div>

                <div class="p-5">
                  <h3 class="font-heading font-bold text-lg text-slate-900 hover:text-blue-600 transition cursor-pointer line-clamp-1" onclick="app.navigate('public-share', { tripId: ${trip.id} })">
                    ${trip.name}
                  </h3>
                  <p class="text-xs text-slate-500 mt-1 line-clamp-2">${trip.description || ''}</p>
                  
                  <div class="mt-3 flex items-center space-x-2 text-xs text-slate-500">
                    <img src="${trip.creator_avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80'}" class="w-5 h-5 rounded-full object-cover">
                    <span>By <strong>${trip.creator_name}</strong></span>
                  </div>
                </div>
              </div>

              <div class="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                <span class="text-xs text-slate-500 font-medium">📍 ${trip.stop_count || 0} stops &bull; 🎯 ${trip.activity_count || 0} acts</span>
                <button onclick="app.copyPublicTrip(${trip.id})" class="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold shadow hover:bg-blue-700 transition">
                  Copy Trip
                </button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
    lucide.createIcons();
  }

  // ================= 12. USER PROFILE & SETTINGS SCREEN =================
  async renderProfile(container) {
    if (!this.currentUser) {
      this.openAuthModal('login');
      return;
    }

    let saved = [];
    try {
      saved = await window.api.getSavedCities();
    } catch (e) {
      console.warn(e);
    }

    container.innerHTML = `
      <div class="space-y-6 animate-fadeIn max-w-4xl mx-auto">
        
        <!-- Profile Header -->
        <div class="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-col sm:flex-row items-center space-y-4 sm:space-y-0 sm:space-x-6">
          <img src="${this.currentUser.avatar_url || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80'}" class="w-20 h-20 rounded-2xl object-cover ring-4 ring-blue-50">
          <div class="text-center sm:text-left flex-1">
            <h1 class="text-2xl font-bold font-heading text-slate-900">${this.currentUser.name}</h1>
            <p class="text-xs text-slate-500 mt-0.5">${this.currentUser.email} &bull; Persona: <strong class="text-blue-600">${this.currentUser.travel_style || 'Balanced'}</strong></p>
            <p class="text-xs text-slate-600 mt-2 max-w-md">${this.currentUser.bio || 'GlobeTrotter travel planner and adventure enthusiast.'}</p>
          </div>
        </div>

        <!-- Settings Form -->
        <div class="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
          <h2 class="text-lg font-bold font-heading text-slate-900">Personal Preferences</h2>

          <form onsubmit="app.handleProfileUpdate(event)" class="space-y-4">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Display Name</label>
                <input type="text" id="prof-name" value="${this.currentUser.name}" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Avatar Image URL</label>
                <input type="url" id="prof-avatar" value="${this.currentUser.avatar_url || ''}" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
              </div>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Bio</label>
              <input type="text" id="prof-bio" value="${this.currentUser.bio || ''}" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Primary Currency</label>
                <select id="prof-curr" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
                  <option value="USD" ${this.currentUser.currency === 'USD' ? 'selected' : ''}>USD ($)</option>
                  <option value="EUR" ${this.currentUser.currency === 'EUR' ? 'selected' : ''}>EUR (€)</option>
                  <option value="GBP" ${this.currentUser.currency === 'GBP' ? 'selected' : ''}>GBP (£)</option>
                  <option value="INR" ${this.currentUser.currency === 'INR' ? 'selected' : ''}>INR (₹)</option>
                  <option value="JPY" ${this.currentUser.currency === 'JPY' ? 'selected' : ''}>JPY (¥)</option>
                </select>
              </div>

              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Travel Style</label>
                <select id="prof-style" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
                  <option value="Balanced" ${this.currentUser.travel_style === 'Balanced' ? 'selected' : ''}>Balanced</option>
                  <option value="Backpacker" ${this.currentUser.travel_style === 'Backpacker' ? 'selected' : ''}>Backpacker</option>
                  <option value="Luxury" ${this.currentUser.travel_style === 'Luxury' ? 'selected' : ''}>Luxury</option>
                </select>
              </div>

              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Language</label>
                <select id="prof-lang" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none">
                  <option value="English">English</option>
                  <option value="Spanish">Spanish</option>
                  <option value="French">French</option>
                  <option value="Japanese">Japanese</option>
                </select>
              </div>
            </div>

            <button type="submit" class="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow transition">
              Save Profile Changes
            </button>
          </form>
        </div>

        <!-- Saved Destinations -->
        <div class="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
          <h2 class="text-lg font-bold font-heading text-slate-900">Saved Destinations (${saved.length})</h2>
          ${saved.length === 0 ? `
            <p class="text-xs text-slate-400 italic">No bookmarked destinations yet. Click the heart icon on any city card to save it here.</p>
          ` : `
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              ${saved.map(c => `
                <div class="p-3 rounded-xl border border-slate-200 flex items-center justify-between text-xs">
                  <div class="flex items-center space-x-3">
                    <img src="${c.image_url}" class="w-12 h-12 rounded-lg object-cover">
                    <div>
                      <div class="font-bold text-slate-900">${c.name}, ${c.country}</div>
                      <div class="text-slate-500 text-[11px]">${c.region} &bull; ~$${c.avg_daily_cost}/day</div>
                    </div>
                  </div>
                  <button onclick="app.openCityModal(${c.id})" class="px-3 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-600 hover:text-white rounded-lg font-bold text-xs transition">
                    View
                  </button>
                </div>
              `).join('')}
            </div>
          `}
        </div>

        <!-- Danger Zone -->
        <div class="bg-rose-50 rounded-2xl p-6 border border-rose-200 flex items-center justify-between">
          <div>
            <h3 class="font-bold text-rose-900 text-sm">Delete Account & Data</h3>
            <p class="text-xs text-rose-700 mt-0.5">Permanently erase your account, all trips, stops, and budget items.</p>
          </div>
          <button onclick="app.handleDeleteAccount()" class="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold text-xs shadow transition">
            Delete Account
          </button>
        </div>

      </div>
    `;
    lucide.createIcons();
  }

  async handleProfileUpdate(event) {
    event.preventDefault();
    const name = document.getElementById('prof-name').value;
    const avatar_url = document.getElementById('prof-avatar').value;
    const bio = document.getElementById('prof-bio').value;
    const currency = document.getElementById('prof-curr').value;
    const travel_style = document.getElementById('prof-style').value;
    const language = document.getElementById('prof-lang').value;

    try {
      const updated = await window.api.updateProfile({ name, avatar_url, bio, currency, travel_style, language });
      this.currentUser = updated;
      this.renderNav();
      this.toast('Profile updated successfully!', 'success');
    } catch (e) {
      this.toast(e.message || 'Error updating profile', 'error');
    }
  }

  async handleDeleteAccount() {
    if (!confirm('CRITICAL WARNING: This will permanently delete your account and all itineraries. Proceed?')) return;
    try {
      await window.api.deleteAccount();
      this.currentUser = null;
      this.renderNav();
      this.toast('Account permanently deleted', 'info');
      this.navigate('dashboard');
    } catch (e) {
      this.toast(e.message || 'Error deleting account', 'error');
    }
  }

  // ================= 13. ADMIN / ANALYTICS DASHBOARD SCREEN =================
  async renderAdminDashboard(container) {
    if (!this.currentUser || !this.currentUser.is_admin) {
      container.innerHTML = `
        <div class="text-center py-16">
          <i data-lucide="shield-alert" class="w-12 h-12 text-rose-500 mx-auto mb-3"></i>
          <h2 class="text-xl font-bold text-slate-800">Admin Access Required</h2>
          <p class="text-xs text-slate-500 mt-1 mb-4">You must be logged in as an administrator to view platform analytics.</p>
          <button onclick="app.quickDemoLogin('admin')" class="px-4 py-2 bg-purple-600 text-white rounded-xl text-xs font-bold">
            Login as Admin Persona
          </button>
        </div>
      `;
      lucide.createIcons();
      return;
    }

    let stats, allTrips, allUsers;
    try {
      stats = await window.api.getAdminStats();
      allTrips = await window.api.getAdminTrips();
      allUsers = await window.api.getAdminUsers();
    } catch (e) {
      this.toast('Failed to load admin stats', 'error');
      return;
    }

    container.innerHTML = `
      <div class="space-y-6 animate-fadeIn">
        
        <!-- Admin Header -->
        <div class="bg-gradient-to-r from-purple-900 to-indigo-800 text-white p-6 rounded-2xl shadow-lg flex items-center justify-between">
          <div>
            <div class="flex items-center space-x-2 text-xs text-purple-300 font-bold uppercase tracking-wider mb-1">
              <i data-lucide="shield-check" class="w-4 h-4"></i>
              <span>GlobeTrotter Control Center</span>
            </div>
            <h1 class="text-2xl font-extrabold font-heading text-white">Platform Adoption & Analytics</h1>
            <p class="text-xs text-purple-200 mt-0.5">Monitoring platform usage, top destination cities, and trip engagements</p>
          </div>
        </div>

        <!-- Metrics Cards -->
        <div class="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
            <div class="text-[11px] font-bold text-slate-400 uppercase">Total Users</div>
            <div class="text-2xl font-extrabold text-slate-900 font-heading mt-1">${stats.total_users}</div>
          </div>
          <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
            <div class="text-[11px] font-bold text-slate-400 uppercase">Trips Created</div>
            <div class="text-2xl font-extrabold text-blue-600 font-heading mt-1">${stats.total_trips}</div>
          </div>
          <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
            <div class="text-[11px] font-bold text-slate-400 uppercase">Public Itineraries</div>
            <div class="text-2xl font-extrabold text-emerald-600 font-heading mt-1">${stats.public_trips}</div>
          </div>
          <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
            <div class="text-[11px] font-bold text-slate-400 uppercase">Planned Stops</div>
            <div class="text-2xl font-extrabold text-purple-600 font-heading mt-1">${stats.total_stops}</div>
          </div>
          <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
            <div class="text-[11px] font-bold text-slate-400 uppercase">Avg Target Budget</div>
            <div class="text-2xl font-extrabold text-amber-600 font-heading mt-1">$${stats.avg_target_budget}</div>
          </div>
        </div>

        <!-- Admin Charts -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div class="lg:col-span-6 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <h3 class="font-bold text-sm text-slate-800 mb-4 font-heading">Top Visited Destination Cities</h3>
            <div class="h-64 relative">
              <canvas id="admin-cities-chart"></canvas>
            </div>
          </div>

          <div class="lg:col-span-6 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <h3 class="font-bold text-sm text-slate-800 mb-4 font-heading">Activity Bookings by Category</h3>
            <div class="h-64 relative">
              <canvas id="admin-categories-chart"></canvas>
            </div>
          </div>
        </div>

        <!-- Platform User Management Table -->
        <div class="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
          <h3 class="font-bold text-base text-slate-900 font-heading">Registered Platform Users (${allUsers.length})</h3>
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs">
              <thead class="bg-slate-50 text-slate-500 font-bold border-b border-slate-200">
                <tr>
                  <th class="p-3">User</th>
                  <th class="p-3">Email</th>
                  <th class="p-3">Role</th>
                  <th class="p-3">Travel Style</th>
                  <th class="p-3">Trips Created</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${allUsers.map(u => `
                  <tr class="hover:bg-slate-50">
                    <td class="p-3 font-bold text-slate-900 flex items-center space-x-2">
                      <img src="${u.avatar_url}" class="w-6 h-6 rounded-full object-cover">
                      <span>${u.name}</span>
                    </td>
                    <td class="p-3 text-slate-600">${u.email}</td>
                    <td class="p-3">
                      <span class="px-2 py-0.5 rounded text-[10px] font-bold ${u.is_admin ? 'bg-purple-100 text-purple-800' : 'bg-slate-100 text-slate-800'}">
                        ${u.is_admin ? 'Administrator' : 'Traveler'}
                      </span>
                    </td>
                    <td class="p-3 text-slate-600">${u.travel_style || 'Balanced'}</td>
                    <td class="p-3 font-bold text-blue-600">${u.trip_count} trips</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    `;

    setTimeout(() => {
      this.chartsInstance.renderAdminCharts(stats);
    }, 100);
  }
}

// Instantiate global app
window.app = new GlobeTrotterApp();
document.addEventListener('DOMContentLoaded', () => window.app.init());
