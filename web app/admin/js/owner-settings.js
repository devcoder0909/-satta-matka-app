(() => {
    const form = document.getElementById('owner-form');
    const message = document.getElementById('owner-message');
    const save = document.getElementById('owner-save');
    const generate = document.getElementById('owner-generate-push');
    let state;
    let busy = false;
    let previewUrl;
    let initialLoad = true;
    let loading = false;
    let dirty = false;
    let importGeneration = 0;
    const logoFile = document.getElementById('owner-logo-file');
    const groups = {
        availability: ['ACTIVITY_PAUSED', 'ACTIVITY_PAUSE_MESSAGE'],
        brand: ['BRAND_NAME', 'BRAND_COLOR', 'APP_URL'],
        otp: ['OTP_ENABLED'],
        'otp-credentials': ['MSG91_WIDGET_ID', 'MSG91_TOKEN_AUTH', 'MSG91_AUTHKEY'],
        firebase: ['NATIVE_PUSH_ENABLED'],
        'firebase-basics': ['ANDROID_PACKAGE_NAME'],
        'firebase-advanced': ['ANDROID_RESULT_CHANNEL', 'ANDROID_WIN_CHANNEL', 'ANDROID_NOTIFICATION_ICON', 'FCM_SERVICE_ACCOUNT_JSON'],
        web: ['WEB_PUSH_ENABLED'],
        'web-advanced': ['VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_SUBJECT']
    };
    const services = [
        {id:'otp',status:'otp',flag:'OTP_ENABLED',groups:['otp','otp-credentials']},
        {id:'firebase',status:'firebase',flag:'NATIVE_PUSH_ENABLED',groups:['firebase','firebase-basics','firebase-advanced']},
        {id:'web-push',status:'web_push',flag:'WEB_PUSH_ENABLED',groups:['web','web-advanced']}
    ];
    function changes() {
        const values = {};
        if (!state) return values;
        for (const [key, definition] of Object.entries(state.fields)) {
            const input = document.getElementById(key);
            if (definition.locked || !input) continue;
            const value = definition.type === 'boolean' ? input.checked : document.getElementById(`${key}-clear`)?.checked ? null : input.value;
            if (value !== definition.value) values[key] = value;
        }
        return values;
    }
    function syncDraft() {
        const values = changes();
        dirty = Boolean(state && (Object.keys(values).length || logoFile.files.length));
        document.getElementById('owner-draft-status').textContent = dirty ? 'Unsaved changes' : 'No unsaved changes';
        if (!state) return;
        for (const service of services) {
            const edited = service.groups.flatMap(group=>groups[group]).some(key=>key in values);
            const enabled = state.fields[service.flag].value;
            const needsSetup = state.integrations[service.status].includes('Needs setup');
            const badge = document.getElementById(`status-${service.status}`);
            badge.textContent = edited ? 'Not saved' : !enabled ? 'Off' : needsSetup ? 'Needs setup' : 'On · test delivery';
            badge.dataset.state = edited ? 'pending' : !enabled ? 'disabled' : needsSetup ? 'attention' : 'configured';
            badge.title = state.integrations[service.status];
        }
    }
    function revealSection() {
        if (!state) return;
        const target = document.getElementById(window.location.hash.slice(1));
        if (!target) return;
        for (let parent=target.parentElement; parent; parent=parent.parentElement) if (parent.tagName === 'DETAILS') parent.open = true;
        const service = services.find(item=>item.id === target.id);
        if (service) document.getElementById(`${service.id}-setup`).open = true;
        requestAnimationFrame(()=>target.scrollIntoView({block:'start'}));
    }
    async function load() {
        if (loading) return false;
        loading = true; importGeneration++;
        save.disabled = true;
        form.inert = true;
        document.getElementById('owner-reload').disabled = true;
        document.getElementById('owner-load-retry').hidden = true;
        try {
            const response = await fetch('/api/owner_settings.php', { credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(10000) });
            const data = await response.json();
            if (!response.ok || data.status !== 'success') throw Error(data.message || 'Unable to load settings.');
            state = data;
            if (previewUrl) { URL.revokeObjectURL(previewUrl); previewUrl = null; }
            document.getElementById('owner-logo-preview').src = data.fields.BRAND_LOGO_URL.value;
            logoFile.disabled = data.fields.BRAND_LOGO_URL.locked;
            logoFile.value = '';
            document.getElementById('logo-selection').textContent = data.fields.BRAND_LOGO_URL.locked ? 'Logo managed by hosting environment.' : '';
            document.getElementById('firebase-import').disabled = data.fields.FCM_SERVICE_ACCOUNT_JSON.locked;
            generate.disabled = data.fields.VAPID_PUBLIC_KEY.configured || data.fields.VAPID_PRIVATE_KEY.configured || data.fields.VAPID_PUBLIC_KEY.locked || data.fields.VAPID_PRIVATE_KEY.locked;
            generate.textContent = data.fields.VAPID_PUBLIC_KEY.locked || data.fields.VAPID_PRIVATE_KEY.locked ? 'Keys managed by hosting' : data.fields.VAPID_PUBLIC_KEY.configured && data.fields.VAPID_PRIVATE_KEY.configured ? 'Browser keys created' : generate.disabled ? 'Review existing keys in Advanced settings' : 'Create browser push keys';
            document.getElementById('firebase-import').value = '';
            for (const [group, keys] of Object.entries(groups)) {
                const container = form.querySelector(`[data-group="${group}"]`);
                container.replaceChildren(...keys.map(key => field(key, data.fields[key])));
            }
            document.getElementById('firebase-import-status').textContent = '';
            for (const service of services) if (data.fields[service.flag].value) document.getElementById(`${service.id}-setup`).open = true;
            form.hidden = false;
            message.textContent = '';
            syncDraft();
            if (initialLoad) {
                initialLoad = false;
                revealSection();
            }
            return true;
        } catch (error) {
            state = null; dirty = false; form.hidden = true;
            message.textContent = error.message || 'Unable to load settings.';
            document.getElementById('owner-load-retry').hidden = false;
            return false;
        } finally {
            loading = false; save.disabled = !state || busy; form.inert = !state || busy;
            document.getElementById('owner-reload').disabled = false;
        }
    }
    function field(key, definition) {
        const wrapper = document.createElement('div');
        wrapper.className = definition.type === 'firebase' ? 'field wide' : 'field';
        const label = document.createElement('label');
        label.htmlFor = key;
        label.textContent = definition.label;
        const input = document.createElement(definition.type === 'firebase' ? 'textarea' : 'input');
        input.id = key;
        input.name = key;
        input.disabled = definition.locked;
        input.autocomplete = 'off';
        if (definition.type === 'boolean') { input.type = 'checkbox'; input.checked = definition.value; }
        else {
            if (input.tagName === 'INPUT') input.type = definition.type === 'secret' ? 'password' : definition.type === 'color' ? 'color' : 'text';
            input.value = definition.value;
            if (['secret', 'firebase'].includes(definition.type)) input.placeholder = definition.configured ? 'Saved credential - leave blank to keep' : 'Not configured';
        }
        if (definition.type === 'boolean') { label.className = 'check-label toggle-label'; label.prepend(input); wrapper.append(label); }
        else wrapper.append(label, input);
        const help = document.createElement('p');
        help.className = 'hint';
        help.id = `${key}-hint`;
        help.textContent = definition.locked ? 'Managed by your hosting environment.' : ['secret', 'firebase'].includes(definition.type) ? (definition.configured ? 'Credential saved. Its value is kept private.' : 'No credential saved.') : '';
        if (help.textContent) { input.setAttribute('aria-describedby', help.id); wrapper.append(help); }
        if (['secret', 'firebase'].includes(definition.type) && !definition.locked) {
            const clearLabel = document.createElement('label');
            clearLabel.className = 'check-label';
            const clear = document.createElement('input');
            clear.type = 'checkbox'; clear.id = `${key}-clear`;
            clear.addEventListener('change', () => { input.disabled = clear.checked; });
            clearLabel.append(clear, document.createTextNode('Remove saved credential'));
            wrapper.append(clearLabel);
        }
        return wrapper;
    }
    form.addEventListener('submit', async event => {
        event.preventDefault();
        if (busy || save.disabled || !state) return;
        busy = true;
        form.inert = true; form.setAttribute('aria-busy','true');
        save.disabled = true;
        message.textContent = 'Saving configuration...';
        const settings = changes();
        try {
            const password = document.getElementById('owner-password').value;
            let body = JSON.stringify({ settings, revision: state.revision, password });
            const headers = { 'X-CSRF-Token': state.csrf };
            if (logoFile.files.length) {
                body = new FormData();
                body.set('settings',JSON.stringify(settings)); body.set('revision',state.revision); body.set('password',password); body.set('logo_file',logoFile.files[0]);
            } else headers['Content-Type'] = 'application/json';
            const response = await fetch('/api/owner_settings.php', {
                method: 'POST', credentials: 'same-origin', signal: AbortSignal.timeout(15000),
                headers, body
            });
            const data = await response.json();
            if (!response.ok || data.status !== 'success') throw Error(data.message || 'Unable to save settings.');
            const refreshed = await load();
            message.textContent = refreshed ? 'Configuration saved. New requests will use these settings.' : 'Changes saved, but settings could not reload. Use Try loading again before editing.';
        } catch (error) { message.textContent = error.name === 'TimeoutError' ? 'Request timed out. Reload saved settings before retrying.' : error.message; }
        finally { document.getElementById('owner-password').value = ''; save.disabled = !state; busy = false; form.inert = !state; form.removeAttribute('aria-busy'); }
    });
    document.getElementById('owner-reload').addEventListener('click', () => { if (!busy) load(); });
    document.getElementById('owner-load-retry').addEventListener('click', () => { if (!busy) load(); });
    form.addEventListener('input', syncDraft);
    form.addEventListener('change', syncDraft);
    window.addEventListener('hashchange', revealSection);
    window.addEventListener('beforeunload', event=>{ if (dirty) { event.preventDefault(); event.returnValue = ''; } });
    for (const service of services) form.addEventListener('change',event=>{
        if (event.target.id === service.flag && event.target.checked) document.getElementById(`${service.id}-setup`).open = true;
    });
    logoFile.addEventListener('change', () => {
        const file = logoFile.files[0];
        if (previewUrl) { URL.revokeObjectURL(previewUrl); previewUrl = null; }
        document.getElementById('logo-selection').textContent = '';
        if (!file) { document.getElementById('owner-logo-preview').src = state.fields.BRAND_LOGO_URL.value; return; }
        if (!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size > 2*1024*1024) {
            logoFile.value = ''; message.textContent = 'Choose a PNG, JPG or WebP logo smaller than 2 MB.';
            document.getElementById('owner-logo-preview').src = state.fields.BRAND_LOGO_URL.value; return;
        }
        previewUrl = URL.createObjectURL(file);
        document.getElementById('owner-logo-preview').src = previewUrl;
        document.getElementById('logo-selection').textContent = file.name + ' selected. Save changes to apply.';
    });
    document.getElementById('firebase-import').addEventListener('change', async event => {
        const picker = event.currentTarget;
        const file = picker.files[0];
        if (!file) return;
        const generation = ++importGeneration;
        try {
            if (file.size > 20000) throw Error('Choose a service-account JSON file smaller than 20 KB.');
            const text = await file.text();
            if (generation !== importGeneration || !state) return;
            const data = JSON.parse(text);
            if (!data || data.type !== 'service_account' || typeof data.project_id !== 'string' || typeof data.client_email !== 'string' || typeof data.private_key !== 'string') throw Error('Choose a private service-account JSON, not google-services.json.');
            if (state.fields.FCM_SERVICE_ACCOUNT_JSON.locked) throw Error('Firebase credentials are managed by your hosting environment.');
            document.getElementById('FCM_SERVICE_ACCOUNT_JSON-clear').checked = false;
            const input = document.getElementById('FCM_SERVICE_ACCOUNT_JSON'); input.disabled = false; input.value = text;
            document.getElementById('firebase-import-status').textContent = `Project ${data.project_id} imported. Not saved yet.`;
            syncDraft();
            message.textContent = 'Service account imported. Save changes to apply.';
        } catch (error) { if (generation === importGeneration) message.textContent = error instanceof SyntaxError ? 'Choose a valid JSON file exported from Firebase.' : error.message; }
        finally { if (generation === importGeneration) picker.value = ''; }
    });
    generate.addEventListener('click', async () => {
        if (busy || !state) return;
        const password = document.getElementById('owner-password');
        if (!password.value) { document.getElementById('push-key-dialog').showModal(); document.getElementById('push-key-password').focus(); return; }
        busy = true;
        form.inert = true; form.setAttribute('aria-busy','true');
        generate.disabled = true;
        save.disabled = true;
        message.textContent = 'Generating and saving web push keys...';
        try {
            const response = await fetch('/api/owner_settings.php', { method:'POST', credentials:'same-origin', signal:AbortSignal.timeout(15000),
                headers:{'Content-Type':'application/json','X-CSRF-Token':state.csrf}, body:JSON.stringify({ action:'generate_web_push', settings:{}, revision:state.revision, password:password.value }) });
            const data = await response.json();
            if (!response.ok || data.status !== 'success') throw Error(data.message || 'Key generation failed.');
            state.revision = data.revision;
            const savedValues = {VAPID_PUBLIC_KEY:data.web_push.public_key,VAPID_PRIVATE_KEY:'',VAPID_SUBJECT:data.web_push.contact};
            for (const [key,value] of Object.entries(savedValues)) {
                const input = document.getElementById(key);
                const contactDraft = key === 'VAPID_SUBJECT' && input.value !== state.fields[key].value ? input.value : null;
                state.fields[key] = {...state.fields[key],value,configured:key==='VAPID_PRIVATE_KEY' || value!==''};
                input.closest('.field').replaceWith(field(key, state.fields[key]));
                if (contactDraft !== null) document.getElementById(key).value = contactDraft;
            }
            syncDraft();
            generate.textContent = 'Browser keys created';
            message.textContent = 'Browser keys saved. Switch browser push on, save changes, then set up its worker and test.';
        } catch (error) { message.textContent = error.message; generate.disabled = false; }
        finally { password.value = ''; save.disabled = false; busy = false; form.inert = false; form.removeAttribute('aria-busy'); }
    });
    const keyDialog = document.getElementById('push-key-dialog');
    document.getElementById('push-key-form').addEventListener('submit',event=>{
        event.preventDefault();
        if (busy || !state) return;
        document.getElementById('owner-password').value = document.getElementById('push-key-password').value;
        keyDialog.close(); generate.click();
    });
    document.getElementById('push-key-cancel').addEventListener('click',()=>keyDialog.close());
    keyDialog.addEventListener('close',()=>{ document.getElementById('push-key-password').value = ''; });
    const readinessMessage = document.getElementById('readiness-message');
    const checkButton = document.getElementById('owner-check-setup');
    async function checkSetup() {
        if (checkButton.disabled) return;
        checkButton.disabled = true; readinessMessage.textContent = 'Checking saved setup...';
        try {
            const response = await fetch('/api/owner_readiness.php', {credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(15000)});
            const data = await response.json();
            if (!response.ok || data.status !== 'success') throw Error(data.message || 'Setup checks are unavailable.');
            const list = document.createElement('ul'); list.className = 'readiness-list';
            const entries = [...data.checks, ...Object.entries(data.integrations).map(([key,value]) => ({label:{otp:'OTP verification',firebase:'Android push',web_push:'Browser push'}[key],...value}))];
            for (const entry of entries) {
                const item = document.createElement('li'); const label = document.createElement('strong'); label.textContent = entry.label;
                const status = document.createElement('span'); status.className = 'status'; status.dataset.state = entry.state; status.textContent = {ready:'Ready',attention:'Needs attention',disabled:'Disabled',configured:'Configured'}[entry.state];
                const detail = document.createElement('small'); detail.textContent = entry.detail; item.append(label,status,detail); list.append(item);
            }
            document.getElementById('owner-readiness').replaceChildren(list);
            const cron = document.getElementById('owner-cron'); cron.replaceChildren();
            for (const [channel,command] of Object.entries(data.cron_commands)) {
                const integration = channel === 'android' ? 'firebase' : 'web_push';
                if (data.integrations[integration].state === 'disabled') continue;
                const label = document.createElement('p'); label.textContent = channel === 'android' ? 'Android push worker' : 'Browser push worker';
                const code = document.createElement('code'); code.textContent = command || 'Worker script missing'; cron.append(label,code);
                const copy = document.createElement('button'); copy.type = 'button'; copy.className = 'secondary copy-command'; copy.textContent = 'Copy command'; copy.disabled = !command;
                copy.addEventListener('click',async()=>{
                    try { await navigator.clipboard.writeText(command); copy.textContent = 'Copied'; }
                    catch { readinessMessage.textContent = 'Copy unavailable. Select the command text and copy it manually.'; }
                });
                cron.append(copy);
            }
            if (!cron.children.length) { const note = document.createElement('p'); note.textContent = 'Device push is off. No notification cron jobs are needed for in-app alerts.'; cron.append(note); }
            const queue = document.getElementById('owner-queue-details'); queue.replaceChildren();
            const rows = document.createElement('ul'); rows.className = 'queue-summary';
            for (const [channel,counts] of Object.entries(data.queues)) for (const [status,count] of Object.entries(counts)) {
                const item = document.createElement('li'); item.textContent = `${channel === 'android' ? 'Android' : 'Browser'} · ${status.replaceAll('_',' ')}: ${count}`; rows.append(item);
            }
            if (rows.children.length) queue.append(rows); else queue.textContent = 'No notification jobs yet.';
            readinessMessage.textContent = `Registered devices: ${data.devices.android} Android, ${data.devices.browser} browser. Confirm test delivery on the device itself.`;
        } catch (error) { readinessMessage.textContent = error.message; }
        finally { checkButton.disabled = false; }
    }
    checkButton.addEventListener('click', checkSetup);
    document.getElementById('owner-test-form').addEventListener('submit', async event => {
        event.preventDefault();
        if (busy || !state) return;
        const output = document.getElementById('owner-test-message'); const button = document.getElementById('owner-test-send'); const password = document.getElementById('test-password');
        const channels = ['android','browser'].filter(channel => document.getElementById(`test-${channel}`).checked);
        if (!channels.length) { output.textContent = 'Select at least one notification channel.'; return; }
        busy = true; button.disabled = true; output.textContent = 'Queuing private test...';
        try {
            const response = await fetch('/api/owner_settings.php', {method:'POST',credentials:'same-origin',signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/json','X-CSRF-Token':state.csrf},body:JSON.stringify({action:'queue_notification_test',settings:{},revision:state.revision,password:password.value,recipient:document.getElementById('test-recipient').value,channels})});
            const data = await response.json();
            if (!response.ok || data.status !== 'success') throw Error(data.message || 'Notification test could not be queued.');
            output.textContent = data.message;
        } catch (error) { output.textContent = error.message; }
        finally { busy = false; button.disabled = false; password.value = ''; }
    });
    load();
})();
