## 烧饼社区移动端 v0.0.5 更新日志

### 体验与稳定性优化
- **WebView 崩溃自动恢复**：监听 Android `onRenderProcessGone` 与 iOS `onContentProcessDidTerminate`，后台切回偶发白屏时自动重建恢复页面。
- **优化 GitHub 外链分流**：仅保留 GitHub OAuth 登录路径在应用内打开，帖子中点击 GitHub 仓库/Issue 链接改由系统外部浏览器打开。
- **悬浮球升级**：更换为更直观的设置图标，支持记住左右停靠位置与高度；静止片刻自动降低透明度减少阅读遮挡，触碰立即恢复。
- **新增一键分享**：设置抽屉快捷栏新增「分享」按钮，可直接调用系统分享面板转发当前帖子标题与链接。
- **缓存与体积清理**：大图保存相册时附加 `Referer` 请求头并在保存后自动删除临时文件；App 启动时自动清理已安装旧版本的缓存 APK；移除 4 个未使用的冗余依赖包精简安装包体积。

### iOS 支持
- **新增 iOS 未签名安装包（`linux-sb-ios-unsigned.ipa`）**：随 Release 自动构建，可使用巨魔（TrollStore）、AltStore、SideStore 或个人签名工具安装体验。
