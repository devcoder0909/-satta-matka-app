document.addEventListener('DOMContentLoaded', () => {
    const money = n => new Intl.NumberFormat('en-IN', {style:'currency',currency:'INR'}).format(Number(n || 0));
    const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const date = value => value ? new Date(value.replace(' ', 'T') + '+05:30').toLocaleString('en-IN') : '';
    const api = async (url, body) => {
        const r = await fetch(url, {credentials:'same-origin', cache:'no-store', ...(body ? {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)} : {}), signal:AbortSignal.timeout(20000)});
        const data = await r.json(); if (!r.ok || data.status !== 'success') { const error=new Error(data.message || 'Unable to load wallet. Please retry.'); error.status=r.status; throw error; } return data;
    };
    const overlay = document.getElementById('withdrawFundModalOverlay');
    if (!overlay) return;
    let state = {step:1, amount:'', method:'UPI', destination:{}, busy:false, key:null, sent:false};
    let walletData, walletPending, page = 1, filter = 'ALL', walletRequest = 0, owner = null;
    const show = target => { document.querySelectorAll('.modal-overlay.active').forEach(e=>e.classList.remove('active')); document.getElementById('sidebarMenuOverlay')?.classList.remove('active'); target.classList.add('active'); };
    const frame = (_title, body) => `<div class="modal-container finance-sheet"><ol class="payment-progress" aria-label="Withdrawal progress">${['Amount','Destination','Review'].map((label,i)=>`<li ${state.step===i+1?'aria-current="step"':''} class="${state.step>i+1?'complete':''}">${i+1}. ${label}</li>`).join('')}</ol><div class="finance-body-content">${body}</div></div>`;
    const error = text => { const el=overlay.querySelector('[role="alert"]'); if(el) el.textContent=text; };
    const balance = (data=walletData) => {
        if(!data || data.balance==null || !Number.isFinite(Number(data.balance)))return;
        document.querySelectorAll('#walletBalanceModal,#dashUserCreditBalance').forEach(el=>el.textContent=money(data.balance));
        const pending=document.getElementById('dashboardPendingWithdrawal');
        if(pending){pending.hidden=Number(data.pending)<=0;pending.textContent=money(data.pending)+' withdrawal pending';}
    };
    async function load() {
        if (!walletPending) walletPending=api('/api/wallet.php?config=1').then(data=>{
            if(!data.config || data.balance==null)throw new Error('Wallet information is unavailable. Please retry.');
            if(owner!==null && owner!==data.user_id) state={step:1,amount:'',method:'UPI',destination:{},busy:false,key:null,sent:false};
            owner=data.user_id;
            if(sessionStorage.getItem('pendingWithdrawalOwner')!==String(owner))sessionStorage.removeItem('pendingWithdrawalKey');
            walletData=data; balance(); return data;
        }).finally(()=>walletPending=null);
        return walletPending;
    }
    window.openWithdrawFundModal = window.openWithdrawModal = async () => {
        if (!window.requireAuth('Please sign in to withdraw.')) return;
        if (state.step===4) state={step:1,amount:'',method:'UPI',destination:{},busy:false,key:null,sent:false};
        show(overlay); overlay.innerHTML=frame('Withdraw', '<p role="status">Loading your available balance…</p>');
        try {
            await load();
            const key=sessionStorage.getItem('pendingWithdrawalKey');
            if(key) {
                const previous=await api('/api/wallet.php?request_key='+encodeURIComponent(key));
                if(previous.data){state.result=previous.data;state.step=4;state.destination={};sessionStorage.removeItem('pendingWithdrawalKey');}
            }
            render();
        } catch(e) { overlay.innerHTML=frame('Withdraw', `<p role="alert">${esc(e.message)}</p><button class="finance-primary" onclick="openWithdrawFundModal()">Retry</button>`); }
    };
    window.closeWithdrawFundModal = () => { if(!state.busy) overlay.classList.remove('active'); };
    const validAmount = () => {
        const c=walletData.config, n=Number(state.amount);
        return /^\d+(\.\d{1,2})?$/.test(state.amount) && c.enabled && n>=Number(c.minimum) && n<=Number(c.maximum) && n<=Number(walletData.balance) && n>Number(c.fee);
    };
    function render() {
        const c=walletData.config;
        let body='';
        if(state.step===1) body=`
            <div class="dep-wallet-bar">
                <span class="dep-wallet-meta"><i class="fa-regular fa-credit-card"></i> Available Balance</span>
                <strong id="withdrawWalletBal">${money(walletData.balance)}</strong>
            </div>
            ${Number(walletData.pending)>0?`<div class="finance-pending-chip"><i class="fa-solid fa-clock-rotate-left"></i> ${money(walletData.pending)} pending withdrawal</div>`:''}
            <form id="withdrawAmountForm">
                <div class="dep-hero-amount-section">
                    <label class="dep-eyebrow-label" for="withdrawAmountInput">Amount</label>
                    <div class="withdraw-amount-wrap">
                        <span class="withdraw-currency-prefix">₹</span>
                        <input id="withdrawAmountInput" inputmode="decimal" autocomplete="off" value="${esc(state.amount)}" placeholder="0" aria-describedby="withdrawLimits" class="withdraw-amount-hero-input">
                    </div>
                    <div class="dep-limits-subrow" id="withdrawLimits">
                        <span>Min ${money(c.minimum)} · Max ${money(c.maximum)}${Number(c.fee)>0?` · Fee ${money(c.fee)}`:''} · Daily ${money(c.daily_limit)}</span>
                    </div>
                </div>
                <div class="dep-chips-grid" style="margin-top: 14px;">
                    ${c.quick_amounts.map(n=>`<button type="button" class="dep-chip-btn ${state.amount===String(n)?'active':''}" data-amount="${esc(n)}">${money(n)}</button>`).join('')}
                </div>
                ${c.processing_time?`<p class="dep-processing-time-hint"><i class="fa-solid fa-bolt"></i> ${esc(c.processing_time)}</p>`:''}
                <div class="dep-method-preview-chip">
                    <i class="fa-solid fa-shield-halved"></i>
                    <span>Method: <strong>${state.method==='UPI'?'UPI Transfer':'Bank Transfer'}</strong> · Choose on next step</span>
                </div>
                <p role="alert" aria-live="polite" class="dep-error-alert">${c.enabled?'':'Withdrawals are temporarily unavailable.'}</p>
                <button class="finance-primary dep-action-main-btn" id="withdrawContinue" ${validAmount()?'':'disabled'}>
                    <span>Continue to Method</span>
                    <i class="fa-solid fa-arrow-right"></i>
                </button>
            </form>`;
        if(state.step===2) body=`
            <p class="finance-progress">Step 2 of 3 · Select Destination</p>
            <div class="withdraw-method-grid">
                <button type="button" class="withdraw-method-card ${state.method==='UPI'?'active':''}" data-method="UPI" aria-pressed="${state.method==='UPI'}">
                    <div class="withdraw-method-icon upi"><i class="fa-solid fa-mobile-screen-button"></i></div>
                    <div class="withdraw-method-info"><strong>UPI Transfer</strong><span>Direct to any UPI ID</span></div>
                </button>
                <button type="button" class="withdraw-method-card ${state.method==='BANK'?'active':''}" data-method="BANK" aria-pressed="${state.method==='BANK'}">
                    <div class="withdraw-method-icon bank"><i class="fa-solid fa-building-columns"></i></div>
                    <div class="withdraw-method-info"><strong>Bank Transfer</strong><span>IMPS / NEFT Account</span></div>
                </button>
            </div>
            <form id="withdrawDestinationForm">
                ${state.method==='UPI'?field('upi_id','UPI ID','text','e.g. username@bank'):field('holder_name','Account Holder Name','text','As per bank passbook')+field('account_number','Bank Account Number','text','','numeric')+field('confirm_account_number','Confirm Account Number','text','','numeric')+field('ifsc','IFSC Code','text','ABCD0123456')+field('bank_name','Bank Name (Optional)','text','e.g. State Bank of India')}
                <p class="dep-form-note"><i class="fa-solid fa-shield-halved"></i> Check the destination carefully. Ownership is not verified.</p>
                <p role="alert" aria-live="polite" class="dep-error-alert"></p>
                <div class="finance-actions">
                    <button type="button" class="btn-finance-outline" data-back><i class="fa-solid fa-arrow-left"></i> Back</button>
                    <button class="finance-primary dep-action-main-btn"><i class="fa-solid fa-check"></i> Review Withdrawal</button>
                </div>
            </form>`;
        if(state.step===3) body=`
            <p class="finance-progress">Step 3 of 3 · Review Withdrawal</p>
            ${summary({amount:state.amount,fee:c.fee,net_amount:Number(state.amount)-Number(c.fee),method:state.method,destination_masked:masked()})}
            <div class="dep-reserve-notice"><i class="fa-solid fa-lock"></i> Your balance will be reserved when submitted. An administrator will review and dispatch the payout.</div>
            ${c.processing_time?`<p class="dep-processing-time-hint"><i class="fa-solid fa-bolt"></i> ${esc(c.processing_time)}</p>`:''}
            <p role="alert" aria-live="polite" class="dep-error-alert"></p>
            <div class="finance-actions">
                <button type="button" class="btn-finance-outline" data-back ${state.sent?'disabled':''}><i class="fa-solid fa-arrow-left"></i> Back</button>
                <button class="finance-primary dep-action-main-btn" id="withdrawConfirm">${state.sent?'Retry same request':'<i class="fa-solid fa-lock"></i> Confirm Withdrawal'}</button>
            </div>
            ${state.sent?'<p style="font-size:11px;color:#d97706;margin-top:6px;text-align:center;">If the connection was interrupted, retry this same request safely.</p>':''}`;
        if(state.step===4) body=`
            <div class="finance-success-card">
                <div class="finance-success-icon"><i class="fa-solid fa-circle-check"></i></div>
                <h3>Withdrawal Request Submitted</h3>
                <p style="font-size:12px;color:#64748b;margin:4px 0 10px;">Saved successfully. Your payout is ${esc(state.result.status.toLowerCase())}.</p>
                <div class="finance-req-pill"><span>Request ID:</span> <strong>${esc(state.result.req_code)}</strong></div>
            </div>
            ${summary(state.result)}
            <p class="finance-reference" style="text-align:center;font-size:11px;color:#64748b;margin:6px 0;">${esc(state.result.req_code)} · ${esc(date(state.result.created_at))}</p>
            ${state.result.whatsapp_url?`<a class="finance-link finance-whatsapp-btn" href="${esc(state.result.whatsapp_url)}" target="_blank" rel="noopener"><i class="fa-brands fa-whatsapp"></i> Notify admin on WhatsApp</a><p style="font-size:11px;color:#64748b;text-align:center;margin:4px 0 10px;">Opens a prepared message for you to send.</p>`:''}
            <div class="finance-actions">
                <button class="btn-finance-outline" onclick="openDepositWithdrawHistoryModal('WITHDRAW')"><i class="fa-solid fa-clock-rotate-left"></i> Withdrawal History</button>
                <button class="finance-primary" onclick="closeWithdrawFundModal()"><i class="fa-solid fa-house"></i> Dashboard</button>
            </div>`;
        overlay.innerHTML=frame('Withdraw',body);
        overlay.querySelector('[data-back]')?.addEventListener('click',()=>{capture();state.step--;render();});
        overlay.querySelectorAll('[data-amount]').forEach(b=>b.onclick=()=>{state.amount=b.dataset.amount;render();});
        overlay.querySelector('#withdrawAmountInput')?.addEventListener('input',e=>{state.amount=e.target.value;overlay.querySelector('#withdrawContinue').disabled=!validAmount();error(state.amount&&!validAmount()?'Enter an amount within your balance and limits.':'');});
        overlay.querySelector('#withdrawAmountForm')?.addEventListener('submit',e=>{e.preventDefault();if(validAmount()){state.step=2;render();}});
        overlay.querySelectorAll('[data-method]').forEach(b=>b.onclick=()=>{capture();state.method=b.dataset.method;render();});
        overlay.querySelector('#withdrawDestinationForm')?.addEventListener('submit',e=>{e.preventDefault();capture();const d=state.destination;if(state.method==='UPI'?!/^[a-z0-9][a-z0-9._-]{1,63}@[a-z][a-z0-9.-]{1,31}$/i.test(d.upi_id||''):!(d.holder_name?.trim().length>=2&&/^\d{9,18}$/.test(d.account_number||'')&&d.account_number===d.confirm_account_number&&/^[A-Z]{4}0[A-Z0-9]{6}$/i.test(d.ifsc||''))){error('Check your payment details and matching account numbers.');return;} state.step=3;render();});
        overlay.querySelector('#withdrawConfirm')?.addEventListener('click',submit);
    }
    function field(name,label,type='text',placeholder='',mode='text') { return `<label for="wd_${name}">${label}</label><input id="wd_${name}" name="${name}" type="${type}" inputmode="${mode}" autocomplete="off" maxlength="${name.includes('account')?18:100}" value="${esc(state.destination[name]||'')}" placeholder="${placeholder}" ${name==='bank_name'?'':'required'}>`; }
    function capture(){overlay.querySelectorAll('#withdrawDestinationForm input').forEach(el=>state.destination[el.name]=el.value.trim());}
    function masked(){const d=state.destination;return state.method==='UPI'?(d.upi_id||'').replace(/^(.).*@/,'$1***@'):`Account ••••${(d.account_number||'').slice(-4)} · ${(d.ifsc||'').toUpperCase()}`;}
    function summary(t){return `<dl class="finance-summary"><div><dt>Requested</dt><dd>${money(t.amount)}</dd></div><div><dt>Method</dt><dd>${t.method==='BANK'?'Bank transfer':esc(t.method)}</dd></div><div><dt>Destination</dt><dd>${esc(t.destination_masked)}</dd></div><div><dt>Fee</dt><dd>${money(t.fee)}</dd></div><div><dt>Net payout</dt><dd><strong>${money(t.net_amount)}</strong></dd></div>${t.status?`<div><dt>Status</dt><dd>${badge(t.status)}</dd></div>`:''}</dl>`;}
    async function submit(){
        if(state.busy)return;state.busy=true;state.sent=true;
        state.key ||= sessionStorage.getItem('pendingWithdrawalKey') || crypto.randomUUID(); sessionStorage.setItem('pendingWithdrawalKey',state.key); sessionStorage.setItem('pendingWithdrawalOwner',String(owner));
        const btn=overlay.querySelector('#withdrawConfirm');btn.disabled=true;btn.textContent='Submitting…';
        try {
            const result=await api('/api/withdraw_fund.php',{amount:state.amount,method:state.method,destination:state.destination,config_version:walletData.config.version,idempotency_key:state.key,confirmed:true});
            state.result=result.data;state.step=4;state.destination={};sessionStorage.removeItem('pendingWithdrawalKey');
            window.syncUserSessionBalance?.();localStorage.setItem('matka_transactions_updated',String(Date.now()));render();
        }catch(e){
            if(e.status===422 || (e.status===409 && e.message.includes('settings changed'))) {
                state.sent=false;state.step=1;
                try { await load(); } catch {}
                render();error(e.message);
            } else {error(e.message);btn.disabled=false;btn.textContent='Retry same request';}
        }
        finally{state.busy=false;}
    }
    function badge(status){return `<span class="finance-badge status-${esc(String(status).toLowerCase())}">${esc(status==='SUCCESS'?'Completed':status.toLowerCase())}</span>`;}
    function row(t){const ledger=!!t.reference_id;return `<article class="finance-transaction"><div><strong>${esc(ledger?t.reason.replaceAll('_',' '):t.type==='WITHDRAW'?'Withdrawal':'Deposit')}</strong>${ledger?esc(t.type):badge(t.status)}</div><strong>${money(t.amount)}</strong><small>${esc(t.req_code||t.reference_id)} · ${esc(date(t.created_at))}</small>${t.destination_masked?`<small>${esc(t.destination_masked)} · Net ${money(t.net_amount)}</small>`:''}${t.payout_reference?`<small>Reference: ${esc(t.payout_reference)}</small>`:''}${t.admin_note?`<p>${esc(t.admin_note)}</p>`:''}${ledger?`<small>Ledger #${esc(t.id)} · Balance ${money(t.balance_after)}</small>`:`<details data-request="${esc(t.req_code)}"><summary>Request details</summary><div></div></details>`}</article>`;}
    const wallet=document.getElementById('walletModalOverlay');
    window.openWalletModal=()=>openWallet('ALL');
    window.openDepositWithdrawHistoryModal=(value='ALL')=>openWallet(typeof value==='string'?value:'ALL');
    async function openWallet(value){if(!window.requireAuth('Please sign in to view your wallet.'))return;filter=value;page=1;show(wallet);await renderWallet();}
    async function renderWallet(){
        const token=++walletRequest;
        wallet.innerHTML=`<div class="modal-container finance-sheet"><div class="modal-header"><h2 class="modal-title">Wallet & passbook</h2><button class="modal-close-btn" aria-label="Close" onclick="closeAllModals()">×</button></div><div id="financeWalletContent" aria-live="polite">Loading wallet…</div></div>`;
        try {
            const data=await api(`/api/wallet.php?filter=${encodeURIComponent(filter)}&page=${page}`);if(token!==walletRequest)return;walletData=data;balance();
            wallet.querySelector('#financeWalletContent').innerHTML=`<div class="finance-balance"><span>Available balance</span><strong>${money(data.balance)}</strong><small>${money(data.pending)} pending withdrawal</small></div><div class="finance-actions"><button class="finance-primary" onclick="openAddFundModal()">Deposit</button><button onclick="openWithdrawFundModal()">Withdraw</button><button id="walletRefresh" aria-label="Refresh wallet">↻</button></div><div class="finance-filters">${[['ALL','All'],['DEPOSIT','Deposits'],['WITHDRAW','Withdrawals'],['CREDIT','Credits'],['DEBIT','Debits']].map(([v,l])=>`<button data-filter="${v}" aria-pressed="${filter===v}">${l}</button>`).join('')}</div>${data.data.length?data.data.map(row).join(''):'<p class="finance-empty">No transactions in this view yet.</p>'}<div class="finance-actions"><button id="walletPrev" ${page===1?'disabled':''}>Previous</button><span>Page ${page}</span><button id="walletNext" ${page*25>=data.total?'disabled':''}>Next</button></div>${data.notifications.length?`<details><summary>Recent status updates</summary>${data.notifications.slice(0,5).map(n=>`<p>${esc(n.message)}<br><small>${esc(date(n.created_at))}</small></p>`).join('')}</details>`:''}`;
            wallet.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.filter;page=1;renderWallet();});
            wallet.querySelector('#walletRefresh').onclick=renderWallet;wallet.querySelector('#walletPrev').onclick=()=>{page--;renderWallet();};wallet.querySelector('#walletNext').onclick=()=>{page++;renderWallet();};
            wallet.querySelectorAll('[data-request]').forEach(detail=>detail.ontoggle=async()=>{
                if(!detail.open||detail.dataset.loaded)return;
                detail.dataset.loaded='loading';const content=detail.querySelector('div');content.textContent='Loading details…';
                try{
                    const {data:t}=await api('/api/wallet.php?req_code='+encodeURIComponent(detail.dataset.request));
                    content.innerHTML=`<p>Fee ${money(t.fee)} · Net ${money(t.net_amount)}</p>${t.events.map(e=>`<p>${esc(e.new_status.toLowerCase())} · ${esc(date(e.created_at))}${e.reason?`<br>${esc(e.reason)}`:''}</p>`).join('')}${t.ledger.map(l=>`<p>Ledger #${esc(l.id)} · ${esc(l.type)} ${money(l.amount)}<br>Balance ${money(l.balance_before)} → ${money(l.balance_after)}</p>`).join('')}`;
                    detail.dataset.loaded='true';
                }catch(e){content.textContent=e.message;delete detail.dataset.loaded;}
            });
        }catch(e){if(token===walletRequest)wallet.querySelector('#financeWalletContent').innerHTML=`<p role="alert">${esc(e.message)}</p><button onclick="openWalletModal()">Retry</button>`;}
    }
    let lastRefresh=0;
    const refreshVisible=()=>{if(document.hidden||Date.now()-lastRefresh<15000)return;lastRefresh=Date.now();if(wallet.classList.contains('active'))renderWallet();};
    window.addEventListener('focus',refreshVisible);document.addEventListener('visibilitychange',refreshVisible);window.addEventListener('storage',e=>{if(e.key==='matka_transactions_updated')refreshVisible();});
    let summaryPending=false;
    async function refreshSummary(){
        if(summaryPending||!window.isUserLoggedIn?.()||document.hidden)return;
        summaryPending=true;
        try { balance(await api('/api/wallet.php?summary=1')); } catch {} finally { summaryPending=false; }
    }
    window.addEventListener('wallet-session-refreshed',refreshSummary);
    const dashboard=document.getElementById('dashUserCreditBalance');
    if(dashboard) {
        let initialLoaded=false;
        const observer=new MutationObserver(()=>{if(!initialLoaded&&window.isUserLoggedIn?.()){initialLoaded=true;refreshSummary();}});
        observer.observe(dashboard,{childList:true});
    }
    // Never retain complete payment destinations in persistent browser storage.
    localStorage.removeItem('matka_bank_details');
    localStorage.removeItem('matka_all_bank_details');
    window.walletFinanceReady=true;
});
