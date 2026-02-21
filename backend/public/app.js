(function bootstrapSkillHive() {
  const API_BASE = 'http://localhost:5000';
  const TOKEN_KEY = 'skillhive_token';

  const authState = document.getElementById('authState');
  const authDot = document.getElementById('authDot');
  const logoutBtn = document.getElementById('logoutBtn');
  const flash = document.getElementById('flash');

  const registerForm = document.getElementById('registerForm');
  const loginForm = document.getElementById('loginForm');
  const profileForm = document.getElementById('profileForm');
  const requestForm = document.getElementById('requestForm');
  const searchForm = document.getElementById('searchForm');
  const authChooser = document.getElementById('authChooser');
  const registerWrap = document.getElementById('registerWrap');
  const loginWrap = document.getElementById('loginWrap');
  const showRegisterBtn = document.getElementById('showRegisterBtn');
  const showLoginBtn = document.getElementById('showLoginBtn');
  const backFromRegisterBtn = document.getElementById('backFromRegisterBtn');
  const backFromLoginBtn = document.getElementById('backFromLoginBtn');
  const reelZone = document.getElementById('reelZone');
  const authPanel = document.getElementById('authPanel');
  const profilePanel = document.getElementById('profilePanel');
  const searchPanel = document.getElementById('searchPanel');
  const requestsPanel = document.getElementById('requestsPanel');
  const registerCaptchaCode = document.getElementById('registerCaptchaCode');
  const registerCaptchaInput = document.getElementById('registerCaptchaInput');
  const refreshRegisterCaptchaBtn = document.getElementById('refreshRegisterCaptchaBtn');
  const loginCaptchaCode = document.getElementById('loginCaptchaCode');
  const loginCaptchaInput = document.getElementById('loginCaptchaInput');
  const refreshLoginCaptchaBtn = document.getElementById('refreshLoginCaptchaBtn');

  const refreshProfileBtn = document.getElementById('refreshProfileBtn');
  const refreshRequestsBtn = document.getElementById('refreshRequestsBtn');

  const profilePreview = document.getElementById('profilePreview');
  const searchResults = document.getElementById('searchResults');
  const sentRequests = document.getElementById('sentRequests');
  const receivedRequests = document.getElementById('receivedRequests');

  const state = {
    token: localStorage.getItem(TOKEN_KEY) || '',
    user: null,
    registerCaptcha: '',
    loginCaptcha: '',
  };

  function splitSkills(raw) {
    return String(raw || '')
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean);
  }

  function showFlash(message) {
    flash.textContent = message;
    flash.classList.add('show');
    clearTimeout(showFlash.timer);
    showFlash.timer = setTimeout(() => {
      flash.classList.remove('show');
    }, 2200);
  }

  async function request(path, options = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (state.token) {
      headers.Authorization = `Bearer ${state.token}`;
    }

    const config = {
      method: options.method || 'GET',
      headers,
    };

    if (options.body !== undefined) {
      config.body = JSON.stringify(options.body);
    }

    const response = await fetch(`${API_BASE}${path}`, config);
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.message || `Request failed (${response.status})`);
    }

    return data;
  }

  function setAuthStatus() {
    if (state.user) {
      authState.textContent = `${state.user.name} (#${state.user.id})`;
      authDot.style.background = '#0f8a8d';
      logoutBtn.hidden = false;
      return;
    }

    authState.textContent = 'Guest mode';
    authDot.style.background = '#c0c4c7';
    logoutBtn.hidden = true;
  }

  function pretty(value) {
    return JSON.stringify(value, null, 2);
  }

  function openProfileAfterAuth() {
    profilePanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => {
      if (profileForm.skillsOffered) {
        profileForm.skillsOffered.focus();
      }
    }, 220);
  }

  function showAuthChooser() {
    authChooser.hidden = false;
    registerWrap.hidden = true;
    loginWrap.hidden = true;
  }

  function showRegisterForm() {
    authChooser.hidden = true;
    registerWrap.hidden = false;
    loginWrap.hidden = true;
    refreshRegisterCaptcha();
  }

  function showLoginForm() {
    authChooser.hidden = true;
    registerWrap.hidden = true;
    loginWrap.hidden = false;
    refreshLoginCaptcha();
  }

  function setMainVisibility(isLoggedIn) {
    reelZone.hidden = false;
    profilePanel.hidden = !isLoggedIn;
    searchPanel.hidden = !isLoggedIn;
    requestsPanel.hidden = !isLoggedIn;
    authPanel.hidden = isLoggedIn;
  }

  function generateCaptcha() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let value = '';
    for (let i = 0; i < 6; i += 1) {
      value += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return value;
  }

  function refreshRegisterCaptcha() {
    state.registerCaptcha = generateCaptcha();
    registerCaptchaCode.value = state.registerCaptcha;
    registerCaptchaInput.value = '';
  }

  function refreshLoginCaptcha() {
    state.loginCaptcha = generateCaptcha();
    loginCaptchaCode.value = state.loginCaptcha;
    loginCaptchaInput.value = '';
  }

  function renderSearchUsers(users) {
    if (!users.length) {
      searchResults.innerHTML = '<div class="empty">No users matched this skill query.</div>';
      return;
    }

    searchResults.innerHTML = users
      .map((user) => {
        const offered = (user.skillsOffered || []).join(', ') || 'none';
        const wanted = (user.skillsWanted || []).join(', ') || 'none';
        const disabled = state.user && state.user.id === user.id ? 'disabled' : '';

        return `
          <article class="item-card">
            <div class="item-row">
              <strong>${user.name}</strong>
              <span class="meta">ID ${user.id}</span>
            </div>
            <p class="meta"><b>Offers:</b> ${offered}</p>
            <p class="meta"><b>Wants:</b> ${wanted}</p>
            <button class="btn btn-ghost send-request-btn" data-user-id="${user.id}" data-skill="${(user.skillsOffered || [])[0] || ''}" ${disabled}>
              Use in request
            </button>
          </article>
        `;
      })
      .join('');
  }

  function badgeClass(status) {
    if (status === 'accepted') return 'badge badge-accepted';
    if (status === 'rejected') return 'badge badge-rejected';
    return 'badge badge-pending';
  }

  function renderRequestList(target, records, type) {
    if (!records.length) {
      target.innerHTML = '<div class="empty">No requests yet.</div>';
      return;
    }

    target.innerHTML = records
      .map((item) => {
        const peerLabel = type === 'sent'
          ? `${item.receiverName || 'User'} (#${item.receiverId})`
          : `${item.senderName || 'User'} (#${item.senderId})`;

        const actions = type === 'received' && item.status === 'pending'
          ? `
            <div class="action-row">
              <button class="btn btn-main request-action" data-id="${item.id}" data-action="accept">Accept</button>
              <button class="btn btn-ghost request-action" data-id="${item.id}" data-action="reject">Reject</button>
            </div>
          `
          : '';

        return `
          <article class="item-card">
            <div class="item-row">
              <strong>${peerLabel}</strong>
              <span class="${badgeClass(item.status)}">${item.status}</span>
            </div>
            <p class="meta"><b>Skill:</b> ${item.skill}</p>
            <p class="meta"><b>Created:</b> ${new Date(item.createdAt).toLocaleString()}</p>
            ${actions}
          </article>
        `;
      })
      .join('');
  }

  function hydrateProfileForm() {
    if (!state.user) {
      profileForm.reset();
      profilePreview.textContent = 'Login to load profile.';
      return;
    }

    profileForm.skillsOffered.value = (state.user.skillsOffered || []).join(', ');
    profileForm.skillsWanted.value = (state.user.skillsWanted || []).join(', ');
    profilePreview.textContent = pretty(state.user);
  }

  async function loadProfile() {
    if (!state.token) {
      state.user = null;
      setAuthStatus();
      hydrateProfileForm();
      return;
    }

    const me = await request('/api/users/me');
    state.user = me;
    setAuthStatus();
    hydrateProfileForm();
  }

  async function loadRequests() {
    if (!state.token) {
      sentRequests.innerHTML = '<div class="empty">Login to view requests.</div>';
      receivedRequests.innerHTML = '<div class="empty">Login to view requests.</div>';
      return;
    }

    const data = await request('/api/requests');
    renderRequestList(sentRequests, data.sent || [], 'sent');
    renderRequestList(receivedRequests, data.received || [], 'received');
  }

  async function loadUsers(skill) {
    const query = skill ? `?skill=${encodeURIComponent(skill)}` : '';
    const users = await request(`/api/users${query}`);
    renderSearchUsers(users);
  }

  registerForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      const enteredCaptcha = registerCaptchaInput.value.trim().toUpperCase();
      if (!enteredCaptcha || enteredCaptcha !== state.registerCaptcha) {
        refreshRegisterCaptcha();
        showFlash('Invalid CAPTCHA. Please try again.');
        return;
      }

      const email = registerForm.email.value.trim();
      const password = registerForm.password.value;

      const payload = {
        name: registerForm.name.value.trim(),
        email,
        password,
        skillsOffered: splitSkills(registerForm.skillsOffered.value),
        skillsWanted: splitSkills(registerForm.skillsWanted.value),
      };

      await request('/api/auth/register', { method: 'POST', body: payload });

      const loginData = await request('/api/auth/login', {
        method: 'POST',
        body: { email, password },
      });

      state.token = loginData.token;
      state.user = loginData.user;
      localStorage.setItem(TOKEN_KEY, state.token);
      registerForm.reset();
      refreshRegisterCaptcha();
      setAuthStatus();
      hydrateProfileForm();
      setMainVisibility(true);
      await Promise.all([loadUsers(''), loadRequests()]);
      openProfileAfterAuth();
      showFlash('Registered and logged in.');
    } catch (error) {
      showFlash(error.message);
    }
  });

  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      const enteredCaptcha = loginCaptchaInput.value.trim().toUpperCase();
      if (!enteredCaptcha || enteredCaptcha !== state.loginCaptcha) {
        refreshLoginCaptcha();
        showFlash('Invalid CAPTCHA. Please try again.');
        return;
      }

      const payload = {
        email: loginForm.email.value.trim(),
        password: loginForm.password.value,
      };

      const data = await request('/api/auth/login', { method: 'POST', body: payload });
      state.token = data.token;
      state.user = data.user;
      localStorage.setItem(TOKEN_KEY, state.token);
      setAuthStatus();
      hydrateProfileForm();
      setMainVisibility(true);
      await Promise.all([loadUsers(''), loadRequests()]);
      refreshLoginCaptcha();
      showFlash('Logged in.');
    } catch (error) {
      refreshLoginCaptcha();
      showFlash(error.message);
    }
  });

  logoutBtn.addEventListener('click', () => {
    state.token = '';
    state.user = null;
    localStorage.removeItem(TOKEN_KEY);
    setAuthStatus();
    hydrateProfileForm();
    setMainVisibility(false);
    showAuthChooser();
    loadRequests().catch(() => {});
    showFlash('Logged out.');
  });

  refreshProfileBtn.addEventListener('click', async () => {
    try {
      await loadProfile();
      showFlash('Profile refreshed.');
    } catch (error) {
      showFlash(error.message);
    }
  });

  profileForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (!state.token) {
      showFlash('Login first.');
      return;
    }

    try {
      const payload = {
        skillsOffered: splitSkills(profileForm.skillsOffered.value),
        skillsWanted: splitSkills(profileForm.skillsWanted.value),
      };

      const updated = await request('/api/users/me', { method: 'PUT', body: payload });
      state.user = updated;
      hydrateProfileForm();
      showFlash('Profile updated.');
      await loadUsers('');
    } catch (error) {
      showFlash(error.message);
    }
  });

  searchForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      await loadUsers(searchForm.skill.value.trim());
      showFlash('Search complete.');
    } catch (error) {
      showFlash(error.message);
    }
  });

  requestForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (!state.token) {
      showFlash('Login first.');
      return;
    }

    try {
      const payload = {
        receiverId: Number(requestForm.receiverId.value),
        skill: requestForm.skill.value.trim(),
      };

      await request('/api/requests', { method: 'POST', body: payload });
      requestForm.reset();
      showFlash('Request sent.');
      await loadRequests();
    } catch (error) {
      showFlash(error.message);
    }
  });

  refreshRequestsBtn.addEventListener('click', async () => {
    try {
      await loadRequests();
      showFlash('Requests refreshed.');
    } catch (error) {
      showFlash(error.message);
    }
  });

  searchResults.addEventListener('click', (event) => {
    const trigger = event.target.closest('.send-request-btn');
    if (!trigger) return;

    requestForm.receiverId.value = trigger.dataset.userId || '';
    requestForm.skill.value = trigger.dataset.skill || '';
    requestForm.skill.focus();
    showFlash('Request form prefilled.');
  });

  receivedRequests.addEventListener('click', async (event) => {
    const trigger = event.target.closest('.request-action');
    if (!trigger) return;

    const requestId = trigger.dataset.id;
    const action = trigger.dataset.action;
    if (!requestId || !action) return;

    try {
      await request(`/api/requests/${requestId}/${action}`, { method: 'POST' });
      await loadRequests();
      showFlash(`Request ${action}ed.`);
    } catch (error) {
      showFlash(error.message);
    }
  });

  showRegisterBtn.addEventListener('click', showRegisterForm);
  showLoginBtn.addEventListener('click', showLoginForm);
  backFromRegisterBtn.addEventListener('click', showAuthChooser);
  backFromLoginBtn.addEventListener('click', showAuthChooser);
  refreshRegisterCaptchaBtn.addEventListener('click', refreshRegisterCaptcha);
  refreshLoginCaptchaBtn.addEventListener('click', refreshLoginCaptcha);

  async function init() {
    setAuthStatus();
    hydrateProfileForm();

    try {
      if (state.token) {
        await loadProfile();
        setMainVisibility(true);
        await Promise.all([loadUsers(''), loadRequests()]);
      } else {
        setMainVisibility(false);
        showAuthChooser();
        refreshRegisterCaptcha();
        refreshLoginCaptcha();
      }
    } catch (error) {
      if (String(error.message).toLowerCase().includes('token')) {
        state.token = '';
        localStorage.removeItem(TOKEN_KEY);
        state.user = null;
        setAuthStatus();
        setMainVisibility(false);
        showAuthChooser();
        refreshRegisterCaptcha();
        refreshLoginCaptcha();
      }
      showFlash(error.message);
    }
  }

  init();
})();
