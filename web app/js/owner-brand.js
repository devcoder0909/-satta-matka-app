(() => {
    fetch('/api/public_config.php', { cache: 'no-store', credentials: 'same-origin', signal: AbortSignal.timeout(10000) })
        .then(response => { if (!response.ok) throw Error('Brand unavailable'); return response.json(); })
        .then(config => {
            if (typeof config.brand_name !== 'string' || !config.brand_name) return;
            window.ownerBrandName = config.brand_name;
            document.querySelectorAll('.brand-title,.sidebar-brand-title,[data-owner-brand]').forEach(element => { element.textContent = config.brand_name; });
            document.querySelectorAll('.dep-brand-carlo').forEach(element => { element.textContent = config.brand_name; });
            document.querySelectorAll('.dep-brand-567').forEach(element => { element.textContent = ''; });
            const loginTitle = document.querySelector('#adminLoginGateOverlay h2');
            if (loginTitle) loginTitle.textContent = config.brand_name;
            document.title = document.title.replace(/carlo\s*567|MatkaBooking|Your Business/gi, () => config.brand_name);
            if (/^#[0-9a-f]{6}$/i.test(config.brand_color)) {
                for (const key of ['--ui-red', '--admin-red', '--owner-accent']) document.documentElement.style.setProperty(key, config.brand_color);
                document.querySelector('meta[name="theme-color"]')?.setAttribute('content', config.brand_color);
            }
            if (/^\/(?!\/)[a-z0-9/_\-.]+\.(png|jpg|jpeg|webp|svg)$/i.test(config.logo_url)) {
                document.querySelectorAll('.brand-img,.auth-brand-logo,.dep-gateway-logo,.sidebar-brand img,#adminLoginGateOverlay img').forEach(image => { image.src = config.logo_url; image.alt = config.brand_name; });
            }
        }).catch(() => { /* The public shell remains usable if configuration is temporarily unavailable. */ });
})();
