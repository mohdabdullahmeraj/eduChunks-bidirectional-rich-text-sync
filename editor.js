const editor = document.getElementById('editor');
const syncBadge = document.getElementById('sync-badge');
const toolbarBtns = document.querySelectorAll('.toolbar-btn');

let isReceiving = false; // Prevents infinite loops when receiving a sync
let isUndoRedoing = false;
let syncBadgeTimer = null;
let syncFlashTimer = null;

// Undo stack setup
const MAX_UNDO = 50;
let undoStack = [];
let redoStack = [];
let undoDebounceTimer = null;

// Validate origin for security
function isOriginAllowed(origin) {
    if (window.location.protocol === 'file:') return true;
    return origin === window.location.origin;
}

// Get the current cursor position as a character offset
function getCaretOffset() {
    const sel = window.getSelection();
    if (!sel.rangeCount || !editor.contains(sel.anchorNode)) return -1;

    const range = sel.getRangeAt(0);
    const preRange = range.cloneRange();
    preRange.selectNodeContents(editor);
    preRange.setEnd(range.startContainer, range.startOffset);
    return preRange.toString().length;
}

// Restore the cursor position using the saved offset
function setCaretOffset(offset) {
    if (offset < 0) return;

    const sel = window.getSelection();
    const range = document.createRange();
    let current = 0;

    const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);

    while (walker.nextNode()) {
        const node = walker.currentNode;
        const len = node.textContent.length;

        if (current + len >= offset) {
            range.setStart(node, Math.min(offset - current, len));
            range.collapse(true);
            sel.removeAllRanges();
            sel.addRange(range);
            return;
        }
        current += len;
    }

    range.selectNodeContents(editor);
    range.collapse(false);
    sel.removeAllRanges();
    sel.addRange(range);
}

// Save current editor state to the undo stack
function saveUndoState() {
    if (isReceiving || isUndoRedoing) return;

    const html = editor.innerHTML;
    if (undoStack.length > 0 && undoStack[undoStack.length - 1] === html) return;

    undoStack.push(html);
    if (undoStack.length > MAX_UNDO) undoStack.shift();

    redoStack = [];
}

// Debounce save for continuous typing
function scheduleSaveUndo() {
    clearTimeout(undoDebounceTimer);
    undoDebounceTimer = setTimeout(saveUndoState, 400);
}

// Trigger undo action
function performUndo() {
    clearTimeout(undoDebounceTimer);
    saveUndoState();

    if (undoStack.length <= 1) return;

    isUndoRedoing = true;
    redoStack.push(undoStack.pop());

    const prev = undoStack[undoStack.length - 1];
    const caretPos = getCaretOffset();
    editor.innerHTML = prev;
    setCaretOffset(caretPos);

    isUndoRedoing = false;
    broadcastSync('undo');
    updateToolbarState();
}

// Trigger redo action
function performRedo() {
    if (redoStack.length === 0) return;

    isUndoRedoing = true;
    const next = redoStack.pop();
    undoStack.push(next);

    const caretPos = getCaretOffset();
    editor.innerHTML = next;
    setCaretOffset(caretPos);

    isUndoRedoing = false;
    broadcastSync('redo');
    updateToolbarState();
}

// Apply formatting (bold, italic, etc.)
function applyFormat(command) {
    saveUndoState();
    document.execCommand(command, false, null);
    editor.focus();
    saveUndoState();
    updateToolbarState();
    broadcastSync(command);
}

// Send current editor state to the host
function broadcastSync(action) {
    if (isReceiving) return; // Prevent re-broadcasting incoming changes

    window.parent.postMessage({
        type: 'FORMAT_SYNC',
        action: action,
        html: editor.innerHTML
    }, '*');
}

// Toolbar click listeners
toolbarBtns.forEach(btn => {
    btn.addEventListener('mousedown', (e) => {
        e.preventDefault(); // Keep editor focused
        applyFormat(btn.dataset.command);
    });
});

// Keyboard shortcuts (Undo, Redo, Bold, Italic)
editor.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey) {
        if ((e.key === 'z' || e.key === 'Z') && !e.shiftKey) {
            e.preventDefault();
            performUndo();
            return;
        }

        if (((e.key === 'z' || e.key === 'Z') && e.shiftKey) || e.key === 'y' || e.key === 'Y') {
            e.preventDefault();
            performRedo();
            return;
        }

        let action = null;
        if (e.key === 'b' || e.key === 'B') action = 'bold';
        else if (e.key === 'i' || e.key === 'I') action = 'italic';

        if (action) {
            saveUndoState();
            setTimeout(() => {
                saveUndoState();
                broadcastSync(action);
                updateToolbarState();
            }, 0);
        }
    }
});

// Sync typing instantly
editor.addEventListener('input', () => {
    if (isReceiving || isUndoRedoing) return;

    scheduleSaveUndo();
    broadcastSync('input');
});

// Listen for incoming sync messages from the host
window.addEventListener('message', (event) => {
    if (!isOriginAllowed(event.origin)) {
        console.warn('[Editor] Rejected message from untrusted origin:', event.origin);
        return;
    }

    if (event.data && event.data.type === 'FORMAT_SYNC') {
        isReceiving = true;
        
        const caretPos = getCaretOffset();
        editor.innerHTML = event.data.html;
        setCaretOffset(caretPos);

        isReceiving = false;
        updateToolbarState();
        showSyncFeedback();
    }
});

// Update active state of toolbar buttons based on cursor position
function updateToolbarState() {
    toolbarBtns.forEach(btn => {
        const command = btn.dataset.command;
        try {
            btn.classList.toggle('active', document.queryCommandState(command));
        } catch (e) {
            btn.classList.remove('active');
        }
    });
}

document.addEventListener('selectionchange', updateToolbarState);

// Show brief visual feedback when syncing
function showSyncFeedback() {
    editor.classList.add('sync-flash');
    clearTimeout(syncFlashTimer);
    syncFlashTimer = setTimeout(() => editor.classList.remove('sync-flash'), 450);

    syncBadge.classList.add('show');
    clearTimeout(syncBadgeTimer);
    syncBadgeTimer = setTimeout(() => syncBadge.classList.remove('show'), 1000);
}

// Save initial state for undo
saveUndoState();
