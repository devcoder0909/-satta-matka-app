document.addEventListener('DOMContentLoaded', () => {
    const requestSearch=document.getElementById('adminTxnSearchInput');
    if(requestSearch){requestSearch.maxLength=100;requestSearch.setAttribute('aria-label','Search all payment requests by UTR, reference, customer or note');}
    const guides = { markets:'markets','payment-qr':'payments','deposits-withdrawals':'payments','withdrawal-requests':'payments','bank-details':'members','win-rates':'rates','terms-rules':'rules',promotions:'referrals','apk-banner':'banner','notifications-sender':'announcements',users:'members',bids:'markets','chart-manager':'charts','admin-account':'security','audit-logs':'security' };
    for (const [id,module] of Object.entries(guides)) {
        const section = document.getElementById(id);
        if (!section) continue;
        const link = document.createElement('a'); link.className = 'module-guide-link'; link.href = '/admin/setup-guide.php?module=' + module; link.textContent = 'Setup guide';
        const header = section.querySelector('.section-top-bar');
        if (header) header.append(link);
        else {
            const heading = section.querySelector(':scope > .section-heading');
            const row = document.createElement('div'); row.className = 'module-help-row';
            if (heading) { heading.before(row); row.append(heading,link); } else { row.append(link); section.prepend(row); }
        }
    }
    const sidebar = document.querySelector('.admin-sidebar'); const toggleButton = document.querySelector('.mobile-toggle-btn');
    const originalToggle = window.toggleAdminSidebar;
    if (!sidebar || !toggleButton || !originalToggle) return;
    sidebar.id ||= 'admin-navigation';
    toggleButton.setAttribute('aria-controls', sidebar.id);
    const syncDrawer = () => {
        const mobile = window.innerWidth <= 900; const open = mobile ? sidebar.classList.contains('open') : !sidebar.classList.contains('collapsed');
        toggleButton.setAttribute('aria-expanded', String(open));
        sidebar.inert = mobile && !open;
        document.body.classList.toggle('admin-drawer-open', mobile && open);
    };
    window.toggleAdminSidebar = force => {
        const hadFocus = sidebar.contains(document.activeElement);
        originalToggle(force); syncDrawer();
        if (window.innerWidth <= 900) {
            if (sidebar.classList.contains('open')) sidebar.querySelector('a')?.focus();
            else if (hadFocus) toggleButton.focus();
        }
    };
    document.addEventListener('keydown', event => {
        if (window.innerWidth > 900 || !sidebar.classList.contains('open')) return;
        if (event.key === 'Escape') { window.toggleAdminSidebar(false); toggleButton.focus(); }
        if (event.key === 'Tab') {
            const elements = [...sidebar.querySelectorAll('a,button')].filter(element => !element.disabled && element.getClientRects().length);
            const first = elements[0], last = elements.at(-1);
            if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
            else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
        }
    });
    window.addEventListener('resize', syncDrawer);
    syncDrawer();
});
