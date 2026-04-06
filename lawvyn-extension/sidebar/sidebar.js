// Lawvyn Sidebar JS

document.addEventListener('DOMContentLoaded', () => {
  loadSettings();
  setupTabs();
  setupAssistant();
  setupSearch();
  setupSettings();
  setupCollapsibles();
  checkNotifPermission();
  setupFileManager();

  // Listen for messages from content script
  window.addEventListener('message', (event) => {
    if (event.data?.type === 'LAWVYN_OPEN') {
      if (event.data.url) appState.currentUrl = event.data.url;
      if (event.data.tab === 'settings') {
        switchTab('settings');
      } else {
        switchTab('activity');
      }
    }
  });
});

// ===== SETTINGS LOAD/SAVE =====
let appState = {
  excludedSites: [],
  includedSites: [],
  enabledSites: { gmail: false, googleCalendar: true, salesforce: true, allOtherWebsites: true },
  assistantEnabled: true,
  isLoggedIn: false,
  userEmail: '',
  currentUrl: ''
};

async function loadSettings() {
  // Try to load from backend first
  try {
    const resp = await fetch(`${API_BASE}/settings`);
    if (resp.ok) {
      const data = await resp.json();
      Object.assign(appState, data);
      renderSettings();
      return;
    }
  } catch (err) {
    console.warn("[Lawvyn] Could not connect to backend for settings, using local storage.");
  }

  // Fallback to local storage
  chrome.storage.sync.get(null, (data) => {
    if (data.excludedSites) appState.excludedSites = data.excludedSites;
    if (data.includedSites) appState.includedSites = data.includedSites;
    if (data.enabledSites) appState.enabledSites = data.enabledSites;
    if (data.assistantEnabled !== undefined) appState.assistantEnabled = data.assistantEnabled;
    if (data.isLoggedIn !== undefined) appState.isLoggedIn = data.isLoggedIn;
    if (data.userEmail) appState.userEmail = data.userEmail;
    renderSettings();
  });
}

function saveSettings() {
  // Save to local storage
  chrome.storage.sync.set({
    excludedSites: appState.excludedSites,
    includedSites: appState.includedSites,
    enabledSites: appState.enabledSites,
    assistantEnabled: appState.assistantEnabled,
    isLoggedIn: appState.isLoggedIn,
    userEmail: appState.userEmail
  });

  // Try to sync with backend
  fetch(`${API_BASE}/settings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(appState)
  }).catch(err => console.warn("[Lawvyn] Backend sync failed"));
}

function renderSettings() {
  // Toggles
  const toggleMap = {
    'toggle-gmail': 'gmail',
    'toggle-gcal': 'googleCalendar',
    'toggle-sf': 'salesforce',
    'toggle-all': 'allOtherWebsites'
  };
  Object.entries(toggleMap).forEach(([id, key]) => {
    const el = document.getElementById(id);
    if (el) el.checked = !!appState.enabledSites[key];
  });

  const assistantToggle = document.getElementById('toggle-assistant');
  if (assistantToggle) assistantToggle.checked = appState.assistantEnabled;

  // Excluded sites chips
  renderExclusionChips();
  renderInclusionChips();

  // Badges
  updateBadges();

  // Login state
  updateLoginState();
}

function renderExclusionChips() {
  const container = document.getElementById('exclusion-chips');
  if (!container) return;
  container.innerHTML = '';
  appState.excludedSites.forEach((site, idx) => {
    const chip = document.createElement('div');
    chip.className = 'chip';
    chip.innerHTML = `
      <span>${site}</span>
      <button class="chip-remove" data-idx="${idx}" title="Remove">×</button>
    `;
    container.appendChild(chip);
  });
  // Attach remove events
  container.querySelectorAll('.chip-remove').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.dataset.idx);
      appState.excludedSites.splice(idx, 1);
      saveSettings();
      renderExclusionChips();
      updateBadges();
    });
  });
}

function renderInclusionChips() {
  const container = document.getElementById('inclusion-chips');
  if (!container) return;
  container.innerHTML = '';
  appState.includedSites.forEach((site, idx) => {
    const chip = document.createElement('div');
    chip.className = 'chip';
    chip.style.backgroundColor = '#dcfce7';
    chip.style.color = '#166534';
    chip.style.borderColor = '#bbf7d0';
    chip.innerHTML = `
      <span>${site}</span>
      <button class="chip-remove" data-idx="${idx}" title="Remove">×</button>
    `;
    container.appendChild(chip);
  });
  // Attach remove events
  container.querySelectorAll('.chip-remove').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.dataset.idx);
      appState.includedSites.splice(idx, 1);
      saveSettings();
      renderInclusionChips();
      updateBadges();
    });
  });
}

function updateBadges() {
  const enabledCount = Object.values(appState.enabledSites).filter(Boolean).length;
  const badge = document.getElementById('enabled-count-badge');
  if (badge) badge.textContent = `${enabledCount} enabled`;

  const incBadge = document.getElementById('inclusions-badge');
  if (incBadge) incBadge.textContent = `${appState.includedSites.length} sites included`;

  const excBadge = document.getElementById('exclusions-badge');
  if (excBadge) excBadge.textContent = `${appState.excludedSites.length} sites excluded`;

  const excText = document.getElementById('excluded-count-text');
  if (excText) {
    if (appState.enabledSites.allOtherWebsites) {
      excText.textContent = `${appState.excludedSites.length} sites excluded`;
    } else {
      excText.textContent = `Extension only runs on included sites`;
    }
  }
}

function updateLoginState() {
  const loginBtn = document.getElementById('login-btn');
  const loggedInState = document.getElementById('logged-in-state');
  const emailEl = document.getElementById('logged-in-email');
  if (!loginBtn || !loggedInState) return;
  if (appState.isLoggedIn) {
    loginBtn.style.display = 'none';
    loggedInState.style.display = 'flex';
    if (emailEl) emailEl.textContent = appState.userEmail || 'Connected';
  } else {
    loginBtn.style.display = 'flex';
    loggedInState.style.display = 'none';
  }
}

// ===== TABS =====
function setupTabs() {
  document.querySelectorAll('.nav-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      switchTab(tab.dataset.tab);
    });
  });
}

function switchTab(tabName) {
  document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
  const tab = document.querySelector(`.nav-tab[data-tab="${tabName}"]`);
  const content = document.getElementById(`tab-${tabName}`);
  if (tab) tab.classList.add('active');
  if (content) content.classList.add('active');
}

// ===== CLOSE BUTTON =====
document.getElementById('close-sidebar')?.addEventListener('click', () => {
  window.parent.postMessage({ type: 'LAWVYN_CLOSE_SIDEBAR' }, '*');
});

// ===== ASSISTANT =====
let messages = [];

function setupAssistant() {
  const closeAssistant = document.getElementById('close-assistant');
  const assistantPanel = document.getElementById('assistant-panel');
  const chatMessages = document.getElementById('chat-messages');
  const feedEmpty = document.getElementById('feed-empty');
  const feedSearchBar = document.getElementById('feed-search-bar');

  if (closeAssistant && assistantPanel) {
    closeAssistant.addEventListener('click', () => {
      assistantPanel.style.display = 'none';
      if (messages.length === 0) {
        feedEmpty.style.display = 'flex';
        chatMessages.style.display = 'none';
      }
    });
  }

  const sendBtn = document.getElementById('send-chat');
  const chatInput = document.getElementById('chat-input');

  function sendMessage() {
    const text = chatInput.value.trim();
    if (!text) return;
    chatInput.value = '';

    // Show chat, hide empty state
    feedEmpty.style.display = 'none';
    feedSearchBar.style.display = 'none';
    chatMessages.style.display = 'flex';

    // Add user message
    addMessage('user', text);

    // Show typing indicator
    const typingId = addTypingIndicator();

    // Check if it's a summary request
    const lower = text.toLowerCase();
    if (lower.includes('summarize') && (lower.includes('page') || lower.includes('this') || lower.includes('current'))) {
      appState.lastTypingId = typingId;
      handleSummarize(true);
      return;
    }

    // Simulate AI response for other queries
    setTimeout(() => {
      removeTypingIndicator(typingId);
      const response = getAIResponse(text);
      addMessage('assistant', response);
    }, 1200 + Math.random() * 800);
  }

  sendBtn?.addEventListener('click', sendMessage);
  chatInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });

  // Quick action buttons
  document.querySelectorAll('.quick-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.id === 'summarize-btn') {
        handleSummarize();
        return;
      }
      if (chatInput) {
        chatInput.value = btn.textContent + ': ';
        chatInput.focus();
      }
    });
  });
}

async function handleSummarize(isFromChat = false) {
  const chatMessages = document.getElementById('chat-messages');
  const feedEmpty = document.getElementById('feed-empty');
  const feedSearchBar = document.getElementById('feed-search-bar');

  // Show chat, hide empty state
  if (feedEmpty) feedEmpty.style.display = 'none';
  if (feedSearchBar) feedSearchBar.style.display = 'none';
  if (chatMessages) chatMessages.style.display = 'flex';

  let typingId;
  if (!isFromChat) {
    addMessage('user', 'Please summarize this page for me.');
    typingId = addTypingIndicator();
  } else {
    typingId = appState.lastTypingId;
  }

  // Get current browser URL
  let currentUrl = appState.currentUrl;
  if (!currentUrl && typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
    try {
      const tabs = await new Promise(resolve => {
        chrome.tabs.query({ active: true, currentWindow: true }, resolve);
      });
      currentUrl = tabs[0]?.url;
    } catch(e) {}
  }
  
  if (!currentUrl) currentUrl = document.referrer;

  if (!currentUrl || currentUrl.includes('sidebar.html')) {
    removeTypingIndicator(typingId);
    addMessage('assistant', "I couldn't identify the current page URL. Please make sure I'm open on a website you want summarized.");
    return;
  }

  try {
    const resp = await fetch(`${API_BASE}/summarize-url`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: currentUrl })
    });

    removeTypingIndicator(typingId);

    if (resp.ok) {
      const data = await resp.json();
      addMessage('assistant', data.summary || "I couldn't generate a summary for this page.");
    } else {
      const errorText = await resp.text();
      console.error("Summary error:", errorText);
      addMessage('assistant', "Sorry, I encountered an error while trying to summarize this page. Please make sure the backend server (FastAPI) is running.");
    }
  } catch (err) {
    if (typingId) removeTypingIndicator(typingId);
    addMessage('assistant', "Error: Could not connect to the summarization service. Is the backend running on http://localhost:8000?");
  }
}

function addMessage(role, text) {
  const container = document.getElementById('chat-messages');
  const id = Date.now();
  messages.push({ role, text, id });

  const div = document.createElement('div');
  div.className = `chat-msg ${role}`;
  div.dataset.id = id;

  const avatar = document.createElement('div');
  avatar.className = 'chat-msg-avatar';
  avatar.textContent = role === 'user' ? 'U' : 'L';

  const bubble = document.createElement('div');
  bubble.className = 'chat-msg-bubble';
  bubble.textContent = text;

  div.appendChild(avatar);
  div.appendChild(bubble);
  container.appendChild(div);
  container.scrollTop = container.scrollHeight;
}

function addTypingIndicator() {
  const container = document.getElementById('chat-messages');
  const id = 'typing-' + Date.now();

  const div = document.createElement('div');
  div.className = 'chat-msg';
  div.id = id;

  const avatar = document.createElement('div');
  avatar.className = 'chat-msg-avatar';
  avatar.textContent = 'L';

  const bubble = document.createElement('div');
  bubble.className = 'chat-msg-bubble';
  bubble.innerHTML = '<div class="chat-msg-typing"><div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div></div>';

  div.appendChild(avatar);
  div.appendChild(bubble);
  container.appendChild(div);
  container.scrollTop = container.scrollHeight;
  return id;
}

function removeTypingIndicator(id) {
  document.getElementById(id)?.remove();
}

function getAIResponse(text) {
  const lower = text.toLowerCase();
  if (lower.includes('draft') || lower.includes('email') || lower.includes('write')) {
    return "Sure! I can help you draft that. Could you give me a bit more context — who is the recipient and what's the main message or goal?";
  }
  if (lower.includes('contract') || lower.includes('legal') || lower.includes('clause')) {
    return "I can help you review legal documents. Please share the contract text or describe the clause you want me to analyze, and I'll provide insights.";
  }
  if (lower.includes('how') || lower.includes('what') || lower.includes('explain')) {
    return "Great question! Based on what I can see on the current page and your Lawvyn context, here's what I found. Would you like me to elaborate on any specific aspect?";
  }
  return "I'm on it! I'm analyzing your request now. As a legal AI assistant, I can help with contract reviews, drafting, summarizing documents, and much more. What specifically would you like to do?";
}

// ===== SEARCH =====
function setupSearch() {
  const input = document.getElementById('feed-search');
  const clearBtn = document.getElementById('clear-search');
  const filterToggle = document.getElementById('filter-toggle');
  const filterDropdown = document.getElementById('filter-dropdown');

  input?.addEventListener('input', () => {
    if (clearBtn) clearBtn.style.display = input.value ? 'flex' : 'none';
  });

  clearBtn?.addEventListener('click', () => {
    if (input) input.value = '';
    clearBtn.style.display = 'none';
  });

  filterToggle?.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = filterDropdown.style.display !== 'none';
    filterDropdown.style.display = isOpen ? 'none' : 'block';
  });

  document.addEventListener('click', () => {
    if (filterDropdown) filterDropdown.style.display = 'none';
  });

  document.querySelectorAll('.filter-option').forEach(opt => {
    opt.addEventListener('click', (e) => {
      e.stopPropagation();
      document.querySelectorAll('.filter-option').forEach(o => o.classList.remove('active'));
      opt.classList.add('active');
      const label = opt.textContent;
      if (filterToggle) {
        filterToggle.innerHTML = `${label} <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>`;
      }
      if (filterDropdown) filterDropdown.style.display = 'none';
    });
  });
}

// ===== SETTINGS =====
function setupSettings() {
  // Toggle listeners
  ['toggle-gmail', 'toggle-gcal', 'toggle-sf', 'toggle-all'].forEach(id => {
    document.getElementById(id)?.addEventListener('change', (e) => {
      const key = e.target.dataset.key;
      appState.enabledSites[key] = e.target.checked;
      updateBadges();
      saveSettings();
    });
  });

  document.getElementById('toggle-assistant')?.addEventListener('change', (e) => {
    appState.assistantEnabled = e.target.checked;
    saveSettings();
  });

  // Add exclusion
  const addBtn = document.getElementById('add-exclusion');
  const exclusionInput = document.getElementById('exclusion-input');

  function addExclusion() {
    const val = exclusionInput?.value.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/$/, '');
    if (!val) return;
    if (!appState.excludedSites.includes(val)) {
      appState.excludedSites.push(val);
      saveSettings();
      renderExclusionChips();
      updateBadges();
    }
    if (exclusionInput) exclusionInput.value = '';
  }

  addBtn?.addEventListener('click', addExclusion);
  exclusionInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') addExclusion();
  });

  // Add inclusion
  const addIncBtn = document.getElementById('add-inclusion');
  const inclusionInput = document.getElementById('inclusion-input');

  function addInclusion() {
    const val = inclusionInput?.value.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/$/, '');
    if (!val) return;
    if (!appState.includedSites.includes(val)) {
      appState.includedSites.push(val);
      saveSettings();
      renderInclusionChips();
      updateBadges();
    }
    if (inclusionInput) inclusionInput.value = '';
  }

  addIncBtn?.addEventListener('click', addInclusion);
  inclusionInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') addInclusion();
  });

  // Login
  document.getElementById('login-btn')?.addEventListener('click', () => {
    // Demo: simulate login
    const email = prompt('Enter your Lawvyn email to sign in:');
    if (email) {
      appState.isLoggedIn = true;
      appState.userEmail = email;
      saveSettings();
      updateLoginState();
    }
  });

  document.getElementById('logout-btn')?.addEventListener('click', () => {
    appState.isLoggedIn = false;
    appState.userEmail = '';
    saveSettings();
    updateLoginState();
  });

  // Notification banner
  document.getElementById('close-notif-banner')?.addEventListener('click', () => {
    document.getElementById('notif-banner').style.display = 'none';
  });
  document.getElementById('turn-on-notif')?.addEventListener('click', (e) => {
    e.preventDefault();
    Notification.requestPermission().then(perm => {
      if (perm === 'granted') {
        document.getElementById('notif-banner').style.display = 'none';
      }
    });
  });
}

// ===== COLLAPSIBLES =====
function setupCollapsibles() {
  document.querySelectorAll('.settings-section-header[data-collapse]').forEach(header => {
    const bodyId = 'body-' + header.dataset.collapse;
    const body = document.getElementById(bodyId);
    const chevron = header.querySelector('svg');

    header.addEventListener('click', () => {
      const isOpen = body.style.display !== 'none';
      body.style.display = isOpen ? 'none' : 'block';
      if (chevron) {
        chevron.style.transform = isOpen ? 'rotate(-90deg)' : 'rotate(0)';
        chevron.style.transition = 'transform 0.2s';
      }
    });
  });
}

// ===== NOTIFICATION PERMISSION =====
function checkNotifPermission() {
  if (Notification.permission !== 'granted') {
    const banner = document.getElementById('notif-banner');
    if (banner) banner.style.display = 'flex';
  }
}

// ===== FILE MANAGER =====
const API_BASE = "http://localhost:8000";

function setupFileManager() {
  const browseBtn = document.getElementById('browse-btn');
  const fileInput = document.getElementById('file-upload-input');
  const dropZone = document.getElementById('drop-zone');

  if (!browseBtn || !fileInput) return;

  browseBtn.addEventListener('click', () => fileInput.click());

  // Custom click for dropzone but not button
  dropZone.addEventListener('click', (e) => {
    if (e.target !== browseBtn) fileInput.click();
  });

  fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) uploadFile(file);
  });

  // Drag & Drop
  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('dragging');
  });
  dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragging'));
  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragging');
    const file = e.dataTransfer.files[0];
    if (file) uploadFile(file);
  });

  loadFiles();
}

function uploadFile(file) {
  const progressContainer = document.getElementById('upload-progress-container');
  const progressBar = document.getElementById('upload-progress-bar');
  const percentText = document.getElementById('upload-percent');
  const statusText = document.getElementById('upload-status');

  if (!progressContainer || !progressBar) return;

  progressContainer.style.display = 'block';
  statusText.textContent = 'Uploading...';
  progressBar.style.backgroundColor = '#4F46E5';

  const xhr = new XMLHttpRequest();
  const formData = new FormData();
  formData.append('file', file);

  xhr.upload.addEventListener('progress', (e) => {
    if (e.lengthComputable) {
      const percent = Math.round((e.loaded * 100) / e.total);
      progressBar.style.width = percent + '%';
      percentText.textContent = percent + '%';
    }
  });

  xhr.onreadystatechange = () => {
    if (xhr.readyState === 4) {
      if (xhr.status === 200 || xhr.status === 201) {
        statusText.textContent = 'Upload complete!';
        progressBar.style.backgroundColor = '#22c55e';
        setTimeout(() => {
          progressContainer.style.display = 'none';
          progressBar.style.width = '0%';
          loadFiles();
        }, 2000);
      } else {
        statusText.textContent = 'Upload failed';
        progressBar.style.backgroundColor = '#ef4444';
      }
    }
  };

  xhr.open('POST', `${API_BASE}/upload`, true);
  xhr.send(formData);
}

async function loadFiles() {
  const container = document.getElementById('files-list-container');
  if (!container) return;

  try {
    const resp = await fetch(`${API_BASE}/files`);
    const data = await resp.json();

    if (data.files && data.files.length > 0) {
      container.innerHTML = '';
      data.files.forEach(file => {
        const item = document.createElement('div');
        item.className = 'file-item';
        const size = formatBytes(file.size);
        const date = new Date(file.modified * 1000).toLocaleDateString();

        item.innerHTML = `
          <div class="file-info">
            <div class="file-icon">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6b7280" stroke-width="2">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                <polyline points="14 2 14 8 20 8"/>
              </svg>
            </div>
            <div class="file-details">
              <span class="file-name" title="${file.name}">${file.name}</span>
              <span class="file-meta">${size} • ${date}</span>
            </div>
          </div>
          <div class="file-actions">
            <a href="${API_BASE}/download/${file.name}" target="_blank" title="Download">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
              </svg>
            </a>
          </div>
        `;
        container.appendChild(item);
      });
    } else {
      container.innerHTML = '<div class="loading-files">No files uploaded yet.</div>';
    }
  } catch (err) {
    container.innerHTML = '<div class="loading-files" style="color: #ef4444">Backend server not running.</div>';
  }
}

function formatBytes(bytes, decimals = 1) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}
