class LinkedInCommenter {
    constructor() {
        this.observer = null;
        this.isActive = false;
        this.initialize();
    }
    
    initialize() {
        // Load settings
        chrome.storage.sync.get(['extensionEnabled'], (settings) => {
            this.isActive = settings.extensionEnabled || false;
            if (this.isActive) {
                this.startObserver();
                this.injectUI();
            }
        });
        
        // Listen for messages from popup
        chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
            this.handleMessage(request, sendResponse);
            return true; // Keep message channel open for async response
        });
    }
    
    handleMessage(request, sendResponse) {
        switch (request.action) {
            case 'getPostContent':
                sendResponse({ content: this.extractPostContent() });
                break;
                
            case 'analyzePost':
                const analysis = this.analyzePost();
                sendResponse(analysis);
                break;
                
            case 'postComment':
                const success = this.postComment(request.comment);
                sendResponse({ success: success });
                break;
                
            case 'toggleExtension':
                this.isActive = request.enabled;
                if (this.isActive) {
                    this.startObserver();
                } else {
                    this.stopObserver();
                }
                sendResponse({ success: true });
                break;
        }
    }
    
    extractPostContent() {
        // Extract text from LinkedIn post
        const selectors = [
            '.feed-shared-update-v2__description',
            '.feed-shared-text-view',
            '.update-components-text',
            '.break-words'
        ];
        
        for (const selector of selectors) {
            const element = document.querySelector(selector);
            if (element && element.textContent.trim()) {
                return element.textContent.trim();
            }
        }
        
        // Fallback: try to find any post content
        const articles = document.querySelectorAll('article');
        for (const article of articles) {
            const text = article.textContent.trim();
            if (text.length > 50) {
                return text.substring(0, 1000); // Limit length
            }
        }
        
        return '';
    }
    
    analyzePost() {
        const content = this.extractPostContent();
        // Simple sentiment analysis (in production, use AI)
        const words = content.toLowerCase().split(' ');
        const positiveWords = ['great', 'amazing', 'excellent', 'good', 'happy', 'success'];
        const negativeWords = ['bad', 'poor', 'terrible', 'failed', 'problem', 'issue'];
        
        let positiveCount = 0;
        let negativeCount = 0;
        
        words.forEach(word => {
            if (positiveWords.includes(word)) positiveCount++;
            if (negativeWords.includes(word)) negativeCount++;
        });
        
        let sentiment = 'neutral';
        if (positiveCount > negativeCount) sentiment = 'positive';
        if (negativeCount > positiveCount) sentiment = 'negative';
        
        return {
            wordCount: words.length,
            sentiment: sentiment,
            positiveWords: positiveCount,
            negativeWords: negativeCount
        };
    }
    
    postComment(comment) {
        try {
            // Find comment box on LinkedIn
            const commentBoxSelectors = [
                '.comments-comment-box__contenteditable',
                '.ql-editor',
                '[data-placeholder="Add a comment…"]',
                'div[role="textbox"]'
            ];
            
            let commentBox = null;
            for (const selector of commentBoxSelectors) {
                commentBox = document.querySelector(selector);
                if (commentBox) break;
            }
            
            if (commentBox) {
                // Insert comment
                commentBox.focus();
                document.execCommand('insertText', false, comment);
                
                // Find and click post button
                const postButtons = [
                    'button.comments-comment-box__submit-button',
                    'button.artdeco-button--primary',
                    'button[data-control-name="submit_comment"]'
                ];
                
                for (const selector of postButtons) {
                    const button = document.querySelector(selector);
                    if (button && !button.disabled) {
                        button.click();
                        return true;
                    }
                }
            }
            
            return false;
        } catch (error) {
            console.error('Error posting comment:', error);
            return false;
        }
    }
    
    injectUI() {
        // Inject custom UI elements into LinkedIn
        const style = document.createElement('style');
        style.textContent = `
            .ai-comment-button {
                background: linear-gradient(135deg, #0a66c2 0%, #00a884 100%);
                color: white;
                border: none;
                border-radius: 20px;
                padding: 6px 16px;
                font-size: 12px;
                font-weight: 600;
                cursor: pointer;
                display: flex;
                align-items: center;
                gap: 6px;
                margin-left: 8px;
                transition: all 0.3s ease;
            }
            
            .ai-comment-button:hover {
                transform: translateY(-1px);
                box-shadow: 0 4px 12px rgba(10, 102, 194, 0.3);
            }
            
            .ai-comment-button i {
                font-size: 14px;
            }
            
            .ai-comment-panel {
                position: fixed;
                top: 20%;
                right: 20px;
                width: 300px;
                background: white;
                border-radius: 12px;
                box-shadow: 0 8px 30px rgba(0, 0, 0, 0.12);
                z-index: 10000;
                border: 1px solid #e0e0e0;
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            }
        `;
        document.head.appendChild(style);
    }
    
    startObserver() {
        // Observe for new posts and inject AI buttons
        this.observer = new MutationObserver((mutations) => {
            this.injectAIButtons();
        });
        
        this.observer.observe(document.body, {
            childList: true,
            subtree: true
        });
        
        // Initial injection
        setTimeout(() => this.injectAIButtons(), 1000);
    }
    
    stopObserver() {
        if (this.observer) {
            this.observer.disconnect();
        }
    }
    
    injectAIButtons() {
        // Find comment sections and inject AI buttons
        const commentSections = document.querySelectorAll('.comments-comment-box');
        
        commentSections.forEach(section => {
            if (!section.querySelector('.ai-comment-button')) {
                const button = document.createElement('button');
                button.className = 'ai-comment-button';
                button.innerHTML = '<i class="bi bi-magic"></i> AI Comment';
                button.onclick = () => this.handleAIClick(section);
                section.parentNode.insertBefore(button, section.nextSibling);
            }
        });
    }
    
    handleAIClick(commentSection) {
        // Extract post content and send to background for AI generation
        const postContent = this.extractPostContent();
        
        chrome.runtime.sendMessage({
            action: 'generateAIComment',
            content: postContent
        }, (response) => {
            if (response && response.comment) {
                this.fillCommentBox(commentSection, response.comment);
            }
        });
    }
    
    fillCommentBox(commentSection, comment) {
        const textbox = commentSection.querySelector('[contenteditable="true"], [role="textbox"]');
        if (textbox) {
            textbox.focus();
            textbox.innerHTML = comment;
            
            // Trigger input event for LinkedIn to detect text
            const event = new Event('input', { bubbles: true });
            textbox.dispatchEvent(event);
        }
    }
}

// Initialize when page loads
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => new LinkedInCommenter());
} else {
    new LinkedInCommenter();
}