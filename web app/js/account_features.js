document.addEventListener('DOMContentLoaded', () => {
    const notify = (message, error = false) => window.uiNotice?.(message, error ? 'error' : 'success');
    async function api(payload) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 15000);
        try {
            const response = await fetch('/api/auth.php', { method: 'POST', credentials: 'same-origin', cache: 'no-store', signal: controller.signal,
                headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
            const data = await response.json();
            if (!response.ok || !data.success) throw new Error(data.message || 'Unable to continue.');
            return data;
        } finally { clearTimeout(timer); }
    }
    const ref = new URLSearchParams(location.search).get('ref');
    window.referralCapturePromise = ref ? api({ action: 'capture_referral', code: ref }).catch(() => { window.referralCaptureError = true; }) : Promise.resolve();

    let lastFocus;
    window.openPinChangeModal = () => {
        lastFocus = document.activeElement;
        window.closeAllModals?.();
        document.getElementById('pinChangeForm').reset();
        document.getElementById('pinChangeStatus').textContent = '';
        document.getElementById('pinChangeOverlay').classList.add('active');
        document.querySelector('#pinChangeForm input').focus();
    };
    window.closePinChangeModal = () => { document.getElementById('pinChangeOverlay').classList.remove('active'); lastFocus?.focus(); };
    window.openPasswordModal = window.openMpinModal = window.openPinChangeModal;
    window.submitPinChange = async event => {
        event.preventDefault();
        const form = event.currentTarget, button = form.querySelector('button[type="submit"]'), status = document.getElementById('pinChangeStatus');
        if (button.disabled) return;
        const fields = Object.fromEntries(new FormData(form));
        if (!/^[0-9]{4}$/.test(fields.pin) || fields.pin !== fields.confirm_pin) { status.textContent = 'Enter matching 4-digit PINs.'; return; }
        button.disabled = true;
        try { await api({ action: 'change_pin', ...fields }); form.reset(); status.textContent = 'PIN updated.'; }
        catch (error) { status.textContent = error.name === 'AbortError' ? 'Request timed out. Try your new PIN before retrying.' : error.message; }
        finally { button.disabled = false; }
    };
    const section = document.getElementById('accountReferral');
    const page = document.getElementById('bonusModalOverlay');
    const status = document.getElementById('referralPageStatus');
    let referralUrl = '', generation = 0;
    const allowed = data => data.enabled === true && data.banner_enabled === true;
    async function referralDetails() {
        const data = await api({action:'referral_info'});
        if (!allowed(data)) throw new Error('Referrals are currently unavailable.');
        const url = new URL(data.url);
        if (url.origin !== location.origin || !data.code || !Number.isFinite(Number(data.reward))) throw new Error('Referral details are unavailable.');
        return data;
    }
    async function loadReferral() {
        const current = ++generation;
        section.hidden = true; referralUrl = '';
        document.getElementById('accountReferralUrl').value = '';
        if (!page.classList.contains('active') || !window.isUserLoggedIn?.()) return;
        status.hidden = false; status.textContent = 'Loading referral details...';
        try {
            const data = await referralDetails();
            if (current !== generation || !window.isUserLoggedIn?.()) return;
            referralUrl = data.url;
            document.getElementById('accountReferralUrl').value = referralUrl;
            document.getElementById('accountReferralCodeDisplay').textContent = data.code;
            document.getElementById('refRewardPill').textContent = `Earn ₹${data.reward} per friend`;
            document.getElementById('accountReferralHelp').textContent = `Share your personal link. Receive ₹${data.reward} in your wallet for each verified signup.`;
            section.hidden = false; status.hidden = true;
        } catch (error) { if (current === generation) status.textContent = error.message; }
    }
    new MutationObserver(loadReferral).observe(page, {attributes:true, attributeFilter:['class']});
    loadReferral();
    async function freshLink() {
        if (!page.classList.contains('active') || !window.isUserLoggedIn?.()) throw new Error('Open Refer & Earn after signing in.');
        try {
            const data = await referralDetails();
            if (!page.classList.contains('active') || !window.isUserLoggedIn?.()) throw new Error('Please sign in again.');
            return data.url;
        } catch (error) { section.hidden = true; status.hidden = false; status.textContent = error.message; throw error; }
    }
    async function copyLink(link) {
        if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(link); return; }
        const field = document.createElement('textarea'); field.value = link; field.style.position = 'fixed'; field.style.opacity = '0'; document.body.append(field); field.select();
        const copied = document.execCommand('copy'); field.remove(); if (!copied) throw new Error('Select and copy your referral link.');
    }
    window.copyAccountReferral = async () => { try { await copyLink(await freshLink()); notify('Link copied.'); } catch (error) { notify(error.message, true); } };
    window.shareAccountReferral = async () => {
        try {
            const url = await freshLink();
            if (navigator.share) await navigator.share({title:'Carlo 567',url});
            else { await copyLink(url); notify('Link copied.'); }
        } catch (error) { if (error.name !== 'AbortError') notify(error.message, true); }
    };
    window.copyReferralCode = window.copyAccountReferral;
});
