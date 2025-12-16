class LinkedInAICommenter {
    constructor() {
        this.settings = {
            extensionEnabled: true,
            aiModel: 'openai',
            commentStyle: 'professional',
            tone: 3,
            length: 2,
            enableEmojis: true,
            enableHashtags: false,
            hashtagCount: 2,
            customInstructions: '',
            apiKey: ''
        };
        
        this.currentComment = '';
        this.activityLog = [];
        this.uiManager = null;
        this.isGenerating = false;
        
        this.initialize();
    }
    
    initialize() {
        document.addEventListener('DOMContentLoaded', () => {
            this.loadSettings();
            this.setupUI();
            this.bindEvents();
            this.setupUIState();
            this.checkLinkedInTab();
            this.loadActivityLog();
        });
    }
    
    setupUI() {
        this.uiManager = {
            showLoading: (show) => {
                const spinner = document.getElementById('loadingSpinner');
                const status = document.getElementById('statusMessage');
                
                if (show) {
                    spinner.style.display = 'inline-block';
                    status.textContent = '🔄 Generating AI comment...';
                    status.className = 'small text-primary';
                } else {
                    spinner.style.display = 'none';
                }
            },
            
            updateStatus: (message, type = 'info') => {
                const status = document.getElementById('statusMessage');
                status.textContent = message;
                
                switch(type) {
                    case 'success':
                        status.className = 'small text-success fw-medium';
                        break;
                    case 'error':
                        status.className = 'small text-danger fw-medium';
                        break;
                    case 'warning':
                        status.className = 'small text-warning fw-medium';
                        break;
                    default:
                        status.className = 'small text-muted';
                }
            },
            
            updatePreview: (comment) => {
                const preview = document.getElementById('commentPreview');
                const section = document.getElementById('previewSection');
                
                this.currentComment = comment;
                preview.textContent = comment;
                
                // Calculate metrics
                const words = comment.split(/\s+/).length;
                const readTime = Math.ceil(words / 200); // 200 words per minute
                
                // Update metrics
                document.getElementById('wordCount').textContent = words;
                document.getElementById('readTime').textContent = `${readTime}m`;
                
                // Simple sentiment analysis
                const positiveWords = ['great', 'excellent', 'amazing', 'wonderful', 'insightful', 'valuable'];
                const negativeWords = ['bad', 'poor', 'terrible', 'awful', 'disappointing'];
                
                let sentiment = 'Neutral';
                const lowerComment = comment.toLowerCase();
                
                if (positiveWords.some(word => lowerComment.includes(word))) {
                    sentiment = 'Positive';
                } else if (negativeWords.some(word => lowerComment.includes(word))) {
                    sentiment = 'Negative';
                }
                
                document.getElementById('sentimentScore').textContent = sentiment;
                
                // Show section with animation
                if (section.style.display === 'none') {
                    section.style.opacity = '0';
                    section.style.transform = 'translateY(10px)';
                    section.style.display = 'block';
                    
                    setTimeout(() => {
                        section.style.transition = 'all 0.3s ease';
                        section.style.opacity = '1';
                        section.style.transform = 'translateY(0)';
                    }, 10);
                }
            },
            
            showError: (message) => {
                this.uiManager.updateStatus(`❌ ${message}`, 'error');
                this.uiManager.showLoading(false);
                
                // Add to activity log
                this.addToActivityLog('error', `Failed: ${message}`);
            },
            
            showSuccess: (message) => {
                this.uiManager.updateStatus(`✅ ${message}`, 'success');
                this.uiManager.showLoading(false);
            },
            
            updateSliderVisuals: () => {
                // Update tone slider
                const toneRange = document.getElementById('toneRange');
                const toneLabel = document.getElementById('toneLabel');
                const tones = ['Casual', 'Friendly', 'Neutral', 'Professional', 'Formal'];
                toneLabel.textContent = tones[toneRange.value - 1];
                
                // Update length slider
                const lengthRange = document.getElementById('lengthRange');
                const lengthLabel = document.getElementById('lengthLabel');
                const lengths = ['Short', 'Medium', 'Long'];
                lengthLabel.textContent = lengths[lengthRange.value - 1];
            },
            
            toggleExtension: (enabled) => {
                const controls = document.querySelectorAll('.form-control, .form-select, button:not(#toggleExtension)');
                controls.forEach(control => {
                    control.disabled = !enabled;
                });
                
                const icon = enabled ? 'icons/icon-active.png' : 'icons/icon16.png';
                chrome.action.setIcon({ path: icon });
                
                // Update status
                const status = enabled ? 'Extension activated' : 'Extension deactivated';
                this.uiManager.updateStatus(status, enabled ? 'success' : 'warning');
            }
        };
    }
    
    bindEvents() {
        // Extension toggle
        document.getElementById('toggleExtension').addEventListener('change', (e) => {
            this.settings.extensionEnabled = e.target.checked;
            this.saveSetting('extensionEnabled', e.target.checked);
            this.uiManager.toggleExtension(e.target.checked);
        });
        
        // AI Model selection
        document.getElementById('aiModel').addEventListener('change', (e) => {
            this.settings.aiModel = e.target.value;
            this.saveSetting('aiModel', e.target.value);
            this.uiManager.updateStatus(`Switched to ${e.target.options[e.target.selectedIndex].text}`, 'success');
        });
        
        // Comment style buttons
        document.querySelectorAll('[data-style]').forEach(button => {
            button.addEventListener('click', (e) => {
                document.querySelectorAll('[data-style]').forEach(btn => {
                    btn.classList.remove('active');
                });
                
                e.target.classList.add('active');
                this.settings.commentStyle = e.target.dataset.style;
                this.saveSetting('commentStyle', e.target.dataset.style);
                
                // Visual feedback
                e.target.style.transform = 'scale(0.95)';
                setTimeout(() => {
                    e.target.style.transform = 'scale(1)';
                }, 150);
            });
        });
        
        // Tone range
        const toneRange = document.getElementById('toneRange');
        toneRange.addEventListener('input', (e) => {
            this.settings.tone = parseInt(e.target.value);
            this.saveSetting('tone', this.settings.tone);
            this.uiManager.updateSliderVisuals();
        });
        
        // Length range
        const lengthRange = document.getElementById('lengthRange');
        lengthRange.addEventListener('input', (e) => {
            this.settings.length = parseInt(e.target.value);
            this.saveSetting('length', this.settings.length);
            this.uiManager.updateSliderVisuals();
        });
        
        // Emoji toggle
        document.getElementById('enableEmojis').addEventListener('change', (e) => {
            this.settings.enableEmojis = e.target.checked;
            this.saveSetting('enableEmojis', e.target.checked);
        });
        
        // Hashtag toggle
        const hashtagToggle = document.getElementById('enableHashtags');
        const hashtagSettings = document.getElementById('hashtagSettings');
        hashtagToggle.addEventListener('change', (e) => {
            this.settings.enableHashtags = e.target.checked;
            this.saveSetting('enableHashtags', e.target.checked);
            hashtagSettings.style.display = e.target.checked ? 'block' : 'none';
        });
        
        // Hashtag count
        document.getElementById('hashtagCount').addEventListener('input', (e) => {
            this.settings.hashtagCount = parseInt(e.target.value);
            this.saveSetting('hashtagCount', this.settings.hashtagCount);
        });
        
        // Custom instructions
        document.getElementById('customInstructions').addEventListener('input', (e) => {
            this.settings.customInstructions = e.target.value;
            this.saveSetting('customInstructions', e.target.value);
        });
        
        // Action buttons
        document.getElementById('generateComment').addEventListener('click', () => this.generateComment());
        document.getElementById('analyzePost').addEventListener('click', () => this.analyzePost());
        document.getElementById('openSettings').addEventListener('click', () => this.openSettings());
        document.getElementById('copyComment').addEventListener('click', () => this.copyComment());
        document.getElementById('postComment').addEventListener('click', () => this.postToLinkedIn());
        document.getElementById('regenerate').addEventListener('click', () => this.regenerateComment());
        document.getElementById('editComment').addEventListener('click', () => this.editComment());
        document.getElementById('resetSettings').addEventListener('click', () => this.resetSettings());
        document.getElementById('clearHistory').addEventListener('click', () => this.clearActivityLog());
        document.getElementById('helpBtn').addEventListener('click', () => this.showHelp());
        document.getElementById('feedbackBtn').addEventListener('click', () => this.submitFeedback());
    }
    
    async loadSettings() {
        return new Promise((resolve) => {
            chrome.storage.sync.get(Object.keys(this.settings), (storedSettings) => {
                // Merge stored settings with defaults
                this.settings = { ...this.settings, ...storedSettings };
                
                // Apply to UI
                document.getElementById('toggleExtension').checked = this.settings.extensionEnabled;
                document.getElementById('aiModel').value = this.settings.aiModel;
                document.getElementById('toneRange').value = this.settings.tone;
                document.getElementById('lengthRange').value = this.settings.length;
                document.getElementById('enableEmojis').checked = this.settings.enableEmojis;
                document.getElementById('enableHashtags').checked = this.settings.enableHashtags;
                document.getElementById('hashtagCount').value = this.settings.hashtagCount;
                document.getElementById('customInstructions').value = this.settings.customInstructions;
                
                // Update style button
                document.querySelectorAll('[data-style]').forEach(btn => {
                    btn.classList.remove('active');
                    if (btn.dataset.style === this.settings.commentStyle) {
                        btn.classList.add('active');
                    }
                });
                
                // Update UI visuals
                this.uiManager.updateSliderVisuals();
                document.getElementById('hashtagSettings').style.display = 
                    this.settings.enableHashtags ? 'block' : 'none';
                
                this.uiManager.updateStatus('Settings loaded successfully', 'success');
                resolve();
            });
        });
    }
    
    saveSetting(key, value) {
        const data = {};
        data[key] = value;
        chrome.storage.sync.set(data);
        
        // Add to activity log
        if (!['extensionEnabled', 'apiKey'].includes(key)) {
            this.addToActivityLog('setting', `${key} updated to ${value}`);
        }
    }
    
    setupUIState() {
        this.uiManager.toggleExtension(this.settings.extensionEnabled);
    }
    
    async generateComment() {
        if (this.isGenerating) return;
        
        this.isGenerating = true;
        this.uiManager.showLoading(true);
        
        try {
            // Get current tab
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            
            if (!tab.url.includes('linkedin.com')) {
                throw new Error('Please navigate to LinkedIn first');
            }
            
            // Extract post content
            const response = await chrome.tabs.sendMessage(tab.id, { 
                action: 'getPostContent' 
            });
            
            if (!response?.content) {
                throw new Error('Could not extract post content');
            }
            
            // Generate AI comment
            const comment = await this.generateAIComment(response.content);
            this.uiManager.updatePreview(comment);
            
            // Add to activity log
            this.addToActivityLog('generation', 'Generated new comment');
            this.uiManager.showSuccess('Comment generated!');
            
        } catch (error) {
            this.uiManager.showError(error.message);
        } finally {
            this.isGenerating = false;
        }
    }
    
    async generateAIComment(postContent) {
        // Simulate API call - Replace with actual AI API integration
        return new Promise((resolve) => {
            setTimeout(() => {
                const templates = {
                    professional: [
                        "Excellent insights on {topic}! This aligns perfectly with current industry trends. The emphasis on {keyPoint} is particularly relevant as we navigate today's evolving market landscape.",
                        "Well-articulated perspective! The points about {keyPoint} resonate strongly with my experience in the field. This approach could significantly enhance {benefit} for organizations.",
                        "Insightful analysis of {topic}! The strategic framework presented here offers valuable guidance for professionals seeking to optimize their {aspect} strategies."
                    ],
                    casual: [
                        "Love this take on {topic}! Really appreciate how you've broken down {keyPoint} - makes it so much more approachable! 😊",
                        "Great points here! The way you explain {keyPoint} really clicked for me. Definitely saving this for reference!",
                        "Super helpful breakdown! The {keyPoint} section is gold - going to share this with my team! 🙌"
                    ],
                    analytical: [
                        "Fascinating analysis of {topic}! The data-driven approach to {keyPoint} reveals important patterns that warrant further investigation.",
                        "Methodical breakdown with compelling insights on {topic}. The correlation between {pointA} and {pointB} presents interesting implications.",
                        "Quantitative perspective on {topic} reveals significant trends. The {keyPoint} metric particularly stands out as a key indicator."
                    ],
                    supportive: [
                        "Amazing work on this! Your dedication to exploring {topic} really shines through. Keep up the excellent content! 🌟",
                        "So valuable to see this perspective shared! The community benefits greatly from insights like these on {topic}.",
                        "Thank you for sharing this thoughtful analysis! Your contribution to the {topic} discussion is much appreciated. 🙏"
                    ],
                    creative: [
                        "🎯 Brilliant take on {topic}! The innovative approach to {keyPoint} could revolutionize how we think about this space!",
                        "✨ Mind-expanding perspective! The connection between {pointA} and {pointB} opens up exciting new possibilities!",
                        "🚀 Forward-thinking analysis! Your vision for {topic} aligns perfectly with where the industry is heading!"
                    ]
                };
                
                // Extract keywords from post (simplified)
                const words = postContent.toLowerCase().split(/\s+/).slice(0, 20);
                const keywords = [...new Set(words.filter(w => w.length > 4))];
                
                // Select template based on style
                const styleTemplates = templates[this.settings.commentStyle] || templates.professional;
                const template = styleTemplates[Math.floor(Math.random() * styleTemplates.length)];
                
                // Replace placeholders
                let comment = template
                    .replace('{topic}', keywords[0] || 'this topic')
                    .replace('{keyPoint}', keywords[1] || 'the core concepts')
                    .replace('{benefit}', keywords[2] || 'operational efficiency')
                    .replace('{aspect}', keywords[3] || 'digital transformation')
                    .replace('{pointA}', keywords[4] || 'process optimization')
                    .replace('{pointB}', keywords[5] || 'outcome measurement');
                
                // Add emojis if enabled
                if (this.settings.enableEmojis) {
                    const emojis = ['🚀', '💡', '🎯', '✨', '🔥', '👏', '🌟', '📈'];
                    const randomEmoji = emojis[Math.floor(Math.random() * emojis.length)];
                    comment += ` ${randomEmoji}`;
                }
                
                // Add hashtags if enabled
                if (this.settings.enableHashtags) {
                    const hashtags = ['#AI', '#Innovation', '#DigitalTransformation', '#Tech', '#FutureOfWork'];
                    const selectedHashtags = hashtags.slice(0, this.settings.hashtagCount);
                    comment += `\n\n${selectedHashtags.join(' ')}`;
                }
                
                resolve(comment);
            }, 1000); // Simulate API delay
        });
    }
    
    async analyzePost() {
        this.uiManager.showLoading(true);
        
        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            
            if (!tab.url.includes('linkedin.com')) {
                throw new Error('Navigate to LinkedIn first');
            }
            
            const response = await chrome.tabs.sendMessage(tab.id, { 
                action: 'analyzePost' 
            });
            
            if (response) {
                this.addToActivityLog('analysis', `Analyzed post: ${response.sentiment} sentiment`);
                this.uiManager.showSuccess(`Post analyzed: ${response.wordCount} words, ${response.sentiment} sentiment`);
            }
        } catch (error) {
            this.uiManager.showError(error.message);
        }
    }
    
    async copyComment() {
        if (!this.currentComment) {
            this.uiManager.showError('No comment to copy');
            return;
        }
        
        try {
            await navigator.clipboard.writeText(this.currentComment);
            
            // Visual feedback
            const button = document.getElementById('copyComment');
            const originalHTML = button.innerHTML;
            button.innerHTML = '<i class="bi bi-check2 me-1"></i>Copied!';
            button.className = 'btn btn-success btn-sm linkedin-btn';
            
            setTimeout(() => {
                button.innerHTML = originalHTML;
                button.className = 'btn btn-outline-success btn-sm linkedin-btn';
            }, 2000);
            
            this.addToActivityLog('action', 'Copied comment to clipboard');
            this.uiManager.showSuccess('Comment copied!');
        } catch (error) {
            this.uiManager.showError('Failed to copy');
        }
    }
    
    async postToLinkedIn() {
        if (!this.currentComment) {
            this.uiManager.showError('No comment to post');
            return;
        }
        
        this.uiManager.showLoading(true);
        
        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            
            if (!tab.url.includes('linkedin.com')) {
                throw new Error('Navigate to LinkedIn to post');
            }
            
            const response = await chrome.tabs.sendMessage(tab.id, {
                action: 'postComment',
                comment: this.currentComment
            });
            
            if (response?.success) {
                this.addToActivityLog('post', 'Posted comment to LinkedIn');
                this.uiManager.showSuccess('Comment posted successfully!');
            } else {
                throw new Error('Failed to post comment');
            }
        } catch (error) {
            this.uiManager.showError(error.message);
        }
    }
    
    regenerateComment() {
        if (this.currentComment) {
            this.generateComment();
        }
    }
    
    editComment() {
        const preview = document.getElementById('commentPreview');
        const currentText = preview.textContent;
        
        preview.contentEditable = true;
        preview.focus();
        
        // Add edit styling
        preview.style.border = '2px solid var(--linkedin-blue)';
        preview.style.backgroundColor = 'rgba(10, 102, 194, 0.05)';
        
        // Save on blur
        preview.addEventListener('blur', function saveEdit() {
            this.contentEditable = false;
            this.style.border = '';
            this.style.backgroundColor = '';
            
            if (this.textContent !== currentText) {
                this.currentComment = this.textContent;
                // Recalculate metrics
                const words = this.textContent.split(/\s+/).length;
                document.getElementById('wordCount').textContent = words;
                
                window.linkedInAI.addToActivityLog('edit', 'Manually edited comment');
            }
            
            this.removeEventListener('blur', saveEdit);
        }, { once: true });
    }
    
    resetSettings() {
        if (confirm('Reset all settings to default?')) {
            chrome.storage.sync.clear(() => {
                this.loadSettings();
                this.uiManager.updateStatus('Settings reset to defaults', 'success');
                this.addToActivityLog('system', 'Reset all settings');
            });
        }
    }
    
    openSettings() {
        chrome.runtime.openOptionsPage();
    }
    
    checkLinkedInTab() {
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs[0]?.url.includes('linkedin.com')) {
                this.uiManager.updateStatus('✅ Connected to LinkedIn', 'success');
            } else {
                this.uiManager.updateStatus('⚠️ Navigate to LinkedIn for full functionality', 'warning');
            }
        });
    }
    
    addToActivityLog(type, message) {
        const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const logEntry = {
            type,
            message,
            timestamp,
            icon: this.getActivityIcon(type)
        };
        
        this.activityLog.unshift(logEntry);
        this.activityLog = this.activityLog.slice(0, 5); // Keep only last 5
        
        // Save to storage
        chrome.storage.local.set({ activityLog: this.activityLog });
        
        // Update UI
        this.updateActivityLogUI();
    }
    
    getActivityIcon(type) {
        const icons = {
            'generation': 'bi-magic',
            'post': 'bi-send',
            'edit': 'bi-pencil',
            'analysis': 'bi-search',
            'setting': 'bi-sliders',
            'error': 'bi-exclamation-triangle',
            'system': 'bi-gear',
            'action': 'bi-lightning'
        };
        return icons[type] || 'bi-circle';
    }
    
    loadActivityLog() {
        chrome.storage.local.get(['activityLog'], (result) => {
            if (result.activityLog) {
                this.activityLog = result.activityLog;
                this.updateActivityLogUI();
            }
        });
    }
    
    updateActivityLogUI() {
        const container = document.getElementById('activityLog');
        
        if (this.activityLog.length === 0) {
            container.innerHTML = '<div class="text-center py-2">No recent activity</div>';
            return;
        }
        
        container.innerHTML = this.activityLog.map(entry => `
            <div class="d-flex align-items-center mb-2" style="font-size: 11px;">
                <i class="bi ${entry.icon} me-2" style="font-size: 10px; color: var(--linkedin-blue);"></i>
                <div class="flex-grow-1" style="line-height: 1.2;">
                    <div>${entry.message}</div>
                    <div style="font-size: 9px; color: var(--linkedin-gray);">${entry.timestamp}</div>
                </div>
            </div>
        `).join('');
    }
    
    clearActivityLog() {
        if (confirm('Clear all activity history?')) {
            this.activityLog = [];
            chrome.storage.local.remove('activityLog');
            this.updateActivityLogUI();
            this.uiManager.showSuccess('Activity log cleared');
        }
    }
    
    showHelp() {
        alert(`LinkedIn AI Commenter Help:\n\n1. Navigate to any LinkedIn post\n2. Click "Generate Comment" to create AI-powered responses\n3. Adjust settings for tone, style, and length\n4. Copy or post directly to LinkedIn\n\nFeatures:\n- Multiple AI styles (Professional, Casual, etc.)\n- Custom instructions\n- Emoji and hashtag controls\n- Post analysis\n- Activity tracking`);
    }
    
    submitFeedback() {
        const feedback = prompt('Please share your feedback or suggestions:');
        if (feedback) {
            // In a real implementation, send to your server
            console.log('User feedback:', feedback);
            this.uiManager.showSuccess('Thank you for your feedback!');
            this.addToActivityLog('system', 'Submitted feedback');
        }
    }
}

// Initialize the application
window.linkedInAI = new LinkedInAICommenter();