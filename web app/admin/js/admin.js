function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
}
/* ==========================================================================
   MATKA BOOKING - Admin Panel JavaScript Engine (Full Tab Router Edition)
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    // Admin Master State (REAL DATA ONLY - NO DUMMY SAMPLES)
    const adminState = {
        users: [],
        markets: [],
        recentBids: [],
        transactions: [],
        bankDetails: []
    };

    let adminReady = false;
    let currentAdminTxnFilter = 'ALL';
    let currentAdminTxnSearch = '';
    const processingTransactions = new Set();
    let currentDbMarketFilter = 'ALL';
    let currentMarketCategory = 'ALL';
    let currentAdminMarketSearch = '';

    // =========================================================================
    // ADMIN AUTHENTICATION & ACCESS GATE
    // =========================================================================
    function showAdminLoginGate() {
        adminReady = false;
        const gate = document.getElementById('adminLoginGateOverlay');
        if (gate) gate.style.display = 'flex';
    }

    function hideAdminLoginGate() {
        adminReady = true;
        const gate = document.getElementById('adminLoginGateOverlay');
        if (gate) gate.style.display = 'none';
    }

    const browserFetch = window.fetch.bind(window);
    async function fetch(input, options = {}) {
        const response = await browserFetch(input, {
            ...options, credentials: 'same-origin', cache: 'no-store'
        });
        if (response.status === 401 || response.status === 403) {
            const data = await response.clone().json().catch(() => null);
            if (data?.auth_required === true || data?.message === 'Access denied. Administrator privileges required.') {
                showAdminLoginGate();
                const alertBox = document.getElementById('adminLoginAlert');
                if (alertBox) {
                    alertBox.style.display = 'block';
                    alertBox.textContent = 'Your admin session ended. Sign in again, then retry your change.';
                }
            }
        }
        // Never replay a write automatically after reauthentication.
        return response;
    }
    window.adminApiFetch = fetch;

    window.toggleAdminPassVisibility = function(inputId, btnEl) {
        const el = document.getElementById(inputId);
        if (!el) return;
        const isPass = el.type === 'password';
        el.type = isPass ? 'text' : 'password';
        const icon = btnEl ? btnEl.querySelector('i') : null;
        if (icon) {
            icon.className = isPass ? 'fa-regular fa-eye-slash' : 'fa-regular fa-eye';
        }
    };

    window.handleAdminLoginSubmit = async function(e) {
        e.preventDefault();
        const userEl = document.getElementById('adminAuthUsername');
        const passEl = document.getElementById('adminAuthPassword');
        const alertBox = document.getElementById('adminLoginAlert');
        const submitBtn = document.getElementById('adminLoginSubmitBtn');

        const user = userEl ? userEl.value.trim() : '';
        const pass = passEl ? passEl.value : '';

        if (!user || !pass) return;

        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Authenticating...';
        }

        try {
            const res = await fetch('../api/auth.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'admin_login',
                    username: user,
                    password: pass
                })
            });
            const data = await res.json();
            if (res.ok && data.success) {
                const sessionResponse = await fetch('../api/auth.php?action=admin_check');
                const session = await sessionResponse.json();
                if (!sessionResponse.ok || session.authenticated !== true) {
                    throw new Error('Admin login was not retained. Allow cookies for this website and sign in again.');
                }
                hideAdminLoginGate();
                hydrateAdminData();
            } else {
                if (alertBox) {
                    alertBox.style.display = 'block';
                    alertBox.style.background = '#7F1D1D';
                    alertBox.style.color = '#FCA5A5';
                    alertBox.style.border = '1px solid #991B1B';
                    alertBox.textContent = data.message || 'Invalid administrator credentials.';
                }
            }
        } catch (err) {
            if (alertBox) {
                alertBox.style.display = 'block';
                alertBox.style.background = '#7F1D1D';
                alertBox.style.color = '#FCA5A5';
                alertBox.style.border = '1px solid #991B1B';
                alertBox.textContent = err.message || 'Server connection error. Please try again.';
            }
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<i class="fa-solid fa-shield-halved"></i> Log in';
            }
        }
    };

    window.handleAdminPasswordChange = async function(event) {
        event.preventDefault();
        const form = event.currentTarget;
        const button = form.querySelector('button[type="submit"]');
        const status = document.getElementById('adminPasswordStatus');
        if (button.disabled) return;
        const payload = Object.fromEntries(new FormData(form));
        status.hidden = false;
        if (payload.new_password !== payload.confirm_password) { status.textContent = 'Passwords do not match.'; return; }
        button.disabled = true;
        status.textContent = '';
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 15000);
        try {
            const response = await fetch('../api/auth.php', { method: 'POST', credentials: 'same-origin', signal: controller.signal,
                headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'admin_change_password', ...payload }) });
            const data = await response.json();
            if (!response.ok || !data.success) throw new Error(data.message || 'Unable to update password.');
            form.reset();
            status.textContent = 'Password updated.';
        } catch (error) { status.textContent = error.name === 'AbortError' ? 'Request timed out. Try signing in with your new password before retrying.' : error.message; }
        finally { clearTimeout(timeout); button.disabled = false; }
    };

    window.handleAdminLogout = async function() {
        if (!await window.confirmLogout()) return;
        try {
            const response = await fetch('../api/auth.php?action=admin_logout', { method: 'POST' });
            if (!response.ok) throw new Error('Logout failed');
        } catch (e) { window.uiNotice('Unable to log out. Please retry.'); return; }
        showAdminLoginGate();
    };

    // Hydrate real users from backend API
    let memberPage = 1, memberPages = 1, memberSearchTimer, memberController, memberSummary;
    localStorage.removeItem('matka_users');
    async function fetchAdminUsersFromBackend() {
        memberController?.abort();
        const controller = memberController = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 15000);
        const params = new URLSearchParams({action:'list_users',page:memberPage,q:document.getElementById('memberSearch')?.value || '',status:document.getElementById('memberStatus')?.value || ''});
        const tbody = document.getElementById('adminUsersTableBody');
        tbody.setAttribute('aria-busy','true');
        try {
            const response = await fetch('../api/auth.php?'+params,{signal:controller.signal,cache:'no-store'});
            if(response.status===403){showAdminLoginGate();return;}
            const data=await response.json();
            if(!response.ok||!data.success)throw Error(data.message||'Unable to load members.');
            adminState.users=data.data;memberSummary=data.summary;memberPages=data.pages;
            renderAdminUsers();renderAdminMetrics();
            document.getElementById('membersPage').textContent='Page '+memberPage+' of '+memberPages;
            document.getElementById('membersPrev').disabled=memberPage<=1;
            document.getElementById('membersNext').disabled=memberPage>=memberPages;
        }catch(error){if(error.name!=='AbortError'||memberController===controller)tbody.innerHTML='<tr><td colspan="8">Unable to load members. <button type="button" class="btn-admin outline" onclick="searchAdminMembers()">Retry</button></td></tr>';}
        finally{clearTimeout(timeout);if(memberController===controller)tbody.removeAttribute('aria-busy');}
    }
    window.searchAdminMembers=()=>{clearTimeout(memberSearchTimer);memberSearchTimer=setTimeout(()=>{memberPage=1;fetchAdminUsersFromBackend();},250);};
    window.pageAdminMembers=delta=>{memberPage=Math.max(1,Math.min(memberPages,memberPage+delta));fetchAdminUsersFromBackend();};

    // Hydrate persistent transactions from backend API
    let transactionsController = null;
    let txnPage = 1, txnPages = 1, txnTotal = 0, txnSearchTimer, txnError = '';
    function renderAdminTxnPager() {
        const status=document.getElementById('adminTxnPageStatus');
        if(status)status.textContent=txnError||`Page ${txnPage} of ${txnPages} · ${txnTotal} requests`;
        const previous=document.getElementById('adminTxnPrevious'),next=document.getElementById('adminTxnNext');
        if(previous)previous.disabled=Boolean(transactionsController)||txnPage<=1;
        if(next)next.disabled=Boolean(transactionsController)||txnPage>=txnPages;
    }
    window.pageAdminTransactions=delta=>{txnPage=Math.max(1,Math.min(txnPages,txnPage+delta));fetchAdminTransactionsFromBackend();};
    function fetchAdminTransactionsFromBackend() {
        transactionsController?.abort();
        const controller = new AbortController();
        transactionsController = controller;
        txnError='';
        document.getElementById('adminTransactionsTableBody')?.setAttribute('aria-busy','true');renderAdminTxnPager();
        const timeout = setTimeout(() => {if(transactionsController===controller)txnError='Request timed out. Try Refresh.';controller.abort();}, 15000);
        const params=new URLSearchParams({type:'DEPOSIT',page:String(txnPage),status:currentAdminTxnFilter,search:currentAdminTxnSearch});
        return fetch('../api/admin_transactions.php?'+params, {cache:'no-store', signal:controller.signal})
            .then(res => {
                if (res.status === 403) { showAdminLoginGate(); return null; }
                return res.json().then(data=>{if(!res.ok || data.status!=='success')throw Error('Payment requests unavailable.');return data;});
            })
            .then(res => {
                if (transactionsController === controller && res && res.data && Array.isArray(res.data)) {
                    txnPage=res.page||1;txnPages=res.pages||1;txnTotal=res.total||0;
                    if (res.counts) window.dispatchEvent(new CustomEvent('withdrawal-counts', {detail: res.counts}));
                    adminState.transactions = res.data.map(t => {
                        let screenshot = t.screenshot_url || null;
                        let note = t.admin_note || '';
                        if (!screenshot && t.bank_details && typeof t.bank_details === 'string') {
                            try {
                                const meta = JSON.parse(t.bank_details);
                                if (meta && meta.screenshot_url) screenshot = meta.screenshot_url;
                                if (!note && meta && meta.admin_note) note = meta.admin_note;
                            } catch (e) {}
                        }
                        return {
                            reqCode: t.req_code || t.reqCode,
                            user: t.user_name || t.user || 'Player',
                            phone: t.user_phone || t.phone || '',
                            type: (t.type || 'DEPOSIT').toUpperCase(),
                            amount: parseFloat(t.amount || 0),
                            method: t.method || '',
                            ref: t.utr_number || t.bank_details || t.ref || '',
                            screenshot: screenshot,
                            adminNote: note,
                            status: (t.status || 'PENDING').toUpperCase()
                        };
                    });
                    renderAdminTransactions();
                    renderAdminMetrics();
                }
            })
            .catch(e => { if (e.name !== 'AbortError') txnError='Requests could not be refreshed. Try Refresh.'; })
            .finally(() => { clearTimeout(timeout); if (transactionsController === controller) {transactionsController = null;document.getElementById('adminTransactionsTableBody')?.removeAttribute('aria-busy');renderAdminTxnPager();} });
    }

    // Hydrate persistent bank details from backend API
    function fetchAdminBankDetailsFromBackend() {
        fetch('../api/admin_bank_details.php')
            .then(res => {
                if (res.status === 403) { showAdminLoginGate(); return null; }
                return res.json();
            })
            .then(res => {
                if (res && res.data && Array.isArray(res.data)) {
                    adminState.bankDetails = res.data.map(b => ({
                        id: Number(b.bank_id || b.id || 0),
                        user: b.holder_name || b.user || 'User',
                        phone: b.user_phone || b.phone || '',
                        bank: b.bank_name || b.bank || '',
                        accNum: b.account_number || b.accNum || '',
                        ifsc: b.ifsc_code || b.ifsc || '',
                        upi: b.upi_id || b.upi || '',
                        holder: b.holder_name || b.holder || '',
                        status: b.status || 'VERIFIED'
                    }));
                    renderAdminBankDetails();
                }
            })
            .catch(e => console.log('Bank details sync offline'));
    }

    // Hydrate real placed bids from backend
    function fetchAdminBidsFromBackend() {
        fetch('../api/get_history.php?action=all_bids')
            .then(res => {
                if (res.status === 403) { showAdminLoginGate(); return null; }
                return res.json();
            })
            .then(res => {
                if (res && res.data && Array.isArray(res.data)) {
                    adminState.recentBids = res.data;
                    renderAdminBids();
                }
            })
            .catch(e => console.log('Bids sync offline'));
    }

    // Hydrate immutable audit logs from backend
    window.fetchAdminAuditLogs = async function() {
        const tbody = document.getElementById('adminAuditLogsTableBody');
        if (!tbody) return;

        try {
            const res = await fetch('../api/admin_audit.php');
            if (res.status === 403) {
                showAdminLoginGate();
                return;
            }
            const data = await res.json();
            if (res.ok && data.data && Array.isArray(data.data)) {
                if (data.data.length === 0) {
                    tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 24px; color: var(--admin-text-muted);">No administrative actions logged yet.</td></tr>';
                } else {
                    tbody.innerHTML = data.data.map(l => {
                        return `
                            <tr>
                                <td>${escapeHtml(l.created_at || 'Just now')}</td>
                                <td><strong>${escapeHtml(l.admin_user || 'admin')}</strong></td>
                                <td><span class="audit-action">${escapeHtml(l.action)}</span></td>
                                <td>${escapeHtml(l.target || '-')}</td>
                                <td class="audit-details">${escapeHtml(l.details || '-')}</td>
                                <td>${escapeHtml(l.ip_address || '-')}</td>
                            </tr>
                        `;
                    }).join('');
                }
            }
        } catch (e) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 24px; color: #EF4444;">Error loading audit logs. Please refresh.</td></tr>';
        }
    };

    let summaryPending = null;
    function fetchAdminSummary() {
        if (summaryPending) return summaryPending;
        const status = document.getElementById('dashboardRefreshStatus');
        if (status) status.textContent = 'Refreshing totals...';
        summaryPending = fetch('../api/admin_summary.php',{signal:AbortSignal.timeout(10000)})
            .then(async response=>{const data=await response.json();if(!response.ok || data.status!=='success')throw Error(data.message||'Totals unavailable.');return data;})
            .then(data=>{
                memberSummary=data.summary;renderAdminMetrics();
                document.getElementById('totalMarketsVal').textContent=data.summary.markets;
                for(const [key,id] of [['deposits','dashboardDeposits'],['withdrawals','dashboardWithdrawals'],['processing','dashboardProcessing']])document.getElementById(id).textContent=String(data.pending[key]);
                window.dispatchEvent(new CustomEvent('withdrawal-counts',{detail:{PENDING:data.pending.withdrawals}}));
                const service=document.getElementById('dashboardService');service.textContent=data.availability.paused?'New activity paused':'New activity open';service.dataset.paused=String(data.availability.paused);
                if(status)status.textContent='Updated '+new Date(data.generated_at*1000).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
            }).catch(error=>{if(status)status.textContent=error.message+' Use Refresh to retry.';})
            .finally(()=>{summaryPending=null;});
        return summaryPending;
    }
    function loadAdminSection(id) {
        if (!adminReady) return;
        const loaders = {
            'users': fetchAdminUsersFromBackend,
            'dashboard': fetchAdminSummary,
            'markets': fetchAdminMarketsFromBackend,
            'chart-manager': fetchAdminMarketsFromBackend,
            'deposits-withdrawals': fetchAdminTransactionsFromBackend,
            'withdrawal-requests': () => window.loadAdminWithdrawals?.(),
            'bank-details': fetchAdminBankDetailsFromBackend,
            'bids': fetchAdminBidsFromBackend,
            'audit-logs': window.fetchAdminAuditLogs,
            'apk-banner': window.fetchAdminApkBanner,
            'win-rates': loadAdminGameRates,
            'terms-rules': loadAdminTermsRules,
            'promotions': loadAdminBonusSettings,
            'payment-qr': loadAdminPaymentQr,
            'notifications-sender': fetchAdminBroadcasts
        };
        loaders[id]?.();
    }
    function hydrateAdminData() { loadAdminSection(document.querySelector('.admin-tab-page.active')?.id || 'dashboard'); }
    window.hydrateAdminData = hydrateAdminData;

    function checkAdminSession() {
        fetch('../api/auth.php?action=admin_check')
            .then(res => res.json())
            .then(data => {
                if (data && data.authenticated) {
                    hideAdminLoginGate();
                    hydrateAdminData();
                } else {
                    showAdminLoginGate();
                }
            })
            .catch(() => showAdminLoginGate());
    }
    checkAdminSession();

    // Instant deposit request sync: listen for deposit submissions across tabs/windows
    window.addEventListener('storage', function(e) {
        if (adminReady && e.key === 'matka_transactions_updated') {
            hydrateAdminData();
        }
    });

    if (typeof window.BroadcastChannel !== 'undefined') {
        try {
            const bc = new BroadcastChannel('matka_sync_channel');
            bc.onmessage = function(ev) {
                if (adminReady && ev.data && ev.data.type === 'TRANSACTIONS_UPDATED') {
                    hydrateAdminData();
                }
            };
        } catch (e) {}
    }

    // Poll requests only while the request queue is visible.
    setInterval(() => {
        if (!document.hidden && adminReady && document.querySelector('.admin-tab-page.active')?.id === 'dashboard') fetchAdminSummary();
        const loginOverlay = document.getElementById('adminLoginGateOverlay');
        if (!document.hidden && adminReady && document.querySelector('.admin-tab-page.active')?.id === 'deposits-withdrawals' && loginOverlay && getComputedStyle(loginOverlay).display === 'none') {
            fetchAdminTransactionsFromBackend();
        }
    }, 30000);

    /* ==========================================================================
       ADMIN TAB PAGE SWITCHER & ROUTER ENGINE
       ========================================================================== */
    window.switchAdminTab = function(targetId) {
        if (!targetId) targetId = 'dashboard';
        targetId = targetId.replace('#', '');

        const pages = document.querySelectorAll('.admin-tab-page');
        let matchedPage = null;

        pages.forEach(page => {
            if (page.id === targetId) {
                page.classList.add('active');
                matchedPage = page;
            } else {
                page.classList.remove('active');
            }
        });

        // Fallback to dashboard if non-existent id
        if (!matchedPage) {
            targetId = 'dashboard';
            const dash = document.getElementById('dashboard');
            if (dash) dash.classList.add('active');
        }

        // Update active class on sidebar links
        const navLinks = document.querySelectorAll('.sidebar-link');
        navLinks.forEach(link => {
            const href = link.getAttribute('href') || '';
            const linkTarget = href.replace('#', '');
            if (linkTarget === targetId) {
                link.classList.add('active');
                link.setAttribute('aria-current', 'page');
            } else if (href.startsWith('#')) {
                link.classList.remove('active');
                link.removeAttribute('aria-current');
            }
        });

        // Update URL hash without extra jump
        if (window.location.hash.replace('#', '') !== targetId) {
            if (history.pushState) {
                history.pushState(null, null, '#' + targetId);
            } else {
                window.location.hash = targetId;
            }
        }

        loadAdminSection(targetId);

        // Close mobile sidebar if open
        const sidebar = document.querySelector('.admin-sidebar');
        if (sidebar) sidebar.classList.remove('open');

        // Scroll to top of content
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    // Sidebar toggle handler (Mobile + Desktop)
    window.toggleAdminSidebar = function(forceState) {
        const sidebar = document.querySelector('.admin-sidebar');
        const main = document.querySelector('.admin-main');
        const backdrop = document.getElementById('adminSidebarBackdrop');
        if (!sidebar) return;
        const isMobile = window.innerWidth <= 900;

        if (isMobile) {
            const nextState = typeof forceState === 'boolean' ? forceState : !sidebar.classList.contains('open');
            sidebar.classList.toggle('open', nextState);
            if (backdrop) backdrop.classList.toggle('active', nextState);
        } else {
            // Desktop behavior
            if (typeof forceState === 'boolean') {
                sidebar.classList.toggle('collapsed', !forceState);
                if (main) main.classList.toggle('expanded', !forceState);
            } else {
                const isCollapsed = sidebar.classList.toggle('collapsed');
                if (main) main.classList.toggle('expanded', isCollapsed);
            }
        }
    };

    // Bind event listeners to sidebar links
    document.querySelectorAll('.sidebar-link').forEach(link => {
        const href = link.getAttribute('href');
        if (href && href.startsWith('#')) {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const targetId = href.replace('#', '');
                window.switchAdminTab(targetId);
                if (window.innerWidth <= 900) {
                    window.toggleAdminSidebar(false);
                }
            });
        }
    });

    // Listen for browser back/forward and hash changes
    window.addEventListener('hashchange', () => {
        const hash = window.location.hash.replace('#', '');
        if (hash) window.switchAdminTab(hash);
    });

    // Initial page router setup
    const initialHash = window.location.hash.replace('#', '') || 'dashboard';
    window.switchAdminTab(initialHash);

    /* ==========================================================================
       DATA RENDERERS
       ========================================================================== */
    hydrateAdminMarkets();
    initAdminLiveClock();
    renderAdminMetrics();
    renderAdminMarkets();
    renderAdminResultsDatabase();
    renderAdminUsers();
    renderAdminBids();
    renderAdminTransactions();
    renderAdminBankDetails();

    function renderAdminMetrics() {
        document.getElementById('totalUsersVal').textContent = memberSummary?.members ?? '—';
        const totalBal = Number(memberSummary?.balance || 0);
        document.getElementById('totalWalletVal').textContent = `₹${totalBal.toLocaleString('en-IN')}`;
    }

    // currentAdminTxnFilter initialized at top of scope
    window.filterAdminTxns = function(filter, refresh = true) {
        currentAdminTxnFilter = filter;
        const btnAll = document.getElementById('btnAdminTxnAll');
        const btnPending = document.getElementById('btnAdminTxnPending');
        const btnSuccess = document.getElementById('btnAdminTxnSuccess');
        const btnRejected = document.getElementById('btnAdminTxnRejected');
        if (btnAll) btnAll.classList.toggle('active', filter === 'ALL');
        if (btnPending) btnPending.classList.toggle('active', filter === 'PENDING');
        if (btnSuccess) btnSuccess.classList.toggle('active', filter === 'SUCCESS');
        if (btnRejected) btnRejected.classList.toggle('active', filter === 'REJECTED');
        txnPage=1;if(refresh)fetchAdminTransactionsFromBackend();
    };

    window.searchAdminTxns = function() {
        const el = document.getElementById('adminTxnSearchInput');
        currentAdminTxnSearch = el ? el.value.trim().toLowerCase() : '';
        clearTimeout(txnSearchTimer);txnPage=1;txnSearchTimer=setTimeout(fetchAdminTransactionsFromBackend,300);
    };

    // Screenshot Lightbox Modal controls
    window.openAdminScreenshotModal = function(imgUrl, reqCode, meta) {
        let proofUrl;
        try {
            proofUrl = new URL(imgUrl,window.location.href);
            if (proofUrl.origin !== window.location.origin || !['http:','https:'].includes(proofUrl.protocol) || proofUrl.username || proofUrl.password) throw Error();
        } catch { window.uiNotice('This payment proof is not a supported local image.','error'); return; }
        const modal = document.getElementById('adminScreenshotModalOverlay');
        const img = document.getElementById('adminScreenshotImg');
        const sub = document.getElementById('adminScreenshotSub');
        const metaEl = document.getElementById('adminScreenshotMeta');
        const dl = document.getElementById('adminScreenshotDownload');
        if (img) img.src = proofUrl.href;
        if (sub) sub.textContent = `Request: ${reqCode}`;
        if (metaEl) metaEl.textContent = meta || '';
        if (dl) dl.href = proofUrl.href;
        if (modal) modal.style.display = 'flex';
    };

    window.closeAdminScreenshotModal = function() {
        const modal = document.getElementById('adminScreenshotModalOverlay');
        if (modal) modal.style.display = 'none';
    };

    // Rejection prompt modal controls
    let pendingRejectReqCode = null;
    window.openAdminRejectModal = function(reqCode) {
        pendingRejectReqCode = reqCode;
        const target = adminState.transactions.find(t => t.reqCode === reqCode);
        const promptText = document.getElementById('adminRejectPromptText');
        if (promptText) {
            promptText.textContent = `Rejecting ${target ? target.type : 'Payment'} request ${reqCode} for ${target ? target.user : 'Player'} (₹${parseFloat(target ? target.amount : 0).toFixed(2)})`;
        }
        const input = document.getElementById('adminRejectReasonInput');
        if (input) input.value = '';
        const modal = document.getElementById('adminRejectPromptModal');
        if (modal) modal.style.display = 'flex';
    };

    window.closeAdminRejectModal = function() {
        pendingRejectReqCode = null;
        const modal = document.getElementById('adminRejectPromptModal');
        if (modal) modal.style.display = 'none';
    };

    window.setRejectPreset = function(text) {
        const input = document.getElementById('adminRejectReasonInput');
        if (input) input.value = text;
    };

    window.confirmAdminRejectAction = async function() {
        if (!pendingRejectReqCode) return;
        const reqCode = pendingRejectReqCode;
        const reason = (document.getElementById('adminRejectReasonInput')?.value || '').trim();
        closeAdminRejectModal();
        await processAdminTransaction(reqCode, 'REJECT', reason);
    };

    window.copyAdminText = function(text, btn) {
        if (!text) return;
        const markSuccess = () => {
            if (btn) {
                const orig = btn.innerHTML;
                btn.innerHTML = '<i class="fa-solid fa-check" style="color:#10B981;"></i>';
                setTimeout(() => { btn.innerHTML = orig; }, 1500);
            }
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(markSuccess).catch(() => {
                const ta = document.createElement('textarea');
                ta.value = text;
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                document.body.removeChild(ta);
                markSuccess();
            });
        } else {
            const ta = document.createElement('textarea');
            ta.value = text;
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            markSuccess();
        }
    };

    function renderAdminTransactions() {
        const tbody = document.getElementById('adminTransactionsTableBody');
        if (!tbody) return;

        const list = adminState.transactions;

        if (list.length === 0) {
            tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:20px; color:#64748B;">No transactions found matching criteria.</td></tr>`;
            return;
        }

        tbody.innerHTML = list.map(t => {
            const isDeposit = t.type === 'DEPOSIT';
            const badgeClass = ['SUCCESS','PAID'].includes(t.status) ? 'running' : (['REJECTED','FAILED'].includes(t.status) ? 'closed' : 'only-close');
            const typeBadge = isDeposit ? '<span class="badge-tag running">Deposit</span>' : '<span class="badge-tag closed">Withdrawal</span>';

            const cleanPhone = (t.phone || '').replace(/[^0-9]/g, '');
            const waPhone = cleanPhone.length === 10 ? ('91' + cleanPhone) : cleanPhone;
            const waUserLink = waPhone ? `https://wa.me/${waPhone}?text=${encodeURIComponent(`Hello ${t.user}, regarding your ${t.type} request (${t.reqCode}) of ₹${parseFloat(t.amount).toFixed(2)}${t.ref ? (' (Ref/UTR: ' + t.ref + ')') : ''}...`)}` : '';

            return `
                <tr>
                    <td><code>${escapeHtml(t.reqCode)}</code></td>
                    <td>
                        <strong>${escapeHtml(t.user)}</strong><br>
                        <span style="font-size:11px; color:#64748B;">${escapeHtml(t.phone)}</span>
                        ${waPhone ? `
                            <a href="${waUserLink}" target="_blank" rel="noopener noreferrer" style="display:inline-flex; align-items:center; gap:4px; font-size:11px; color:#16A34A; text-decoration:none; margin-left:6px; font-weight:700;" title="Message player on WhatsApp">
                                <i class="fa-brands fa-whatsapp"></i> Chat
                            </a>
                        ` : ''}
                    </td>
                    <td>${typeBadge}</td>
                    <td><strong style="color: ${isDeposit ? '#10B981' : '#EF4444'}; font-size: 15px;">₹${parseFloat(t.amount).toFixed(2)}</strong></td>
                    <td>
                        <strong>${escapeHtml(t.method)}</strong><br>
                        ${t.ref ? `
                            <span style="display:inline-flex; align-items:center; gap:4px; margin-top:2px;">
                                <code style="font-size:11px; background:#F1F5F9; border:1px solid #CBD5E1; padding:2px 6px; border-radius:4px; font-weight:700; color:#0F172A;" title="UTR / Reference Number">${escapeHtml(t.ref)}</code>
                                <button type="button" class="btn-admin outline small" data-copy-ref="${escapeHtml(t.ref)}" style="padding:2px 6px; font-size:10px; cursor:pointer;" title="Copy UTR">
                                    <i class="fa-regular fa-copy"></i>
                                </button>
                            </span>
                        ` : '<span style="font-size:11px; color:#64748B;">-</span>'}
                    </td>
                    <td>
                        ${t.screenshot ? `
                            <button type="button" class="btn-admin outline small" data-proof-url="${escapeHtml(t.screenshot)}" data-proof-request="${escapeHtml(t.reqCode)}" data-proof-description="${escapeHtml('₹'+parseFloat(t.amount).toFixed(2)+' • '+t.user)}" style="padding: 3px 8px; font-size: 11px; cursor: pointer; color: #0284C7; border-color: #BAE6FD; background: #F0F9FF; display: inline-flex; align-items: center; gap: 4px;">
                                <i class="fa-solid fa-image"></i> Proof
                            </button>
                        ` : '<span style="font-size:11px; color:#94A3B8;">—</span>'}
                    </td>
                    <td>
                        <span class="badge-tag ${badgeClass}">${escapeHtml(t.status)}</span>
                        ${(t.status === 'REJECTED' && t.adminNote) ? `<div style="font-size:10px; color:#DC2626; margin-top:2px; font-style:italic; max-width:140px; word-break:break-word;">Note: ${escapeHtml(t.adminNote)}</div>` : ''}
                    </td>
                    <td>
                        ${!isDeposit ? `<button class="btn-admin outline small" onclick="openAdminWithdrawals()">Review withdrawal</button>` : t.status === 'PENDING' ? `
                            <div style="display:flex; gap:4px;">
                                <button class="btn-admin success small" data-txn-action="APPROVE" data-txn-request="${escapeHtml(t.reqCode)}">
                                    <i class="fa-solid fa-check"></i> Approve
                                </button>
                                <button class="btn-admin primary small" data-txn-action="REJECT" data-txn-request="${escapeHtml(t.reqCode)}">
                                    <i class="fa-solid fa-xmark"></i> Reject
                                </button>
                            </div>
                        ` : `
                            <span style="font-size:12px; color:#64748B; font-weight:700;"><i class="fa-solid fa-lock"></i> Processed</span>
                        `}
                    </td>
                </tr>
            `;
        }).join('');
        tbody.onclick = event => {
            const action = event.target.closest('[data-txn-action]');
            if (action && tbody.contains(action)) {if(action.dataset.txnAction==='APPROVE')window.approveAdminTxn(action.dataset.txnRequest);else window.openAdminRejectModal(action.dataset.txnRequest);return;}
            const proof = event.target.closest('[data-proof-url]');
            if (proof && tbody.contains(proof)) { window.openAdminScreenshotModal(proof.dataset.proofUrl,proof.dataset.proofRequest,proof.dataset.proofDescription); return; }
            const button = event.target.closest('[data-copy-ref]');
            if (button && tbody.contains(button)) window.copyAdminText(button.dataset.copyRef, button);
        };
    }

    function renderAdminBankDetails() {
        const tbody = document.getElementById('adminBankDetailsTableBody');
        if (!tbody) return;

        const list = adminState.bankDetails;

        tbody.innerHTML = list.map((b, idx) => `
            <tr>
                <td><strong>${escapeHtml(b.user || 'User')}</strong><br><span style="font-size:11px; color:#64748B;">${escapeHtml(b.phone || '-')}</span></td>
                <td><strong>${escapeHtml(b.bank)}</strong></td>
                <td><code style="font-weight:700;">${escapeHtml(b.accNum)}</code></td>
                <td><code style="color:#B71C1C; font-weight:800;">${escapeHtml(b.ifsc)}</code></td>
                <td><strong>${escapeHtml(b.upi || '-')}</strong></td>
                <td>${escapeHtml(b.holder)}</td>
                <td><span class="badge-tag running"><i class="fa-solid fa-shield-check"></i> ${escapeHtml(b.status || 'VERIFIED')}</span></td>
                <td>
                    <button class="btn-admin danger small" onclick="deleteAdminBankDetail(${Number(b.id) || 0})" title="Delete Bank Account">
                        <i class="fa-solid fa-trash-can"></i>
                    </button>
                </td>
            </tr>
        `).join('');
    }

    async function processAdminTransaction(reqCode, action, reason = '') {
        if (processingTransactions.has(reqCode)) return;
        const target = adminState.transactions.find(t => t.reqCode === reqCode);
        if (action === 'APPROVE') {
            if (!target || !confirm(`Approve ${target.type.toLowerCase()} request ${reqCode} for ${target.user} (₹${parseFloat(target.amount).toFixed(2)})?`)) return;
        }
        processingTransactions.add(reqCode);
        const buttons=[...document.querySelectorAll('#adminTransactionsTableBody [data-txn-request]')].filter(button=>button.dataset.txnRequest===reqCode);
        buttons.forEach(b=>b.disabled=true);
        try {
            const response = await fetch('../api/admin_transactions.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ req_code: reqCode, action, reason })
            });
            const result = await response.json();
            if (!response.ok || result.status !== 'success') throw new Error(result.message || 'Unable to process request.');
            await Promise.all([fetchAdminSummary(), fetchAdminTransactionsFromBackend()]);
            window.uiNotice(action === 'APPROVE' ? 'Request approved successfully.' : 'Request rejected.');
        } catch (error) { window.uiNotice(error.message || 'Unable to process request.', 'error'); }
        finally {processingTransactions.delete(reqCode);buttons.forEach(b=>b.disabled=false);}
    }
    window.approveAdminTxn = reqCode => processAdminTransaction(reqCode, 'APPROVE');
    window.rejectAdminTxn = reqCode => openAdminRejectModal(reqCode);

    window.deleteAdminBankDetail = async function(bankId) {
        const bank = adminState.bankDetails.find(b => b.id === bankId);
        if (!bank || !confirm(`Delete bank account ending in ${bank.accNum.slice(-4)}?`)) return;
        try {
            const response = await fetch('../api/admin_bank_details.php', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'delete',bank_id:bankId,account_number:bank.accNum})});
            const result = await response.json();
            if (!response.ok || result.status !== 'success') throw new Error(result.message || 'Unable to delete bank account.');
            await fetchAdminBankDetailsFromBackend();
            window.uiNotice('Bank account removed.');
        } catch (error) { window.uiNotice(error.message || 'Unable to delete bank account.', 'error'); }
    };
    /* ==========================================================================
       DATE & TIME UTILITIES & LIVE CLOCK ENGINE
       ========================================================================== */
    function getTodayYYYYMMDD() {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }

    function formatDisplayDate(dateStr) {
        if (!dateStr) return '';
        const parts = dateStr.split('-');
        if (parts.length === 3) {
            return `${parts[2]}-${parts[1]}-${parts[0]}`;
        }
        return dateStr;
    }

    function hydrateAdminMarkets() {
        const savedResults = JSON.parse(localStorage.getItem('matka_latest_results') || '{}');
        const todayStr = getTodayYYYYMMDD();
        adminState.markets.forEach(m => {
            if (savedResults[m.name]) {
                const s = savedResults[m.name];
                if (s.result) m.result = s.result;
                if (s.date) m.date = s.date;
                if (s.status) m.status = s.status;
            }
            if (!m.date) m.date = todayStr;
        });
    }

    function initAdminLiveClock() {
        function updateClock() {
            const now = new Date();
            const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
            const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
            
            const dayName = days[now.getDay()];
            const monthName = months[now.getMonth()];
            const dateNum = String(now.getDate()).padStart(2, '0');
            const year = now.getFullYear();

            const dateStr = `${dayName}, ${dateNum} ${monthName} ${year}`;
            const sessionDateStr = `${dateNum}-${String(now.getMonth() + 1).padStart(2, '0')}-${year}`;

            let hours = now.getHours();
            const minutes = String(now.getMinutes()).padStart(2, '0');
            const seconds = String(now.getSeconds()).padStart(2, '0');
            const ampm = hours >= 12 ? 'PM' : 'AM';
            hours = hours % 12;
            hours = hours ? hours : 12;
            const hourStr = String(hours).padStart(2, '0');
            const timeStr = `${hourStr}:${minutes}:${seconds} ${ampm}`;

            const dateEl = document.getElementById('adminLiveDateDisplay');
            const timeEl = document.getElementById('adminLiveTimeDisplay');
            const daySessionEl = document.getElementById('adminDaySessionDate');
            const nightSessionEl = document.getElementById('adminNightSessionDate');

            if (dateEl) dateEl.textContent = dateStr;
            if (timeEl) timeEl.textContent = timeStr;
            if (daySessionEl) daySessionEl.textContent = sessionDateStr;
            if (nightSessionEl) nightSessionEl.textContent = sessionDateStr;
        }

        updateClock();
        setInterval(updateClock, 1000);
    }

    window.filterMarketSection = function(category, btn) {
        currentMarketCategory = ['DAY','NIGHT'].includes(category) ? category : 'ALL';
        renderAdminMarkets();
    };

    window.handleAdminMarketSearch = function(query) {
        currentAdminMarketSearch = query || '';
        renderAdminMarkets();
    };

    function formatAdminResultHTML(resStr) {
        let open = '***', jodi = '**', close = '***';
        if (resStr) {
            const clean = resStr.replace(/_/g, '-');
            const parts = clean.split('-');
            if (parts.length >= 3) {
                open = parts[0] || '***';
                jodi = parts[1] || '**';
                close = parts[2] || '***';
            } else if (parts.length === 1 && clean !== '***') {
                jodi = clean;
            }
        }
        return `
            <div class="admin-market-result-badge">
                <span class="res-pan">${open}</span>
                <span class="res-sep">-</span>
                <span class="res-jodi">${jodi}</span>
                <span class="res-sep">-</span>
                <span class="res-pan">${close}</span>
            </div>
        `;
    }

    function createAdminMarketRowHTML(m) {
        let openVal = '', jodiVal = '', closeVal = '';
        if (m.result && m.result !== '***_**_***' && m.result !== '***-**-***') {
            const parts = m.result.replace(/_/g, '-').split('-');
            if (parts.length >= 3) {
                openVal = parts[0] === '***' ? '' : parts[0];
                jodiVal = parts[1] === '**' ? '' : parts[1];
                closeVal = parts[2] === '***' ? '' : parts[2];
            }
        }

        const dateVal = m.date || getTodayYYYYMMDD();
        const displayDate = formatDisplayDate(dateVal);

        return `
            <tr id="marketRow_${m.id}">
                <td>
                    <strong style="font-size:14px; color:#0F172A;">${escapeHtml(m.name)}</strong>
                    <br><span style="font-size:11px; font-weight:700; color:#64748B;">${m.category} Market</span>
                    <div style="margin-top: 4px; display: flex; gap: 4px; flex-wrap: wrap;">
                        <span style="font-size: 10px; padding: 2px 6px; border-radius: 4px; font-weight: 700; ${m.panelChartUrl || m.panel_chart_url ? 'background:#E0F2FE; color:#0369A1;' : 'background:#F1F5F9; color:#94A3B8;'}" title="${escapeHtml(m.panelChartUrl || m.panel_chart_url || 'No Panel Chart configured')}">
                            <i class="fa-solid fa-table-cells"></i> Panel ${m.panelChartUrl || m.panel_chart_url ? '✓' : '—'}
                        </span>
                        <span style="font-size: 10px; padding: 2px 6px; border-radius: 4px; font-weight: 700; ${m.jodiChartUrl || m.jodi_chart_url ? 'background:#EDE9FE; color:#6D28D9;' : 'background:#F1F5F9; color:#94A3B8;'}" title="${escapeHtml(m.jodiChartUrl || m.jodi_chart_url || 'No Jodi Chart configured')}">
                            <i class="fa-solid fa-hashtag"></i> Jodi ${m.jodiChartUrl || m.jodi_chart_url ? '✓' : '—'}
                        </span>
                    </div>
                </td>
                <td>
                    <span style="font-weight:700; color:#1E293B; font-size:13px; white-space: nowrap;">
                        <i class="fa-regular fa-clock" style="color:var(--admin-red);"></i> ${m.openTime} / ${m.closeTime}
                    </span>
                </td>
                <td>
                    <span class="badge-tag ${m.status === 'Running' ? 'running' : 'closed'}" id="status_badge_${m.id}">
                        <i class="fa-solid fa-circle" style="font-size:8px;"></i> ${m.status}
                    </span>
                </td>
                <td>
                    <strong class="market-result-value">${escapeHtml(m.result || '***-**-***')}</strong>
                </td>
                <td>
                    <div style="display: flex; gap: 6px; align-items: center; flex-wrap: nowrap;">

                        <button class="btn-admin primary" onclick="openDeclareResultModal('${m.name}')" 
                                style="white-space: nowrap; padding: 7px 12px; font-size: 12px;" title="Publish Live or Final Winner Result">
                            <i class="fa-solid fa-trophy"></i> Declare result
                        </button>
                        <button class="btn-admin outline" onclick="openEditMarketModal('${m.id}')" 
                                style="padding: 7px 10px; font-size: 12px;" title="Edit Market Timings & Details">
                            <i class="fa-solid fa-pen-to-square"></i>
                        </button>
                        <button class="btn-admin ${m.status === 'Running' ? 'warning' : 'success'} small" onclick="toggleMarketStatus('${m.id}')" 
                                style="padding: 7px 10px; font-size: 12px;" title="Toggle Running/Closed">
                            <i class="fa-solid fa-power-off"></i>
                        </button>
                        <button class="btn-admin danger small" onclick="deleteAdminMarket('${m.id}')" 
                                style="padding: 7px 10px; font-size: 12px;" title="Delete Market Permanently">
                            <i class="fa-solid fa-trash-can"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }

    function renderAdminMarkets() {
        const dayTbody = document.getElementById('adminDayMarketsTableBody');
        const nightTbody = document.getElementById('adminNightMarketsTableBody');
        const legacyTbody = document.getElementById('adminMarketsTableBody');

        const normalize = value => String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
        const query = normalize(currentAdminMarketSearch);
        const matches = adminState.markets.filter(m => normalize(m.name).includes(query));
        const dayMarkets = matches.filter(m => normalize(m.category) === 'day');
        const nightMarkets = matches.filter(m => normalize(m.category) === 'night');

        for (const [id, category, count] of [
            ['adminDayMarketsContainer','DAY',dayMarkets.length],
            ['adminNightMarketsContainer','NIGHT',nightMarkets.length]
        ]) {
            const card = document.getElementById(id);
            if (card) card.style.display = (currentMarketCategory === 'ALL' || currentMarketCategory === category)
                && (!query || count > 0) ? '' : 'none';
        }
        for (const [id, category] of [['filterTabAll','ALL'],['filterTabDay','DAY'],['filterTabNight','NIGHT']]) {
            const tab = document.getElementById(id);
            if (tab) { tab.classList.toggle('active',currentMarketCategory === category); tab.setAttribute('aria-pressed',String(currentMarketCategory === category)); }
        }
        const visibleCount = currentMarketCategory === 'DAY' ? dayMarkets.length : currentMarketCategory === 'NIGHT' ? nightMarkets.length : matches.length;
        const searchStatus = document.getElementById('adminMarketSearchStatus');
        if (searchStatus) {
            searchStatus.hidden = !query;
            searchStatus.textContent = visibleCount > 0 ? `${visibleCount} matching market${visibleCount === 1 ? '' : 's'}.`
                : 'No markets match your search in this category. Clear the search or choose another tab.';
        }

        // Update Tab Counts
        const countAll = document.getElementById('countAllMarkets');
        const countDay = document.getElementById('countDayMarkets');
        const countNight = document.getElementById('countNightMarkets');
        if (countAll) countAll.textContent = matches.length;
        if (countDay) countDay.textContent = dayMarkets.length;
        if (countNight) countNight.textContent = nightMarkets.length;

        if (dayTbody) {
            dayTbody.innerHTML = dayMarkets.length > 0 
                ? dayMarkets.map(createAdminMarketRowHTML).join('')
                : '<tr><td colspan="5" style="text-align:center; padding:20px; color:#94A3B8;">No Day Markets active. Click "Add New Market" above.</td></tr>';
        }
        if (nightTbody) {
            nightTbody.innerHTML = nightMarkets.length > 0 
                ? nightMarkets.map(createAdminMarketRowHTML).join('')
                : '<tr><td colspan="5" style="text-align:center; padding:20px; color:#94A3B8;">No Night Markets active. Click "Add New Market" above.</td></tr>';
        }
        if (legacyTbody) {
            legacyTbody.innerHTML = matches.map(createAdminMarketRowHTML).join('');
        }

        // Update DB Filter Dropdown
        const dbSelect = document.getElementById('dbFilterMarketSelect');
        if (dbSelect) {
            const currentVal = dbSelect.value || 'ALL';
            let opts = `<option value="ALL">All Markets (${adminState.markets.length})</option>`;
            adminState.markets.forEach(m => {
                opts += `<option value="${m.name}" ${currentVal === m.name ? 'selected' : ''}>${m.name}</option>`;
            });
            dbSelect.innerHTML = opts;
        }
    }

    // =========================================================================
    // MARKET CRUD CONTROLLER (CREATE, UPDATE, DELETE, TOGGLE)
    // =========================================================================
    window.fetchAdminMarketsFromBackend = function(strict = false) {
        return fetch('../api/get_markets.php')
            .then(res => { if (!res.ok) throw new Error('Unable to refresh markets.'); return res.json(); })
            .then(res => {
                if (res && Array.isArray(res.data)) {
                    adminState.markets = res.data.map(m => ({
                        id: String(m.market_id || m.id || m.market_name),
                        name: m.market_name || m.name,
                        category: (m.category || 'day').charAt(0).toUpperCase() + (m.category || 'day').slice(1).toLowerCase(),
                        openTime: m.open_time || m.openTime,
                        closeTime: m.close_time || m.closeTime,
                        result: m.result || '***_**_***',
                        status: (m.status || 'running').toLowerCase() === 'running' ? 'Running' : 'Closed',
                        panelChartUrl: m.panel_chart_url || m.panelChartUrl || '',
                        jodiChartUrl: m.jodi_chart_url || m.jodiChartUrl || ''
                    }));
                    adminState.markets.forEach(m => { m.date = getTodayYYYYMMDD(); });
                    renderAdminMarkets();
                    const totalMarkets = document.getElementById('totalMarketsVal');
                    if (totalMarkets) totalMarkets.textContent = adminState.markets.length;
                    if (typeof initChartManager === 'function') initChartManager();
                }
            })
            .catch(err => {
                console.error('Unable to refresh markets');
                if (strict) throw err;
            });
    };

    window.openAddMarketModal = function() {
        document.getElementById('marketCrudModalTitle').innerHTML = '<i class="fa-solid fa-plus" style="color:var(--admin-green);"></i> Add New Market';
        document.getElementById('crudMarketId').value = '';
        document.getElementById('crudActionType').value = 'create';
        document.getElementById('crudMarketName').value = '';
        document.getElementById('crudMarketCategory').value = 'day';
        document.getElementById('crudMarketStatus').value = 'running';
        document.getElementById('crudOpenTime').value = '';
        document.getElementById('crudCloseTime').value = '';
        const panelInput = document.getElementById('crudPanelChartUrl');
        const jodiInput = document.getElementById('crudJodiChartUrl');
        if (panelInput) panelInput.value = '';
        if (jodiInput) jodiInput.value = '';
        document.getElementById('crudSubmitBtn').innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Create Market';
        document.getElementById('marketCrudModalOverlay').classList.add('active');
    };

    window.openEditMarketModal = function(marketId) {
        const m = adminState.markets.find(item => String(item.id) === String(marketId));
        if (!m) return;

        document.getElementById('marketCrudModalTitle').innerHTML = `<i class="fa-solid fa-pen-to-square" style="color:var(--admin-red);"></i> Edit Market: <strong>${m.name}</strong>`;
        document.getElementById('crudMarketId').value = m.id;
        document.getElementById('crudActionType').value = 'update';
        document.getElementById('crudMarketName').value = m.name;
        document.getElementById('crudMarketCategory').value = (m.category || 'day').toLowerCase();
        document.getElementById('crudMarketStatus').value = (m.status || 'running').toLowerCase();
        document.getElementById('crudOpenTime').value = m.openTime || '';
        document.getElementById('crudCloseTime').value = m.closeTime || '';
        const panelInput = document.getElementById('crudPanelChartUrl');
        const jodiInput = document.getElementById('crudJodiChartUrl');
        if (panelInput) panelInput.value = m.panelChartUrl || m.panel_chart_url || '';
        if (jodiInput) jodiInput.value = m.jodiChartUrl || m.jodi_chart_url || '';
        document.getElementById('crudSubmitBtn').innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Update Market';
        document.getElementById('marketCrudModalOverlay').classList.add('active');
    };

    window.closeMarketCrudModal = function() {
        document.getElementById('marketCrudModalOverlay').classList.remove('active');
    };

    window.handleMarketCrudSubmit = async function(event) {
        event.preventDefault();
        const actionType = document.getElementById('crudActionType').value;
        const marketId = document.getElementById('crudMarketId').value;
        const name = document.getElementById('crudMarketName').value.trim().toUpperCase();
        const category = document.getElementById('crudMarketCategory').value;
        const status = document.getElementById('crudMarketStatus').value;
        const openTime = document.getElementById('crudOpenTime').value.trim();
        const closeTime = document.getElementById('crudCloseTime').value.trim();
        const panelChartUrl = document.getElementById('crudPanelChartUrl') ? document.getElementById('crudPanelChartUrl').value.trim() : '';
        const jodiChartUrl = document.getElementById('crudJodiChartUrl') ? document.getElementById('crudJodiChartUrl').value.trim() : '';

        if (!name || !openTime || !closeTime) {
            window.uiNotice('âš ï¸ Please fill in all required fields!');
            return;
        }

        // Validate URLs format if provided
        if (panelChartUrl && !/^https:\/\//i.test(panelChartUrl)) {
            window.uiNotice('âš ï¸ Panel Chart URL must be a valid secure HTTPS URL!');
            return;
        }
        if (jodiChartUrl && !/^https:\/\//i.test(jodiChartUrl)) {
            window.uiNotice('âš ï¸ Jodi Chart URL must be a valid secure HTTPS URL!');
            return;
        }

        const payload = {
            action: actionType,
            market_id: marketId,
            market_name: name,
            category: category,
            status: status,
            open_time: openTime,
            close_time: closeTime,
            panel_chart_url: panelChartUrl,
            jodi_chart_url: jodiChartUrl
        };

        const button = event.target.querySelector('[type="submit"]');
        if (button?.disabled) return;
        if (button) button.disabled = true;
        try {
            await saveMarketChange(payload);
            closeMarketCrudModal();
        } catch (error) {
            window.uiNotice(error.message);
        } finally {
            if (button) button.disabled = false;
        }
    };

    const pendingMarketChanges = new Set();
    async function saveMarketChange(payload) {
        const key = String(payload.market_id || payload.market_name);
        if (pendingMarketChanges.has(key)) throw new Error('A change is already being saved.');
        pendingMarketChanges.add(key);
        try {
            const response = await fetch('../api/manage_markets.php', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await response.json();
            if (!response.ok || data.status !== 'success') throw new Error(data.message || 'Unable to save market.');
            await window.fetchAdminMarketsFromBackend(true);
            localStorage.setItem('matka_markets_list', JSON.stringify(adminState.markets));
            return data;
        } finally { pendingMarketChanges.delete(key); }
    }
    window.deleteAdminMarket = async function(marketId) {
        const market = adminState.markets.find(m => String(m.id) === String(marketId));
        if (!market || !confirm('Delete market "' + market.name + '"?')) return;
        try { await saveMarketChange({ action: 'delete', market_id: market.id }); }
        catch (error) { window.uiNotice(error.message); }
    };
    window.toggleMarketStatus = async function(marketId) {
        const market = adminState.markets.find(m => String(m.id) === String(marketId));
        if (!market) return;
        try { await saveMarketChange({ action: 'toggle_status', market_id: market.id,
            status: market.status === 'Running' ? 'closed' : 'running' }); }
        catch (error) { window.uiNotice(error.message); }
    };

    window.submitLiveOpenResult = async function() {
        const marketName = document.getElementById('declareMarketName')?.textContent.trim();
        const dateVal = document.getElementById('declareResultDate')?.value || getTodayYYYYMMDD();
        const openPanna = document.getElementById('openPannaInput')?.value.trim();
        if (!/^[0-9]{3}$/.test(openPanna || '')) {
            window.uiNotice('Enter a 3-digit open pana.');
            document.getElementById('openPannaInput')?.focus();
            return;
        }
        const button = document.getElementById('btnActionLiveOpen');
        button.disabled = true;
        const buttonContent = button.innerHTML;
        button.textContent = 'Publishing...';
        try {
            const response = await fetch('../api/declare_result.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'live_open', market: marketName, date: dateVal, openPanna })
            });
            const body = await response.json();
            if (!response.ok || body.status !== 'success') throw new Error(body.message || 'The result could not be published.');
            const openAnk = calculateAnk(openPanna);
            const liveResult = `${openPanna}-${openAnk}*-***`;
            const target = adminState.markets.find(m => m.name === marketName);
            if (target) Object.assign(target, { result: liveResult, date: dateVal, status: 'Running' });
            const latestResults = JSON.parse(localStorage.getItem('matka_latest_results') || '{}');
            latestResults[marketName] = { market: marketName, result: liveResult, date: dateVal,
                openPanna, jodi: `${openAnk}*`, closePanna: '***', status: 'Running', updatedAt: new Date().toISOString() };
            localStorage.setItem('matka_latest_results', JSON.stringify(latestResults));
            window.dispatchEvent(new StorageEvent('storage', { key: 'matka_latest_results', newValue: JSON.stringify(latestResults) }));
            renderAdminMarkets();
            renderAdminResultsDatabase();
            closeResultModal();
            window.uiNotice(`Open result ${liveResult} published for ${marketName}.`);
        } catch (error) {
            window.uiNotice(error.message || 'The result could not be published. Please retry.');
        } finally {
            button.disabled = false;
            button.innerHTML = buttonContent;
        }
    };
    // =========================================================================
    // DECLARED RESULTS DATABASE VIEWER & CONTROLLER
    // =========================================================================
    // currentDbMarketFilter initialized at top of scope
    window.filterAdminResultsDb = function() {
        const select = document.getElementById('dbFilterMarketSelect');
        currentDbMarketFilter = select ? select.value : 'ALL';
        renderAdminResultsDatabase();
    };

    window.refreshAdminResultsDatabase = function() {
        fetch('../api/get_results.php')
            .then(res => res.json())
            .then(res => {
                if (res && res.data && Array.isArray(res.data) && res.data.length > 0) {
                    const localHistorical = JSON.parse(localStorage.getItem('matka_historical_results') || '[]');
                    const merged = [...localHistorical];
                    res.data.forEach(dbRow => {
                        const exists = merged.some(m => m.market === dbRow.market && m.date === dbRow.date);
                        if (!exists) merged.push(dbRow);
                    });
                    localStorage.setItem('matka_historical_results', JSON.stringify(merged));
                }
                renderAdminResultsDatabase();
                window.uiNotice('✅ Database records refreshed from backend!');
            })
            .catch(() => {
                renderAdminResultsDatabase();
            });
    };

    window.deleteResultDbRecord = function(recId) {
        if (confirm("Are you sure you want to delete this result record from the database?")) {
            const historicalResults = JSON.parse(localStorage.getItem('matka_historical_results') || '[]');
            const targetRec = historicalResults.find(r => r.id === recId || (r.market + '_' + r.date) === recId);
            if (targetRec) {
                fetch('../api/declare_result.php', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        action: 'reset',
                        market: targetRec.market,
                        date: targetRec.date
                    })
                }).catch(e => console.log('Reset sync'));
            }
            const updated = historicalResults.filter(r => r.id !== recId && (r.market + '_' + r.date) !== recId);
            localStorage.setItem('matka_historical_results', JSON.stringify(updated));
            renderAdminResultsDatabase();
        }
    };

    window.clearAllResultsDatabase = function() {
        if (confirm("Are you sure you want to clear all declared results history from the database?")) {
            localStorage.removeItem('matka_historical_results');
            renderAdminResultsDatabase();
            window.uiNotice("Database history cleared.");
        }
    };

    function renderAdminResultsDatabase() {
        const tbody = document.getElementById('adminResultsDatabaseTableBody');
        const countEl = document.getElementById('dbCountNum');
        if (!tbody) return;

        let list = JSON.parse(localStorage.getItem('matka_historical_results') || '[]');

        if (countEl) countEl.textContent = list.length;

        if (currentDbMarketFilter !== 'ALL') {
            list = list.filter(r => r.market === currentDbMarketFilter);
        }

        if (list.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="9" style="text-align: center; color: #94A3B8; padding: 28px;">
                        <i class="fa-solid fa-database" style="font-size: 24px; margin-bottom: 8px; display: block; opacity: 0.5;"></i>
                        No declared results in database yet. Type numbers above and click <strong>"Declare Result"</strong> to record results!
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = list.map((r, idx) => {
            const rowId = r.id || `RES${100 + idx}`;
            const displayDate = formatDisplayDate(r.date);
            const openPan = r.openPanna || '***';
            const jodiDig = r.jodi || '**';
            const closePan = r.closePanna || '***';
            const resStr = r.result || `${openPan}-${jodiDig}-${closePan}`;
            const cat = r.category || (r.market && r.market.includes('NIGHT') ? 'Night' : 'Day');

            return `
                <tr>
                    <td><code>${rowId}</code></td>
                    <td>
                        <strong style="font-size: 14px; color: #0F172A;">${r.market}</strong>
                        <br><span style="font-size: 11px; font-weight: 700; color: #64748B;">${cat} Market</span>
                    </td>
                    <td>
                        <span class="market-date-badge"><i class="fa-regular fa-calendar"></i> ${displayDate}</span>
                    </td>
                    <td><strong style="font-family: monospace; font-size: 15px; color: #B71C1C;">${openPan}</strong></td>
                    <td><span style="background: #B71C1C; color: #FFFFFF; font-family: monospace; font-weight: 900; padding: 2px 7px; border-radius: 4px;">${jodiDig}</span></td>
                    <td><strong style="font-family: monospace; font-size: 15px; color: #B71C1C;">${closePan}</strong></td>
                    <td>
                        <strong style="font-family: monospace; color: #B71C1C; font-size: 15px;">${resStr}</strong>
                    </td>
                    <td>
                        <span class="db-status-badge">
                            <i class="fa-solid fa-circle-check"></i> ${r.status || 'SAVED IN DATABASE'}
                        </span>
                    </td>
                    <td>
                        <button class="btn-admin danger small" onclick="deleteResultDbRecord('${rowId}')" title="Delete record from database">
                            <i class="fa-solid fa-trash-can"></i>
                        </button>
                    </td>
                </tr>
            `;
        }).join('');
    }

    function renderAdminUsers() {
        const tbody=document.getElementById('adminUsersTableBody');
        if(!adminState.users.length){tbody.innerHTML='<tr><td colspan="8">No members found.</td></tr>';return;}
        tbody.innerHTML=adminState.users.map(u=>{
            const removed=u.status==='Anonymized',blocked=u.status==='Blocked';
            return `<tr id="userRow_${u.id}"><td>#${u.id}</td><td><strong>${escapeHtml(u.name)}</strong></td><td>${escapeHtml(u.mobile||'Removed')}<br><small>${escapeHtml(u.joined)}</small></td>
            <td><span class="badge-tag ${blocked?'closed':removed?'':'running'}">${escapeHtml(u.status)}</span></td><td>${escapeHtml(u.refCode)}</td><td>₹${Number(u.refIncome||0).toFixed(2)}</td><td>₹${Number(u.balance||0).toFixed(2)}</td>
            <td>${removed?'—':`<details class="member-actions"><summary>Manage</summary><div>
            <button type="button" onclick="addFundsModal(${u.id})">Add balance</button><button type="button" onclick="deductFundsModal(${u.id})">Deduct balance</button>
            <button type="button" onclick="toggleBlockUser(${u.id})">${blocked?'Unblock':'Block'}</button><button type="button" onclick="resetMpinModal(${u.id})">Reset PIN</button>
            <button type="button" onclick="deleteAdminUser(${u.id})">Delete</button><button type="button" onclick="deleteAdminUser(${u.id},true)">Anonymize</button></div></details>`}</td></tr>`;
        }).join('');
    }

    window.toggleBlockUser = async function(userId) {
        const user = adminState.users.find(u => u.id === userId);
        if (!user || pendingMemberActions.has(userId)) return;
        const nextStatus = user.status === 'Blocked' ? 'active' : 'blocked';
        if (!confirm(`${nextStatus === 'blocked' ? 'Block' : 'Unblock'} ${user.name}?`)) return;
        pendingMemberActions.add(userId);
        try {
            const response = await fetch('../api/auth.php', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'update_user_status',user_id:userId,status:nextStatus})});
            const result = await response.json();
            if (!response.ok || !result.success) throw new Error(result.message || 'Unable to update user.');
            await fetchAdminUsersFromBackend();
            window.uiNotice(`User ${nextStatus}.`);
        } catch (error) { window.uiNotice(error.message || 'Unable to update user.', 'error'); }
        finally { pendingMemberActions.delete(userId); }
    };

    const pendingMemberActions=new Set();
    window.deleteAdminUser=async(userId,anonymize=false)=>{
        const user=adminState.users.find(u=>u.id===userId);if(!user||pendingMemberActions.has(userId))return;
        const message=anonymize?'Remove profile, phone and bank details? Settled transaction identifiers, audit and referral history are retained. This cannot be undone.':'Permanently delete this unused account? Accounts with history require anonymization instead.';
        if(!confirm(message))return;
        pendingMemberActions.add(userId);
        try{
            const response=await fetch('../api/auth.php',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:anonymize?'anonymize_user':'delete_user',user_id:userId})});
            const data=await response.json();
            if(!response.ok||!data.success){if(data.can_anonymize){pendingMemberActions.delete(userId);return window.deleteAdminUser(userId,true);}throw Error(data.message||'Unable to remove account.');}
            await fetchAdminUsersFromBackend();window.uiNotice(data.message);
        }catch(error){window.uiNotice(error.message,'error');}finally{pendingMemberActions.delete(userId);}
    };
    function renderAdminBids() {
        const tbody = document.getElementById('adminBidsTableBody');
        if (!tbody) return;

        const allBids = adminState.recentBids;
        if (!allBids.length) { tbody.innerHTML = '<tr><td colspan="8">No entries found.</td></tr>'; return; }

        tbody.innerHTML = allBids.map(b => `
            <tr>
                <td><code>${escapeHtml(b.id)}</code></td>
                <td>
                    <strong>${escapeHtml(b.user)}</strong>
                    ${b.phone ? `<br><small style="color: #64748B;">${escapeHtml(b.phone)}</small>` : ''}
                </td>
                <td><strong>${escapeHtml(b.market)}</strong> (${escapeHtml(b.session)})</td>
                <td><span style="font-weight:700; color:#B71C1C;">${escapeHtml(b.type)}</span> [${escapeHtml(b.digit)}]</td>
                <td><strong>₹${escapeHtml(b.amount)}</strong></td>
                <td>
                    <span class="badge-tag ${b.status === 'Won' ? 'running' : (b.status === 'Lost' ? 'closed' : 'only-close')}">
                        ${escapeHtml(b.status)}
                    </span>
                </td>
            </tr>
        `).join('');
    }

    // Real-time synchronization when user places a bid, updates bank details or wallet in another tab
    window.addEventListener('storage', (e) => {
        if (e.key === 'matka_user_bids') {
            renderAdminBids();
        }
        if (e.key === 'matka_all_bank_details') {
            renderAdminBankDetails();
        }
        if (e.key === 'matka_user_wallet' || e.key === 'matka_users') {
            if (adminReady && !document.hidden) fetchAdminUsersFromBackend();
        }
    });

    // =========================================================================
    // MODAL HANDLERS & 3-2-3 DIGIT RESULT DECLARATION ENGINE (IMAGE 2)
    // =========================================================================
    function calculateAnk(pannaStr) {
        if (!pannaStr || pannaStr.length !== 3 || isNaN(pannaStr)) return null;
        const sum = pannaStr.split('').reduce((acc, d) => acc + parseInt(d, 10), 0);
        return String(sum % 10);
    }

    window.handlePannaInput = function() {
        const openInput = document.getElementById('openPannaInput');
        const closeInput = document.getElementById('closePannaInput');
        const jodiInput = document.getElementById('jodiInput');

        if (openInput) openInput.value = openInput.value.replace(/[^0-9]/g, '').slice(0, 3);
        if (closeInput) closeInput.value = closeInput.value.replace(/[^0-9]/g, '').slice(0, 3);

        const openVal = openInput ? openInput.value : '';
        const closeVal = closeInput ? closeInput.value : '';

        const openAnk = calculateAnk(openVal);
        const closeAnk = calculateAnk(closeVal);

        const openAnkEl = document.getElementById('openAnkVal');
        const closeAnkEl = document.getElementById('closeAnkVal');
        if (openAnkEl) openAnkEl.textContent = openAnk !== null ? openAnk : '-';
        if (closeAnkEl) closeAnkEl.textContent = closeAnk !== null ? closeAnk : '-';

        // Auto calculate Jodi if both Ank are available and Jodi hasn't been manually edited
        if (openAnk !== null && closeAnk !== null && jodiInput && !jodiInput.dataset.manualEdited) {
            jodiInput.value = `${openAnk}${closeAnk}`;
        } else if (openAnk !== null && closeAnk === null && jodiInput && !jodiInput.dataset.manualEdited) {
            jodiInput.value = `${openAnk}*`;
        }

        // Auto-advance cursor when 3 digits entered in Open Pana
        if (openVal.length === 3 && window.currentResultDeclarationMode === 'winner') {
            if (closeInput && closeInput.value.length === 0) {
                closeInput.focus();
            }
        }

        updateLiveResultPreview();
    };

    window.setResultDeclarationMode = function(mode) {
        window.currentResultDeclarationMode = mode;
        const btnOpen = document.getElementById('btnModeOpen');
        const btnWinner = document.getElementById('btnModeWinner');
        const btnTools = document.getElementById('btnModeTools');
        const panelOpen = document.getElementById('actionPanelOpen');
        const panelWinner = document.getElementById('actionPanelWinner');
        const panelTools = document.getElementById('actionPanelTools');
        const hintText = document.getElementById('resultModeHintText');
        const hintIcon = document.getElementById('resultModeHintIcon');
        const colOpen = document.getElementById('colOpenPanna');
        const colClose = document.getElementById('colClosePanna');
        const colJodi = document.getElementById('colJodi');

        if (btnOpen) btnOpen.className = 'result-tab-btn' + (mode === 'open' ? ' active open-mode' : '');
        if (btnWinner) btnWinner.className = 'result-tab-btn' + (mode === 'winner' ? ' active winner-mode' : '');
        if (btnTools) btnTools.className = 'result-tab-btn' + (mode === 'tools' ? ' active' : '');

        if (panelOpen) panelOpen.style.display = mode === 'open' ? 'flex' : 'none';
        if (panelWinner) panelWinner.style.display = mode === 'winner' ? 'flex' : 'none';
        if (panelTools) panelTools.style.display = mode === 'tools' ? 'flex' : 'none';

        if (colOpen) colOpen.style.opacity = '1';
        if (colClose) colClose.style.opacity = mode === 'open' ? '0.45' : '1';
        if (colJodi) colJodi.style.opacity = mode === 'open' ? '0.7' : '1';

        const openInput = document.getElementById('openPannaInput');
        const closeInput = document.getElementById('closePannaInput');

        if (mode === 'open') {
            if (hintText) hintText.textContent = "☀️ Step 1 (Daytime): Enter 3-digit Open Pana. Market stays RUNNING for close betting.";
            if (hintIcon) hintIcon.style.color = "#D97706";
            if (closeInput) closeInput.required = false;
            openInput?.focus();
        } else if (mode === 'winner') {
            if (hintText) hintText.textContent = "🏆 Step 2 (Close Time): Enter Close Pana. Jodi calculates automatically! Settle all bids.";
            if (hintIcon) hintIcon.style.color = "#B71C1C";
            if (closeInput) closeInput.required = true;
            if (openInput && openInput.value.length === 3) {
                closeInput?.focus();
            } else {
                openInput?.focus();
            }
        } else {
            if (hintText) hintText.textContent = "⚙️ Admin Tools: Use Result Correction or Reset only if an error was made.";
            if (hintIcon) hintIcon.style.color = "#6366F1";
            if (closeInput) closeInput.required = false;
        }
        updateLiveResultPreview();
    };

    window.handleJodiManualInput = function() {
        const jodiInput = document.getElementById('jodiInput');
        if (jodiInput) {
            jodiInput.value = jodiInput.value.replace(/[^0-9]/g, '').slice(0, 2);
            jodiInput.dataset.manualEdited = "true";
        }
        updateLiveResultPreview();
    };

    function updateLiveResultPreview() {
        const openVal = document.getElementById('openPannaInput')?.value.trim() || '';
        const jodiVal = document.getElementById('jodiInput')?.value.trim() || '';
        const closeVal = document.getElementById('closePannaInput')?.value.trim() || '';

        const prevOpen = document.getElementById('prevOpenPannaDisplay');
        const prevJodi = document.getElementById('prevJodiDisplay');
        const prevClose = document.getElementById('prevClosePannaDisplay');

        if (prevOpen) prevOpen.textContent = openVal.length > 0 ? openVal : '***';
        if (prevJodi) prevJodi.textContent = jodiVal.length > 0 ? jodiVal : '**';
        if (prevClose) prevClose.textContent = closeVal.length > 0 ? closeVal : '***';
    }

    window.openDeclareResultModal = function(marketName) {
        const target = adminState.markets.find(m => m.name === marketName) || {
            id: 'm_' + (marketName || 'CUSTOM'),
            name: marketName || 'MARKET',
            category: 'Day',
            openTime: '11:35 AM',
            closeTime: '12:35 PM',
            result: '***-**-***',
            date: getTodayYYYYMMDD()
        };

        document.getElementById('declareMarketName').textContent = target.name;
        const subEl = document.getElementById('declareMarketSubtitle');
        if (subEl) subEl.querySelector('#declareMarketName').textContent = target.name;

        const catBadge = document.getElementById('declareMarketCategoryBadge');
        if (catBadge) {
            catBadge.textContent = `${target.category} Market`;
            catBadge.className = target.category === 'Day' ? 'badge-tag running' : 'badge-tag only-close';
        }

        const timingsEl = document.getElementById('declareMarketTimings');
        if (timingsEl) timingsEl.textContent = `${target.openTime} / ${target.closeTime}`;

        const dateInput = document.getElementById('declareResultDate');
        if (dateInput) {
            dateInput.value = target.date || getTodayYYYYMMDD();
        }

        const openInput = document.getElementById('openPannaInput');
        const jodiInput = document.getElementById('jodiInput');
        const closeInput = document.getElementById('closePannaInput');

        if (jodiInput) delete jodiInput.dataset.manualEdited;

        let openPanna = '', jodi = '', closePanna = '';
        if (target.result && target.result !== '***_**_***' && target.result !== '***-**-***') {
            const parts = target.result.replace(/_/g, '-').split('-');
            if (parts.length >= 3) {
                openPanna = parts[0] === '***' ? '' : parts[0];
                jodi = parts[1] === '**' ? '' : parts[1];
                closePanna = parts[2] === '***' ? '' : parts[2];
            }
        }

        if (openInput) openInput.value = openPanna;
        if (jodiInput) jodiInput.value = jodi;
        if (closeInput) closeInput.value = closePanna;

        // Smart mode default: if open digits already exist, open in Winner Mode; otherwise Live Open Mode
        if (openPanna && openPanna.length === 3) {
            window.setResultDeclarationMode('winner');
        } else {
            window.setResultDeclarationMode('open');
        }

        handlePannaInput();
        document.getElementById('resultModalOverlay').classList.add('active');
    };

    window.closeResultModal = function() {
        document.getElementById('resultModalOverlay').classList.remove('active');
    };

    window.resetCurrentMarketResult = async function() {
        const marketName = document.getElementById('declareMarketName')?.textContent.trim();
        if (!marketName || !confirm(`Reset ${marketName} to pending?`)) return;
        const target = adminState.markets.find(m => m.name === marketName);
        const dateVal = document.getElementById('declareResultDate')?.value || getTodayYYYYMMDD();
        try {
            const response = await fetch('../api/declare_result.php', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'reset', market: marketName, date: dateVal })
            });
            const body = await response.json();
            if (!response.ok || body.status !== 'success') throw new Error(body.message || 'Reset failed.');
            if (target) Object.assign(target, { result: '***_**_***', status: 'Running' });
            const latestResults = JSON.parse(localStorage.getItem('matka_latest_results') || '{}');
            delete latestResults[marketName];
            localStorage.setItem('matka_latest_results', JSON.stringify(latestResults));
            window.dispatchEvent(new StorageEvent('storage', { key: 'matka_latest_results', newValue: JSON.stringify(latestResults) }));
            renderAdminMarkets();
            renderAdminResultsDatabase();
            closeResultModal();
            window.uiNotice(`${marketName} is pending again.`);
        } catch (error) {
            window.uiNotice(error.message || 'Could not reset the result.');
        }
    };
    window.handlePreviewSettlement = async function() {
        const marketName = document.getElementById('declareMarketName')?.textContent.trim();
        const dateVal = document.getElementById('declareResultDate')?.value || getTodayYYYYMMDD();
        const openPanna = document.getElementById('openPannaInput')?.value.trim();
        const jodi = document.getElementById('jodiInput')?.value.trim();
        const closePanna = document.getElementById('closePannaInput')?.value.trim();

        if (!marketName) return;

        try {
            const res = await fetch('../api/declare_result.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'preview',
                    market: marketName,
                    date: dateVal,
                    openPanna: openPanna,
                    jodi: jodi,
                    closePanna: closePanna
                })
            });
            const data = await res.json();
            if (data.status === 'success' && data.preview) {
                const p = data.preview;
                window.uiNotice(`ðŸ” PREVIEW SETTLEMENT (Simulated - No Database Changes Saved):\n\nMarket: ${p.market}\nDeclared Result: [${p.result}]\nDate: ${p.date}\nTotal Eligible Bids: ${p.total_bids}\nEstimated Winners: ${p.estimated_winners}\nEstimated Payout: ₹${p.estimated_payout.toLocaleString('en-IN')}`);
            } else {
                window.uiNotice(`âš ï¸ Preview Notice: ${data.message || 'No bids to preview'}`);
            }
        } catch (e) {
            window.uiNotice('Failed to calculate preview: ' + e.message);
        }
    };

    window.handleResultCorrection = async function() {
        const marketName = document.getElementById('declareMarketName')?.textContent.trim();
        const dateVal = document.getElementById('declareResultDate')?.value || getTodayYYYYMMDD();
        const openPanna = document.getElementById('openPannaInput')?.value.trim();
        const jodi = document.getElementById('jodiInput')?.value.trim();
        const closePanna = document.getElementById('closePannaInput')?.value.trim();

        if (!marketName) return;

        const reason = prompt(`âš ï¸ CONTROLLED RESULT CORRECTION\n\nEnter the specific reason for correcting settled result on ${marketName} (minimum 5 characters):\n\n(This will safely reverse previously credited amounts and re-settle all bets using the new result)`);
        if (!reason || reason.trim().length < 5) {
            if (reason !== null) window.uiNotice("âŒ Result correction cancelled: A specific reason of at least 5 characters is required.");
            return;
        }

        try {
            const res = await fetch('../api/declare_result.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'correct_result',
                    market: marketName,
                    date: dateVal,
                    openPanna: openPanna,
                    jodi: jodi,
                    closePanna: closePanna,
                    reason: reason.trim()
                })
            });
            const data = await res.json();
            if (res.ok && data.status === 'success') {
                window.uiNotice(`🎉 ${data.message}`);
                renderAdminMarkets();
                renderAdminResultsDatabase();
                closeResultModal();
            } else {
                window.uiNotice(`âŒ Correction Failed: ${data.message || 'Server error'}`);
            }
        } catch (e) {
            window.uiNotice('Network error during result correction: ' + e.message);
        }
    };

    const resultForm = document.getElementById('declareResultForm');
    if (resultForm) {
        resultForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const marketName = document.getElementById('declareMarketName').textContent.trim();
            const dateVal = document.getElementById('declareResultDate').value;
            const openPanna = document.getElementById('openPannaInput').value.trim();
            const jodi = document.getElementById('jodiInput').value.trim();
            const closePanna = document.getElementById('closePannaInput').value.trim();

            if (!/^[0-9]{3}$/.test(openPanna)) {
                window.uiNotice("âŒ Please enter exactly 3 digits for Open Pana (e.g. 140)!");
                document.getElementById('openPannaInput').focus();
                return;
            }
            if (!/^[0-9]{2}$/.test(jodi)) {
                window.uiNotice("âŒ Please enter exactly 2 digits for Jodi (e.g. 59)!");
                document.getElementById('jodiInput').focus();
                return;
            }
            if (!/^[0-9]{3}$/.test(closePanna)) {
                window.uiNotice("âŒ Please enter exactly 3 digits for Close Pana (e.g. 234)!");
                document.getElementById('closePannaInput').focus();
                return;
            }

            const fullResult = `${openPanna}-${jodi}-${closePanna}`;

            if (!confirm(`âš ï¸ CONFIRM RESULT DECLARATION:\n\nMarket: ${marketName}\nResult: [${fullResult}]\nDate: ${dateVal}\n\nAre you sure you want to declare this winner result and commit atomic settlement?`)) {
                return;
            }

            const submitBtn = resultForm.querySelector('button[type="submit"]');
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Committing Settlement...';
            }

            try {
                // Await server database transaction commitment before declaring success
                const res = await fetch('../api/declare_result.php', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        action: 'publish',
                        market: marketName,
                        date: dateVal,
                        openPanna: openPanna,
                        jodi: jodi,
                        closePanna: closePanna
                    })
                });
                const resData = await res.json();

                if (!res.ok || resData.status !== 'success') {
                    window.uiNotice(`âŒ Settlement Error: ${resData.message || 'Server rejected result declaration'}`);
                    if (submitBtn) {
                        submitBtn.disabled = false;
                        submitBtn.innerHTML = '<i class="fa-solid fa-trophy"></i> 2. Publish Winner Result';
                    }
                    return;
                }

                const target = adminState.markets.find(m => m.name === marketName);
                if (target) {
                    target.result = fullResult;
                    target.date = dateVal;
                    target.status = "Closed";
                }

                // Save to localStorage for instant UI sync
                const latestResults = JSON.parse(localStorage.getItem('matka_latest_results') || '{}');
                latestResults[marketName] = {
                    market: marketName,
                    result: fullResult,
                    date: dateVal,
                    openPanna: openPanna,
                    jodi: jodi,
                    closePanna: closePanna,
                    status: "Closed",
                    updatedAt: new Date().toISOString()
                };
                localStorage.setItem('matka_latest_results', JSON.stringify(latestResults));

                const historicalResults = JSON.parse(localStorage.getItem('matka_historical_results') || '[]');
                const recordId = resData.data?.id || ('RES' + Date.now().toString().slice(-6));
                const record = {
                    id: recordId,
                    market: marketName,
                    category: target ? target.category : 'Day',
                    date: dateVal,
                    openPanna: openPanna,
                    jodi: jodi,
                    closePanna: closePanna,
                    result: fullResult,
                    status: 'SAVED IN DATABASE',
                    declaredAt: new Date().toLocaleTimeString('en-IN')
                };
                const existingIdx = historicalResults.findIndex(r => r.market === marketName && r.date === dateVal);
                if (existingIdx >= 0) {
                    historicalResults[existingIdx] = record;
                } else {
                    historicalResults.unshift(record);
                }
                localStorage.setItem('matka_historical_results', JSON.stringify(historicalResults));

                window.dispatchEvent(new StorageEvent('storage', {
                    key: 'matka_latest_results',
                    newValue: JSON.stringify(latestResults)
                }));
                window.dispatchEvent(new StorageEvent('storage', {
                    key: 'matka_historical_results',
                    newValue: JSON.stringify(historicalResults)
                }));

                renderAdminMarkets();
                renderAdminResultsDatabase();

                const winnersCount = resData.data?.winners ?? 0;
                const payoutTotal = resData.data?.payout ?? 0;
                window.uiNotice(`🎉 Result [${fullResult}] Committed Successfully for ${marketName}!\n\n✅ Entries Processed: ${resData.data?.entries_processed || 0}\n✅ Winning Entries: ${winnersCount}\n✅ Payout Total: ₹${payoutTotal}\n✅ Status: SETTLED in Database`);
                closeResultModal();
            } catch (err) {
                window.uiNotice(`âŒ Network or Server Error: ${err.message}`);
            } finally {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = '<i class="fa-solid fa-trophy"></i> 2. Publish Winner Result';
                }
            }
        });
    }

    async function adjustUserWallet(userId, direction) {
        const user = adminState.users.find(u => u.id === userId);
        if (!user) return;
        const answer = prompt(direction > 0 ? 'Amount to add:' : 'Amount to deduct:', direction > 0 ? '500' : '100');
        if (answer === null) return;
        const amount = Number(answer);
        if (!Number.isFinite(amount) || amount <= 0 || Math.round(amount * 100) !== amount * 100) {
            window.uiNotice('Enter a valid amount with up to two decimal places.', 'error');
            return;
        }
        try {
            const response = await fetch('../api/auth.php', { method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'adjust_balance_delta', user_id: userId, delta: direction * amount }) });
            const result = await response.json();
            if (!response.ok || !result.success) throw new Error(result.message || 'Unable to update balance.');
            user.balance = Number(result.new_balance);
            renderAdminUsers();
            renderAdminMetrics();
            window.uiNotice('Wallet balance updated.');
        } catch (error) { window.uiNotice(error.message || 'Unable to update balance.', 'error'); }
    }
    window.addFundsModal = userId => adjustUserWallet(userId, 1);
    window.deductFundsModal = userId => adjustUserWallet(userId, -1);
    window.resetMpinModal = async function(userId) {
        const newPin = prompt('Enter new 4-digit MPIN:');
        if (newPin === null) return;
        if (!/^\d{4}$/.test(newPin)) { window.uiNotice('Enter exactly 4 digits.', 'error'); return; }
        try {
            const response = await fetch('../api/auth.php', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'reset_mpin',user_id:userId,mpin:newPin})});
            const result = await response.json();
            if (!response.ok || !result.success) throw new Error(result.message || 'Unable to reset MPIN.');
            window.uiNotice('MPIN reset.');
        } catch (error) { window.uiNotice(error.message || 'Unable to reset MPIN.', 'error'); }
    };
    // =========================================================================
    // MARKET CHART MANAGER (PANEL & JODI LIVE EMBEDDED URLS + CUSTOM HTML)
    // =========================================================================
    let currentAdminPreviewMode = 'PANEL';

    window.initChartManager = function() {
        const select = document.getElementById('adminChartMarketSelect');
        if (!select) return;

        const currentVal = select.value;
        select.innerHTML = adminState.markets.map(m => `
            <option value="${m.name}" ${m.name === currentVal ? 'selected' : ''}>${m.name} (${m.category} Market)</option>
        `).join('');

        loadAdminChartSettings();
    };

    window.loadAdminChartSettings = function() {
        const select = document.getElementById('adminChartMarketSelect');
        const panelInput = document.getElementById('adminChartPanelUrlInput');
        const jodiInput = document.getElementById('adminChartJodiUrlInput');
        if (!select) return;

        const marketName = select.value;
        const market = adminState.markets.find(m => (m.name || '').toUpperCase() === (marketName || '').toUpperCase());

        if (panelInput) {
            panelInput.value = (market && (market.panelChartUrl || market.panel_chart_url)) ? (market.panelChartUrl || market.panel_chart_url) : '';
        }
        if (jodiInput) {
            jodiInput.value = (market && (market.jodiChartUrl || market.jodi_chart_url)) ? (market.jodiChartUrl || market.jodi_chart_url) : '';
        }

        previewAdminChart(currentAdminPreviewMode);
    };

    window.syncAdminChartUrlInputs = function() {
        if (window._chartPreviewDebounce) clearTimeout(window._chartPreviewDebounce);
        window._chartPreviewDebounce = setTimeout(() => {
            previewAdminChart(currentAdminPreviewMode);
        }, 500);
    };

    window.fillDpbossTemplateUrls = function() {
        const select = document.getElementById('adminChartMarketSelect');
        const panelInput = document.getElementById('adminChartPanelUrlInput');
        const jodiInput = document.getElementById('adminChartJodiUrlInput');
        if (!select || !panelInput || !jodiInput) return;

        const marketName = select.value;
        const slug = (marketName || 'kalyan').toLowerCase().replace(/[^a-z0-9]+/g, '-');
        
        panelInput.value = `https://dpbossss.net/panel-chart-record/${slug}.php`;
        jodiInput.value = `https://dpbossss.net/jodi-chart-record/${slug}.php`;

        previewAdminChart(currentAdminPreviewMode);
        window.uiNotice(`✨ Auto-filled standard dpbossss.net URLs for ${marketName}!\nClick "Save & Publish Chart URLs to Market" to persist.`);
    };

    window.saveAdminChartUrls = async function() {
        const select = document.getElementById('adminChartMarketSelect');
        const panelInput = document.getElementById('adminChartPanelUrlInput');
        const jodiInput = document.getElementById('adminChartJodiUrlInput');
        const btn = document.getElementById('saveChartUrlsBtn');
        if (!select) return;

        const marketName = select.value;
        const market = adminState.markets.find(m => (m.name || '').toUpperCase() === (marketName || '').toUpperCase());
        if (!market) {
            window.uiNotice('âš ï¸ Market not found!');
            return;
        }

        const panelUrl = panelInput ? panelInput.value.trim() : '';
        const jodiUrl = jodiInput ? jodiInput.value.trim() : '';

        if (panelUrl && !panelUrl.startsWith('https://')) {
            window.uiNotice('âš ï¸ Panel Chart URL must be a valid secure URL starting with https://');
            if (panelInput) panelInput.focus();
            return;
        }
        if (jodiUrl && !jodiUrl.startsWith('https://')) {
            window.uiNotice('âš ï¸ Jodi Chart URL must be a valid secure URL starting with https://');
            if (jodiInput) jodiInput.focus();
            return;
        }

        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving URLs...';
        }

        try {
            const res = await fetch('../api/manage_markets.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'update',
                    market_id: market.id || market.market_id,
                    market_name: market.name,
                    category: (market.category || 'day').toLowerCase(),
                    open_time: market.openTime || market.open_time,
                    close_time: market.closeTime || market.close_time,
                    status: (market.status || 'running').toLowerCase(),
                    panel_chart_url: panelUrl,
                    jodi_chart_url: jodiUrl
                })
            });
            const data = await res.json();
            if (data.status === 'success') {
                market.panelChartUrl = panelUrl;
                market.panel_chart_url = panelUrl;
                market.jodiChartUrl = jodiUrl;
                market.jodi_chart_url = jodiUrl;

                window.uiNotice(`✅ Live Chart URLs for [${market.name}] saved & published successfully!\n\n• Panel: ${panelUrl || '(None)'}\n• Jodi: ${jodiUrl || '(None)'}\n\nNow rendering live in full-screen on user homepage.`);
                renderAdminMarkets();
                previewAdminChart(currentAdminPreviewMode);
            } else {
                window.uiNotice('âŒ Error updating chart URLs: ' + (data.message || 'Server rejected update'));
            }
        } catch (e) {
            window.uiNotice('âŒ Network or server error updating chart URLs.');
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Save & Publish Chart URLs to Market';
            }
        }
    };

    window.previewAdminChart = function(type = 'PANEL') {
        currentAdminPreviewMode = type;
        const select = document.getElementById('adminChartMarketSelect');
        const panelInput = document.getElementById('adminChartPanelUrlInput');
        const jodiInput = document.getElementById('adminChartJodiUrlInput');
        const iframe = document.getElementById('adminChartPreviewIframe');
        const loader = document.getElementById('adminChartPreviewLoader');
        const badge = document.getElementById('adminPreviewChartTitleBadge');
        const panelBtn = document.getElementById('adminPreviewPanelBtn');
        const jodiBtn = document.getElementById('adminPreviewJodiBtn');
        if (!select || !iframe) return;

        const marketName = select.value;
        const isJodi = (type === 'JODI');
        const url = isJodi ? (jodiInput ? jodiInput.value.trim() : '') : (panelInput ? panelInput.value.trim() : '');

        if (panelBtn) {
            panelBtn.style.background = isJodi ? '#1E293B' : '#B71C1C';
            panelBtn.style.color = '#FFFFFF';
        }
        if (jodiBtn) {
            jodiBtn.style.background = isJodi ? '#B71C1C' : '#1E293B';
            jodiBtn.style.color = '#FFFFFF';
        }

        if (badge) {
            badge.textContent = `[${marketName}] ${isJodi ? 'Jodi Chart' : 'Panel Chart'}`;
        }

        if (!url) {
            if (loader) loader.style.display = 'none';
            iframe.removeAttribute('src');
            iframe.srcdoc = `
                <!DOCTYPE html>
                <html><head><style>body{margin:0; background:#F8FAFC; font-family:system-ui,-apple-system,sans-serif; display:flex; align-items:center; justify-content:center; height:100vh; text-align:center; color:#64748B;}</style></head>
                <body>
                    <div style="padding:20px;">
                        <div style="font-size:36px; margin-bottom:12px;">ðŸ“Š</div>
                        <h3 style="color:#0F172A; margin:0 0 8px 0; font-size:16px;">No ${isJodi ? 'Jodi' : 'Panel'} Chart URL Configured</h3>
                        <p style="font-size:13px; margin:0;">Enter a valid HTTPS URL above or click "Auto-Fill dpbossss.net URLs" to set up live embedding.</p>
                    </div>
                </body></html>
            `;
            return;
        }

        iframe.removeAttribute('srcdoc');
        if (loader) loader.style.display = 'flex';
        iframe.onload = () => { if (loader) loader.style.display = 'none'; };
        iframe.onerror = () => { if (loader) loader.style.display = 'none'; };
        iframe.src = url;
    };

    window.openAdminPreviewExternal = function() {
        const iframe = document.getElementById('adminChartPreviewIframe');
        if (iframe && iframe.src && iframe.src !== 'about:blank') {
            window.open(iframe.src, '_blank');
        }
    };

    initChartManager();

    // Game Rates & Terms Rules Manager Engine
    window.loadAdminGameRates = function() {
        fetch('../api/update_game_rates.php')
            .then(res => res.json())
            .then(res => {
                if (res && res.rates) {
                    const rates = res.rates;
                    localStorage.setItem('matka_game_rates', JSON.stringify(rates));
                    if (rates.sd && document.getElementById('adminRateSD')) document.getElementById('adminRateSD').value = rates.sd;
                    if (rates.jd && document.getElementById('adminRateJD')) document.getElementById('adminRateJD').value = rates.jd;
                    if (rates.rb && document.getElementById('adminRateRB')) document.getElementById('adminRateRB').value = rates.rb;
                    if (rates.sp && document.getElementById('adminRateSP')) document.getElementById('adminRateSP').value = rates.sp;
                    if (rates.dp && document.getElementById('adminRateDP')) document.getElementById('adminRateDP').value = rates.dp;
                    if (rates.tp && document.getElementById('adminRateTP')) document.getElementById('adminRateTP').value = rates.tp;
                    if (rates.hs && document.getElementById('adminRateHS')) document.getElementById('adminRateHS').value = rates.hs;
                    if (rates.fs && document.getElementById('adminRateFS')) document.getElementById('adminRateFS').value = rates.fs;
                }
            })
            .catch(() => {
                const saved = localStorage.getItem('matka_game_rates');
                if (!saved) return;
                try {
                    const rates = JSON.parse(saved);
                    if (rates.sd && document.getElementById('adminRateSD')) document.getElementById('adminRateSD').value = rates.sd;
                    if (rates.jd && document.getElementById('adminRateJD')) document.getElementById('adminRateJD').value = rates.jd;
                    if (rates.rb && document.getElementById('adminRateRB')) document.getElementById('adminRateRB').value = rates.rb;
                    if (rates.sp && document.getElementById('adminRateSP')) document.getElementById('adminRateSP').value = rates.sp;
                    if (rates.dp && document.getElementById('adminRateDP')) document.getElementById('adminRateDP').value = rates.dp;
                    if (rates.tp && document.getElementById('adminRateTP')) document.getElementById('adminRateTP').value = rates.tp;
                    if (rates.hs && document.getElementById('adminRateHS')) document.getElementById('adminRateHS').value = rates.hs;
                    if (rates.fs && document.getElementById('adminRateFS')) document.getElementById('adminRateFS').value = rates.fs;
                } catch (e) {}
            });
    };

    window.saveAdminGameRates = async function() {
        const formatRate = (id, fallback) => {
            const el = document.getElementById(id);
            if (!el) return fallback;
            let v = el.value.trim();
            if (!v) return fallback;
            return v;
        };

        const rates = {
            sd: formatRate('adminRateSD', '10 ka 95'),
            jd: formatRate('adminRateJD', '10 ka 950'),
            rb: formatRate('adminRateRB', '10 ka 950'),
            sp: formatRate('adminRateSP', '10 ka 1450'),
            dp: formatRate('adminRateDP', '10 ka 2900'),
            tp: formatRate('adminRateTP', '10 ka 7000'),
            hs: formatRate('adminRateHS', '10 ka 10000'),
            fs: formatRate('adminRateFS', '10 ka 100000')
        };

        try {
            const response = await fetch('../api/update_game_rates.php',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(rates)});
            const result = await response.json();
            if (!response.ok || result.status !== 'success') throw new Error(result.message || 'Unable to save rates.');
        } catch (error) { window.uiNotice(error.message, 'error'); return; }
        localStorage.setItem('matka_game_rates', JSON.stringify(rates));
        window.dispatchEvent(new StorageEvent('storage', {
            key: 'matka_game_rates',
            newValue: JSON.stringify(rates)
        }));
        try {
            if (typeof window.BroadcastChannel !== 'undefined') {
                const bc = new BroadcastChannel('matka_sync_channel');
                bc.postMessage({ type: 'RATES_UPDATED', rates: rates });
            }
        } catch (bcErr) {}

        window.uiNotice('✅ Game Win Rates updated successfully! Users will now see these updated rates on the main site.');
    };

    window.loadAdminTermsRules = async function() {
        let saved;
        try { const response = await fetch('../api/terms_rules.php'); const body = await response.json(); if (!response.ok || body.status !== 'success') throw new Error(); saved = JSON.stringify(body.rules); localStorage.setItem('matka_terms_rules', saved); } catch { window.uiNotice('Unable to load saved rules.', 'error'); return; }
        if (!saved) return;
        try {
            const data = JSON.parse(saved);
            if (data.autoDep && document.getElementById('adminMinAutoDeposit')) document.getElementById('adminMinAutoDeposit').value = data.autoDep;
            if (data.manualDep && document.getElementById('adminMinManualDeposit')) document.getElementById('adminMinManualDeposit').value = data.manualDep;
            if (data.minWth && document.getElementById('adminMinWithdrawal')) document.getElementById('adminMinWithdrawal').value = data.minWth;
            if (data.maxWth && document.getElementById('adminMaxWithdrawal')) document.getElementById('adminMaxWithdrawal').value = data.maxWth;
            if (data.noticeText && document.getElementById('adminNoticeText')) document.getElementById('adminNoticeText').value = data.noticeText;
            if (data.customTerms && document.getElementById('adminCustomTerms')) document.getElementById('adminCustomTerms').value = data.customTerms;
        } catch (e) {}
    };

    window.saveAdminTermsRules = async function() {
        const data = {
            autoDep: document.getElementById('adminMinAutoDeposit') ? document.getElementById('adminMinAutoDeposit').value.trim() : '100',
            manualDep: document.getElementById('adminMinManualDeposit') ? document.getElementById('adminMinManualDeposit').value.trim() : '500',
            minWth: document.getElementById('adminMinWithdrawal') ? document.getElementById('adminMinWithdrawal').value.trim() : '500',
            maxWth: document.getElementById('adminMaxWithdrawal') ? document.getElementById('adminMaxWithdrawal').value.trim() : '99999',
            noticeText: document.getElementById('adminNoticeText') ? document.getElementById('adminNoticeText').value.trim() : '',
            customTerms: document.getElementById('adminCustomTerms') ? document.getElementById('adminCustomTerms').value.trim() : ''
        };
        try {
            const response = await fetch('../api/terms_rules.php', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
            const result = await response.json();
            if (!response.ok || result.status !== 'success') throw new Error(result.message || 'Unable to save rules.');
        } catch (error) { window.uiNotice(error.message, 'error'); return; }
        localStorage.setItem('matka_terms_rules', JSON.stringify(data));
        window.dispatchEvent(new StorageEvent('storage', {
            key: 'matka_terms_rules',
            newValue: JSON.stringify(data)
        }));
        window.uiNotice('✅ Deposit, Withdrawal & Terms Rules updated successfully! Saved to User Site.');
    };

    // Push Notification Broadcaster
    window.handleBroadcastNotification = async function(event, formEl) {
        if (event) event.preventDefault();
        const titleEl = document.getElementById('adminBroadcastTitle');
        const messageEl = document.getElementById('adminBroadcastMessage');
        const submitBtn = document.getElementById('adminBroadcastSubmitBtn');
        const statusEl = document.getElementById('adminBroadcastStatus');

        const title = titleEl ? titleEl.value.trim() : '';
        const message = messageEl ? messageEl.value.trim() : '';

        if (!title || !message) {
            window.uiNotice('Please provide both notification title and message.');
            return;
        }

        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Broadcasting...';
        }
        if (statusEl) {
            statusEl.style.display = 'inline';
            statusEl.style.color = '#3B82F6';
            statusEl.textContent = 'Sending...';
        }

        try {
            const res = await fetch('../api/announcements.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'broadcast', title: title, message: message })
            });
            const data = await res.json();
            if (data.status === 'success') {
                if (formEl) formEl.reset();
                if (statusEl) {
                    statusEl.style.color = '#10B981';
                    statusEl.textContent = 'Broadcast sent successfully!';
                    setTimeout(() => { if (statusEl) statusEl.style.display = 'none'; }, 4000);
                }
                window.uiNotice('ðŸ”” Push Notification Sent to All Users!');
                fetchAdminBroadcasts();
            } else {
                window.uiNotice('Broadcast error: ' + (data.message || 'Failed to send'));
                if (statusEl) {
                    statusEl.style.color = '#EF4444';
                    statusEl.textContent = data.message || 'Failed';
                }
            }
        } catch (err) {
            window.uiNotice('Network error sending broadcast notification: ' + err.message);
            if (statusEl) {
                statusEl.style.color = '#EF4444';
                statusEl.textContent = 'Network error';
            }
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Broadcast Notification to All Users';
            }
        }
    };

    window.fetchAdminBroadcasts = async function() {
        const container = document.getElementById('adminBroadcastListContainer');
        if (!container) return;
        try {
            const res = await fetch('../api/announcements.php');
            const data = await res.json();
            if (data.status === 'success' && Array.isArray(data.announcements) && data.announcements.length > 0) {
                container.innerHTML = data.announcements.map(a => `
                    <div style="border-bottom: 1px solid #E2E8F0; padding: 8px 0;">
                        <div style="display: flex; justify-content: space-between; font-size: 13px;">
                            <strong style="color: #0F172A;">${escapeHtml(a.title)}</strong>
                            <span style="color: #94A3B8; font-size: 11px;">${escapeHtml(a.created_at || '')}</span>
                        </div>
                        <p style="margin: 4px 0 0 0; color: #475569; font-size: 12px;">${escapeHtml(a.message)}</p>
                    </div>
                `).join('');
            } else {
                container.innerHTML = '<p style="color: #94A3B8; font-size: 13px; margin: 0;">No broadcasts found.</p>';
            }
        } catch (err) {
            container.innerHTML = '<p style="color: #EF4444; font-size: 13px; margin: 0;">Failed to load broadcasts.</p>';
        }
    };

    function updateAdminReferralStatusUI(isEnabled) {
        const statusEl = document.getElementById('adminBonusReferralStatusText');
        if (statusEl) {
            statusEl.textContent = isEnabled ? 'Active' : 'Disabled';
            statusEl.style.color = isEnabled ? '#10B981' : '#EF4444';
        }
    }

    function updateAdminReferralBannerStatusUI(isVisible) {
        const statusEl = document.getElementById('adminBonusBannerStatusText');
        if (statusEl) {
            statusEl.textContent = isVisible ? 'Visible' : 'Hidden';
            statusEl.style.color = isVisible ? '#10B981' : '#EF4444';
        }
    }

    window.handleAdminReferralToggle = function() {
        const enabledEl = document.getElementById('adminBonusReferralEnabled');
        const isEn = enabledEl ? enabledEl.checked : true;
        updateAdminReferralStatusUI(isEn);
    };

    window.handleAdminReferralBannerToggle = function() {
        const enabledEl = document.getElementById('adminBonusBannerEnabled');
        const isVis = enabledEl ? enabledEl.checked : true;
        updateAdminReferralBannerStatusUI(isVis);
    };

    // Bonus & Promotions Settings Manager (Referral Bonus ₹10 & Dashboard Banner)
    window.saveAdminBonusSettings = async function() {
        const referral = document.getElementById('adminBonusReferral') ? document.getElementById('adminBonusReferral').value.trim() : '10';
        const enabledEl = document.getElementById('adminBonusReferralEnabled');
        const referralEnabled = enabledEl ? enabledEl.checked : true;
        const bannerEl = document.getElementById('adminBonusBannerEnabled');
        const bannerEnabled = bannerEl ? bannerEl.checked : true;
        const saveBtn = document.getElementById('saveBonusSettingsBtn');

        if (saveBtn) {
            saveBtn.disabled = true;
            saveBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';
        }

        const payload = {
            referral_bonus: referral,
            referral_enabled: referralEnabled,
            banner_enabled: bannerEnabled
        };

        try {
            const res = await fetch('../api/promotions.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (res.ok && data.status === 'success') {
                updateAdminReferralStatusUI(referralEnabled);
                updateAdminReferralBannerStatusUI(bannerEnabled);
                localStorage.setItem('matka_promotions_settings', JSON.stringify(payload));
                try {
                    if (typeof window.BroadcastChannel !== 'undefined') {
                        const bc = new BroadcastChannel('matka_sync_channel');
                        bc.postMessage({ type: 'PROMOTIONS_UPDATED', promotions: payload });
                    }
                } catch (bcErr) {}
                window.uiNotice(`✅ Settings saved! Referral ${referralEnabled ? 'Enabled' : 'Disabled'}, Banner ${bannerEnabled ? 'Visible' : 'Hidden'}.`);
            } else {
                window.uiNotice('❌ Error updating promotions: ' + (data.message || 'Failed'));
            }
        } catch (e) {
            window.uiNotice('Referral settings were not saved. Check your connection and try again.');
        } finally {
            if (saveBtn) {
                saveBtn.disabled = false;
                saveBtn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Save settings';
            }
        }
    };

    window.loadAdminBonusSettings = async function() {
        const applyUI = (p) => {
            if (!p) return;
            if (p.referral_bonus !== undefined && document.getElementById('adminBonusReferral')) {
                document.getElementById('adminBonusReferral').value = p.referral_bonus;
            }
            const enabledEl = document.getElementById('adminBonusReferralEnabled');
            if (enabledEl) {
                const isEn = p.referral_enabled === true || p.referral_enabled === 'true' || p.referral_enabled === 1 || p.referral_enabled === '1';
                enabledEl.checked = isEn;
                updateAdminReferralStatusUI(isEn);
            }
            const bannerEl = document.getElementById('adminBonusBannerEnabled');
            if (bannerEl) {
                const isBan = p.banner_enabled !== false && p.banner_enabled !== 'false' && p.banner_enabled !== 0 && p.banner_enabled !== '0';
                bannerEl.checked = isBan;
                updateAdminReferralBannerStatusUI(isBan);
            }
        };

        const checkbox = document.getElementById('adminBonusReferralEnabled');
        if (checkbox && !checkbox._hasListener) {
            checkbox._hasListener = true;
            checkbox.addEventListener('change', () => {
                updateAdminReferralStatusUI(checkbox.checked);
            });
        }
        const bannerCheck = document.getElementById('adminBonusBannerEnabled');
        if (bannerCheck && !bannerCheck._hasListener) {
            bannerCheck._hasListener = true;
            bannerCheck.addEventListener('change', () => {
                updateAdminReferralBannerStatusUI(bannerCheck.checked);
            });
        }

        try {
            const res = await fetch('../api/promotions.php');
            const data = await res.json();
            if (data.status === 'success' && data.promotions) {
                applyUI(data.promotions);
                localStorage.setItem('matka_promotions_settings', JSON.stringify(data.promotions));
            }
        } catch (e) {
            const saved = localStorage.getItem('matka_promotions_settings');
            if (saved) {
                try {
                    applyUI(JSON.parse(saved));
                } catch (err) {}
            }
        }
    };

    // Payment QR Code & UPI Settings Manager
    let selectedAdminQrFile = null;

    window.handleAdminQrFileSelect = function(input) {
        if (input.files && input.files[0]) {
            selectedAdminQrFile = input.files[0];
            const nameEl = document.getElementById('adminQrFileName');
            if (nameEl) nameEl.textContent = 'Selected: ' + selectedAdminQrFile.name;
            const preview = document.getElementById('adminCurrentQrImg');
            if (preview) {
                const reader = new FileReader();
                reader.onload = e => { preview.src = e.target.result; preview.hidden = false; const empty = document.getElementById('adminQrEmpty'); if (empty) empty.hidden = true; };
                reader.readAsDataURL(selectedAdminQrFile);
            }
        }
    };

    window.saveAdminPaymentQr = async function() {
        const upiId = document.getElementById('adminReceiverUpiInput') ? document.getElementById('adminReceiverUpiInput').value.trim() : '';
        const holder = document.getElementById('adminReceiverHolderInput') ? document.getElementById('adminReceiverHolderInput').value.trim() : '';
        const waNum = document.getElementById('adminWhatsappInput') ? document.getElementById('adminWhatsappInput').value.trim() : '';
        const btn = document.getElementById('savePaymentQrBtn');

        if (!upiId) {
            window.uiNotice('âš ï¸ Please enter a valid Receiver UPI ID!');
            return;
        }

        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';
        }

        try {
            const formData = new FormData();
            if (selectedAdminQrFile) {
                formData.append('qr_image', selectedAdminQrFile);
            }
            formData.append('upi_id', upiId);
            formData.append('account_holder', holder);
            formData.append('admin_whatsapp', waNum);
            formData.append('direct_upi_enabled', document.getElementById('adminDirectUpiEnabled')?.checked ? '1' : '0');
            formData.append('merchant_code', document.getElementById('adminUpiMerchantCode')?.value.trim() || '');

            const res = await fetch('../api/admin_qr.php', {
                method: 'POST',
                body: formData
            });
            const data = await res.json();
            if (data.status === 'success') {
                window.uiNotice('✅ Payment QR Code, UPI details, and WhatsApp notification number saved successfully! Synced for all user deposits.');
                selectedAdminQrFile = null;
                const nameEl = document.getElementById('adminQrFileName');
                if (nameEl) nameEl.textContent = 'Active: Updated successfully';
                if (data.data && data.data.qr_url) {
                    const preview = document.getElementById('adminCurrentQrImg');
                    if (preview) preview.src = (data.data.qr_url.startsWith('http') ? data.data.qr_url : ('../' + data.data.qr_url)) + '?t=' + Date.now();
                }
            } else {
                window.uiNotice('âŒ Error: ' + (data.message || 'Failed to save QR settings'));
            }
        } catch (err) {
            window.uiNotice('âŒ Network or server error saving QR settings.');
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Save Changes';
            }
        }
    };

    window.loadAdminPaymentQr = async function() {
        try {
            const res = await fetch('../api/admin_qr.php');
            const data = await res.json();
            if (data.status === 'success' && data.data) {
                const d = data.data;
                const upiEl = document.getElementById('adminReceiverUpiInput');
                const holderEl = document.getElementById('adminReceiverHolderInput');
                const waEl = document.getElementById('adminWhatsappInput');
                const imgEl = document.getElementById('adminCurrentQrImg');
                if (upiEl && d.upi_id) upiEl.value = d.upi_id;
                if (holderEl && d.account_holder) holderEl.value = d.account_holder;
                if (waEl) waEl.value = d.admin_whatsapp || '';
                const directUpi = document.getElementById('adminDirectUpiEnabled');
                if (directUpi) directUpi.checked = d.direct_upi_enabled === true;
                const merchantCode = document.getElementById('adminUpiMerchantCode');
                if (merchantCode) merchantCode.value = d.merchant_code || '';
                if (imgEl) {
                    imgEl.hidden = !d.qr_url;
                    const empty = document.getElementById('adminQrEmpty'); if (empty) empty.hidden = Boolean(d.qr_url);
                    if (d.qr_url) imgEl.src = (d.qr_url.startsWith('http') ? d.qr_url : ('../' + d.qr_url)) + '?t=' + Date.now();
                }
            }
        } catch (e) {
            console.log('Payment QR sync offline');
        }
    };

    // =========================================================================
    // HOMEPAGE APK BANNER MANAGER
    // =========================================================================
    function getAdminDefaultApkTemplate() {
        return `<div class="apk-download-banner">
    <div class="apk-banner-left">
        <div class="apk-banner-icon"><i class="fa-brands fa-android"></i></div>
        <div class="apk-banner-info">
            <strong>Carlo 567 for Android</strong>
            <span>Official Android App • Fast &amp; Secure</span>
        </div>
    </div>
    <div class="apk-banner-right">
        <a href="https://matkabooking.online/downloads/Carlo567.apk" class="btn-apk-download" download="Carlo567.apk">
            <i class="fa-solid fa-cloud-arrow-down"></i> <span>Download APK</span>
        </a>
    </div>
</div>`;
    }

    function sanitizeClientPreviewHtml(html) {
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
        return doc.body.innerHTML;
    }

    function updateAdminBannerStatusBadges(isEnabled) {
        const headerStatus = document.getElementById('adminBannerHeaderStatus');
        const previewStatus = document.getElementById('adminBannerPreviewStatus');

        if (headerStatus) {
            headerStatus.textContent = isEnabled ? '● Active & Displayed' : '○ Disabled / Hidden';
            headerStatus.style.background = isEnabled ? '#ECFDF5' : '#FEE2E2';
            headerStatus.style.color = isEnabled ? '#059669' : '#DC2626';
            headerStatus.style.borderColor = isEnabled ? '#A7F3D0' : '#FCA5A5';
        }
        if (previewStatus) {
            previewStatus.textContent = isEnabled ? '● Active & Visible' : '○ Disabled / Hidden';
            previewStatus.style.color = isEnabled ? '#10B981' : '#EF4444';
        }
    }

    window.handleAdminBannerToggle = function() {
        const enabledBox = document.getElementById('adminBannerEnabled');
        const isEnabled = enabledBox ? enabledBox.checked : false;
        updateAdminBannerStatusBadges(isEnabled);
        window.updateAdminBannerPreview();
    };

    window.updateAdminBannerPreview = function() {
        const input = document.getElementById('adminBannerHtmlInput');
        const previewBox = document.getElementById('adminBannerPreviewBox');
        const enabledBox = document.getElementById('adminBannerEnabled');
        if (!previewBox) return;

        const isEnabled = enabledBox ? enabledBox.checked : false;
        const raw = input ? input.value : '';
        const sanitized = sanitizeClientPreviewHtml(raw);

        updateAdminBannerStatusBadges(isEnabled);

        if (!isEnabled) {
            previewBox.innerHTML = '<div style="color: #DC2626; font-size: 13px; font-weight: 600; padding: 14px; background: #FEF2F2; border-radius: 8px; border: 1px dashed #FCA5A5; text-align: center;"><i class="fa-solid fa-eye-slash"></i> Banner is currently DISABLED. (It will NOT appear on the homepage)</div>';
        } else if (!sanitized.trim()) {
            previewBox.innerHTML = '<div style="color: #94A3B8; font-size: 13px; font-style: italic; padding: 14px; text-align: center;">Banner HTML is empty. Enter HTML markup above or click "Load Default APK Template".</div>';
        } else {
            previewBox.innerHTML = sanitized;
        }
    };

    window.loadDefaultApkBannerTemplate = function() {
        const input = document.getElementById('adminBannerHtmlInput');
        const enabledBox = document.getElementById('adminBannerEnabled');
        if (input) input.value = getAdminDefaultApkTemplate();
        if (enabledBox) enabledBox.checked = false;
        updateAdminBannerStatusBadges(false);
        window.updateAdminBannerPreview();
        window.uiNotice('Template loaded. Add a working APK URL, then enable and save.');
    };

    window.fetchAdminApkBanner = async function() {
        try {
            const res = await fetch('../api/admin_banner.php');
            const json = await res.json();
            if (json && json.status === 'success' && json.data) {
                const b = json.data;
                const input = document.getElementById('adminBannerHtmlInput');
                const enabledBox = document.getElementById('adminBannerEnabled');
                const isEnabled = b.enabled === true || b.enabled === 'true' || b.enabled === 1 || b.enabled === '1';
                if (input) input.value = (b.banner_html !== undefined && b.banner_html !== null) ? b.banner_html : getAdminDefaultApkTemplate();
                if (enabledBox) enabledBox.checked = isEnabled;
                updateAdminBannerStatusBadges(isEnabled);
                window.updateAdminBannerPreview();
            }
        } catch (e) {
            console.log('Banner fetch error:', e);
        }
    };

    window.saveAdminApkBanner = async function() {
        const input = document.getElementById('adminBannerHtmlInput');
        const enabledBox = document.getElementById('adminBannerEnabled');
        const saveBtn = document.getElementById('saveApkBannerBtn');
        const bannerHtml = input ? input.value : '';
        const enabled = enabledBox ? enabledBox.checked : false;

        if (saveBtn) {
            saveBtn.disabled = true;
            saveBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';
        }

        try {
            const res = await fetch('../api/admin_banner.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'save',
                    enabled: enabled,
                    banner_html: bannerHtml
                })
            });
            const data = await res.json();
            if (res.ok && data.status === 'success') {
                if (input && data.data && data.data.banner_html !== undefined) {
                    input.value = data.data.banner_html;
                }
                updateAdminBannerStatusBadges(enabled);
                window.updateAdminBannerPreview();
                try {
                    localStorage.setItem('matka_banner_updated', Date.now().toString());
                    if (typeof window.BroadcastChannel !== 'undefined') {
                        const bc = new BroadcastChannel('matka_sync_channel');
                        bc.postMessage({ type: 'BANNER_UPDATED', timestamp: Date.now(), enabled: enabled });
                    }
                } catch(e) {}
                if (enabled) {
                    window.uiNotice('✅ Homepage APK Banner saved and published live!');
                } else {
                    window.uiNotice('✅ Banner saved as Disabled (hidden from homepage).');
                }
            } else {
                window.uiNotice('❌ Error saving banner: ' + (data.message || 'Operation failed'));
            }
        } catch (e) {
            window.uiNotice('❌ Network error while saving banner: ' + e.message);
        } finally {
            if (saveBtn) {
                saveBtn.disabled = false;
                saveBtn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Save Banner HTML';
            }
        }
    };

    window.disableAdminApkBanner = async function() {
        const input = document.getElementById('adminBannerHtmlInput');
        const enabledBox = document.getElementById('adminBannerEnabled');
        const disableBtn = document.getElementById('disableApkBannerBtn');

        if (enabledBox) enabledBox.checked = false;
        updateAdminBannerStatusBadges(false);
        window.updateAdminBannerPreview();

        if (disableBtn) {
            disableBtn.disabled = true;
            disableBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Disabling...';
        }

        try {
            const bannerHtml = input ? input.value : '';
            const res = await fetch('../api/admin_banner.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'disable',
                    enabled: false,
                    banner_html: bannerHtml
                })
            });
            const data = await res.json();
            if (res.ok && data.status === 'success') {
                try {
                    localStorage.setItem('matka_banner_updated', Date.now().toString());
                    if (typeof window.BroadcastChannel !== 'undefined') {
                        const bc = new BroadcastChannel('matka_sync_channel');
                        bc.postMessage({ type: 'BANNER_UPDATED', timestamp: Date.now(), enabled: false });
                    }
                } catch(e) {}
                window.uiNotice('✅ Homepage banner has been disabled and hidden from homepage.');
            } else {
                window.uiNotice('❌ Error disabling banner: ' + (data.message || 'Operation failed'));
            }
        } catch (e) {
            window.uiNotice('❌ Network error while disabling banner: ' + e.message);
        } finally {
            if (disableBtn) {
                disableBtn.disabled = false;
                disableBtn.innerHTML = '<i class="fa-solid fa-ban"></i> Disable banner';
            }
        }
    };

    window.removeAdminApkBanner = window.disableAdminApkBanner;

});





