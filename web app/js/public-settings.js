(() => {
    let snapshot, pending, etag, loadedAt = 0, generation = 0;
    window.invalidatePublicSettings = () => { loadedAt = 0; generation++; };
    window.getPublicSettings = () => {
        if (pending) return pending;
        if (snapshot && Date.now()-loadedAt<15000) return Promise.resolve(snapshot);
        const requestedGeneration = generation;
        pending = fetch('/api/public_settings.php', {cache:'no-cache', credentials:'omit', signal:AbortSignal.timeout(12000),headers:etag?{'If-None-Match':etag}:{}})
            .then(async response => {
                let data;
                if (response.status===304 && snapshot) data=snapshot;
                else {
                    data=await response.json();
                    if (!response.ok || data.status!=='success' || !data.promotions || !data.rates || !data.rules || !data.banner) throw Error('Display settings are unavailable. Please retry.');
                    etag=response.headers.get('ETag')||'';
                }
                snapshot=data;
                loadedAt=requestedGeneration===generation?Date.now():0;
                window.dispatchEvent(new CustomEvent('public-settings-updated',{detail:data}));
                return data;
            }).finally(()=>{pending=null;});
        return pending;
    };
    window.addEventListener('storage',event=>{if(['matka_game_rates','matka_terms_rules','matka_promotions_settings','matka_apk_banner'].includes(event.key))window.invalidatePublicSettings();});
    window.addEventListener('online',window.invalidatePublicSettings);
    document.addEventListener('DOMContentLoaded',()=>{
        const notices=document.querySelectorAll('[data-service-status-notice]');
        const render=data=>{
            const paused=Boolean(data?.availability?.paused);
            notices.forEach(notice=>{notice.hidden=!paused;notice.textContent=paused?'Activity paused: '+data.availability.message:'';});
        };
        window.addEventListener('public-settings-updated',event=>render(event.detail));
        if(snapshot)render(snapshot);
    });
})();
