(() => {
    const storageKey = 'carlo567_tab_unlock';
    const backgroundLimitMs = 15 * 60 * 1000;
    let token = sessionStorage.getItem(storageKey) || '', knownUser = !!token, busy = false, hiddenAt = 0;
    const originalFetch = window.fetch.bind(window);
    const screen = document.createElement('dialog');
    screen.className = 'mpin-unlock-page';
    screen.setAttribute('aria-label', 'Unlock Carlo 567');
    screen.innerHTML = `<form class="mpin-unlock-form"><img src="assets/logo.jpg" alt="Carlo 567" width="80" height="80"><h1>Unlock your account</h1><p>Enter your 4-digit MPIN</p><div class="mpin-boxes">${[1,2,3,4].map(n=>`<input type="password" inputmode="numeric" maxlength="1" pattern="[0-9]" autocomplete="off" aria-label="PIN digit ${n}" required>`).join('')}</div><p class="mpin-error" role="alert"></p><button class="mpin-submit" type="submit">Unlock</button><button class="mpin-signout" type="button">Log out</button></form>`;
    document.body.append(screen);
    const digits = [...screen.querySelectorAll('input')];
    const error = screen.querySelector('.mpin-error');
    const submit = screen.querySelector('.mpin-submit');
    const lock = () => {
        token = ''; knownUser = true;
        sessionStorage.removeItem(storageKey);
        digits.forEach(input => input.value = '');
        if (!screen.open) screen.showModal();
    };
    screen.addEventListener('cancel', event => event.preventDefault());
    digits.forEach((input, index) => {
        input.addEventListener('input', () => { input.value = input.value.replace(/\D/g, '').slice(-1); if (input.value) digits[index + 1]?.focus(); });
        input.addEventListener('keydown', event => { if (event.key === 'Backspace' && !input.value) digits[index - 1]?.focus(); });
        input.addEventListener('paste', event => { event.preventDefault(); const value = event.clipboardData.getData('text').replace(/\D/g, '').slice(0,4); [...value].forEach((digit,i) => digits[i].value = digit); digits[Math.min(value.length,3)].focus(); });
    });
    window.fetch = async (resource, options = {}) => {
        const url = new URL(resource instanceof Request ? resource.url : resource, location.href);
        const local = url.origin === location.origin && url.pathname.startsWith('/api/');
        if (local && token) { const headers = new Headers(options.headers || (resource instanceof Request ? resource.headers : undefined)); headers.set('X-App-Unlock', token); options = {...options, headers}; }
        const response = await originalFetch(resource, options);
        if (local && (url.pathname.endsWith('/auth.php') || response.status === 423)) {
            const data = await response.clone().json().catch(() => ({}));
            if (data.unlock_token) { token = data.unlock_token; sessionStorage.setItem(storageKey, token); knownUser = true; }
            if (data.locked) lock();
            if (url.searchParams.get('action') === 'logout' && response.ok) { token = ''; knownUser = false; sessionStorage.removeItem(storageKey); }
            if (url.searchParams.get('action') === 'check_session' && data.authenticated === false && !data.locked) { knownUser = false; token = ''; sessionStorage.removeItem(storageKey); screen.close(); }
        }
        return response;
    };
    screen.querySelector('form').addEventListener('submit', async event => {
        event.preventDefault(); if (busy) return;
        busy = true; submit.disabled = true; error.textContent = '';
        try {
            const response = await fetch('/api/auth.php', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({action:'unlock', password:digits.map(input=>input.value).join('')})});
            const data = await response.json();
            if (!response.ok || !data.success) throw new Error(data.message || 'Unable to unlock. Try again.');
            window.finishAppUnlock(data.user); screen.close();
            digits.forEach(input => input.value = '');
        } catch (failure) { error.textContent = failure.message; digits.forEach(input => input.value = ''); digits[0].focus(); }
        finally { busy = false; submit.disabled = false; }
    });
    screen.querySelector('.mpin-signout').addEventListener('click', async () => {
        try { const response = await fetch('/api/auth.php?action=logout', {method:'POST'}); if (!response.ok) throw Error(); token=''; knownUser=false; sessionStorage.removeItem(storageKey); localStorage.removeItem('matka_logged_user'); localStorage.removeItem('matka_user_wallet'); location.assign('/'); }
        catch { error.textContent = 'Unable to log out. Please retry.'; }
    });
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) hiddenAt = Date.now();
        else if (hiddenAt && Date.now() - hiddenAt >= backgroundLimitMs && knownUser) lock();
    });
    window.addEventListener('pageshow', event => { if (event.persisted && knownUser && !token) lock(); });
    if (localStorage.getItem('matka_logged_user') && !token) lock();
})();
