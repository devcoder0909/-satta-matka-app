(() => {
    let pendingLogout = null;
    window.confirmLogout = () => {
        if (pendingLogout) return pendingLogout;
        const previousFocus = document.activeElement;
        const dialog = document.createElement('dialog');
        dialog.className = 'logout-dialog';
        dialog.setAttribute('aria-labelledby', 'logoutHeading');
        dialog.innerHTML = '<form method="dialog"><div class="logout-mark" aria-hidden="true">&#8599;</div><h2 id="logoutHeading">Log out?</h2><p>You can log back in anytime.</p><div class="logout-actions"><button value="cancel" autofocus>Stay here</button><button value="logout" class="logout-confirm">Log out</button></div></form>';
        document.body.appendChild(dialog);
        pendingLogout = new Promise(resolve => {
            dialog.addEventListener('close', () => {
                const accepted = dialog.returnValue === 'logout';
                dialog.remove();
                pendingLogout = null;
                previousFocus?.focus();
                resolve(accepted);
            }, { once: true });
        });
        dialog.showModal();
        return pendingLogout;
    };

    // Keep keyboard interaction within the active modal, including auth sheets.
    document.addEventListener('keydown', event => {
        if (document.querySelector('dialog[open]')) return;
        const modal = window.topTaskModal?.();
        if (!modal) return;
        if (window.appPageNavigation) return;
        if (event.key === 'Escape') {
            const close = modal.querySelector('.modal-close-btn, .fschart-close-btn, .sidebar-close-btn');
            if (close) close.click();
        }
        if (event.key !== 'Tab') return;
        const controls = [...modal.querySelectorAll('button, a[href], input, select, textarea, iframe, [tabindex="0"]')]
            .filter(el => !el.disabled && el.getClientRects().length);
        const first = controls[0], last = controls.at(-1);
        if (!first) return;
        if (event.shiftKey && (document.activeElement === first || !modal.contains(document.activeElement))) {
            event.preventDefault(); last.focus();
        } else if (!event.shiftKey && (document.activeElement === last || !modal.contains(document.activeElement))) {
            event.preventDefault(); first.focus();
        }
    });
})();
// Size input sheets to the visible viewport, which excludes the mobile keyboard.
(() => {
    const mobile = window.matchMedia('(max-width: 767px), (max-height: 520px) and (pointer: coarse)');
    const viewport = window.visualViewport;
    let frame = 0;
    let sheet = null;
    const editable = element => element?.matches('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]), textarea, select, [contenteditable="true"]');
    const update = () => {
        frame = 0;
        const field = document.activeElement;
        const next = mobile.matches && editable(field) ? field.closest('.modal-overlay.active') : null;
        if (sheet && sheet !== next) {
            sheet.classList.remove('input-sheet');
            sheet.style.removeProperty('--input-viewport-height');
            sheet.style.removeProperty('--input-viewport-top');
        }
        sheet = next;
        if (!sheet) return;
        sheet.style.setProperty('--input-viewport-height', `${viewport?.height || window.innerHeight}px`);
        sheet.style.setProperty('--input-viewport-top', `${viewport?.offsetTop || 0}px`);
        if (!sheet.classList.contains('input-sheet')) sheet.classList.add('input-sheet');
        const rect = field.getBoundingClientRect();
        const top = (viewport?.offsetTop || 0) + 16;
        const bottom = top + (viewport?.height || window.innerHeight) - 32;
        if (rect.top < top || rect.bottom > bottom) {
            field.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
        }
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    document.addEventListener('focusin', schedule);
    document.addEventListener('focusout', schedule);
    window.addEventListener('resize', schedule, { passive: true });
    viewport?.addEventListener('resize', schedule, { passive: true });
    viewport?.addEventListener('scroll', schedule, { passive: true });
    document.addEventListener('DOMContentLoaded', () => {
        const observer = new MutationObserver(schedule);
        document.querySelectorAll('.modal-overlay').forEach(modal => {
            observer.observe(modal, { attributes: true, attributeFilter: ['class'] });
        });
    });
})();
/* Shared task feedback and keyboard behavior; financial confirmations stay explicit. */
(() => {
    window.uiNotice = (message, type) => {
        const raw = String(message ?? '');
        const text = raw.replace(/^[\s\u2705\u274c\u26a0\ufe0f\u{1f389}\u23f3\u{1f4b3}\u{1f3e6}]+/u, '').trim();
        const kind = type === 'error' || /^\u274c/u.test(raw) ? 'error'
            : type === 'warning' || /^\u26a0/u.test(raw) ? 'warning'
            : type === 'success' || /^(\u2705|\u{1f389}|\u{1f4b3})/u.test(raw) ? 'success' : 'info';
        let region = document.getElementById('uiFeedback');
        if (!region) {
            region = document.createElement('div');
            region.id = 'uiFeedback'; region.className = 'ui-feedback';
            document.body.append(region);
        }
        region.replaceChildren();
        region.className = `ui-feedback is-${kind}`;
        region.setAttribute('role', kind === 'error' || kind === 'warning' ? 'alert' : 'status');
        region.setAttribute('aria-live', kind === 'error' || kind === 'warning' ? 'assertive' : 'polite');
        const icon = document.createElement('span'); icon.className = 'ui-feedback-icon';
        const glyph = document.createElement('i');
        glyph.className = 'fa-solid ' + (kind === 'success' ? 'fa-circle-check' : kind === 'error' ? 'fa-circle-exclamation' : kind === 'warning' ? 'fa-triangle-exclamation' : 'fa-circle-info');
        glyph.setAttribute('aria-hidden', 'true'); icon.append(glyph);
        const copy = document.createElement('span'); copy.className = 'ui-feedback-copy'; copy.textContent = text;
        const close = document.createElement('button'); close.type = 'button';
        close.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>'; close.setAttribute('aria-label', 'Dismiss notification');
        const dismiss = () => { region.hidden = true; document.body.classList.remove('ui-feedback-visible'); };
        close.onclick = dismiss;
        region.append(icon, copy, close); region.hidden = false;
        document.body.classList.add('ui-feedback-visible');
        document.body.style.setProperty('--ui-feedback-space', `${region.getBoundingClientRect().height + 14}px`);
        clearTimeout(region.dismissTimer);
        region.dismissTimer = setTimeout(dismiss, kind === 'error' ? 10000 : kind === 'warning' ? 8000 : 6000);
    };
    window.addEventListener('resize', () => { const region = document.getElementById('uiFeedback'); if (region && !region.hidden) document.body.style.setProperty('--ui-feedback-space', `${region.getBoundingClientRect().height + 14}px`); }, { passive: true });
    window.topTaskModal = () => [...document.querySelectorAll('.modal-overlay.active, .sidebar-drawer-overlay.active, #fullScreenChartOverlay')]
        .filter(el => getComputedStyle(el).visibility !== 'hidden' && getComputedStyle(el).display !== 'none')
        .sort((a,b) => (parseInt(getComputedStyle(a).zIndex) || 0) - (parseInt(getComputedStyle(b).zIndex) || 0)).at(-1);
    document.addEventListener('DOMContentLoaded', () => {
        const modals = [...document.querySelectorAll('.modal-overlay, .sidebar-drawer-overlay, #fullScreenChartOverlay')];
        let current = null;
        const triggers = new WeakMap();
        modals.forEach(modal => {
            const isDialog = !window.appPageNavigation || modal.id === 'sidebarOverlay';
            modal.setAttribute('role', isDialog ? 'dialog' : 'region');
            if (isDialog) modal.setAttribute('aria-modal', 'true');
            const title = modal.querySelector('.modal-title, .fschart-market-title');
            if (title) { title.id ||= modal.id + 'Title'; modal.setAttribute('aria-labelledby', title.id); }
            modal.addEventListener('input', () => modal.querySelectorAll('.ui-inline-error').forEach(el => el.remove()));
        });
        const update = () => {
            const next = window.topTaskModal();
            document.body.classList.toggle('ui-task-open', Boolean(next));
            if (next === current) return;
            modals.forEach(el => { el.inert = Boolean(next && el !== next && el.classList.contains('active')); });
            if (next) {
                if (!triggers.has(next) || !current) triggers.set(next, document.activeElement);
                const heading = next.querySelector('.modal-title, .fschart-market-title') || next.querySelector('.modal-header, .sidebar-close-btn');
                if (heading) { heading.tabIndex = -1; heading.focus({preventScroll: true}); }
            } else if (current) {
                const trigger = triggers.get(current);
                if (trigger?.isConnected && trigger.getClientRects().length) trigger.focus({preventScroll: true});
            }
            current = next;
        };
        const observer = new MutationObserver(update);
        modals.forEach(el => observer.observe(el, {attributes: true, attributeFilter: ['class', 'style']}));
        update();
        document.querySelectorAll('input,textarea,select').forEach(field => {
            if (!field.id || field.type === 'hidden') return;
            if (!field.labels?.length && !field.hasAttribute('aria-label')) {
                const label = field.closest('.form-group')?.querySelector('label');
                if (label && !label.htmlFor) label.htmlFor = field.id;
                else if (field.placeholder) field.setAttribute('aria-label', field.placeholder);
            }
        });
        document.querySelectorAll('button').forEach(button => {
            if (!button.textContent.trim() && !button.hasAttribute('aria-label') && button.title) button.setAttribute('aria-label', button.title);
        });
        document.querySelectorAll('.admin-table-container, .table-responsive').forEach(el => {
            el.tabIndex = 0; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Scrollable records');
        });
    });
})();
