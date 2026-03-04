# Page Load Monitor - Chrome Extension

A comprehensive Chrome extension that monitors page load times with real-time visual feedback and detailed performance analytics. Features live timing, user-controlled measurements, and identification of the slowest loading resources.

## 🚀 Features

### Real-Time Monitoring
- **Live Timer Display** - Shows current loading time in top-right corner
- **Visual Warning Bar** - Red bar appears for slow-loading pages (>3 seconds)
- **Interactive Controls** - Stop, Reset, Mark Done, and Close buttons
- **Dual Timing System** - Both automatic detection and user-controlled timing

### Performance Analytics
- **Total Load Time** - Complete page loading duration
- **Top 5 Slowest Resources** - Identifies bottleneck files with load times
- **Resource Types** - Scripts, stylesheets, images, fonts, etc.
- **Additional Metrics** - DOM Content Loaded, First Paint, First Contentful Paint
- **Load Status Indicators** - Fast, Moderate, Slow classifications

### Advanced Detection
- **Comprehensive Resource Monitoring** - All network requests, images, videos, fonts
- **AJAX/Fetch Tracking** - Dynamic content loading detection
- **DOM Stability Checks** - Waits for content to stabilize
- **Loading Indicator Detection** - Finds visible spinners and loading text
- **Content Completeness** - Ensures main content areas are populated

## 📦 Installation

### Method 1: Load Unpacked Extension (Recommended for Development)

1. **Download the Extension**
   ```bash
   git clone git@github.com:rakeshnutest/latency_plugin.git
   cd latency_plugin
   ```

2. **Open Chrome Extensions**
   - Navigate to `chrome://extensions/`
   - Enable "Developer mode" (toggle in top-right corner)

3. **Load the Extension**
   - Click "Load unpacked" button
   - Select the `chrome-page-load-monitor` folder
   - Extension will appear in your extensions list

4. **Verify Installation**
   - Look for the Page Load Monitor icon in your toolbar
   - Visit any website to see the live timer appear

### Method 2: Pack and Install

1. **Pack the Extension**
   - In Chrome extensions page (`chrome://extensions/`)
   - Click "Pack extension"
   - Select the `chrome-page-load-monitor` folder
   - Click "Pack Extension" to create `.crx` file

2. **Install Packed Extension**
   - Drag and drop the `.crx` file into Chrome
   - Confirm installation when prompted

## 🎯 How to Use

### Automatic Monitoring
The extension automatically monitors all web pages you visit:

- **Timer appears** in top-right corner when page starts loading
- **Color-coded status** shows loading performance:
  - 🔵 Blue: Normal loading
  - 🔵 Blue "Finishing": DOM complete, resources still loading  
  - 🔴 Red: Slow loading (>3 seconds)
  - 🟢 Green: Loading complete

### Interactive Controls

#### **Timer Controls**
```
┌─────────────────────────────┐
│  🔄 Finishing: 45.67s      │  ← Live timer
├─────────┬─────────┬────────┤
│⏸️ Stop  │🔄 Reset │   ✕   │  ← Control buttons
└─────────┴─────────┴────────┘
┌─────────────────────────────┐
│      ✓ Mark Done           │  ← User timing
└─────────────────────────────┘
```

#### **Button Functions**
- **⏸️ Stop** - Stops timer completely, shows final time
- **🔄 Reset** - Restarts timer from 0.00s
- **✕ Close** - Hides the timer display
- **✓ Mark Done** - Captures user's perceived completion time

### Detailed Analytics

1. **Click Extension Icon** in toolbar
2. **View Performance Data**:
   - Total load time with proper units (ms/seconds)
   - Load status (Fast/Moderate/Slow)
   - Top 5 slowest resources with individual load times
   - Additional performance metrics
   - Current page URL

3. **Use Control Buttons**:
   - **🔄 Refresh Data** - Reload current page metrics
   - **🗑️ Reset Timers** - Clear all stored data

## 📊 Performance Metrics Explained

### Load Time Classifications
- **Fast**: < 1 second (Green badge)
- **Moderate**: 1-3 seconds (Yellow badge !)
- **Slow**: 3-5 seconds (Orange badge !!)
- **Very Slow**: > 5 seconds (Red badge !!!)

### Timer States
- **⏱️ Loading: X.XXs** - Initial loading phase
- **🔄 Finishing: X.XXs** - DOM complete, resources still loading
- **🐌 Slow: X.XXs** - Slow loading detected (>3s)
- **⏹️ Stopped: X.XXs** - Manually stopped by user
- **✅ Loaded: X.XXs** - Automatically detected completion
- **✓ User: X.XXs** - User-marked completion time

### Resource Analysis
- **Resource Name** - File name or identifier
- **Resource Type** - Script, stylesheet, image, font, etc.
- **Load Duration** - Individual resource loading time
- **Size Information** - Transfer size when available

### Additional Metrics
- **DOM Content Loaded** - Time for HTML parsing completion
- **First Paint** - Time to first visual change
- **First Contentful Paint** - Time to first meaningful content
- **Load Complete** - Time for load event completion

## 🔧 Technical Details

### Architecture
- **Manifest V3** - Latest Chrome extension format
- **Content Script** - Injected monitoring and UI components
- **Background Script** - Data management and analysis
- **Popup Interface** - Detailed analytics display

### Detection Methods
- **Performance API** - Browser timing measurements
- **Resource Timing** - Individual resource load tracking
- **AJAX/Fetch Interception** - Dynamic content monitoring
- **DOM Mutation Observer** - Content change detection
- **Visual Element Analysis** - Loading indicator detection

### Thresholds (Configurable)
- **Slow Load Warning**: 3000ms (3 seconds)
- **Network Idle**: 8000ms (8 seconds of no activity)
- **DOM Idle**: 5000ms (5 seconds of no changes)
- **Stability Checks**: 15 consecutive stable checks required

## 🛠️ Development

### File Structure
```
chrome-page-load-monitor/
├── manifest.json          # Extension configuration
├── content.js            # Main monitoring script (976 lines)
├── background.js         # Service worker for data management
├── popup.html            # Extension popup interface
├── popup.css             # Popup styling (285 lines)
├── popup.js              # Popup functionality
├── icons/                # Extension icons
│   ├── icon16.png
│   ├── icon32.png
│   ├── icon48.png
│   ├── icon128.png
│   └── icon.svg
└── README.md             # This documentation
```

### Key Components

#### **Content Script (content.js)**
- Real-time timer display and controls
- Comprehensive loading detection
- AJAX/Fetch request tracking
- DOM mutation monitoring
- Visual loading indicator detection

#### **Background Script (background.js)**
- Performance data analysis
- Storage management
- Badge status updates
- Notification handling

#### **Popup Interface (popup.html/css/js)**
- Detailed performance analytics
- Resource breakdown display
- Control panel for settings
- Data export capabilities

### Permissions Required
- `activeTab` - Access current tab for performance data
- `storage` - Store performance metrics locally
- `scripting` - Inject monitoring scripts
- `notifications` - Show slow load alerts

## 🎨 Customization

### Modify Thresholds
Edit `content.js` to change detection thresholds:
```javascript
const ESTIMATED_THRESHOLD_MS = 3000; // Slow load warning
let networkIdleThreshold = 8000;     // Network idle detection
let domIdleThreshold = 5000;         // DOM stability detection
```

### Styling Changes
Modify `popup.css` for different appearance:
- Color schemes and gradients
- Layout and spacing
- Typography and fonts
- Animation effects

### Detection Sensitivity
Adjust stability requirements in `content.js`:
```javascript
let requiredStabilityChecks = 15; // Consecutive stable checks needed
```

## 🐛 Troubleshooting

### Extension Not Loading
1. Ensure Developer Mode is enabled in `chrome://extensions/`
2. Check that all files are present in the extension folder
3. Reload the extension after making changes
4. Check browser console for error messages

### Timer Not Appearing
1. Verify the extension is enabled and active
2. Check if the page allows content script injection
3. Look for JavaScript errors in browser console
4. Try refreshing the page or reloading the extension

### Inaccurate Timing
1. Check browser console for detection logs
2. Verify network conditions are stable
3. Consider adjusting detection thresholds
4. Compare with browser DevTools Network tab

### Performance Impact
The extension is designed to be lightweight:
- Minimal DOM manipulation
- Efficient event handling
- Automatic cleanup on navigation
- Background processing optimization

## 🔒 Privacy & Security

### Data Collection
- **Local Storage Only** - All data stored locally in browser
- **No External Servers** - No data sent to remote servers
- **Page Performance Only** - Only timing and resource data collected
- **No Personal Information** - No user data or browsing history stored

### Permissions Usage
- **activeTab** - Only accesses current tab when extension is used
- **storage** - Local browser storage for performance data
- **scripting** - Injects monitoring code only on active pages
- **notifications** - Optional slow load alerts

## 📈 Use Cases

### Web Development
- **Performance Testing** - Measure real-world load times
- **Optimization Validation** - Verify performance improvements
- **Resource Analysis** - Identify bottleneck files
- **User Experience** - Compare technical vs perceived load times

### Quality Assurance
- **Load Time Monitoring** - Ensure pages meet performance standards
- **Regression Testing** - Detect performance degradation
- **Cross-Page Analysis** - Compare load times across site sections
- **User Acceptance** - Validate acceptable load times

### System Administration
- **Infrastructure Monitoring** - Track server response times
- **CDN Performance** - Analyze content delivery effectiveness
- **Network Analysis** - Identify connectivity issues
- **Capacity Planning** - Understand load patterns

## 🤝 Contributing

### Development Setup
1. Clone the repository
2. Make changes to source files
3. Test in Chrome with "Load unpacked"
4. Ensure all features work correctly
5. Submit pull request with detailed description

### Reporting Issues
- Include browser version and OS
- Provide steps to reproduce
- Share console error messages
- Describe expected vs actual behavior

## 📄 License

This project is open source. Feel free to modify and distribute according to your needs.

## 🔗 Links

- **GitHub Repository**: https://github.com/rakeshnutest/latency_plugin
- **Chrome Web Store**: (Coming soon)
- **Issues & Support**: https://github.com/rakeshnutest/latency_plugin/issues

## 📝 Changelog

### Version 1.0.0
- Initial release with comprehensive page load monitoring
- Real-time timer display with interactive controls
- Detailed performance analytics popup
- Top 5 slowest resources identification
- Dual timing system (automatic + user-controlled)
- Advanced loading detection with stability checks
- Visual loading indicators and warning systems

---

**Made with ❤️ for better web performance monitoring**