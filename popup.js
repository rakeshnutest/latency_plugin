document.addEventListener('DOMContentLoaded', function() {
    const elements = {
        loadTime: document.getElementById('loadTime'),
        loadTimeUnit: document.getElementById('loadTimeUnit'),
        statusIndicator: document.getElementById('statusIndicator'),
        statusText: document.getElementById('statusText'),
        resourcesList: document.getElementById('resourcesList'),
        additionalMetrics: document.getElementById('additionalMetrics'),
        domContentLoaded: document.getElementById('domContentLoaded'),
        firstPaint: document.getElementById('firstPaint'),
        firstContentfulPaint: document.getElementById('firstContentfulPaint'),
        refreshBtn: document.getElementById('refreshBtn'),
        resetBtn: document.getElementById('resetBtn'),
        urlDisplay: document.getElementById('urlDisplay')
    };

    // Load data on popup open
    loadPageData();

    // Button handlers
    elements.refreshBtn.addEventListener('click', loadPageData);
    elements.resetBtn.addEventListener('click', resetAllTimers);

    function loadPageData() {
        // Get current tab and load its data
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs[0]) {
                const currentTab = tabs[0];
                elements.urlDisplay.textContent = formatUrl(currentTab.url);
                
                // Load stored data for current page
                chrome.storage.local.get('currentPageLoad', (result) => {
                    if (result.currentPageLoad && result.currentPageLoad.url === currentTab.url) {
                        displayPageData(result.currentPageLoad);
                    } else {
                        // Try to inject content script and get fresh data
                        injectAndGetData(currentTab.id);
                    }
                });
            }
        });
    }

    function injectAndGetData(tabId) {
        // Execute content script to get current page data
        chrome.scripting.executeScript({
            target: { tabId: tabId },
            function: getCurrentPagePerformance
        }, (results) => {
            if (results && results[0] && results[0].result) {
                const pageData = results[0].result;
                if (pageData.loadTime !== null) {
                    displayPageData(pageData);
                    // Store the data
                    chrome.storage.local.set({ currentPageLoad: pageData });
                } else {
                    showNoData('Page is still loading...');
                }
            } else {
                showNoData('Unable to get performance data');
            }
        });
    }

    function getCurrentPagePerformance() {
        try {
            const navigationEntry = performance.getEntriesByType('navigation')[0];
            const resources = performance.getEntriesByType('resource');
            
            const pageData = {
                url: window.location.href,
                loadTime: navigationEntry ? navigationEntry.loadEventEnd - navigationEntry.fetchStart : null,
                slowResources: [],
                isSlowLoad: false,
                navigationTiming: {}
            };

            if (navigationEntry) {
                pageData.loadTime = Math.round(navigationEntry.loadEventEnd - navigationEntry.fetchStart);
                pageData.isSlowLoad = pageData.loadTime > 3000;
                
                pageData.navigationTiming = {
                    domContentLoaded: Math.round(navigationEntry.domContentLoadedEventEnd - navigationEntry.domContentLoadedEventStart),
                    loadComplete: Math.round(navigationEntry.loadEventEnd - navigationEntry.loadEventStart),
                    domInteractive: Math.round(navigationEntry.domInteractive - navigationEntry.fetchStart)
                };
            }

            // Get paint timings
            const paintEntries = performance.getEntriesByType('paint');
            paintEntries.forEach(entry => {
                if (entry.name === 'first-paint') {
                    pageData.navigationTiming.firstPaint = Math.round(entry.startTime);
                } else if (entry.name === 'first-contentful-paint') {
                    pageData.navigationTiming.firstContentfulPaint = Math.round(entry.startTime);
                }
            });

            // Analyze resources
            const resourceData = resources.map(resource => {
                const duration = resource.responseEnd - resource.fetchStart;
                return {
                    name: resource.name.split('/').pop() || resource.name,
                    url: resource.name,
                    duration: Math.round(duration),
                    size: resource.transferSize || 0,
                    type: getResourceType(resource.name, resource.initiatorType)
                };
            }).filter(resource => resource.duration > 0);

            resourceData.sort((a, b) => b.duration - a.duration);
            pageData.slowResources = resourceData.slice(0, 5);

            return pageData;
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
                'woff': 'font', 'woff2': 'font', 'ttf': 'font', 'otf': 'font'
            };
            
            return typeMap[extension] || 'other';
        }
    }

    function displayPageData(data) {
        // Display load time
        if (data.loadTime !== null) {
            const formattedTime = formatDurationSeparate(data.loadTime);
            elements.loadTime.textContent = formattedTime.value;
            elements.loadTimeUnit.textContent = formattedTime.unit;
            
            // Update status
            const statusDot = elements.statusIndicator.querySelector('.status-dot');
            if (data.loadTime > 3000) {
                statusDot.className = 'status-dot slow';
                elements.statusText.textContent = 'Slow load detected';
            } else if (data.loadTime > 1000) {
                statusDot.className = 'status-dot';
                elements.statusText.textContent = 'Moderate load time';
            } else {
                statusDot.className = 'status-dot fast';
                elements.statusText.textContent = 'Fast load time';
            }
        }

        // Display resources
        if (data.slowResources && data.slowResources.length > 0) {
            displayResources(data.slowResources);
        } else {
            showNoResources();
        }

        // Display additional metrics
        if (data.navigationTiming) {
            displayAdditionalMetrics(data.navigationTiming);
        }
    }

    function displayResources(resources) {
        elements.resourcesList.innerHTML = '';
        
        resources.forEach((resource, index) => {
            const resourceItem = document.createElement('div');
            resourceItem.className = 'resource-item';
            
            resourceItem.innerHTML = `
                <div class="resource-info">
                    <div class="resource-name" title="${resource.url}">${resource.name}</div>
                    <div class="resource-type">${resource.type}</div>
                </div>
                <div class="resource-duration">${formatDuration(resource.duration)}</div>
            `;
            
            elements.resourcesList.appendChild(resourceItem);
        });
    }

    function displayAdditionalMetrics(timing) {
        if (timing.domContentLoaded !== undefined) {
            elements.domContentLoaded.textContent = formatDuration(timing.domContentLoaded);
        }
        if (timing.firstPaint !== undefined && timing.firstPaint !== null) {
            elements.firstPaint.textContent = formatDuration(timing.firstPaint);
        }
        if (timing.firstContentfulPaint !== undefined && timing.firstContentfulPaint !== null) {
            elements.firstContentfulPaint.textContent = formatDuration(timing.firstContentfulPaint);
        }
        
        elements.additionalMetrics.style.display = 'block';
    }

    function showNoData(message = 'No data available') {
        elements.loadTime.textContent = '--';
        elements.loadTimeUnit.textContent = '--';
        elements.statusText.textContent = message;
        elements.resourcesList.innerHTML = `<div class="no-data">${message}</div>`;
        elements.additionalMetrics.style.display = 'none';
    }

    function showNoResources() {
        elements.resourcesList.innerHTML = '<div class="no-data">No slow resources detected</div>';
    }

    function formatDuration(ms) {
        if (ms < 1000) {
            return `${ms}ms`;
        } else {
            return `${(ms / 1000).toFixed(2)}s`;
        }
    }

    function formatDurationSeparate(ms) {
        if (ms < 1000) {
            return {
                value: ms.toString(),
                unit: 'milliseconds'
            };
        } else {
            return {
                value: (ms / 1000).toFixed(2),
                unit: 'seconds'
            };
        }
    }

    function formatUrl(url) {
        try {
            const urlObj = new URL(url);
            return urlObj.hostname + urlObj.pathname;
        } catch {
            return url;
        }
    }

    function resetAllTimers() {
        // Show confirmation dialog
        if (!confirm('Are you sure you want to reset all performance data and timers? This will clear all stored data and stop monitoring temporarily.')) {
            return;
        }

        // Send reset message to background script
        chrome.runtime.sendMessage({ action: 'resetTimers' }, (response) => {
            if (response && response.success) {
                console.log('[Page Load Monitor] Reset completed');
                
                // Reset the popup display immediately
                showNoData('All data cleared - monitoring paused');
                
                // Reset monitoring on current tab
                chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
                    if (tabs[0]) {
                        chrome.scripting.executeScript({
                            target: { tabId: tabs[0].id },
                            function: resetPageMonitoring
                        }, (results) => {
                            console.log('[Page Load Monitor] Page monitoring reset');
                            
                            // Show success message
                            elements.statusText.textContent = 'Reset complete - reload page to restart monitoring';
                            
                            // Don't auto-refresh data - let user manually reload page
                        });
                    }
                });
            }
        });
    }

    // Function to inject into page to reset monitoring
    function resetPageMonitoring() {
        // Clear any existing intervals
        if (window.pageLoadMonitorInterval) {
            clearInterval(window.pageLoadMonitorInterval);
            window.pageLoadMonitorInterval = null;
        }
        
        // Call the reset function if it exists
        if (window.resetPageLoadMonitor) {
            window.resetPageLoadMonitor();
        }
        
        // Remove warning bar and counter if they exist
        const existingBar = document.getElementById('slow-load-highlight');
        if (existingBar) {
            existingBar.remove();
        }
        
        const existingCounter = document.getElementById('page-load-counter-container');
        if (existingCounter) {
            existingCounter.remove();
        }
        
        // Reset performance marks and measures
        try {
            performance.clearMarks();
            performance.clearMeasures();
        } catch (e) {
            // Some browsers might not support this
        }
        
        // Mark page as reset
        window.pageLoadMonitorReset = true;
        
        console.log('[Page Load Monitor] Page monitoring completely reset - reload page to restart');
        return { success: true };
    }
});