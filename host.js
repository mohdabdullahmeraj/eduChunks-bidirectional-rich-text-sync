const iframeA = document.getElementById('frame-a');
const iframeB = document.getElementById('frame-b');
const syncIndicator = document.getElementById('sync-indicator');
const logEntries = document.getElementById('log-entries');
const logEmptyState = document.getElementById('log-empty');
const clearLogBtn = document.getElementById('clear-log');
const logCountBadge = document.getElementById('log-count');

let syncTimer = null;
let eventCount = 0;

// Validate origin to ensure messages are from our domain
function isOriginAllowed(origin) {
    if (window.location.protocol === 'file:') return true;
    return origin === window.location.origin;
}

// Listen for sync messages from the editors
window.addEventListener('message', (event) => {
    if (!isOriginAllowed(event.origin)) {
        console.warn('[Host] Rejected message from untrusted origin:', event.origin);
        return;
    }

    if (!event.data || event.data.type !== 'FORMAT_SYNC') return;

    let sourceLabel, targetLabel;

    // Relay message to the other iframe
    if (event.source === iframeA.contentWindow) {
        iframeB.contentWindow.postMessage(event.data, '*');
        sourceLabel = 'Editor A';
        targetLabel = 'Editor B';
    } else if (event.source === iframeB.contentWindow) {
        iframeA.contentWindow.postMessage(event.data, '*');
        sourceLabel = 'Editor B';
        targetLabel = 'Editor A';
    } else {
        return;
    }

    flashSyncIndicator();
    addLogEntry(sourceLabel, targetLabel, event.data);
});

// Flash the sync icon in the middle of the screen
function flashSyncIndicator() {
    syncIndicator.classList.add('active');
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
        syncIndicator.classList.remove('active');
    }, 800);
}

// Escape HTML so it shows up as text in the action log
function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

// Append a new sync event to the action log
function addLogEntry(source, target, data) {
    if (logEmptyState) logEmptyState.style.display = 'none';

    eventCount++;
    logCountBadge.textContent = eventCount;

    const entry = document.createElement('div');
    entry.className = 'log-entry';

    const now = new Date();
    const time = now.toLocaleTimeString('en-US', { hour12: false })
        + '.' + String(now.getMilliseconds()).padStart(3, '0');

    const preview = data.html.length > 80
        ? data.html.substring(0, 80) + '…'
        : data.html;

    entry.innerHTML = `
        <span class="log-time">${time}</span>
        <span class="log-direction">${source} → ${target}</span>
        <span class="log-action log-action--${data.action}">${data.action}</span>
        <span class="log-preview">${escapeHtml(preview)}</span>
    `;

    logEntries.appendChild(entry);
    logEntries.scrollTop = logEntries.scrollHeight;

    requestAnimationFrame(() => entry.classList.add('show'));
}

// Clear the action log
clearLogBtn.addEventListener('click', () => {
    logEntries.innerHTML = '';
    eventCount = 0;
    logCountBadge.textContent = '0';

    const empty = document.createElement('div');
    empty.className = 'log-empty';
    empty.id = 'log-empty';
    empty.textContent = 'Waiting for sync events…';
    logEntries.appendChild(empty);
});
