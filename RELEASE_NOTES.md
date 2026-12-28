## 烧饼社区移动端 v0.0.4 更新日志

### 修复与优化
- **修复软件内更新唤起安装器报错**：移除与 `startActivityForResult` 冲突的 `FLAG_ACTIVITY_NEW_TASK` 标志，彻底解决 Android 应用内更新报 `ExpoIntentLauncher.startActivity` / `ActivityAlreadyStartedException` 的问题；新增防重复唤起锁与安装阶段状态提示。
- **暂时移除 PureSB 自定义主题**：移除尚未完全适配移动端的 PureSB 皮肤与自定义 CSS 注入，回归站点原生布局与性能，保留移动端防溢出/作者徽章折行保护、原生深浅色同步、大图预览与镜像站点切换。
- **精简设置面板**：移除「PureSB 主题搭配」入口，保留快捷操作、软件内更新、深浅色模式与站点地址配置，并将状态栏及底部安全区颜色对齐站点原生底色。
