// ========================================
// CHAT WIDGET - Botón flotante + panel de soporte (lado usuario)
// ----------------------------------------
// Reusa toda la plomería existente:
//   - VIP.chat.*   (render, loadMessages, sendMessage, handleFileSelect, handlePaste)
//   - VIP.socket.* (startMessagePolling / stopMessagePolling)
// Este módulo SOLO aporta la UI flotante (FAB + panel), el toggle, el badge
// de no leídos y el cableado de eventos del input. El panel contiene los
// elementos DOM que VIP.chat espera por id: #chatMessages, #messageInput,
// #typingIndicator, #sendingIndicator.
// ========================================

window.VIP = window.VIP || {};

VIP.chatWidget = (function () {

    let _wired = false;
    let _unread = 0;
    const ADMIN_ROLES = ['admin', 'depositor', 'withdrawer', 'closings_viewer', 'system'];

    function el(id) { return document.getElementById(id); }

    function isOpen() {
        const panel = el('supportChatPanel');
        return !!(panel && panel.classList.contains('open'));
    }

    function setBadge(n) {
        _unread = Math.max(0, n | 0);
        const badge = el('chatFabBadge');
        if (!badge) return;
        if (_unread > 0) {
            badge.textContent = _unread > 99 ? '99+' : String(_unread);
            badge.style.display = 'flex';
        } else {
            badge.style.display = 'none';
        }
    }

    function autoGrow() {
        const input = el('messageInput');
        if (!input) return;
        input.style.height = 'auto';
        input.style.height = Math.min(input.scrollHeight, 120) + 'px';
    }

    function open() {
        const panel = el('supportChatPanel');
        const fab = el('chatFab');
        if (!panel) return;
        panel.classList.add('open');
        panel.setAttribute('aria-hidden', 'false');
        if (fab) fab.classList.add('hidden-while-open');
        setBadge(0);
        // Refrescar historial al abrir (por si llegaron mensajes mientras estaba cerrado).
        try { VIP.chat.loadMessages(true); } catch (_) {}
        requestAnimationFrame(() => {
            try { VIP.chat.scrollToBottom(); } catch (_) {}
            const input = el('messageInput');
            if (input) input.focus();
        });
    }

    function close() {
        const panel = el('supportChatPanel');
        const fab = el('chatFab');
        if (!panel) return;
        panel.classList.remove('open');
        panel.setAttribute('aria-hidden', 'true');
        if (fab) fab.classList.remove('hidden-while-open');
    }

    function toggle() { isOpen() ? close() : open(); }

    // Llamado desde socket.js cuando entra un new_message en vivo. Si el panel
    // está cerrado y el mensaje viene de un agente/sistema, subimos el badge.
    function notifyIncoming(message) {
        if (!message) return;
        if (isOpen()) return;
        if (ADMIN_ROLES.includes(message.senderRole)) {
            setBadge(_unread + 1);
        }
    }

    function wire() {
        if (_wired) return;

        const fab = el('chatFab');
        const closeBtn = el('chatPanelClose');
        const sendBtn = el('chatSendBtn');
        const input = el('messageInput');
        const attachBtn = el('chatAttachBtn');
        const fileInput = el('chatFileInput');

        if (fab) fab.addEventListener('click', toggle);
        if (closeBtn) closeBtn.addEventListener('click', close);

        if (sendBtn) sendBtn.addEventListener('click', () => {
            try { VIP.chat.sendMessage(); } catch (_) {}
            autoGrow();
        });

        if (input) {
            input.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    try { VIP.chat.sendMessage(); } catch (_) {}
                    autoGrow();
                }
            });
            input.addEventListener('input', autoGrow);
            input.addEventListener('paste', (e) => {
                try { VIP.chat.handlePaste(e); } catch (_) {}
            });
        }

        if (attachBtn && fileInput) {
            attachBtn.addEventListener('click', () => fileInput.click());
            fileInput.addEventListener('change', (e) => {
                try { VIP.chat.handleFileSelect(e); } catch (_) {}
            });
        }

        _wired = true;
    }

    // Mostrar el FAB y arrancar la recepción en vivo + historial. Se invoca al
    // entrar a la sesión (login fresco o verificación de token al recargar).
    function show() {
        wire();
        const fab = el('chatFab');
        if (fab) fab.style.display = 'flex';
        try { VIP.socket.startMessagePolling(); } catch (_) {}
    }

    // Ocultar todo y cortar la recepción (logout).
    function hide() {
        close();
        const fab = el('chatFab');
        if (fab) fab.style.display = 'none';
        setBadge(0);
        try { VIP.socket.stopMessagePolling(); } catch (_) {}
    }

    document.addEventListener('DOMContentLoaded', wire);

    return { show, hide, open, close, toggle, notifyIncoming, isOpen };

})();
