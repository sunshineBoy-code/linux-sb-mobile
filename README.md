# 烧饼社区移动端 (`linux-sb-mobile`)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Expo](https://img.shields.io/badge/Expo-React%20Native-000020.svg)](https://expo.dev/)
[![Release](https://img.shields.io/github/v/release/sunshineBoy-code/linux-sb-mobile)](https://github.com/sunshineBoy-code/linux-sb-mobile/releases)

基于 **Expo + React Native + TypeScript** 构建的 [`linux.sb`](https://linux.sb)（烧饼社区）非官方第三方移动客户端，提供全站核心页面原生渲染、楼中楼互动、原生点赞/打赏、主题切换与 Android 应用内更新体验。

> **声明**：本项目为社区爱好者自制的非官方开源客户端，与 `linux.sb` 官方无隶属关系。

---

## 功能特性

### 全站原生界面
- **首页信息流与热榜**：支持全部 10 个官方版块、9 项官方筛选流（新评论 / 新帖子 / 精华 / 热议 / 抽奖 / 发卡 / 红包 / 优选 / 足迹），展示特性徽章、可用率与浏览数；每日热榜支持 `24小时 / 36小时 / 一周` 切换。
- **帖子详情与楼中楼**：按真实楼层号自动归拢子回复（楼中楼缩进布局），展示作者称号与编号徽章、`UID`、可点击节点胶囊、可折叠打赏记录卡片及饼友备注。
- **100% 原生互动**：主贴与回复支持原生点赞 / 取消点赞、真实积分档位打赏、快捷引用回复、收藏与发帖。
- **搜索、私信与个人中心**：支持 Meilisearch 帖子摘要与用户搜索、私信收件箱、通知中心、他人主页（统计与关注/取消关注）以及个人中心快捷入口。

### 移动端体验与增强
- **主题与外观**：支持浅色 / 深色 / 跟随系统主题切换，适配刘海屏与安全区，内置触觉反馈（Haptics）。
- **链接直达与图片保存**：支持拦截 `https://linux.sb/topic/*` 与 `/user/*` 链接在客户端内打开，支持一键保存帖子图片到相册。
- **Android 应用内更新**：检测到新版本后支持应用内实时进度下载并唤起系统安装器覆盖升级，同时保留浏览器下载兜底。
- **网页兜底与验证兼容**：针对暂未原生化的页面或人机验证场景，支持无缝切换至内置 WebView 处理，并保留持久化登录态。

---

## 安全与隐私说明

- **零中转服务器**：所有网络请求均由客户端直连 `https://linux.sb`（或你自定义的镜像域名），不经过任何第三方服务器。
- **本地存储**：登录态、Cookie、浏览记录与饼友备注仅保存在本地设备（`expo-secure-store` / `AsyncStorage`），不收集、不上传任何用户数据。
- **透明构建**：Releases 中的 Android 安装包由 [GitHub Actions](.github/workflows/build.yml) 从本仓库公开源码自动构建并签名发布。

---

## 安装与下载

### Android（推荐）
前往 [Releases](https://github.com/sunshineBoy-code/linux-sb-mobile/releases) 下载最新版本的 `linux-sb-android.apk` 安装即可。

> **升级提示**：从 `v2.5.0` 起启用固定正式 Android 签名证书。如果你此前安装过 `v2.4.0` 或更早版本，请先卸载旧版再安装一次；从 `v2.5.0` 起后续版本均可在应用内直接覆盖升级，不会丢失登录态与本地数据。

### iOS
当前 CI 默认自动产出 Android APK。iOS 可通过以下方式自行构建：
- 使用 [Expo EAS Build](#方式二expo-eas-build-云端构建android--ios) 云端打包；
- 或在 macOS 环境下通过 `npx expo run:ios` 本地编译安装。

---

## 本地开发与验证

### 环境要求
- Node.js 22+
- npm

### 启动开发服务器
```bash
git clone https://github.com/sunshineBoy-code/linux-sb-mobile.git
cd linux-sb-mobile
npm install
npm start
```

### 代码检查与测试
```bash
npm run typecheck    # TypeScript 类型检查
npm run test:parser  # HTML 解析器回归测试
```

---

## 自行构建安装包

### 方式一：GitHub Actions 自动构建 Android APK（推荐）

仓库已内置 [`.github/workflows/build.yml`](.github/workflows/build.yml)，支持自动执行类型检查、解析器测试并打包签名 APK：

1. Fork 本仓库。
2. 如需使用自己的正式签名证书，在仓库 **Settings → Secrets and variables → Actions** 中配置以下 Secrets：
   - `ANDROID_KEYSTORE_BASE64`
   - `ANDROID_KEYSTORE_PASSWORD`
   - `ANDROID_KEY_ALIAS`
   - `ANDROID_KEY_PASSWORD`
3. 进入 **Actions → Build Android APK → Run workflow** 手动触发，或推送 `v*` 标签（如 `v2.5.0`）自动构建并创建 Release：
   ```bash
   git tag v2.5.0
   git push origin v2.5.0
   ```

### 方式二：Expo EAS Build 云端构建（Android & iOS）

```bash
npm install -g eas-cli
eas login
eas init

# 构建 Android 安装包
eas build --platform android --profile preview

# 构建 iOS 安装包（需要 Apple Developer 账号；模拟器包可使用 --profile ios-simulator）
eas build --platform ios --profile preview
```

---

## 项目结构

```text
.
├── App.tsx                  # 应用入口与导航容器
├── app.json                 # Expo 与双端原生配置
├── src/
│   ├── api/                 # 接口请求与 HTML 解析器
│   ├── components/          # 通用 UI 组件
│   ├── config/              # 站点域名与常量配置
│   ├── screens/             # 首页、帖子详情、版块、发帖、搜索、私信、通知、个人中心等页面
│   ├── services/            # 应用内更新等业务服务
│   ├── storage/             # 本地持久化与安全存储
│   └── theme/               # 浅色/深色主题定义
├── tests/                   # HTML 解析器回归测试
├── scripts/                 # CI 签名配置等辅助脚本
└── .github/workflows/       # GitHub Actions 自动构建与发布流程
```

---

## 参与贡献

欢迎通过 [Issues](https://github.com/sunshineBoy-code/linux-sb-mobile/issues) 反馈 Bug、社区前端改版导致的解析异常或新功能建议，也欢迎直接提交 Pull Request！

提交 PR 前请确保通过本地检查：
```bash
npm run typecheck
npm run test:parser
```

---

## 更新日志

完整版本变更请查看 [RELEASE_NOTES.md](RELEASE_NOTES.md) 或 [GitHub Releases](https://github.com/sunshineBoy-code/linux-sb-mobile/releases)。

## 开源协议

本项目基于 [MIT License](LICENSE) 开源。
