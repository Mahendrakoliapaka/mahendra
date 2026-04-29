document.addEventListener('DOMContentLoaded', () => {
    const dropZone = document.getElementById('drop-zone');
    const fileInput = document.getElementById('file-input');
    const uploadStatus = document.getElementById('upload-status');
    const documentInfo = document.getElementById('document-info');
    const docName = document.getElementById('doc-name');
    const docChunks = document.getElementById('doc-chunks');
    
    const chatForm = document.getElementById('chat-form');
    const chatInput = document.getElementById('chat-input');
    const sendBtn = document.getElementById('send-btn');
    const chatHistory = document.getElementById('chat-history');

    // Handle Drag and Drop
    dropZone.addEventListener('click', () => fileInput.click());

    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, preventDefaults, false);
    });

    function preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }

    ['dragenter', 'dragover'].forEach(eventName => {
        dropZone.addEventListener(eventName, () => dropZone.classList.add('dragover'), false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, () => dropZone.classList.remove('dragover'), false);
    });

    dropZone.addEventListener('drop', (e) => {
        let dt = e.dataTransfer;
        let files = dt.files;
        if (files.length) handleFile(files[0]);
    });

    fileInput.addEventListener('change', (e) => {
        if (e.target.files.length) handleFile(e.target.files[0]);
    });

    async function handleFile(file) {
        if (file.type !== 'application/pdf') {
            alert('Please upload a PDF file.');
            return;
        }

        const formData = new FormData();
        formData.append('document', file);

        dropZone.classList.add('hidden');
        uploadStatus.classList.remove('hidden');

        try {
            const response = await fetch('/api/upload', {
                method: 'POST',
                body: formData
            });

            const data = await response.json();

            if (response.ok) {
                uploadStatus.classList.add('hidden');
                documentInfo.classList.remove('hidden');
                docName.textContent = file.name;
                docChunks.textContent = `${data.chunks} chunks processed`;

                // Enable chat
                chatInput.disabled = false;
                sendBtn.disabled = false;
                chatInput.placeholder = "Ask a question about the document...";
                chatInput.focus();
            } else {
                throw new Error(data.error || 'Upload failed');
            }
        } catch (error) {
            console.error(error);
            alert('Failed to process document: ' + error.message);
            dropZone.classList.remove('hidden');
            uploadStatus.classList.add('hidden');
        }
    }

    // Handle Chat
    chatForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const question = chatInput.value.trim();
        if (!question) return;

        // Add user message
        appendMessage('user', question);
        chatInput.value = '';
        chatInput.disabled = true;
        sendBtn.disabled = true;

        // Add loading state for AI
        const loadingId = appendLoadingMessage();

        try {
            const response = await fetch('/api/query', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ question })
            });

            const data = await response.json();
            
            // Remove loading and add actual response
            document.getElementById(loadingId).remove();
            
            if (response.ok) {
                appendMessage('ai', data.answer);
            } else {
                appendMessage('ai', 'Error: ' + (data.error || 'Failed to generate answer.'));
            }
        } catch (error) {
            console.error(error);
            document.getElementById(loadingId).remove();
            appendMessage('ai', 'Connection error. Please ensure the server and Ollama are running.');
        } finally {
            chatInput.disabled = false;
            sendBtn.disabled = false;
            chatInput.focus();
        }
    });

    function appendMessage(sender, text) {
        const msgDiv = document.createElement('div');
        msgDiv.className = `message ${sender}-message`;
        
        const avatarSvg = sender === 'ai' 
            ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2a10 10 0 1 0 10 10H12V2Z"></path><path d="M12 12 2.1 7.1"></path><path d="m12 12 9.9 4.9"></path></svg>'
            : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>';

        // Use marked.js if available, else simple escape
        let formattedText = escapeHtml(text);
        // Add minimal formatting for newlines and bold (if Ollama outputs markdown)
        formattedText = formattedText.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
        formattedText = formattedText.replace(/\n/g, '<br>');

        msgDiv.innerHTML = `
            <div class="avatar">${avatarSvg}</div>
            <div class="content">${formattedText}</div>
        `;
        chatHistory.appendChild(msgDiv);
        chatHistory.scrollTop = chatHistory.scrollHeight;
    }

    function appendLoadingMessage() {
        const id = 'loading-' + Date.now();
        const msgDiv = document.createElement('div');
        msgDiv.id = id;
        msgDiv.className = `message ai-message`;
        msgDiv.innerHTML = `
            <div class="avatar"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2a10 10 0 1 0 10 10H12V2Z"></path><path d="M12 12 2.1 7.1"></path><path d="m12 12 9.9 4.9"></path></svg></div>
            <div class="content"><div class="spinner" style="width: 14px; height: 14px; border-width: 2px;"></div></div>
        `;
        chatHistory.appendChild(msgDiv);
        chatHistory.scrollTop = chatHistory.scrollHeight;
        return id;
    }

    function escapeHtml(unsafe) {
        return unsafe
             .replace(/&/g, "&amp;")
             .replace(/</g, "&lt;")
             .replace(/>/g, "&gt;")
             .replace(/"/g, "&quot;")
             .replace(/'/g, "&#039;");
    }
});
