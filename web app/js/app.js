function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
}
/* ==========================================================================
   MATKA BOOKING - Application JavaScript Engine (Full 9 Screenshot Pages)
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    // Application Data State
    const appState = {
        user: null,
        dayMarkets: [
            { id: "1", name: "TIME BAZAR", openTime: "01:00 PM", closeTime: "02:00 PM", result: "***_**_***", panel_chart_url: "https://dpbossss.net/panel-chart-record/time-bazar.php", jodi_chart_url: "https://dpbossss.net/jodi-chart-record/time-bazar.php" },
            { id: "2", name: "MILAN DAY", openTime: "03:05 PM", closeTime: "05:05 PM", result: "***_**_***", panel_chart_url: "https://dpbossss.net/panel-chart-record/milan-day.php", jodi_chart_url: "https://dpbossss.net/jodi-chart-record/milan-day.php" },
            { id: "3", name: "KALYAN", openTime: "04:15 PM", closeTime: "06:15 PM", result: "***_**_***", panel_chart_url: "https://dpbossss.net/panel-chart-record/kalyan-morning.php", jodi_chart_url: "https://dpbossss.net/jodi-chart-record/kalyan-morning.php" }
        ],
        nightMarkets: [
            { id: "4", name: "MILAN NIGHT", openTime: "09:05 PM", closeTime: "11:05 PM", result: "***_**_***", panel_chart_url: "https://dpbossss.net/panel-chart-record/milan-night.php", jodi_chart_url: "https://dpbossss.net/jodi-chart-record/milan-night.php" },
            { id: "5", name: "MAIN BAZAR", openTime: "09:45 PM", closeTime: "12:00 AM", result: "***_**_***", panel_chart_url: "https://dpbossss.net/panel-chart-record/main-bazar.php", jodi_chart_url: "https://dpbossss.net/jodi-chart-record/main-bazar.php" }
        ],
        transactions: []
    };
    window.appState = appState;

    const renderedMarkup = new WeakMap();
    let renderedChartsSignature = '';
    let currentMarketSearchQuery = '';
    let marketLoadPending = false;
    let marketsLoaded = false;
    let marketLoadError = false;

    // =========================================================================
    // 0. AUTHENTICATION & SESSION MANAGEMENT ENGINE (REAL USERS ONLY)
    // =========================================================================

    window.isUserLoggedIn = function() {
        return Boolean(appState.user && appState.user.mobile);
    };

    window.openAuthModal = function(defaultTab = 'LOGIN') {
        if (typeof closeSidebar === 'function') closeSidebar();
        if (typeof phoneModule === 'function') {
            phoneModule().then(m => m?.preload?.()).catch(() => {});
        }
        const overlay = document.getElementById('authModalOverlay');
        if (overlay) {
            overlay.classList.add('active');
            window.switchAuthTab(defaultTab);
            const alertBox = document.getElementById('authAlertBox');
            if (alertBox) alertBox.style.display = 'none';
        }
    };

    window.closeAuthModal = function() {
        if (!window.isUserLoggedIn()) return;
        const overlay = document.getElementById('authModalOverlay');
        if (overlay) overlay.classList.remove('active');
    };

    window.switchAuthTab = function(tab) {
        document.body.classList.toggle('guest-auth-login', !window.isUserLoggedIn() && tab === 'LOGIN');
        document.getElementById('authModalOverlay')?.setAttribute('data-auth-view', tab);
        const heading = document.getElementById('authPageHeading');
        const verifyingSignup = tab === 'SIGNUP' && !document.getElementById('signupOtpStep')?.hidden;
        document.getElementById('authModalOverlay')?.setAttribute('data-auth-step', verifyingSignup ? 'verify' : 'details');
        if (heading) heading.textContent = verifyingSignup ? 'Verify your number' : tab === 'SIGNUP' ? 'Create your account' : tab === 'FORGOT' ? 'Forgot your PIN?' : tab === 'RESET' ? 'Set a new PIN' : 'Welcome back';
        const tabLogin = document.getElementById('tabAuthLogin');
        const tabSignup = document.getElementById('tabAuthSignup');
        const tabChoices = document.querySelector('#authModalOverlay .auth-toggle-tabs');
        const loginForm = document.getElementById('loginForm');
        const signupForm = document.getElementById('signupForm');
        const forgotForm = document.getElementById('forgotForm');
        const resetForm = document.getElementById('resetPasswordForm');
        const alertBox = document.getElementById('authAlertBox');
        if (alertBox) alertBox.style.display = 'none';
        if (tabChoices) tabChoices.hidden = tab === 'FORGOT' || tab === 'RESET';
        tabLogin?.classList.toggle('active', tab === 'LOGIN');
        tabSignup?.classList.toggle('active', tab === 'SIGNUP');
        if (loginForm) loginForm.style.display = tab === 'LOGIN' ? 'flex' : 'none';
        if (signupForm) signupForm.style.display = tab === 'SIGNUP' ? 'flex' : 'none';
        if (forgotForm) forgotForm.style.display = tab === 'FORGOT' ? 'flex' : 'none';
        if (resetForm) resetForm.style.display = tab === 'RESET' ? 'flex' : 'none';
    };

    window.requireAuth = function(message, redirectTarget = null) {
        if (!window.isUserLoggedIn()) {
            if (redirectTarget) {
                appState.redirectTarget = redirectTarget;
            }
            window.openAuthModal('LOGIN');
            const alertBox = document.getElementById('authAlertBox');
            if (alertBox) {
                alertBox.style.display = 'block';
                alertBox.style.background = '#FEF2F2';
                alertBox.style.color = '#B91C1C';
                alertBox.style.border = '1px solid #FECACA';
                alertBox.innerHTML = `<i class="fa-solid fa-lock"></i> ${message || 'Please login or create an account to continue!'}`;
            }
            return false;
        }
        return true;
    };

    window.openHomeDeposit = function() {
        if (!window.isUserLoggedIn()) {
            window.requireAuth('Log in to add money.', {page: 'deposit'});
            return;
        }
        window.openAddFundModal();
    };

    // Auto-detect Reset Password Token in URL on page load
    try {
        const urlParams = new URLSearchParams(window.location.search);
        const resetTokenParam = urlParams.get('reset_token');
        if (resetTokenParam) {
            setTimeout(() => {
                window.openAuthModal('FORGOT');
            }, 300);
        }
    } catch (e) {}

    window.togglePasswordVisibility = function(inputId, btnEl) {
        const input = document.getElementById(inputId);
        if (!input) return;
        const icon = btnEl ? btnEl.querySelector('i') : null;
        if (input.type === 'password') {
            input.type = 'text';
            if (btnEl) btnEl.setAttribute('aria-label', 'Hide password');
            if (icon) {
                icon.className = 'fa-regular fa-eye-slash';
            }
        } else {
            input.type = 'password';
            if (btnEl) btnEl.setAttribute('aria-label', 'Show password');
            if (icon) {
                icon.className = 'fa-regular fa-eye';
            }
        }
    };

    let accountRequestPending = false;
    let phoneModulePromise;
    let pendingPhoneVerification = null;
    const phoneModule = () => phoneModulePromise ||= import('/js/phone_auth.js?v=2.5').catch(() => {
        phoneModulePromise = null;
        throw Error('Could not load phone verification. Check your connection and retry.');
    });
    if (typeof window !== 'undefined') {
        const warmup = () => phoneModule().then(m => m?.preload?.()).catch(() => {});
        if (typeof window.requestIdleCallback === 'function') {
            window.requestIdleCallback(warmup, { timeout: 3000 });
        } else {
            setTimeout(warmup, 1500);
        }
    }
    const rememberedPhone = localStorage.getItem('matka_last_mobile') || '';
    if (/^[0-9]{10}$/.test(rememberedPhone)) {
        for (const id of ['loginMobileInput', 'forgotMobileInput']) {
            const field = document.getElementById(id);
            if (field) field.value = rememberedPhone;
        }
    }
    window.finishAppUnlock = user => finishAccountAccess(user);
    function finishAccountAccess(user) {
        document.body.classList.remove('guest-auth-login');
        const cleanPhone = String(user.mobile || user.phone).replace(/\D/g, '').slice(-10);
        const userObj = { id: user.id || user.user_id, name: user.name || user.full_name, mobile: cleanPhone,
            phone: '+91' + cleanPhone, walletBalance: Number(user.wallet_balance) || 0,
            joinedDate: user.created_at || 'Today', referralCode: user.referral_code || '', totalIncome: 0 };
        appState.user = userObj;
        localStorage.setItem('matka_logged_user', JSON.stringify(userObj));
        localStorage.setItem('matka_user_wallet', String(userObj.walletBalance));
        localStorage.setItem('matka_last_mobile', cleanPhone);
        pendingPhoneVerification = null;
        if (phoneModulePromise) phoneModulePromise.then(module => module.clearProof()).catch(() => {});
        document.getElementById('signupOtpStep').hidden = true;
        document.getElementById('authModalOverlay')?.setAttribute('data-auth-step', 'details');
        document.getElementById('forgotOtpStep').hidden = true;
        document.getElementById('signupOtpInput').value = '';
        document.getElementById('forgotOtpInput').value = '';
        document.getElementById('loginSubmitBtn').textContent = 'Log in';
        document.getElementById('signupSubmitBtn').textContent = 'Continue';
        document.getElementById('forgotSubmitBtn').textContent = 'Send code';
        window.closeAuthModal();
        window.renderUserAuthState();
        window.navigateRoute('/dashboard');
        if (appState.redirectTarget?.page === 'deposit') {
            appState.redirectTarget = null;
            window.openAddFundModal();
        } else if (appState.redirectTarget?.marketName) {
            const target = appState.redirectTarget.marketName;
            appState.redirectTarget = null;
            window.openMarketGamesModal(target);
        }
    }
    async function submitAccount(event, signup) {
        event?.preventDefault();
        if (accountRequestPending) return;
        const prefix = signup ? 'signup' : 'login';
        const button = document.getElementById(prefix + 'SubmitBtn');
        const alertBox = document.getElementById('authAlertBox');
        const mobile = document.getElementById(prefix + 'MobileInput').value.trim();
        const password = document.getElementById(prefix + 'PasswordInput').value;
        const showError = message => {
            alertBox.textContent = message;
            alertBox.style.display = 'block';
            alertBox.setAttribute('role', 'alert');
        };
        if (!/^[0-9]{10}$/.test(mobile)) { showError('Enter a 10-digit mobile number.'); return; }
        if (!password) { showError('Enter your 4-digit PIN.'); return; }
        if (signup && !/^[0-9]{4}$/.test(password)) { showError('PIN must be exactly 4 numeric digits.'); return; }
        const payload = { action: signup ? 'signup' : (document.getElementById('loginPasswordInput').dataset.legacy === 'true' ? 'login_legacy' : 'login'), mobile, password };
        if (signup) {
            payload.name = document.getElementById('signupNameInput').value.trim();
            if (payload.name.length < 2) { showError('Enter your full name.'); return; }
            payload.confirm_password = password;
        }
        accountRequestPending = true;
        button.disabled = true;
        button.textContent = signup ? 'Creating account...' : 'Logging in...';
        alertBox.style.display = 'none';
        const controller = new AbortController();
        let timeout;
        try {
            if (signup) {
                await window.referralCapturePromise;
                if (window.referralCaptureError) throw new Error('Unable to save referral. Please reload and try again.');
                const configResponse = await fetch('/api/public_config.php', { cache: 'no-store', credentials: 'same-origin', signal: AbortSignal.timeout(10000) });
                if (!configResponse.ok) throw new Error('Unable to load signup settings. Please retry.');
                const signupConfig = await configResponse.json();
                if (signupConfig.otp_enabled !== false) {
                const module = await phoneModule();
                const step = document.getElementById('signupOtpStep');
                if (step.hidden || pendingPhoneVerification?.kind !== 'signup' || pendingPhoneVerification.mobile !== mobile) {
                    await module.sendCode(mobile);
                    pendingPhoneVerification = { kind: 'signup', mobile };
                    step.hidden = false;
                    document.getElementById('authModalOverlay')?.setAttribute('data-auth-step', 'verify');
                    document.getElementById('authPageHeading').textContent = 'Verify your number';
                    document.getElementById('signupOtpInput').focus();
                    button.textContent = 'Create account';
                    return;
                }
                const code = document.getElementById('signupOtpInput').value.trim();
                payload.msg91_token = module.getVerifiedToken() || await module.confirmCode(code, mobile);
                }
            }
            timeout = setTimeout(() => controller.abort(), 15000);
            const response = await fetch('/api/auth.php', { method: 'POST', credentials: 'same-origin',
                headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: controller.signal });
            let body;
            try { body = await response.json(); } catch { throw new Error('Unable to reach the account service. Please retry.'); }
            if (!response.ok || !body.success || !body.user) throw new Error(body.message || 'Unable to continue. Please retry.');
            finishAccountAccess(body.user);
            if (body.user.needs_pin_setup) window.openPinChangeModal?.();
        } catch (error) {
            showError(error.name === 'AbortError' ? 'The request timed out. Please retry.' : error.message || 'Unable to connect. Please retry.');
        } finally {
            clearTimeout(timeout);
            accountRequestPending = false;
            button.disabled = false;
            button.textContent = signup ? (document.getElementById('signupOtpStep').hidden ? 'Continue' : 'Create account') : 'Log in';
        }
    }
    window.handleLoginSubmit = event => submitAccount(event, false);
    window.handleSignupSubmit = event => submitAccount(event, true);

    window.resendPhoneCode = async function(kind, button) {
        if (button.disabled || accountRequestPending) return;
        const mobile = document.getElementById(kind === 'signup' ? 'signupMobileInput' : 'forgotMobileInput').value.trim();
        const alert = document.getElementById('authAlertBox');
        if (!/^[0-9]{10}$/.test(mobile)) {
            alert.textContent = 'Enter a 10-digit mobile number.';
            alert.style.display = 'block';
            return;
        }
        button.disabled = true;
        button.textContent = 'Sending...';
        alert.style.display = 'none';
        try {
            const module = await phoneModule();
            await module.resendCode(mobile);
            pendingPhoneVerification = { kind, mobile };
            document.getElementById(kind === 'signup' ? 'signupOtpInput' : 'forgotOtpInput').value = '';
            button.textContent = 'Code sent';
            setTimeout(() => { button.disabled = false; button.textContent = 'Resend code'; }, 10000);
        } catch (error) {
            alert.textContent = error.message || 'Could not resend the code.';
            alert.style.display = 'block';
            button.disabled = false;
            button.textContent = 'Resend code';
        }
    };

    window.handleForgotSubmit = async function(event) {
        event?.preventDefault();
        const mobile = document.getElementById('forgotMobileInput').value.trim();
        const button = document.getElementById('forgotSubmitBtn');
        const step = document.getElementById('forgotOtpStep');
        const alert = document.getElementById('authAlertBox');
        if (!/^[0-9]{10}$/.test(mobile)) { alert.textContent = 'Enter a 10-digit mobile number.'; alert.style.display = 'block'; return; }
        if (button.disabled) return;
        button.disabled = true;
        alert.style.display = 'none';
        try {
            const module = await phoneModule();
            if (step.hidden || pendingPhoneVerification?.kind !== 'reset' || pendingPhoneVerification.mobile !== mobile) {
                await module.sendCode(mobile);
                pendingPhoneVerification = { kind: 'reset', mobile };
                step.hidden = false;
                document.getElementById('forgotOtpInput').focus();
            } else {
                await module.confirmCode(document.getElementById('forgotOtpInput').value.trim(), mobile);
                window.switchAuthTab('RESET');
            }
        } catch(error) {
            let msg = error.message || 'Could not verify the number. Try again.';
            if (/quota|too-many-requests|billing/i.test(msg)) {
                msg = 'SMS service is temporarily busy. Please contact Admin on WhatsApp to reset your password.';
            }
            alert.textContent = msg;
            alert.style.display = 'block';
        }
        finally { button.disabled = false; button.textContent = step.hidden ? 'Send code' : 'Verify code'; }
    };

    window.handleResetPasswordSubmit = async function(event) {
        event?.preventDefault();
        const mobile = pendingPhoneVerification?.kind === 'reset' ? pendingPhoneVerification.mobile : '';
        const password = document.getElementById('resetNewPassInput').value.trim();
        const confirm = document.getElementById('resetConfirmPassInput').value.trim();
        const button = document.getElementById('resetSubmitBtn');
        const alert = document.getElementById('authAlertBox');
        if (!/^[0-9]{4}$/.test(password)) { alert.textContent = 'PIN must be exactly 4 numeric digits.'; alert.style.display = 'block'; return; }
        if (password !== confirm) { alert.textContent = 'PINs do not match. Please re-enter.'; alert.style.display = 'block'; return; }
        if (button.disabled) return;
        button.disabled = true;
        alert.style.display = 'none';
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 15000);
        try {
            const module = await phoneModule();
            const token = module.getVerifiedToken();
            if (!mobile || !token) throw Error('Verify your phone number first.');
            const response = await fetch('/api/auth.php', { method: 'POST', credentials: 'same-origin', signal: controller.signal, headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'reset_password_otp', mobile, token, msg91_token: token, password, confirm_password: confirm }) });
            const body = await response.json();
            if (!response.ok || !body.success || !body.user) throw Error(body.message || 'Could not reset PIN.');
            finishAccountAccess(body.user);
        } catch (error) { alert.textContent = error.name === 'AbortError' ? 'Request timed out. Try your new PIN before requesting another code.' : error.message || 'Could not reset PIN. Try again.'; alert.style.display = 'block'; }
        finally { clearTimeout(timeout); button.disabled = false; }
    };

    window.handleLogout = async function() {
        if (!await window.confirmLogout()) return;
        try {
            // The production APK blocks until its native unregister attempt finishes.
            const native = window.AndroidNotification || window.NativeNotification;
            if (native && typeof native.prepareLogout === 'function') {
                const prepared = native.prepareLogout();
                if (prepared === false) throw new Error('Device sign-out failed. Please retry.');
            }
            const response = await fetch('/api/auth.php?action=logout', { method: 'POST' });
            if (!response.ok) throw new Error('Logout failed');
        } catch (e) { window.showMatkaToast('Unable to log out. Please retry.', 'error'); return; }
        localStorage.removeItem('matka_logged_user');
        localStorage.removeItem('matka_user_wallet');
        localStorage.removeItem('matka_user_bids');
        appState.user = null;
        window.closeAllModals();
        window.openAuthModal('LOGIN');
        if (typeof window.navigateRoute === 'function') {
            window.navigateRoute('/', true);
        } else {
            window.renderUserAuthState();
        }
        window.showMatkaToast('Logged out.', 'success');
    };

    window.handleAuthAction = function() {
        if (typeof closeSidebar === 'function') closeSidebar();
        if (window.isUserLoggedIn()) {
            window.handleLogout();
        } else {
            window.openAuthModal('LOGIN');
        }
    };

    // =========================================================================
    // DYNAMIC VIEW NAVIGATION & AUTHENTICATION ROUTING ENGINE
    // =========================================================================

    window.scrollToMarkets = function() {
        if (typeof closeSidebar === 'function') closeSidebar();
        if (typeof closeAllModals === 'function') closeAllModals();
        const target = document.getElementById('marketExplorerContainer') || document.getElementById('marketExplorerToolbar');
        if (target) {
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    };

    async function fetchAndRenderRecentDashboardBids() {
        const container = document.getElementById('dashRecentBidsContainer');
        const countEl = document.getElementById('dashBidsCount');
        if (!container || !window.isUserLoggedIn()) return;

        try {
            const res = await fetch('/api/get_history.php?action=my_bids');
            if (!res.ok) return;
            const json = await res.json();
            const bids = (json && json.data && Array.isArray(json.data)) ? json.data : [];
            if (countEl) countEl.textContent = bids.length;

            if (bids.length === 0) {
                container.innerHTML = `
                    <div class="empty-recent-bids">
                        <i class="fa-solid fa-inbox"></i>
                        <p>No bids placed yet today. Choose an open market below to start playing!</p>
                    </div>
                `;
                return;
            }

            const recent = bids.slice(0, 4);
            container.innerHTML = recent.map(b => {
                const st = (b.status || 'PENDING').toLowerCase();
                const badgeClass = st === 'won' ? 'won' : (st === 'lost' ? 'lost' : 'pending');
                const pts = Number(b.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                return `
                    <div class="recent-bid-row">
                        <div class="recent-bid-meta">
                            <strong>${b.market || b.market_name || 'Market'} (${b.session || 'OPEN'})</strong>
                            <span>${b.type || b.game_type || 'Game'} • Digit: ${b.digit !== undefined ? b.digit : '--'}</span>
                        </div>
                        <div class="recent-bid-val">
                            <div class="recent-bid-pts">₹${pts}</div>
                            <span class="status-badge ${badgeClass}">${st}</span>
                        </div>
                    </div>
                `;
            }).join('');
        } catch (e) {
            console.log('Recent bids fetch error:', e);
        }
    }

    window.handlePlayNavAction = function() {
        if (typeof closeSidebar === 'function') closeSidebar();
        if (typeof closeAllModals === 'function') closeAllModals();
        if (!window.isUserLoggedIn()) {
            window.openAuthModal('LOGIN');
            return;
        }
        window.navigateRoute('/play');
    };

    function setBottomNavActive(key) {
        document.querySelectorAll('#appBottomNav .mobile-tab').forEach(button => {
            const active = button.dataset.navKey === key;
            button.classList.toggle('active', active);
            if (active) button.setAttribute('aria-current', 'page');
            else button.removeAttribute('aria-current');
        });
    }
    window.setAppNavigationActive = setBottomNavActive;

    function renderBottomNav(activeTab = 'home') {
        const nav = document.getElementById('appBottomNav');
        if (!nav) return;
        const go = key => window.navigateAppPage ? window.navigateAppPage(key) : window.navigateRoute('/');
        const items = [
            ['home', 'Home', 'fa-house', () => go('home')],
            ['bids', 'My Bids', 'fa-receipt', () => go('bids')],
            ['play', 'Play', 'fa-dice', () => go('markets')],
            ['wallet', 'Wallet', 'fa-wallet', () => go('wallet')],
            ['profile', 'Profile', 'fa-user', () => go('account')]
        ];
        if (nav.dataset.sharedNavigation === 'true') {
            window.updateAppPageChrome?.();
            if (!document.body.classList.contains('app-page-open')) setBottomNavActive(activeTab === 'dash' ? 'home' : activeTab);
            return;
        }
        nav.replaceChildren(...items.map(([key, label, icon, action]) => {
            const button = document.createElement('button');
            button.type = 'button'; button.className = 'mobile-tab'; button.dataset.navKey = key;
            button.id = 'tab' + key[0].toUpperCase() + key.slice(1);
            const mark = document.createElement('span'); mark.className = 'nav-icon';
            mark.setAttribute('aria-hidden', 'true');
            const glyph = document.createElement('i'); glyph.className = 'fa-solid ' + icon;
            mark.append(glyph);
            const text = document.createElement('span'); text.className = 'nav-label'; text.textContent = label;
            button.append(mark, text); button.addEventListener('click', action);
            return button;
        }));
        nav.dataset.sharedNavigation = 'true';
        setBottomNavActive(activeTab === 'dash' ? 'home' : activeTab);
    }

    function isReferralProgramActive() {
        const enabled = value => [true, 1, '1', 'true'].includes(value);
        return window.promotionsVerified === true && enabled(window.promotionsConfig?.referral_enabled) && enabled(window.promotionsConfig?.banner_enabled);
    }
    window.isReferralProgramActive = isReferralProgramActive;

    let supportRequest = null;
    async function loadAdminSupportContact() {
        if (!supportRequest) {
            supportRequest = fetch('/api/support.php', {credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(10000)})
                .then(async response => {
                    const body = await response.json();
                    if (!response.ok || body.status !== 'success') throw new Error(body.message || 'Support details are unavailable.');
                    const data = body.data;
                    if (!data?.available || !/^[1-9][0-9]{9,14}$/.test(data.whatsapp_number || '')) throw new Error('WhatsApp support is not configured yet. Please try again later.');
                    return data.whatsapp_number;
                }).finally(() => { supportRequest = null; });
        }
        return supportRequest;
    }

    function refreshSidebarSupport() {
        const label = document.getElementById('sidebarSupportNumber');
        if (!label) return;
        label.textContent = 'Loading WhatsApp contact...';
        loadAdminSupportContact().then(number => {
            if (label.isConnected) label.textContent = 'WhatsApp +' + number;
        }).catch(() => {
            if (label.isConnected) label.textContent = 'Contact admin on WhatsApp';
        });
    }

    window.openAdminSupport = async function(button) {
        if (button?.disabled) return;
        if (button) button.disabled = true;
        try {
            const number = await loadAdminSupportContact();
            const message = 'Hello ' + (window.ownerBrandName || 'customer') + ' support, I need help with my account.';
            window.closeSidebar();
            window.location.assign('https://wa.me/' + number + '?text=' + encodeURIComponent(message));
        } catch (error) { window.uiNotice(error.message || 'Unable to open support. Please try again.', 'error'); }
        finally { if (button) button.disabled = false; }
    };

    function renderSidebarMenu() {
        const menu = document.getElementById('sidebarMenuList');
        if (!menu) return;
        const isLogged = window.isUserLoggedIn();
        const quickAccess = document.querySelector('.home-quick-access');
        if (quickAccess) quickAccess.hidden = isLogged;
        const currentPath = (window.location.pathname || '/').toLowerCase();
        const isReferralActive = isReferralProgramActive();
        const bonusAmt = (window.promotionsConfig && window.promotionsConfig.referral_bonus) || (function() {
            try {
                const saved = localStorage.getItem('matka_promotions_settings');
                if (saved) return JSON.parse(saved).referral_bonus || '10';
            } catch(e) {}
            return '10';
        })();

        if (isLogged) {
            const balText = appState.user ? `₹${Number(appState.user.walletBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '₹0.00';
            const isDashActive = currentPath === '/dashboard';
            const isPlayActive = currentPath === '/play';

            menu.innerHTML = `
                <div class="sidebar-section-label">MAIN</div>
                <a href="javascript:void(0)" class="menu-item-row ${isDashActive ? 'active' : ''}" id="menuItemDashboard" onclick="window.navigateRoute('/dashboard'); closeSidebar(); closeAllModals();">
                    <div class="menu-item-icon"><i class="fa-solid fa-gauge-high"></i></div>
                    <span class="menu-item-text">Dashboard</span>
                    <i class="fa-solid fa-chevron-right menu-arrow"></i>
                </a>
                <a href="javascript:void(0)" class="menu-item-row ${isPlayActive ? 'active' : ''}" id="menuItemPlay" onclick="window.handlePlayNavAction(); closeSidebar();">
                    <div class="menu-item-icon highlight"><i class="fa-solid fa-play"></i></div>
                    <span class="menu-item-text">Markets</span>
                    <i class="fa-solid fa-chevron-right menu-arrow"></i>
                </a>
                <a href="javascript:void(0)" class="menu-item-row" id="menuItemWallet" onclick="openWalletModal();">
                    <div class="menu-item-icon"><i class="fa-solid fa-wallet"></i></div>
                    <span class="menu-item-text">Wallet (<span id="sidebarMenuBal">${balText}</span>)</span>
                    <i class="fa-solid fa-chevron-right menu-arrow"></i>
                </a>
                <a href="javascript:void(0)" class="menu-item-row" id="menuItemBids" onclick="openAllBidsModal();">
                    <div class="menu-item-icon"><i class="fa-solid fa-receipt"></i></div>
                    <span class="menu-item-text">My Placed Bids</span>
                    <i class="fa-solid fa-chevron-right menu-arrow"></i>
                </a>
                <a href="javascript:void(0)" class="menu-item-row" id="menuItemLedger" onclick="openDepositWithdrawHistoryModal();">
                    <div class="menu-item-icon"><i class="fa-solid fa-clock-rotate-left"></i></div>
                    <span class="menu-item-text">Transactions</span>
                    <i class="fa-solid fa-chevron-right menu-arrow"></i>
                </a>
                <a href="javascript:void(0)" class="menu-item-row" id="menuItemBank" onclick="openAddBankDetailsModal();">
                    <div class="menu-item-icon"><i class="fa-solid fa-building-columns"></i></div>
                    <span class="menu-item-text">Bank & UPI</span>
                    <i class="fa-solid fa-chevron-right menu-arrow"></i>
                </a>
                <a href="javascript:void(0)" class="menu-item-row" id="menuItemCharts" onclick="openChartsModal();">
                    <div class="menu-item-icon"><i class="fa-solid fa-chart-line"></i></div>
                    <span class="menu-item-text">Market Charts</span>
                    <i class="fa-solid fa-chevron-right menu-arrow"></i>
                </a>
                ${isLogged && isReferralActive ? `
                <a href="javascript:void(0)" class="menu-item-row" id="menuItemBonus" onclick="openBonusModal();">
                    <div class="menu-item-icon text-amber"><i class="fa-solid fa-gift"></i></div>
                    <span class="menu-item-text">Refer & Earn (₹${bonusAmt})</span>
                    <i class="fa-solid fa-chevron-right menu-arrow"></i>
                </a>` : ''}

                <div class="sidebar-section-label">INFO & ACCOUNT</div>
                <button type="button" class="menu-item-row sidebar-support-button" id="menuItemSupport" onclick="openAdminSupport(this)">
                    <div class="menu-item-icon"><i class="fa-brands fa-whatsapp" aria-hidden="true"></i></div>
                    <span class="menu-item-text">Support<small id="sidebarSupportNumber">Contact admin on WhatsApp</small></span>
                    <i class="fa-solid fa-chevron-right menu-arrow" aria-hidden="true"></i>
                </button>
                <a href="javascript:void(0)" class="menu-item-row" id="menuItemRates" onclick="openGameRatesModal();">
                    <div class="menu-item-icon"><i class="fa-solid fa-star"></i></div>
                    <span class="menu-item-text">Game rates</span>
                    <i class="fa-solid fa-chevron-right menu-arrow"></i>
                </a>
                <a href="javascript:void(0)" class="menu-item-row" id="menuItemTerms" onclick="openTermsModal();">
                    <div class="menu-item-icon"><i class="fa-solid fa-file-contract"></i></div>
                    <span class="menu-item-text">Rules</span>
                    <i class="fa-solid fa-chevron-right menu-arrow"></i>
                </a>
                <a href="javascript:void(0)" class="menu-item-row" id="menuItemProfile" onclick="openProfileModal();">
                    <div class="menu-item-icon"><i class="fa-solid fa-user-gear"></i></div>
                    <span class="menu-item-text">Profile</span>
                    <i class="fa-solid fa-chevron-right menu-arrow"></i>
                </a>
                <a href="javascript:void(0)" class="menu-item-row logout-row" id="sidebarAuthLink" onclick="handleLogout();">
                    <div class="menu-item-icon danger"><i class="fa-solid fa-right-from-bracket" id="sidebarAuthIcon"></i></div>
                    <span class="menu-item-text danger" id="sidebarAuthText">Log out</span>
                    <i class="fa-solid fa-chevron-right menu-arrow"></i>
                </a>
            `;
        } else {
            const isHomeActive = currentPath === '/' || currentPath === '';

            menu.innerHTML = `
                <div class="sidebar-section-label">EXPLORE</div>
                <a href="javascript:void(0)" class="menu-item-row ${isHomeActive ? 'active' : ''}" id="menuItemHome" onclick="window.navigateRoute('/'); closeSidebar(); closeAllModals();">
                    <div class="menu-item-icon"><i class="fa-solid fa-house"></i></div>
                    <span class="menu-item-text">Home</span>
                    <i class="fa-solid fa-chevron-right menu-arrow"></i>
                </a>
                <a href="javascript:void(0)" class="menu-item-row" id="menuItemPlay" onclick="window.handlePlayNavAction(); closeSidebar();">
                    <div class="menu-item-icon highlight"><i class="fa-solid fa-play"></i></div>
                    <span class="menu-item-text">Markets</span>
                    <i class="fa-solid fa-chevron-right menu-arrow"></i>
                </a>

                <div class="sidebar-section-label">MARKET INFORMATION</div>
                <a href="javascript:void(0)" class="menu-item-row" id="menuItemRates" onclick="openGameRatesModal();">
                    <div class="menu-item-icon"><i class="fa-solid fa-star"></i></div>
                    <span class="menu-item-text">Game rates</span>
                    <i class="fa-solid fa-chevron-right menu-arrow"></i>
                </a>
                <a href="javascript:void(0)" class="menu-item-row" id="menuItemCharts" onclick="openChartsModal();">
                    <div class="menu-item-icon"><i class="fa-solid fa-chart-line"></i></div>
                    <span class="menu-item-text">Panel & Jodi Charts</span>
                    <i class="fa-solid fa-chevron-right menu-arrow"></i>
                </a>
                <a href="javascript:void(0)" class="menu-item-row" id="menuItemTerms" onclick="openTermsModal();">
                    <div class="menu-item-icon"><i class="fa-solid fa-file-contract"></i></div>
                    <span class="menu-item-text">Rules & Terms</span>
                    <i class="fa-solid fa-chevron-right menu-arrow"></i>
                </a>
                ${isLogged && isReferralActive ? `
                <a href="javascript:void(0)" class="menu-item-row" id="menuItemBonusGuest" onclick="openBonusModal();">
                    <div class="menu-item-icon text-amber"><i class="fa-solid fa-gift"></i></div>
                    <span class="menu-item-text">Refer & Earn (₹${bonusAmt} Bonus)</span>
                    <i class="fa-solid fa-chevron-right menu-arrow"></i>
                </a>` : ''}

                <div class="sidebar-section-label">MEMBER ACCESS</div>
                <a href="javascript:void(0)" class="menu-item-row login-row" id="sidebarAuthLink" onclick="openAuthModal('LOGIN'); closeSidebar();">
                    <div class="menu-item-icon brand"><i class="fa-solid fa-right-to-bracket" id="sidebarAuthIcon"></i></div>
                    <span class="menu-item-text brand" id="sidebarAuthText">Login</span>
                    <i class="fa-solid fa-chevron-right menu-arrow"></i>
                </a>
            `;
        }
        if (typeof window.applyPromotionsVisibility === 'function') {
            window.applyPromotionsVisibility();
        }
    }

    window.navigateRoute = function(route, replace = false) {
        const cleanRoute = (route || '/').toLowerCase().trim();
        const isLogged = window.isUserLoggedIn();

        if (cleanRoute === '/dashboard' || cleanRoute === '#dashboard') {
            if (!isLogged) {
                if (replace) {
                    history.replaceState({ route: '/' }, '', '/');
                } else {
                    history.pushState({ route: '/' }, '', '/');
                }
                setPageHeaderTitle('');
                window.renderUserAuthState();
                window.requireAuth('Please login to access your personal dashboard.');
                return;
            }
            if (replace) {
                history.replaceState({ route: '/dashboard' }, '', '/dashboard');
            } else {
                history.pushState({ route: '/dashboard' }, '', '/dashboard');
            }
            setPageHeaderTitle('');
            window.renderUserAuthState();
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return;
        }

        if (cleanRoute === '/play' || cleanRoute === '#play') {
            if (!isLogged) {
                if (replace) {
                    history.replaceState({ route: '/' }, '', '/');
                } else {
                    history.pushState({ route: '/' }, '', '/');
                }
                setPageHeaderTitle('');
                window.renderUserAuthState();
                window.openAuthModal('LOGIN');
                return;
            }
            if (replace) {
                history.replaceState({ route: '/play' }, '', '/play');
            } else {
                history.pushState({ route: '/play' }, '', '/play');
            }
            setPageHeaderTitle('');
            renderBottomNav('play');
            if (typeof setActiveMenuItem === 'function') setActiveMenuItem('menuItemPlay');
            scrollToMarkets();
            return;
        }

        if (cleanRoute === '/login' || cleanRoute === '#login') {
            if (replace) {
                history.replaceState({ route: '/login' }, '', '/login');
            } else {
                history.pushState({ route: '/login' }, '', '/login');
            }
            window.openAuthModal('LOGIN');
            return;
        }

        if (cleanRoute === '/register' || cleanRoute === '#register') {
            if (replace) {
                history.replaceState({ route: '/register' }, '', '/register');
            } else {
                history.pushState({ route: '/register' }, '', '/register');
            }
            window.openAuthModal('SIGNUP');
            return;
        }

        // Default '/'
        if (replace) {
            history.replaceState({ route: '/' }, '', '/');
        } else {
            history.pushState({ route: '/' }, '', '/');
        }
        setPageHeaderTitle('');
        window.renderUserAuthState();
    };

    // -------------------------------------------------------------------------
    // MOBILE BACK-PRESS & MODAL HISTORY MANAGER
    // Dismisses top bottom-sheet/modal on mobile back-press without navigating away
    // -------------------------------------------------------------------------
    let modalHistoryDepth = 0;
    let isSilentModalPop = false;
    let isHandlingBackpress = false;
    let modalSyncRafId = null;

    if (window.history.state && window.history.state.isModalState) {
        history.replaceState({ route: window.location.pathname || '/' }, '', window.location.pathname);
    }

    function getActiveModals() {
        const modals = [];
        const reviewModal = document.getElementById('entryReviewModalOverlay');
        if (reviewModal && reviewModal.classList.contains('active')) {
            modals.push(reviewModal);
        }
        const fsChart = document.getElementById('fullScreenChartOverlay');
        if (fsChart && fsChart.style.display && fsChart.style.display !== 'none') {
            modals.push(fsChart);
        }
        document.querySelectorAll('.modal-overlay.active').forEach(m => {
            if (m !== reviewModal && !modals.includes(m)) modals.push(m);
        });
        const sidebar = document.getElementById('sidebarOverlay');
        if (sidebar && sidebar.classList.contains('active') && !modals.includes(sidebar)) {
            modals.push(sidebar);
        }
        return modals;
    }

    function dismissTopmostModal() {
        // Priority 1: Entry review modal
        const reviewModal = document.getElementById('entryReviewModalOverlay');
        if (reviewModal && reviewModal.classList.contains('active')) {
            if (typeof closeEntryReviewModal === 'function') {
                closeEntryReviewModal();
            } else {
                reviewModal.classList.remove('active');
            }
            return true;
        }

        // Priority 2: Fullscreen chart overlay
        const fsChart = document.getElementById('fullScreenChartOverlay');
        if (fsChart && fsChart.style.display && fsChart.style.display !== 'none') {
            if (typeof closeFullScreenChart === 'function') {
                closeFullScreenChart();
            } else {
                fsChart.style.display = 'none';
            }
            return true;
        }

        // Priority 3: Bid modal overlay
        const bidModal = document.getElementById('bidModalOverlay');
        if (bidModal && bidModal.classList.contains('active')) {
            if (typeof closeBidModal === 'function') {
                closeBidModal();
            } else {
                bidModal.classList.remove('active');
            }
            return true;
        }

        // Priority 4: Chart modal overlay
        const chartModal = document.getElementById('chartModalOverlay');
        if (chartModal && chartModal.classList.contains('active')) {
            if (typeof closeChartModal === 'function') {
                closeChartModal();
            } else {
                chartModal.classList.remove('active');
            }
            return true;
        }

        // Priority 5: Sidebar drawer
        const sidebar = document.getElementById('sidebarOverlay');
        if (sidebar && sidebar.classList.contains('active')) {
            if (typeof closeSidebar === 'function') {
                closeSidebar();
            } else {
                sidebar.classList.remove('active');
            }
            return true;
        }

        // Priority 6: Any active modal overlays (LIFO - topmost in DOM)
        const activeModals = Array.from(document.querySelectorAll('.modal-overlay.active'));
        if (activeModals.length > 0) {
            const topModal = activeModals[activeModals.length - 1];
            topModal.classList.remove('active');
            if (!document.querySelector('.modal-overlay.active')) {
                document.body.classList.remove('market-modal-open');
                if (typeof setPageHeaderTitle === 'function') setPageHeaderTitle('');
            }
            return true;
        }

        return false;
    }

    window.dismissTopmostModal = dismissTopmostModal;
    window.getActiveModals = getActiveModals;

    function syncModalHistoryState() {
        modalSyncRafId = null;
        if (window.appPageNavigation) return;
        if (isHandlingBackpress) return;

        const currentCount = getActiveModals().length;
        if (currentCount > modalHistoryDepth) {
            const toPush = currentCount - modalHistoryDepth;
            for (let i = 0; i < toPush; i++) {
                history.pushState({ isModalState: true, depth: modalHistoryDepth + i + 1 }, '');
            }
            modalHistoryDepth = currentCount;
        } else if (currentCount < modalHistoryDepth) {
            const excess = modalHistoryDepth - currentCount;
            modalHistoryDepth = currentCount;
            isSilentModalPop = true;
            history.go(-excess);
        }
    }

    function scheduleModalHistorySync() {
        if (modalSyncRafId) cancelAnimationFrame(modalSyncRafId);
        modalSyncRafId = requestAnimationFrame(syncModalHistoryState);
    }
    window.scheduleModalHistorySync = scheduleModalHistorySync;

    function initModalHistoryManager() {
        const targetOverlays = document.querySelectorAll('.modal-overlay, #sidebarOverlay, #fullScreenChartOverlay');
        const observer = new MutationObserver(() => {
            scheduleModalHistorySync();
        });
        targetOverlays.forEach(overlay => {
            observer.observe(overlay, { attributes: true, attributeFilter: ['class', 'style'] });
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initModalHistoryManager);
    } else {
        initModalHistoryManager();
    }

    window.addEventListener('popstate', () => {
        if (window.appPageNavigation) return;
        if (isSilentModalPop) {
            isSilentModalPop = false;
            return;
        }
        if (modalHistoryDepth > 0) {
            modalHistoryDepth--;
            isHandlingBackpress = true;
            try {
                dismissTopmostModal();
            } finally {
                requestAnimationFrame(() => {
                    isHandlingBackpress = false;
                });
            }
            return;
        }

        const path = (window.location.pathname || '/').toLowerCase().replace(/\/+$/, '') || '/';
        const hash = (window.location.hash || '').toLowerCase();
        const isLogged = window.isUserLoggedIn();

        if (path === '/dashboard' || hash === '#dashboard') {
            if (!isLogged) {
                history.replaceState({ route: '/' }, '', '/');
                window.renderUserAuthState();
                window.requireAuth('Please login to access your personal dashboard.');
                return;
            }
            window.renderUserAuthState();
        } else if (path === '/play' || hash === '#play') {
            if (!isLogged) {
                history.replaceState({ route: '/' }, '', '/');
                window.renderUserAuthState();
                window.openAuthModal('LOGIN');
            } else {
                renderBottomNav('play');
                if (typeof setActiveMenuItem === 'function') setActiveMenuItem('menuItemPlay');
                scrollToMarkets();
            }
        } else if (path === '/login' || hash === '#login') {
            window.openAuthModal('LOGIN');
        } else if (path === '/register' || hash === '#register') {
            window.openAuthModal('SIGNUP');
        } else {
            window.renderUserAuthState();
        }
    });

    window.renderUserAuthState = function() {
        const isLogged = window.isUserLoggedIn();
        const headerAuthBtn = document.getElementById('headerAuthBtn');
        const headerWalletPill = document.getElementById('headerWalletPill');
        const headerNotifyBtn = document.getElementById('headerNotifyBtn');
        const publicVisitorSection = document.getElementById('publicVisitorSection');
        const userDashboardSection = document.getElementById('userDashboardSection');

        const dashUserNameDisplay = document.getElementById('dashUserNameDisplay');
        const dashUserPhoneDisplay = document.getElementById('dashUserPhoneDisplay');
        const dashUserCreditBalance = document.getElementById('dashUserCreditBalance');

        const sidebarUserName = document.getElementById('sidebarUserName');
        const sidebarUserPhone = document.getElementById('sidebarUserPhone');
        const sidebarAuthIcon = document.getElementById('sidebarAuthIcon');
        const sidebarAuthText = document.getElementById('sidebarAuthText');
        const profileNameDisplay = document.getElementById('profileNameDisplay');
        const profilePhoneDisplay = document.getElementById('profilePhoneDisplay');
        const profileStatusDisplay = document.getElementById('profileStatusDisplay');
        const profileRefDisplay = document.getElementById('profileRefDisplay');
        const profileBalanceDisplay = document.getElementById('profileBalanceDisplay');
        const profileLogoutBtn = document.getElementById('profileLogoutBtn');

        if (isLogged && appState.user) {
            if (publicVisitorSection) publicVisitorSection.style.display = 'none';
            if (userDashboardSection) userDashboardSection.style.display = 'block';

            if (headerAuthBtn) headerAuthBtn.style.display = 'none';
            if (headerWalletPill) headerWalletPill.style.display = 'inline-flex';
            if (headerNotifyBtn) headerNotifyBtn.style.display = 'inline-flex';

            if (dashUserNameDisplay) dashUserNameDisplay.textContent = appState.user.name || 'Player';
            if (dashUserPhoneDisplay) dashUserPhoneDisplay.textContent = appState.user.phone || '+91 ----------';
            const balVal = Number(appState.user.walletBalance || 0);
            const balFormatted = `₹${balVal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
            if (dashUserCreditBalance) dashUserCreditBalance.textContent = balFormatted;

            fetchAndRenderRecentDashboardBids();

            if (sidebarUserName) sidebarUserName.textContent = appState.user.name;
            if (sidebarUserPhone) sidebarUserPhone.textContent = appState.user.phone;
            if (sidebarAuthIcon) sidebarAuthIcon.className = 'fa-solid fa-right-from-bracket';
            if (sidebarAuthText) sidebarAuthText.textContent = 'Logout Account';

            if (profileNameDisplay) profileNameDisplay.textContent = appState.user.name;
            if (profilePhoneDisplay) profilePhoneDisplay.textContent = appState.user.phone;
            if (profileStatusDisplay) {
                profileStatusDisplay.textContent = isCurrentUserBlocked() ? 'Blocked' : 'Active Member';
                profileStatusDisplay.style.color = isCurrentUserBlocked() ? '#EF4444' : '#10B981';
            }
            if (profileRefDisplay) profileRefDisplay.textContent = appState.user.referralCode || 'MB1001';
            if (profileBalanceDisplay) profileBalanceDisplay.textContent = balFormatted;
            if (profileLogoutBtn) profileLogoutBtn.style.display = 'inline-flex';

            renderWallet();
            renderBottomNav('dash');
            renderSidebarMenu();
        } else {
            if (publicVisitorSection) publicVisitorSection.style.display = 'block';
            if (userDashboardSection) userDashboardSection.style.display = 'none';

            if (headerAuthBtn) headerAuthBtn.style.display = 'inline-flex';
            if (headerWalletPill) headerWalletPill.style.display = 'none';
            if (headerNotifyBtn) headerNotifyBtn.style.display = 'none';

            if (dashUserNameDisplay) dashUserNameDisplay.textContent = 'Player';
            if (dashUserPhoneDisplay) dashUserPhoneDisplay.textContent = '+91 ----------';
            if (dashUserCreditBalance) dashUserCreditBalance.textContent = '₹0.00';

            if (sidebarUserName) sidebarUserName.textContent = 'Guest Player';
            if (sidebarUserPhone) sidebarUserPhone.textContent = 'Click to Login';
            if (sidebarAuthIcon) sidebarAuthIcon.className = 'fa-solid fa-right-to-bracket';
            if (sidebarAuthText) sidebarAuthText.textContent = 'Login';

            if (profileNameDisplay) profileNameDisplay.textContent = 'Guest Player';
            if (profilePhoneDisplay) profilePhoneDisplay.textContent = 'Not logged in';
            if (profileStatusDisplay) {
                profileStatusDisplay.textContent = 'Guest';
                profileStatusDisplay.style.color = '#64748B';
            }
            if (profileRefDisplay) profileRefDisplay.textContent = '---';
            if (profileBalanceDisplay) profileBalanceDisplay.textContent = '₹0.00';
            if (profileLogoutBtn) profileLogoutBtn.style.display = 'none';

            const ids = ['walletBalance', 'walletBalanceModal', 'addFundWalletBal', 'withdrawWalletBal', 'profileWalletBal', 'sidebarMenuBal', 'dashUserCreditBalance'];
            ids.forEach(id => {
                const el = document.getElementById(id);
                if (el) el.textContent = '₹0.00';
            });

            renderBottomNav('home');
            renderSidebarMenu();
        }

        if (typeof renderAllMarkets === 'function') {
            renderAllMarkets();
        }
    };

    function handleInitialRoute() {
        const path = (window.location.pathname || '/').toLowerCase();
        const hash = (window.location.hash || '').toLowerCase();
        const isLogged = window.isUserLoggedIn();

        if (!isLogged) {
            window.renderUserAuthState();
            window.openAuthModal(path === '/register' || hash === '#register' ? 'SIGNUP' : 'LOGIN');
            return;
        }

        if (path === '/dashboard' || hash === '#dashboard') {
            if (!isLogged) {
                history.replaceState({ route: '/' }, '', '/');
                window.renderUserAuthState();
                window.requireAuth('Please login to access your personal dashboard.');
            } else {
                window.renderUserAuthState();
            }
        } else if (path === '/play' || hash === '#play') {
            window.renderUserAuthState();
            setTimeout(() => { if (typeof window.scrollToMarkets === 'function') window.scrollToMarkets(); }, 100);
        } else if (path === '/login' || hash === '#login') {
            window.renderUserAuthState();
            window.openAuthModal('LOGIN');
        } else if (path === '/register' || hash === '#register') {
            window.renderUserAuthState();
            window.openAuthModal('SIGNUP');
        } else {
            window.renderUserAuthState();
        }
    }

    // Public UI can render immediately; account routes wait for the server session.
    window.renderUserAuthState();

    // Verify active server session for account lifecycle integrity
    fetch('/api/auth.php?action=check_session')
    .then(res => { if (!res.ok) throw new Error('Session unavailable'); return res.json(); })
    .then(data => {
        if (data && data.authenticated && data.user) {
            const sUser = data.user;
            const cleanPhone = (sUser.mobile || '').replace(/[^0-9]/g, '');
            const bal = parseFloat(sUser.wallet_balance !== undefined ? sUser.wallet_balance : 0);
            appState.user = {
                id: sUser.id || sUser.user_id,
                name: sUser.name || sUser.full_name || 'Player',
                phone: '+91' + cleanPhone,
                mobile: cleanPhone,
                walletBalance: isNaN(bal) ? 0 : bal,
                status: sUser.status || 'active'
            };
            localStorage.setItem('matka_logged_user', JSON.stringify(appState.user));
            localStorage.setItem('matka_user_wallet', appState.user.walletBalance.toString());
            handleInitialRoute();
        } else {
            localStorage.removeItem('matka_logged_user');
            localStorage.removeItem('matka_user_wallet');
            appState.user = null;
            handleInitialRoute();
        }
    })
    .catch(() => {
        handleInitialRoute();
    }).finally(() => {
        document.body.classList.remove('auth-pending');
        window.appSessionReady = true;
        window.dispatchEvent(new Event('app-session-ready'));
    });

    // Real-Time Instant Session Balance Synchronizer
    let sessionSyncPending = false;
    window.syncUserSessionBalance = async function() {
        if (!window.isUserLoggedIn() || sessionSyncPending || document.querySelector('.mpin-unlock-page[open]')) return;
        sessionSyncPending = true;
        try {
            const res = await fetch('/api/auth.php?action=check_session', { signal: AbortSignal.timeout(10000) });
            if (!res.ok) return;
            const data = await res.json();
            if (data && data.authenticated && data.user) {
                const u = data.user;
                const newBal = parseFloat(u.wallet_balance !== undefined ? u.wallet_balance : (appState.user ? appState.user.walletBalance : 0));
                const oldBal = parseFloat(appState.user ? appState.user.walletBalance : 0);

                if (!isNaN(newBal) && Math.abs(newBal - oldBal) >= 0.01) {
                    appState.user.walletBalance = newBal;
                    appState.user.name = u.name || u.full_name || appState.user.name;
                    localStorage.setItem('matka_user_wallet', newBal.toString());
                    const stored = JSON.parse(localStorage.getItem('matka_logged_user') || '{}');
                    localStorage.setItem('matka_logged_user', JSON.stringify({ ...stored, ...u, walletBalance: newBal }));
                    renderWallet();

                    const dashCredit = document.getElementById('dashUserCreditBalance');
                    if (dashCredit) {
                        dashCredit.textContent = `₹${newBal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
                    }

                    if (newBal > oldBal) {
                        if (typeof window.showMatkaToast === 'function') {
                            window.showMatkaToast('Wallet balance updated.', 'success');
                        }
                    }
                }
            }
        } catch (e) {
            // Preserve session during transient network errors.
        } finally { sessionSyncPending = false; window.dispatchEvent(new Event('wallet-session-refreshed')); }
    };



    // Bidirectional sync listeners for instant balance updates when admin takes action
    window.addEventListener('storage', function(e) {
        if (e.key === 'matka_global_balance_sync' || e.key === 'matka_user_wallet') {
            window.syncUserSessionBalance();
        }
    });

    if (typeof window.BroadcastChannel !== 'undefined') {
        try {
            const bc = new BroadcastChannel('matka_sync_channel');
            bc.onmessage = function(ev) {
                if (ev.data && ev.data.type === 'BALANCE_UPDATED') {
                    window.syncUserSessionBalance();
                }
            };
        } catch (e) {}
    }

    // Refresh visible sessions; cross-tab events still refresh immediately.
    setInterval(() => {
        if (!document.hidden && window.isUserLoggedIn()) {
            window.syncUserSessionBalance();
        }
    }, 30000);

    function isCurrentUserBlocked() {
        if (!appState.user) return false;
        const blockedUsers = JSON.parse(localStorage.getItem('matka_blocked_users') || '[]');
        return blockedUsers.includes(appState.user.phone) || blockedUsers.includes(appState.user.mobile);
    }

    function loadSavedBankDetailsToUI() {
        const saved = localStorage.getItem('matka_bank_details');
        const card = document.getElementById('bankDetailsPreviewCard');
        if (saved) {
            try {
                const b = JSON.parse(saved);
                if (b && (b.bank || b.accNum)) {
                    if (card) card.style.display = 'block';
                    const previewName = document.getElementById('previewBankName');
                    const previewHolder = document.getElementById('previewAccHolder');
                    const previewAcc = document.getElementById('previewAccNum');
                    const previewIfscEl = document.getElementById('previewIfsc');
                    if (previewName && b.bank) previewName.textContent = b.bank;
                    if (previewHolder && b.holder) previewHolder.textContent = `Holder: ${b.holder}`;
                    if (previewAcc && b.accNum) previewAcc.textContent = `A/C: ************${b.accNum.slice(-4)}`;
                    if (previewIfscEl && b.ifsc) previewIfscEl.textContent = `IFSC: ${b.ifsc}`;
                } else if (card) {
                    card.style.display = 'none';
                }
            } catch(e) {
                if (card) card.style.display = 'none';
            }
        } else if (card) {
            card.style.display = 'none';
        }
    }

    window.renderUserAuthState();

    renderAllMarkets();
    if (typeof window.fetchAndRenderHomepageApkBanner === 'function') window.fetchAndRenderHomepageApkBanner();
    window.refreshMarkets = () => loadMarketsFromBackend();
    function loadMarketsFromBackend() {
        if (marketLoadPending) return;
        marketLoadPending = true;
        marketLoadError = false;
        renderMarketLoadState();
        if (!marketsLoaded) renderAllMarkets();
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 15000);
        fetch('/api/get_markets.php', { signal: controller.signal })
            .then(res => { if (!res.ok) throw new Error('Market request failed'); return res.json(); })
            .then(res => {
                if (!res || res.status !== 'success' || !Array.isArray(res.data)) throw new Error('Invalid market response');
                if (res.status === 'success') {
                    marketsLoaded = true;
                    appState.dayMarkets = res.data
                        .filter(m => (m.category || '').toLowerCase() === 'day')
                        .map(m => ({
                            id: String(m.market_id || m.id || m.market_name),
                            name: m.market_name || m.name,
                            openTime: m.open_time || m.openTime,
                            closeTime: m.close_time || m.closeTime,
                            result: m.result || '***_**_***',
                            status: (m.status || 'running').toLowerCase() === 'running' ? 'Running' : 'Closed',
                            panel_chart_url: m.panel_chart_url || '',
                            jodi_chart_url: m.jodi_chart_url || ''
                        }));
                    appState.nightMarkets = res.data
                        .filter(m => (m.category || '').toLowerCase() === 'night')
                        .map(m => ({
                            id: String(m.market_id || m.id || m.market_name),
                            name: m.market_name || m.name,
                            openTime: m.open_time || m.openTime,
                            closeTime: m.close_time || m.closeTime,
                            result: m.result || '***_**_***',
                            status: (m.status || 'running').toLowerCase() === 'running' ? 'Running' : 'Closed',
                            panel_chart_url: m.panel_chart_url || '',
                            jodi_chart_url: m.jodi_chart_url || ''
                        }));
                    renderChartsList();
                }
            })
            .catch(() => { marketLoadError = true; })
            .finally(() => {
                clearTimeout(timeout);
                marketLoadPending = false;
                renderMarketLoadState();
                renderAllMarkets();
            });
    }

    renderChartsList();
    loadSavedBankDetailsToUI();
    if (typeof window.renderUserTermsAndNotice === 'function') window.renderUserTermsAndNotice();
    if (typeof window.renderUserGameRates === 'function') window.renderUserGameRates();
    if (typeof window.fetchPromotionsSettings === 'function') window.fetchPromotionsSettings();
    loadMarketsFromBackend();

    // Cross-tab real-time sync listener
    window.addEventListener('storage', (event) => {
        if (event.key === 'matka_user_wallet') {
            if (appState.user && event.newValue && !isNaN(parseFloat(event.newValue))) {
                appState.user.walletBalance = parseFloat(event.newValue);
                renderWallet();
            }
        }
        if (event.key === 'matka_all_bank_details' || event.key === 'matka_bank_details') {
            loadSavedBankDetailsToUI();
        }
        if (event.key === 'matka_game_rates' && typeof window.renderUserGameRates === 'function') {
            window.renderUserGameRates();
        }
        if (event.key === 'matka_terms_rules' && typeof window.renderUserTermsAndNotice === 'function') {
            window.renderUserTermsAndNotice();
        }
        if (event.key === 'matka_latest_results') {
            loadMarketsFromBackend();
        }
        if (event.key === 'matka_markets_list') {
            loadMarketsFromBackend();
        }
        if (event.key === 'matka_historical_results') {
            const chartModal = document.getElementById('chartModalOverlay');
            if (chartModal && chartModal.classList.contains('active') && typeof openChartModal === 'function') {
                openChartModal(currentChartMarketName, currentChartMode);
            }
        }
    });

    // Refresh time-sensitive market status at minute boundaries without a ticking clock.
    function scheduleMarketStatusRefresh() {
        setTimeout(() => {
            if (!document.hidden) renderAllMarkets();
            scheduleMarketStatusRefresh();
        }, 60000 - (Date.now() % 60000) + 25);
    }
    scheduleMarketStatusRefresh();
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
            renderAllMarkets();
            loadMarketsFromBackend();
        }
    });

    function parseTimeStringToDate(timeStr) {
        if (!timeStr) return new Date();
        const now = new Date();
        const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
        if (!match) return now;

        let hours = parseInt(match[1], 10);
        const minutes = parseInt(match[2], 10);
        const ampm = match[3].toUpperCase();

        if (ampm === 'PM' && hours < 12) hours += 12;
        if (ampm === 'AM' && hours === 12) hours = 0;

        return new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes, 0);
    }

    function getMarketRuleStatus(market) {
        if (market.status === "Closed") {
            return {
                state: "CLOSED",
                statusText: "Betting is Closed",
                badgeClass: "closed",
                canPlayOpen: false,
                canPlayJodi: false,
                canPlayClose: false
            };
        }

        const now = new Date();
        const openDate = parseTimeStringToDate(market.openTime);
        let closeDate = parseTimeStringToDate(market.closeTime);

        if (closeDate <= openDate) {
            closeDate.setDate(closeDate.getDate() + 1);
        }

        if (now < openDate) {
            return {
                state: "FULL_OPEN",
                statusText: "Betting is Running Now",
                badgeClass: "running",
                canPlayOpen: true,
                canPlayJodi: true,
                canPlayClose: true
            };
        } else if (now >= openDate && now < closeDate) {
            return {
                state: "ONLY_CLOSE",
                statusText: "Close Betting Running",
                badgeClass: "only-close",
                canPlayOpen: false,
                canPlayJodi: false,
                canPlayClose: true
            };
        } else {
            return {
                state: "CLOSED",
                statusText: "Betting is Closed",
                badgeClass: "closed",
                canPlayOpen: false,
                canPlayJodi: false,
                canPlayClose: false
            };
        }
    }

    function renderWallet() {
        const bal = (appState.user && !isNaN(appState.user.walletBalance)) ? appState.user.walletBalance : 0;
        const formatted = `₹${bal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        const ids = ['walletBalance', 'walletBalanceModal', 'addFundWalletBal', 'withdrawWalletBal', 'profileWalletBal', 'sidebarMenuBal', 'profileBalanceDisplay', 'dashUserCreditBalance'];
        ids.forEach(id => {
            const el = document.getElementById(id);
            if (el) el.textContent = formatted;
        });
    }

    // =========================================================================
    // MARKET EXPLORER SEARCH & FILTERING ENGINE
    // =========================================================================
    // Market Explorer State (declared at top of scope)

    window.handleMarketSearch = function(query) {
        currentMarketSearchQuery = (query || '').trim().toLowerCase();
        const clearBtn = document.getElementById('clearMarketSearchBtn');
        if (clearBtn) {
            clearBtn.style.display = currentMarketSearchQuery ? 'flex' : 'none';
        }
        renderAllMarkets();
    };

    window.clearMarketSearch = function() {
        const inp = document.getElementById('marketSearchInput');
        if (inp) inp.value = '';
        currentMarketSearchQuery = '';
        const clearBtn = document.getElementById('clearMarketSearchBtn');
        if (clearBtn) clearBtn.style.display = 'none';
        renderAllMarkets();
    };

    window.showMatkaToast = function(message, type = 'info') {
        if (typeof window.uiNotice === 'function') return window.uiNotice(message, type);
        let container = document.getElementById('matkaToastContainer');
        if (!container) {
            container = document.createElement('div');
            container.id = 'matkaToastContainer';
            container.className = 'matka-toast-container';
            document.body.appendChild(container);
        }

        const toast = document.createElement('div');
        toast.className = `matka-toast ${type}`;
        const icon = type === 'success' ? 'fa-circle-check' : (type === 'error' ? 'fa-triangle-exclamation' : 'fa-circle-info');
        toast.innerHTML = `<i class="fa-solid ${icon}"></i> <span></span>`;
        toast.querySelector('span').textContent = message;
        container.appendChild(toast);

        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateY(10px)';
            toast.style.transition = 'all 0.25s ease';
            setTimeout(() => toast.remove(), 250);
        }, 3500);
    };

    function createMarketCardHTML(market) {
        const marketKey = encodeURIComponent(market.name).replace(/'/g, '%27');
        const status = getMarketRuleStatus(market);
        const rawStatus = (market.status || 'running').toLowerCase();
        const isClosed = rawStatus === 'closed' || rawStatus === 'settled' || status.state === "CLOSED";
        const isSettled = rawStatus === 'settled';
        const displayResult = (market.result || '***-**-***').replace(/_/g, '-');

        let badgeText = "OPEN";
        let badgeClass = "running";

        if (isSettled) {
            badgeText = "SETTLED";
            badgeClass = "closed";
        } else if (rawStatus === 'closed' || status.state === "CLOSED") {
            badgeText = "CLOSED";
            badgeClass = "closed";
        } else if (status.state === "ONLY_CLOSE") {
            badgeText = "CLOSE ONLY";
            badgeClass = "only-close";
        }

        return `
            <article class="market-card ${isClosed ? 'is-closed' : 'is-open'}">
                <div class="market-card-top-row">
                    <h3 class="market-name">${escapeHtml(market.name)}</h3>
                    <span class="badge-status ${badgeClass}">
                        <i class="fa-solid fa-circle" style="font-size:7px;"></i> ${badgeText}
                    </span>
                </div>

                <div class="market-card-mid-row">
                    <div class="market-result-action">
                        <div class="market-result-wrap">
                            <div class="market-result" title="Declared Market Result">${escapeHtml(displayResult)}</div>
                            <div class="market-schedule" aria-label="Market schedule">
                                <div><span>Open</span><strong>${escapeHtml(market.openTime)}</strong></div>
                                <div><span>Close</span><strong>${escapeHtml(market.closeTime)}</strong></div>
                            </div>
                        </div>
                        <button type="button" class="btn-play" 
                                title="${isClosed ? 'Market Closed' : 'Place Entry'}" 
                                ${isClosed ? 'disabled' : `onclick="openMarketGamesModal(decodeURIComponent('${marketKey}'))"`}>
                            <i class="fa-solid ${isClosed ? 'fa-lock' : 'fa-play'}"></i> ${isClosed ? 'Closed' : (window.isUserLoggedIn() ? 'Play Now' : 'Play')}
                        </button>
                    </div>
                </div>

                <div class="market-card-bottom">
                    <div class="action-buttons">
                        ${['JODI', 'PANEL'].map(type => {
                            const available = (market[type.toLowerCase() + '_chart_url'] || '').trim().startsWith('https://');
                            const label = type === 'JODI' ? 'Jodi chart' : 'Panel chart';
                            return `<button type="button" class="btn-chart" aria-label="${escapeHtml(market.name)} ${label}" title="${available ? label : label + ' unavailable'}" ${available ? `onclick="openFullScreenChart(decodeURIComponent('${marketKey}'), '${type}')"` : 'disabled'}><i class="fa-solid fa-chart-line" aria-hidden="true"></i> ${label}</button>`;
                        }).join('')}

                    </div>
                </div>
            </article>
        `;
    }

    function replaceMarkupIfChanged(container, markup) {
        if (renderedMarkup.get(container) === markup) return;
        container.innerHTML = markup;
        renderedMarkup.set(container, markup);
    }

    function renderMarketLoadState() {
        const button = document.getElementById('marketRefreshButton');
        const notice = document.getElementById('marketLoadNotice');
        if (button) {
            button.disabled = marketLoadPending;
            button.querySelector('span').textContent = marketLoadPending ? 'Refreshing...' : marketLoadError ? 'Retry' : 'Refresh';
        }
        if (notice) {
            notice.hidden = !marketLoadError;
            notice.textContent = marketsLoaded
                ? 'Could not refresh. Showing the last loaded results. Tap Retry to try again.'
                : 'Markets could not be loaded. Check your connection and tap Retry.';
        }
    }

    function renderAllMarkets() {
        const container = document.getElementById('marketsContainer');
        if (!container) return;
        container.setAttribute('aria-busy', String(marketLoadPending));
        const summary = document.getElementById('marketListSummary');
        if (!marketsLoaded) {
            if (summary) summary.textContent = marketLoadError ? 'Schedules and results unavailable' : 'Loading schedules and results...';
            replaceMarkupIfChanged(container, marketLoadError ? '' : '<div class="market-loading" role="status"><i class="fa-regular fa-clock" aria-hidden="true"></i><span>Loading markets...</span></div>');
            return;
        }
        const allMarkets = [...appState.dayMarkets, ...appState.nightMarkets];
        const filtered = allMarkets.filter(market => !currentMarketSearchQuery ||
            market.name.toLowerCase().includes(currentMarketSearchQuery) ||
            (market.result || '').toLowerCase().includes(currentMarketSearchQuery));
        if (summary) summary.textContent = currentMarketSearchQuery
            ? filtered.length + ' of ' + allMarkets.length + ' markets'
            : allMarkets.length + (allMarkets.length === 1 ? ' market' : ' markets') + ' / Schedules & results';
        replaceMarkupIfChanged(container, filtered.length
            ? filtered.map(createMarketCardHTML).join('')
            : '<p class="markets-empty" role="status">' + (currentMarketSearchQuery
                ? 'No markets match your search. Try another name or result.'
                : 'No markets available right now.') + '</p>');
    }

    function renderChartsList() {
        const container = document.getElementById('pannaChartsListContainer');
        if (!container) return;

        const allMarkets = [...appState.dayMarkets, ...appState.nightMarkets];
        const signature = JSON.stringify(allMarkets.map(m => [m.name, m.panel_chart_url || m.panelChartUrl, m.jodi_chart_url || m.jodiChartUrl]));
        if (signature === renderedChartsSignature) return;
        renderedChartsSignature = signature;
        container.replaceChildren(...allMarkets.map(m => {
            const row = document.createElement('div');
            row.className = 'chart-directory-row'; row.dataset.market = m.name.toLowerCase();
            const name = document.createElement('strong'); name.textContent = m.name;
            const actions = document.createElement('div'); actions.className = 'chart-directory-actions';
            for (const type of ['PANEL', 'JODI']) {
                const button = document.createElement('button'); button.type = 'button';
                button.textContent = type === 'PANEL' ? 'Panel' : 'Jodi';
                button.setAttribute('aria-label', m.name + ' ' + button.textContent + ' chart');
                const key = type.toLowerCase();
                const url = m[key + '_chart_url'] || m[key + 'ChartUrl'] || '';
                button.disabled = !url.startsWith('https://');
                button.title = button.disabled ? 'Chart unavailable' : button.getAttribute('aria-label');
                button.addEventListener('click', () => window.openFullScreenChart(m.name, type));
                actions.append(button);
            }
            row.append(name, actions); return row;
        }));
        const search = document.getElementById('chartDirectorySearch');
        const filter = () => {
            const query = (search?.value || '').trim().toLowerCase(); let visible = 0;
            [...container.children].forEach(row => { row.hidden = !row.dataset.market.includes(query); if (!row.hidden) visible++; });
            document.getElementById('chartDirectoryEmpty').hidden = visible > 0;
        };
        if (search) search.oninput = filter;
        filter();
    }

    // Dynamic Active Menu Pointer Highlighter
    window.setActiveMenuItem = function(itemId) {
        document.querySelectorAll('.menu-item-row').forEach(row => {
            row.classList.remove('active');
            const pointer = row.querySelector('.menu-pointer-badge');
            if (pointer) pointer.remove();
        });

        const target = document.getElementById(itemId);
        if (target) {
            target.classList.add('active');
        }
    };

    // Helper function to update Header Title and Active Mobile Nav Tab
    window.setPageHeaderTitle = function(titleText, activeTabId = '') {
        const logoEl = document.getElementById('headerBrandLogo');
        const titleEl = document.getElementById('headerPageTitle');

        if (!titleText || titleText === 'Home') {
            if (logoEl) logoEl.style.display = 'flex';
            if (titleEl) titleEl.style.display = 'none';
        } else {
            if (logoEl) logoEl.style.display = 'none';
            if (titleEl) {
                titleEl.textContent = titleText;
                titleEl.style.display = 'block';
            }
        }

        if (activeTabId) {
            const button = document.getElementById(activeTabId);
            if (button) setBottomNavActive(button.dataset.navKey);
        } else if (!titleText) {
            setBottomNavActive(window.location.pathname.replace(/\/$/, '') === '/play' ? 'play' : 'home');
        }
    };

    window.closeAllModals = function() {
        document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
        if (!window.isUserLoggedIn() && window.appSessionReady) window.openAuthModal('LOGIN');
        document.body.classList.remove('market-modal-open');
        setPageHeaderTitle('');
        if (typeof setActiveMenuItem === 'function') setActiveMenuItem('menuItemHome');
        if (typeof closeSidebar === 'function') closeSidebar();
    };

    // Sidebar Drawer Handlers
    window.openSidebar = function() {
        if (typeof window.applyPromotionsVisibility === 'function') {
            window.applyPromotionsVisibility();
        }
        const sidebar = document.getElementById('sidebarOverlay');
        if (sidebar) sidebar.classList.add('active');
        refreshSidebarSupport();
    };

    window.closeSidebar = function() {
        const sidebar = document.getElementById('sidebarOverlay');
        if (sidebar) sidebar.classList.remove('active');
    };

    // Modal Handlers for All Pages
    window.openWalletModal = function() {
        if (!window.requireAuth('Please login or register to view your wallet!')) return;
        closeSidebar();
        document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
        setPageHeaderTitle('Wallet', 'tabWallet');
        renderWallet();
        document.getElementById('walletModalOverlay').classList.add('active');
    };
    window.closeWalletModal = function() {
        document.getElementById('walletModalOverlay').classList.remove('active');
        setPageHeaderTitle('');
    };

    // --------------------------------------------------------------------------
    // WALLET SUB-PAGES ENGINE (Add Fund, Withdraw, History & Bank Details)
    // --------------------------------------------------------------------------

    // --------------------------------------------------------------------------
    // 1. ADVANCED MULTI-STEP DEPOSIT ENGINE (CARLO 567)
    // --------------------------------------------------------------------------
    const depositState = {
        currentStep: 1,
        amount: 500,
        minDeposit: 100,
        maxDeposit: 500000,
        reqCode: '',
        timerInterval: null,
        timerSeconds: 600,
        screenshotFile: null,
        receiptReady: false,
        qrConfig: {
            qr_url: '',
            upi_id: '',
            account_holder: '',
            admin_whatsapp: ''
        }
    };

    function generateDepositReqCode() {
        const rand = Math.random().toString(36).substring(2, 10).toUpperCase();
        return 'REQ' + rand;
    }

    function formatTimeRemaining(seconds) {
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }

    let depositOpenGeneration = 0;
    function renderDepositQr() {
        const image = document.getElementById('depositQrCodeImg');
        if (!image) return;
        const wrapper = image.closest('.dep-qr-wrapper');
        const status = document.getElementById('depositQrStatus');
        if (depositState.configReady && depositState.qrConfig?.qr_url) {
            try {
                const existing = new URL(depositState.qrConfig.qr_url, location.origin + '/');
                depositState.qrConfig.fetchedAt ||= Date.now();
                existing.searchParams.set('_qr', String(depositState.qrConfig.revision || depositState.qrConfig.updated_at || '') + '-' + String(depositState.qrConfig.fetchedAt));
                if (image.src === existing.href && image.complete && image.naturalWidth > 0) {
                    image.hidden = false;
                    if (wrapper) wrapper.hidden = false;
                    if (status) status.hidden = true;
                    return;
                }
            } catch {}
        }
        image.onload = image.onerror = null;
        image.hidden = true;
        image.removeAttribute('src');
        if (wrapper) wrapper.hidden = true;
        if (status) { status.hidden = false; status.textContent = depositState.configReady ? 'QR unavailable. Please use the configured UPI option or contact support.' : 'Payment details unavailable. Reopen Add Money or reconnect to retry.'; }
        if (!depositState.configReady || !depositState.qrConfig?.qr_url) return;
        let url;
        try {
            url = new URL(depositState.qrConfig.qr_url, location.origin + '/');
            if (url.protocol !== 'https:' && !(url.origin === location.origin && url.protocol === 'http:')) return;
            url.searchParams.set('_qr', String(depositState.qrConfig.revision || depositState.qrConfig.updated_at || '') + '-' + String(depositState.qrConfig.fetchedAt));
        } catch { return; }
        if (status) status.textContent = 'Loading admin QR...';
        const requestedUrl = url.href;
        image.onload = () => {
            if (image.src !== requestedUrl) return;
            image.hidden = false;
            if (wrapper) wrapper.hidden = false;
            if (status) status.hidden = true;
        };
        image.onerror = () => {
            if (image.src !== requestedUrl) return;
            image.hidden = true;
            if (wrapper) wrapper.hidden = true;
            if (status) { status.hidden = false; status.textContent = 'Admin QR could not load. Retry or use the configured UPI option.'; }
        };
        image.src = requestedUrl;
    }

    let depositRefreshPending = false;
    async function refreshActiveDepositQr() {
        const page = document.getElementById('addFundModalOverlay');
        if (document.hidden || depositRefreshPending || !page?.classList.contains('active') || depositState.currentStep !== 2) return;
        depositRefreshPending = true;
        const generation = depositOpenGeneration;
        try {
            const response = await fetch('/api/admin_qr.php', {cache:'no-store',signal:AbortSignal.timeout(10000)});
            const body = await response.json();
            if (!response.ok || body.status !== 'success' || !body.data) throw new Error('Unable to refresh payment details.');
            if (generation !== depositOpenGeneration || !page.classList.contains('active') || depositState.currentStep !== 2) return;
            depositState.qrConfig = {...body.data, fetchedAt:Date.now()};
            depositState.configReady = Boolean(body.data.upi_id || body.data.qr_url);
            renderDepositQr();
            const upi = String(body.data.upi_id || '').trim();
            document.getElementById('depositUpiIdDisplay').textContent = upi || 'UPI ID unavailable';
            document.getElementById('copyUpiBtn').disabled = !upi;
            syncDepositUpiLinks();
        } catch {
            if (generation === depositOpenGeneration) {
                depositState.configReady = false;
                syncDepositUpiLinks();
                const copy = document.getElementById('copyUpiBtn');
                if (copy) copy.disabled = true;
                renderDepositQr();
            }
        } finally { depositRefreshPending = false; }
    }
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshActiveDepositQr(); });
    window.addEventListener('online', refreshActiveDepositQr);
    setInterval(refreshActiveDepositQr, 30000);

    window.openAddFundModal = async function() {
        if (!window.requireAuth('Please login or register to deposit funds!')) return;
        const generation = ++depositOpenGeneration;
        document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
        setPageHeaderTitle('Add Money');
        renderWallet();

        depositState.reqCode = generateDepositReqCode();
        depositState.screenshotFile = null;
        document.getElementById('depQrAccordionCard')?.classList.add('active');
        const qrPanel = document.getElementById('depQrAccordionPanel');
        if (qrPanel) qrPanel.hidden = false;
        if (depositState.timerInterval) {
            clearInterval(depositState.timerInterval);
            depositState.timerInterval = null;
        }

        depositState.configReady = false;
        depositState.receiptReady = false;
        depositState.qrConfig = {qr_url:'', upi_id:'', account_holder:'', admin_whatsapp:''};
        const submissionError = document.getElementById('depSubmissionError');
        if (submissionError) submissionError.hidden = true;
        renderDepositQr();
        goToDepositStep(1);
        document.getElementById('addFundModalOverlay').classList.add('active');
        const continueButton = document.getElementById('depStep1ContinueBtn');
        if (continueButton) { continueButton.disabled = true; continueButton.textContent = 'Loading payment details…'; }
        try {
            const [qrResponse, rulesResponse] = await Promise.all([
                fetch('/api/admin_qr.php', {cache:'no-store', signal:AbortSignal.timeout(15000)}),
                fetch('/api/terms_rules.php', {cache:'no-store', signal:AbortSignal.timeout(15000)})
            ]);
            const [qr, rules] = await Promise.all([qrResponse.json(), rulesResponse.json()]);
            if (generation !== depositOpenGeneration || !document.getElementById('addFundModalOverlay').classList.contains('active')) return;
            if (!qrResponse.ok || !rulesResponse.ok || qr.status !== 'success' || !qr.data || !rules.rules || !Number.isFinite(Number(rules.rules.autoDep))) throw new Error('Payment settings are unavailable. Reopen Add Money to retry.');
            if (!qr.data.upi_id && !qr.data.qr_url) throw new Error('Payment details are not configured. Please contact support.');
            depositState.qrConfig = {...qr.data, fetchedAt:Date.now()};
            depositState.minDeposit = Number(rules.rules.autoDep);
            depositState.configReady = true;
        } catch (e) {
            window.uiNotice(e.message || 'Unable to load payment details. Please retry.', 'error');
        }
        if (continueButton) { continueButton.textContent = depositState.configReady ? 'Add Money' : 'Payment details unavailable'; }

        if (generation !== depositOpenGeneration || !document.getElementById('addFundModalOverlay').classList.contains('active')) return;
        renderDepositQr();

        const minMaxLimitsEl = document.getElementById('depMinMaxLimitsText');
        if (minMaxLimitsEl) {
            minMaxLimitsEl.textContent = `Min ₹${depositState.minDeposit.toLocaleString('en-IN')} • Max ₹${depositState.maxDeposit.toLocaleString('en-IN')}`;
        }

        // Clear UTR and screenshot
        const utrEl = document.getElementById('utrInput');
        if (utrEl) utrEl.value = '';
        removeDepositScreenshot();

        // Switch to Step 1
        goToDepositStep(1);
        updateDepositAmountUI(0);
        if (continueButton) continueButton.disabled = !depositState.configReady || depositState.amount < depositState.minDeposit;

        document.getElementById('addFundModalOverlay').classList.add('active');
    };

    window.closeAddFundModal = function() {
        depositOpenGeneration++;
        removeDepositScreenshot();
        if (depositState.timerInterval) {
            clearInterval(depositState.timerInterval);
            depositState.timerInterval = null;
        }
        const overlay = document.getElementById('addFundModalOverlay');
        if (overlay) overlay.classList.remove('active');
        if (!document.querySelector('.modal-overlay.active')) setPageHeaderTitle('');
    };

    function updateDepositAmountUI(amount) {
        const numericAmount = Number(amount);
        depositState.amount = Number.isFinite(numericAmount) ? Math.max(0, Math.round(numericAmount * 100) / 100) : 0;

        const displayEl = document.getElementById('depDisplayAmount');
        const inputEl = document.getElementById('depositAmountInput');
        const btnAmountText = document.getElementById('depBtnAmountText');
        const validationMsg = document.getElementById('depAmountValidationMsg');
        const continueBtn = document.getElementById('depStep1ContinueBtn');

        if (displayEl) displayEl.textContent = depositState.amount.toLocaleString('en-IN');
        if (inputEl) { inputEl.value = depositState.amount; inputEl.min = String(depositState.minDeposit); }
        document.querySelector('#depositStep1 .dep-amount-hero-card')?.classList.toggle('is-empty', depositState.amount === 0);
        if (btnAmountText) btnAmountText.textContent = depositState.amount.toLocaleString('en-IN');

        // Update chips active state
        document.querySelectorAll('.dep-chip-btn').forEach(btn => {
            const chipAmt = parseInt(btn.textContent.replace(/[^0-9]/g, ''), 10);
            btn.classList.toggle('active', chipAmt === depositState.amount);
        });

        // Validation
        if (depositState.amount < depositState.minDeposit) {
            if (continueBtn) continueBtn.disabled = true;
            if (validationMsg) {
                validationMsg.innerHTML = `<i class="fa-solid fa-circle-exclamation" style="color:#DC2626;"></i> <span style="color:#DC2626;">Min ₹${depositState.minDeposit.toLocaleString('en-IN')}</span>`;
            }
        } else if (depositState.amount > depositState.maxDeposit) {
            if (continueBtn) continueBtn.disabled = true;
            if (validationMsg) {
                validationMsg.innerHTML = `<i class="fa-solid fa-circle-exclamation" style="color:#DC2626;"></i> <span style="color:#DC2626;">Max ₹${depositState.maxDeposit.toLocaleString('en-IN')}</span>`;
            }
        } else {
            if (continueBtn) continueBtn.disabled = !depositState.configReady;
            if (validationMsg) {
                validationMsg.innerHTML = `<i class="fa-solid fa-circle-check" style="color:#10B981;"></i> <span style="color:#10B981;">Valid amount</span>`;
            }
        }
    }

    window.setDepositAmount = function(amount) {
        updateDepositAmountUI(amount);
    };

    window.depKeypadPress = function(digit) {
        let currentStr = String(depositState.amount || 0);
        if (currentStr === '0') currentStr = '';
        if (currentStr.length >= 6) return; // Prevent unreasonable digits
        currentStr += digit;
        updateDepositAmountUI(Number(currentStr) || 0);
    };

    window.depKeypadBackspace = function() {
        let currentStr = String(depositState.amount || 0);
        if (currentStr.length <= 1) {
            updateDepositAmountUI(0);
        } else {
            currentStr = currentStr.slice(0, -1);
            updateDepositAmountUI(Number(currentStr) || 0);
        }
    };

    window.handleDepositAmountInputChange = function(event) {
        const val = Number(event.target.value) || 0;
        updateDepositAmountUI(val);
    };

    window.focusDepositAmountInput = function() {
        const input = document.getElementById('depositAmountInput');
        if (input) input.focus();
    };

    window.goToDepositStep = function(step) {
        if (step > 1 && !depositState.configReady && !(step === 3 && depositState.receiptReady)) { window.uiNotice("Payment details are unavailable. Reopen Add Money to retry.", "error"); return; }
        if (step === 2) {
            if (!Number.isFinite(depositState.amount) || depositState.amount < depositState.minDeposit || depositState.amount > depositState.maxDeposit) {
                if (typeof window.showMatkaToast === 'function') {
                    window.showMatkaToast('Enter an amount within the deposit limits shown above.', 'warning');
                } else {
                    window.uiNotice('Enter an amount within the deposit limits shown above.', 'warning');
                }
                return;
            }

            // Sync step 2 texts
            const step2Amt = document.getElementById('depStep2Amount');
            const step2Req = document.getElementById('depStep2ReqCode');
            const instrAmt = document.getElementById('depInstructionsAmount');
            if (step2Amt) step2Amt.textContent = depositState.amount.toFixed(2);
            document.getElementById('depQrAccordionCard')?.classList.add('active');
            const qrPanel = document.getElementById('depQrAccordionPanel');
            if (qrPanel) qrPanel.hidden = false;
            if (step2Req) step2Req.textContent = depositState.reqCode;
            if (instrAmt) instrAmt.textContent = depositState.amount.toLocaleString('en-IN');

            const hasAppUpi = /^[^\s@]+@[^\s@]+$/.test(String(depositState.qrConfig?.upi_id || '').trim());
            const upiDisplay = document.getElementById('depositUpiIdDisplay');
            if (upiDisplay) upiDisplay.textContent = hasAppUpi ? depositState.qrConfig.upi_id.trim() : 'UPI ID unavailable';
            const copyUpi = document.getElementById('copyUpiBtn');
            if (copyUpi) copyUpi.disabled = !hasAppUpi;

            syncDepositUpiLinks();

            renderDepositQr();

            depositState.receiptReady = true;
            startDepositTimer(600);
        } else if (step === 3) {
            const step3Amt = document.getElementById('depStep3Amount');
            const step3Req = document.getElementById('depStep3ReqCode');
            if (step3Amt) step3Amt.textContent = depositState.amount.toFixed(2);
            if (step3Req) step3Req.textContent = depositState.reqCode;
        }

        if (step !== 2 && depositState.timerInterval) {
            clearInterval(depositState.timerInterval);
            depositState.timerInterval = null;
        }
        depositState.currentStep = step;
        ['depositStep1', 'depositStep2', 'depositStep3'].forEach((id, idx) => {
            const el = document.getElementById(id);
            if (el) {
                if (idx + 1 === step) {
                    el.style.display = 'block';
                    el.classList.add('active');
                } else {
                    el.style.display = 'none';
                    el.classList.remove('active');
                }
            }
        });
    };

    function startDepositTimer(seconds) {
        if (depositState.timerInterval) clearInterval(depositState.timerInterval);
        depositState.timerSeconds = seconds;
        const timerEl = document.getElementById('depCountdownTimer');
        if (timerEl) timerEl.textContent = formatTimeRemaining(depositState.timerSeconds);

        depositState.timerInterval = setInterval(() => {
            depositState.timerSeconds--;
            if (timerEl) timerEl.textContent = formatTimeRemaining(Math.max(0, depositState.timerSeconds));
            if (depositState.timerSeconds <= 0) {
                clearInterval(depositState.timerInterval);
                depositState.timerInterval = null;
                if (timerEl) timerEl.textContent = 'Check status';
                window.uiNotice('Check your payment app history. If already paid, submit the receipt reference here. Do not pay again for the same transfer.', 'warning');
            }
        }, 1000);
    }

    function buildDepositUpiLink(app) {
        if (!depositState.configReady) throw new Error('Payment details are unavailable. Reopen Add Money to retry.');
        if (depositState.qrConfig?.direct_upi_enabled !== true) throw new Error('Direct payments are disabled. Please contact support.');
        const upiId=String(depositState.qrConfig?.upi_id || '').trim();
        if (!/^[^\s@]+@[^\s@]+$/.test(upiId)) throw new Error('Direct UPI payments are unavailable. Please contact support.');
        if (!Number.isFinite(depositState.amount) || depositState.amount < depositState.minDeposit || depositState.amount > depositState.maxDeposit) throw new Error('Enter a valid deposit amount first.');
        const req=String(depositState.reqCode || '');
        if (!/^[A-Z0-9-]{6,80}$/i.test(req)) throw new Error('Payment reference is unavailable. Reopen Add Money before starting a payment.');
        const params=new URLSearchParams({pa:upiId,pn:depositState.qrConfig.account_holder || window.ownerBrandName || 'Account holder',
            am:depositState.amount.toFixed(2),cu:'INR',tn:req,tr:req});
        const merchantCode = String(depositState.qrConfig.merchant_code || '');
        if (merchantCode && (!/^[0-9]{4}$/.test(merchantCode) || merchantCode === '0000')) throw new Error('Merchant payment details need review. Please contact support.');
        if (merchantCode) params.set('mc', merchantCode);
        const packages={phonepe:'com.phonepe.app',gpay:'com.google.android.apps.nbu.paisa.user'};
        if (packages[app] && /Android/i.test(navigator.userAgent)) {
            return 'intent://pay?'+params+'#Intent;scheme=upi;package='+packages[app]+';end';
        }
        if (app === 'gpay' && (/iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))) {
            return 'gpay://upi/pay?'+params;
        }
        return 'upi://pay?'+params;
    }

    function syncDepositUpiLinks() {
        let available = false;
        for (const [id, app] of [['depPhonePeLink','phonepe'],['depGPayLink','gpay'],['depAnyUpiLink','any']]) {
            const link = document.getElementById(id);
            if (!link) continue;
            try { link.href = buildDepositUpiLink(app); available = true; link.setAttribute('aria-disabled', 'false'); }
            catch { link.removeAttribute('href'); link.setAttribute('aria-disabled', 'true'); }
        }
        const options = document.getElementById('depDirectUpiOptions');
        if (options) options.hidden = !available;
        const status = document.getElementById('depDirectUpiStatus');
        if (status) status.hidden = available;
    }

    window.handleDirectUpiClick = function(event, app) {
        event?.preventDefault();
        try {
            const target=buildDepositUpiLink(app);
            if (event?.currentTarget) event.currentTarget.href=target;
            // One user gesture, one handoff. Returning from a payment app must
            // not trigger a delayed second launch or imply a successful payment.
            window.location.assign(target);
        } catch (error) { window.uiNotice(error.message, 'error'); }
    };

    window.openUpiAppIntent = function(app) {
        handleDirectUpiClick(null, app);
    };

    window.copyDepositUpi = function() {
        if (!depositState.configReady || !/^[^\s@]+@[^\s@]+$/.test(String(depositState.qrConfig?.upi_id || '').trim())) {
            window.uiNotice('Current UPI details are unavailable. Reopen Add Money to retry.', 'error'); return;
        }
        const upiEl = document.getElementById('depositUpiIdDisplay');
        const upiId = upiEl ? upiEl.textContent.trim() : (depositState.qrConfig.upi_id || '');
        const showSuccess = () => {
            if (typeof window.showMatkaToast === 'function') {
                window.showMatkaToast('UPI ID copied: ' + upiId, 'success');
            } else {
                window.uiNotice('✅ UPI ID copied to clipboard: ' + upiId);
            }
        };

        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(upiId).then(showSuccess).catch(() => {
                prompt('Copy UPI ID:', upiId);
            });
        } else {
            prompt('Copy UPI ID:', upiId);
        }
    };

    window.validateUtrInput = function() {
        const input = document.getElementById('utrInput');
        if (!input) return;
        input.value = input.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    };

    window.handleDepositScreenshotSelected = function(event) {
        const file = event.target?.files?.[0];
        if (!file) return;

        if (file.size > 5 * 1024 * 1024) {
            if (typeof window.showMatkaToast === 'function') {
                window.showMatkaToast('Screenshot exceeds maximum size of 5MB', 'error');
            } else {
                window.uiNotice('⚠️ Screenshot file exceeds maximum size limit of 5MB.');
            }
            event.target.value = '';
            return;
        }

        const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
        if (!validTypes.includes(file.type)) {
            if (typeof window.showMatkaToast === 'function') {
                window.showMatkaToast('Invalid format. Allowed: JPG, PNG, WEBP', 'error');
            } else {
                window.uiNotice('⚠️ Invalid image format. Please select JPG, PNG, or WEBP.');
            }
            event.target.value = '';
            return;
        }

        depositState.screenshotFile = file;

        if (depositState.screenshotPreviewUrl) URL.revokeObjectURL(depositState.screenshotPreviewUrl);
        depositState.screenshotPreviewUrl = URL.createObjectURL(file);
            const previewImg = document.getElementById('depScreenshotPreviewImg');
            const previewCard = document.getElementById('depScreenshotPreviewCard');
            const dropzone = document.getElementById('depScreenshotDropzone');
            const nameEl = document.getElementById('depScreenshotFileName');
            const sizeEl = document.getElementById('depScreenshotFileSize');

            if (previewImg) previewImg.src = depositState.screenshotPreviewUrl;
            if (nameEl) nameEl.textContent = file.name;
            if (sizeEl) sizeEl.textContent = (file.size / 1024).toFixed(0) + ' KB';

            if (dropzone) dropzone.style.display = 'none';
            if (previewCard) previewCard.style.display = 'flex';
    };

    window.removeDepositScreenshot = function() {
        if (depositState.screenshotPreviewUrl) URL.revokeObjectURL(depositState.screenshotPreviewUrl);
        depositState.screenshotPreviewUrl = null;
        depositState.screenshotFile = null;
        document.getElementById('depScreenshotPreviewImg')?.removeAttribute('src');
        const fileInput = document.getElementById('depositScreenshotInput');
        if (fileInput) fileInput.value = '';
        const previewCard = document.getElementById('depScreenshotPreviewCard');
        const dropzone = document.getElementById('depScreenshotDropzone');
        if (previewCard) previewCard.style.display = 'none';
        if (dropzone) dropzone.style.display = 'flex';
    };

    window.handleDepositSubmit = async function() {
        const errorPanel = document.getElementById('depSubmissionError');
        const reportError = message => {
            const errorText = document.getElementById('depSubmissionErrorText');
            if (errorText) errorText.textContent = message;
            if (errorPanel) errorPanel.hidden = false;
            window.uiNotice(message, 'error');
        };
        if (!depositState.configReady && !depositState.receiptReady) { reportError('Load payment details before submitting.'); return; }
        if (!window.requireAuth('Please login or register to deposit funds!')) return;
        if (isCurrentUserBlocked()) {
            window.uiNotice('❌ Your account has been suspended by Admin. You cannot deposit funds.');
            return;
        }

        const amount = depositState.amount;
        if (!Number.isFinite(amount) || amount < depositState.minDeposit || amount > depositState.maxDeposit) {
            window.uiNotice('Enter an amount within the deposit limits shown above.', 'warning');
            goToDepositStep(1);
            return;
        }

        const utrInput = document.getElementById('utrInput');
        const utr = utrInput ? utrInput.value.trim().toUpperCase() : '';
        if (!/^[A-Z0-9]{6,35}$/.test(utr)) {
            window.uiNotice('⚠️ Please enter a valid alphanumeric UTR / Reference number (6-35 characters) from your payment receipt.');
            if (utrInput) utrInput.focus();
            return;
        }

        const submitBtn = document.getElementById('depSubmitVerificationBtn');
        if (submitBtn?.disabled) return;
        if (errorPanel) errorPanel.hidden = true;
        const originalBtnHtml = submitBtn ? submitBtn.innerHTML : '';
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Submitting verification...';
        }

        try {
            const formData = new FormData();
            formData.append('mode', 'QR');
            formData.append('amount', amount);
            formData.append('utr', utr);
            if (depositState.screenshotFile) {
                formData.append('screenshot', depositState.screenshotFile);
            }

            const res = await fetch('/api/add_fund.php', {
                method: 'POST',
                body: formData,
                credentials: 'same-origin',
                signal: AbortSignal.timeout(20000)
            });
            const data = await res.json().catch(() => null);
            if (!res.ok || data?.status !== 'success') {
                const messages = {
                    401: 'Your session has expired. Sign in again, then check request history before resubmitting this receipt.',
                    409: 'This receipt reference has already been submitted. Check request history or contact support. Do not pay again.',
                    413: 'The screenshot is too large. Choose a PNG, JPEG or WebP image under 5 MB, or submit without the optional screenshot.',
                    429: 'Too many requests. Please wait before checking request history and trying again. Do not make another payment.',
                    500: 'The server could not confirm submission. Check request history before trying again. Do not pay again.',
                    502: 'The server could not confirm submission. Check request history before trying again. Do not pay again.',
                    503: 'Payment verification is temporarily unavailable. Check request history before trying again. Do not pay again.',
                    504: 'The server could not confirm submission. Check request history before trying again. Do not pay again.'
                };
                reportError(messages[res.status] || (typeof data?.message === 'string' ? data.message : 'Unable to confirm submission. Check request history before trying again.'));
                return;
            }

            if (res.ok && data.status === 'success') {
                if (depositState.timerInterval) {
                    clearInterval(depositState.timerInterval);
                    depositState.timerInterval = null;
                }

                const now = new Date();
                const dateStr = now.toLocaleDateString('en-IN', { month: 'short', day: '2-digit', year: 'numeric' }) + ' • ' + now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
                const txnId = (data.data && data.data.req_code) ? data.data.req_code : (depositState.reqCode || utr);

                appState.transactions.unshift({
                    type: 'DEPOSIT',
                    title: 'UPI QR Deposit',
                    amount: amount,
                    status: 'PENDING',
                    txnId: txnId,
                    utr: utr,
                    date: dateStr,
                    screenshot: data.data?.screenshot_url || null
                });

                closeAddFundModal();

                // Open dedicated confirmation modal
                openDepositSuccessModal(data.data || {
                    amount: amount,
                    req_code: txnId,
                    utr: utr,
                    created_at: dateStr,
                    whatsapp_url: data.data?.whatsapp_url || null
                });

                // Sync across tabs
                try {
                    localStorage.setItem('matka_transactions_updated', Date.now().toString());
                    if (typeof window.BroadcastChannel !== 'undefined') {
                        const bc = new BroadcastChannel('matka_sync_channel');
                        bc.postMessage({ type: 'TRANSACTIONS_UPDATED', timestamp: Date.now() });
                        bc.close();
                    }
                } catch (e) {}

            }
        } catch (err) {
            reportError(err.name === 'TimeoutError' || err.name === 'AbortError' ? 'Confirmation timed out. Check your request history before submitting again. Do not pay again.' : 'Unable to confirm submission. Check your connection and request history before trying again. Do not pay again.');
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = originalBtnHtml;
            }
        }
    };

    window.openDepositSuccessModal = function(data) {
        document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
        setPageHeaderTitle('Deposit Confirmation');

        const amtEl = document.getElementById('depSuccessAmount');
        const reqEl = document.getElementById('depSuccessReqCode');
        const utrEl = document.getElementById('depSuccessUtr');
        const timeEl = document.getElementById('depSuccessTime');
        const waBtn = document.getElementById('depSuccessWhatsappBtn');

        if (amtEl) amtEl.textContent = '₹' + parseFloat(data.amount || 0).toFixed(2);
        if (reqEl) reqEl.textContent = data.req_code || '-';
        if (utrEl) utrEl.textContent = data.utr || '-';
        if (timeEl) {
            timeEl.textContent = data.created_at || (new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }));
        }
        const waWrap = document.getElementById('depSuccessWhatsappWrap');
        const waHint = document.getElementById('depSuccessWhatsappHint');

        let waUrl = data.whatsapp_url;
        if (!waUrl) {
            const rawWa = (depositState.qrConfig?.admin_whatsapp || '').replace(/\D/g, '');
            if (rawWa && rawWa.length >= 10) {
                const fullPhone = rawWa.length === 10 ? ('91' + rawWa) : rawWa;
                const utrVal = data.utr || (document.getElementById('utrInput')?.value.trim()) || '-';
                const msg = `New Deposit Request\n\nRequest ID: ${data.req_code || data.reqCode || '-'}\nAmount: ₹${parseFloat(data.amount || 0).toFixed(2)}\nUTR / Ref: ${utrVal}\nStatus: Pending Verification\n\nPlease verify and credit my wallet.`;
                waUrl = `https://wa.me/${fullPhone}?text=${encodeURIComponent(msg)}`;
            }
        }

        if (waBtn) {
            if (waUrl) {
                waBtn.href = waUrl;
                waBtn.hidden = false;
                waBtn.style.display = 'flex';
                if (waWrap) waWrap.style.display = 'block';
                if (waHint) waHint.style.display = 'block';
            } else {
                waBtn.removeAttribute('href');
                waBtn.hidden = true;
                waBtn.style.display = 'none';
                if (waWrap) waWrap.style.display = 'none';
                if (waHint) waHint.style.display = 'none';
            }
        }

        const overlay = document.getElementById('depositSuccessModalOverlay');
        if (overlay) overlay.classList.add('active');
    };

    window.closeDepositSuccessModal = function() {
        const overlay = document.getElementById('depositSuccessModalOverlay');
        if (overlay) overlay.classList.remove('active');
        if (!document.querySelector('.modal-overlay.active')) setPageHeaderTitle('');
    };

    window.goToDepositHistoryFromConfirmation = function() {
        closeDepositSuccessModal();
        currentHistoryFilter = 'DEPOSIT';
        openDepositWithdrawHistoryModal();
    };

    window.copyDepSuccessUtr = function() {
        const utrEl = document.getElementById('depSuccessUtr');
        if (!utrEl) return;
        const utr = utrEl.textContent.trim();
        if (utr && utr !== '-') {
            const onSuccess = () => {
                if (typeof window.showMatkaToast === 'function') {
                    window.showMatkaToast('UTR Number copied: ' + utr, 'success');
                } else {
                    window.uiNotice('✅ UTR Number copied to clipboard: ' + utr);
                }
            };
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(utr).then(onSuccess).catch(() => {
                    prompt('Copy UTR:', utr);
                });
            } else {
                prompt('Copy UTR:', utr);
            }
        }
    };

    // 2. WITHDRAW FUND MODAL HANDLERS (UPI & BANK TRANSFERS)
    let currentWithdrawMethod = 'UPI';

    window.switchWithdrawMethod = function(method) {
        currentWithdrawMethod = method;
        const upiBtn = document.getElementById('wtabUpi');
        const bankBtn = document.getElementById('wtabBank');
        const upiContainer = document.getElementById('withdrawUpiContainer');
        const bankContainer = document.getElementById('withdrawBankContainer');

        if (method === 'UPI') {
            if (upiBtn) {
                upiBtn.style.border = '1.5px solid #10B981';
                upiBtn.style.background = '#ECFDF5';
                upiBtn.style.color = '#065F46';
            }
            if (bankBtn) {
                bankBtn.style.border = '1.5px solid #CBD5E1';
                bankBtn.style.background = '#F8FAFC';
                bankBtn.style.color = '#64748B';
            }
            if (upiContainer) upiContainer.style.display = 'block';
            if (bankContainer) bankContainer.style.display = 'none';
        } else {
            if (bankBtn) {
                bankBtn.style.border = '1.5px solid #10B981';
                bankBtn.style.background = '#ECFDF5';
                bankBtn.style.color = '#065F46';
            }
            if (upiBtn) {
                upiBtn.style.border = '1.5px solid #CBD5E1';
                upiBtn.style.background = '#F8FAFC';
                upiBtn.style.color = '#64748B';
            }
            if (upiContainer) upiContainer.style.display = 'none';
            if (bankContainer) bankContainer.style.display = 'flex';
        }
    };

    window.openWithdrawFundModal = function() {
        if (!window.requireAuth('Please login or register to withdraw funds!')) return;
        if (isCurrentUserBlocked()) {
            window.uiNotice('❌ Your account has been BLOCKED / SUSPENDED by Admin! You cannot withdraw funds. Please contact support.');
            return;
        }

        document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
        setPageHeaderTitle('Withdraw Funds');
        renderWallet();

        // Pre-fill saved bank details / UPI ID if available
        const saved = localStorage.getItem('matka_bank_details');
        if (saved) {
            try {
                const b = JSON.parse(saved);
                const upiInp = document.getElementById('withdrawUpiInput');
                const bNameInp = document.getElementById('wBankNameInput');
                const bHolderInp = document.getElementById('wBankHolderInput');
                const bAccInp = document.getElementById('wBankAccInput');
                const bIfscInp = document.getElementById('wBankIfscInput');

                if (upiInp && b.upi_id) upiInp.value = b.upi_id;
                if (bNameInp && b.bank_name) bNameInp.value = b.bank_name;
                if (bHolderInp && b.account_holder) bHolderInp.value = b.account_holder;
                if (bAccInp && b.account_number) bAccInp.value = b.account_number;
                if (bIfscInp && b.ifsc_code) bIfscInp.value = b.ifsc_code;
            } catch(e) {}
        }

        window.switchWithdrawMethod('UPI');
        document.getElementById('withdrawFundModalOverlay').classList.add('active');
    };

    window.openWithdrawModal = function() {
        window.openWithdrawFundModal();
    };

    window.closeWithdrawFundModal = function() {
        const overlay = document.getElementById('withdrawFundModalOverlay');
        if (overlay) overlay.classList.remove('active');
        setPageHeaderTitle('');
    };

    window.setWithdrawAmount = function(amount) {
        const input = document.getElementById('withdrawAmountInput');
        if (input) input.value = amount;
        document.querySelectorAll('.amount-chip.purple-chip').forEach(chip => {
            if (chip.textContent.includes(amount.toString())) {
                chip.classList.add('active');
            } else {
                chip.classList.remove('active');
            }
        });
    };

    let isWithdrawSubmitting = false;
    window.handleWithdrawSubmit = async function() {
        if (isWithdrawSubmitting) return;

        if (!window.requireAuth('Please login or register to withdraw funds!')) return;
        if (isCurrentUserBlocked()) {
            window.uiNotice('❌ Your account has been BLOCKED / SUSPENDED by Admin! You cannot withdraw funds. Please contact support.');
            return;
        }

        const amountInput = document.getElementById('withdrawAmountInput');
        const amount = parseFloat(amountInput ? amountInput.value : 0);

        if (isNaN(amount) || amount < 500) {
            window.uiNotice('⚠️ Minimum withdrawal amount is ₹500!');
            if (amountInput) amountInput.focus();
            return;
        }

        if (amount > 500000) {
            window.uiNotice('⚠️ Maximum withdrawal amount is ₹5,00,000!');
            if (amountInput) amountInput.focus();
            return;
        }

        if (amount > appState.user.walletBalance) {
            window.uiNotice(`❌ Insufficient Wallet Balance! Your current balance is ₹${appState.user.walletBalance.toFixed(2)}.`);
            return;
        }

        let methodText = 'UPI Transfer';
        let destinationText = '';

        if (currentWithdrawMethod === 'UPI') {
            methodText = 'UPI Transfer';
            const upiInp = document.getElementById('withdrawUpiInput');
            const upi = upiInp ? upiInp.value.trim() : '';
            if (!upi || !upi.includes('@')) {
                window.uiNotice('⚠️ Please enter a valid UPI ID (e.g. mobile@upi)!');
                if (upiInp) upiInp.focus();
                return;
            }
            destinationText = `UPI: ${upi}`;
        } else {
            methodText = 'Bank Transfer';
            const bName = document.getElementById('wBankNameInput') ? document.getElementById('wBankNameInput').value.trim() : '';
            const bHolder = document.getElementById('wBankHolderInput') ? document.getElementById('wBankHolderInput').value.trim() : '';
            const bAcc = document.getElementById('wBankAccInput') ? document.getElementById('wBankAccInput').value.trim() : '';
            const bIfsc = document.getElementById('wBankIfscInput') ? document.getElementById('wBankIfscInput').value.trim() : '';

            if (!bName || !bAcc || !bIfsc) {
                window.uiNotice('⚠️ Please enter complete bank details (Bank Name, Account Number, and IFSC Code)!');
                return;
            }
            destinationText = `${bName} | Acc: ${bAcc} | IFSC: ${bIfsc}${bHolder ? ' (' + bHolder + ')' : ''}`;
        }

        const submitBtn = document.getElementById('withdrawSubmitBtn');
        const originalBtnHtml = submitBtn ? submitBtn.innerHTML : '<i class="fa-solid fa-paper-plane"></i> Submit withdrawal';

        try {
            isWithdrawSubmitting = true;
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Submitting...';
            }

            const res = await fetch('/api/withdraw_fund.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'same-origin',
                body: JSON.stringify({
                    amount: amount,
                    method: methodText,
                    bank_details: destinationText
                })
            });

            if (res.status === 401) {
                window.uiNotice('⚠️ Session expired or not logged in. Please login to submit a withdrawal.');
                if (typeof window.openLoginModal === 'function') {
                    window.openLoginModal();
                }
                return;
            }

            const data = await res.json().catch(() => null);

            if (res.ok && data && data.status === 'success') {
                if (data.new_balance !== undefined && !isNaN(parseFloat(data.new_balance))) {
                    appState.user.walletBalance = parseFloat(data.new_balance);
                } else {
                    appState.user.walletBalance = Math.max(0, appState.user.walletBalance - amount);
                }

                // Authoritative balance sync to localStorage
                try {
                    localStorage.setItem('matka_user_wallet', appState.user.walletBalance.toString());
                    const storedUser = localStorage.getItem('matka_logged_user');
                    if (storedUser) {
                        const uObj = JSON.parse(storedUser);
                        uObj.walletBalance = appState.user.walletBalance;
                        localStorage.setItem('matka_logged_user', JSON.stringify(uObj));
                    }
                } catch(e) {}

                renderWallet();

                const txnId = (data.data && data.data.req_code) ? data.data.req_code : ('WTH' + Math.floor(10000000 + Math.random() * 90000000));
                const now = new Date();
                const dateStr = now.toLocaleDateString('en-IN', { month: 'short', day: '2-digit', year: 'numeric' }) + ' • ' + now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });

                appState.transactions.unshift({
                    type: 'WITHDRAW',
                    title: `Payout (${methodText})`,
                    amount: amount,
                    status: 'PENDING',
                    txnId: txnId,
                    date: dateStr
                });

                if (amountInput) amountInput.value = '';

                window.uiNotice(`💳 Withdrawal Request of ₹${amount.toFixed(2)} Submitted Successfully!\nStatus: PENDING Admin Approval.\nRequest ID: ${txnId}`);
                closeWithdrawFundModal();
            } else {
                const errMsg = (data && data.message) ? data.message : 'Withdrawal request failed. Please check your balance and try again.';
                window.uiNotice('❌ ' + errMsg);
            }
        } catch (err) {
            window.uiNotice('❌ Network or server error while submitting withdrawal. Please try again.');
        } finally {
            isWithdrawSubmitting = false;
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = originalBtnHtml;
            }
        }
    };

    // 3. DEPOSIT & WITHDRAW HISTORY MODAL HANDLERS
    let currentHistoryFilter = 'ALL';
    window.openDepositWithdrawHistoryModal = async function() {
        document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
        setPageHeaderTitle('Transaction History');

        // Update active tab buttons
        document.querySelectorAll('.history-filter-btn').forEach(btn => btn.classList.remove('active'));
        if (currentHistoryFilter === 'ALL') document.getElementById('histFilterAll')?.classList.add('active');
        if (currentHistoryFilter === 'DEPOSIT') document.getElementById('histFilterDep')?.classList.add('active');
        if (currentHistoryFilter === 'WITHDRAW') document.getElementById('histFilterWth')?.classList.add('active');

        // Initial render with current cached data
        renderDepositWithdrawHistory(currentHistoryFilter);
        document.getElementById('depositWithdrawHistoryModalOverlay').classList.add('active');

        // Fetch authoritative server records
        try {
            const res = await fetch('/api/get_history.php?filter=ALL');
            if (res.ok) {
                const data = await res.json();
                if (data.status === 'success' && Array.isArray(data.data)) {
                    appState.transactions = data.data.map(item => {
                        const isDep = item.type === 'DEPOSIT';
                        return {
                            type: (item.type || 'DEPOSIT').toUpperCase(),
                            title: isDep ? (item.method || 'UPI QR Deposit') : 'Withdrawal Request',
                            amount: parseFloat(item.amount || 0),
                            status: (item.status || 'PENDING').toUpperCase(),
                            txnId: item.req_code || item.txn_id,
                            utr: item.utr_number || '',
                            adminNote: item.admin_note || '',
                            screenshot: item.screenshot_url || null,
                            date: item.created_at || ''
                        };
                    });
                    renderDepositWithdrawHistory(currentHistoryFilter);
                }
            }
        } catch (e) {
            console.log('Using local transaction state');
        }
    };

    window.closeDepositWithdrawHistoryModal = function() {
        const overlay = document.getElementById('depositWithdrawHistoryModalOverlay');
        if (overlay) overlay.classList.remove('active');
        if (!document.querySelector('.modal-overlay.active')) setPageHeaderTitle('');
    };

    window.filterHistory = function(filter) {
        currentHistoryFilter = filter;
        document.querySelectorAll('.history-filter-btn').forEach(btn => btn.classList.remove('active'));
        if (filter === 'ALL') document.getElementById('histFilterAll')?.classList.add('active');
        if (filter === 'DEPOSIT') document.getElementById('histFilterDep')?.classList.add('active');
        if (filter === 'WITHDRAW') document.getElementById('histFilterWth')?.classList.add('active');

        renderDepositWithdrawHistory(filter);
    };

    function renderDepositWithdrawHistory(filter = 'ALL') {
        const container = document.getElementById('depositWithdrawHistoryContainer');
        if (!container) return;

        let filteredList = appState.transactions;
        if (filter === 'DEPOSIT') filteredList = appState.transactions.filter(t => t.type === 'DEPOSIT');
        if (filter === 'WITHDRAW') filteredList = appState.transactions.filter(t => t.type === 'WITHDRAW');

        if (filteredList.length === 0) {
            container.innerHTML = `<div class="task-empty"><i class="fa-solid fa-receipt" aria-hidden="true"></i><strong>No ${filter === 'ALL' ? 'transactions' : filter === 'DEPOSIT' ? 'deposits' : 'withdrawals'} yet</strong><p>Your requests and their status will appear here.</p></div>`;
            return;
        }

        container.innerHTML = filteredList.map(item => {
            const isDeposit = item.type === 'DEPOSIT';
            const colorClass = isDeposit ? 'deposit' : 'withdraw';
            const amtPrefix = isDeposit ? '+' : '-';
            const amtColor = isDeposit ? '#10B981' : '#EF4444';
            const statusUpper = (item.status || 'PENDING').toUpperCase();

            let statusLabel = 'PENDING VERIFICATION';
            let statusPillClass = 'only-close';
            let statusIcon = 'fa-regular fa-clock';

            if (statusUpper === 'SUCCESS' || statusUpper === 'APPROVED') {
                statusLabel = 'APPROVED';
                statusPillClass = 'running';
                statusIcon = 'fa-solid fa-circle-check';
            } else if (statusUpper === 'REJECTED') {
                statusLabel = 'REJECTED';
                statusPillClass = 'closed';
                statusIcon = 'fa-solid fa-circle-xmark';
            }

            return `
                <div class="history-card-item ${colorClass}" style="background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 12px; padding: 12px 14px; margin-bottom: 10px;">
                    <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                        <div>
                            <strong style="font-size: 14px; color: #0F172A; font-weight: 800;">${escapeHtml(item.title)}</strong><br>
                            <span style="font-size: 11px; color: #64748B;">ID: <code>${escapeHtml(item.txnId || '')}</code> • ${escapeHtml(item.date || '')}</span>
                            
                            ${item.utr ? `
                                <div style="margin-top: 4px; font-size: 11px;">
                                    <span style="color: #64748B; font-weight: 600;">UTR:</span>
                                    <code style="background: #F1F5F9; border: 1px solid #CBD5E1; padding: 2px 6px; border-radius: 4px; font-weight: 700; color: #0F172A;">${escapeHtml(item.utr)}</code>
                                </div>
                            ` : ''}

                            ${item.screenshot ? `
                                <div style="margin-top: 4px;">
                                    <a href="${escapeHtml(item.screenshot)}" target="_blank" rel="noopener noreferrer" style="display: inline-flex; align-items: center; gap: 4px; font-size: 11px; color: #0284C7; text-decoration: none; font-weight: 700;">
                                        <i class="fa-solid fa-image"></i> View Screenshot Proof
                                    </a>
                                </div>
                            ` : ''}

                            <div style="margin-top: 6px;">
                                <span class="badge-tag ${statusPillClass}" style="font-size: 10px; font-weight: 800; padding: 3px 8px; border-radius: 6px;">
                                    <i class="${statusIcon}"></i> ${statusLabel}
                                </span>
                            </div>

                            ${(statusUpper === 'REJECTED' && item.adminNote) ? `
                                <div style="font-size: 11px; color: #DC2626; margin-top: 6px; font-style: italic; background: #FEF2F2; border: 1px solid #FECACA; padding: 4px 8px; border-radius: 6px;">
                                    <i class="fa-solid fa-circle-exclamation"></i> Reason: ${escapeHtml(item.adminNote)}
                                </div>
                            ` : ''}
                        </div>
                        <span style="color: ${amtColor}; font-weight: 900; font-size: 16px; white-space: nowrap;">
                            ${amtPrefix} ₹${item.amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                    </div>
                </div>
            `;
        }).join('');
    }

    // 4. ADD BANK DETAILS MODAL HANDLERS
    window.openAddBankDetailsModal = function() {
        if (!window.requireAuth('Log in to manage bank details.')) return;
        closeSidebar();
        const form = document.querySelector('#addBankDetailsModalOverlay form');
        const owner = String(appState.user.mobile || appState.user.phone).replace(/\D/g, '').slice(-10);
        if (form.dataset.owner !== owner) {
            form.reset();
            form.dataset.owner = owner;
            try {
                const saved = JSON.parse(localStorage.getItem('matka_bank_details') || 'null');
                if (saved && String(saved.phone || '').replace(/\D/g, '').slice(-10) === owner) {
                    const values = {bankNameInput: saved.bank, bankHolderName: saved.holder, bankAccNumInput: saved.accNum,
                        bankAccNumConfirm: saved.accNum, bankIfscInput: saved.ifsc, bankUpiInput: saved.upi === '-' ? '' : saved.upi};
                    for (const [id,value] of Object.entries(values)) document.getElementById(id).value = value || '';
                }
            } catch { /* Empty form remains usable if local data is unavailable. */ }
        }

        document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
        setPageHeaderTitle('Bank & UPI');
        document.getElementById('addBankDetailsModalOverlay').classList.add('active');
    };

    window.closeAddBankDetailsModal = function() {
        const overlay = document.getElementById('addBankDetailsModalOverlay');
        if (overlay) overlay.classList.remove('active');
        if (!document.querySelector('.modal-overlay.active')) setPageHeaderTitle('');
    };

    window.handleBankDetailsSubmit = async function(event) {
        event.preventDefault();
        const holder = document.getElementById('bankHolderName').value.trim();
        const bankName = document.getElementById('bankNameInput').value.trim();
        const accNum = document.getElementById('bankAccNumInput').value.trim();
        const accConfirm = document.getElementById('bankAccNumConfirm').value.trim();
        const ifsc = document.getElementById('bankIfscInput').value.trim().toUpperCase();
        const upiVal = document.getElementById('bankUpiInput') ? document.getElementById('bankUpiInput').value.trim() : '';

        if (accNum !== accConfirm) {
            window.uiNotice('⚠️ Bank Account Numbers do not match! Please verify.');
            return;
        }

        if (!window.requireAuth('Log in to save bank details.')) return;
        const submit = event.target?.querySelector('[type="submit"]');
        if (submit?.disabled) return;
        const oldLabel = submit?.textContent;
        if (submit) { submit.disabled = true; submit.textContent = 'Saving...'; }
        try {
            const response = await fetch('/api/bank_details.php', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({user_name: appState.user.name, user_phone: appState.user.phone,
                    holder_name: holder, bank_name: bankName, account_number: accNum, confirm_account_number: accConfirm, ifsc_code: ifsc, upi_id: upiVal, save_consent: true})
            });
            const result = await response.json();
            if (!response.ok || result.status !== 'success') throw new Error(result.message || 'Unable to save bank details.');
        } catch (error) {
            window.uiNotice(error.message || 'Unable to save bank details. Please retry.', 'error');
            return;
        } finally {
            if (submit) { submit.disabled = false; submit.textContent = oldLabel; }
        }

        // Update UI Saved Card Preview
        const previewName = document.getElementById('previewBankName');
        const previewHolder = document.getElementById('previewAccHolder');
        const previewAcc = document.getElementById('previewAccNum');
        const previewIfscEl = document.getElementById('previewIfsc');

        if (previewName) previewName.textContent = bankName;
        if (previewHolder) previewHolder.textContent = `Holder: ${holder}`;
        if (previewAcc) previewAcc.textContent = `A/C: ************${accNum.slice(-4)}`;
        if (previewIfscEl) previewIfscEl.textContent = `IFSC: ${ifsc}`;

        localStorage.removeItem('matka_bank_details');
        localStorage.removeItem('matka_all_bank_details');
        document.querySelector('#addBankDetailsModalOverlay form')?.reset();

        window.uiNotice('Bank details saved.', 'success');
        closeAddBankDetailsModal();
    };

    window.fetchAndRenderAnnouncements = async function() {
        const body = document.getElementById('announcementsModalBody');
        if (!body) return;
        body.setAttribute('aria-busy', 'true');
        body.innerHTML = '<div class="ui-empty" role="status">Loading updates...</div>';
        try {
            const response = await fetch('/api/announcements.php');
            const data = await response.json();
            if (!response.ok || data.status !== 'success') throw new Error();
            const items = Array.isArray(data.announcements) ? data.announcements : [];
            body.replaceChildren();
            if (!items.length) body.innerHTML = '<div class="ui-empty">You are all caught up.</div>';
            for (const item of items) {
                const card = document.createElement('article'); card.className = 'ui-announcement';
                const title = document.createElement('h3'); title.textContent = item.title;
                const date = document.createElement('time'); date.textContent = (item.created_at || '').slice(0,16);
                const message = document.createElement('p'); message.textContent = item.message;
                card.append(title, date, message); body.append(card);
            }
        } catch {
            body.innerHTML = '<div class="ui-empty">Unable to load updates.</div>';
            const retry = document.createElement('button'); retry.className = 'form-btn outline';
            retry.textContent = 'Try again'; retry.onclick = window.fetchAndRenderAnnouncements; body.append(retry);
        } finally { body.removeAttribute('aria-busy'); }
    };

    window.openNotificationsModal = function() {
        setActiveMenuItem('menuItemNotifications');
        closeSidebar();
        document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
        setPageHeaderTitle('Notifications');
        document.getElementById('notificationsModalOverlay').classList.add('active');
        fetchAndRenderAnnouncements();
    };
    window.closeNotificationsModal = function() {
        document.getElementById('notificationsModalOverlay').classList.remove('active');
        setPageHeaderTitle('');
    };

    window.openPasswordModal = function() {
        setActiveMenuItem('menuItemPassword');
        closeSidebar();
        document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
        setPageHeaderTitle('Update Password');
        document.getElementById('passwordModalOverlay').classList.add('active');
    };
    window.closePasswordModal = function() {
        document.getElementById('passwordModalOverlay').classList.remove('active');
        setPageHeaderTitle('');
    };

    window.openMpinModal = function() {
        setActiveMenuItem('menuItemMpin');
        closeSidebar();
        document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
        setPageHeaderTitle('Update MPIN');
        document.getElementById('mpinModalOverlay').classList.add('active');
    };
    window.closeMpinModal = function() {
        document.getElementById('mpinModalOverlay').classList.remove('active');
        setPageHeaderTitle('');
    };

    window.openProfileModal = function() {
        if (!window.isUserLoggedIn()) {
            window.openAuthModal('LOGIN');
            return;
        }
        setActiveMenuItem('menuItemProfile');
        closeSidebar();
        document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
        setPageHeaderTitle('User Profile');
        window.renderUserAuthState();
        document.getElementById('profileModalOverlay').classList.add('active');
    };
    window.closeProfileModal = function() {
        document.getElementById('profileModalOverlay').classList.remove('active');
        setPageHeaderTitle('');
    };

    window.promotionsConfig = {
        referral_bonus: '10',
        referral_enabled: false,
        banner_enabled: false
    };

    window.applyPromotionsVisibility = function() {
        const isEnabled = isReferralProgramActive();
        const bonus = (window.promotionsConfig && window.promotionsConfig.referral_bonus) || '10';

        // Sidebar items
        const bonusItems = [
            document.getElementById('menuItemBonus'),
            document.getElementById('drawerReferLink')
        ];
        bonusItems.forEach(item => {
            if (!item) return;
            if (!isEnabled) {
                item.style.display = 'none';
            } else {
                item.style.display = 'flex';
                const textEl = document.getElementById('menuItemBonusLabel') || item.querySelector('.menu-item-text') || item.querySelector('span');
                if (textEl) {
                    textEl.textContent = `Refer & Earn (₹${bonus})`;
                }
            }
        });

        // Profile referral code row
        const profileRefRow = document.getElementById('profileReferralRow');
        if (profileRefRow) {
            profileRefRow.style.display = 'none';
        }

        // Terms modal rule item
        const termsRuleItem = document.getElementById('termsReferralRuleItem');
        if (termsRuleItem) {
            termsRuleItem.style.display = isEnabled ? 'list-item' : 'none';
        }


    };

    window.copyReferralCode = function(code) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(code).then(() => {
                window.uiNotice('Referral code copied to clipboard: ' + code);
            }).catch(() => {
                window.uiNotice('Referral code: ' + code);
            });
        } else {
            window.uiNotice('Referral code: ' + code);
        }
    };

    window.fetchPromotionsSettings = async function() {
        try {
            const apiEndpoint = window.location.pathname.includes('/admin') ? '../api/promotions.php' : 'api/promotions.php';
            const res = window.getPublicSettings ? null : await fetch(`${apiEndpoint}?_=${Date.now()}`, {
                cache: 'no-store',
                headers: {
                    'Cache-Control': 'no-cache, no-store, must-revalidate',
                    'Pragma': 'no-cache'
                }
            });
            const data = window.getPublicSettings ? await window.getPublicSettings() : await res.json();
            if (data && data.status === 'success' && data.promotions) {
                window.promotionsVerified = true;
                window.promotionsConfig = data.promotions;
                localStorage.setItem('matka_promotions_settings', JSON.stringify(data.promotions));
            } else { window.promotionsVerified = false; }
        } catch (e) { window.promotionsVerified = false; }
        if (typeof window.applyPromotionsVisibility === 'function') window.applyPromotionsVisibility();
        if (typeof renderSidebarMenu === 'function') renderSidebarMenu();
    };

    window.openBonusModal = function() {
        if (!window.isUserLoggedIn()) { window.openAuthModal('LOGIN'); return; }
        setActiveMenuItem('menuItemBonus');
        closeSidebar();
        document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
        setPageHeaderTitle('Refer & Earn');
        window.applyPromotionsVisibility();
        document.getElementById('bonusModalOverlay').classList.add('active');
    };
    window.closeBonusModal = function() {
        document.getElementById('bonusModalOverlay').classList.remove('active');
        setPageHeaderTitle('');
    };

    window.renderUserGameRates = async function() {
        const applyRates = rates => {
            if (!rates) return;
            for (const [key, id] of [['sd','userRateSD'],['jd','userRateJD'],['rb','userRateRB'],['sp','userRateSP'],['dp','userRateDP'],['tp','userRateTP'],['hs','userRateHS'],['fs','userRateFS']]) {
                const target = document.getElementById(id);
                if (target && rates[key]) target.textContent = rates[key];
            }
        };

        const savedRates = localStorage.getItem('matka_game_rates');
        if (savedRates) {
            try { applyRates(JSON.parse(savedRates)); } catch (e) {}
        }

        try {
            const ratesEndpoint = window.location.pathname.includes('/admin') ? '../api/update_game_rates.php' : '/api/update_game_rates.php';
            const res = window.getPublicSettings ? null : await fetch(`${ratesEndpoint}?_=${Date.now()}`, {
                cache: 'no-store',
                headers: {
                    'Cache-Control': 'no-cache, no-store, must-revalidate',
                    'Pragma': 'no-cache'
                }
            });
            const data = window.getPublicSettings ? await window.getPublicSettings() : await res.json();
            if (data.status === 'success' && data.rates) {
                applyRates(data.rates);
                localStorage.setItem('matka_game_rates', JSON.stringify(data.rates));
            }
        } catch (e) {}
    };

    // =========================================================================
    // HOMEPAGE APK DOWNLOAD ADVERTISEMENT BANNER
    // =========================================================================
    function sanitizeBannerMarkup(html) {
        if (!html || typeof html !== 'string') return '';
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, 'text/html');
        const disallowed = ['script', 'iframe', 'style', 'form', 'input', 'textarea', 'object', 'embed', 'link', 'meta'];
        disallowed.forEach(tag => {
            doc.querySelectorAll(tag).forEach(el => el.remove());
        });
        doc.querySelectorAll('*').forEach(el => {
            Array.from(el.attributes).forEach(attr => {
                if (attr.name.toLowerCase().startsWith('on')) {
                    el.removeAttribute(attr.name);
                } else if ((attr.name === 'href' || attr.name === 'src') && /^\s*(javascript|vbscript|data(?!\s*:\s*image)):/i.test(attr.value)) {
                    el.setAttribute(attr.name, '#');
                }
            });
            if (el.tagName.toLowerCase() === 'a' && el.getAttribute('target') === '_blank') {
                el.setAttribute('rel', 'noopener noreferrer');
            }
        });
        // Normalize already-saved banners as well as new admin templates.
        doc.querySelectorAll('a[href]').forEach(link => {
            try {
                const url = new URL(link.getAttribute('href'), location.origin + '/');
                if (url.origin !== location.origin || !url.pathname.toLowerCase().endsWith('.apk')) return;
                link.href = url.href;
                link.removeAttribute('target');
                link.setAttribute('download', url.pathname.split('/').pop());
            } catch {}
        });
        return doc.body.innerHTML;
    }

    function getDefaultHomepagePwaBannerHtml() { return ''; }

    window.getDefaultHomepagePwaBannerHtml = getDefaultHomepagePwaBannerHtml;

    window.fetchAndRenderHomepageApkBanner = async function() {
        const container = document.getElementById('homepageApkBannerContainer');
        if (!container) return;

        // In PWA standalone mode: immediately remove and hide with zero space
        if (window.isNativeAndroidApp?.() || window.isPwaStandalone?.()) {
            replaceMarkupIfChanged(container, '');
            container.style.setProperty('display', 'none', 'important');
            return;
        }

        try {
            const apiEndpoint = window.location.pathname.includes('/admin') ? '../api/admin_banner.php' : 'api/admin_banner.php';
            const res = window.getPublicSettings ? null : await fetch(`${apiEndpoint}?_=${Date.now()}`, {
                cache: 'no-store',
                headers: {
                    'Cache-Control': 'no-cache, no-store, must-revalidate',
                    'Pragma': 'no-cache'
                }
            });
            const json = window.getPublicSettings ? {status:'success',data:(await window.getPublicSettings()).banner} : await res.json();
            if (json && json.status === 'success' && json.data) {
                const b = json.data;
                const isEnabled = b.enabled === true || b.enabled === 'true' || b.enabled === 1 || b.enabled === '1';
                const rawHtml = b.banner_html || '';
                const cleanHtml = sanitizeBannerMarkup(rawHtml).trim();

                if (window.isNativeAndroidApp?.() || window.isPwaStandalone?.()) {
                    container.style.setProperty('display', 'none', 'important');
                    replaceMarkupIfChanged(container, '');
                    return;
                }
                if (isEnabled && cleanHtml) {
                    replaceMarkupIfChanged(container, cleanHtml);
                    container.style.display = 'block';
                } else if (isEnabled) {
                    replaceMarkupIfChanged(container, '');
                    container.style.display = 'none';
                } else {
                    replaceMarkupIfChanged(container, '');
                    container.style.display = 'none';
                }
            } else {
                replaceMarkupIfChanged(container, '');
                container.style.display = 'none';
            }
        } catch (e) {
            replaceMarkupIfChanged(container, '');
            container.style.display = 'none';
        }
    };

    window.addEventListener('storage', function(e) {
        if (e.key === 'matka_banner_updated') {
            window.fetchAndRenderHomepageApkBanner();
        }
        if (e.key === 'matka_promotions_settings') {
            try { window.promotionsConfig = JSON.parse(e.newValue); } catch (err) {}
            if (typeof window.applyPromotionsVisibility === 'function') window.applyPromotionsVisibility();
            if (typeof renderSidebarMenu === 'function') renderSidebarMenu();
        }
    });

    if (typeof window.BroadcastChannel !== 'undefined') {
        try {
            const bc = new BroadcastChannel('matka_sync_channel');
            bc.addEventListener('message', function(ev) {
                if (ev.data && ev.data.type === 'BANNER_UPDATED') {
                    window.fetchAndRenderHomepageApkBanner();
                }
                if (ev.data && ev.data.type === 'PROMOTIONS_UPDATED') {
                    if (ev.data.promotions) window.promotionsConfig = ev.data.promotions;
                    if (typeof window.applyPromotionsVisibility === 'function') window.applyPromotionsVisibility();
                    if (typeof renderSidebarMenu === 'function') renderSidebarMenu();
                }
                if (ev.data && ev.data.type === 'RATES_UPDATED' && typeof window.renderUserGameRates === 'function') {
                    window.renderUserGameRates();
                }
            });
        } catch(e) {}
    }

    // Public settings refresh only while visible; financial session sync stays separate.
    let settingsSyncPending = false;
    let lastSettingsSync = 0;
    async function syncRealtimeClientSettings() {
        if (document.hidden || settingsSyncPending || Date.now() - lastSettingsSync < 15000) return;
        settingsSyncPending = true;
        lastSettingsSync = Date.now();
        try {
            await Promise.allSettled([
                window.fetchPromotionsSettings(), window.fetchAndRenderHomepageApkBanner(),
                window.renderUserGameRates(), window.renderUserTermsAndNotice()
            ]);
        } finally { settingsSyncPending = false; }
    }

    document.addEventListener('visibilitychange', function() {
        if (!document.hidden) {
            syncRealtimeClientSettings();
        }
    });
    window.addEventListener('focus', syncRealtimeClientSettings);
    setInterval(syncRealtimeClientSettings, 60000);

    // Run after all settings loaders have been defined.
    queueMicrotask(syncRealtimeClientSettings);

    window.openGameRatesModal = function() {
        setActiveMenuItem('menuItemRates');
        closeSidebar();
        document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
        setPageHeaderTitle('Game rates');
        renderUserGameRates();
        document.getElementById('gameRatesModalOverlay').classList.add('active');
    };
    window.closeGameRatesModal = function() {
        document.getElementById('gameRatesModalOverlay').classList.remove('active');
        setPageHeaderTitle('');
    };

    window.renderUserTermsAndNotice = async function() {
        let savedTerms;
        try { 
            const response = window.getPublicSettings ? null : await fetch(`/api/terms_rules.php?_=${Date.now()}`, {
                cache: 'no-store',
                headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate', 'Pragma': 'no-cache' }
            }); 
            const body = window.getPublicSettings ? await window.getPublicSettings() : await response.json();
            if ((response && !response.ok) || body.status !== 'success') return;
            savedTerms = JSON.stringify(body.rules); 
            localStorage.setItem('matka_terms_rules', savedTerms); 
        } catch { return; }
        if (!savedTerms) return;
        try {
            const data = JSON.parse(savedTerms);
            
            // Notice text sync - Welcome notice is removed from client side
            const homeNoticeEl = document.getElementById('homeNoticeDesc');
            if (homeNoticeEl) {
                homeNoticeEl.textContent = '';
                homeNoticeEl.style.display = 'none';
            }
            const noticeEl = document.getElementById('userNoticeText');
            if (noticeEl) {
                const isLegacyWelcomeNotice = data.noticeText && (
                    data.noticeText.includes('Easy deposits via QR code') ||
                    data.noticeText.includes('Welcome to MatkaBooking')
                );
                if (data.noticeText && data.noticeText.trim() && !isLegacyWelcomeNotice) {
                    noticeEl.textContent = data.noticeText.startsWith('👉') ? data.noticeText : '👉 ' + data.noticeText;
                    noticeEl.style.display = 'block';
                } else if (isLegacyWelcomeNotice) {
                    noticeEl.textContent = '● 100% Verified Gameplay with Instant Declarations & Fast Payouts!';
                }
            }

            // Bullets list sync
            const container = document.getElementById('userTermsBulletsContainer');
            if (container) {
                let bullets = [];
                if (data.autoDep) bullets.push(`👉 Minimum deposit is ₹${data.autoDep} for AUTO deposit`);
                if (data.manualDep) bullets.push(`👉 Minimum deposit is ₹${data.manualDep} for MANUAL deposit`);
                if (data.minWth) bullets.push(`👉 Minimum withdrawal is ₹${data.minWth}`);
                if (data.maxWth) bullets.push(`👉 Maximum withdrawal is ₹${data.maxWth} per day`);

                if (data.customTerms && data.customTerms.trim() !== '') {
                    const lines = data.customTerms.split('\n');
                    lines.forEach(line => {
                        const trimmed = line.trim();
                        if (trimmed) {
                            bullets.push(trimmed.startsWith('👉') ? trimmed : `👉 ${trimmed}`);
                        }
                    });
                }

                if (bullets.length > 0) {
                    container.innerHTML = bullets.map(b => `<div class="terms-bullet">${escapeHtml(b)}</div>`).join('');
                }
            }
        } catch (e) {}
    };

    window.openTermsModal = function() {
        setActiveMenuItem('menuItemTerms');
        closeSidebar();
        document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
        setPageHeaderTitle('Terms & Conditions');
        renderUserTermsAndNotice();
        document.getElementById('termsModalOverlay').classList.add('active');
    };
    window.closeTermsModal = function() {
        document.getElementById('termsModalOverlay').classList.remove('active');
        setPageHeaderTitle('');
    };

    window.openHistoryModal = function() {
        closeSidebar();
        document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
        setPageHeaderTitle('Transaction History', 'tabHistory');
        document.getElementById('historyModalOverlay').classList.add('active');
    };
    window.closeHistoryModal = function() {
        document.getElementById('historyModalOverlay').classList.remove('active');
        setPageHeaderTitle('');
    };

    window.openAllBidsModal = async function() {
        if (!window.requireAuth('Please login or register to view your placed bids!')) return;
        closeSidebar();
        document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
        setPageHeaderTitle('All Placed Bids', 'tabBids');

        const container = document.getElementById('allUserBidsListContainer');
        if (container) {
            container.innerHTML = `
                <div style="text-align: center; padding: 40px 20px; color: #94A3B8;">
                    <i class="fa-solid fa-spinner fa-spin" style="font-size: 28px; margin-bottom: 12px; color: #B71C1C;"></i>
                    <p style="font-size: 13px; font-weight: 600; color: #475569;">Fetching your placed bids from server...</p>
                </div>
            `;
        }

        document.getElementById('allBidsModalOverlay').classList.add('active');

        let userBids = [];
        let loadedFromServer = false;
        try {
            const res = await fetch('/api/get_history.php?action=my_bids');
            const data = await res.json();
            if (res.ok && data.data && Array.isArray(data.data)) {
                userBids = data.data;
                loadedFromServer = true;
            }
        } catch (e) {}
        if (!loadedFromServer) {
            if (container) container.innerHTML = '<div class="bids-load-error">Could not load bids.<button type="button" class="form-btn primary" onclick="openAllBidsModal()">Retry</button></div>';
            return;
        }

        window.cachedUserBids = userBids;
        window.activeBidsStatusFilter = 'ALL';
        window.activeBidsMarketFilter = 'ALL';

        // Populate Market Filter Dropdown
        const marketSelect = document.getElementById('bidsMarketFilterSelect');
        if (marketSelect) {
            const marketsSet = new Set();
            userBids.forEach(b => {
                const mName = b.market || b.market_name;
                if (mName) marketsSet.add(mName);
            });
            marketSelect.innerHTML = '<option value="ALL">All Markets</option>' + 
                Array.from(marketsSet).map(m => `<option value="${m}">${m}</option>`).join('');
        }

        renderUserBidsFiltered();
    };

    window.filterUserBids = function(status, btn) {
        window.activeBidsStatusFilter = status;
        document.querySelectorAll('.bid-filter-chip').forEach(c => c.classList.remove('active'));
        if (btn) btn.classList.add('active');
        renderUserBidsFiltered();
    };

    window.handleBidsMarketFilter = function(marketName) {
        window.activeBidsMarketFilter = marketName;
        renderUserBidsFiltered();
    };

    function renderUserBidsFiltered() {
        const container = document.getElementById('allUserBidsListContainer');
        if (!container) return;

        const allBids = window.cachedUserBids || [];
        const statusFilter = window.activeBidsStatusFilter || 'ALL';
        const marketFilter = window.activeBidsMarketFilter || 'ALL';

        const filtered = allBids.filter(b => {
            const st = (b.status || 'Pending').toUpperCase();
            if (statusFilter !== 'ALL' && !st.includes(statusFilter)) return false;

            const mName = (b.market || b.market_name || '').toUpperCase();
            if (marketFilter !== 'ALL' && mName !== marketFilter.toUpperCase()) return false;

            return true;
        });

        if (filtered.length === 0) {
            const hasBids = allBids.length > 0;
            container.innerHTML = `
                <div class="bids-empty-state">
                    <span class="bids-empty-icon"><i class="fa-solid fa-receipt" aria-hidden="true"></i></span>
                    <strong>${hasBids ? 'No matching bids' : 'No bids yet'}</strong>
                    <p>${hasBids ? 'Try another status or market.' : 'Your bids will appear here.'}</p>
                </div>
            `;
            return;
        }

        container.innerHTML = filtered.map(b => {
            const st = (b.status || 'Pending').toLowerCase();
            const isWon = st.includes('won');
            const isPending = st.includes('pending');
            const isLost = st.includes('lost');
            const badgeBg = isWon ? '#DCFCE7' : (isPending ? '#FEF3C7' : (isLost ? '#FEE2E2' : '#F1F5F9'));
            const badgeColor = isWon ? '#15803D' : (isPending ? '#B45309' : (isLost ? '#B91C1C' : '#64748B'));
            const badgeText = isWon ? 'WON' : (isPending ? 'PENDING' : (isLost ? 'LOST' : b.status));
            const createdDate = b.created_at ? new Date(b.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : (b.date || '');
            const stake = Number(b.amount || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
            const payout = Number(b.payout_amount || Number(b.amount || 0) * 9.5).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

            return `
                <article class="user-bid-card">
                    <div class="user-bid-head">
                        <div class="user-bid-market"><strong>${escapeHtml(b.market || b.market_name)}</strong><span>${escapeHtml(b.session || 'OPEN')}</span></div>
                        <span class="user-bid-status" style="background:${badgeBg};color:${badgeColor}">${escapeHtml(badgeText)}</span>
                    </div>
                    <div class="user-bid-game">${escapeHtml(b.type || b.game_type)}<span>Number <strong>${escapeHtml(b.digit)}</strong></span></div>
                    <div class="user-bid-foot">
                        <span>Stake <strong>₹${stake}</strong></span>
                        ${isWon ? `<span class="user-bid-payout">Won +₹${payout}</span>` : ''}
                    </div>
                    ${createdDate ? `<time class="user-bid-date">${escapeHtml(createdDate)}</time>` : ''}
                </article>
            `;
        }).join('');
    }

    window.closeAllBidsModal = function() {
        document.getElementById('allBidsModalOverlay').classList.remove('active');
        setPageHeaderTitle('');
    };

    // Password Visibility Toggle Eye Button
    window.togglePassVisibility = function(inputId) {
        const input = document.getElementById(inputId);
        if (input) {
            input.type = input.type === 'password' ? 'text' : 'password';
        }
    };

    // On-Screen Keypad Engine for MPIN
    let currentPinFocus = 1;
    window.pressKeypad = function(digit) {
        const pinInputs = ['pin1', 'pin2', 'pin3', 'pin4', 'cpin1', 'cpin2', 'cpin3', 'cpin4'];
        for (let id of pinInputs) {
            const input = document.getElementById(id);
            if (input && input.value === '') {
                input.value = digit;
                break;
            }
        }
    };

    window.clearMPIN = function() {
        const pinInputs = ['pin1', 'pin2', 'pin3', 'pin4', 'cpin1', 'cpin2', 'cpin3', 'cpin4'];
        pinInputs.forEach(id => {
            const input = document.getElementById(id);
            if (input) input.value = '';
        });
    };

    window.backspaceMPIN = function() {
        const pinInputs = ['pin1', 'pin2', 'pin3', 'pin4', 'cpin1', 'cpin2', 'cpin3', 'cpin4'];
        for (let i = pinInputs.length - 1; i >= 0; i--) {
            const input = document.getElementById(pinInputs[i]);
            if (input && input.value !== '') {
                input.value = '';
                break;
            }
        }
    };

    // =========================================================================
    // MARKET GAMES SELECTION MODAL (21 GAME TYPES FROM SCREENSHOTS)
    // =========================================================================
    let currentMarketGamesName = '';

    const MARKET_GAME_TYPES = [
        {
            id: 'single_digit',
            name: 'Single Digit',
            color: '#6B21A8',
            isRedBorder: false,
            lineColor: '#6B21A8',
            icon: 'single_digit',
            category: 'core',
            rate: '9.5x'
        },
        {
            id: 'single_digit_bulk',
            name: 'Single Digit Bulk',
            color: '#2563EB',
            isRedBorder: false,
            lineColor: '#2563EB',
            icon: 'single_digit',
            category: 'bulk',
            rate: '9.5x'
        },
        {
            id: 'jodi_digit',
            name: 'Jodi Digit',
            color: '#4DD0E1',
            isRedBorder: true,
            lineColor: '#FDA4AF',
            icon: 'jodi_digit',
            category: 'core',
            rate: '95x'
        },
        {
            id: 'jodi_digit_bulk',
            name: 'Jodi Digit Bulk',
            color: '#BA68C8',
            isRedBorder: true,
            lineColor: '#FDA4AF',
            icon: 'jodi_digit',
            category: 'bulk',
            rate: '95x'
        },
        {
            id: 'single_pana',
            name: 'Single Pana',
            color: '#10B981',
            isRedBorder: false,
            lineColor: '#10B981',
            icon: 'single_pana',
            category: 'panna',
            rate: '150x'
        },
        {
            id: 'single_pana_bulk',
            name: 'Single Pana Bulk',
            color: '#06B6D4',
            isRedBorder: false,
            lineColor: '#06B6D4',
            icon: 'single_pana',
            category: 'bulk',
            rate: '150x'
        },
        {
            id: 'double_pana',
            name: 'Double Pana',
            color: '#7C3AED',
            isRedBorder: false,
            lineColor: '#7C3AED',
            icon: 'double_pana',
            category: 'panna',
            rate: '300x'
        },
        {
            id: 'double_pana_bulk',
            name: 'Double Pana Bulk',
            color: '#3B82F6',
            isRedBorder: false,
            lineColor: '#3B82F6',
            icon: 'double_pana',
            category: 'bulk',
            rate: '300x'
        },
        {
            id: 'sp_motor',
            name: 'SP Motor',
            color: '#F97316',
            isRedBorder: false,
            lineColor: '#F97316',
            icon: 'sp_motor',
            category: 'bulk',
            rate: '150x'
        },
        {
            id: 'dp_motor',
            name: 'DP Motor',
            color: '#84CC16',
            isRedBorder: false,
            lineColor: '#84CC16',
            icon: 'dp_motor',
            category: 'bulk',
            rate: '300x'
        },
        {
            id: 'group_jodi',
            name: 'Group Jodi',
            color: '#FCD34D',
            isRedBorder: true,
            lineColor: '#FDA4AF',
            icon: 'group_jodi',
            category: 'core',
            rate: '95x'
        },
        {
            id: 'sp_dp_tp',
            name: 'SP DP TP',
            color: '#0EA5E9',
            isRedBorder: false,
            lineColor: '#0EA5E9',
            icon: 'sp_dp_tp',
            category: 'panna',
            rate: '150x+'
        },
        {
            id: 'odd_even',
            name: 'Odd Even',
            color: '#4F46E5',
            isRedBorder: false,
            lineColor: '#4F46E5',
            icon: 'odd_even',
            category: 'core',
            rate: '9.5x'
        },
        {
            id: 'red_bracket',
            name: 'Red Bracket',
            color: '#F87171',
            isRedBorder: true,
            lineColor: '#FDA4AF',
            icon: 'red_bracket',
            category: 'core',
            rate: '95x'
        },
        {
            id: 'digit_based_jodi',
            name: 'Digit Based Jodi',
            color: '#A855F7',
            isRedBorder: true,
            lineColor: '#FDA4AF',
            icon: 'digit_based_jodi',
            category: 'core',
            rate: '95x'
        },
        {
            id: 'choice_pana',
            name: 'Choice Pana',
            color: '#2563EB',
            isRedBorder: false,
            lineColor: '#2563EB',
            icon: 'choice_pana',
            category: 'panna',
            rate: '150x'
        },
        {
            id: 'panel_group',
            name: 'Panel Group',
            color: '#10B981',
            isRedBorder: false,
            lineColor: '#10B981',
            icon: 'panel_group',
            category: 'panna',
            rate: '150x'
        },
        {
            id: 'two_digit_panel',
            name: 'Two Digit Panel (CP,SR)',
            color: '#8B5CF6',
            isRedBorder: false,
            lineColor: '#8B5CF6',
            icon: 'two_digit_panel',
            category: 'panna',
            rate: '150x'
        },
        {
            id: 'triple_pana',
            name: 'Triple Pana',
            color: '#FB923C',
            isRedBorder: false,
            lineColor: '#FB923C',
            icon: 'triple_pana',
            category: 'panna',
            rate: '700x'
        },
        {
            id: 'half_sangam',
            name: 'Half Sangam',
            color: '#A3E635',
            isRedBorder: true,
            lineColor: '#FDA4AF',
            icon: 'sangam',
            category: 'sangam',
            rate: '1,000x'
        },
        {
            id: 'full_sangam',
            name: 'Full Sangam',
            color: '#2DD4BF',
            isRedBorder: true,
            lineColor: '#FDA4AF',
            icon: 'sangam',
            category: 'sangam',
            rate: '10,000x'
        }
    ];

    function getGameIconSVG(iconName) {
        switch (iconName) {
            case 'single_digit':
                return `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="3" y="3" width="18" height="18" rx="4" fill="rgba(255,255,255,0.18)"/>
                    <circle cx="12" cy="12" r="2.8" fill="#FFFFFF"/>
                </svg>`;
            case 'jodi_digit':
                return `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="2" y="4" width="20" height="16" rx="4" fill="rgba(255,255,255,0.18)"/>
                    <circle cx="8" cy="12" r="2.4" fill="#FFFFFF"/>
                    <circle cx="16" cy="12" r="2.4" fill="#FFFFFF"/>
                </svg>`;
            case 'single_pana':
                return `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="5" y="2" width="14" height="20" rx="3" fill="rgba(255,255,255,0.18)"/>
                    <path d="M12 6.8c-2 2.2-3 3.3-3 4.7a3 3 0 0 0 6 0c0-1.4-1-2.5-3-4.7z" fill="#FFFFFF" stroke="none"/>
                    <path d="M12 11.5v3.2" stroke="#FFFFFF" stroke-width="2"/>
                </svg>`;
            case 'double_pana':
                return `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="3" y="5" width="11" height="15" rx="2.5" fill="rgba(255,255,255,0.18)"/>
                    <rect x="9" y="2" width="11" height="15" rx="2.5" fill="rgba(255,255,255,0.28)"/>
                    <circle cx="15.5" cy="15.5" r="4.2" fill="#FFFFFF"/>
                    <circle cx="15.5" cy="15.5" r="2" fill="rgba(0,0,0,0.3)"/>
                </svg>`;
            case 'sp_motor':
                return `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="3" y="4" width="15" height="16" rx="3" fill="rgba(255,255,255,0.18)"/>
                    <line x1="8" y1="8" x2="8" y2="16"/>
                    <line x1="13" y1="8" x2="13" y2="16"/>
                    <circle cx="19" cy="7.5" r="2" fill="#FFFFFF"/>
                    <line x1="19" y1="9.5" x2="19" y2="14.5"/>
                    <circle cx="5.5" cy="12" r="1.2" fill="#FFFFFF"/>
                    <circle cx="10.5" cy="12" r="1.2" fill="#FFFFFF"/>
                    <circle cx="15.5" cy="12" r="1.2" fill="#FFFFFF"/>
                </svg>`;
            case 'dp_motor':
                return `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="12" cy="12" r="9.5" fill="rgba(255,255,255,0.18)"/>
                    <circle cx="12" cy="12" r="3.2" fill="#FFFFFF"/>
                    <line x1="12" y1="2.5" x2="12" y2="8.8"/>
                    <line x1="12" y1="15.2" x2="12" y2="21.5"/>
                    <line x1="2.5" y1="12" x2="8.8" y2="12"/>
                    <line x1="15.2" y1="12" x2="21.5" y2="12"/>
                </svg>`;
            case 'group_jodi':
                return `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="8" cy="8" r="4.2" fill="rgba(255,255,255,0.22)"/>
                    <circle cx="16" cy="8" r="4.2" fill="rgba(255,255,255,0.32)"/>
                    <circle cx="8" cy="16" r="4.2" fill="rgba(255,255,255,0.32)"/>
                    <circle cx="16" cy="16" r="4.2" fill="rgba(255,255,255,0.22)"/>
                    <circle cx="12" cy="12" r="2.2" fill="#FFFFFF"/>
                </svg>`;
            case 'sp_dp_tp':
                return `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="2" y="7" width="8" height="13" rx="2" fill="rgba(255,255,255,0.2)"/>
                    <rect x="8" y="4.5" width="8" height="13" rx="2" fill="rgba(255,255,255,0.28)"/>
                    <rect x="14" y="2" width="8" height="13" rx="2" fill="rgba(255,255,255,0.36)"/>
                    <circle cx="6" cy="13.5" r="1.3" fill="#FFFFFF"/>
                    <circle cx="12" cy="11" r="1.3" fill="#FFFFFF"/>
                    <circle cx="18" cy="8.5" r="1.3" fill="#FFFFFF"/>
                </svg>`;
            case 'odd_even':
                return `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="2" y="4" width="10" height="10" rx="2.5" fill="rgba(255,255,255,0.18)"/>
                    <circle cx="7" cy="9" r="1.6" fill="#FFFFFF"/>
                    <rect x="12" y="10" width="10" height="10" rx="2.5" fill="rgba(255,255,255,0.28)"/>
                    <circle cx="14.8" cy="12.8" r="1.3" fill="#FFFFFF"/>
                    <circle cx="19.2" cy="17.2" r="1.3" fill="#FFFFFF"/>
                </svg>`;
            case 'red_bracket':
                return `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M7 4.5c-2 0-3 1.3-3 3v2c0 1.2-1 2-2 2 1 0 2 0.8 2 2v2c0 1.7 1 3 3 3"/>
                    <path d="M17 4.5c2 0 3 1.3 3 3v2c0 1.2 1 2 2 2-1 0-2 0.8-2 2v2c0 1.7-1 3-3 3"/>
                    <circle cx="12" cy="12" r="2.4" fill="#FFFFFF" stroke="none"/>
                </svg>`;
            case 'digit_based_jodi':
                return `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="3" y="3" width="10" height="14" rx="2" fill="rgba(255,255,255,0.18)"/>
                    <rect x="10" y="6" width="10" height="14" rx="2" fill="rgba(255,255,255,0.28)"/>
                    <circle cx="8" cy="10" r="1.5" fill="#FFFFFF"/>
                    <circle cx="15" cy="13" r="1.5" fill="#FFFFFF"/>
                </svg>`;
            case 'choice_pana':
                return `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M4 19l4-14a2 2 0 0 1 2.5-1.3l2.5.9a2 2 0 0 1 1.2 2.5L10.2 21" fill="rgba(255,255,255,0.18)"/>
                    <path d="M10 21l3.5-15a2 2 0 0 1 2.4-1.4l2.5.8a2 2 0 0 1 1.4 2.4L16 21" fill="rgba(255,255,255,0.28)"/>
                    <circle cx="13" cy="13" r="2.2" fill="#FFFFFF"/>
                </svg>`;
            case 'panel_group':
                return `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="3" y="3" width="18" height="18" rx="3.5" fill="rgba(255,255,255,0.18)"/>
                    <line x1="3" y1="9" x2="21" y2="9"/>
                    <line x1="3" y1="15" x2="21" y2="15"/>
                    <line x1="9" y1="3" x2="9" y2="21"/>
                    <line x1="15" y1="3" x2="15" y2="21"/>
                </svg>`;
            case 'two_digit_panel':
                return `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="2.5" y="4" width="19" height="16" rx="3.5" fill="rgba(255,255,255,0.18)"/>
                    <circle cx="8" cy="12" r="2.2" fill="#FFFFFF"/>
                    <circle cx="16" cy="12" r="2.2" fill="#FFFFFF"/>
                    <line x1="12" y1="6" x2="12" y2="18" stroke-dasharray="2 2"/>
                </svg>`;
            case 'triple_pana':
                return `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="2" y="4" width="6" height="16" rx="1.5" fill="rgba(255,255,255,0.2)"/>
                    <rect x="9" y="4" width="6" height="16" rx="1.5" fill="rgba(255,255,255,0.3)"/>
                    <rect x="16" y="4" width="6" height="16" rx="1.5" fill="rgba(255,255,255,0.2)"/>
                    <circle cx="5" cy="12" r="1.2" fill="#FFFFFF"/>
                    <circle cx="12" cy="12" r="1.2" fill="#FFFFFF"/>
                    <circle cx="19" cy="12" r="1.2" fill="#FFFFFF"/>
                </svg>`;
            case 'sangam':
            default:
                return `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="12" cy="12" r="9.5" fill="rgba(255,255,255,0.18)"/>
                    <circle cx="12" cy="12" r="6.2" stroke-dasharray="2 2"/>
                    <path d="M12 7.5c-1.6 2-2.3 2.8-2.3 3.8a2.3 2.3 0 0 0 4.6 0c0-1-0.7-1.8-2.3-3.8z" fill="#FFFFFF" stroke="none"/>
                    <path d="M12 11.3v2.5" stroke="#FFFFFF" stroke-width="1.5"/>
                </svg>`;
        }
    }

    window.currentMarketGamesCategory = 'all';
    let lastGameSelection = null;

    function renderMarketGamesCards(marketName, filterCat = 'all') {
        const grid = document.getElementById('marketGamesCardsGrid');
        if (!grid) return;

        const supportedGames = MARKET_GAME_TYPES.filter(g => !['sp_motor', 'dp_motor', 'sp_dp_tp', 'choice_pana', 'two_digit_panel'].includes(g.id));
        let filtered = supportedGames;
        if (filterCat && filterCat !== 'all') {
            filtered = supportedGames.filter(g => g.category === filterCat);
        }

        grid.replaceChildren(...filtered.map(g => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'market-game-card';
            button.dataset.gameId = g.id;
            button.style.setProperty('--game-color', g.color);
            const icon = document.createElement('span');
            icon.className = 'game-card-icon-circle';
            icon.setAttribute('aria-hidden', 'true');
            icon.innerHTML = getGameIconSVG(g.icon);
            const name = document.createElement('span');
            name.className = 'game-card-name';
            name.textContent = g.name;
            button.append(icon, name);
            button.addEventListener('click', () => window.selectGameTypeForBid(marketName, g.id, g.name));
            return button;
        }));
        grid.scrollTop = 0;
        document.querySelectorAll('.game-cat-tab').forEach(tab => {
            tab.setAttribute('aria-pressed', String(tab.dataset.cat === filterCat));
        });
    }

    window.filterMarketGamesByType = function(category, btn) {
        window.currentMarketGamesCategory = category;
        const tabs = document.querySelectorAll('.game-cat-tab');
        tabs.forEach(t => t.classList.remove('active'));
        if (btn) btn.classList.add('active');

        if (currentMarketGamesName) {
            renderMarketGamesCards(currentMarketGamesName, category);
        }
    };

    window.openMarketGamesModal = function(marketName) {
        if (!window.requireAuth(`Please login or register to play ${marketName}!`, { marketName: marketName })) {
            return;
        }
        if (typeof closeSidebar === 'function') closeSidebar();
        document.body.classList.add('market-modal-open');

        const allMarkets = [...appState.dayMarkets, ...appState.nightMarkets];
        const targetMarket = allMarkets.find(m => m.name === marketName);
        if (!targetMarket) return;

        currentMarketGamesName = targetMarket.name;
        if (typeof setPageHeaderTitle === 'function') setPageHeaderTitle(targetMarket.name);

        // Set dynamic market title
        const titleEl = document.getElementById('marketGamesMarketName');
        if (titleEl) {
            titleEl.textContent = targetMarket.name;
        }

        // Set dynamic market open/close timings badge
        const timingsEl = document.getElementById('marketGamesMarketTimings');
        if (timingsEl) {
            timingsEl.textContent = `Open: ${targetMarket.openTime} | Close: ${targetMarket.closeTime}`;
        }

        // Set cash wallet balance pill
        const balPill = document.getElementById('marketGamesUserBal');
        if (balPill && appState.user) {
            const userBal = Number(appState.user.walletBalance || 0);
            balPill.textContent = `₹${userBal.toLocaleString('en-IN', {minimumFractionDigits: 2})}`;
        }

        // Reset category tabs to 'all'
        window.currentMarketGamesCategory = 'all';
        const tabs = document.querySelectorAll('.game-cat-tab');
        tabs.forEach(t => t.classList.remove('active'));
        const allTab = document.querySelector('.game-cat-tab[data-cat="all"]');
        if (allTab) allTab.classList.add('active');

        // Render games (default: all)
        renderMarketGamesCards(targetMarket.name, 'all');

        const modalContainer = document.querySelector('#marketGamesModalOverlay .modal-container');
        if (modalContainer) modalContainer.scrollTop = 0;
        const grid = document.getElementById('marketGamesCardsGrid');
        if (grid) grid.scrollTop = 0;
        const overlay = document.getElementById('marketGamesModalOverlay');
        if (overlay) overlay.scrollTop = 0;

        if (overlay) overlay.classList.add('active');
    };

    window.closeMarketGamesModal = function() {
        const overlay = document.getElementById('marketGamesModalOverlay');
        if (overlay) overlay.classList.remove('active');
        document.body.classList.remove('market-modal-open');
        if (typeof setPageHeaderTitle === 'function') setPageHeaderTitle('');
    };

    window.selectGameTypeForBid = function(marketName, gameId, gameName) {
        lastGameSelection = {
            marketName, gameId, category: window.currentMarketGamesCategory,
            scrollTop: window.appPageNavigation ? window.scrollY : document.getElementById('marketGamesCardsGrid')?.scrollTop || 0
        };
        const gamesOverlay = document.getElementById('marketGamesModalOverlay');
        if (gamesOverlay) gamesOverlay.classList.remove('active');
        openBidModal(marketName, gameName);
    };

    window.backToMarketGames = function() {
        const bidOverlay = document.getElementById('bidModalOverlay');
        if (bidOverlay) bidOverlay.classList.remove('active');
        if (currentMarketGamesName) {
            openMarketGamesModal(currentMarketGamesName);
            if (lastGameSelection?.marketName === currentMarketGamesName) {
                const selection = lastGameSelection;
                const tab = [...document.querySelectorAll('.game-cat-tab')].find(button => button.dataset.cat === selection.category);
                window.filterMarketGamesByType(selection.category, tab);
                requestAnimationFrame(() => {
                    const grid = document.getElementById('marketGamesCardsGrid');
                    if (!grid || !document.getElementById('marketGamesModalOverlay').classList.contains('active')) return;
                    if (window.appPageNavigation) window.scrollTo(0, selection.scrollTop);
                    else grid.scrollTop = selection.scrollTop;
                    [...grid.querySelectorAll('button')].find(button => button.dataset.gameId === selection.gameId)?.focus({ preventScroll: true });
                });
            }
        }
    };

    // =========================================================================
    // DYNAMIC SCREENSHOT-MATCHING BIDDING ENGINE (ALL 21 GAME TYPES)
    // =========================================================================
    let currentGameTypeName = 'Single Digit';
    let pendingBidsList = [];
    let pendingBidSubmission = null;
    let bidSubmissionPending = false;
    let selectedBulkKeys = new Set();
    let currentBiddingTotals = { count: 0, amount: 0 };

    function formatTodayDate() {
        const now = new Date();
        const dd = String(now.getDate()).padStart(2, '0');
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        const yyyy = now.getFullYear();
        return `${dd}/${mm}/${yyyy}`;
    }

    function formatTodayISODate() {
        const now = new Date();
        const yyyy = now.getFullYear();
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        const dd = String(now.getDate()).padStart(2, '0');
        return `${yyyy}-${mm}-${dd}`;
    }

    // Direct amount setter (e.g. Min ₹5)
    window.setDirectAmount = function(amt, targetId) {
        const inp = document.getElementById(targetId);
        if (!inp) return;
        inp.value = amt;
        if (targetId === 'bulkPointsInput' && typeof calculateBulkTotals === 'function') {
            calculateBulkTotals();
        } else if (targetId === 'addBidPointsInput' && typeof calculateSingleDigitTotals === 'function') {
            calculateSingleDigitTotals();
        }
    };

    // Helper function for quick points preset buttons
    window.applyQuickPointsPreset = function(pts, targetId) {
        const inp = document.getElementById(targetId);
        if (!inp) return;
        if (pts === 0) {
            inp.value = '';
        } else {
            const current = parseFloat(inp.value) || 0;
            inp.value = current + pts;
        }
        if (targetId === 'bulkPointsInput' && typeof calculateBulkTotals === 'function') {
            calculateBulkTotals();
        } else if (targetId === 'addBidPointsInput' && typeof calculateSingleDigitTotals === 'function') {
            calculateSingleDigitTotals();
        }
    };

    window.quickFillSingleDigits = function(pts) {
        const inputs = document.querySelectorAll('.single-digit-inp');
        inputs.forEach(inp => {
            inp.value = pts > 0 ? pts : '';
        });
        calculateSingleDigitTotals();
    };

    // 1. Single Digit 2-Column Grid Renderer (Screenshot 1)
    function renderSingleDigitLayout() {
        return `
            <div class="quick-points-chips" style="justify-content: center; margin-bottom: 12px;">
                <button type="button" class="points-chip min-chip" onclick="quickFillSingleDigits(5)">Min ₹5</button>
                <button type="button" class="points-chip" onclick="quickFillSingleDigits(10)">+₹10</button>
                <button type="button" class="points-chip" onclick="quickFillSingleDigits(50)">+₹50</button>
                <button type="button" class="points-chip" onclick="quickFillSingleDigits(100)">+₹100</button>
                <button type="button" class="points-chip" onclick="quickFillSingleDigits(500)">+₹500</button>
                <button type="button" class="points-chip clear-chip" onclick="quickFillSingleDigits(0)"><i class="fa-solid fa-rotate-left"></i> Clear</button>
            </div>
            <div class="single-digit-grid">
                <div class="single-digit-col">
                    <div class="digit-pill-box">
                        <span class="digit-circle-badge">1</span>
                        <input type="number" class="digit-points-input single-digit-inp" data-digit="1" placeholder="Min ₹5" min="5" max="10000" oninput="calculateSingleDigitTotals()">
                    </div>
                    <div class="digit-pill-box">
                        <span class="digit-circle-badge">3</span>
                        <input type="number" class="digit-points-input single-digit-inp" data-digit="3" placeholder="Min ₹5" min="5" max="10000" oninput="calculateSingleDigitTotals()">
                    </div>
                    <div class="digit-pill-box">
                        <span class="digit-circle-badge">5</span>
                        <input type="number" class="digit-points-input single-digit-inp" data-digit="5" placeholder="Min ₹5" min="5" max="10000" oninput="calculateSingleDigitTotals()">
                    </div>
                    <div class="digit-pill-box">
                        <span class="digit-circle-badge">7</span>
                        <input type="number" class="digit-points-input single-digit-inp" data-digit="7" placeholder="Min ₹5" min="5" max="10000" oninput="calculateSingleDigitTotals()">
                    </div>
                    <div class="digit-pill-box">
                        <span class="digit-circle-badge">9</span>
                        <input type="number" class="digit-points-input single-digit-inp" data-digit="9" placeholder="Min ₹5" min="5" max="10000" oninput="calculateSingleDigitTotals()">
                    </div>
                </div>
                <div class="single-digit-col">
                    <div class="digit-pill-box">
                        <span class="digit-circle-badge">2</span>
                        <input type="number" class="digit-points-input single-digit-inp" data-digit="2" placeholder="Min ₹5" min="5" max="10000" oninput="calculateSingleDigitTotals()">
                    </div>
                    <div class="digit-pill-box">
                        <span class="digit-circle-badge">4</span>
                        <input type="number" class="digit-points-input single-digit-inp" data-digit="4" placeholder="Min ₹5" min="5" max="10000" oninput="calculateSingleDigitTotals()">
                    </div>
                    <div class="digit-pill-box">
                        <span class="digit-circle-badge">6</span>
                        <input type="number" class="digit-points-input single-digit-inp" data-digit="6" placeholder="Min ₹5" min="5" max="10000" oninput="calculateSingleDigitTotals()">
                    </div>
                    <div class="digit-pill-box">
                        <span class="digit-circle-badge">8</span>
                        <input type="number" class="digit-points-input single-digit-inp" data-digit="8" placeholder="Min ₹5" min="5" max="10000" oninput="calculateSingleDigitTotals()">
                    </div>
                    <div class="digit-pill-box">
                        <span class="digit-circle-badge">0</span>
                        <input type="number" class="digit-points-input single-digit-inp" data-digit="0" placeholder="Min ₹5" min="5" max="10000" oninput="calculateSingleDigitTotals()">
                    </div>
                </div>
            </div>
        `;
    }

    window.calculateSingleDigitTotals = function() {
        let count = 0;
        let totalAmt = 0;
        const inputs = document.querySelectorAll('.single-digit-inp');
        inputs.forEach(inp => {
            const val = parseFloat(inp.value);
            if (!isNaN(val) && val >= 5) {
                count++;
                totalAmt += val;
            }
        });
        updateBiddingTotals(count, totalAmt);
    };

    // 2. Bulk Keypad Renderer (Screenshots 2, 4, 5)
    function renderBulkKeypadLayout() {
        return `
            <div class="bulk-keypad-wrap">
                <div class="bulk-input-block">
                    <div style="display: flex; justify-content: space-between; align-items: center;">
                        <label class="bulk-input-lbl">Enter Amount (₹)</label>
                        <span style="font-size: 11px; color: #64748B; font-weight: 600;">Min ₹5 - Max ₹10,000</span>
                    </div>
                    <div class="bulk-pill-input-box">
                        <span class="currency-symbol">₹</span>
                        <input type="number" id="bulkPointsInput" class="bulk-pill-input" placeholder="Min ₹5" min="5" max="10000" oninput="calculateBulkTotals()">
                    </div>
                    <div class="quick-points-chips">
                        <button type="button" class="points-chip min-chip" onclick="setDirectAmount(5, 'bulkPointsInput')">Min ₹5</button>
                        <button type="button" class="points-chip" onclick="applyQuickPointsPreset(10, 'bulkPointsInput')">+₹10</button>
                        <button type="button" class="points-chip" onclick="applyQuickPointsPreset(50, 'bulkPointsInput')">+₹50</button>
                        <button type="button" class="points-chip" onclick="applyQuickPointsPreset(100, 'bulkPointsInput')">+₹100</button>
                        <button type="button" class="points-chip" onclick="applyQuickPointsPreset(500, 'bulkPointsInput')">+₹500</button>
                        <button type="button" class="points-chip clear-chip" onclick="applyQuickPointsPreset(0, 'bulkPointsInput')"><i class="fa-solid fa-rotate-left"></i> Clear</button>
                    </div>
                </div>
                <div class="bulk-digits-header">
                    <span class="digits-lbl">Select Digits (0–9)</span>
                    <button type="button" class="btn-clear-digits" onclick="clearAllBulkKeys()">Clear Digits</button>
                </div>
                <div class="bulk-keypad-grid">
                    <button type="button" class="bulk-key-btn" data-key="1" onclick="toggleBulkKey(this)">1</button>
                    <button type="button" class="bulk-key-btn" data-key="2" onclick="toggleBulkKey(this)">2</button>
                    <button type="button" class="bulk-key-btn" data-key="3" onclick="toggleBulkKey(this)">3</button>
                    <button type="button" class="bulk-key-btn" data-key="4" onclick="toggleBulkKey(this)">4</button>
                    <button type="button" class="bulk-key-btn" data-key="5" onclick="toggleBulkKey(this)">5</button>
                    <button type="button" class="bulk-key-btn" data-key="6" onclick="toggleBulkKey(this)">6</button>
                    <button type="button" class="bulk-key-btn" data-key="7" onclick="toggleBulkKey(this)">7</button>
                    <button type="button" class="bulk-key-btn" data-key="8" onclick="toggleBulkKey(this)">8</button>
                    <button type="button" class="bulk-key-btn" data-key="9" onclick="toggleBulkKey(this)">9</button>
                    <button type="button" class="bulk-key-btn" data-key="0" onclick="toggleBulkKey(this)">0</button>
                </div>
            </div>
        `;
    }

    window.toggleBulkKey = function(btn) {
        const key = btn.getAttribute('data-key');
        if (selectedBulkKeys.has(key)) {
            selectedBulkKeys.delete(key);
            btn.classList.remove('active');
        } else {
            selectedBulkKeys.add(key);
            btn.classList.add('active');
        }
        calculateBulkTotals();
    };

    window.clearAllBulkKeys = function() {
        selectedBulkKeys.clear();
        document.querySelectorAll('.bulk-key-btn').forEach(btn => btn.classList.remove('active'));
        calculateBulkTotals();
    };

    window.calculateBulkTotals = function() {
        const ptsInput = document.getElementById('bulkPointsInput');
        const pts = ptsInput ? parseFloat(ptsInput.value) : 0;
        const validPts = (!isNaN(pts) && pts >= 5) ? pts : 0;
        const count = selectedBulkKeys.size;
        const totalAmt = count * validPts;
        updateBiddingTotals(count, totalAmt);
    };

    // 3. Add Bid Renderer (Screenshot 3 - Pana, Jodi, etc.)
    function renderAddBidLayout(fieldLabel, fieldPlaceholder, maxLength) {
        return `
            <div class="add-bid-game-wrap">
                <div class="add-bid-inputs-row">
                    <div class="add-bid-field">
                        <label class="add-bid-lbl">${fieldLabel}</label>
                        <div class="bulk-pill-input-box">
                            <input type="text" id="addBidDigitInput" inputmode="numeric" class="bulk-pill-input" placeholder="${fieldPlaceholder}" ${maxLength ? `maxlength="${maxLength}"` : ''}>
                        </div>
                    </div>
                    <div class="add-bid-field">
                        <label class="add-bid-lbl">Enter Amount (₹)</label>
                        <div class="bulk-pill-input-box">
                            <span class="currency-symbol">₹</span>
                            <input type="number" id="addBidPointsInput" inputmode="numeric" class="bulk-pill-input" placeholder="Min ₹5" min="5" max="10000">
                        </div>
                    </div>
                </div>
                <div class="quick-points-chips" style="margin-top: 6px;">
                    <button type="button" class="points-chip min-chip" onclick="setDirectAmount(5, 'addBidPointsInput')">Min ₹5</button>
                    <button type="button" class="points-chip" onclick="applyQuickPointsPreset(10, 'addBidPointsInput')">+₹10</button>
                    <button type="button" class="points-chip" onclick="applyQuickPointsPreset(50, 'addBidPointsInput')">+₹50</button>
                    <button type="button" class="points-chip" onclick="applyQuickPointsPreset(100, 'addBidPointsInput')">+₹100</button>
                    <button type="button" class="points-chip" onclick="applyQuickPointsPreset(500, 'addBidPointsInput')">+₹500</button>
                    <button type="button" class="points-chip clear-chip" onclick="applyQuickPointsPreset(0, 'addBidPointsInput')"><i class="fa-solid fa-rotate-left"></i> Clear</button>
                </div>
                <button type="button" class="btn-add-bid" onclick="addPendingBid()" style="margin-top: 10px;">
                    <i class="fa-solid fa-plus"></i> ADD SELECTION
                </button>
                <div class="pending-bids-list" id="pendingBidsContainer">
                    <div style="text-align: center; color: #94A3B8; font-size: 13px; padding: 10px;">
                        No selections added yet. Enter details above and click ADD SELECTION.
                    </div>
                </div>
            </div>
        `;
    }

    window.addPendingBid = function() {
        const digInput = document.getElementById('addBidDigitInput');
        const ptsInput = document.getElementById('addBidPointsInput');
        if (!digInput || !ptsInput) return;

        const dig = digInput.value.trim();
        const pts = parseFloat(ptsInput.value);

        if (!dig) {
            window.uiNotice('⚠️ Please enter number / digit / pana!');
            return;
        }
        if (isNaN(pts) || pts < 5) {
            window.uiNotice('⚠️ Minimum bid amount is ₹5!');
            return;
        }
        if (pts > 10000) {
            window.uiNotice('⚠️ Maximum bid amount is ₹10,000!');
            return;
        }

        const sessionSelect = document.getElementById('biddingSessionSelect');
        const curSession = sessionSelect ? sessionSelect.value : 'CLOSE';

        pendingBidsList.push({
            digit: dig,
            amount: pts,
            session: curSession
        });

        digInput.value = '';
        digInput.focus();
        renderPendingBids();
    };

    window.deletePendingBid = function(idx) {
        pendingBidsList.splice(idx, 1);
        renderPendingBids();
    };

    function renderPendingBids() {
        const container = document.getElementById('pendingBidsContainer');
        if (!container) return;

        if (pendingBidsList.length === 0) {
            container.innerHTML = `<div style="text-align: center; color: #94A3B8; font-size: 13px; padding: 10px;">No selections added yet. Enter details above and click ADD SELECTION.</div>`;
        } else {
            container.innerHTML = pendingBidsList.map((b, i) => `
                <div class="pending-bid-item">
                    <div class="pending-bid-info">
                        <span class="pending-bid-badge">${escapeHtml(b.session)}</span>
                        <span>Selection: <strong>${escapeHtml(b.digit)}</strong></span>
                    </div>
                    <div style="display: flex; align-items: center; gap: 10px;">
                        <span style="color: #B71C1C; font-weight: 800;">₹${b.amount.toFixed(2)}</span>
                        <button type="button" class="btn-delete-bid" onclick="deletePendingBid(${i})" title="Delete">
                            <i class="fa-solid fa-trash-can"></i>
                        </button>
                    </div>
                </div>
            `).join('');
        }

        const totalCount = pendingBidsList.length;
        const totalAmt = pendingBidsList.reduce((sum, b) => sum + b.amount, 0);
        updateBiddingTotals(totalCount, totalAmt);
    }

    // 4. Motor Games Renderer (Screenshots 2 & 3: SP Motor, DP Motor)
    function renderMotorLayout(gameType) {
        return `
            <div class="motor-game-wrap">
                <div class="add-bid-inputs-row">
                    <div class="add-bid-field">
                        <label class="add-bid-lbl">Enter Digits (Min 4)</label>
                        <div class="bulk-pill-input-box">
                            <input type="text" id="motorDigitsInput" inputmode="numeric" class="bulk-pill-input" placeholder="0123456789" maxlength="10">
                        </div>
                    </div>
                    <div class="add-bid-field">
                        <label class="add-bid-lbl">Enter Points</label>
                        <div class="bulk-pill-input-box">
                            <input type="number" id="motorPointsInput" inputmode="numeric" class="bulk-pill-input" placeholder="₹5-₹10000" min="5" max="10000">
                        </div>
                    </div>
                </div>
                <div class="motor-hint-text">Enter 4–10 unique digits •</div>
                <button type="button" class="btn-add-bid" onclick="addMotorBid('${gameType}')">
                    ADD BID
                </button>
                <div class="pending-bids-list" id="pendingBidsContainer">
                    <div style="text-align: center; color: #94A3B8; font-size: 13px; padding: 10px;">
                        No bids added yet. Enter details above and click ADD BID.
                    </div>
                </div>
            </div>
        `;
    }

    window.addMotorBid = function(gameType) {
        const digInp = document.getElementById('motorDigitsInput');
        const ptsInp = document.getElementById('motorPointsInput');
        if (!digInp || !ptsInp) return;

        const raw = digInp.value.trim();
        const pts = parseFloat(ptsInp.value);

        const uniqueDigits = Array.from(new Set(raw.replace(/\D/g, '').split('')));
        if (uniqueDigits.length < 4) {
            window.uiNotice('⚠️ Please enter at least 4 unique digits (e.g. 1234)!');
            return;
        }
        if (isNaN(pts) || pts < 5) {
            window.uiNotice('⚠️ Minimum bid amount is ₹5!');
            return;
        }
        if (pts > 10000) {
            window.uiNotice('⚠️ Maximum bid amount is ₹10,000!');
            return;
        }

        const sessionSelect = document.getElementById('biddingSessionSelect');
        const curSession = sessionSelect ? sessionSelect.value : 'CLOSE';
        const motorStr = uniqueDigits.join('');

        pendingBidsList.push({
            digit: `${gameType} (${motorStr})`,
            amount: pts,
            session: curSession
        });

        digInp.value = '';
        renderPendingBids();
    };

    // 5. Odd Even Renderer (Screenshot 4)
    function renderOddEvenLayout() {
        return `
            <div class="odd-even-game-wrap">
                <div class="bulk-input-block">
                    <label class="bulk-input-lbl" for="oddEvenPointsInput">Points per digit</label>
                    <div class="bulk-pill-input-box">
                        <input type="number" id="oddEvenPointsInput" inputmode="numeric" class="bulk-pill-input" placeholder="₹5-₹10000" min="5" max="10000">
                    </div>
                </div>
                <div class="odd-even-checks-row">
                    <label class="custom-checkbox-lbl">
                        <input type="checkbox" id="checkAddOddDigits" class="custom-chk" checked>
                        <span>Add Odd Digits</span>
                    </label>
                    <label class="custom-checkbox-lbl">
                        <input type="checkbox" id="checkAddEvenDigits" class="custom-chk">
                        <span>Add Even Digits</span>
                    </label>
                </div>
                <button type="button" class="btn-add-bid" onclick="addOddEvenBid()">
                    ADD BID
                </button>
                <div class="pending-bids-list" id="pendingBidsContainer">
                    <div style="text-align: center; color: #94A3B8; font-size: 13px; padding: 10px;">
                        No bids added yet. Enter points, select checkbox and click ADD BID.
                    </div>
                </div>
            </div>
        `;
    }

    window.addOddEvenBid = function() {
        const ptsInp = document.getElementById('oddEvenPointsInput');
        const oddChk = document.getElementById('checkAddOddDigits');
        const evenChk = document.getElementById('checkAddEvenDigits');
        if (!ptsInp) return;

        const pts = parseFloat(ptsInp.value);
        if (isNaN(pts) || pts < 5) {
            window.uiNotice('⚠️ Minimum bid amount is ₹5!');
            return;
        }
        if (pts > 10000) {
            window.uiNotice('⚠️ Maximum bid amount is ₹10,000!');
            return;
        }

        const isOdd = oddChk && oddChk.checked;
        const isEven = evenChk && evenChk.checked;

        if (!isOdd && !isEven) {
            window.uiNotice('⚠️ Please select at least one: Add Odd Digits or Add Even Digits!');
            return;
        }

        const sessionSelect = document.getElementById('biddingSessionSelect');
        const curSession = sessionSelect ? sessionSelect.value : 'CLOSE';

        if (isOdd) {
            [1, 3, 5, 7, 9].forEach(d => {
                pendingBidsList.push({
                    digit: String(d),
                    amount: pts,
                    session: curSession
                });
            });
        }

        if (isEven) {
            [0, 2, 4, 6, 8].forEach(d => {
                pendingBidsList.push({
                    digit: String(d),
                    amount: pts,
                    session: curSession
                });
            });
        }

        renderPendingBids();
    };

    // 6. SP DP TP Renderer (Screenshot 5)
    function renderSpDpTpLayout() {
        return `
            <div class="sp-dp-tp-game-wrap">
                <div class="bet-types-section">
                    <label class="bulk-input-lbl">Select Bet Types</label>
                    <div class="bet-types-checks-row">
                        <label class="custom-checkbox-lbl">
                            <input type="checkbox" id="chkSP" class="custom-chk" checked>
                            <span>SP</span>
                        </label>
                        <label class="custom-checkbox-lbl">
                            <input type="checkbox" id="chkDP" class="custom-chk">
                            <span>DP</span>
                        </label>
                        <label class="custom-checkbox-lbl">
                            <input type="checkbox" id="chkTP" class="custom-chk">
                            <span>TP</span>
                        </label>
                    </div>
                </div>
                <div class="add-bid-inputs-row">
                    <div class="add-bid-field">
                        <label class="add-bid-lbl">Enter Digit (0-9)</label>
                        <div class="bulk-pill-input-box">
                            <input type="number" id="spDpTpDigitInput" inputmode="numeric" class="bulk-pill-input" placeholder="0-9" min="0" max="9" maxlength="1">
                        </div>
                    </div>
                    <div class="add-bid-field">
                        <label class="add-bid-lbl">Enter Points</label>
                        <div class="bulk-pill-input-box">
                            <input type="number" id="spDpTpPointsInput" inputmode="numeric" class="bulk-pill-input" placeholder="₹5-₹10000" min="5" max="10000">
                        </div>
                    </div>
                </div>
                <div class="motor-hint-text">Single digit from 0 to 9</div>
                <button type="button" class="btn-add-bid" onclick="addSpDpTpBid()">
                    ADD BID
                </button>
                <div class="pending-bids-list" id="pendingBidsContainer">
                    <div style="text-align: center; color: #94A3B8; font-size: 13px; padding: 10px;">
                        No bids added yet. Enter details above and click ADD BID.
                    </div>
                </div>
            </div>
        `;
    }

    window.addSpDpTpBid = function() {
        const digInp = document.getElementById('spDpTpDigitInput');
        const ptsInp = document.getElementById('spDpTpPointsInput');
        const spChk = document.getElementById('chkSP');
        const dpChk = document.getElementById('chkDP');
        const tpChk = document.getElementById('chkTP');
        if (!digInp || !ptsInp) return;

        const dig = digInp.value.trim();
        const pts = parseFloat(ptsInp.value);

        if (dig === '' || isNaN(parseInt(dig)) || parseInt(dig) < 0 || parseInt(dig) > 9) {
            window.uiNotice('⚠️ Please enter a single digit from 0 to 9!');
            return;
        }

        if (isNaN(pts) || pts < 5) {
            window.uiNotice('⚠️ Minimum bid amount is ₹5!');
            return;
        }
        if (pts > 10000) {
            window.uiNotice('⚠️ Maximum bid amount is ₹10,000!');
            return;
        }

        const types = [];
        if (spChk && spChk.checked) types.push('SP');
        if (dpChk && dpChk.checked) types.push('DP');
        if (tpChk && tpChk.checked) types.push('TP');

        if (types.length === 0) {
            window.uiNotice('⚠️ Please select at least one Bet Type (SP, DP, or TP)!');
            return;
        }

        const sessionSelect = document.getElementById('biddingSessionSelect');
        const curSession = sessionSelect ? sessionSelect.value : 'CLOSE';

        types.forEach(t => {
            pendingBidsList.push({
                digit: `${t}-${dig}`,
                amount: pts,
                session: curSession
            });
        });

        digInp.value = '';
        renderPendingBids();
    };

    // 7. Choice Pana Renderer (Screenshot matching: Checkboxes SP, DP, TP + 3 digit inputs + Points & ADD BID side by side)
    function renderChoicePanaLayout() {
        return `
            <div class="choice-pana-wrap">
                <div class="bet-types-section" style="margin-bottom: 8px;">
                    <div class="bet-types-checks-row" style="margin: 0; gap: 28px;">
                        <label class="custom-checkbox-lbl">
                            <input type="checkbox" id="choiceChkSP" class="custom-chk" checked>
                            <span>SP</span>
                        </label>
                        <label class="custom-checkbox-lbl">
                            <input type="checkbox" id="choiceChkDP" class="custom-chk">
                            <span>DP</span>
                        </label>
                        <label class="custom-checkbox-lbl">
                            <input type="checkbox" id="choiceChkTP" class="custom-chk">
                            <span>TP</span>
                        </label>
                    </div>
                </div>
                
                <div class="choice-digits-row">
                    <div class="choice-digit-col">
                        <label class="add-bid-lbl">Left digit</label>
                        <div class="bulk-pill-input-box">
                            <input type="number" id="choiceLeftDigit" inputmode="numeric" class="bulk-pill-input" placeholder="Left digit" min="0" max="9" maxlength="1" oninput="if(this.value.length>1)this.value=this.value.slice(0,1)">
                        </div>
                    </div>
                    <div class="choice-digit-col">
                        <label class="add-bid-lbl">Middle digit</label>
                        <div class="bulk-pill-input-box">
                            <input type="number" id="choiceMiddleDigit" inputmode="numeric" class="bulk-pill-input" placeholder="Middle digit" min="0" max="9" maxlength="1" oninput="if(this.value.length>1)this.value=this.value.slice(0,1)">
                        </div>
                    </div>
                    <div class="choice-digit-col">
                        <label class="add-bid-lbl">Right digit</label>
                        <div class="bulk-pill-input-box">
                            <input type="number" id="choiceRightDigit" inputmode="numeric" class="bulk-pill-input" placeholder="Right digit" min="0" max="9" maxlength="1" oninput="if(this.value.length>1)this.value=this.value.slice(0,1)">
                        </div>
                    </div>
                </div>

                <div class="choice-action-row">
                    <div class="choice-action-pts">
                        <label class="add-bid-lbl">Enter Points</label>
                        <div class="bulk-pill-input-box">
                            <input type="number" id="choicePointsInput" inputmode="numeric" class="bulk-pill-input" placeholder="₹5-₹10000" min="5" max="10000">
                        </div>
                    </div>
                    <div class="choice-action-btn-col">
                        <button type="button" class="btn-add-bid" onclick="addChoicePanaBid()">
                            ADD BID
                        </button>
                    </div>
                </div>

                <div class="pending-bids-list" id="pendingBidsContainer" style="margin-top: 14px;">
                    <div style="text-align: center; color: #94A3B8; font-size: 13px; padding: 10px;">
                        No bids added yet. Enter details above and click ADD BID.
                    </div>
                </div>
            </div>
        `;
    }

    window.addChoicePanaBid = function() {
        const leftInp = document.getElementById('choiceLeftDigit');
        const midInp = document.getElementById('choiceMiddleDigit');
        const rightInp = document.getElementById('choiceRightDigit');
        const ptsInp = document.getElementById('choicePointsInput');
        const spChk = document.getElementById('choiceChkSP');
        const dpChk = document.getElementById('choiceChkDP');
        const tpChk = document.getElementById('choiceChkTP');
        if (!ptsInp) return;

        const left = leftInp ? leftInp.value.trim() : '';
        const mid = midInp ? midInp.value.trim() : '';
        const right = rightInp ? rightInp.value.trim() : '';
        const pts = parseFloat(ptsInp.value);

        if (!left && !mid && !right) {
            window.uiNotice('⚠️ Please enter at least one digit (Left, Middle, or Right)!');
            return;
        }

        if (isNaN(pts) || pts < 5) {
            window.uiNotice('⚠️ Minimum bid amount is ₹5!');
            return;
        }
        if (pts > 10000) {
            window.uiNotice('⚠️ Maximum bid amount is ₹10,000!');
            return;
        }

        const types = [];
        if (spChk && spChk.checked) types.push('SP');
        if (dpChk && dpChk.checked) types.push('DP');
        if (tpChk && tpChk.checked) types.push('TP');

        if (types.length === 0) {
            window.uiNotice('⚠️ Please select at least one Bet Type (SP, DP, or TP)!');
            return;
        }

        const sessionSelect = document.getElementById('biddingSessionSelect');
        const curSession = sessionSelect ? sessionSelect.value : 'CLOSE';
        const panaStr = `${left || '*'}${mid || '*'}${right || '*'}`;

        types.forEach(t => {
            pendingBidsList.push({
                digit: `${t}-${panaStr}`,
                amount: pts,
                session: curSession
            });
        });

        if (leftInp) leftInp.value = '';
        if (midInp) midInp.value = '';
        if (rightInp) rightInp.value = '';
        renderPendingBids();
    };

    // 8. Red Bracket Renderer (Screenshot matching: BID ON ALL BRACKETS checkbox + Red Bracket input + Points + ADD BID)
    function renderRedBracketLayout() {
        return `
            <div class="red-bracket-wrap">
                <div class="red-bracket-checkbox-row">
                    <label class="custom-checkbox-lbl">
                        <input type="checkbox" id="chkBidAllBrackets" class="custom-chk" onchange="toggleBidAllBrackets(this)">
                        <span>BID ON ALL BRACKETS</span>
                    </label>
                </div>
                <div class="add-bid-inputs-row">
                    <div class="add-bid-field">
                        <label class="add-bid-lbl">Enter Red Bracket</label>
                        <div class="bulk-pill-input-box">
                            <input type="text" id="redBracketInput" inputmode="numeric" class="bulk-pill-input" placeholder="Red Bracket" maxlength="2">
                        </div>
                    </div>
                    <div class="add-bid-field">
                        <label class="add-bid-lbl">Enter Points</label>
                        <div class="bulk-pill-input-box">
                            <input type="number" id="redBracketPointsInput" inputmode="numeric" class="bulk-pill-input" placeholder="₹5-₹10000" min="5" max="10000">
                        </div>
                    </div>
                </div>
                <button type="button" class="btn-add-bid" onclick="addRedBracketBid()">
                    ADD BID
                </button>
                <div class="pending-bids-list" id="pendingBidsContainer">
                    <div style="text-align: center; color: #94A3B8; font-size: 13px; padding: 10px;">
                        No bids added yet. Enter details above and click ADD BID.
                    </div>
                </div>
            </div>
        `;
    }

    window.toggleBidAllBrackets = function(chk) {
        const inp = document.getElementById('redBracketInput');
        if (!inp) return;
        if (chk.checked) {
            inp.value = 'ALL BRACKETS (20)';
            inp.disabled = true;
        } else {
            inp.value = '';
            inp.disabled = false;
            inp.focus();
        }
    };

    window.addRedBracketBid = function() {
        const chk = document.getElementById('chkBidAllBrackets');
        const inp = document.getElementById('redBracketInput');
        const ptsInp = document.getElementById('redBracketPointsInput');
        if (!ptsInp) return;

        const pts = parseFloat(ptsInp.value);
        if (isNaN(pts) || pts < 5) {
            window.uiNotice('⚠️ Minimum bid amount is ₹5!');
            return;
        }
        if (pts > 10000) {
            window.uiNotice('⚠️ Maximum bid amount is ₹10,000!');
            return;
        }

        const sessionSelect = document.getElementById('biddingSessionSelect');
        const curSession = sessionSelect ? sessionSelect.value : 'CLOSE';

        if (chk && chk.checked) {
            const allRed = ['00', '11', '22', '33', '44', '55', '66', '77', '88', '99', '05', '50', '16', '61', '27', '72', '38', '83', '49', '94'];
            allRed.forEach(brk => {
                pendingBidsList.push({
                    digit: brk,
                    amount: pts,
                    session: curSession
                });
            });
        } else {
            const val = inp ? inp.value.trim() : '';
            if (!val || val.length !== 2) {
                window.uiNotice('⚠️ Please enter a 2-digit Red Bracket (e.g. 11, 22, 16)!');
                return;
            }
            pendingBidsList.push({
                digit: val,
                amount: pts,
                session: curSession
            });
            if (inp) inp.value = '';
        }

        renderPendingBids();
    };

    // 9. Half Sangam Renderer (Screenshot matching: Mode pill + Open Pana/Digit + Close Digit/Pana + Enter Points + ADD BID)
    let currentHalfSangamMode = 'PANA_DIGIT';
    function renderHalfSangamLayout() {
        currentHalfSangamMode = 'PANA_DIGIT';
        return `
            <div class="half-sangam-wrap">
                <div class="half-sangam-row">
                    <div class="add-bid-field">
                        <label class="add-bid-lbl">Mode</label>
                        <button type="button" class="mode-toggle-pill" id="halfSangamModeBtn" onclick="toggleHalfSangamMode()">
                            Pana + Digit
                        </button>
                    </div>
                    <div class="add-bid-field">
                        <label class="add-bid-lbl" id="halfSangamCol1Lbl">Open Pana</label>
                        <div class="bulk-pill-input-box">
                            <input type="text" id="halfSangamCol1Input" inputmode="numeric" class="bulk-pill-input" placeholder="Enter 3-digit pana" maxlength="3">
                        </div>
                    </div>
                    <div class="add-bid-field">
                        <label class="add-bid-lbl" id="halfSangamCol2Lbl">Close Digit</label>
                        <div class="bulk-pill-input-box">
                            <input type="text" id="halfSangamCol2Input" inputmode="numeric" class="bulk-pill-input" placeholder="Enter 1-digit number" maxlength="1">
                        </div>
                    </div>
                </div>
                <div class="bulk-input-block">
                    <label class="bulk-input-lbl">Enter Points</label>
                    <div class="bulk-pill-input-box">
                        <input type="number" id="halfSangamPointsInput" inputmode="numeric" class="bulk-pill-input" placeholder="₹5-₹10000" min="5" max="10000">
                    </div>
                </div>
                <button type="button" class="btn-add-bid" onclick="addHalfSangamBid()">
                    ADD BID
                </button>
                <div class="pending-bids-list" id="pendingBidsContainer">
                    <div style="text-align: center; color: #94A3B8; font-size: 13px; padding: 10px;">
                        No bids added yet. Enter details above and click ADD BID.
                    </div>
                </div>
            </div>
        `;
    }

    window.toggleHalfSangamMode = function() {
        const btn = document.getElementById('halfSangamModeBtn');
        const lbl1 = document.getElementById('halfSangamCol1Lbl');
        const inp1 = document.getElementById('halfSangamCol1Input');
        const lbl2 = document.getElementById('halfSangamCol2Lbl');
        const inp2 = document.getElementById('halfSangamCol2Input');

        if (currentHalfSangamMode === 'PANA_DIGIT') {
            currentHalfSangamMode = 'DIGIT_PANA';
            if (btn) btn.textContent = 'Digit + Pana';
            if (lbl1) lbl1.textContent = 'Open Digit';
            if (inp1) { inp1.placeholder = 'Enter 1-digit number'; inp1.maxLength = 1; inp1.value = ''; }
            if (lbl2) lbl2.textContent = 'Close Pana';
            if (inp2) { inp2.placeholder = 'Enter 3-digit pana'; inp2.maxLength = 3; inp2.value = ''; }
        } else {
            currentHalfSangamMode = 'PANA_DIGIT';
            if (btn) btn.textContent = 'Pana + Digit';
            if (lbl1) lbl1.textContent = 'Open Pana';
            if (inp1) { inp1.placeholder = 'Enter 3-digit pana'; inp1.maxLength = 3; inp1.value = ''; }
            if (lbl2) lbl2.textContent = 'Close Digit';
            if (inp2) { inp2.placeholder = 'Enter 1-digit number'; inp2.maxLength = 1; inp2.value = ''; }
        }
    };

    window.addHalfSangamBid = function() {
        const inp1 = document.getElementById('halfSangamCol1Input');
        const inp2 = document.getElementById('halfSangamCol2Input');
        const ptsInp = document.getElementById('halfSangamPointsInput');
        if (!inp1 || !inp2 || !ptsInp) return;

        const val1 = inp1.value.trim();
        const val2 = inp2.value.trim();
        const pts = parseFloat(ptsInp.value);

        if (!val1 || !val2) {
            window.uiNotice('⚠️ Please enter both values!');
            return;
        }
        if (isNaN(pts) || pts < 5) {
            window.uiNotice('⚠️ Minimum bid amount is ₹5!');
            return;
        }
        if (pts > 10000) {
            window.uiNotice('⚠️ Maximum bid amount is ₹10,000!');
            return;
        }

        const sessionSelect = document.getElementById('biddingSessionSelect');
        const curSession = sessionSelect ? sessionSelect.value : 'CLOSE';

        pendingBidsList.push({
            digit: `${val1} × ${val2}`,
            amount: pts,
            session: curSession
        });

        inp1.value = '';
        inp2.value = '';
        renderPendingBids();
    };

    // 10. Full Sangam Renderer (Screenshot matching: Open Pana + Close Pana + Points + ADD BID)
    function renderFullSangamLayout() {
        return `
            <div class="full-sangam-wrap">
                <div class="add-bid-inputs-row">
                    <div class="add-bid-field">
                        <label class="add-bid-lbl">Open Pana</label>
                        <div class="bulk-pill-input-box">
                            <input type="text" id="fullSangamOpenInput" inputmode="numeric" class="bulk-pill-input" placeholder="Open Pana" maxlength="3">
                        </div>
                    </div>
                    <div class="add-bid-field">
                        <label class="add-bid-lbl">Close Pana</label>
                        <div class="bulk-pill-input-box">
                            <input type="text" id="fullSangamCloseInput" inputmode="numeric" class="bulk-pill-input" placeholder="Close Pana" maxlength="3">
                        </div>
                    </div>
                </div>
                <div class="bulk-input-block">
                    <label class="bulk-input-lbl">Enter Points</label>
                    <div class="bulk-pill-input-box">
                        <input type="number" id="fullSangamPointsInput" inputmode="numeric" class="bulk-pill-input" placeholder="₹5-₹10000" min="5" max="10000">
                    </div>
                </div>
                <button type="button" class="btn-add-bid" onclick="addFullSangamBid()">
                    ADD BID
                </button>
                <div class="pending-bids-list" id="pendingBidsContainer">
                    <div style="text-align: center; color: #94A3B8; font-size: 13px; padding: 10px;">
                        No bids added yet. Enter details above and click ADD BID.
                    </div>
                </div>
            </div>
        `;
    }

    window.addFullSangamBid = function() {
        const openInp = document.getElementById('fullSangamOpenInput');
        const closeInp = document.getElementById('fullSangamCloseInput');
        const ptsInp = document.getElementById('fullSangamPointsInput');
        if (!openInp || !closeInp || !ptsInp) return;

        const openVal = openInp.value.trim();
        const closeVal = closeInp.value.trim();
        const pts = parseFloat(ptsInp.value);

        if (openVal.length !== 3 || closeVal.length !== 3) {
            window.uiNotice('⚠️ Please enter valid 3-digit Open Pana and 3-digit Close Pana!');
            return;
        }
        if (isNaN(pts) || pts < 5) {
            window.uiNotice('⚠️ Minimum bid amount is ₹5!');
            return;
        }
        if (pts > 10000) {
            window.uiNotice('⚠️ Maximum bid amount is ₹10,000!');
            return;
        }

        const sessionSelect = document.getElementById('biddingSessionSelect');
        const curSession = sessionSelect ? sessionSelect.value : 'CLOSE';

        pendingBidsList.push({
            digit: `${openVal} × ${closeVal}`,
            amount: pts,
            session: curSession
        });

        openInp.value = '';
        closeInp.value = '';
        renderPendingBids();
    };

    // 11. Digit Based Jodi Renderer (Screenshot matching: Left digit + Right digit + Points in 1 row + ADD BID)
    function renderDigitBasedJodiLayout() {
        return `
            <div class="digit-based-jodi-wrap">
                <div class="digit-based-jodi-row">
                    <div class="add-bid-field">
                        <label class="add-bid-lbl">Left digit</label>
                        <div class="bulk-pill-input-box">
                            <input type="number" id="digitJodiLeft" inputmode="numeric" class="bulk-pill-input" placeholder="Enter left digit" min="0" max="9" maxlength="1" oninput="if(this.value.length>1)this.value=this.value.slice(0,1)">
                        </div>
                    </div>
                    <div class="add-bid-field">
                        <label class="add-bid-lbl">Right digit</label>
                        <div class="bulk-pill-input-box">
                            <input type="number" id="digitJodiRight" inputmode="numeric" class="bulk-pill-input" placeholder="Enter right digit" min="0" max="9" maxlength="1" oninput="if(this.value.length>1)this.value=this.value.slice(0,1)">
                        </div>
                    </div>
                    <div class="add-bid-field">
                        <label class="add-bid-lbl">Enter Points</label>
                        <div class="bulk-pill-input-box">
                            <input type="number" id="digitJodiPoints" inputmode="numeric" class="bulk-pill-input" placeholder="₹5-₹10000" min="5" max="10000">
                        </div>
                    </div>
                </div>
                <button type="button" class="btn-add-bid" onclick="addEdgeDigitJodiBid()">
                    ADD BID
                </button>
                <div class="pending-bids-list" id="pendingBidsContainer">
                    <div style="text-align: center; color: #94A3B8; font-size: 13px; padding: 10px;">
                        No bids added yet. Enter details above and click ADD BID.
                    </div>
                </div>
            </div>
        `;
    }

    window.addEdgeDigitJodiBid = function() {
        const leftInp = document.getElementById('digitJodiLeft');
        const rightInp = document.getElementById('digitJodiRight');
        const ptsInp = document.getElementById('digitJodiPoints');
        if (!ptsInp) return;

        const left = leftInp ? leftInp.value.trim() : '';
        const right = rightInp ? rightInp.value.trim() : '';
        const pts = parseFloat(ptsInp.value);

        if (left === '' && right === '') {
            window.uiNotice('⚠️ Please enter Left digit, Right digit, or both!');
            return;
        }
        if (isNaN(pts) || pts < 5) {
            window.uiNotice('⚠️ Minimum bid amount is ₹5!');
            return;
        }
        if (pts > 10000) {
            window.uiNotice('⚠️ Maximum bid amount is ₹10,000!');
            return;
        }

        const sessionSelect = document.getElementById('biddingSessionSelect');
        const curSession = sessionSelect ? sessionSelect.value : 'CLOSE';

        if (left !== '' && right !== '') {
            pendingBidsList.push({
                digit: `${left}${right}`,
                amount: pts,
                session: curSession
            });
        } else if (left !== '') {
            for (let r = 0; r <= 9; r++) {
                pendingBidsList.push({
                    digit: `${left}${r}`,
                    amount: pts,
                    session: curSession
                });
            }
        } else if (right !== '') {
            for (let l = 0; l <= 9; l++) {
                pendingBidsList.push({
                    digit: `${l}${right}`,
                    amount: pts,
                    session: curSession
                });
            }
        }

        if (leftInp) leftInp.value = '';
        if (rightInp) rightInp.value = '';
        renderPendingBids();
    };

    // 12. Group Jodi Renderer (Screenshot matching: Enter Jodi + Enter Points + ADD BID in single horizontal row)
    function renderGroupJodiLayout() {
        return `
            <div class="group-jodi-wrap">
                <div class="group-jodi-row">
                    <div class="add-bid-field">
                        <label class="add-bid-lbl">Enter Jodi</label>
                        <div class="bulk-pill-input-box">
                            <input type="text" id="groupJodiInput" inputmode="numeric" class="bulk-pill-input" placeholder="Group Jodi (e.g. 12)" maxlength="2">
                        </div>
                    </div>
                    <div class="add-bid-field">
                        <label class="add-bid-lbl">Enter Points</label>
                        <div class="bulk-pill-input-box">
                            <input type="number" id="groupJodiPointsInput" inputmode="numeric" class="bulk-pill-input" placeholder="₹5-₹10000" min="5" max="10000">
                        </div>
                    </div>
                    <div>
                        <button type="button" class="btn-add-bid" onclick="addGroupJodiBid()">
                            ADD BID
                        </button>
                    </div>
                </div>
                <div class="pending-bids-list" id="pendingBidsContainer" style="margin-top: 14px;">
                    <div style="text-align: center; color: #94A3B8; font-size: 13px; padding: 10px;">
                        No bids added yet. Enter details above and click ADD BID.
                    </div>
                </div>
            </div>
        `;
    }

    window.addGroupJodiBid = function() {
        const digInp = document.getElementById('groupJodiInput');
        const ptsInp = document.getElementById('groupJodiPointsInput');
        if (!digInp || !ptsInp) return;

        const val = digInp.value.trim();
        const pts = parseFloat(ptsInp.value);

        if (val.length !== 2) {
            window.uiNotice('⚠️ Please enter a 2-digit Jodi (e.g. 12, 34, 56)!');
            return;
        }
        if (isNaN(pts) || pts < 5) {
            window.uiNotice('⚠️ Minimum bid amount is ₹5!');
            return;
        }
        if (pts > 10000) {
            window.uiNotice('⚠️ Maximum bid amount is ₹10,000!');
            return;
        }

        const sessionSelect = document.getElementById('biddingSessionSelect');
        const curSession = sessionSelect ? sessionSelect.value : 'CLOSE';

        pendingBidsList.push({
            digit: val,
            amount: pts,
            session: curSession
        });

        digInp.value = '';
        renderPendingBids();
    };

    // 13. Jodi Digit Bulk Renderer (Screenshot matching: Enter Digit + Enter Points + ADD BID on same horizontal row)
    function renderJodiDigitBulkLayout() {
        return `
            <div class="group-jodi-wrap">
                <div class="group-jodi-row">
                    <div class="add-bid-field">
                        <label class="add-bid-lbl">Enter Digit</label>
                        <div class="bulk-pill-input-box">
                            <input type="text" id="jodiBulkDigitInput" inputmode="numeric" class="bulk-pill-input" placeholder="Jodi Digit">
                        </div>
                    </div>
                    <div class="add-bid-field">
                        <label class="add-bid-lbl">Enter Points</label>
                        <div class="bulk-pill-input-box">
                            <input type="number" id="jodiBulkPointsInput" inputmode="numeric" class="bulk-pill-input" placeholder="₹5-₹10000" min="5" max="10000">
                        </div>
                    </div>
                    <div>
                        <button type="button" class="btn-add-bid" onclick="addJodiDigitBulkBid()">
                            ADD BID
                        </button>
                    </div>
                </div>
                <div class="pending-bids-list" id="pendingBidsContainer" style="margin-top: 14px;">
                    <div style="text-align: center; color: #94A3B8; font-size: 13px; padding: 10px;">
                        No bids added yet. Enter details above and click ADD BID.
                    </div>
                </div>
            </div>
        `;
    }

    window.addJodiDigitBulkBid = function() {
        const digInp = document.getElementById('jodiBulkDigitInput');
        const ptsInp = document.getElementById('jodiBulkPointsInput');
        if (!digInp || !ptsInp) return;

        const raw = digInp.value.trim();
        const pts = parseFloat(ptsInp.value);

        if (!raw) {
            window.uiNotice('⚠️ Please enter Jodi Digit (e.g. 12, 34, 56)!');
            return;
        }
        if (isNaN(pts) || pts < 5) {
            window.uiNotice('⚠️ Minimum bid amount is ₹5!');
            return;
        }
        if (pts > 10000) {
            window.uiNotice('⚠️ Maximum bid amount is ₹10,000!');
            return;
        }

        const sessionSelect = document.getElementById('biddingSessionSelect');
        const curSession = sessionSelect ? sessionSelect.value : 'CLOSE';

        const tokens = raw.split(/[\s,]+/).filter(t => t.length > 0);
        if (tokens.length === 0) {
            window.uiNotice('⚠️ Please enter valid Jodi Digit(s)!');
            return;
        }

        tokens.forEach(tok => {
            pendingBidsList.push({
                digit: tok,
                amount: pts,
                session: curSession
            });
        });

        digInp.value = '';
        renderPendingBids();
    };

    function updateBiddingTotals(count, amount) {
        currentBiddingTotals = { count: count, amount: amount };
        const bidsEl = document.getElementById('biddingTotalBids');
        const amtEl = document.getElementById('biddingTotalAmount');
        const btn = document.getElementById('biddingPlaceBetBtn');

        if (bidsEl) bidsEl.textContent = count;
        if (amtEl) amtEl.textContent = `₹${amount.toFixed(2)}`;

        if (btn) {
            if (count > 0 && amount > 0) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        }
    }

    // =========================================================================
    // CUSTOM SESSION DROPDOWN (OPEN / CLOSE) - SLEEK UI COMPONENT
    // =========================================================================
    window.toggleCustomSessionDropdown = function(e) {
        if (e) {
            e.preventDefault();
            e.stopPropagation();
        }
        const pillTrigger = document.getElementById('sessionPillTrigger');
        const dropdown = document.getElementById('customSessionDropdown');
        if (!dropdown || !pillTrigger) return;

        const isOpen = dropdown.classList.contains('active');
        if (isOpen) {
            window.closeCustomSessionDropdown();
        } else {
            dropdown.classList.add('active');
            pillTrigger.classList.add('dropdown-open');
        }
    };

    window.closeCustomSessionDropdown = function() {
        const pillTrigger = document.getElementById('sessionPillTrigger');
        const dropdown = document.getElementById('customSessionDropdown');
        if (dropdown) dropdown.classList.remove('active');
        if (pillTrigger) pillTrigger.classList.remove('dropdown-open');
    };

    window.setCustomSessionActive = function(sessionVal) {
        const hiddenInput = document.getElementById('biddingSessionSelect');
        const displaySpan = document.getElementById('biddingSessionDisplay');
        const optOpen = document.getElementById('sessionOptOpen');
        const optClose = document.getElementById('sessionOptClose');
        const checkOpen = document.getElementById('sessionCheckOpen');
        const checkClose = document.getElementById('sessionCheckClose');

        const isClose = (sessionVal === 'CLOSE');
        if (hiddenInput) hiddenInput.value = isClose ? 'CLOSE' : 'OPEN';
        if (displaySpan) {
            displaySpan.textContent = isClose ? 'Session: CLOSE' : 'Session: OPEN';
            displaySpan.className = `bidding-session-badge ${isClose ? 'close' : 'open'}`;
        }

        if (optOpen) optOpen.classList.toggle('active', !isClose);
        if (optClose) optClose.classList.toggle('active', isClose);
        if (checkOpen) checkOpen.style.display = !isClose ? 'block' : 'none';
        if (checkClose) checkClose.style.display = isClose ? 'block' : 'none';
    };

    window.selectCustomSession = function(sessionVal, e) {
        if (e) {
            e.preventDefault();
            e.stopPropagation();
        }
        const optOpen = document.getElementById('sessionOptOpen');
        const optClose = document.getElementById('sessionOptClose');

        if (sessionVal === 'OPEN' && optOpen && optOpen.classList.contains('disabled')) {
            window.uiNotice('⚠️ Open session bidding is closed for this market.');
            window.closeCustomSessionDropdown();
            return;
        }
        if (sessionVal === 'CLOSE' && optClose && optClose.classList.contains('disabled')) {
            window.uiNotice('⚠️ Close session bidding is closed for this market.');
            window.closeCustomSessionDropdown();
            return;
        }

        window.setCustomSessionActive(sessionVal);
        window.closeCustomSessionDropdown();
        window.handleBiddingSessionChange();
    };

    window.handleBiddingSessionChange = function() {
        // Can be reacted to if any game requires session change state reset
    };

    // Close session dropdown when clicking outside
    document.addEventListener('click', function(e) {
        const pillTrigger = document.getElementById('sessionPillTrigger');
        if (pillTrigger && !pillTrigger.contains(e.target)) {
            window.closeCustomSessionDropdown();
        }
    });

    window.openBidModal = function(marketName, selectedGameName = 'Single Digit') {
        if (!window.requireAuth(`Please login or register to play ${marketName}!`, { marketName: marketName })) {
            return;
        }
        const allMarkets = [...appState.dayMarkets, ...appState.nightMarkets];
        const targetMarket = allMarkets.find(m => m.name === marketName);
        
        if (!targetMarket) return;
        currentMarketGamesName = targetMarket.name;
        currentGameTypeName = selectedGameName || 'Single Digit';
        const ruleStatus = getMarketRuleStatus(targetMarket);

        // Reset state
        pendingBidsList = [];
        selectedBulkKeys.clear();
        updateBiddingTotals(0, 0);

        // Dynamic Header Title: <Market Name> - <Game Name> (matching screenshots)
        const screenTitleEl = document.getElementById('biddingScreenTitle');
        if (screenTitleEl) {
            screenTitleEl.textContent = `${targetMarket.name} - ${currentGameTypeName}`;
        }

        // Date input (YYYY-MM-DD standard HTML5 date format)
        const dateInput = document.getElementById('biddingDateInput');
        if (dateInput) {
            const todayIso = formatTodayISODate();
            dateInput.value = todayIso;
            dateInput.min = todayIso;
        }

        // Setup Custom Session Dropdown & Rule Notices
        window.closeCustomSessionDropdown();
        const optOpen = document.getElementById('sessionOptOpen');
        const optClose = document.getElementById('sessionOptClose');
        const ruleNoticeBox = document.getElementById('bidRuleNoticeBox');

        if (ruleStatus.state === "ONLY_CLOSE" || !ruleStatus.canPlayOpen) {
            if (optOpen) {
                optOpen.classList.add('disabled');
                optOpen.title = "Open session bidding closed for this market";
            }
            if (optClose) {
                optClose.classList.remove('disabled');
            }
            // Auto-select CLOSE session
            window.setCustomSessionActive('CLOSE');

            if (ruleNoticeBox) {
                ruleNoticeBox.style.display = 'flex';
                ruleNoticeBox.className = 'bidding-rule-alert warning';
                ruleNoticeBox.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i><div><strong>Open Time (${targetMarket.openTime}) Passed!</strong><div style="font-size: 11.5px; margin-top: 2px;">Open session is locked. Only <strong>CLOSE Session</strong> bidding is available until ${targetMarket.closeTime}.</div></div>`;
            }
        } else if (ruleStatus.state === "CLOSED") {
            if (optOpen) optOpen.classList.add('disabled');
            if (optClose) optClose.classList.add('disabled');
            window.setCustomSessionActive('CLOSE');
            if (ruleNoticeBox) {
                ruleNoticeBox.style.display = 'flex';
                ruleNoticeBox.className = 'bidding-rule-alert danger';
                ruleNoticeBox.innerHTML = `<i class="fa-solid fa-lock"></i><div><strong>Market Closed!</strong><div style="font-size: 11.5px; margin-top: 2px;">Bidding has closed for today for ${targetMarket.name}.</div></div>`;
            }
        } else {
            // FULL_OPEN: Both OPEN & CLOSE are available
            if (optOpen) {
                optOpen.classList.remove('disabled');
                optOpen.title = "Open Session";
            }
            if (optClose) {
                optClose.classList.remove('disabled');
                optClose.title = "Close Session";
            }
            // Default to OPEN
            window.setCustomSessionActive('OPEN');
            if (ruleNoticeBox) {
                ruleNoticeBox.style.display = 'flex';
                ruleNoticeBox.className = 'bidding-rule-alert success';
                ruleNoticeBox.innerHTML = `<i class="fa-solid fa-circle-check"></i><span>● Betting is Open for this market session.</span>`;
            }
        }

        // Render matching dynamic layout into dynamicGameContentArea
        const contentArea = document.getElementById('dynamicGameContentArea');
        if (contentArea) {
            if (currentGameTypeName === 'Single Digit') {
                contentArea.innerHTML = renderSingleDigitLayout();
            } else if (currentGameTypeName === 'Single Digit Bulk' || 
                       currentGameTypeName === 'Single Pana Bulk' || 
                       currentGameTypeName === 'Double Pana Bulk') {
                contentArea.innerHTML = renderBulkKeypadLayout();
            } else if (currentGameTypeName === 'Jodi Digit Bulk') {
                contentArea.innerHTML = renderJodiDigitBulkLayout();
            } else if (currentGameTypeName === 'Jodi Digit') {
                contentArea.innerHTML = renderAddBidLayout('Enter Jodi', '00-99', 2);
            } else if (currentGameTypeName === 'Single Pana') {
                contentArea.innerHTML = renderAddBidLayout('Enter Pana', 'Single Pana', 3);
            } else if (currentGameTypeName === 'Double Pana') {
                contentArea.innerHTML = renderAddBidLayout('Enter Pana', 'Double Pana', 3);
            } else if (currentGameTypeName === 'SP Motor' || currentGameTypeName === 'DP Motor') {
                contentArea.innerHTML = renderMotorLayout(currentGameTypeName);
            } else if (currentGameTypeName === 'Group Jodi') {
                contentArea.innerHTML = renderGroupJodiLayout();
            } else if (currentGameTypeName === 'SP DP TP') {
                contentArea.innerHTML = renderSpDpTpLayout();
            } else if (currentGameTypeName === 'Odd Even') {
                contentArea.innerHTML = renderOddEvenLayout();
            } else if (currentGameTypeName === 'Red Bracket') {
                contentArea.innerHTML = renderRedBracketLayout();
            } else if (currentGameTypeName === 'Digit Based Jodi') {
                contentArea.innerHTML = renderDigitBasedJodiLayout();
            } else if (currentGameTypeName === 'Choice Pana') {
                contentArea.innerHTML = renderChoicePanaLayout();
            } else if (currentGameTypeName === 'Panel Group') {
                contentArea.innerHTML = renderAddBidLayout('Enter Pana', 'Panel Group', 3);
            } else if (currentGameTypeName === 'Two Digit Panel (CP,SR)') {
                contentArea.innerHTML = renderAddBidLayout('Two Digit (CP,SR)', 'Two Digit', 2);
            } else if (currentGameTypeName === 'Triple Pana') {
                contentArea.innerHTML = renderAddBidLayout('Enter Triple Pana', 'Triple Pana', 3);
            } else if (currentGameTypeName === 'Half Sangam') {
                contentArea.innerHTML = renderHalfSangamLayout();
            } else if (currentGameTypeName === 'Full Sangam') {
                contentArea.innerHTML = renderFullSangamLayout();
            } else {
                contentArea.innerHTML = renderAddBidLayout('Enter Value', currentGameTypeName, 5);
            }
        }

        // Set cash wallet balance pill
        const balPill = document.getElementById('biddingUserBalDisplay');
        if (balPill && appState.user) {
            const userBal = Number(appState.user.walletBalance || 0);
            balPill.textContent = `₹${userBal.toLocaleString('en-IN', {minimumFractionDigits: 2})}`;
        }

        if (typeof closeSidebar === 'function') closeSidebar();
        document.body.classList.add('market-modal-open');
        if (typeof setPageHeaderTitle === 'function') setPageHeaderTitle(`${targetMarket.name} - ${currentGameTypeName}`);

        const bidContainer = document.querySelector('#bidModalOverlay .modal-container');
        if (bidContainer) bidContainer.scrollTop = 0;
        const bidScrollBody = document.querySelector('#bidModalOverlay .bidding-scroll-body');
        if (bidScrollBody) bidScrollBody.scrollTop = 0;

        const bidOverlay = document.getElementById('bidModalOverlay');
        if (bidOverlay) {
            bidOverlay.scrollTop = 0;
            bidOverlay.classList.add('active');
        }
    };

    window.closeBidModal = function() {
        window.closeCustomSessionDropdown();
        document.getElementById('bidModalOverlay').classList.remove('active');
        const marketGamesActive = document.getElementById('marketGamesModalOverlay')?.classList.contains('active');
        if (marketGamesActive && currentMarketGamesName) {
            if (typeof setPageHeaderTitle === 'function') setPageHeaderTitle(currentMarketGamesName);
        } else {
            document.body.classList.remove('market-modal-open');
            if (typeof setPageHeaderTitle === 'function') setPageHeaderTitle('');
        }
    };

    // =========================================================================
    // ENTRY REVIEW & CONFIRMATION ENGINE (PHASE 7)
    // =========================================================================

    // Helper to get current draft bids from all UI sources
    function getCurrentDraftBids() {
        let bids = [];
        const sessionSelect = document.getElementById('biddingSessionSelect');
        const selectedSession = sessionSelect ? sessionSelect.value : 'CLOSE';

        // 1. Single Digit grid
        const singleInps = document.querySelectorAll('.single-digit-inp');
        if (singleInps.length > 0) {
            singleInps.forEach(inp => {
                const val = parseFloat(inp.value);
                if (!isNaN(val) && val >= 5) {
                    bids.push({
                        digit: inp.getAttribute('data-digit'),
                        amount: val,
                        session: selectedSession
                    });
                }
            });
        }
        // 2. Bulk keypad
        else if (selectedBulkKeys && selectedBulkKeys.size > 0) {
            const ptsInput = document.getElementById('bulkPointsInput');
            const pts = ptsInput ? parseFloat(ptsInput.value) : 0;
            if (!isNaN(pts) && pts >= 5) {
                selectedBulkKeys.forEach(key => {
                    bids.push({
                        digit: key,
                        amount: pts,
                        session: selectedSession
                    });
                });
            }
        }
        // 3. Add Bid / pending list (with auto-capture from open form inputs on mobile/desktop)
        else {
            const digInput = document.getElementById('addBidDigitInput');
            const ptsInput = document.getElementById('addBidPointsInput');
            if (digInput && ptsInput) {
                const dig = digInput.value.trim();
                const pts = parseFloat(ptsInput.value);
                if (dig && !isNaN(pts) && pts >= 5) {
                    if (!pendingBidsList.some(b => b.digit === dig)) {
                        pendingBidsList.push({
                            digit: dig,
                            amount: pts,
                            session: selectedSession
                        });
                        digInput.value = '';
                        ptsInput.value = '';
                        if (typeof renderPendingBids === 'function') renderPendingBids();
                    }
                }
            }
            if (pendingBidsList && pendingBidsList.length > 0) {
                bids = [...pendingBidsList];
            }
        }

        return bids;
    }

    // Render review items into review modal container
    function renderReviewItems(bids) {
        const container = document.getElementById('reviewItemsContainer');
        const countEl = document.getElementById('reviewEntriesCount');
        if (countEl) countEl.textContent = bids.length;
        if (!container) return;

        if (bids.length === 0) {
            container.innerHTML = `<div style="text-align: center; color: #94A3B8; padding: 20px; font-size: 13px;">No selections remaining</div>`;
            return;
        }

        container.innerHTML = bids.map((b, idx) => `
            <div class="review-item-row" data-index="${idx}">
                <div style="display: flex; align-items: center; gap: 10px;">
                    <span class="review-digit-badge">${b.digit}</span>
                    <div>
                        <div style="font-size: 12px; font-weight: 700; color: #334155;">Selection #${idx + 1}</div>
                        <div class="review-item-win-sub">${b.session || 'CLOSE'} Session</div>
                    </div>
                </div>
                <div style="display: flex; align-items: center; gap: 12px;">
                    <div style="text-align: right;">
                        <span class="review-item-pts">₹${Number(b.amount).toFixed(2)}</span>
                    </div>
                    <button type="button" class="review-item-remove-btn" onclick="removeReviewEntry(${idx})" title="Remove Selection">
                        <i class="fa-solid fa-trash-can"></i>
                    </button>
                </div>
            </div>
        `).join('');
    }

    // Update review balance numbers
    function updateReviewBalanceDisplay(totalAmount, userBal) {
        const reqEl = document.getElementById('reviewTotalRequiredText');
        const availEl = document.getElementById('reviewAvailableBalText');
        const remEl = document.getElementById('reviewRemainingBalText');

        if (reqEl) reqEl.textContent = `₹${totalAmount.toFixed(2)}`;
        if (availEl) availEl.textContent = `₹${userBal.toFixed(2)}`;
        if (remEl) {
            const remaining = userBal - totalAmount;
            remEl.textContent = `₹${remaining.toFixed(2)}`;
            if (remaining < 0) {
                remEl.className = 'text-red';
            } else {
                remEl.className = 'text-green';
            }
        }
    }

    // Open Entry Review Modal
    window.openEntryReviewModal = function() {
        if (!window.requireAuth("⚠️ You must be logged in to review entries!", currentMarketGamesName)) {
            return;
        }
        if (typeof isCurrentUserBlocked === 'function' && isCurrentUserBlocked()) {
            window.uiNotice("❌ Your account has been BLOCKED / SUSPENDED by Admin! You cannot place bets. Please contact support.");
            return;
        }

        const bids = getCurrentDraftBids();
        if (bids.length === 0) {
            if (typeof showMatkaToast === 'function') {
                showMatkaToast('⚠️ Please enter an amount (minimum ₹5) before reviewing!', 'error');
            } else {
                window.uiNotice('⚠️ Please enter an amount (minimum ₹5) before reviewing!');
            }
            return;
        }

        const totalAmount = bids.reduce((sum, b) => sum + b.amount, 0);
        const userBal = appState.user ? Number(appState.user.walletBalance || 0) : 0;

        // Wallet balance pre-check
        if (totalAmount > userBal) {
            const msg = `❌ Insufficient Wallet Balance!\nAvailable Balance: ₹${userBal.toFixed(2)}\nTotal Required: ₹${totalAmount.toFixed(2)}`;
            if (typeof showMatkaToast === 'function') {
                showMatkaToast(msg, 'error');
            } else {
                window.uiNotice(msg);
            }
            return;
        }

        // Summary Header
        const sessionSelect = document.getElementById('biddingSessionSelect');
        const curSession = sessionSelect ? sessionSelect.value : (bids[0].session || 'CLOSE');

        const mBadge = document.getElementById('reviewMarketBadge');
        if (mBadge) mBadge.textContent = `Market: ${currentMarketGamesName}`;
        const mName = document.getElementById('reviewMarketNameText');
        if (mName) mName.textContent = currentMarketGamesName;
        const gType = document.getElementById('reviewGameTypeText');
        if (gType) gType.textContent = currentGameTypeName;
        const sText = document.getElementById('reviewSessionText');
        if (sText) sText.textContent = curSession;

        // Populate items
        renderReviewItems(bids);

        // Populate balance
        updateReviewBalanceDisplay(totalAmount, userBal);

        // Reset submit button state
        const confirmBtn = document.getElementById('btnConfirmAndSubmitEntry');
        const confirmLbl = document.getElementById('confirmBtnLabel');
        if (confirmBtn) {
            confirmBtn.disabled = false;
            if (confirmLbl) confirmLbl.innerHTML = 'Confirm & Submit';
        }

        const overlay = document.getElementById('entryReviewModalOverlay');
        if (overlay) overlay.classList.add('active');
    };

    // Close Entry Review Modal
    window.closeEntryReviewModal = function() {
        const overlay = document.getElementById('entryReviewModalOverlay');
        if (overlay) overlay.classList.remove('active');
    };

    // Remove single entry from Review Modal
    window.removeReviewEntry = function(idx) {
        // Single digit grid
        const singleInps = Array.from(document.querySelectorAll('.single-digit-inp')).filter(inp => parseFloat(inp.value) >= 5);
        if (singleInps.length > 0 && singleInps[idx]) {
            singleInps[idx].value = '';
            calculateSingleDigitTotals();
        }
        // Bulk keypad
        else if (selectedBulkKeys && selectedBulkKeys.size > 0) {
            const keysArr = Array.from(selectedBulkKeys);
            if (keysArr[idx]) {
                const keyToRemove = keysArr[idx];
                selectedBulkKeys.delete(keyToRemove);
                const btn = document.querySelector(`.bulk-key-btn[data-key="${keyToRemove}"]`);
                if (btn) btn.classList.remove('active');
                calculateBulkTotals();
            }
        }
        // Pending bids list
        else if (pendingBidsList && pendingBidsList[idx]) {
            pendingBidsList.splice(idx, 1);
            renderPendingBids();
        }

        const updated = getCurrentDraftBids();
        if (updated.length === 0) {
            closeEntryReviewModal();
            if (typeof showMatkaToast === 'function') {
                showMatkaToast('All selections removed.', 'info');
            }
        } else {
            renderReviewItems(updated);
            const totalAmount = updated.reduce((sum, b) => sum + b.amount, 0);
            const userBal = appState.user ? Number(appState.user.walletBalance || 0) : 0;
            updateReviewBalanceDisplay(totalAmount, userBal);
        }
    };

    // Confirmation Action from Review Modal
    window.confirmAndExecuteEntry = async function() {
        if (bidSubmissionPending) return;
        const confirmBtn = document.getElementById('btnConfirmAndSubmitEntry');
        const confirmLbl = document.getElementById('confirmBtnLabel');
        const reviewBackBtn = document.querySelector('.btn-review-back');
        const mainBidBtn = document.getElementById('biddingPlaceBetBtn');

        if (confirmBtn) {
            confirmBtn.disabled = true;
            if (confirmLbl) confirmLbl.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Placing Bid...';
        }
        if (reviewBackBtn) reviewBackBtn.disabled = true;
        if (mainBidBtn) {
            mainBidBtn.disabled = true;
            mainBidBtn.classList.add('loading');
        }

        try {
            await window.handlePlaceBetSubmit();
        } finally {
            if (confirmBtn) {
                confirmBtn.disabled = false;
                if (confirmLbl) confirmLbl.innerHTML = '<i class="fa-solid fa-check"></i> Confirm & Submit';
            }
            if (reviewBackBtn) reviewBackBtn.disabled = false;
            if (mainBidBtn) {
                mainBidBtn.disabled = false;
                mainBidBtn.classList.remove('loading');
            }
        }
    };

    window.handlePlaceBetSubmit = async function() {
        if (bidSubmissionPending) return;
        let bidsToPlace = [];
        const sessionSelect = document.getElementById('biddingSessionSelect');
        const selectedSession = sessionSelect ? sessionSelect.value : 'CLOSE';
        const dateInput = document.getElementById('biddingDateInput');
        const todayDateStr = dateInput ? dateInput.value : formatTodayDate();

        // 1. Single Digit grid
        const singleInps = document.querySelectorAll('.single-digit-inp');
        if (singleInps.length > 0) {
            singleInps.forEach(inp => {
                const val = parseFloat(inp.value);
                if (!isNaN(val) && val >= 5) {
                    bidsToPlace.push({
                        digit: inp.getAttribute('data-digit'),
                        amount: val
                    });
                }
            });
        }
        // 2. Bulk keypad
        else if (selectedBulkKeys.size > 0) {
            const ptsInput = document.getElementById('bulkPointsInput');
            const pts = ptsInput ? parseFloat(ptsInput.value) : 0;
            if (!isNaN(pts) && pts >= 5) {
                selectedBulkKeys.forEach(key => {
                    bidsToPlace.push({
                        digit: key,
                        amount: pts
                    });
                });
            }
        }
        // 3. Add Bid / pending list (with auto-capture from open form inputs)
        else {
            const digInput = document.getElementById('addBidDigitInput');
            const ptsInput = document.getElementById('addBidPointsInput');
            if (digInput && ptsInput) {
                const dig = digInput.value.trim();
                const pts = parseFloat(ptsInput.value);
                if (dig && !isNaN(pts) && pts >= 5) {
                    if (!pendingBidsList.some(b => b.digit === dig)) {
                        pendingBidsList.push({ digit: dig, amount: pts, session: selectedSession });
                    }
                }
            }
            if (pendingBidsList.length > 0) {
                bidsToPlace = [...pendingBidsList];
            }
        }

        if (!window.requireAuth('Log in to place a bid.', currentMarketGamesName)) {
            return;
        }

        if (typeof isCurrentUserBlocked === 'function' && isCurrentUserBlocked()) {
            window.uiNotice('Account unavailable. Contact support.');
            return;
        }

        if (bidsToPlace.length === 0) {
            window.uiNotice('Add a bid of at least 2 points.');
            return;
        }

        const totalAmount = bidsToPlace.reduce((sum, b) => sum + b.amount, 0);

        // Wallet balance pre-check
        const userBal = appState.user ? Number(appState.user.walletBalance || 0) : 0;
        if (totalAmount > userBal) {
            window.uiNotice(`Not enough points (Available: ₹${userBal.toFixed(2)}, Required: ₹${totalAmount.toFixed(2)}). Lower the stake or add points.`);
            return;
        }

        const now = new Date();
        const timeStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });

        const fingerprint = JSON.stringify({ market: currentMarketGamesName, game: currentGameTypeName, session: selectedSession, bids: bidsToPlace });
        if (!pendingBidSubmission || pendingBidSubmission.fingerprint !== fingerprint) {
            pendingBidSubmission = { fingerprint, ids: bidsToPlace.map(() => 'BID' + crypto.randomUUID().replace(/-/g, '')) };
        }
        const createdBids = bidsToPlace.map((b, index) => ({
            id: pendingBidSubmission.ids[index],
            user: appState.user ? appState.user.name : "Player",
            phone: appState.user ? (appState.user.phone || appState.user.mobile) : "",
            market: currentMarketGamesName,
            session: b.session || selectedSession,
            type: currentGameTypeName,
            digit: String(b.digit),
            amount: Number(b.amount),
            date: todayDateStr,
            time: timeStr,
            status: "Pending"
        }));

        // Send to PHP Backend API (REAL DATABASE TRANSACTION WITH FOR UPDATE ROW LOCK)
        bidSubmissionPending = true;
        const confirmBtn = document.getElementById('btnConfirmAndSubmitEntry');
        const confirmLbl = document.getElementById('confirmBtnLabel');
        const mainBidBtn = document.getElementById('biddingPlaceBetBtn');
        if (confirmBtn) {
            confirmBtn.disabled = true;
            if (confirmLbl) confirmLbl.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Placing Bid...';
        }
        if (mainBidBtn) {
            mainBidBtn.disabled = true;
            mainBidBtn.classList.add('loading');
        }

        try {
            const res = await fetch('/api/place_bid.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'same-origin',
                body: JSON.stringify({
                    market: currentMarketGamesName,
                    session: selectedSession,
                    game_type: currentGameTypeName,
                    bids: createdBids,
                    total_amount: totalAmount
                })
            });
            const data = await res.json();

            if (res.ok && data.status === 'success') {
                const alreadyProcessed = data.data?.already_processed === true;
                pendingBidSubmission = null;
                if (data.new_balance !== undefined && appState.user) {
                    appState.user.walletBalance = parseFloat(data.new_balance);
                } else if (appState.user) {
                    appState.user.walletBalance -= totalAmount;
                }
                localStorage.setItem('matka_user_wallet', appState.user.walletBalance.toString());
                const stored = JSON.parse(localStorage.getItem('matka_logged_user') || '{}');
                stored.wallet_balance = appState.user.walletBalance;
                localStorage.setItem('matka_logged_user', JSON.stringify(stored));
                renderWallet();
                window.dispatchEvent(new Event('storage'));

                if (!alreadyProcessed) {
                    if (!appState.transactions.some(txn => txn.txnId === createdBids[0].id)) {
                        appState.transactions.unshift({
                            type: 'BID', title: `Bet (${currentMarketGamesName} - ${currentGameTypeName})`,
                            amount: totalAmount, status: 'SUCCESS', txnId: createdBids[0].id,
                            date: `${todayDateStr} • ${timeStr}`
                        });
                        localStorage.setItem('matka_transactions', JSON.stringify(appState.transactions));
                    }
                }

                // Reset draft inputs
                pendingBidsList = [];
                selectedBulkKeys.clear();
                document.querySelectorAll('.single-digit-inp').forEach(i => i.value = '');
                const bulkInp = document.getElementById('bulkPointsInput');
                if (bulkInp) bulkInp.value = '';
                const digInp = document.getElementById('addBidDigitInput');
                if (digInp) digInp.value = '';
                const ptsInp = document.getElementById('addBidPointsInput');
                if (ptsInp) ptsInp.value = '';
                updateBiddingTotals(0, 0);

                // Close modals cleanly
                if (typeof closeEntryReviewModal === 'function') closeEntryReviewModal();
                closeBidModal();

                // Show rich confirmation notification
                showBidConfirmationModal({
                    market: currentMarketGamesName,
                    gameType: currentGameTypeName,
                    session: selectedSession,
                    bids: createdBids,
                    totalAmount: totalAmount,
                    newBalance: appState.user.walletBalance,
                    status: alreadyProcessed ? 'Recorded' : (data.data?.status || 'Confirmed')
                });

                if (typeof syncUserSessionBalance === 'function') syncUserSessionBalance();
            } else if (res.status === 401) {
                window.uiNotice('Session expired. Log in to place your bid.');
                if (typeof closeEntryReviewModal === 'function') closeEntryReviewModal();
                openAuthModal('LOGIN');
            } else {
                window.uiNotice('❌ ' + (data.message || 'Failed to place bet. Please try again.'));
            }
        } catch (e) {
            window.uiNotice('❌ Network or server error while placing bets. Please try again.');
        } finally {
            bidSubmissionPending = false;
            if (confirmBtn) {
                confirmBtn.disabled = false;
                if (confirmLbl) confirmLbl.innerHTML = '<i class="fa-solid fa-check"></i> Confirm & Submit';
            }
            if (mainBidBtn) {
                mainBidBtn.disabled = false;
                mainBidBtn.classList.remove('loading');
            }
        }
    };

    // =========================================================================
    // PROFESSIONAL BID SUCCESS CONFIRMATION MODAL & ACTION HANDLERS
    // =========================================================================
    function showBidConfirmationModal(details) {
        let toast = document.getElementById('bidSuccessToastNotification');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'bidSuccessToastNotification';
            toast.className = 'bid-success-toast';
            toast.setAttribute('role', 'alert');
            toast.setAttribute('aria-live', 'assertive');
            document.body.appendChild(toast);
        }

        const market = details.market || 'Market';
        const gameType = details.gameType || 'Game';
        const session = details.session || 'OPEN';
        const amount = Number(details.totalAmount || 0).toFixed(2);
        const newBal = Number(details.newBalance || 0).toFixed(2);
        const status = details.status || 'Confirmed';

        let digitsStr = '';
        if (Array.isArray(details.bids) && details.bids.length > 0) {
            if (details.bids.length === 1) {
                digitsStr = details.bids[0].digit;
            } else if (details.bids.length <= 4) {
                digitsStr = details.bids.map(b => b.digit).join(', ');
            } else {
                digitsStr = `${details.bids[0].digit}, ${details.bids[1].digit}... (${details.bids.length} entries)`;
            }
        }

        toast.innerHTML = `
            <div class="bid-success-header">
                <div class="bid-success-title-wrap">
                    <div class="bid-success-icon"><i class="fa-solid fa-check"></i></div>
                    <div>
                        <div class="bid-success-title">✓ Bid Placed Successfully</div>
                        <div style="font-size:11px; color:#64748b;">${escapeHtml(market)} • ${escapeHtml(gameType)}</div>
                    </div>
                </div>
                <button type="button" class="bid-success-close" onclick="closeBidSuccessModal()" aria-label="Dismiss">&times;</button>
            </div>
            <div class="bid-success-details">
                <div class="bid-success-detail-item">
                    <span class="bid-success-detail-label">Market</span>
                    <span class="bid-success-detail-val">${escapeHtml(market)}</span>
                </div>
                <div class="bid-success-detail-item">
                    <span class="bid-success-detail-label">Session</span>
                    <span class="bid-success-detail-val">${escapeHtml(session)}</span>
                </div>
                <div class="bid-success-detail-item">
                    <span class="bid-success-detail-label">Selected Number</span>
                    <span class="bid-success-detail-val">${escapeHtml(digitsStr || '-')}</span>
                </div>
                <div class="bid-success-detail-item">
                    <span class="bid-success-detail-label">Bid Amount</span>
                    <span class="bid-success-detail-val amount">₹${amount}</span>
                </div>
                <div class="bid-success-detail-item">
                    <span class="bid-success-detail-label">Status</span>
                    <span class="bid-success-detail-val status-confirmed">● ${escapeHtml(status)}</span>
                </div>
                <div class="bid-success-detail-item">
                    <span class="bid-success-detail-label">Remaining Balance</span>
                    <span class="bid-success-detail-val">₹${newBal}</span>
                </div>
            </div>
            <div class="bid-success-actions">
                <button type="button" class="bid-success-btn-history" onclick="viewMyBidsFromConfirmation()">
                    <i class="fa-solid fa-receipt"></i> View Bid History
                </button>
                <button type="button" class="bid-success-btn-dismiss" onclick="closeBidSuccessModal()">
                    <i class="fa-solid fa-check"></i> Done
                </button>
            </div>
        `;

        toast.classList.add('active');
        clearTimeout(toast._dismissTimer);
        toast._dismissTimer = setTimeout(() => {
            closeBidSuccessModal();
        }, 7000);
    }
    window.showBidConfirmationModal = showBidConfirmationModal;

    window.closeBidSuccessModal = function() {
        const toast = document.getElementById('bidSuccessToastNotification');
        if (toast) {
            toast.classList.remove('active');
            clearTimeout(toast._dismissTimer);
        }
    };

    window.viewMyBidsFromConfirmation = function() {
        closeBidSuccessModal();
        if (typeof closeAllModals === 'function') closeAllModals();
        if (typeof navigateRoute === 'function') {
            navigateRoute('/dashboard');
            setTimeout(() => {
                const bidsTabBtn = document.querySelector('[data-tab="my-bids"], #tabBtnMyBids');
                if (bidsTabBtn) bidsTabBtn.click();
            }, 100);
        }
    };

    function applyDeclaredResultsToChartHTML(marketName, chartHTML) {
        const historicalResultsStr = localStorage.getItem('matka_historical_results');
        if (!historicalResultsStr || !chartHTML) return chartHTML;

        try {
            const allResults = JSON.parse(historicalResultsStr);
            const marketResults = allResults.filter(r => r.market === marketName);
            if (marketResults.length === 0) return chartHTML;

            const parser = new DOMParser();
            const doc = parser.parseFromString(chartHTML, 'text/html');
            const tbody = doc.querySelector('table tbody');
            const thead = doc.querySelector('table thead');

            if (!tbody) return chartHTML;

            // Dynamically detect total days (5, 6, or 7 days) from thead header columns
            let totalDays = 7;
            if (thead) {
                const headerCols = thead.querySelectorAll('th, td');
                if (headerCols.length > 1) {
                    totalDays = headerCols.length - 1; // subtract 1 for DATE column
                }
            }

            marketResults.forEach(res => {
                if (!res.date) return;
                const d = new Date(res.date + 'T00:00:00');
                if (isNaN(d.getTime())) return;

                const dayOfWeek = (d.getDay() + 6) % 7; // Mon=0, Tue=1, ..., Sun=6
                const monDate = new Date(d);
                monDate.setDate(d.getDate() - dayOfWeek);

                const formatD = (dt) => {
                    const dd = String(dt.getDate()).padStart(2, '0');
                    const mm = String(dt.getMonth() + 1).padStart(2, '0');
                    const yyyy = dt.getFullYear();
                    return `${dd}-${mm}-${yyyy}`;
                };

                const monStr = formatD(monDate);
                const endDayOffset = totalDays - 1;
                const endDate = new Date(monDate);
                endDate.setDate(monDate.getDate() + endDayOffset);
                const endStr = formatD(endDate);
                const weekRangeStr = `${monStr} to ${endStr}`;

                let targetRow = null;
                const rows = Array.from(tbody.querySelectorAll('tr'));
                for (let r of rows) {
                    const dateCell = r.querySelector('.date-cell') || r.querySelector('td:first-child');
                    if (dateCell) {
                        const cellText = dateCell.textContent.replace(/\s+/g, ' ').trim();
                        if (cellText.includes(monStr) || cellText.includes(weekRangeStr) || (res.date && cellText.includes(formatD(d)))) {
                            targetRow = r;
                            break;
                        }
                    }
                }

                if (!targetRow) {
                    targetRow = doc.createElement('tr');
                    let rowHTML = `<td class="date-cell">${monStr}<br>to<br>${endStr}</td>`;
                    for (let i = 0; i < totalDays; i++) {
                        rowHTML += `<td class="patti-cell normal-cell">&nbsp;</td>`;
                        rowHTML += `<td class="jodi-cell"><div class="jodi-box normal">&nbsp;</div></td>`;
                        rowHTML += `<td class="patti-cell normal-cell">&nbsp;</td>`;
                    }
                    targetRow.innerHTML = rowHTML;
                    tbody.appendChild(targetRow);
                }

                if (dayOfWeek < totalDays) {
                    const cells = targetRow.querySelectorAll('td');
                    const openIdx = 1 + dayOfWeek * 3;
                    const jodiIdx = 1 + dayOfWeek * 3 + 1;
                    const closeIdx = 1 + dayOfWeek * 3 + 2;

                    const makePattiHTML = (pattiStr) => {
                        if (!pattiStr || pattiStr === '***' || pattiStr.trim() === '') return '&nbsp;';
                        const digits = pattiStr.split('');
                        return digits.map(dig => `<span class="digit-box">${dig}</span>`).join('');
                    };

                    if (cells[openIdx] && res.openPanna && res.openPanna !== '***') {
                        cells[openIdx].className = 'patti-cell normal-cell';
                        cells[openIdx].innerHTML = makePattiHTML(res.openPanna);
                    }
                    if (cells[jodiIdx] && res.jodi && res.jodi !== '**') {
                        cells[jodiIdx].className = 'jodi-cell';
                        const isRed = res.jodi.length === 2 && (res.jodi[0] === res.jodi[1] || Math.abs(parseInt(res.jodi[0]) - parseInt(res.jodi[1])) === 5);
                        const jodiClass = isRed ? 'jodi-box redword' : 'jodi-box normal';
                        cells[jodiIdx].innerHTML = `<div class="${jodiClass}">${res.jodi}</div>`;
                    }
                    if (cells[closeIdx] && res.closePanna && res.closePanna !== '***') {
                        cells[closeIdx].className = 'patti-cell normal-cell';
                        cells[closeIdx].innerHTML = makePattiHTML(res.closePanna);
                    }
                }
            });

            return doc.body.innerHTML;
        } catch (e) {
            console.error('Error applying declared results to chart:', e);
            return chartHTML;
        }
    }



    // =========================================================================
    // FULL-SCREEN PANEL & JODI CHART ENGINE (100dvh Edge-to-Edge Native Viewer)
    // =========================================================================
    let currentChartMarketName = 'KALYAN';
    let currentChartMode = 'PANEL';
    let activeChartUrl = '';
    let chartLoadTimer = null;
    let savedChartScrollPosition = 0;

    // Helper to find market by name
    function findMarketDataByName(name) {
        const cleanName = (name || '').trim().toUpperCase();
        const all = [...(appState.dayMarkets || []), ...(appState.nightMarkets || [])];
        let found = all.find(m => (m.name || m.market_name || '').toUpperCase() === cleanName);
        if (!found) {
            try {
                const raw = localStorage.getItem('matka_markets_list');
                if (raw) {
                    const list = JSON.parse(raw);
                    if (Array.isArray(list)) {
                        found = list.find(m => (m.name || m.market_name || '').toUpperCase() === cleanName);
                    }
                }
            } catch (e) {}
        }
        return found;
    }

    // Resolves HTTPS URL for market chart (No hardcoded frontend fallbacks)
    function resolveChartUrl(marketName, type) {
        const market = findMarketDataByName(marketName);
        const isJodi = (type === 'JODI');
        if (market) {
            const configuredUrl = isJodi 
                ? (market.jodi_chart_url || market.jodiChartUrl || '') 
                : (market.panel_chart_url || market.panelChartUrl || '');
            if (configuredUrl && configuredUrl.trim().startsWith('https://')) {
                return configuredUrl.trim();
            }
        }
        return '';
    }

    // 1. Open Chart Type Selection Modal
    window.openChartTypeModal = function(marketName) {
        currentChartMarketName = marketName || 'KALYAN';
        const nameEl = document.getElementById('chartTypeModalMarketName');
        if (nameEl) nameEl.textContent = currentChartMarketName;

        const market = findMarketDataByName(currentChartMarketName);
        const panelUrl = market ? (market.panel_chart_url || market.panelChartUrl || '') : '';
        const jodiUrl = market ? (market.jodi_chart_url || market.jodiChartUrl || '') : '';
        const hasPanel = Boolean(panelUrl && panelUrl.trim().startsWith('https://'));
        const hasJodi = Boolean(jodiUrl && jodiUrl.trim().startsWith('https://'));

        const panelBtn = document.getElementById('modalSelectPanelBtn');
        const jodiBtn = document.getElementById('modalSelectJodiBtn');
        const noticeEl = document.getElementById('chartTypeModalNotice');

        if (panelBtn) {
            panelBtn.disabled = !hasPanel;
            panelBtn.style.opacity = hasPanel ? '1' : '0.45';
            panelBtn.style.cursor = hasPanel ? 'pointer' : 'not-allowed';
            panelBtn.title = hasPanel ? 'Open Panel Chart' : 'Panel Chart URL not configured';
            panelBtn.innerHTML = hasPanel 
                ? '<i class="fa-solid fa-table-cells"></i> Panel Chart' 
                : '<i class="fa-solid fa-table-cells"></i> Panel (Unavailable)';
        }

        if (jodiBtn) {
            jodiBtn.disabled = !hasJodi;
            jodiBtn.style.opacity = hasJodi ? '1' : '0.45';
            jodiBtn.style.cursor = hasJodi ? 'pointer' : 'not-allowed';
            jodiBtn.title = hasJodi ? 'Open Jodi Chart' : 'Jodi Chart URL not configured';
            jodiBtn.innerHTML = hasJodi 
                ? '<i class="fa-solid fa-hashtag"></i> Jodi Chart' 
                : '<i class="fa-solid fa-hashtag"></i> Jodi (Unavailable)';
        }

        if (noticeEl) {
            if (!hasPanel && !hasJodi) {
                noticeEl.style.display = 'block';
                noticeEl.textContent = 'ℹ️ Chart URLs for this market have not been configured by the admin yet.';
            } else if (!hasPanel || !hasJodi) {
                noticeEl.style.display = 'block';
                noticeEl.textContent = `ℹ️ Only ${hasPanel ? 'Panel' : 'Jodi'} Chart is currently available for this market.`;
            } else {
                noticeEl.style.display = 'none';
            }
        }

        const modal = document.getElementById('chartTypeModalOverlay');
        if (modal) modal.classList.add('active');
    };

    window.closeChartTypeModal = function() {
        const modal = document.getElementById('chartTypeModalOverlay');
        if (modal) modal.classList.remove('active');
    };

    window.selectChartModeFromModal = function(type) {
        closeChartTypeModal();
        window.openFullScreenChart(currentChartMarketName, type);
    };

    // Backward compatibility for legacy selectChartOption
    window.selectChartOption = function(type) {
        closeChartTypeModal();
        window.openFullScreenChart(currentChartMarketName, (type || 'panel').toUpperCase());
    };

    // Esc key handler for full-screen chart viewer
    function handleFullScreenChartEsc(e) {
        if (e.key === 'Escape' || e.keyCode === 27) {
            window.closeFullScreenChart();
        }
    }

    // 2. Open Full Screen Chart Viewer (100dvh Edge-to-Edge)
    window.openFullScreenChart = function(marketName, type = 'PANEL') {
        currentChartMarketName = marketName || currentChartMarketName || 'KALYAN';
        currentChartMode = (type || 'PANEL').toUpperCase();
        activeChartUrl = resolveChartUrl(currentChartMarketName, currentChartMode);

        const overlay = document.getElementById('fullScreenChartOverlay');
        if (!overlay) return;

        // Check available URLs for both modes for this market
        const market = findMarketDataByName(currentChartMarketName);
        const panelUrl = market ? (market.panel_chart_url || market.panelChartUrl || '') : '';
        const jodiUrl = market ? (market.jodi_chart_url || market.jodiChartUrl || '') : '';
        const hasPanel = Boolean(panelUrl && panelUrl.trim().startsWith('https://'));
        const hasJodi = Boolean(jodiUrl && jodiUrl.trim().startsWith('https://'));

        // Update headers
        const titleEl = document.getElementById('fsChartMarketTitle');
        const subtitleEl = document.getElementById('fsChartSubtitle');
        if (titleEl) titleEl.textContent = currentChartMarketName;
        if (subtitleEl) subtitleEl.textContent = currentChartMode === 'JODI' ? 'Official Jodi Chart' : 'Official Panel Chart';

        // Update Toggle buttons
        const panelBtn = document.getElementById('fsTogglePanelBtn');
        const jodiBtn = document.getElementById('fsToggleJodiBtn');
        if (panelBtn) {
            panelBtn.classList.toggle('active', currentChartMode === 'PANEL');
            panelBtn.disabled = !hasPanel;
            panelBtn.style.opacity = hasPanel ? '1' : '0.4';
            panelBtn.style.cursor = hasPanel ? 'pointer' : 'not-allowed';
            panelBtn.title = hasPanel ? 'Panel Chart' : 'Panel Chart URL not configured';
        }
        if (jodiBtn) {
            jodiBtn.classList.toggle('active', currentChartMode === 'JODI');
            jodiBtn.disabled = !hasJodi;
            jodiBtn.style.opacity = hasJodi ? '1' : '0.4';
            jodiBtn.style.cursor = hasJodi ? 'pointer' : 'not-allowed';
            jodiBtn.title = hasJodi ? 'Jodi Chart' : 'Jodi Chart URL not configured';
        }

        // Save previous scroll position and lock background scroll
        savedChartScrollPosition = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0;
        document.body.style.overflow = 'hidden';
        window.addEventListener('keydown', handleFullScreenChartEsc);

        // Elements
        const loader = document.getElementById('fsChartLoader');
        const blockedCard = document.getElementById('fsChartBlockedFallback');
        const loaderText = document.getElementById('fsChartLoaderText');
        const fallbackTitle = document.getElementById('fsChartFallbackTitle');
        const fallbackDesc = document.getElementById('fsChartFallbackDesc');
        const fallbackOpenBtn = document.getElementById('fsChartFallbackOpenBtn');
        const fallbackRetryBtn = document.getElementById('fsChartFallbackRetryBtn');
        const fallbackIcon = document.getElementById('fsChartFallbackIcon');
        const iframe = document.getElementById('fsChartIframe');
        const extToolBtn = document.getElementById('fsOpenExternalBtn');

        // Display overlay
        overlay.style.display = 'flex';
        if (window.appPageNavigation) overlay.classList.add('active');

        if (chartLoadTimer) clearTimeout(chartLoadTimer);

        // Case 1: Missing URL -> Clean In-App Disabled State
        if (!activeChartUrl) {
            if (loader) loader.style.display = 'none';
            if (iframe) {
                iframe.onload = null;
                iframe.onerror = null;
                iframe.src = 'about:blank';
            }
            if (extToolBtn) extToolBtn.style.display = 'none';

            if (blockedCard) {
                blockedCard.style.display = 'block';
                if (fallbackIcon) fallbackIcon.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i>';
                if (fallbackTitle) fallbackTitle.textContent = `${currentChartMode === 'JODI' ? 'Jodi' : 'Panel'} Chart Not Configured`;
                if (fallbackDesc) fallbackDesc.textContent = `The administrator has not configured a ${currentChartMode === 'JODI' ? 'Jodi' : 'Panel'} Chart URL for ${currentChartMarketName} yet. Please check back later or select another market.`;
                if (fallbackOpenBtn) fallbackOpenBtn.style.display = 'none';
                if (fallbackRetryBtn) fallbackRetryBtn.style.display = 'none';
            }
            return;
        }

        // Case 2: Configured URL present -> Load iframe with security and timeout fallback
        if (extToolBtn) extToolBtn.style.display = 'flex';
        if (loader) loader.style.display = 'flex';
        if (loaderText) loaderText.textContent = `Loading ${currentChartMarketName} ${currentChartMode === 'JODI' ? 'Jodi' : 'Panel'} Chart...`;
        if (blockedCard) {
            blockedCard.style.display = 'none';
            if (fallbackIcon) fallbackIcon.innerHTML = '<i class="fa-solid fa-shield-halved"></i>';
            if (fallbackTitle) fallbackTitle.textContent = 'Secure External Chart';
            if (fallbackDesc) fallbackDesc.textContent = 'Chart unavailable? Open it in a new tab or retry.';
            if (fallbackOpenBtn) fallbackOpenBtn.style.display = 'inline-flex';
            if (fallbackRetryBtn) fallbackRetryBtn.style.display = 'inline-flex';
        }

        if (iframe) {
            iframe.onload = function() {
                if (chartLoadTimer) clearTimeout(chartLoadTimer);
                if (loader) loader.style.display = 'none';
            };

            iframe.onerror = function() {
                if (chartLoadTimer) clearTimeout(chartLoadTimer);
                if (loader) loader.style.display = 'none';
                if (blockedCard) blockedCard.style.display = 'block';
            };

            // Cross-origin load events cannot confirm that the provider rendered successfully.
            chartLoadTimer = setTimeout(() => {
                if (loader) loader.style.display = 'none';
                if (blockedCard) blockedCard.style.display = 'block';
            }, 8000);

            iframe.src = activeChartUrl;
        }
    };

    // 3. Close Full Screen Chart Viewer & Memory Teardown
    window.closeFullScreenChart = function() {
        if (chartLoadTimer) clearTimeout(chartLoadTimer);

        const overlay = document.getElementById('fullScreenChartOverlay');
        if (overlay) { overlay.style.display = 'none'; overlay.classList.remove('active'); }

        // Restore body scroll and scroll position
        document.body.style.overflow = '';
        window.removeEventListener('keydown', handleFullScreenChartEsc);
        window.scrollTo(0, savedChartScrollPosition);

        // Memory cleanup: release iframe RAM and disconnect network sockets
        const iframe = document.getElementById('fsChartIframe');
        if (iframe) {
            iframe.onload = null;
            iframe.onerror = null;
            iframe.src = 'about:blank';
        }
    };

    // 4. Switch Chart Mode in Full Screen
    window.switchFullScreenChartMode = function(type) {
        if (type === currentChartMode) return;
        window.openFullScreenChart(currentChartMarketName, type);
    };

    // 5. Reload Current Full Screen Chart
    window.reloadFullScreenChart = function() {
        if (currentChartMarketName) {
            window.openFullScreenChart(currentChartMarketName, currentChartMode);
        }
    };

    // 6. Open Active Chart in External Tab
    window.openChartInNewTab = function() {
        const url = activeChartUrl || resolveChartUrl(currentChartMarketName, currentChartMode);
        if (url && url.startsWith('https://')) {
            window.open(url, '_blank', 'noopener,noreferrer');
        }
    };

    // Backward compatibility for legacy chart functions
    window.openChartModal = function(marketName, type = 'panel') {
        window.openFullScreenChart(marketName, (type || 'panel').toUpperCase());
    };
    window.closeChartModal = function() {
        window.closeFullScreenChart();
    };

    // 7. Directory Modal Handlers
    window.openChartsModal = function() {
        if (typeof closeSidebar === 'function') closeSidebar();
        document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
        setPageHeaderTitle('Market Charts', 'tabHome');
        const modal = document.getElementById('chartsModalOverlay');
        if (modal) modal.classList.add('active');
    };

    window.closeChartsModal = function() {
        const modal = document.getElementById('chartsModalOverlay');
        if (modal) modal.classList.remove('active');
        setPageHeaderTitle('');
    };

    // Universal Modal Backdrop Click, Close Button, and ESC Handler (All 19 Modals)
    document.addEventListener('click', (e) => {
        // 1. Any close button clicked (handles nested icon clicks reliably)
        const closeBtn = e.target.closest('.modal-close-btn, [data-dismiss="modal"]');
        if (closeBtn) {
            e.preventDefault();
            const parentOverlay = closeBtn.closest('.modal-overlay');
            if (parentOverlay) {
                // If it's the entry review modal, only close the review confirmation
                if (parentOverlay.id === 'entryReviewModalOverlay') {
                    if (typeof closeEntryReviewModal === 'function') {
                        closeEntryReviewModal();
                        return;
                    }
                }
                // If it's the bid modal, close bid modal and restore market games title if open
                if (parentOverlay.id === 'bidModalOverlay') {
                    if (typeof closeBidModal === 'function') {
                        closeBidModal();
                        return;
                    }
                }
                // If chart full screen
                if (parentOverlay.id === 'chartModalOverlay') {
                    if (typeof closeChartModal === 'function') {
                        closeChartModal();
                        return;
                    }
                }
                parentOverlay.classList.remove('active');
            }
            if (!document.querySelector('.modal-overlay.active')) {
                closeAllModals();
            }
            return;
        }

        // 2. Click outside modal-container (directly on the dimmed backdrop)
        if (e.target.classList && e.target.classList.contains('modal-overlay')) {
            e.preventDefault();
            // If entry review modal is open on top, dismiss it first
            const reviewModal = document.getElementById('entryReviewModalOverlay');
            if (reviewModal && reviewModal.classList.contains('active') && e.target === reviewModal) {
                if (typeof closeEntryReviewModal === 'function') {
                    closeEntryReviewModal();
                    return;
                }
            }
            // If bid modal backdrop clicked, dismiss bid modal
            if (e.target.id === 'bidModalOverlay') {
                if (typeof closeBidModal === 'function') {
                    closeBidModal();
                    return;
                }
            }
            // If market games backdrop clicked, dismiss market games modal
            if (e.target.id === 'marketGamesModalOverlay') {
                if (typeof closeMarketGamesModal === 'function') {
                    closeMarketGamesModal();
                    return;
                }
            }
            // If chart modal backdrop clicked
            if (e.target.id === 'chartModalOverlay') {
                if (typeof closeChartModal === 'function') {
                    closeChartModal();
                    return;
                }
            }
            // Close the clicked overlay
            e.target.classList.remove('active');
            if (!document.querySelector('.modal-overlay.active')) {
                closeAllModals();
            }
        }
    });

    // Universal ESC Key Modal Dismiss
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' || e.key === 'Esc') {
            dismissTopmostModal();
        }
    });

    window.openAviatorModal = function() {
        closeSidebar();
        document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
        setPageHeaderTitle('Aviator Game', 'tabAviator');
        document.getElementById('aviatorModalOverlay').classList.add('active');
    };

    window.closeAviatorModal = function() {
        document.getElementById('aviatorModalOverlay').classList.remove('active');
        setPageHeaderTitle('');
    };


    const updatePasswordForm = document.getElementById('updatePasswordForm');
    if (updatePasswordForm) {
        updatePasswordForm.addEventListener('submit', (e) => {
            e.preventDefault();
            window.uiNotice('🔑 Password Updated Successfully!');
            closePasswordModal();
            updatePasswordForm.reset();
        });
    }

    // =========================================================================
    // 18. PROGRESSIVE WEB APP (PWA) ENGINE & NATIVE APP HANDOFF
    // =========================================================================

    let deferredPwaPrompt = null;
    window.deferredPwaPrompt = null;
    window.pwaPromptAvailable = false;

    window.isNativeAndroidApp = function() {
        return Boolean(window.AndroidNotification || window.NativeNotification || window.Android || window.AndroidBridge ||
            /\bwv\b|Carlo567App/i.test(navigator.userAgent || '') || document.referrer?.startsWith('android-app://'));
    };

    window.isPwaStandalone = function() {
        try {
            const isStandaloneMatch = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
            const isFullscreenMatch = window.matchMedia && window.matchMedia('(display-mode: fullscreen)').matches;
            const isMinimalMatch = window.matchMedia && window.matchMedia('(display-mode: minimal-ui)').matches;
            const isNavigatorStandalone = window.navigator && window.navigator.standalone === true;
            const isAndroidAppReferrer = Boolean(document.referrer && document.referrer.startsWith('android-app://'));
            return Boolean(isStandaloneMatch || isFullscreenMatch || isMinimalMatch || isNavigatorStandalone || isAndroidAppReferrer);
        } catch (e) {
            return false;
        }
    };

    window.updatePwaStandaloneUI = function() {
        const isStandalone = window.isNativeAndroidApp() || window.isPwaStandalone();
        if (isStandalone) {
            document.documentElement.classList.add('is-pwa-standalone');
            document.body.classList.add('is-pwa-standalone');

            const bannerContainer = document.getElementById('homepageApkBannerContainer');
            if (bannerContainer) {
                bannerContainer.style.setProperty('display', 'none', 'important');
                bannerContainer.innerHTML = '';
            }

            const sidebarInstallBtn = document.getElementById('sidebarMenuItemDownloadApp');
            if (sidebarInstallBtn) {
                sidebarInstallBtn.style.setProperty('display', 'none', 'important');
            }
        } else {
            document.documentElement.classList.remove('is-pwa-standalone');
            document.body.classList.remove('is-pwa-standalone');

            const sidebarInstallBtn = document.getElementById('sidebarMenuItemDownloadApp');
            if (sidebarInstallBtn) {
                sidebarInstallBtn.style.removeProperty('display');
            }
        }
        return isStandalone;
    };

    // Capture beforeinstallprompt on Chromium browsers
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredPwaPrompt = e;
        window.deferredPwaPrompt = e;
        window.pwaPromptAvailable = true;
    });

    // Detect when PWA successfully finishes installation
    window.addEventListener('appinstalled', () => {
        deferredPwaPrompt = null;
        window.deferredPwaPrompt = null;
        window.pwaPromptAvailable = false;
        window.updatePwaStandaloneUI();
        if (typeof window.closePwaInstallGuide === 'function') {
            window.closePwaInstallGuide();
        }
        if (typeof window.uiNotice === 'function') {
            window.uiNotice((window.ownerBrandName || 'App') + ' installed successfully!');
        }
    });

    // Listen for display-mode changes dynamically
    try {
        const pwaQuery = window.matchMedia('(display-mode: standalone)');
        if (pwaQuery && typeof pwaQuery.addEventListener === 'function') {
            pwaQuery.addEventListener('change', () => window.updatePwaStandaloneUI());
        } else if (pwaQuery && typeof pwaQuery.addListener === 'function') {
            pwaQuery.addListener(() => window.updatePwaStandaloneUI());
        }
    } catch (_) {}

    window.triggerPwaInstall = async function(event) {
        if (event && event.preventDefault) event.preventDefault();
        if (event && event.stopPropagation) event.stopPropagation();

        if (window.isPwaStandalone()) {
            if (typeof window.uiNotice === 'function') {
                window.uiNotice((window.ownerBrandName || 'App') + ' is already running in app mode.');
            }
            return;
        }

        const promptObj = deferredPwaPrompt || window.deferredPwaPrompt;
        if (promptObj) {
            try {
                promptObj.prompt();
                const choiceResult = await promptObj.userChoice;
                if (choiceResult && choiceResult.outcome === 'accepted') {
                    deferredPwaPrompt = null;
                    window.deferredPwaPrompt = null;
                    window.updatePwaStandaloneUI();
                }
                return;
            } catch (err) {
                console.warn('[PWA] Prompt execution error:', err);
            }
        }
    };

    window.showPwaInstallGuide = function() {
        // PWA install guide modal removed per user instruction; direct APK banner used instead.
    };

    window.closePwaInstallGuide = function() {
        // No-op stub for safety
    };

    // Global Click Handler: Enforce safe external & native app links without hijacking APK downloads
    document.addEventListener('click', (e) => {
        // Native app protocols and safe external link enforcement
        const anchor = e.target.closest('a');
        if (anchor && anchor.href) {
            const rawHref = anchor.getAttribute('href') || '';
            // Native apps: whatsapp:, tel:, mailto:, sms:, upi:, or wa.me URLs -> let OS open native app
            if (/^(whatsapp|tel|mailto|sms|upi):/i.test(rawHref) || /^(https?:)?\/\/(wa\.me|api\.whatsapp\.com)/i.test(rawHref)) {
                return;
            }
            // External HTTP/HTTPS links -> secure new tab with noopener,noreferrer
            if (/^https?:\/\//i.test(rawHref)) {
                try {
                    const targetUrl = new URL(rawHref, window.location.href);
                    if (targetUrl.origin !== window.location.origin) {
                        anchor.setAttribute('target', '_blank');
                        anchor.setAttribute('rel', 'noopener noreferrer');
                    }
                } catch (_) {}
            }
        }
    });

    // Register Service Worker for PWA shell and offline resilience
    if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })
                .then(reg => {
                    let lastUpdateCheck = 0;
                    const checkUpdate = () => {
                        if (document.hidden || Date.now() - lastUpdateCheck < 60000) return;
                        lastUpdateCheck = Date.now();
                        reg.update().catch(() => {});
                    };
                    checkUpdate();
                    document.addEventListener('visibilitychange', checkUpdate);
                    window.addEventListener('online', checkUpdate);
                })
                .catch(err => {
                    console.warn('[SW] Service Worker registration failed:', err);
                });
        });
    }

    // Initialize PWA Standalone UI State immediately
    window.updatePwaStandaloneUI();
});

