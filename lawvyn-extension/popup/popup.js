// Lawvyn Popup JS

document.addEventListener('DOMContentLoaded', () => {
  const mainToggle = document.getElementById('main-toggle');
  const statusDot = document.getElementById('status-dot');

  // Load current settings
  chrome.storage.sync.get(['extensionEnabled', 'excludedSites'], (data) => {
    const enabled = data.extensionEnabled !== false;
    mainToggle.checked = enabled;
    statusDot.className = 'status-dot' + (enabled ? '' : ' off');
  });

  // Toggle extension
  mainToggle.addEventListener('change', () => {
    const enabled = mainToggle.checked;
    statusDot.className = 'status-dot' + (enabled ? '' : ' off');
    chrome.storage.sync.set({ extensionEnabled: enabled });
  });

  // Open sidebar
  document.getElementById('open-sidebar').addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'TOGGLE_SIDEBAR' });
    window.close();
  });

  // Exclude site
  document.getElementById('row-exclude').addEventListener('click', () => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        const domain = new URL(tabs[0].url).hostname.replace('www.', '');
        chrome.storage.sync.get(['excludedSites'], (data) => {
          const sites = data.excludedSites || [];
          if (!sites.includes(domain)) {
            sites.push(domain);
            chrome.storage.sync.set({ excludedSites: sites }, () => {
              alert(`${domain} excluded from Lawvyn.`);
              window.close();
            });
          } else {
            alert(`${domain} is already excluded.`);
          }
        });
      }
    });
  });

  // Settings link
  document.getElementById('settings-link').addEventListener('click', (e) => {
    e.preventDefault();
    chrome.runtime.sendMessage({ type: 'TOGGLE_SIDEBAR' });
    window.close();
  });
});
