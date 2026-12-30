document.addEventListener('DOMContentLoaded', () => {
    const pending = new Set(); let frame = 0;
    const label = table => {
        const headings = [...table.querySelectorAll('thead th')].map(th => th.textContent.trim());
        table.querySelectorAll('tbody tr').forEach(row => {
            if (row.cells.length !== headings.length) return;
            [...row.cells].forEach((cell, i) => { if (cell.dataset.label !== headings[i]) cell.dataset.label = headings[i]; });
        });
    };
    document.querySelectorAll('#users table,#markets table,#deposits-withdrawals table,#bids table').forEach(table => {
        table.classList.add('responsive-records'); label(table);
        new MutationObserver(() => {
            pending.add(table);
            if (!frame) frame = requestAnimationFrame(() => { pending.forEach(label); pending.clear(); frame = 0; });
        }).observe(table.querySelector('tbody'), { childList: true, subtree: true });
    });
});
