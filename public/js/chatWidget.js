// ========================================
// CHAT WIDGET - Chat de soporte INLINE (lado usuario)
// ----------------------------------------
// El chat vive como una sección visible dentro del home (#supportChatPanel),
// no como botón flotante: se ve apenas el usuario entra, sin abrir nada.
// Reusa toda la plomería existente:
//   - VIP.chat.*   (render, loadMessages, sendMessage, handleFileSelect, handlePaste)
//   - VIP.socket.* (startMessagePolling / stopMessagePolling)
//   - VIP.ui.loadAndShowCBU (botón CBU del input)
// Los ids #chatMessages, #messageInput, #typingIndicator, #sendingIndicator
// son los que VIP.chat espera por contrato.
// ========================================

window.VIP = window.VIP || {};

VIP.chatWidget = (function () {

    let _wired = false;

    function el(id) { return document.getElementById(id); }

    function autoGrow() {
        const input = el('messageInput');
        if (!input) return;
        input.style.height = 'auto';
        input.style.height = Math.min(input.scrollHeight, 120) + 'px';
    }

    function wire() {
        if (_wired) return;

        const sendBtn = el('chatSendBtn');
        const input = el('messageInput');
        const attachBtn = el('chatAttachBtn');
        const fileInput = el('chatFileInput');
        const cbuBtn = el('chatCbuBtn');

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

        // Botón CBU: envía los datos del CBU al chat (reusa el flujo existente).
        if (cbuBtn) cbuBtn.addEventListener('click', () => {
            try { VIP.ui.loadAndShowCBU(); } catch (_) {}
        });

        _wired = true;
    }

    // Arrancar la recepción en vivo + historial. Se invoca al entrar a la
    // sesión (login fresco o verificación de token al recargar). El chat ya
    // está visible inline, así que sólo cableamos y arrancamos el polling.
    function show() {
        wire();
        try { VIP.socket.startMessagePolling(); } catch (_) {}
    }

    // Cortar la recepción (logout).
    function hide() {
        try { VIP.socket.stopMessagePolling(); } catch (_) {}
    }

    // Mantenido por compatibilidad: socket.js lo llama al entrar un mensaje.
    // Con el chat siempre visible no hace falta badge; el scroll lo maneja
    // VIP.chat. Lo dejamos como no-op para no romper la llamada existente.
    function notifyIncoming() { /* no-op (chat inline siempre visible) */ }

    document.addEventListener('DOMContentLoaded', wire);

    return { show, hide, notifyIncoming };

})();
