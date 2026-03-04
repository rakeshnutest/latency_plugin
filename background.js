// Background script for Page Load Monitor extension

// Global state
let isResetMode = false;
let resetTimestamp = 0;

// Install/update handler
chrome.runtime.onInstalled.addListener((details) => {
    console.log('Page Load Monitor installed/updated');
    
    if (details.reason === 'install') {
        // Set default settings on first install
        chrome.storage.local.set({
            settings: {
                threshold: 3000,
                enableNotifications: true,
                autoAnalyze: true
            }
        });
    }
});

// Handle tab updates to monitor page loads
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    if (changeInfo.status === 'complete' && tab.url && !tab.url.startsWith('chrome://')) {
        // Check if we're in reset mode and skip analysis temporarily
        const timeSinceReset = Date.now() - resetTimestamp;
        if (isResetMode && timeSinceReset < 5000) { // Skip for 5 seconds after reset
            console.log('[Page Load Monitor] Skipping analysis - in reset mode');
            return;
        }
        
        // Page has finished loading, we can now analyze performance
        setTimeout(() => {
            analyzePagePerformance(tabId, tab.url);
        }, 1000); // Small delay to ensure all resources are captured
    }
});

// Analyze page performance
async function analyzePagePerformance(tabId, url) {
    try {
        const results = await chrome.scripting.executeScript({
            target: { tabId: tabId },
            function: getPerformanceData
        });

        if (results && results[0] && results[0].result) {
            const performanceData = results[0].result;
            
            // Store the data
            const storageKey = `pageLoad_${Date.now()}`;
            await chrome.storage.local.set({
                [storageKey]: performanceData,
                currentPageLoad: performanceData
            });

            // Check if page load was slow and show notification if enabled
            const settings = await getSettings();
            if (settings.enableNotifications && performanceData.loadTime > settings.threshold) {
                showSlowLoadNotification(performanceData.loadTime, url);
            }

            // Clean up old data (keep only last 50 entries)
            cleanupOldData();
        }
    } catch (error) {
        console.error('Error analyzing page performance:', error);
    }
}

// Function to inject into page to get performance data
function getPerformanceData() {
    try {
        const navigationEntry = performance.getEntriesByType('navigation')[0];
        const resources = performance.getEntriesByType('resource');
        
        if (!navigationEntry) {
            return null;
        }

        const loadTime = navigationEntry.loadEventEnd - navigationEntry.fetchStart;
        
        // Analyze resources with better timing calculation
        const resourceData = resources.map(resource => {
            let duration = 0;
            if (resource.responseEnd && resource.requestStart) {
                duration = resource.responseEnd - resource.requestStart;
            } else if (resource.responseEnd && resource.fetchStart) {
                duration = resource.responseEnd - resource.fetchStart;
            } else if (resource.duration) {
                duration = resource.duration;
            }
            
            return {
                name: resource.name.split('/').pop() || resource.name,
                url: resource.name,
                duration: Math.round(Math.max(0, duration)),
                size: resource.transferSize || 0,
                type: getResourceType(resource.name, resource.initiatorType)
            };
        }).filter(resource => resource.duration > 0 && resource.duration < 60000);

        resourceData.sort((a, b) => b.duration - a.duration);

        // Get paint timings
        const paintEntries = performance.getEntriesByType('paint');
        const paintTimings = {};
        paintEntries.forEach(entry => {
            if (entry.name === 'first-paint') {
                paintTimings.firstPaint = Math.round(entry.startTime);
            } else if (entry.name === 'first-contentful-paint') {
                paintTimings.firstContentfulPaint = Math.round(entry.startTime);
            }
        });

        return {
            url: window.location.href,
            loadTime: Math.round(loadTime),
            slowResources: resourceData.slice(0, 5),
            isSlowLoad: loadTime > 3000,
            timestamp: Date.now(),
            navigationTiming: {
                domContentLoaded: Math.round(navigationEntry.domContentLoadedEventEnd - navigationEntry.domContentLoadedEventStart),
                loadComplete: Math.round(navigationEntry.loadEventEnd - navigationEntry.loadEventStart),
                domInteractive: Math.round(navigationEntry.domInteractive - navigationEntry.fetchStart),
                ...paintTimings
            }
        };
    } catch (error) {
        console.error('Error getting performance data:', error);
        return null;
    }

    function getResourceType(url, initiatorType) {
        if (initiatorType) return initiatorType;
        
        const extension = url.split('.').pop().toLowerCase();
        const typeMap = {
            'js': 'script',
            'css': 'stylesheet',
            'png': 'img', 'jpg': 'img', 'jpeg': 'img', 'gif': 'img', 'svg': 'img', 'webp': 'img',
            'woff': 'font', 'woff2': 'font', 'ttf': 'font', 'otf': 'font',
            'mp4': 'video', 'webm': 'video', 'ogg': 'video'
        };
        
        return typeMap[extension] || 'other';
    }
}

// Show notification for slow page loads
function showSlowLoadNotification(loadTime, url) {
    const hostname = new URL(url).hostname;
    
    chrome.notifications.create({
        type: 'basic',
        iconUrl: 'icons/icon48.png',
        title: 'Slow Page Load Detected',
        message: `${hostname} took ${(loadTime / 1000).toFixed(2)}s to load`
    });
}

// Get settings from storage
async function getSettings() {
    const result = await chrome.storage.local.get('settings');
    return result.settings || {
        threshold: 3000,
        enableNotifications: true,
        autoAnalyze: true
    };
}

// Clean up old performance data
async function cleanupOldData() {
    try {
        const allData = await chrome.storage.local.get(null);
        const pageLoadKeys = Object.keys(allData).filter(key => key.startsWith('pageLoad_'));
        
        if (pageLoadKeys.length > 50) {
            // Sort by timestamp and remove oldest entries
            const sortedKeys = pageLoadKeys
                .map(key => ({ key, timestamp: parseInt(key.split('_')[1]) }))
                .sort((a, b) => b.timestamp - a.timestamp)
                .slice(50) // Keep only 50 most recent
                .map(item => item.key);
            
            // Remove old entries
            for (const key of sortedKeys) {
                await chrome.storage.local.remove(key);
            }
        }
    } catch (error) {
        console.error('Error cleaning up old data:', error);
    }
}

// Handle messages from content script or popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'getPageData') {
        chrome.storage.local.get('currentPageLoad', (result) => {
            sendResponse(result.currentPageLoad || null);
        });
        return true; // Keep message channel open for async response
    }
    
    if (request.action === 'updateSettings') {
        chrome.storage.local.set({ settings: request.settings }, () => {
            sendResponse({ success: true });
        });
        return true;
    }
    
    if (request.action === 'resetTimers') {
        // Set reset mode to prevent automatic data collection
        isResetMode = true;
        resetTimestamp = Date.now();
        
        // Clear all stored performance data
        chrome.storage.local.clear(() => {
            console.log('[Page Load Monitor] All timers and data reset');
            
            // Clear badge for all tabs
            chrome.tabs.query({}, (tabs) => {
                tabs.forEach(tab => {
                    chrome.action.setBadgeText({ text: '', tabId: tab.id });
                });
            });
            
            // Reset mode will automatically end after 5 seconds
            setTimeout(() => {
                isResetMode = false;
                console.log('[Page Load Monitor] Reset mode ended');
            }, 5000);
            
            sendResponse({ success: true });
        });
        return true;
    }
});

// Badge management
chrome.tabs.onActivated.addListener(async (activeInfo) => {
    updateBadge(activeInfo.tabId);
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    if (changeInfo.status === 'complete') {
        updateBadge(tabId);
    }
});

async function updateBadge(tabId) {
    try {
        const result = await chrome.storage.local.get('currentPageLoad');
        if (result.currentPageLoad && result.currentPageLoad.loadTime) {
            const loadTime = result.currentPageLoad.loadTime;
            let badgeText = '';
            let badgeColor = '#4CAF50'; // Green
            
            if (loadTime > 5000) {
                badgeText = '!!!';
                badgeColor = '#F44336'; // Red
            } else if (loadTime > 3000) {
                badgeText = '!!';
                badgeColor = '#FF9800'; // Orange
            } else if (loadTime > 1000) {
                badgeText = '!';
                badgeColor = '#FFC107'; // Yellow
            }
            
            chrome.action.setBadgeText({ text: badgeText, tabId: tabId });
            chrome.action.setBadgeBackgroundColor({ color: badgeColor, tabId: tabId });
        } else {
            chrome.action.setBadgeText({ text: '', tabId: tabId });
        }
    } catch (error) {
        // Ignore errors (tab might be closed)
    }
}