// Lawvyn Extension - Background Service Worker

chrome.runtime.onInstalled.addListener(() => {
  // Set default settings
  chrome.storage.sync.set({
    extensionEnabled: true,
    enabledSites: {
      gmail: false,
      googleCalendar: true,
      salesforce: true,
      allOtherWebsites: true
    },
    excludedSites: [],
    includedSites: [],
    assistantEnabled: true,
    isLoggedIn: false,
    userEmail: ''
  });
  console.log('Lawvyn extension installed');
});

// Listen for messages from content scripts or popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'GET_SETTINGS') {
    chrome.storage.sync.get(null, (data) => {
      sendResponse(data);
    });
    return true;
  }

  if (message.type === 'UPDATE_SETTINGS') {
    chrome.storage.sync.set(message.data, () => {
      sendResponse({ success: true });
    });
    return true;
  }

  if (message.type === 'TOGGLE_SIDEBAR') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, { type: 'TOGGLE_SIDEBAR' });
      }
    });
    sendResponse({ success: true });
    return true;
  }

  if (message.type === 'CHECK_EXCLUDED') {
    const url = message.url;
    chrome.storage.sync.get(['excludedSites', 'includedSites', 'enabledSites'], (data) => {
      const excludedSites = data.excludedSites || [];
      const includedSites = data.includedSites || [];
      const enabledSites = data.enabledSites || { allOtherWebsites: true };
      
      const domain = new URL(url).hostname.replace('www.', '').toLowerCase();
      
      // 1. Check exclusions (highest priority)
      const isExcluded = excludedSites.some(site => domain.includes(site.toLowerCase()));
      if (isExcluded) return sendResponse({ isExcluded: true });

      // 2. Check predefined sites
      if (domain.includes('mail.google.com')) {
        return sendResponse({ isExcluded: !enabledSites.gmail });
      }
      if (domain.includes('calendar.google.com')) {
        return sendResponse({ isExcluded: !enabledSites.googleCalendar });
      }
      if (domain.includes('salesforce.com') || domain.includes('force.com')) {
        return sendResponse({ isExcluded: !enabledSites.salesforce });
      }

      // 3. Check custom inclusions
      const isIncluded = includedSites.some(site => domain.includes(site.toLowerCase()));
      if (isIncluded) return sendResponse({ isExcluded: false });

      // 4. Fallback to 'All other websites' toggle
      sendResponse({ isExcluded: !enabledSites.allOtherWebsites });
    });
    return true;
  }
});
