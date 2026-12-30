/* Page navigation retains existing form handlers, but replaces modal stacking. */
window.appPageNavigation = true;
document.addEventListener('DOMContentLoaded', () => {
    const routes = {
        authModalOverlay: ['login', 'Account access', () => openAuthModal('LOGIN')],
        walletModalOverlay: ['wallet', 'Wallet', () => openWalletModal()],
        addFundModalOverlay: ['deposit', 'Deposit', () => openAddFundModal()],
        withdrawFundModalOverlay: ['withdraw', 'Withdraw', () => openWithdrawFundModal()],
        depositWithdrawHistoryModalOverlay: ['transactions', 'Transactions', () => openDepositWithdrawHistoryModal()],
        addBankDetailsModalOverlay: ['bank-details', 'Bank & UPI', () => openAddBankDetailsModal()],
        marketGamesModalOverlay: ['games', 'Choose a game', () => openMarketGamesModal(window.appState.dayMarkets[0]?.name)],
        bidModalOverlay: ['entry', 'Your entry'],
        entryReviewModalOverlay: ['review', 'Review entry'],
        chartsModalOverlay: ['charts', 'Charts', () => openChartsModal()],
        chartTypeModalOverlay: ['chart-type', 'Choose chart'],
        chartModalOverlay: ['chart', 'Market chart'],
        gameRatesModalOverlay: ['rates', 'Game rates', () => openGameRatesModal()],
        termsModalOverlay: ['rules', 'Rules & policies', () => openTermsModal()],
        allBidsModalOverlay: ['bids', 'Your bids', () => openAllBidsModal()],
        notificationsModalOverlay: ['notifications', 'Notifications', () => openNotificationsModal()],
        profileModalOverlay: ['account', 'Account', () => openProfileModal()],
        bonusModalOverlay: ['rewards', 'Rewards', () => openBonusModal()],
        depositSuccessModalOverlay: ['deposit-status', 'Deposit status'],
        fullScreenChartOverlay: ['chart-viewer', 'Market chart']
    };
    const pages = [...document.querySelectorAll('.modal-overlay, #fullScreenChartOverlay')];
    routes.pinChangeOverlay = ['security', 'Account security', () => openPinChangeModal()];
    pages.forEach(el => {
        el.classList.add('app-page'); el.setAttribute('role', 'region'); el.removeAttribute('aria-modal');
        routes[el.id] ||= [el.id.replace(/ModalOverlay$/, '').toLowerCase(), 'Account settings'];
    });
    const chrome = document.createElement('div'); chrome.id = 'pageNavigation'; chrome.hidden = true;
    chrome.innerHTML = `<header class="page-topbar"><button type="button" id="pageBack" aria-label="Go back"><i class="fa-solid fa-arrow-left"></i><span>Back</span></button><div><span class="page-brand">CARLO 567</span><strong id="pageTitle"></strong></div><a href="?page=account" data-page-link="account" aria-label="Your account"><i class="fa-regular fa-user"></i></a></header>`;
    document.body.prepend(chrome);
    let current = null, restoring = false, historyView = false;
    const initialPage = new URL(location.href).searchParams.get('page');
    const keyOf = el => el?.id === 'walletModalOverlay' && historyView ? 'history' : routes[el?.id]?.[0];
    function updateChrome() {
        document.body.classList.toggle('app-page-open', !!current);
        document.body.classList.toggle('auth-page-open', current?.id === 'authModalOverlay');
        document.body.classList.toggle('deposit-page-open', current?.id === 'addFundModalOverlay');
        document.body.classList.toggle('chart-page-open', current?.id === 'fullScreenChartOverlay');
        chrome.hidden = !current;
        if (!current) { window.setAppNavigationActive?.(location.pathname==='/play'?'play':'home'); return; }
        const key = keyOf(current);
        document.getElementById('pageTitle').textContent = key === 'history' ? 'Transaction history' : routes[current.id][1];
        const finance = ['wallet','deposit','withdraw','history','deposit-status','transactions'].includes(key);
        const selectedNav = finance || key === 'bank-details' ? 'wallet' : ['games','entry','review','charts','chart','chart-viewer','rates'].includes(key) ? 'play' : key === 'bids' ? 'bids' : ['account','security','rewards'].includes(key) ? 'profile' : 'home';
        window.setAppNavigationActive?.(selectedNav);
        current.querySelectorAll('.modal-close-btn, .sidebar-close-btn').forEach(b => { b.hidden = true; });
    }
    window.updateAppPageChrome = updateChrome;
    function commit(next, replace = false) {
        const changed = current !== next;
        current = next;
        if(current) current.dataset.visited='true';
        pages.forEach(el => {
            const selected = el === current;
            el.toggleAttribute('data-page-current', selected); el.inert = !selected;
            if (!selected) el.classList.remove('active');
        });
        updateChrome();
        if (restoring) return;
        const url = new URL(location.href);
        if (current) url.searchParams.set('page', keyOf(current)); else url.searchParams.delete('page');
        if (url.href !== location.href) history[replace ? 'replaceState' : 'pushState']({appPage: current?.id || null}, '', url);
        if (changed) { window.scrollTo(0, 0); const title=current?.querySelector('.modal-title'); if(title){title.tabIndex=-1;title.focus({preventScroll:true});} }
    }
    const observer = new MutationObserver(records => {
        const activated = records.filter(r => r.type === 'attributes' && r.attributeName === 'class' && pages.includes(r.target) && r.target.classList.contains('active')).map(r=>r.target);
        const next = activated.at(-1) || (current?.classList.contains('active') ? current : pages.find(el=>el.classList.contains('active'))) || null;
        if (next !== current) commit(next); else updateChrome();
    });
    pages.forEach(el=>observer.observe(el,{attributes:true,attributeFilter:['class'],childList:true,subtree:true}));
    async function navigate(key, replace = false) {
        if (!window.isUserLoggedIn() && window.appSessionReady && key !== 'login') {
            window.openAuthModal('LOGIN');
            return;
        }
        if (key === 'home' || key === 'markets') {
            window.closeAllModals(); commit(null, replace);
            window.navigateRoute(key === 'markets' ? '/play' : (window.isUserLoggedIn() ? '/dashboard' : '/'), replace);
            return;
        }
        historyView = key === 'history';
        const entry = Object.entries(routes).find(([,r])=>r[0] === (historyView ? 'wallet' : key));
        if (!entry) return navigate('home', true);
        const [id, route] = entry;
        // Revisiting a live form preserves drafts; refresh invokes its normal loader.
        const el=document.getElementById(id);
        if (restoring && el.dataset.visited && window.isUserLoggedIn()) el.classList.add('active');
        else if (historyView) await window.openDepositWithdrawHistoryModal();
        else if(route[2]) await route[2]();
        else if(el.dataset.visited && window.isUserLoggedIn()) el.classList.add('active');
        else return navigate('home', true);
        if(el.classList.contains('active')) { el.dataset.visited='true'; commit(el, replace); }
    }
    window.navigateAppPage = navigate;
    chrome.addEventListener('click', event => {
        const link = event.target.closest('[data-page-link]');
        if(!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault(); navigate(link.dataset.pageLink);
    });
    document.getElementById('pageBack').onclick=()=>{
        if (current?.id === 'authModalOverlay' && current.dataset.authView === 'SIGNUP' && !document.getElementById('signupOtpStep').hidden) {
            document.getElementById('signupOtpStep').hidden = true;
            document.getElementById('authModalOverlay').setAttribute('data-auth-step', 'details');
            document.getElementById('signupOtpInput').value = '';
            document.getElementById('signupSubmitBtn').textContent = 'Continue';
            document.getElementById('authPageHeading').textContent = 'Create your account';
            return;
        }
        if (current?.id === 'authModalOverlay' && ['SIGNUP','FORGOT','RESET'].includes(current.dataset.authView)) {
            window.switchAuthTab('LOGIN');
            return;
        }
        if (!window.isUserLoggedIn()) return;
        if(history.state?.appPage) history.back(); else navigate('home',true);
    };
    window.addEventListener('popstate', async () => {
        restoring = true;
        try {
            const key = new URL(location.href).searchParams.get('page');
            if(key) await navigate(key, true);
            else if (!window.isUserLoggedIn()) await navigate('login', true);
            else { closeAllModals(); commit(null); window.renderUserAuthState(); }
        } finally { restoring=false; }
    });
    const start = () => { if(initialPage) navigate(initialPage, true); else commit(pages.find(el=>el.classList.contains('active')) || null, true); };
    if(window.appSessionReady) start(); else window.addEventListener('app-session-ready',start,{once:true});
});
