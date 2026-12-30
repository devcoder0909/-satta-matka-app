document.addEventListener('DOMContentLoaded', () => {
    let feed=null, owner=null, lastSeen=null, pending=null;
    const supported=()=>window.isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    const nativeAndroid=()=>Boolean(window.AndroidNotification || window.NativeNotification || window.Android || window.AndroidBridge);
    function openNotificationDestination(item) {
        const win=item?.kind==='win';
        if(typeof window.navigateAppPage==='function') window.navigateAppPage(win?'wallet':'home');
        else location.assign(win?'/?page=wallet':'/dashboard');
    }

    
    function playResultAlertChime() {
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            const ctx = new AudioCtx();
            if (ctx.state === 'suspended') ctx.resume().catch(()=>{});
            const playTone = (freq, start, duration) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
                gain.gain.setValueAtTime(0.25, ctx.currentTime + start);
                gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + duration);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(ctx.currentTime + start);
                osc.stop(ctx.currentTime + start + duration);
            };
            playTone(523.25, 0, 0.12);
            playTone(659.25, 0.10, 0.12);
            playTone(783.99, 0.20, 0.30);
            setTimeout(()=>{ctx.close().catch(()=>{});},1000);
        } catch (e) {}
    }

    function triggerResultVibration() {
        try {
            if ('vibrate' in navigator) navigator.vibrate([250, 100, 250, 100, 400]);
        } catch (e) {}
    }

    function triggerDeviceAlert(item) {
        // FCM owns Android system alerts; polling must not produce a second one.
        if(nativeAndroid()) return;
        const title=item.title, message=item.message || item.result;
        playResultAlertChime();
        triggerResultVibration();
        try {
            if ('Notification' in window && Notification.permission === 'granted') {
                const notification=new Notification(title, { body: message, icon: '/assets/owner-logo.svg', badge: '/assets/owner-logo.svg', tag: 'result-'+item.id });
                notification.onclick=()=>{notification.close();window.focus();openNotificationDestination(item);};
            }
        } catch (e) {}
    }

    function showResultPopupBanner(result) {
        if (!result) return;
        document.querySelectorAll('.result-alert-floating-banner').forEach(el => el.remove());
        const banner = document.createElement('div');
        banner.className = 'result-alert-floating-banner';
        banner.innerHTML = `
            <button type="button" class="banner-open banner-text" aria-label="Open new market result notification">
                <div class="banner-eyebrow"><i class="fa-solid fa-bullhorn"></i> New Market Result</div>
                <div class="banner-title"></div>
                <div class="banner-digits"></div>
            </button>
            <button type="button" class="banner-close" aria-label="Close alert"><i class="fa-solid fa-xmark"></i></button>
        `;
        banner.querySelector('.banner-title').textContent = String(result.title || 'Market result');
        banner.querySelector('.banner-digits').textContent = String(result.kind === 'win' ? result.result + ' points won' : result.result || '');
        if(result.kind==='win') banner.querySelector('.banner-eyebrow').textContent='Wallet credited';
        if(result.kind==='test') { banner.querySelector('.banner-eyebrow').textContent='Notification test'; banner.querySelector('.banner-digits').textContent=result.message || 'Test notification received.'; }
        banner.querySelector('.banner-close').onclick = () => banner.remove();
        banner.querySelector('.banner-open').onclick = () => { banner.remove(); openNotificationDestination(result); };
        document.body.appendChild(banner);
        setTimeout(() => { if (banner.isConnected) banner.remove(); }, 12000);
    }

    const api=async (body,after)=>{
        const url='/api/notifications.php'+(after===undefined?'':'?after='+encodeURIComponent(after));
        const response=await fetch(url,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(15000),...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
        const data=await response.json();if(!response.ok || data.status!=='success')throw Error(data.message || 'Unable to load notifications.');return data;
    };
    function badge(count) {
        document.querySelectorAll('.notify-dot').forEach(el=>{el.hidden=!count;el.textContent=count>99?'99+':String(count);el.classList.add('result-unread');});
        document.querySelectorAll('#headerNotifyBtn,#pageNotifyBtn').forEach(el=>el.setAttribute('aria-label',count?`Notifications, ${count} unread results`:'Notifications'));
    }
    const topbar=document.querySelector('.page-topbar');
    if(topbar){const button=document.createElement('button');button.id='pageNotifyBtn';button.type='button';button.innerHTML='<i class="fa-regular fa-bell" aria-hidden="true"></i><span class="notify-dot" hidden></span>';button.onclick=()=>window.navigateAppPage('notifications');topbar.append(button);}
    async function refresh() {
        const user=window.appState?.user?.mobile;
        if(!user){owner=null;feed=null;lastSeen=null;badge(0);return null;}
        if(owner!==user){owner=user;feed=null;lastSeen=null;}
        if(pending)return pending;
        pending=api(null,feed?.latest_id).then(data=>{
            if(window.appState?.user?.mobile!==user)return null;
            if (data.unchanged && feed) data={...feed,...data,items:feed.items};
            feed=data;badge(data.unread);
            const latest=Number(data.latest_id);
            if(lastSeen!==null && latest>lastSeen && !document.hidden){
                const fresh=data.items.filter(item=>Number(item.id)>lastSeen);
                const result=fresh.find(item=>item.kind==='win') || fresh[0] || data.items[0];
                window.uiNotice?.(`${result.title}: ${result.kind==='test'?result.message:result.result}`, 'success');
                triggerDeviceAlert(result);
                showResultPopupBanner(result);
            }
            lastSeen=latest;return data;
        }).finally(()=>pending=null);
        return pending;
    }
    async function togglePush(button,status) {
        button.disabled=true;
        try {
            if(!supported())throw Error('For iPhone, add this app to your Home Screen and open it there. Other devices need a browser that supports notifications.');
            if(!feed?.push_enabled)throw Error('Device alerts are not available yet. Results still appear here.');
            // Permission must be requested from this explicit user gesture.
            const permission=await Notification.requestPermission();
            if(permission!=='granted')throw Error('Notifications are blocked. You can change permission in your browser or device settings.');
            const registration=await navigator.serviceWorker.register('/sw.js');
            await navigator.serviceWorker.ready;
            let subscription=await registration.pushManager.getSubscription();
            if(button.dataset.enabled==='true' && subscription){
                await api({action:'unsubscribe',subscription:subscription.toJSON()});
                await subscription.unsubscribe();button.dataset.enabled='false';button.textContent='Enable device alerts';status.textContent='Device alerts are off. In-app results remain available.';
            }else{
                const key=feed.public_key.replace(/-/g,'+').replace(/_/g,'/');
                subscription ||= await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:Uint8Array.from(atob(key+'='.repeat((4-key.length%4)%4)),c=>c.charCodeAt(0))});
                try{await api({action:'subscribe',subscription:subscription.toJSON()});}catch(error){await subscription.unsubscribe();throw error;}
                button.dataset.enabled='true';button.textContent='Disable device alerts';status.textContent='Device alerts are enabled for published results.';
            }
        }catch(error){status.textContent=error.message;}finally{button.disabled=false;}
    }
    window.fetchAndRenderAnnouncements=async()=>{
        const container=document.getElementById('announcementsModalBody');if(!container)return;
        container.replaceChildren();container.setAttribute('aria-busy','true');
        try {
            const data=await refresh();
            if(!data){container.textContent='Sign in to view result notifications.';return;}
            if(!nativeAndroid() && supported() && data.push_enabled) {
                const settings=document.createElement('section');settings.className='notification-settings';
                const title=document.createElement('strong');title.textContent='Device notifications';
                const status=document.createElement('p');status.setAttribute('role','status');
                status.textContent='Get result alerts when this browser is in the background.';
                const button=document.createElement('button');button.className='form-btn';button.type='button';
                button.textContent='Enable device alerts';button.onclick=()=>togglePush(button,status);
                settings.append(title,status,button);container.append(settings);
                if(Notification.permission==='granted')navigator.serviceWorker.getRegistration('/').then(r=>r?.pushManager.getSubscription()).then(s=>{if(s){button.dataset.enabled='true';button.textContent='Disable device alerts';}}).catch(()=>{});
            }
            const list=document.createElement('div');list.className='result-notification-list';
            if(!data.items.length){const empty=document.createElement('p');empty.textContent='No results published yet. New results will appear here.';list.append(empty);}
            for(const item of data.items){
                const article=document.createElement('article');article.className='result-notification'+(item.kind==='win'?' notification-win':'');
                const heading=document.createElement('h3');heading.textContent=item.title;
                const result=document.createElement('strong');result.className='notification-result';result.textContent=item.kind==='win'?item.result+' points':item.kind==='test'?'Test notification':item.result;
                const time=document.createElement('time');time.dateTime=new Date(Number(item.created_at)*1000).toISOString();time.textContent=new Date(Number(item.created_at)*1000).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'})+' IST';
                const date=document.createElement('p');date.textContent=['win','test'].includes(item.kind)?item.message:'Result date: '+item.result_date;
                article.append(heading,result,date,time);list.append(article);
            }
            container.append(list);
            // Read only the snapshot actually rendered, never a newer unseen event.
            if(!document.hidden && document.getElementById('notificationsModalOverlay').classList.contains('active')){await api({action:'read',last_id:data.latest_id});badge(0);}
            try{
                const response=await fetch('/api/announcements.php',{cache:'no-store',signal:AbortSignal.timeout(10000)});const news=await response.json();
                for(const item of news.announcements||[]){const article=document.createElement('article');article.className='ui-announcement';const h=document.createElement('h3');h.textContent=item.title;const p=document.createElement('p');p.textContent=item.message;article.append(h,p);container.append(article);}
            }catch{/* Result notifications remain available if announcements fail. */}
        }catch(error){
            container.replaceChildren();
            const state=document.createElement('div');state.className='notifications-error-state';state.setAttribute('role','alert');
            const icon=document.createElement('span');icon.className='notifications-error-icon';icon.innerHTML='<i class="fa-regular fa-bell" aria-hidden="true"></i>';
            const heading=document.createElement('strong');heading.textContent='Notifications unavailable';
            const detail=document.createElement('p');detail.textContent=error.message || 'Check your connection and try again.';
            const retry=document.createElement('button');retry.type='button';retry.className='form-btn';retry.textContent='Try again';retry.onclick=window.fetchAndRenderAnnouncements;
            state.append(icon,heading,detail,retry);container.append(state);
        }
        finally{container.removeAttribute('aria-busy');}
    };
    const poll=()=>{if(!document.hidden && !document.querySelector('.mpin-unlock-page[open]'))refresh().catch(()=>{});};
    setInterval(poll,15000);window.addEventListener('focus',poll);window.addEventListener('online',poll);document.addEventListener('visibilitychange',poll);window.addEventListener('app-session-ready',poll);
    navigator.serviceWorker?.addEventListener('message',event=>{if(event.data?.type==='RESULT_NOTIFICATION')poll();});
    badge(0);poll();
});
