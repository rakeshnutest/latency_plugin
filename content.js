(function() {
    // Configuration
    const ESTIMATED_THRESHOLD_MS = 3000;
    const CHECK_INTERVAL = 500;
    
    let pageLoadData = {
        startTime: performance.now(),
        loadTime: null,
        slowResources: [],
        isSlowLoad: false,
        url: window.location.href,
        navigationTiming: {
            domContentLoaded: null,
            loadComplete: null,
            domInteractive: null,
            firstPaint: null,
            firstContentfulPaint: null
        }
    };

    // Enhanced loading detection - extremely thorough
    let isPageFullyLoaded = false;
    let lastResourceCount = 0;
    let stableResourceCount = 0;
    let lastNetworkActivity = performance.now();
    let networkIdleThreshold = 8000; // 8 seconds of network idle for extremely thorough detection
    let activeRequests = 0;
    let lastDOMChange = performance.now();
    let domIdleThreshold = 5000; // 5 seconds of DOM idle for extremely thorough detection
    let isTimerStopped = false;
    let isTimerReset = false;
    let loadingStartTime = performance.now();
    let resourceStabilityChecks = 0;
    let requiredStabilityChecks = 15; // Need 15 consecutive stable checks (7.5 seconds)
    let userMarkedDone = false;
    let userDoneTime = null;

    // Track AJAX/Fetch requests
    const originalXHROpen = XMLHttpRequest.prototype.open;
    const originalXHRSend = XMLHttpRequest.prototype.send;
    const originalFetch = window.fetch;

    // Override XMLHttpRequest
    XMLHttpRequest.prototype.open = function(...args) {
        this._pageLoadMonitor = true;
        return originalXHROpen.apply(this, args);
    };

    XMLHttpRequest.prototype.send = function(...args) {
        if (this._pageLoadMonitor) {
            activeRequests++;
            lastNetworkActivity = performance.now();
            
            const onComplete = () => {
                activeRequests = Math.max(0, activeRequests - 1);
                lastNetworkActivity = performance.now();
            };
            
            this.addEventListener('load', onComplete);
            this.addEventListener('error', onComplete);
            this.addEventListener('abort', onComplete);
        }
        return originalXHRSend.apply(this, args);
    };

    // Override fetch
    if (originalFetch) {
        window.fetch = function(...args) {
            activeRequests++;
            lastNetworkActivity = performance.now();
            
            return originalFetch.apply(this, args).finally(() => {
                activeRequests = Math.max(0, activeRequests - 1);
                lastNetworkActivity = performance.now();
            });
        };
    }

    // Monitor DOM changes
    const domObserver = new MutationObserver((mutations) => {
        let significantChange = false;
        mutations.forEach((mutation) => {
            // Check for significant DOM changes (new elements, not just attribute changes)
            if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
                for (let node of mutation.addedNodes) {
                    if (node.nodeType === Node.ELEMENT_NODE) {
                        significantChange = true;
                        break;
                    }
                }
            }
        });
        
        if (significantChange) {
            lastDOMChange = performance.now();
        }
    });

    // Start observing DOM changes
    if (document.body) {
        domObserver.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: false
        });
    } else {
        document.addEventListener('DOMContentLoaded', () => {
            domObserver.observe(document.body, {
                childList: true,
                subtree: true,
                attributes: false
            });
        });
    }

    // Create visual indicator
    const warningBar = document.createElement('div');
    warningBar.id = 'slow-load-highlight';
    Object.assign(warningBar.style, {
        position: 'fixed',
        top: '0',
        left: '0',
        width: '100%',
        height: '5px',
        backgroundColor: '#ff4b2b',
        zIndex: '9999',
        display: 'none',
        transition: 'all 0.3s ease',
        boxShadow: '0 2px 10px rgba(255, 75, 43, 0.5)'
    });

    // Create live counter display container
    const counterContainer = document.createElement('div');
    counterContainer.id = 'page-load-counter-container';
    Object.assign(counterContainer.style, {
        position: 'fixed',
        top: '10px',
        right: '10px',
        zIndex: '10000',
        display: 'flex',
        flexDirection: 'column',
        gap: '4px',
        fontFamily: 'monospace'
    });

    // Create main counter display
    const counterDisplay = document.createElement('div');
    counterDisplay.id = 'page-load-counter';
    Object.assign(counterDisplay.style, {
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        color: '#fff',
        padding: '8px 12px',
        borderRadius: '6px',
        fontSize: '14px',
        fontWeight: 'bold',
        boxShadow: '0 2px 10px rgba(0, 0, 0, 0.3)',
        border: '1px solid rgba(255, 255, 255, 0.2)',
        cursor: 'default',
        userSelect: 'none'
    });
    counterDisplay.textContent = '⏱️ Loading: 0.00s';

    // Create control buttons container
    const controlsContainer = document.createElement('div');
    Object.assign(controlsContainer.style, {
        display: 'flex',
        gap: '2px'
    });

    // Create stop button
    const stopButton = document.createElement('button');
    stopButton.textContent = '⏸️ Stop';
    Object.assign(stopButton.style, {
        backgroundColor: 'rgba(255, 193, 7, 0.9)',
        color: '#000',
        border: 'none',
        padding: '4px 8px',
        borderRadius: '4px',
        fontSize: '11px',
        fontWeight: 'bold',
        cursor: 'pointer',
        fontFamily: 'monospace'
    });

    // Create reset button
    const resetButton = document.createElement('button');
    resetButton.textContent = '🔄 Reset';
    Object.assign(resetButton.style, {
        backgroundColor: 'rgba(108, 117, 125, 0.9)',
        color: '#fff',
        border: 'none',
        padding: '4px 8px',
        borderRadius: '4px',
        fontSize: '11px',
        fontWeight: 'bold',
        cursor: 'pointer',
        fontFamily: 'monospace'
    });

    // Create close button
    const closeButton = document.createElement('button');
    closeButton.textContent = '✕';
    Object.assign(closeButton.style, {
        backgroundColor: 'rgba(220, 53, 69, 0.9)',
        color: '#fff',
        border: 'none',
        padding: '4px 8px',
        borderRadius: '4px',
        fontSize: '11px',
        fontWeight: 'bold',
        cursor: 'pointer',
        fontFamily: 'monospace',
        minWidth: '24px'
    });

    // Create user "Mark Done" button
    const userDoneButton = document.createElement('button');
    userDoneButton.textContent = '✓ Mark Done';
    Object.assign(userDoneButton.style, {
        backgroundColor: 'rgba(25, 135, 84, 0.9)',
        color: '#fff',
        border: 'none',
        padding: '6px 12px',
        borderRadius: '4px',
        fontSize: '11px',
        fontWeight: 'bold',
        cursor: 'pointer',
        fontFamily: 'monospace',
        marginTop: '4px',
        width: '100%'
    });

    // Add button functionality
    stopButton.addEventListener('click', () => {
        // Don't allow interaction if loading is complete
        if (isPageFullyLoaded || stopButton.disabled) {
            return;
        }
        
        // Stop the timer completely
        isTimerStopped = true;
        isPageFullyLoaded = true; // Mark as finished to stop all monitoring
        
        // Capture the exact current time
        const currentTime = performance.now();
        const elapsed = currentTime - pageLoadData.startTime;
        const elapsedSeconds = (elapsed / 1000).toFixed(2);
        
        // Update display to show stopped state
        counterDisplay.textContent = `⏹️ Stopped: ${elapsedSeconds}s`;
        counterDisplay.style.backgroundColor = 'rgba(220, 53, 69, 0.9)';
        counterDisplay.style.color = '#fff';
        
        // Update stop button to show it's stopped
        stopButton.textContent = '⏹️ Stopped';
        stopButton.style.backgroundColor = 'rgba(108, 117, 125, 0.9)';
        stopButton.style.color = '#fff';
        stopButton.disabled = true;
        stopButton.style.cursor = 'default';
        
        // Store the stopped time
        pageLoadData.loadTime = elapsed;
        
        console.log(`[Page Load Monitor] Timer stopped at ${elapsedSeconds}s by user`);
    });

    resetButton.addEventListener('click', () => {
        // Reset timer completely
        pageLoadData.startTime = performance.now();
        isTimerStopped = false;
        isTimerReset = true;
        isPageFullyLoaded = false;
        lastNetworkActivity = performance.now();
        lastDOMChange = performance.now();
        activeRequests = 0;
        lastResourceCount = 0;
        
        // Reset button states
        stopButton.textContent = '⏸️ Stop';
        stopButton.style.backgroundColor = 'rgba(255, 193, 7, 0.9)';
        stopButton.style.color = '#000';
        stopButton.disabled = false;
        stopButton.style.cursor = 'pointer';
        
        // Reset counter display to exactly 0.00s
        counterDisplay.textContent = '⏱️ Loading: 0.00s';
        counterDisplay.style.backgroundColor = 'rgba(0, 0, 0, 0.8)';
        counterDisplay.style.color = '#fff';
        
        // Hide warning bar
        if (warningBar) {
            warningBar.style.display = 'none';
        }
        
        // Reset all load states
        pageLoadData.isSlowLoad = false;
        pageLoadData.loadTime = null;
        
        // Reset user done state
        userMarkedDone = false;
        userDoneTime = null;
        userDoneButton.textContent = '✓ Mark Done';
        userDoneButton.style.backgroundColor = 'rgba(25, 135, 84, 0.9)';
        userDoneButton.disabled = false;
        userDoneButton.style.cursor = 'pointer';
        
        console.log('[Page Load Monitor] Timer reset to 0.00s by user');
    });

    // Add hover effects
    stopButton.addEventListener('mouseenter', () => {
        stopButton.style.transform = 'scale(1.05)';
    });
    stopButton.addEventListener('mouseleave', () => {
        stopButton.style.transform = 'scale(1)';
    });

    resetButton.addEventListener('mouseenter', () => {
        resetButton.style.transform = 'scale(1.05)';
    });
    resetButton.addEventListener('mouseleave', () => {
        resetButton.style.transform = 'scale(1)';
    });

    // Close button functionality
    closeButton.addEventListener('click', () => {
        if (counterContainer && counterContainer.parentNode) {
            counterContainer.style.opacity = '0';
            setTimeout(() => counterContainer.remove(), 300);
        }
        console.log('[Page Load Monitor] Timer manually closed by user');
    });

    closeButton.addEventListener('mouseenter', () => {
        closeButton.style.transform = 'scale(1.05)';
        closeButton.style.backgroundColor = 'rgba(200, 35, 51, 0.9)';
    });
    closeButton.addEventListener('mouseleave', () => {
        closeButton.style.transform = 'scale(1)';
        closeButton.style.backgroundColor = 'rgba(220, 53, 69, 0.9)';
    });

    // User done button functionality
    userDoneButton.addEventListener('click', () => {
        if (!userMarkedDone) {
            // Capture user's done time
            const currentTime = performance.now();
            const elapsed = currentTime - pageLoadData.startTime;
            userDoneTime = elapsed;
            userMarkedDone = true;
            
            const elapsedSeconds = (elapsed / 1000).toFixed(2);
            
            // Update button to show captured time
            userDoneButton.textContent = `✓ User: ${elapsedSeconds}s`;
            userDoneButton.style.backgroundColor = 'rgba(13, 110, 253, 0.9)';
            userDoneButton.disabled = true;
            userDoneButton.style.cursor = 'default';
            
            console.log(`[Page Load Monitor] User marked done at ${elapsedSeconds}s`);
        }
    });

    userDoneButton.addEventListener('mouseenter', () => {
        if (!userMarkedDone) {
            userDoneButton.style.transform = 'scale(1.02)';
            userDoneButton.style.backgroundColor = 'rgba(20, 108, 67, 0.9)';
        }
    });
    
    userDoneButton.addEventListener('mouseleave', () => {
        if (!userMarkedDone) {
            userDoneButton.style.transform = 'scale(1)';
            userDoneButton.style.backgroundColor = 'rgba(25, 135, 84, 0.9)';
        }
    });

    // Assemble the counter
    controlsContainer.appendChild(stopButton);
    controlsContainer.appendChild(resetButton);
    controlsContainer.appendChild(closeButton);
    counterContainer.appendChild(counterDisplay);
    counterContainer.appendChild(controlsContainer);
    counterContainer.appendChild(userDoneButton);
    
    // Wait for DOM to be available before appending
    if (document.documentElement) {
        document.documentElement.appendChild(warningBar);
        document.documentElement.appendChild(counterContainer);
    } else {
        document.addEventListener('DOMContentLoaded', () => {
            document.documentElement.appendChild(warningBar);
            document.documentElement.appendChild(counterContainer);
        });
    }

    // Very thorough page loading detection - waits for everything
    function isPageCompletelyLoaded() {
        // Must have basic document complete first
        if (document.readyState !== 'complete') {
            resourceStabilityChecks = 0;
            return false;
        }

        // Get current resource state
        const resources = performance.getEntriesByType('resource');
        const currentResourceCount = resources.length;
        
        // Reset stability if new resources appear
        if (currentResourceCount > lastResourceCount) {
            lastResourceCount = currentResourceCount;
            lastNetworkActivity = performance.now();
            resourceStabilityChecks = 0;
            console.log(`[Page Load Monitor] New resources detected: ${currentResourceCount} total`);
            return false;
        }

        // Check for any active network requests
        if (activeRequests > 0) {
            resourceStabilityChecks = 0;
            console.log(`[Page Load Monitor] Active requests: ${activeRequests}`);
            return false;
        }

        // Check for ongoing resource loading (any resource without responseEnd)
        const pendingResources = resources.filter(resource => 
            resource.responseEnd === 0 || 
            (resource.fetchStart > 0 && resource.responseEnd === 0)
        );
        
        if (pendingResources.length > 0) {
            resourceStabilityChecks = 0;
            lastNetworkActivity = performance.now();
            console.log(`[Page Load Monitor] Pending resources: ${pendingResources.length}`);
            return false;
        }

        // Check network idle period - must be longer for thorough detection
        const timeSinceLastActivity = performance.now() - lastNetworkActivity;
        if (timeSinceLastActivity < networkIdleThreshold) {
            resourceStabilityChecks = 0;
            return false;
        }

        // Check DOM stability - must be stable for longer period
        const timeSinceLastDOMChange = performance.now() - lastDOMChange;
        if (timeSinceLastDOMChange < domIdleThreshold) {
            resourceStabilityChecks = 0;
            return false;
        }

        // Thorough element checks
        
        // Images (including lazy-loaded and background images)
        const images = document.querySelectorAll('img, [style*="background-image"], [data-src]');
        for (let img of images) {
            if (img.tagName === 'IMG') {
                if (!img.complete || img.naturalWidth === 0) {
                    resourceStabilityChecks = 0;
                    console.log(`[Page Load Monitor] Image still loading: ${img.src || img.dataset.src}`);
                    return false;
                }
            }
        }

        // Videos and audio
        const media = document.querySelectorAll('video, audio');
        for (let element of media) {
            if (element.readyState < 3 && !element.paused) { // HAVE_FUTURE_DATA or higher
                resourceStabilityChecks = 0;
                console.log(`[Page Load Monitor] Media still loading: ${element.src}`);
                return false;
            }
        }

        // Stylesheets
        const stylesheets = document.querySelectorAll('link[rel="stylesheet"]');
        for (let stylesheet of stylesheets) {
            if (!stylesheet.sheet) {
                resourceStabilityChecks = 0;
                console.log(`[Page Load Monitor] Stylesheet still loading: ${stylesheet.href}`);
                return false;
            }
        }

        // Web fonts
        if (document.fonts && document.fonts.status !== 'loaded') {
            resourceStabilityChecks = 0;
            console.log(`[Page Load Monitor] Fonts still loading: ${document.fonts.status}`);
            return false;
        }

        // Iframes (with extended timeout)
        const iframes = document.querySelectorAll('iframe');
        for (let i = 0; i < iframes.length; i++) {
            const iframe = iframes[i];
            try {
                if (iframe.contentDocument && iframe.contentDocument.readyState !== 'complete') {
                    resourceStabilityChecks = 0;
                    console.log(`[Page Load Monitor] Iframe still loading: ${iframe.src || 'unknown'}`);
                    return false;
                }
            } catch (e) {
                // Cross-origin iframe - give it more time
                const timeSinceStart = performance.now() - loadingStartTime;
                if (timeSinceStart < 20000) { // Extended to 20 seconds for iframes
                    resourceStabilityChecks = 0;
                    return false;
                }
            }
        }

        // Check for lazy loading indicators
        const lazyElements = document.querySelectorAll('[loading="lazy"], [data-lazy], .lazy, .lazyload');
        for (let element of lazyElements) {
            if (element.tagName === 'IMG' && (!element.complete || element.naturalWidth === 0)) {
                resourceStabilityChecks = 0;
                console.log(`[Page Load Monitor] Lazy element still loading: ${element.src || element.dataset.src}`);
                return false;
            }
        }

        // Check for loading spinners, indicators, and loading text
        const loadingSelectors = [
            '.loading', '.spinner', '.loader', '.load-more',
            '[class*="load"]', '[class*="spin"]', '[class*="progress"]',
            '[data-loading]', '[aria-busy="true"]', '.busy',
            '.fetching', '.refreshing', '.updating', '.processing'
        ];
        
        const loadingIndicators = document.querySelectorAll(loadingSelectors.join(', '));
        const visibleLoaders = Array.from(loadingIndicators).filter(el => {
            const style = window.getComputedStyle(el);
            return style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0';
        });
        
        if (visibleLoaders.length > 0) {
            resourceStabilityChecks = 0;
            console.log(`[Page Load Monitor] Loading indicators still visible: ${visibleLoaders.length}`);
            return false;
        }

        // Check for loading text content
        const loadingTextPatterns = [
            /loading/i, /please wait/i, /fetching/i, /processing/i,
            /updating/i, /refreshing/i, /initializing/i, /preparing/i
        ];
        
        const textElements = document.querySelectorAll('*');
        for (let i = 0; i < textElements.length; i++) {
            const element = textElements[i];
            if (element.children.length === 0) { // Only check leaf text nodes
                const text = element.textContent || element.innerText || '';
                if (text.trim().length > 0) {
                    for (let pattern of loadingTextPatterns) {
                        if (pattern.test(text)) {
                            const style = window.getComputedStyle(element);
                            if (style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0') {
                                resourceStabilityChecks = 0;
                                console.log(`[Page Load Monitor] Loading text detected: "${text.trim()}"`);
                                return false;
                            }
                        }
                    }
                }
            }
        }

        // Check for empty content areas that should have content
        const contentSelectors = [
            'main', '.main', '#main', '.content', '#content',
            '.container', '.wrapper', '[role="main"]', 'article',
            '.data-table', 'table', '.list', '.grid', '.cards'
        ];
        
        for (let selector of contentSelectors) {
            const elements = document.querySelectorAll(selector);
            for (let i = 0; i < elements.length; i++) {
                const element = elements[i];
                const style = window.getComputedStyle(element);
                if (style.display !== 'none' && style.visibility !== 'hidden') {
                    const textContent = element.textContent || element.innerText || '';
                    const hasImages = element.querySelectorAll('img').length > 0;
                    const hasInputs = element.querySelectorAll('input, select, textarea, button').length > 0;
                    
                    // If it's a large visible element with very little content, it might still be loading
                    if (element.offsetHeight > 100 && element.offsetWidth > 200) {
                        if (textContent.trim().length < 50 && !hasImages && !hasInputs) {
                            resourceStabilityChecks = 0;
                            console.log(`[Page Load Monitor] Large content area appears empty: ${selector}`);
                            return false;
                        }
                    }
                }
            }
        }

        // Check for skeleton loaders or placeholder content
        const skeletonSelectors = [
            '.skeleton', '.placeholder', '.shimmer', '[class*="skeleton"]',
            '[class*="placeholder"]', '[class*="shimmer"]', '.loading-placeholder'
        ];
        
        const skeletonElements = document.querySelectorAll(skeletonSelectors.join(', '));
        const visibleSkeletons = Array.from(skeletonElements).filter(el => {
            const style = window.getComputedStyle(el);
            return style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0';
        });
        
        if (visibleSkeletons.length > 0) {
            resourceStabilityChecks = 0;
            console.log(`[Page Load Monitor] Skeleton/placeholder content still visible: ${visibleSkeletons.length}`);
            return false;
        }

        // Check for recent fetch/XHR activity in performance timeline
        const navigationEntry = performance.getEntriesByType('navigation')[0];
        if (navigationEntry) {
            const recentResources = resources.filter(resource => {
                const timeSinceResourceStart = performance.now() - resource.fetchStart;
                return timeSinceResourceStart < networkIdleThreshold * 2; // Double the threshold for safety
            });
            
            if (recentResources.length > 0) {
                resourceStabilityChecks = 0;
                console.log(`[Page Load Monitor] Recent network activity detected`);
                return false;
            }
        }

        // Check for application-specific loading states
        // Look for common SPA (Single Page Application) loading patterns
        const appLoadingChecks = [
            // Check if main content areas have meaningful content
            () => {
                const mainContent = document.querySelector('main, #main, .main-content, [role="main"]');
                if (mainContent) {
                    const contentText = mainContent.textContent || mainContent.innerText || '';
                    const hasContent = contentText.trim().length > 100; // At least 100 characters of content
                    const hasElements = mainContent.querySelectorAll('*').length > 5; // At least some elements
                    
                    if (!hasContent || !hasElements) {
                        console.log(`[Page Load Monitor] Main content area appears incomplete`);
                        return false;
                    }
                }
                return true;
            },
            
            // Check for data tables or lists that might be loading
            () => {
                const dataTables = document.querySelectorAll('table, .data-table, .table');
                for (let i = 0; i < dataTables.length; i++) {
                    const table = dataTables[i];
                    const style = window.getComputedStyle(table);
                    if (style.display !== 'none' && style.visibility !== 'hidden') {
                        const rows = table.querySelectorAll('tr, .row, .table-row');
                        if (rows.length < 2) { // Less than header + 1 data row
                            console.log(`[Page Load Monitor] Data table appears empty or loading`);
                            return false;
                        }
                    }
                }
                return true;
            },
            
            // Check for navigation or menu items that should be loaded
            () => {
                const navElements = document.querySelectorAll('nav, .nav, .navigation, .menu');
                for (let i = 0; i < navElements.length; i++) {
                    const nav = navElements[i];
                    const style = window.getComputedStyle(nav);
                    if (style.display !== 'none' && style.visibility !== 'hidden') {
                        const links = nav.querySelectorAll('a, button, .nav-item');
                        if (links.length === 0) {
                            console.log(`[Page Load Monitor] Navigation menu appears empty`);
                            return false;
                        }
                    }
                }
                return true;
            }
        ];
        
        // Run all application-specific checks
        for (let i = 0; i < appLoadingChecks.length; i++) {
            if (!appLoadingChecks[i]()) {
                resourceStabilityChecks = 0;
                return false;
            }
        }

        // Require multiple consecutive stable checks
        resourceStabilityChecks++;
        if (resourceStabilityChecks < requiredStabilityChecks) {
            console.log(`[Page Load Monitor] Stability check ${resourceStabilityChecks}/${requiredStabilityChecks} - waiting for complete stability`);
            return false;
        }

        // All checks passed and we have sufficient stability
        console.log(`[Page Load Monitor] All loading checks passed - page is truly complete after ${requiredStabilityChecks} stability checks`);
        return true;
    }

    // Monitor page load progress with enhanced detection
    const monitor = setInterval(() => {
        // Skip if timer is stopped or page is fully loaded
        if (isTimerStopped || isPageFullyLoaded) {
            return;
        }

        const currentTime = performance.now();
        const elapsed = currentTime - pageLoadData.startTime;
        const elapsedSeconds = (elapsed / 1000).toFixed(2);

        // Check if page is completely loaded
        const isCompletelyLoaded = isPageCompletelyLoaded();
        
        // Update live counter only if not stopped and not fully loaded
        if (counterDisplay && !isTimerStopped && !isPageFullyLoaded) {
            if (!isCompletelyLoaded) {
                if (document.readyState === 'complete') {
                    counterDisplay.textContent = `🔄 Finishing: ${elapsedSeconds}s`;
                    counterDisplay.style.backgroundColor = 'rgba(52, 152, 219, 0.9)';
                } else {
                    counterDisplay.textContent = `⏱️ Loading: ${elapsedSeconds}s`;
                    counterDisplay.style.backgroundColor = 'rgba(0, 0, 0, 0.8)';
                }
                counterDisplay.style.color = '#fff';
            }
        }

        // Check for slow loading threshold
        if (!isCompletelyLoaded && elapsed > ESTIMATED_THRESHOLD_MS && !pageLoadData.isSlowLoad && !isTimerStopped) {
            pageLoadData.isSlowLoad = true;
            warningBar.style.display = 'block';
            console.warn(`[Page Load Monitor] Page exceeded ${ESTIMATED_THRESHOLD_MS}ms threshold`);
            
            // Update counter to show slow load
            if (counterDisplay && !isTimerStopped) {
                counterDisplay.style.backgroundColor = 'rgba(231, 76, 60, 0.9)';
                if (document.readyState === 'complete') {
                    counterDisplay.textContent = `🐌 Slow finish: ${elapsedSeconds}s`;
                } else {
                    counterDisplay.textContent = `🐌 Slow: ${elapsedSeconds}s`;
                }
            }
        }

        // Handle page completion
        if (isCompletelyLoaded && !isPageFullyLoaded && !isTimerStopped) {
            // Page finished loading completely - STOP the timer
            pageLoadData.loadTime = elapsed;
            isPageFullyLoaded = true;
            
            // Update counter to show final loaded state
            if (counterDisplay) {
                counterDisplay.textContent = `✅ Loaded: ${elapsedSeconds}s`;
                counterDisplay.style.backgroundColor = 'rgba(46, 204, 113, 0.9)';
                counterDisplay.style.color = '#fff';
            }
            
            // Update stop button to show loading is complete
            stopButton.textContent = '✅ Done';
            stopButton.style.backgroundColor = 'rgba(46, 204, 113, 0.9)';
            stopButton.style.color = '#fff';
            stopButton.disabled = true;
            stopButton.style.cursor = 'default';
            
            if (pageLoadData.isSlowLoad) {
                warningBar.style.backgroundColor = '#2ecc71';
                setTimeout(() => {
                    if (warningBar && warningBar.parentNode) warningBar.remove();
                }, 2000);
            } else {
                if (warningBar && warningBar.parentNode) warningBar.remove();
            }
            
            console.log(`[Page Load Monitor] Page completely loaded in ${elapsedSeconds}s - Timer stopped`);
            
            // Analyze resources now that loading is complete
            analyzeResources();
            
            // DON'T hide the counter - keep it on screen always
            // User can manually close it if needed
        }
    }, CHECK_INTERVAL);

    function analyzeResources() {
        try {
            // Check if monitoring has been reset
            if (window.pageLoadMonitorReset) {
                console.log('[Page Load Monitor] Skipping analysis - monitoring was reset');
                return;
            }
            
            // Get all resource timing entries
            const resources = performance.getEntriesByType('resource');
            
            // Calculate load time for each resource and sort by duration
            const resourceData = resources.map(resource => {
                // Use responseEnd - requestStart for more accurate timing
                // This represents the actual time spent loading the resource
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
                    type: getResourceType(resource.name, resource.initiatorType),
                    // Add timing breakdown for debugging
                    timings: {
                        fetchStart: Math.round(resource.fetchStart || 0),
                        requestStart: Math.round(resource.requestStart || 0),
                        responseStart: Math.round(resource.responseStart || 0),
                        responseEnd: Math.round(resource.responseEnd || 0)
                    }
                };
            }).filter(resource => resource.duration > 0 && resource.duration < 60000); // Filter out unrealistic durations

            // Sort by duration and get top 5
            resourceData.sort((a, b) => b.duration - a.duration);
            pageLoadData.slowResources = resourceData.slice(0, 5);

            // Store data for popup
            storePageLoadData();
            
            console.log('[Page Load Monitor] Analysis complete:', pageLoadData);
        } catch (error) {
            console.error('[Page Load Monitor] Error analyzing resources:', error);
        }
    }

    function getResourceType(url, initiatorType) {
        if (initiatorType) return initiatorType;
        
        const extension = url.split('.').pop().toLowerCase();
        const typeMap = {
            'js': 'script',
            'css': 'stylesheet',
            'png': 'img', 'jpg': 'img', 'jpeg': 'img', 'gif': 'img', 'svg': 'img', 'webp': 'img',
            'woff': 'font', 'woff2': 'font', 'ttf': 'font', 'otf': 'font',
            'mp4': 'video', 'webm': 'video', 'ogg': 'video',
            'mp3': 'audio', 'wav': 'audio', 'ogg': 'audio'
        };
        
        return typeMap[extension] || 'other';
    }

    function storePageLoadData() {
        // Store in Chrome storage for popup access
        if (typeof chrome !== 'undefined' && chrome.storage) {
            chrome.storage.local.set({
                [`pageLoad_${Date.now()}`]: pageLoadData
            });
            
            // Also store as current page data
            chrome.storage.local.set({
                currentPageLoad: pageLoadData
            });
        }
    }

    // Listen for navigation events to reset data
    window.addEventListener('beforeunload', () => {
        clearInterval(monitor);
        if (domObserver) {
            domObserver.disconnect();
        }
        if (warningBar && warningBar.parentNode) {
            warningBar.remove();
        }
        if (counterContainer && counterContainer.parentNode) {
            counterContainer.remove();
        }
    });

    // Store interval globally for reset functionality
    window.pageLoadMonitorInterval = monitor;

    // Add reset function to window for external access
    window.resetPageLoadMonitor = function() {
        // Clear the monitoring interval
        clearInterval(monitor);
        window.pageLoadMonitorInterval = null;
        
        // Disconnect observers
        if (domObserver) {
            domObserver.disconnect();
        }
        
        // Remove warning bar and counter
        if (warningBar && warningBar.parentNode) {
            warningBar.remove();
        }
        if (counterContainer && counterContainer.parentNode) {
            counterContainer.remove();
        }
        
        // Reset page load data to null state
        pageLoadData = {
            startTime: null,
            loadTime: null,
            slowResources: [],
            isSlowLoad: false,
            url: window.location.href,
            navigationTiming: {
                domContentLoaded: null,
                loadComplete: null,
                domInteractive: null,
                firstPaint: null,
                firstContentfulPaint: null
            }
        };
        
        // Reset user done state
        userMarkedDone = false;
        userDoneTime = null;
        
        // Mark as reset to prevent data collection
        window.pageLoadMonitorReset = true;
        
        console.log('[Page Load Monitor] Page monitoring completely reset - reload page to restart');
        return true;
    };

    // Performance observer for additional resource monitoring
    if ('PerformanceObserver' in window) {
        try {
            const observer = new PerformanceObserver((list) => {
                for (const entry of list.getEntries()) {
                    if (entry.entryType === 'navigation') {
                        // Update navigation timing while preserving paint timings
                        pageLoadData.navigationTiming = {
                            ...pageLoadData.navigationTiming,
                            domContentLoaded: entry.domContentLoadedEventEnd - entry.domContentLoadedEventStart,
                            loadComplete: entry.loadEventEnd - entry.loadEventStart,
                            domInteractive: entry.domInteractive - entry.fetchStart
                        };
                    }
                    
                    if (entry.entryType === 'paint') {
                        // Ensure navigationTiming object exists
                        if (!pageLoadData.navigationTiming) {
                            pageLoadData.navigationTiming = {
                                domContentLoaded: null,
                                loadComplete: null,
                                domInteractive: null,
                                firstPaint: null,
                                firstContentfulPaint: null
                            };
                        }
                        
                        if (entry.name === 'first-paint') {
                            pageLoadData.navigationTiming.firstPaint = entry.startTime;
                        } else if (entry.name === 'first-contentful-paint') {
                            pageLoadData.navigationTiming.firstContentfulPaint = entry.startTime;
                        }
                    }
                }
            });
            
            observer.observe({ entryTypes: ['navigation', 'paint'] });
        } catch (error) {
            console.log('[Page Load Monitor] PerformanceObserver not fully supported');
        }
    }
})();