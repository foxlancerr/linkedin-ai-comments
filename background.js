// Background service worker for LinkedIn AI Commenter

// Initialize on install
chrome.runtime.onInstalled.addListener(() => {
    console.log('LinkedIn AI Commenter installed');
    
    // Set default settings
    chrome.storage.sync.set({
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
    });
    
    // Create context menu items
    chrome.contextMenus.create({
        id: 'generateComment',
        title: 'Generate AI Comment',
        contexts: ['page', 'selection']
    });
});

// Handle messages from content scripts and popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'generateAIComment') {
        generateAIComment(request.content, sendResponse);
        return true; // Keep message channel open for async
    }
});

// Generate AI comment using API
async function generateAIComment(postContent, sendResponse) {
    try {
        // Get user settings
        const settings = await chrome.storage.sync.get([
            'aiModel',
            'commentStyle',
            'tone',
            'length',
            'enableEmojis',
            'enableHashtags',
            'customInstructions',
            'apiKey'
        ]);
        
        // Prepare prompt based on settings
        const prompt = createPrompt(postContent, settings);
        
        // Call AI API (example with OpenAI)
        const comment = await callOpenAI(prompt, settings.apiKey);
        
        sendResponse({ comment: comment });
    } catch (error) {
        console.error('Error generating comment:', error);
        sendResponse({ error: error.message });
    }
}

function createPrompt(postContent, settings) {
    const styles = {
        professional: "professional and business-like",
        casual: "casual and conversational",
        analytical: "analytical and data-driven",
        supportive: "supportive and encouraging"
    };
    
    const lengths = {
        1: "2-3 sentences maximum",
        2: "4-5 sentences",
        3: "6-7 sentences with detailed insights"
    };
    
    const tones = {
        1: "very casual and friendly",
        2: "casual but respectful",
        3: "neutral and balanced",
        4: "professional and formal",
        5: "very formal and authoritative"
    };
    
    let prompt = `Write a LinkedIn comment for this post:
    
POST CONTENT: "${postContent.substring(0, 1000)}"

REQUIREMENTS:
- Style: ${styles[settings.commentStyle]}
- Tone: ${tones[settings.tone]}
- Length: ${lengths[settings.length]}
- ${settings.enableEmojis ? 'Include 1-2 relevant emojis' : 'No emojis'}
- ${settings.enableHashtags ? `Include ${settings.hashtagCount} relevant hashtags` : 'No hashtags'}

${settings.customInstructions ? `ADDITIONAL INSTRUCTIONS: ${settings.customInstructions}` : ''}

Comment should be engaging, add value, and encourage discussion.`;

    return prompt;
}

async function callOpenAI(prompt, apiKey) {
    // This is where you'd call the actual AI API
    // For now, return a mock response
    
    const mockComments = [
        "Great insights! This aligns perfectly with current industry trends. The points about digital transformation are especially relevant in today's fast-paced market. 🚀",
        "Excellent perspective! I've observed similar patterns in my experience. The focus on user-centric approaches really makes a difference in implementation success. #DigitalTransformation #Innovation",
        "Well articulated! This highlights an important shift in how we approach problem-solving. The emphasis on collaboration is key to driving meaningful change.",
        "Insightful post! The intersection of technology and human behavior you mentioned is where true innovation happens. Looking forward to seeing more on this topic! 👏"
    ];
    
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    return mockComments[Math.floor(Math.random() * mockComments.length)];
}

// Context menu click handler
chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId === 'generateComment') {
        chrome.tabs.sendMessage(tab.id, {
            action: 'generateFromSelection',
            selection: info.selectionText
        });
    }
});

// Tab update handler
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    if (changeInfo.status === 'complete' && tab.url.includes('linkedin.com')) {
        chrome.storage.sync.get(['extensionEnabled'], (settings) => {
            if (settings.extensionEnabled) {
                chrome.tabs.sendMessage(tabId, { action: 'activateExtension' });
            }
        });
    }
});