# 闲鱼消息监控提醒 🐟

一个 Tampermonkey（油猴）用户脚本，在你登录闲鱼网页版后自动运行，定时检测是否有新消息。发现新消息时，通过 Windows / macOS 系统弹窗通知提醒你，确保你工作时不会漏掉闲鱼消息。

## 功能特点

- 每 5 秒自动检测闲鱼网页版未读消息
- 检测到新消息时弹出系统级桌面通知（Windows 右下角 / macOS右上角）
- 通知默认不自动消失，需手动关闭，防止漏看
- 点击通知自动跳转到闲鱼消息页面
- 播放提示音提醒
- 支持 MutationObserver 实时 DOM 变化检测 + 定时轮询双重机制
- 页面右上角橙色状态面板，可一键暂停/恢复监控
- 三级通知降级策略：Notification API → GM_notification → 页面内弹窗
- 连续通知防骚扰机制：超过 5 次连续通知后自动静默冷却 60 秒
- Tampermonkey 菜单命令：调试模式、检查权限、测试通知、重置状态

## 安装步骤

### 第一步：安装 Tampermonkey 浏览器扩展

**Chrome 用户：**

1. 访问 [Chrome 应用商店 - Tampermonkey](https://chrome.google.com/webstore/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo)
2. 点击"添加到 Chrome"安装扩展

**Edge 用户（⚠️ 重要）：**

1. 访问 [Edge 扩展商店 - Tampermonkey](https://microsoftedge.microsoft.com/addons/detail/tampermonkey/iikmkjmpaadaobahmlepgoendkclmojm)
2. 点击"获取"安装扩展
3. **安装完成后，必须额外启用一个设置**（这是 Edge 独有的要求，Chrome 不需要）：
   - 点击 Edge 右上角 Tampermonkey 图标 → 点击"管理面板"
   - 如果页面顶部出现蓝色横幅提示 **"请启用'允许用户脚本'扩展设置"**，说明脚本注入功能未开启
   - 打开 Edge 设置：`edge://extensions`（在地址栏输入）
   - 找到 Tampermonkey 扩展，确认其已启用
   - 在 Edge 扩展设置中找到 **"允许用户脚本"（Allow user scripts）** 选项，将其开启
   - 如果找不到该选项，可以尝试：Edge 设置 → 扩展 → 开发人员模式 → 确认 Tampermonkey 已获得脚本注入权限

> ⚠️ **Edge 用户特别注意：** 不开启"允许用户脚本"设置，Tampermonkey 脚本将无法自动注入到网页中，脚本虽显示已启用但实际不会运行。这是本脚本在 Edge 上最常见的故障原因。

**Firefox 用户：**

1. 访问 [Firefox 扩展商店 - Tampermonkey](https://addons.mozilla.org/firefox/addon/tampermonkey/)
2. 点击"添加到 Firefox"安装扩展

> 也可以使用 Violentmonkey（暴力猴），功能类似，安装方式相同。

### 第二步：安装脚本

**方式 A：直接安装（推荐）**

1. 在 GitHub 上点击 `xianyu_message_monitor.user.js` 文件
2. 点击 "Raw" 按钮，浏览器会打开原始脚本内容页面
3. Tampermonkey 会自动检测到用户脚本并弹出安装确认窗口
4. 点击"安装"即可

**方式 B：手动安装**

1. 点击浏览器右上角 Tampermonkey 图标 → "管理面板"
2. 点击左上角 **"+"** 号（新建脚本）
3. 删除编辑器中的默认内容
4. 将 `xianyu_message_monitor.user.js` 文件的全部内容复制粘贴进去
5. 按 `Ctrl+S` 保存
6. 关闭编辑器，脚本已安装

### 第三步：授权通知权限

1. 正常打开闲鱼网页版（[goofish.com](https://www.goofish.com) 或 [xianyu.com](https://www.xianyu.com)），登录你的账号
2. 脚本会自动运行，首次运行时浏览器会弹出 **"是否允许通知"** 的请求
3. **点击"允许"** — 这一步非常重要！只有允许了通知权限，才能弹出系统级桌面通知

> 如果不小心拒绝了通知权限或错过了弹窗：
>
> - 点击浏览器地址栏左侧的 🔒 锁图标 → 找到"通知" → 改为"允许"
> - 或进入浏览器设置 → 隐私和安全 → 网站设置 → 通知 → 找到 goofish.com → 改为"允许"
> - **注意：** 一旦权限被设置为"拒绝（denied）"，JavaScript 无法再将其改回"允许"，必须手动在浏览器设置中修改

### 第四步：开始使用

- 保持闲鱼网页的标签页打开（可以最小化浏览器，也可以固定标签页）
- 页面右上角会出现一个橙色小标签显示 **"闲鱼监控: 运行中"**，带绿色闪烁圆点
- 当有人给你发消息时，桌面右下角 / 右上角会弹出系统通知，需手动点击关闭
- 点击通知会自动跳转到闲鱼消息页面

## 使用技巧

- **固定标签页**：右键闲鱼标签 → "固定标签页"，标签缩小到角落不占空间，关闭浏览器时也会保留
- **暂停监控**：点击页面右上角的橙色状态标签可以暂停 / 恢复监控
- **测试通知**：Tampermonkey 图标 → 点击脚本名称 → "测试弹窗通知"，确认通知功能正常
- **调试模式**：Tampermonkey 图标 → 点击脚本名称 → "开启调试模式"，然后按 F12 查看控制台日志

## 常见问题

### 通知不弹出

1. **检查浏览器通知权限是否为"允许"**（最重要的一步）
2. Tampermonkey 图标 → 点击脚本 → "检查通知权限"
3. 点击"测试弹窗通知"验证功能是否正常
4. Windows 系统设置 → 通知 → 确保浏览器的通知没有被关闭
5. macOS 系统设置 → 通知 → 确保浏览器的通知没有被关闭
6. 如果浏览器 Notification API 不生效，脚本会自动降级使用 GM_notification 或页面内弹窗

### Edge 上脚本不运行

1. 确认已开启 Edge 的 **"允许用户脚本"** 扩展设置（详见安装步骤第一步）
2. 确认 Tampermonkey 扩展本身已启用
3. 打开闲鱼网页后，检查页面右上角是否有橙色"闲鱼监控: 运行中"状态标签
4. 如果没有状态标签，按 F12 打开控制台，搜索"闲鱼监控"关键词，看是否有脚本运行痕迹

### 脚本检测不到消息

1. 闲鱼网页版可能更新了 DOM 结构，导致脚本中的 CSS 选择器失效
2. 开启调试模式（Tampermonkey 菜单 → "开启调试模式"），在 F12 控制台查看详细检测日志
3. 如果确认选择器失效，可以修改脚本中 `CONFIG.MSG_ICON_SELECTORS` 和 `CONFIG.UNREAD_SELECTORS` 中的选择器列表来适配新的页面结构
4. 欢迎提交 Issue 或 PR 来更新选择器

## 自定义配置

脚本顶部有 `CONFIG` 配置区域，可以根据需求修改：

| 配置项 | 默认值 | 说明 |
|---|---|---|
| `CHECK_INTERVAL` | 5000 | 检测间隔（毫秒），改小检测更及时但更耗资源 |
| `NOTIFICATION_STICKY` | true | 通知不自动消失需手动关闭，改为 false 则 8 秒后自动消失 |
| `PLAY_SOUND` | true | 检测到新消息时播放提示音 |
| `SOUND_FREQ` | 800 | 提示音频率（Hz） |
| `SOUND_DURATION` | 300 | 提示音时长（毫秒） |
| `MAX_CONSECUTIVE_NOTIFY` | 5 | 最大连续通知次数，超过后进入静默冷却 |
| `SILENCE_COOLDOWN` | 60000 | 静默冷却时间（毫秒） |
| `DEBUG` | false | 开启后控制台输出详细检测日志 |

## 注意事项

- 脚本只在闲鱼网页标签页打开时才能工作，关闭标签页后监控停止
- 闲鱼网页版可能更新 DOM 结构，如果脚本检测不到消息，开启调试模式查看日志，可能需要调整选择器
- 脚本不会自动登录闲鱼，你需要自己登录
- 不建议同时开多个闲鱼标签页运行脚本
- 本脚本仅用于个人消息提醒，不涉及任何数据采集或自动化交易行为

## 项目结构

```
xianyu-message-monitor/
├── xianyu_message_monitor.user.js   # Tampermonkey 用户脚本（主文件）
├── README.md                         # 本文件
└── LICENSE                           # MIT 开源许可证
```

## 贡献

如果你在使用中发现闲鱼页面结构变化导致脚本失效，或者有改进建议，欢迎：

1. 提交 Issue 描述问题
2. 提交 PR 更新选择器或添加新功能
3. 在 Discussions 中分享使用经验

## 许可证

MIT License - 详见 [LICENSE](LICENSE) 文件
