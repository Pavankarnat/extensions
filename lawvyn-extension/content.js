// Lawvyn Extension - Content Script

(function () {
  'use strict';

  let sidebarOpen = false;
  let fabOpen = false; // Add state for FAB expansion
  let fabContainer = null;
  let fabMenu = null; // Container for buttons above logo
  let sidebarFrame = null;
  let settings = {};

  // Check if this site is excluded
  function checkExcludedAndInit() {
    chrome.runtime.sendMessage(
      { type: 'CHECK_EXCLUDED', url: window.location.href },
      (response) => {
        if (chrome.runtime.lastError) return;
        if (response && response.isExcluded) {
          console.log('[Lawvyn] Site is excluded, not injecting.');
          return;
        }
        chrome.storage.sync.get(null, (data) => {
          settings = data;
          if (data.extensionEnabled !== false) {
            injectUI();
          }
        });
      }
    );
  }

  function injectUI() {
    if (document.getElementById('lawvyn-fab-container')) return;

    // --- Floating Action Button ---
    fabContainer = document.createElement('div');
    fabContainer.id = 'lawvyn-fab-container';

    // Exclude tooltip (shown on exclude button hover)
    const excludeTooltip = document.createElement('div');
    excludeTooltip.className = 'lawvyn-fab-exclude-tooltip';
    excludeTooltip.textContent = 'Exclude this website';
    excludeTooltip.style.cssText = `
      position: absolute;
      right: 56px;
      top: 8px;
      background: rgba(30,30,30,0.85);
      color: white;
      padding: 6px 14px;
      border-radius: 6px;
      font-size: 13px;
      white-space: nowrap;
      pointer-events: none;
      opacity: 0;
      transition: opacity 0.2s;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    `;

    // Top exclude button (circle with slash)
    const excludeBtn = document.createElement('div');
    excludeBtn.style.cssText = `
      width: 40px; height: 40px;
      background: white;
      border-radius: 50%;
      box-shadow: 0 2px 8px rgba(0,0,0,0.15);
      display: flex; align-items: center; justify-content: center;
      cursor: pointer; margin-bottom: 6px; margin-right: 4px;
      border: 1px solid #e5e7eb;
      position: relative;
      transition: box-shadow 0.2s;
    `;
    excludeBtn.innerHTML = `
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" stroke-width="2">
        <circle cx="12" cy="12" r="10"/>
        <line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/>
      </svg>
    `;
    excludeBtn.title = 'Exclude this website';

    excludeBtn.addEventListener('mouseenter', () => {
      excludeTooltip.style.opacity = '1';
    });
    excludeBtn.addEventListener('mouseleave', () => {
      excludeTooltip.style.opacity = '0';
    });
    excludeBtn.addEventListener('click', () => {
      excludeCurrentSite();
    });

    // Middle pill (sparkle + settings)
    const pill = document.createElement('div');
    pill.id = 'lawvyn-fab-pill';
    pill.style.cssText = `
      background: white;
      border-radius: 24px 0 0 24px;
      box-shadow: -2px 2px 16px rgba(0,0,0,0.18);
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 6px 0;
      gap: 0;
      border: 1px solid #e5e7eb;
      border-right: none;
      margin-bottom: 4px;
    `;

    // Sparkle button
    const sparkleBtn = document.createElement('div');
    sparkleBtn.style.cssText = `
      width: 40px; height: 40px;
      display: flex; align-items: center; justify-content: center;
      cursor: pointer; border-radius: 8px;
      transition: background 0.15s;
    `;
    sparkleBtn.innerHTML = `
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <path d="M12 2L13.09 8.26L19 9L13.09 9.74L12 16L10.91 9.74L5 9L10.91 8.26L12 2Z" fill="#4F46E5"/>
        <path d="M5 17L5.55 19.5L8 20L5.55 20.5L5 23L4.45 20.5L2 20L4.45 19.5L5 17Z" fill="#818CF8"/>
        <path d="M19 2L19.55 4.5L22 5L19.55 5.5L19 8L18.45 5.5L16 5L18.45 4.5L19 2Z" fill="#818CF8"/>
      </svg>
    `;
    sparkleBtn.title = 'Open Lawvyn Assistant';
    sparkleBtn.addEventListener('mouseenter', () => sparkleBtn.style.background = '#f5f3ff');
    sparkleBtn.addEventListener('mouseleave', () => sparkleBtn.style.background = '');
    sparkleBtn.addEventListener('click', toggleSidebar);

    // Divider
    const divider = document.createElement('div');
    divider.style.cssText = 'width: 24px; height: 1px; background: #e5e7eb; margin: 2px 8px;';

    // Settings button
    const settingsBtn = document.createElement('div');
    settingsBtn.style.cssText = `
      width: 40px; height: 40px;
      display: flex; align-items: center; justify-content: center;
      cursor: pointer; border-radius: 8px;
      transition: background 0.15s;
    `;
    settingsBtn.innerHTML = `
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#6b7280" stroke-width="2">
        <circle cx="12" cy="12" r="3"/>
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
      </svg>
    `;
    settingsBtn.title = 'Settings';
    settingsBtn.addEventListener('mouseenter', () => settingsBtn.style.background = '#f3f4f6');
    settingsBtn.addEventListener('mouseleave', () => settingsBtn.style.background = '');
    settingsBtn.addEventListener('click', () => openSidebarToSettings());

    pill.appendChild(sparkleBtn);
    pill.appendChild(divider);
    pill.appendChild(settingsBtn);

    // Create a menu wrapper for items above the logo
    fabMenu = document.createElement('div');
    fabMenu.id = 'lawvyn-fab-menu';
    fabMenu.style.cssText = `
      display: none; /* Initially hide with JS to avoid flash, but CSS will manage it */
    `;

    // We'll let CSS handle the expansion but we need to ensure the elements are ready
    fabMenu.style.display = 'flex'; // Reset to flex and use CSS for overflow/height

    fabMenu.appendChild(excludeTooltip);
    fabMenu.appendChild(excludeBtn);
    fabMenu.appendChild(pill);

    // Bottom logo button
    const logoBtn = document.createElement('div');
    logoBtn.id = 'lawvyn-logo-btn';
    logoBtn.style.cssText = `
      width: 52px; height: 44px;
      background: #4F46E5;
      border-radius: 12px;
      box-shadow: 0 4px 12px rgba(79,70,229,0.3);
      display: flex; align-items: center; justify-content: center;
      cursor: pointer;
      border: 2px solid white;
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      position: relative;
      z-index: 2;
    `;
    logoBtn.innerHTML = `
      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 2L15 5L12 8L9 5L12 2Z" fill="white"/>
        <path d="M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22Z" stroke="white" stroke-width="2"/>
        <path d="M12 17L10 14H14L12 17Z" fill="white"/>
        <circle cx="9" cy="11" r="1.5" fill="white"/>
        <circle cx="15" cy="11" r="1.5" fill="white"/>
      </svg>
    `;

    logoBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleSidebar();
    });

    const dotsWrapper = document.createElement('div');
    dotsWrapper.style.cssText = 'display:flex;align-items:center;padding-right:4px;cursor:pointer;opacity:0.6';
    dotsWrapper.innerHTML = '<svg width="4" height="16" viewBox="0 0 4 16" fill="#9ca3af"><circle cx="2" cy="2" r="1.5"/><circle cx="2" cy="8" r="1.5"/><circle cx="2" cy="14" r="1.5"/></svg>';

    const logoRow = document.createElement('div');
    logoRow.className = 'lawvyn-logo-row';
    logoRow.appendChild(logoBtn);
    logoRow.appendChild(dotsWrapper);

    fabContainer.appendChild(fabMenu);
    fabContainer.appendChild(logoRow);
    document.body.appendChild(fabContainer);

    // --- Sidebar iframe ---
    sidebarFrame = document.createElement('iframe');
    sidebarFrame.id = 'lawvyn-sidebar-frame';
    sidebarFrame.src = chrome.runtime.getURL('sidebar/sidebar.html');
    sidebarFrame.style.cssText = `
      position: fixed;
      right: 0; top: 0;
      width: 380px; height: 100vh;
      z-index: 2147483646;
      border: none;
      box-shadow: -4px 0 24px rgba(0,0,0,0.15);
      transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      transform: translateX(100%);
      background: white;
    `;
    document.body.appendChild(sidebarFrame);

    // Listen for messages from sidebar
    window.addEventListener('message', (event) => {
      if (event.data && event.data.type === 'LAWVYN_CLOSE_SIDEBAR') {
        closeSidebar();
      }
      if (event.data && event.data.type === 'LAWVYN_EXCLUDE_SITE') {
        excludeCurrentSite();
      }
    });
  }

  function toggleSidebar() {
    if (sidebarOpen) {
      closeSidebar();
    } else {
      openSidebar();
    }
  }

  function openSidebar() {
    sidebarOpen = true;
    sidebarFrame.style.transform = 'translateX(0)';
    sidebarFrame.contentWindow?.postMessage({ type: 'LAWVYN_OPEN', tab: 'activity', url: window.location.href }, '*');
  }

  function openSidebarToSettings() {
    sidebarOpen = true;
    sidebarFrame.style.transform = 'translateX(0)';
    setTimeout(() => {
      sidebarFrame.contentWindow?.postMessage({ type: 'LAWVYN_OPEN', tab: 'settings', url: window.location.href }, '*');
    }, 100);
  }

  function closeSidebar() {
    sidebarOpen = false;
    sidebarFrame.style.transform = 'translateX(100%)';
  }

  function excludeCurrentSite() {
    const domain = window.location.hostname.replace('www.', '');
    chrome.storage.sync.get(['excludedSites'], (data) => {
      const sites = data.excludedSites || [];
      if (!sites.includes(domain)) {
        sites.push(domain);
        chrome.storage.sync.set({ excludedSites: sites }, () => {
          // Remove the FAB
          if (fabContainer) fabContainer.remove();
          if (sidebarFrame) sidebarFrame.remove();
          alert(`[Lawvyn] ${domain} has been excluded. Reload the page to apply.`);
        });
      }
    });
  }

  // Listen for toggle messages from background
  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'TOGGLE_SIDEBAR') toggleSidebar();
  });

  // Init
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', checkExcludedAndInit);
  } else {
    checkExcludedAndInit();
  }

})();
