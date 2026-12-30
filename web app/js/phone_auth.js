// Loaded only when signup or password recovery needs phone verification.
let verifiedToken = '';
let activeMobile = '';
let verifiedAt = 0;
let configPromise;
let sdkPromise;
let initPromise;
let busy = false;
let generation = 0;
let sentAt = 0;
let retries = 0;
const unavailable = () => new Error('Phone verification is unavailable. Please retry.');

function normalizePhone(value) {
    const match = String(value || '').trim().match(/^(?:\+?91)?([6-9][0-9]{9})$/);
    if (!match) throw new Error('Enter a valid Indian mobile number.');
    return match[1];
}

async function fetchConfig() {
    if (configPromise) return configPromise;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    return configPromise = fetch('/api/auth.php?action=msg91_config', {
        cache: 'no-store', credentials: 'same-origin', signal: controller.signal
    }).then(async response => {
        const data = await response.json();
        if (!response.ok || !data.success || !data.widgetId || !data.tokenAuth) throw new Error(data.message || 'Phone verification is unavailable. Please retry.');
        return data;
    }).catch(error => { configPromise = null; throw error.name === 'AbortError' || error instanceof TypeError ? unavailable() : error; }).finally(() => clearTimeout(timer));
}

let activeReqId = '';

function extractToken(data) {
    if (!data) return '';
    if (typeof data === 'string' && data.length >= 10 && !/\s/.test(data)) return data.trim();
    if (typeof data === 'object') {
        for (const key of ['token', 'accessToken', 'access_token', 'access-token', 'jwt', 'data']) {
            const val = data[key];
            if (typeof val === 'string' && val.length >= 10 && !/\s/.test(val)) return val.trim();
        }
        if (typeof data.message === 'string' && data.message.length >= 10 && !/\s/.test(data.message)) {
            return data.message.trim();
        }
    }
    return '';
}

function extractReqId(data) {
    if (!data) return '';
    if (typeof data === 'string' && data.length > 5 && !/\s/.test(data)) return data.trim();
    if (typeof data === 'object') {
        for (const k of ['reqId', 'requestId', 'request_id', 'req_id', 'referenceId', 'reference_id']) {
            if (typeof data[k] === 'string' && data[k].trim()) return data[k].trim();
        }
        if (data.data && typeof data.data === 'object') {
            for (const k of ['reqId', 'requestId', 'request_id', 'req_id']) {
                if (typeof data.data[k] === 'string' && data.data[k].trim()) return data.data[k].trim();
            }
        }
        if (typeof data.message === 'string' && data.message.length > 5 && !/\s/.test(data.message)) {
            return data.message.trim();
        }
        if (typeof data.data === 'string' && data.data.length > 5 && !/\s/.test(data.data)) {
            return data.data.trim();
        }
    }
    return '';
}

function loadSDK() {
    if (typeof window.initSendOTP === 'function') return Promise.resolve();
    return sdkPromise ||= new Promise((resolve, reject) => {
        const existing = document.querySelector('script[src*="otp-provider.js"]');
        if (existing) {
            if (typeof window.initSendOTP === 'function') return resolve();
            existing.addEventListener('load', () => resolve());
            existing.addEventListener('error', () => reject(unavailable()));
            return;
        }
        const script = document.createElement('script');
        script.src = 'https://verify.msg91.com/otp-provider.js';
        script.async = true;
        const timer = setTimeout(fail, 15000);
        function fail() { clearTimeout(timer); script.remove(); reject(unavailable()); }
        script.onerror = fail;
        script.onload = () => {
            clearTimeout(timer);
            if (typeof window.initSendOTP !== 'function') return fail();
            resolve();
        };
        document.head.appendChild(script);
    }).catch(error => { sdkPromise = null; throw error; });
}

async function initialize() {
    return initPromise ||= (async () => {
        const config = await fetchConfig();
        await loadSDK();
        // Mandatory success and failure callbacks required by MSG91 otp-provider.js
        if (typeof window.initSendOTP === 'function') {
            try {
                window.initSendOTP({
                    widgetId: config.widgetId,
                    tokenAuth: config.tokenAuth,
                    exposeMethods: true,
                    success: (data) => {
                        const token = extractToken(data);
                        if (token) {
                            verifiedToken = token;
                            verifiedAt = Date.now();
                        }
                    },
                    failure: (error) => {
                        console.warn('MSG91 OTP Provider failure:', error);
                    }
                });
            } catch (err) {
                console.error('MSG91 initSendOTP error:', err);
            }
        }
        const deadline = Date.now() + 10000;
        while (typeof window.sendOtp !== 'function' || typeof window.verifyOtp !== 'function'
            || typeof window.retryOtp !== 'function') {
            if (Date.now() >= deadline) throw unavailable();
            await new Promise(resolve => setTimeout(resolve, 50));
        }
    })().catch(error => { initPromise = null; throw error; });
}

function callSDK(method, value, extraArg) {
    return new Promise((resolve, reject) => {
        let settled = false;
        const timer = setTimeout(() => finish(false), 45000);
        function finish(ok, data) {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            if (!ok || data?.type === 'error' || data?.status === 'error' || data?.hasError === true) {
                const defaultMsg = method === 'verifyOtp' ? 'Invalid or expired code. Please retry.' : 'Could not send the code. Please retry.';
                const rawMsg = typeof data?.message === 'string' ? data.message : (typeof data === 'string' ? data : '');
                const errMsg = (rawMsg && !rawMsg.includes('sensitive') && !rawMsg.includes('fetching records') && !rawMsg.includes('reqId')) ? rawMsg : defaultMsg;
                reject(new Error(errMsg));
            } else {
                resolve(data);
            }
        }
        try {
            if (method === 'verifyOtp') {
                window.verifyOtp(
                    value,
                    data => finish(true, data),
                    error => finish(false, error),
                    extraArg || null
                );
            } else if (method === 'retryOtp') {
                window.retryOtp(
                    value,
                    data => finish(true, data),
                    error => finish(false, error),
                    extraArg || null
                );
            } else {
                window[method](
                    value,
                    data => finish(true, data),
                    error => finish(false, error)
                );
            }
        } catch (err) {
            finish(false, err);
        }
    });
}

async function exclusive(operation) {
    if (busy) throw new Error('Please wait for verification.');
    busy = true;
    try { return await operation(); } finally { busy = false; }
}

export async function sendCode(mobile) {
    const phone = normalizePhone(mobile);
    return exclusive(async () => {
        verifiedToken = '';
        activeReqId = '';
        const version = ++generation;
        await initialize();
        const response = await callSDK('sendOtp', '91' + phone);
        if (version !== generation) throw new Error('Verification cancelled. Please retry.');
        activeMobile = phone;
        activeReqId = extractReqId(response);
        sentAt = Date.now();
        retries = 0;
        return response;
    });
}

export async function resendCode(mobile) {
    const phone = normalizePhone(mobile);
    if (phone !== activeMobile || !sentAt) throw new Error('Request a code for this number first.');
    if (Date.now() - sentAt < 10000) throw new Error('Wait 10 seconds before resending.');
    if (retries >= 2) throw new Error('Resend limit reached. Please try again later.');
    return exclusive(async () => {
        verifiedToken = '';
        const response = await callSDK('retryOtp', '11', activeReqId);
        activeReqId = extractReqId(response) || activeReqId;
        retries++;
        sentAt = Date.now();
        return response;
    });
}

export async function confirmCode(code, mobile = '') {
    const phone = normalizePhone(mobile || activeMobile);
    const otp = String(code || '').trim();
    if (!/^[0-9]{4}$/.test(otp)) throw new Error('Enter the 4-digit code.');
    if (phone !== activeMobile || !sentAt) throw new Error('Request a code for this number first.');
    return exclusive(async () => {
        verifiedToken = '';
        const version = generation;
        const response = await callSDK('verifyOtp', otp, activeReqId);
        const token = verifiedToken || extractToken(response);
        if (version !== generation || !token || token.length < 10) throw unavailable();
        verifiedToken = token;
        verifiedAt = Date.now();
        return verifiedToken;
    });
}

export function getVerifiedToken() {
    return Date.now() - verifiedAt <= 300000 ? verifiedToken : '';
}
export async function clearProof() {
    generation++;
    verifiedToken = '';
    activeMobile = '';
    activeReqId = '';
    verifiedAt = sentAt = retries = 0;
}
export function preload() {
    return initialize().catch(() => {});
}
