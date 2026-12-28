# 烧饼社区 Android 移动端 (`linux-sb-mobile`)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Platform: Android](https://img.shields.io/badge/Platform-Android-3DDC84.svg)](https://github.com/sunshineBoy-code/linux-sb-mobile/releases)
[![Expo](https://img.shields.io/badge/Expo-React%20Native-000020.svg)](https://expo.dev/)
[![Release](https://img.shields.io/github/v/release/sunshineBoy-code/linux-sb-mobile)](https://github.com/sunshineBoy-code/linux-sb-mobile/releases)

基于 **Expo + React Native + TypeScript** 构建的 [`linux.sb`](https://linux.sb)（烧饼社区）非官方开源 **Android 客户端**。采用沉浸全屏 WebView 增强架构，保留社区原汁原味的完整功能与排版，同时补齐悬浮快捷工具、原生大图保存、外链智能分流与应用内一键更新等移动端体验。

> **声明**：本项目为社区爱好者自制的非官方开源客户端，与 `linux.sb` 官方无隶属关系。目前仅维护 **Android** 版本。

---

## 功能特性

- **沉浸全屏原生体验**：直接基于系统原生 WebView 内核加载站点，完整保留社区导航、登录态、Cookie 与全部交互功能，不触发异常风控拦截；内置窄屏防溢出与帖子作者徽章折行保护，并支持 Android 后台切回渲染进程崩溃自动恢复（防白屏）。
- **边缘可拖动悬浮球**：可自由拖动并自动吸附屏幕左/右侧边缘，重启 App 自动记住停靠位置；静止数秒自动淡化半透明减少遮挡，触碰立即恢复。
- **极简设置抽屉**：轻点悬浮球即可使用常用快捷操作：
  - **刷新 / 回顶部 / 一键系统分享 / 外部浏览器打开 / 清理缓存**
  - **深浅色模式**：支持 `跟随系统 / 浅色 / 深色`，自动同步站点原生深浅色及状态栏融色
  - **自定义站点地址**：支持切换镜像域名与一键恢复默认
- **原生大图预览与保存**：拦截帖子正文图片点击，支持左右滑切、双击放大、一键保存到系统相册（附带防盗链请求头并在保存后自动清理临时缓存）。
- **外链分流与 Deep Link**：站内域名与 OAuth 登录路径在 App 内打开，帖子中的 GitHub 仓库等外部链接自动交由系统浏览器打开；支持从外部点击 `https://linux.sb/topic/*`、`https://linux.sb/user/*` 或 `linuxsb://` 直接唤起 App 跳转。
- **Android 软件内一键更新**：自动检查 GitHub Releases 最新版本，支持应用内带进度条下载 APK 并直接唤起系统安装器覆盖升级，启动时自动清理旧版本残留安装包缓存。

---

## 安全与隐私说明

- **零中转服务器**：所有请求均由客户端直连 `https://linux.sb`（或你自定义的镜像域名），不经过任何第三方服务器。
- **纯本地存储**：用户偏好设置仅存储在本地 `AsyncStorage`，登录态与 Cookie 由系统 WebView 本地管理，不收集、不上传任何个人数据。
- **开源透明构建**：Releases 中的 Android 安装包均由 [GitHub Actions](.github/workflows/build.yml) 基于本仓库公开源码自动构建并签名发布。

---

## 安装与下载

前往 [Releases](https://github.com/sunshineBoy-code/linux-sb-mobile/releases) 下载最新版本的 `linux-sb-android.apk` 安装即可。

> **覆盖更新说明**：安装包使用固定正式签名证书，后续新版本可直接通过悬浮球面板顶部「软件内更新」一键下载并覆盖安装，无需卸载重装，不会丢失登录态与偏好设置。

---

## 本地开发

### 环境要求
- Node.js 22+
- npm

### 启动与检查
```bash
git clone https://github.com/sunshineBoy-code/linux-sb-mobile.git
cd linux-sb-mobile
npm install
npm start            # 启动 Expo 开发服务器
npm run typecheck    # TypeScript 类型检查
```

---

## 自行构建 Android APK（GitHub Actions）

仓库已内置 [`.github/workflows/build.yml`](.github/workflows/build.yml)，可自动执行类型检查并打包签名 APK：

1. Fork 本仓库。
2. 如需使用自己的正式签名证书，在仓库 **Settings → Secrets and variables → Actions** 中配置以下 Secrets（未配置时默认回退为 debug 签名）：
   - `ANDROID_KEYSTORE_BASE64`
   - `ANDROID_KEYSTORE_PASSWORD`
   - `ANDROID_KEY_ALIAS`
   - `ANDROID_KEY_PASSWORD`
3. 进入 **Actions → Build Android APK → Run workflow** 手动触发打包，或推送 `v*` 标签自动构建并发布 Release：
   ```bash
   git tag v0.0.5
   git push origin v0.0.5
   ```

---

## 项目结构

```text
.
├── App.tsx                               # 应用入口、沉浸全屏 WebView 与交互调度
├── app.json                              # Expo 与 Android 原生配置
├── RELEASE_NOTES.md                      # 当前版本发布说明
├── src/
│   ├── components/
│   │   ├── ErrorView.tsx                 # 网络异常兜底页
│   │   ├── FloatingMenuButton.tsx        # 边缘贴靠可拖动悬浮球
│   │   ├── ImageViewerModal.tsx          # 原生大图浏览器与相册保存
│   │   ├── SettingsModal.tsx             # 极简设置抽屉
│   │   ├── ToastHost.tsx                 # 轻提示组件
│   │   └── UpdateModal.tsx               # 检查更新、下载进度与日志弹窗
│   ├── config/
│   │   ├── injectedScripts.ts            # 移动端基础排版保护、深浅色同步与大图拦截脚本
│   │   └── site.ts                       # 站点域名与外链分流规则
│   ├── services/
│   │   └── updater.ts                    # GitHub Releases 检查、APK 下载安装与旧缓存清理
│   ├── storage/
│   │   └── preferences.ts                # 本地偏好设置持久化
│   └── theme/
│       └── colors.ts                     # 浅色/深色调色板
├── scripts/
│   └── configure-android-signing.js      # CI 正式签名注入脚本
└── .github/workflows/
    └── build.yml                         # GitHub Actions Android 自动构建与发布流程
```

---

## 参与贡献

欢迎通过 [Issues](https://github.com/sunshineBoy-code/linux-sb-mobile/issues) 反馈 Bug 或提出改进建议，也欢迎直接提交 Pull Request。提交前请确保通过类型检查：

```bash
npm run typecheck
```

## 更新日志

完整版本记录请查看 [RELEASE_NOTES.md](RELEASE_NOTES.md) 或 [GitHub Releases](https://github.com/sunshineBoy-code/linux-sb-mobile/releases)。

## 开源协议

本项目基于 [MIT License](LICENSE) 开源。
