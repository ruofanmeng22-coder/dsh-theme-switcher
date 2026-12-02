# Theme switcher · 主题切换

一个 [DeepSeek Harness](https://github.com/deepseek-ai) 插件：为 Web 界面注册额外的强调色主题，并在 **设置** 面板中新增 **主题库** 分区，一键切换配色，还可上传自定义背景图片。

## 功能

- 三套强调色主题，每套各含浅色与深色两个变体，共 6 个：
  - 海雾蓝（ocean）
  - 樱语粉（sakura）
  - 松林绿（forest）
- 每个变体覆盖 alias token 层：背景、侧栏底色、边框、正文与次要文字、品牌主色，切换后整个界面色调随主题变化。
- 设置面板新增 **主题库** 分区，以色卡形式列出全部可选主题（跟随系统 / 浅色 / 深色 / 6 个强调色主题），点击立即生效，当前主题显示 **使用中** 徽标。
- **背景图片**：上传一张本地图片（2MB 以内）铺在应用底色层上，面板底色自动变为半透明，提供 **压暗** 与 **面板不透明度** 两个滑杆平衡氛围与可读性。
- 主题与背景偏好保存在浏览器 localStorage，刷新页面后自动恢复。

详见 [docs/DETAIL.md](docs/DETAIL.md)。

## 安装

1. 克隆本仓库到任意目录：
   ```bash
   git clone https://github.com/ruofanmeng22-coder/dsh-theme-switcher.git
   ```
2. 打开 DeepSeek Harness 的 **Plugins（插件）** 页面，点击 **Add plugin（添加插件）**，选择克隆出来的 `theme-switcher` 目录即可。

无需安装依赖或构建——插件只由 `package.json`、`cordis.patch.yml` 和若干 JS / 图标 / 语言文件组成。

## 使用

1. 打开 **设置**（侧边栏底部齿轮）。
2. 进入 **主题库** 分区。
3. 点击任意色卡即可切换；在页面底部可上传背景图片并调整透明度。

## 已知限制

- 自定义主题 id 的偏好由浏览器 localStorage 持久化，更换浏览器或清除站点数据后会回到内置偏好。
- 卸载插件不会删除 localStorage 中的 `dsh-theme-switcher.*` 键，重新安装后会恢复上次的主题与背景。
- 停用或卸载本插件后，主题服务会自动把偏好重置为默认值。

## License

MIT
