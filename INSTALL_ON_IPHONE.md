# LiftLog 铁记 — 安装到你的 iPhone 指南

本指南完全面向 **Windows 电脑 + 无付费苹果开发者账号** 的场景。你可以按两种方式把 LiftLog 运行或安装到自己的 iPhone 上。

---

## 方式一：2 分钟真机即时预览（Expo Go，适合日常开发与体验）

1. 在 iPhone 的 **App Store** 中搜索并免费安装 **Expo Go**。
2. 确保你的 Windows 电脑与 iPhone 连接在**同一个 Wi-Fi** 下。
3. 在 Windows 终端中进入项目目录并启动开发服务：
   ```powershell
   cd C:\Users\admin\.gemini\antigravity\scratch\liftlog
   npm.cmd start
   ```
   > 提示：如果电脑和手机不在同一局域网（如公司 Wi-Fi 隔离了局域网设备），可改用隧道模式：
   > `npx.cmd expo start --tunnel`
4. 用 iPhone 自带的**相机**扫描终端里出现的二维码，点击横幅即可在 **Expo Go** 中直接打开完整原生界面。

---

## 方式二：打包成独立原生 `.ipa` 装到 iPhone 桌面（无需 Mac、无需 99 美元开发者账号）

项目中已经内置了免费的云端 macOS 编译工作流（`.github/workflows/build-ios-ipa.yml`），按以下 4 步即可生成真正的独立 iOS 安装包：

### 第 1 步：把项目上传到 GitHub 仓库
1. 在 GitHub 上新建一个仓库（公开仓库可无限使用免费 macOS Actions 构建额度；私有仓库每月也含免费额度）。
2. 在项目目录下推送代码：
   ```powershell
   cd C:\Users\admin\.gemini\antigravity\scratch\liftlog
   git init
   git add .
   git commit -m "Initial LiftLog iOS app"
   git branch -M main
   git remote add origin https://github.com/<你的用户名>/<你的仓库名>.git
   git push -u origin main
   ```

### 第 2 步：一键触发云端编译 `.ipa`
1. 打开你的 GitHub 仓库页面，点击顶部的 **Actions** 标签。
2. 在左侧选择 **Build iOS IPA (Unsigned for Sideloading)**。
3. 点击右侧 **Run workflow** 按钮，等待约 8–12 分钟。
4. 构建成功后，点进本次记录，在底部 **Artifacts** 区域下载 **`LiftLog-unsigned-ipa`** 并解压，得到 `LiftLog-unsigned.ipa`。

### 第 3 步：在 Windows 上侧载安装到 iPhone
推荐使用以下任意一款免费工具（均支持免费 Apple ID）：

* **方案 A：Sideloadly（最简单，3 分钟装好）**
  1. 在 Windows 安装苹果官方 **iTunes**（官网非微软商店版）与 **iCloud**，并下载 **Sideloadly**。
  2. 用数据线把 iPhone 连接到 Windows 电脑并点击「信任此电脑」。
  3. 打开 Sideloadly，把 `LiftLog-unsigned.ipa` 拖进去，输入你的免费 Apple ID，点击 **Start** 即可自动签名并安装到 iPhone 桌面。
* **方案 B：SideStore（推荐长期使用，支持手机连 Wi-Fi 自动续签）**
  1. 首次在 Windows 上通过 AltServer 把 SideStore 装到 iPhone。
  2. 之后只需把 `LiftLog-unsigned.ipa` 传到 iPhone 的「文件」App 里，在 SideStore 中点击 `+` 导入即可安装，并在手机端 Wi-Fi 环境下随时一键续签。

### 第 4 步：在 iPhone 上信任证书与开启开发者模式（仅首次需要）
1. 打开 iPhone **设置 → 通用 → VPN 与设备管理**，点击你的 Apple ID 开发者条目，选择 **「信任」**。
2. 打开 iPhone **设置 → 隐私与安全性 → 开发者模式**，打开开关并按提示重启一次手机即可正常运行 LiftLog！

> **关于免费 Apple ID 的说明**：苹果规定免费个人签名证书的有效期为 **7 天**，到期前重新用 Sideloadly 插线覆盖安装（或用 SideStore 手机一键续签）即可继续使用，你的所有训练记录、体态数据和身材照片**都会完整保留在手机本地，不会丢失**。
