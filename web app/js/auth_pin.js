// Keep one native input for password managers, paste, and existing form handlers.
for (const id of ['loginPasswordInput', 'signupPasswordInput']) {
    const input = document.getElementById(id);
    if (!input) continue;
    const wrap = input.parentElement;
    wrap.classList.add('auth-pin-field');
    const boxes = document.createElement('span');
    boxes.className = 'auth-pin-boxes';
    boxes.setAttribute('aria-hidden', 'true');
    boxes.innerHTML = '<span></span>'.repeat(4);
    wrap.insertBefore(boxes, input);
    const render = () => {
        [...boxes.children].forEach((box, index) => {
            box.textContent = input.value[index] ? (input.type === 'password' ? '●' : input.value[index]) : '';
            box.classList.toggle('is-current', document.activeElement === input && index === Math.min(input.selectionStart ?? input.value.length, 3));
        });
    };
    input.addEventListener('input', () => { input.value = input.value.replace(/\D/g, '').slice(0, 4); render(); });
    for (const event of ['change', 'focus', 'blur', 'keyup', 'click', 'select']) input.addEventListener(event, render);
    input.form?.addEventListener('reset', () => setTimeout(render, 0));
    new MutationObserver(render).observe(input, {attributes: true, attributeFilter: ['type']});
    render();
}
