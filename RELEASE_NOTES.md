## 烧饼社区移动端 v0.0.7 更新日志

### 问题修复
- **修复黑夜模式进帖子变回日间模式**：新增网页与 App 的深浅色双向实时同步（`MutationObserver`），在网页首页切换黑夜/日间模式后，App 状态栏、底栏与偏好设置会即时同步，点进任何帖子都保持一致不再被覆写回日间模式。
- **修复悬浮球白色八边形与 Toast 阴影透底**：改用纯色背景配合 Android `needsOffscreenAlphaCompositing` 离屏合成，彻底消除圆角半透明视图在 Android `elevation` 下的八边形伪影。

### 原生体验与配置优化
- **新增浅/深色自适应启动屏**：接入 `expo-splash-screen`，按系统浅/深色展示对应底色与启动图标，消除深色模式冷启动闪白屏。
- **Android 底部系统导航栏融色**：接入 `expo-navigation-bar`，底部导航栏图标随浅/深色主题自动切换。
- **优化发帖软键盘布局**：显式配置 `softwareKeyboardLayoutMode: "resize"`，回复帖子时视口自适应收缩，减少底部输入框被键盘遮挡。
- **支持站内附件下载与更多 Deep Link**：点击 `.zip` / `.pdf` / `.apk` 等常见附件链接时自动交由系统浏览器下载；Deep Link 路由扩展支持 `/node/` 与 `/tag/`。
- **规范 Android `versionCode`**：显式配置并递增 `versionCode`（7），提升后续覆盖安装体验。
