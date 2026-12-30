document.addEventListener('DOMContentLoaded',()=>{
    const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const money=v=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(Number(v||0));
    async function api(url,body){const r=await (window.adminApiFetch || window.fetch.bind(window))('../api/'+url,{cache:'no-store',credentials:'same-origin',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(20000)});const d=await r.json();if(!r.ok||d.status!=='success')throw Error(d.message||'Unable to load requests');return d;}
    const existing=document.getElementById('deposits-withdrawals');if(!existing)return;
    const section=document.getElementById('withdrawal-requests')||document.createElement('section');section.id='withdrawal-requests';section.classList.add('admin-card-section','admin-tab-page');
    section.innerHTML=`
        <div class="section-top-bar" style="margin-bottom: 20px;">
            <div>
                <h3 class="section-heading">
                    <i class="fa-solid fa-money-bill-transfer" style="color: var(--admin-red);"></i> Withdrawal Requests
                    <span id="withdrawPendingCount" style="font-size: 12px; font-weight: 800; background: #FEF3C7; color: #92400E; padding: 3px 10px; border-radius: 20px; margin-left: 8px;"></span>
                </h3>
                <p style="font-size: 13px; color: #64748B; margin: 4px 0 0 0;">Review user payout requests, verify destinations, and manage payout execution</p>
            </div>
            <div style="display: flex; gap: 8px; align-items: center;">
                <button class="btn-admin outline" id="withdrawAdminRefresh">
                    <i class="fa-solid fa-arrows-rotate"></i> Refresh
                </button>
                <a class="module-guide-link" href="/admin/setup-guide.php?module=payments">Setup guide</a>
            </div>
        </div>
        <div class="finance-admin-filters">
            <div class="admin-search-wrap">
                <i class="fa-solid fa-magnifying-glass"></i>
                <input id="withdrawAdminSearch" class="form-input" aria-label="Search withdrawals" placeholder="Search by request code, user, phone or payout ref...">
            </div>
            <div class="admin-filter-wrap">
                <select id="withdrawAdminStatus" class="form-input" aria-label="Withdrawal status">
                    <option value="ALL">All Statuses</option>
                    <option value="PENDING">Pending Review</option>
                    <option value="IN_PROGRESS">Approved / Processing</option>
                    <option value="APPROVED">Approved (Ready)</option>
                    <option value="PROCESSING">Processing</option>
                    <option value="PAID">Paid (Completed)</option>
                    <option value="REJECTED">Rejected</option>
                    <option value="FAILED">Failed</option>
                </select>
            </div>
            <div class="admin-filter-wrap">
                <select id="withdrawAdminSort" class="form-input" aria-label="Sort requests">
                    <option value="oldest">Oldest First (Queue)</option>
                    <option value="date">Newest First</option>
                    <option value="amount">Largest Amount</option>
                </select>
            </div>
        </div>
        <p id="withdrawAdminError" role="alert" style="color: #DC2626; font-size: 13px; font-weight: 700;"></p>
        <div id="withdrawAdminList" class="finance-admin-list"></div>
        <div class="admin-pagination">
            <button class="btn-admin outline" id="withdrawAdminPrev"><i class="fa-solid fa-chevron-left"></i> Previous</button>
            <span id="withdrawAdminPage" class="admin-page-badge"></span>
            <button class="btn-admin outline" id="withdrawAdminNext">Next <i class="fa-solid fa-chevron-right"></i></button>
        </div>
        <details class="admin-collapse-card" id="withdrawConfig">
            <summary class="admin-collapse-summary">
                <div style="display: flex; align-items: center; gap: 10px;">
                    <i class="fa-solid fa-sliders" style="color: var(--admin-red);"></i>
                    <span>Withdrawal Configuration & Limits</span>
                </div>
                <i class="fa-solid fa-chevron-down arrow-icon"></i>
            </summary>
            <form id="withdrawConfigForm" class="finance-config"></form>
        </details>
        <details class="admin-collapse-card">
            <summary class="admin-collapse-summary">
                <div style="display: flex; align-items: center; gap: 10px;">
                    <i class="fa-solid fa-shield-halved" style="color: #0284C7;"></i>
                    <span>Financial Integrity & Ledger Audit</span>
                </div>
                <i class="fa-solid fa-chevron-down arrow-icon"></i>
            </summary>
            <div style="padding: 18px;">
                <p style="font-size: 13px; color: #64748B; margin: 0 0 12px 0;">Read-only balance and ledger checks. Reports never change balances.</p>
                <button class="btn-admin outline" id="financeReconcile">
                    <i class="fa-solid fa-stethoscope"></i> Run Reconciliation Audit
                </button>
                <pre id="financeReconcileResult" style="margin-top: 14px; background: #0F172A; color: #38BDF8; padding: 14px; border-radius: 10px; font-family: monospace; font-size: 12px; max-height: 360px; overflow: auto;"></pre>
            </div>
        </details>`;
    existing.after(section);
    const link=document.createElement('a');link.href='#withdrawal-requests';link.className='sidebar-link';link.innerHTML='<i class="fa-solid fa-money-bill-transfer"></i><span>Withdrawal Requests</span>';document.querySelector('a[href="#deposits-withdrawals"]')?.after(link);
    let page=1,total=0,busy=false,seq=0,timer;
    function open(status){const filter=document.getElementById('withdrawAdminStatus');if(typeof status==='string'&&[...filter.options].some(option=>option.value===status)){filter.value=status;page=1;}window.switchAdminTab('withdrawal-requests');if(window.innerWidth<=900)window.toggleAdminSidebar?.(false);}
    window.loadAdminWithdrawals=load;
    link.onclick=e=>{e.preventDefault();open();};window.openAdminWithdrawals=open;
    window.addEventListener('withdrawal-counts',e=>{const count=Number(e.detail.PENDING||0);link.querySelector('span').textContent=`Withdrawals (${count})`;});
    document.getElementById('withdrawAdminRefresh').onclick=()=>load();
    document.getElementById('withdrawAdminSearch').oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>{page=1;load();},300);};
    ['withdrawAdminStatus','withdrawAdminSort'].forEach(id=>document.getElementById(id).onchange=()=>{page=1;load();});
    document.getElementById('withdrawAdminPrev').onclick=()=>{if(page>1){page--;load();}};
    document.getElementById('withdrawAdminNext').onclick=()=>{if(page*25<total){page++;load();}};
    const error=document.getElementById('withdrawAdminError'), list=document.getElementById('withdrawAdminList');
    async function load(){
        const token=++seq;error.textContent='';list.setAttribute('aria-busy','true');
        try{const params=new URLSearchParams({type:'WITHDRAW',page,status:document.getElementById('withdrawAdminStatus').value,sort:document.getElementById('withdrawAdminSort').value,search:document.getElementById('withdrawAdminSearch').value});const d=await api('admin_transactions.php?'+params);if(token!==seq)return;total=d.total;
            document.getElementById('withdrawPendingCount').textContent=`(${d.counts.PENDING||0} pending)`;
            window.dispatchEvent(new CustomEvent('withdrawal-counts',{detail:d.counts}));
            list.innerHTML=d.data.length?d.data.map(t=>`
                <article class="finance-admin-card">
                    <div style="display:flex;justify-content:space-between;align-items:center;">
                        <div>
                            <strong style="font-size:15px;color:#0F172A;display:block;">${esc(t.user_name)}</strong>
                            <small style="font-size:12px;color:#64748B;"><i class="fa-solid fa-phone" style="font-size:10px;"></i> ${esc(t.user_phone)}</small>
                        </div>
                        <span class="finance-badge status-${esc(t.status.toLowerCase())}">${esc(t.status.toLowerCase())}</span>
                    </div>
                    <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:10px 12px;margin:4px 0;">
                        <div style="display:flex;justify-content:space-between;align-items:center;">
                            <span style="font-size:12px;color:#64748B;">Amount</span>
                            <strong style="font-size:20px;color:#0F172A;">${money(t.amount)}</strong>
                        </div>
                        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;font-size:11px;color:#64748B;">
                            <span>Fee: ${money(t.fee)}</span>
                            <span style="font-weight:700;color:#15803D;">Net: ${money(t.net_amount)}</span>
                        </div>
                    </div>
                    <div style="font-size:12px;color:#334155;display:flex;align-items:center;gap:6px;">
                        <i class="fa-solid ${t.method==='BANK'?'fa-building-columns':'fa-mobile-screen-button'}" style="color:#64748B;"></i>
                        <strong>${esc(t.method)}:</strong> <span>${esc(t.destination_masked||'Legacy destination')}</span>
                    </div>
                    <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;color:#94A3B8;border-top:1px dashed #E2E8F0;padding-top:8px;">
                        <span><i class="fa-regular fa-clock"></i> ${esc(t.created_at)}</span>
                        <code style="background:#F1F5F9;padding:2px 6px;border-radius:4px;color:#475569;">${esc(t.req_code)}</code>
                    </div>
                    <button class="btn-admin outline" data-review="${esc(t.req_code)}" style="width:100%;margin-top:4px;"><i class="fa-solid fa-eye"></i> Review request</button>
                </article>`).join(''):`
                <div class="admin-empty-card" style="grid-column: 1 / -1;">
                    <div class="admin-empty-icon"><i class="fa-solid fa-inbox"></i></div>
                    <h4>No Withdrawal Requests</h4>
                    <p>There are no withdrawal requests matching your search or filter.</p>
                </div>`;
            document.getElementById('withdrawAdminPage').textContent=`Page ${page} · ${total} requests`;document.getElementById('withdrawAdminPrev').disabled=page===1;document.getElementById('withdrawAdminNext').disabled=page*25>=total;
            list.querySelectorAll('[data-review]').forEach(b=>b.onclick=()=>detail(b.dataset.review));
        }catch(e){error.textContent=e.message;}finally{list.removeAttribute('aria-busy');}
    }
    const modal=document.createElement('dialog');modal.className='finance-admin-dialog finance-sheet';document.body.append(modal);
    modal.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
    async function detail(req){
        if(!modal.open)modal.showModal();modal.innerHTML='<p role="status">Loading request…</p>';
        try{const {data:t}=await api('admin_transactions.php?req_code='+encodeURIComponent(req));
            const actions={PENDING:[['APPROVE','Approve for payout'],['REJECT','Reject & refund']],APPROVED:[['PROCESS','Mark processing'],['PAID','Confirm paid'],['FAIL','Failed — refund']],PROCESSING:[['PAID','Confirm paid'],['FAIL','Failed — refund']]}[t.status]||[];
            modal.innerHTML=`<div class="modal-header"><h2>Review withdrawal</h2><button id="withdrawDetailClose" aria-label="Close">×</button></div><p class="finance-reference"><strong style="font-family:monospace;color:#0F172A;font-size:14px;">${esc(t.req_code)}</strong><br>${esc(t.user_name)} · ${esc(t.user_phone)}</p><dl class="finance-summary"><div><dt>Requested</dt><dd>${money(t.amount)}</dd></div><div><dt>Fee / net</dt><dd>${money(t.fee)} / ${money(t.net_amount)}</dd></div><div><dt>Status</dt><dd><span class="finance-badge status-${esc(t.status.toLowerCase())}">${esc(t.status)}</span></dd></div><div><dt>Destination</dt><dd>${esc(t.bank_details)}</dd></div></dl><button id="withdrawReveal"><i class="fa-solid fa-shield-halved"></i> View payout details</button><div id="withdrawDestination"></div><p style="font-size:12px;color:#64748B;line-height:1.4;margin:8px 0;">Approval authorizes processing. Complete the transfer separately before confirming paid. Mark failed only after verifying no transfer completed.</p><label for="withdrawPayoutRef">Payout reference (optional)</label><input id="withdrawPayoutRef" class="form-input" value="${esc(t.payout_reference||'')}" maxlength="100" placeholder="e.g. Bank UTR / IMPS ref"><label for="withdrawAdminReason">Rejection / failure reason</label><textarea id="withdrawAdminReason" class="form-input" maxlength="500" placeholder="Required if rejecting or marking failed">${esc(t.admin_note||'')}</textarea><p id="withdrawDetailError" role="alert" style="color:#DC2626;font-size:12px;font-weight:700;margin:6px 0;"></p><div class="finance-actions">${actions.map(([action,label])=>`<button data-action="${action}">${label}</button>`).join('')}</div><details><summary>Status history & ledger</summary>${t.events.map(e=>`<p>${esc(e.previous_status||'Created')} → ${esc(e.new_status)}<br>${esc(e.actor)} · ${esc(e.created_at)} IST<br>${esc(e.reason||'')}${e.ledger_id?` · Ledger #${esc(e.ledger_id)}`:''}</p>`).join('')}${t.ledger.map(l=>`<p>Ledger #${esc(l.id)} · ${esc(l.type)} ${money(l.amount)}<br>${money(l.balance_before)} → ${money(l.balance_after)}</p>`).join('')}</details>`;
            if(!actions.length){
                const reason=modal.querySelector('#withdrawAdminReason');
                reason.previousElementSibling.remove();
                reason.outerHTML=t.admin_note?`<p>${esc(t.admin_note)}</p>`:'';
                const ref=modal.querySelector('#withdrawPayoutRef');
                ref.previousElementSibling.remove();
                ref.outerHTML=t.payout_reference?`<p>Payout reference: <strong>${esc(t.payout_reference)}</strong></p>`:'';
                const note=[...modal.querySelectorAll('p')].find(p=>p.textContent.startsWith('Approval authorizes'));
                if(note)note.remove();
            }
            modal.querySelector('#withdrawDetailClose').onclick=()=>{if(!busy)modal.close();};
            modal.querySelector('#withdrawReveal').onclick=async e=>{e.target.disabled=true;try{const d=await api('admin_transactions.php',{req_code:req,action:'REVEAL'});modal.querySelector('#withdrawDestination').innerHTML=`<dl class="finance-summary">${Object.entries(d.data).map(([k,v])=>`<div><dt>${esc(k.replaceAll('_',' '))}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;}catch(err){modal.querySelector('#withdrawDetailError').textContent=err.message;e.target.disabled=false;}};
            modal.querySelectorAll('[data-action]').forEach(b=>b.onclick=async()=>{
                if(busy)return;const action=b.dataset.action;const reason=modal.querySelector('#withdrawAdminReason').value.trim();
                if(['REJECT','FAIL'].includes(action)&&reason.length<3){modal.querySelector('#withdrawDetailError').textContent='Enter a clear reason.';return;}
                const message=action==='PAID'?`Confirm that the actual transfer of ${money(t.net_amount)} has completed?`:action==='FAIL'?'Confirm no transfer completed. This refunds the reserved amount.':`${b.textContent} for ${req}?`;
                if(!confirm(message))return;busy=true;modal.querySelectorAll('button').forEach(x=>x.disabled=true);
                try{await api('admin_transactions.php',{req_code:req,action,expected_status:t.status,reason,payout_reference:modal.querySelector('#withdrawPayoutRef').value,transfer_confirmed:action==='PAID'});localStorage.setItem('matka_transactions_updated',String(Date.now()));await load();await detail(req);}catch(err){modal.querySelector('#withdrawDetailError').textContent=err.message;modal.querySelectorAll('button').forEach(x=>x.disabled=false);}finally{busy=false;}
            });
        }catch(e){modal.innerHTML=`<p role="alert">${esc(e.message)}</p><button onclick="this.closest('dialog').close()">Close</button>`;}
    }
    document.getElementById('withdrawConfig').ontoggle=async e=>{
        const form=document.getElementById('withdrawConfigForm');if(!e.target.open||form.children.length)return;
        try{const {config:c}=await api('withdrawal_config.php');
            const fieldLabels={minimum:'Minimum Amount (₹)',maximum:'Maximum per Request (₹)',daily_limit:'Daily Limit per User (₹)',fee:'Processing Fee (₹)'};
            form.innerHTML=['minimum','maximum','daily_limit','fee'].map(k=>`
                <div class="admin-config-field">
                    <label>${fieldLabels[k]||esc(k)}</label>
                    <div class="admin-config-input-group">
                        <span class="admin-config-prefix">₹</span>
                        <input class="form-input" name="${k}" type="number" step="0.01" min="0" value="${esc(c[k])}" required>
                    </div>
                </div>
            `).join('')+
            `<div class="admin-config-field" style="grid-column: span 2;">
                <label>Quick Selection Amounts (comma-separated)</label>
                <input class="form-input" name="quick_amounts" value="${esc(c.quick_amounts.join(','))}" placeholder="500, 1000, 2000, 5000">
                <small style="color: #64748B; font-size: 11px;">Predefined buttons displayed to users for fast amount selection</small>
            </div>`+
            `<div class="admin-config-field">
                <label>Expected Processing Time Notice</label>
                <input class="form-input" name="processing_time" value="${esc(c.processing_time)}" maxlength="120" placeholder="e.g. Within 15-30 minutes">
            </div>`+
            `<div class="admin-switch-card">
                <div class="admin-switch-info">
                    <strong>Enable Withdrawals</strong>
                    <span>Allow registered users to request payouts from their wallet</span>
                </div>
                <label class="admin-switch-label">
                    <input name="enabled" type="checkbox" ${c.enabled?'checked':''}>
                    <span class="admin-switch-slider"></span>
                </label>
            </div>`+
            `<div class="admin-config-actions">
                <div role="status" id="withdrawConfigStatus" class="admin-status-pill"></div>
                <button type="submit" class="btn-admin primary" style="padding: 10px 22px;">
                    <i class="fa-solid fa-floppy-disk"></i> Save Configuration
                </button>
            </div>`;
            form.onsubmit=async ev=>{
                ev.preventDefault();
                const body=Object.fromEntries(new FormData(form));
                body.enabled=form.elements.enabled.checked;
                body.quick_amounts=body.quick_amounts.split(',').map(s=>s.trim()).filter(Boolean);
                const button=form.querySelector('button[type="submit"]');
                button.disabled=true;
                const statusEl=form.querySelector('#withdrawConfigStatus');
                statusEl.className='admin-status-pill';
                statusEl.innerHTML='<i class="fa-solid fa-spinner fa-spin"></i> Saving…';
                try{
                    await api('withdrawal_config.php',body);
                    statusEl.className='admin-status-pill';
                    statusEl.innerHTML='<i class="fa-solid fa-circle-check"></i> Configuration saved successfully.';
                }catch(err){
                    statusEl.className='admin-status-pill error';
                    statusEl.innerHTML='<i class="fa-solid fa-triangle-exclamation"></i> '+esc(err.message);
                }finally{
                    button.disabled=false;
                }
            };
        }catch(err){error.textContent=err.message;}
    };
    document.getElementById('financeReconcile').onclick=async e=>{e.target.disabled=true;try{const d=await api('finance_reconcile.php');document.getElementById('financeReconcileResult').textContent=JSON.stringify(d.report,null,2);}catch(err){error.textContent=err.message;}finally{e.target.disabled=false;}};
    window.addEventListener('focus',()=>{if(section.classList.contains('active'))load();});
});
