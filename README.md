# 雁浏览器 · 官网（xyqapp.github.io）

雁浏览器（Yan Browser）官方网站的源码仓库，由 GitHub Pages 托管，线上地址：**https://xyqapp.github.io**

雁浏览器是一款安装包只有 1006 KB 的轻量安卓手机浏览器：不打包浏览器内核、不接第三方统计与广告 SDK，把能砍的都砍了，换来的是打开快、内存占用低、界面没有多余的东西。另有 Windows 电脑版。

## 站点入口

| 页面 | 地址 | 内容 |
| --- | --- | --- |
| 首页 | https://xyqapp.github.io/ | 版本与下载、功能说明、安装步骤、电脑版 |
| 关于 | https://xyqapp.github.io/about.html | 开发背景、技术取舍、包体构成 |
| 隐私 | https://xyqapp.github.io/privacy.html | 权限用途与数据处理说明 |
| 更新源 | https://xyqapp.github.io/version.json | App 内「检查更新」读取的版本接口 |
| APK 直链 | https://xyqapp.github.io/apk/yan-1.4.1.0.262.apk | 1,030,180 字节 |

## 下载

- 安卓手机版：[xyqapp/yan-browser Releases](https://github.com/xyqapp/yan-browser/releases)
- Windows 电脑版：[xyqapp/yan-browser-pc Releases](https://github.com/xyqapp/yan-browser-pc/releases)

当前版本：安卓 **V1.4.1.0.262**（1.4.1.0.262 / versionCode 404），电脑版 **V1.0.0.1**。

## 仓库内容

站点是纯静态页面，没有构建步骤，也没有外部依赖：

```
index.html      首页（含中/繁/英三套文案与主题切换）
about.html      关于
privacy.html    隐私说明
404.html        404 页
version.json    更新接口
sitemap.xml     sitemap
robots.txt      robots
apk/            安装包直链目录
extensions/     扩展中心服务端目录（catalog.json 与扩展脚本）
*.png *.jpg     图标、分享图、界面截图
```

## 扩展中心服务端

从 V1.4.1.0.262 起，浏览器扩展中心从本站按需同步扩展目录：

- 目录地址：https://xyqapp.github.io/extensions/catalog.json
- `catalog.json` 记录扩展元数据、脚本文件名与 SHA-256
- 扩展脚本存放在 `extensions/` 目录，用户点击「获取」时才会下载并校验

增加扩展时，把 `xxx.js` 放进 `extensions/`，在 `catalog.json` 的 `extensions` 数组中加入对应条目并填写脚本的 SHA-256，然后提交推送即可；下架扩展只需从 `catalog.json` 删除对应条目，客户端下次同步会自动隐藏卡片并清理本地状态。

## 维护

改文案：编辑对应 HTML，推送到 `main`，GitHub Pages 自动构建，约 1～2 分钟生效。

发版时这些地方要一起改，否则 App 内的更新提示会读不到新版本：

1. `version.json` 的 `versionName`、`versionCode`、`url`、`size`
2. `index.html` 里的版本号、包体大小、下载链接、二维码与本次更新内容
3. `about.html`、`changelog.html`、`README.md`、`blog/*.html`、`sitemap.xml` 里的版本、大小、日期与哈希
4. 校验 `extensions/` 目录（`catalog.json` 与所有脚本的 SHA-256 一致），随站点提交推送
5. 推送后等待 GitHub Pages 构建完成，校验线上版本、APK、扩展目录并推送 IndexNow

仓库同级的 `发版.py` 会完成以上站点更新、GitHub Release 创建、yan-browser README 更新、Pages 等待和线上校验；新增扩展目录可通过 `--ext-dir` 指定来源目录同步到 `extensions/`。

## 关于关键词

雁浏览器、雁浏览器官网、雁浏览器下载、雁浏览器手机版、轻量浏览器、1006KB 浏览器、Yan Browser、Android 浏览器 APK、Windows 电脑版浏览器。

## 反馈

问题与建议请提到 [xyqapp/yan-browser Issues](https://github.com/xyqapp/yan-browser/issues)。

## 许可

站点文案与设计归作者所有；页面内引用的第三方 logo、名称归各自所有者。
