// ==UserScript==
// @name         闲鱼消息监控提醒
// @namespace    https://goofish.com
// @version      1.0.0
// @description  监控闲鱼网页版新消息，通过Windows系统弹窗通知提醒，绝不漏掉任何买家消息
// @author       QoderWork
// @match        https://www.goofish.com/*
// @match        https://goofish.com/*
// @match        https://www.xianyu.com/*
// @match        https://xianyu.com/*
// @match        https://idlefish.taobao.com/*
// @grant        GM_notification
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_registerMenuCommand
// @grant        GM_addStyle
// @run-at       document-idle
// ==/UserScript==

(function () {
    'use strict';

    // ==================== 配置区域 ====================
    const CONFIG = {
        // 检测间隔（毫秒），默认5秒
        CHECK_INTERVAL: 5000,

        // 通知弹窗持续时间（毫秒），设为0则需手动关闭（推荐，防止漏看）
        NOTIFICATION_STICKY: true,

        // 是否播放提示音
        PLAY_SOUND: true,

        // 提示音频率和时长
        SOUND_FREQ: 800,
        SOUND_DURATION: 300,

        // 是否开启调试模式（控制台输出检测日志）
        DEBUG: false,

        // 最大连续通知次数（防止短时间内疯狂弹窗），超过后暂时静默
        MAX_CONSECUTIVE_NOTIFY: 5,

        // 静默冷却时间（毫秒），达到最大通知次数后冷却多久
        SILENCE_COOLDOWN: 60000,

        // 消息页面URL关键词（用于识别当前是否在消息页面）
        MESSAGE_URL_KEYWORDS: ['message', 'chat', 'msg', 'im'],

        // 消息图标可能的CSS选择器（闲鱼页面顶部导航的消息入口）
        MSG_ICON_SELECTORS: [
            '[class*="message"]',
            '[class*="msg"]',
            '[class*="chat"]',
            '[data-testid*="message"]',
            'a[href*="message"]',
            'a[href*="chat"]',
            'a[href*="msg"]',
            'nav [class*="icon"]',
        ],

        // 未读数字/红点可能的CSS选择器
        UNREAD_SELECTORS: [
            '[class*="unread"]',
            '[class*="badge"]',
            '[class*="count"]',
            '[class*="dot"]',
            '[class*="red"]',
            '[class*="notify"]',
            '[class*="new-msg"]',
            '[class*="num"]',
            '.unread-count',
            '.msg-badge',
            '.badge-count',
        ],
    };

    // ==================== 状态管理 ====================
    let lastUnreadCount = 0;
    let consecutiveNotifyCount = 0;
    let isSilenced = false;
    let silenceTimer = null;
    let notifiedMessageIds = new Set();
    let isMonitoring = false;

    // ==================== 音频提示 ====================
    function playAlertSound() {
        if (!CONFIG.PLAY_SOUND) return;
        try {
            const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            const oscillator = audioCtx.createOscillator();
            const gainNode = audioCtx.createGain();
            oscillator.connect(gainNode);
            gainNode.connect(audioCtx.destination);
            oscillator.frequency.value = CONFIG.SOUND_FREQ;
            oscillator.type = 'sine';
            gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + CONFIG.SOUND_DURATION / 1000);
            oscillator.start(audioCtx.currentTime);
            oscillator.stop(audioCtx.currentTime + CONFIG.SOUND_DURATION / 1000);
        } catch (e) {
            log('播放提示音失败:', e);
        }
    }

    // ==================== 日志工具 ====================
    function log(...args) {
        if (CONFIG.DEBUG) {
            console.log('[闲鱼监控]', ...args);
        }
    }

    // ==================== 通知功能 ====================
    // 请求浏览器通知权限
    function requestNotificationPermission() {
        if ('Notification' in window) {
            if (Notification.permission === 'default') {
                Notification.requestPermission().then(permission => {
                    if (permission === 'granted') {
                        log('通知权限已授予');
                    } else {
                        log('通知权限被拒绝，将使用GM_notification备用方案');
                    }
                });
            } else if (Notification.permission === 'granted') {
                log('通知权限已存在');
            } else {
                log('通知权限被拒绝，将使用GM_notification备用方案');
            }
        }
    }

    // 显示系统弹窗通知
    function showNotification(title, body, tag) {
        if (isSilenced) {
            log('当前处于静默冷却期，不弹窗');
            return;
        }

        consecutiveNotifyCount++;
        if (consecutiveNotifyCount > CONFIG.MAX_CONSECUTIVE_NOTIFY) {
            isSilenced = true;
            log(`达到最大连续通知次数(${CONFIG.MAX_CONSECUTIVE_NOTIFY})，进入静默冷却`);
            if (silenceTimer) clearTimeout(silenceTimer);
            silenceTimer = setTimeout(() => {
                isSilenced = false;
                consecutiveNotifyCount = 0;
                log('静默冷却结束，恢复通知');
            }, CONFIG.SILENCE_COOLDOWN);
            return;
        }

        // 播放提示音
        playAlertSound();

        // 尝试使用浏览器 Notification API（系统级弹窗）
        if ('Notification' in window && Notification.permission === 'granted') {
            try {
                const options = {
                    body: body,
                    tag: tag || 'xianyu-monitor',
                    icon: 'https://img.alicdn.com/tfs/TB1_ZXuNcfpK1RjSZFOXXa6nFXa-32-32.ico',
                    requireInteraction: CONFIG.NOTIFICATION_STICKY, // 关闭自动消失，需手动关闭
                    silent: false,
                };

                const notification = new Notification(title, options);

                notification.onclick = function () {
                    window.focus();
                    // 尝试导航到消息页面
                    navigateToMessages();
                    notification.close();
                    consecutiveNotifyCount = 0; // 用户点击了，重置计数
                };

                notification.onclose = function () {
                    log('通知被关闭');
                };

                // 如果非sticky模式，设置自动关闭时间
                if (!CONFIG.NOTIFICATION_STICKY) {
                    setTimeout(() => notification.close(), 8000);
                }

                log('已通过 Notification API 弹窗:', title, body);
                return;
            } catch (e) {
                log('Notification API 失败:', e);
            }
        }

        // 备用方案：使用 Tampermonkey 的 GM_notification
        try {
            GM_notification({
                title: title,
                text: body,
                highlight: true,
                timeout: CONFIG.NOTIFICATION_STICKY ? 0 : 8,
                onclick: function () {
                    window.focus();
                    navigateToMessages();
                    consecutiveNotifyCount = 0;
                },
            });
            log('已通过 GM_notification 弹窗:', title, body);
        } catch (e) {
            log('GM_notification 也失败:', e);
            // 最终备用方案：页面内弹窗
            showInPageNotification(title, body);
        }
    }

    // 页面内弹窗（最终备用方案）
    function showInPageNotification(title, body) {
        const existing = document.getElementById('xianyu-monitor-toast');
        if (existing) existing.remove();

        const toast = document.createElement('div');
        toast.id = 'xianyu-monitor-toast';
        toast.innerHTML = `
            <div style="font-weight:bold;font-size:14px;margin-bottom:4px;">${title}</div>
            <div style="font-size:12px;color:#666;">${body}</div>
        `;
        Object.assign(toast.style, {
            position: 'fixed',
            bottom: '20px',
            right: '20px',
            background: '#fff',
            border: '2px solid #ff5000',
            borderRadius: '8px',
            padding: '12px 16px',
            boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
            zIndex: '999999',
            maxWidth: '300px',
            cursor: 'pointer',
            transition: 'transform 0.3s ease',
        });

        toast.onclick = function () {
            navigateToMessages();
            toast.remove();
            consecutiveNotifyCount = 0;
        };

        document.body.appendChild(toast);

        // 非sticky模式自动消失
        if (!CONFIG.NOTIFICATION_STICKY) {
            setTimeout(() => {
                if (toast.parentNode) toast.remove();
            }, 8000);
        }
    }

    // ==================== 导航到消息页面 ====================
    function navigateToMessages() {
        const currentUrl = window.location.href;
        // 如果已经在消息页面，不需要跳转
        if (CONFIG.MESSAGE_URL_KEYWORDS.some(kw => currentUrl.toLowerCase().includes(kw))) {
            return;
        }
        // 尝试找到消息入口链接并点击
        for (const selector of CONFIG.MSG_ICON_SELECTORS) {
            try {
                const link = document.querySelector(selector);
                if (link && link.href) {
                    log('找到消息入口链接，跳转:', link.href);
                    link.click();
                    return;
                }
                if (link) {
                    link.click();
                    return;
                }
            } catch (e) {
                // 选择器可能无效，跳过
            }
        }
        // 如果找不到，直接跳转到可能的URL
        const possibleUrls = [
            '/message',
            '/chat',
            '/msg',
            '/im',
        ];
        for (const path of possibleUrls) {
            try {
                window.location.href = new URL(path, window.location.origin).href;
                return;
            } catch (e) {}
        }
    }

    // ==================== 消息检测逻辑 ====================
    // 检测未读消息数量
    function detectUnreadCount() {
        let maxCount = 0;
        let found = false;

        // 策略1：检查导航栏上的未读badge
        for (const iconSelector of CONFIG.MSG_ICON_SELECTORS) {
            for (const unreadSelector of CONFIG.UNREAD_SELECTORS) {
                try {
                    // 在消息图标附近找未读标识
                    const iconEl = document.querySelector(iconSelector);
                    if (iconEl) {
                        const unreadEl = iconEl.querySelector(unreadSelector) ||
                            iconEl.parentElement?.querySelector(unreadSelector) ||
                            iconEl.closest('li, div, nav')?.querySelector(unreadSelector);

                        if (unreadEl) {
                            const text = unreadEl.textContent.trim();
                            const num = parseInt(text);
                            if (num > 0) {
                                maxCount = Math.max(maxCount, num);
                                found = true;
                                log(`在 ${iconSelector} 附近找到未读数字: ${num}`);
                            } else if (text && !isNaN(text)) {
                                // 红点可能没有数字，视为1
                                maxCount = Math.max(maxCount, 1);
                                found = true;
                                log(`在 ${iconSelector} 附近找到未读标识`);
                            }
                        }
                    }
                } catch (e) {
                    // 选择器无效，跳过
                }
            }
        }

        // 策略2：全局搜索未读badge（不限定在消息图标附近）
        if (!found) {
            for (const selector of CONFIG.UNREAD_SELECTORS) {
                try {
                    const elements = document.querySelectorAll(selector);
                    for (const el of elements) {
                        if (el.offsetWidth > 0 && el.offsetHeight > 0) { // 可见元素
                            const text = el.textContent.trim();
                            const num = parseInt(text);
                            if (num > 0) {
                                maxCount = Math.max(maxCount, num);
                                found = true;
                                log(`全局找到未读数字: ${num}, 选择器: ${selector}`);
                            } else if (el.classList.contains('dot') || el.classList.contains('red-dot') ||
                                text === '' || el.offsetWidth < 10) {
                                // 小红点，视为1条未读
                                maxCount = Math.max(maxCount, 1);
                                found = true;
                                log(`全局找到小红点, 选择器: ${selector}`);
                            }
                        }
                    }
                } catch (e) {
                    // 选择器无效，跳过
                }
            }
        }

        // 策略3：检查页面标题是否包含未读数字（如 "闲鱼(3)"）
        if (!found) {
            const titleMatch = document.title.match(/\((\d+)\)/);
            if (titleMatch) {
                const num = parseInt(titleMatch[1]);
                if (num > 0) {
                    maxCount = Math.max(maxCount, num);
                    found = true;
                    log(`页面标题中发现未读数字: ${num}`);
                }
            }
        }

        return { count: maxCount, found: found };
    }

    // 在消息页面检测具体的新聊天消息
    function detectNewChatMessages() {
        const chatItems = [];
        // 消息列表中每一条聊天的常见选择器
        const chatItemSelectors = [
            '[class*="chat-item"]',
            '[class*="message-item"]',
            '[class*="msg-item"]',
            '[class*="conversation"]',
            '[class*="session"]',
            '[class*="contact"]',
            '[class*="thread"]',
        ];

        for (const selector of chatItemSelectors) {
            try {
                const items = document.querySelectorAll(selector);
                if (items.length > 0) {
                    for (const item of items) {
                        // 检查是否有未读标记
                        const hasUnread = item.querySelector('[class*="unread"], [class*="badge"], [class*="dot"]');
                        if (hasUnread || item.classList.contains('unread') || item.classList.contains('active')) {
                            // 尝试提取发送者名称和消息摘要
                            const nameEl = item.querySelector('[class*="name"], [class*="title"], [class*="sender"], h3, h4');
                            const msgEl = item.querySelector('[class*="content"], [class*="text"], [class*="preview"], [class*="summary"], p');
                            const name = nameEl?.textContent.trim() || '未知用户';
                            const msgPreview = msgEl?.textContent.trim() || '新消息';

                            // 生成唯一ID避免重复通知
                            const itemId = name + '-' + msgPreview.substring(0, 20);
                            if (!notifiedMessageIds.has(itemId)) {
                                chatItems.push({ name, msgPreview, id: itemId });
                                notifiedMessageIds.add(itemId);
                            }
                        }
                    }
                    if (chatItems.length > 0) {
                        log(`在消息列表中找到 ${chatItems.length} 条新消息`);
                        return chatItems;
                    }
                }
            } catch (e) {
                // 选择器无效，跳过
            }
        }

        return chatItems;
    }

    // ==================== 主检测循环 ====================
    function performCheck() {
        log('执行检测...');

        // 检测未读数量
        const result = detectUnreadCount();
        log(`检测结果: count=${result.count}, found=${result.found}, lastCount=${lastUnreadCount}`);

        if (result.found && result.count > 0) {
            // 有未读消息
            if (result.count > lastUnreadCount) {
                // 新增了未读消息
                log(`发现新消息! 当前未读: ${result.count}, 上次未读: ${lastUnreadCount}`);

                // 如果在消息页面，尝试获取更详细的信息
                const currentUrl = window.location.href.toLowerCase();
                const isInMessagePage = CONFIG.MESSAGE_URL_KEYWORDS.some(kw => currentUrl.includes(kw));

                let notifyBody = '';
                if (isInMessagePage) {
                    const chatItems = detectNewChatMessages();
                    if (chatItems.length > 0) {
                        const latest = chatItems[0];
                        notifyBody = `${latest.name}: ${latest.msgPreview}`;
                        if (chatItems.length > 1) {
                            notifyBody += `\n及其他 ${chatItems.length - 1} 条消息`;
                        }
                    }
                }

                if (!notifyBody) {
                    notifyBody = `你有 ${result.count} 条未读消息，点击查看`;
                }

                showNotification('闲鱼新消息', notifyBody, 'xianyu-unread-' + Date.now());
                lastUnreadCount = result.count;
            } else if (result.count < lastUnreadCount) {
                // 未读数减少了（用户读了消息），重置计数
                log(`未读数减少: ${result.count}，用户可能已读，重置通知计数`);
                lastUnreadCount = result.count;
                consecutiveNotifyCount = 0;
                // 清理已通知的消息ID，下次可以重新检测
                notifiedMessageIds.clear();
            } else {
                // 未读数没变化，不重复提醒
                log(`未读数未变化(${result.count})，不重复提醒`);
            }
        } else if (result.found && result.count === 0) {
            // 未读为0，重置
            if (lastUnreadCount > 0) {
                log('所有消息已读，重置状态');
                consecutiveNotifyCount = 0;
                notifiedMessageIds.clear();
            }
            lastUnreadCount = 0;
        } else {
            // 没找到未读标识，可能是页面还没加载完或选择器需要调整
            log('未找到未读标识');
        }
    }

    // ==================== MutationObserver 增强 ====================
    function setupMutationObserver() {
        // 监听整个页面的DOM变化，特别是导航区域和消息区域
        const targetNodes = [
            document.body,
            document.querySelector('nav'),
            document.querySelector('header'),
        ].filter(Boolean);

        const observer = new MutationObserver((mutations) => {
            for (const mutation of mutations) {
                for (const addedNode of mutation.addedNodes) {
                    if (addedNode.nodeType === Node.ELEMENT_NODE) {
                        // 检查新增节点是否包含未读相关类名
                        const classList = addedNode.classList;
                        if (classList) {
                            const className = [...classList].join(' ');
                            if (className.match(/unread|badge|dot|count|msg|message|chat/i)) {
                                log('DOM变化检测到可能的消息更新:', className);
                                // 立即执行一次检测，不等轮询
                                setTimeout(performCheck, 500);
                                return;
                            }
                        }
                    }
                }
            }
        });

        for (const target of targetNodes) {
            observer.observe(target, {
                childList: true,
                subtree: true,
            });
        }

        log('MutationObserver 已启动');
    }

    // ==================== 状态面板 ====================
    function createStatusPanel() {
        GM_addStyle(`
            #xianyu-monitor-panel {
                position: fixed;
                top: 10px;
                right: 10px;
                background: rgba(255, 80, 0, 0.9);
                color: white;
                padding: 6px 12px;
                border-radius: 20px;
                font-size: 12px;
                z-index: 999998;
                cursor: pointer;
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                box-shadow: 0 2px 8px rgba(0,0,0,0.2);
                transition: all 0.3s ease;
                user-select: none;
            }
            #xianyu-monitor-panel:hover {
                background: rgba(255, 80, 0, 1);
                transform: scale(1.05);
            }
            #xianyu-monitor-panel.monitoring::before {
                content: '';
                display: inline-block;
                width: 8px;
                height: 8px;
                background: #0f0;
                border-radius: 50%;
                margin-right: 6px;
                animation: pulse 2s infinite;
            }
            #xianyu-monitor-panel.paused::before {
                content: '';
                display: inline-block;
                width: 8px;
                height: 8px;
                background: #ff0;
                border-radius: 50%;
                margin-right: 6px;
            }
            @keyframes pulse {
                0%, 100% { opacity: 1; }
                50% { opacity: 0.3; }
            }
        `);

        const panel = document.createElement('div');
        panel.id = 'xianyu-monitor-panel';
        panel.className = 'monitoring';
        panel.textContent = '闲鱼监控: 运行中';
        panel.onclick = function () {
            if (isMonitoring) {
                pauseMonitoring();
                panel.className = 'paused';
                panel.textContent = '闲鱼监控: 已暂停';
            } else {
                resumeMonitoring();
                panel.className = 'monitoring';
                panel.textContent = '闲鱼监控: 运行中';
            }
        };
        document.body.appendChild(panel);
    }

    let checkTimer = null;

    function startMonitoring() {
        if (isMonitoring) return;
        isMonitoring = true;
        requestNotificationPermission();
        setupMutationObserver();
        checkTimer = setInterval(performCheck, CONFIG.CHECK_INTERVAL);
        // 立即执行一次检测
        performCheck();
        createStatusPanel();
        log('监控已启动，间隔:', CONFIG.CHECK_INTERVAL, 'ms');
    }

    function pauseMonitoring() {
        isMonitoring = false;
        if (checkTimer) {
            clearInterval(checkTimer);
            checkTimer = null;
        }
        log('监控已暂停');
    }

    function resumeMonitoring() {
        if (isMonitoring) return;
        isMonitoring = true;
        lastUnreadCount = 0;
        consecutiveNotifyCount = 0;
        notifiedMessageIds.clear();
        checkTimer = setInterval(performCheck, CONFIG.CHECK_INTERVAL);
        performCheck();
        log('监控已恢复');
    }

    // ==================== 菜单命令 ====================
    GM_registerMenuCommand('开启调试模式', () => {
        CONFIG.DEBUG = !CONFIG.DEBUG;
        alert(CONFIG.DEBUG ? '调试模式已开启，请查看浏览器控制台' : '调试模式已关闭');
    });

    GM_registerMenuCommand('检查通知权限', () => {
        if ('Notification' in window) {
            alert('当前通知权限: ' + Notification.permission +
                '\n\n如权限为"denied"，请在浏览器设置中为 goofish.com 允许通知');
        } else {
            alert('浏览器不支持 Notification API，将使用GM_notification备用方案');
        }
    });

    GM_registerMenuCommand('测试弹窗通知', () => {
        showNotification('测试通知', '这是一条测试消息，如果你看到了说明通知功能正常！', 'test-' + Date.now());
    });

    GM_registerMenuCommand('重置监控状态', () => {
        lastUnreadCount = 0;
        consecutiveNotifyCount = 0;
        notifiedMessageIds.clear();
        isSilenced = false;
        alert('监控状态已重置');
    });

    // ==================== 启动 ====================
    // 等页面稳定后启动
    setTimeout(() => {
        startMonitoring();
    }, 3000);

})();
