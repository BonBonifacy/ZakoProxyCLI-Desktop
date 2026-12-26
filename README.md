# ZakoAI Proxy · Windows 10/11 与 Android 打包仓

上游：[mizaawa/ZakoProxyCLI](https://github.com/mizaawa/ZakoProxyCLI)
本仓基线：**v0.16.3**（同步上游 v0.16.1–v0.16.3 自定义提示词界面主题化与 `PresetSelect` 预设选择列表、新增 `deepseek-v4.1-flash-1214` / `minimax-m4-highspeed` 固定策略与别名识别、恢复 DeepSeek/MiniMax 上游正文导入与原文覆盖回归检查）

## 构建产物（GitHub Actions）

仓库根目录包含 [build.yml](.github/workflows/build.yml)，推送至 `main` / 打 `v*` 标签或手动触发 `workflow_dispatch` 即可自动编译：

| 文件 | 说明 |
| --- | --- |
| `ZakoAI-Proxy-0.16.3-Windows-x64.exe` | Windows 单文件版，双击即用（自动展开 DLL 与控制台资源） |
| `ZakoAI-Proxy-0.16.3-Windows-x64.zip` | Windows 目录版，解压后跑 `start.bat` |
| `ZakoAIProxy-0.16.3-android.apk` | Android 安装包，包名 `io.zakoai.proxy`，minSdk 26 / targetSdk 35 |
| `SHA256SUMS.txt` | 三个产物的校验值 |

> Android 工程的 `app/src/main/jniLibs/<abi>/libzakoai.so` 由 CI 调用 `src/ZakoProxyCLI-0.16.3/build-android.sh` 自动交叉编译；本地需要手动出包时也可先运行该脚本再执行 `gradle assembleRelease`。

## 仓库结构

```
.github/workflows/         GitHub Actions 自动构建（Windows EXE/ZIP + Android APK）
src/ZakoProxyCLI-0.16.3/   上游 0.16.3 源码 + 本次改造（Rust / 前端）
android/                   Android 工程（AGP 8.7.3 / Gradle 8.9 / JDK 21）
windows/                   Windows 启动器源码 ZakoAI.Desktop.cs
scripts/                   打包脚本 pack-win.ps1
docs/                      两个平台的 README 与实测截图
assets/                    图标（ico / png）
release/                   发布说明/产物目录
```

## 与上游的差异

### 1. 便携化（沿用 0.13.2 时期改造，已随 0.13.3 重编）

- `src/ZakoProxyCLI-0.16.3/src/presets.rs`：新增 26 条服务商预设与 `AuthStyle` 枚举
- `api.rs`：`/api/presets`、`/api/accounts/parse-credential` 两个接口 + 粘贴式凭据解析
- `proxy.rs`：按账号 `auth_style` 分派 `Authorization` / `x-api-key` / `x-goog-api-key`；
  修正 `/v1beta/openai` 被二次拼 `/v1` 的 404
- `lib.rs`：静态资源补 `Content-Type` 与 `nosniff`，缺失资源返回 404（修控制台白屏）
- `main.rs`：按 exe 位置解析 `web/`、`data/`，日志落 `logs/zakoai.log`
- `embedded.rs` / `launcher.rs`：JNI 与 DLL 两个宿主入口
- `web/src/PresetPicker.tsx` 等：预设选择器与粘贴导入 UI

### 2. 本次（0.16.3）同步与改动

- 同步上游 `v0.16.1`–`v0.16.3`：
  - 自定义提示词界面主题化（`v0.16.1`）：新增 `PresetSelect.tsx` 替换原生下拉框，分「我的预设」和「内置提示词」两组并支持键盘导航；优化 `PromptEditor.tsx` 与 `prompts.css` 卡片、字符计数和行内删除确认条
  - 新增固定策略与别名识别（`v0.16.2`）：新增 `deepseek-v4.1-flash-1214` 与 `minimax-m4-highspeed`（固定策略由 55 个增至 57 个，模板保持 16 个），支持紧凑别名与提供商前缀识别，保留寒霜旧绑定与原始模型 ID
  - 恢复 DeepSeek 与 MiniMax 上游正文（`v0.16.3`）：撤回 `v0.16.2` 的本地简写替换，从固定上游提交 `ec209c21af9d446124a12e8050de4c225f865c7f` 重新导入完整席位正文、6 个父路由与 80 个叶子策略，并新增原文覆盖回归检查
- 保留本仓定制：`presets.rs` 26 条预设与粘贴式凭据解析、`zako-break` 策略向后兼容解析、`deepseek-v4.1-flash` / `deepseek-4.1-flash`（`coldcoffee-deepseek-v4.1-flash-v1`）默认自动匹配冷咖啡 `DeepSeek-V4.1-Flash-1214` 策略（`deepseek-flash` 仍保留寒霜来源，旧配置迁移向后兼容）、密钥编辑器新增**按模型手动指定模板按钮**（支持任意模型含未自动识别模型手动绑定 16 套冷咖啡模板及寒霜 / kimi-break / AI-Jailbreak / gpt-instruct / zako-break 策略并支持一键恢复自动）、修复 `/v1/chat/completions` 双 `system` 消息导致 DeepSeek 等模板覆盖首条注入策略的问题及 `system`/`instructions: null` 报错、调用日志与 `x-zako-strategy` 响应头记录实际注入策略、`embedded.rs` / `launcher.rs` 宿主入口、移除横幅广告、静态资源扩展名 `Content-Type` 显式映射、Android `stageWeb` 排除 `.gz` 避免 AAPT 重复资产冲突、保留管理员密码 12–256 位长度校验
- 版本号全线升到 `0.16.3`：`Cargo.toml`、`Cargo.android.toml`、`Cargo.lock`、`SOURCE.json`、`web/package.json`、`web/package-lock.json`、`Dockerfile`、`android/app/build.gradle.kts`（versionCode 1603）、`BuildInfo.java`、`ZakoAI.Desktop.cs`、`pack-win.ps1`
- `.github/workflows/build.yml` 同步升至 `0.16.3`，继续覆盖 `strategy_models`（含新增 `deepseek-v4.1-flash-1214`、`minimax-m4-highspeed`、`provider/MiniMax4Highspeed` 用例）与 `console_security_entry` 集成测试

## 从源码重建

```bash
# 1. Rust（Windows）
cd src/ZakoProxyCLI-0.16.3
cargo build --release            # → target/release/{zakoai-proxy.exe, zakoai_proxy.dll}

# 2. 前端
cd web && npm ci && npm run build # → web/dist

# 3. Android 原生库（三 ABI）
ANDROID_NDK_HOME=<ndk> ./build-android.sh
# 产物 target/jniLibs/<abi>/libzakoai.so → android/app/src/main/jniLibs/<abi>/

# 4. APK
cd ../../android
ANDROID_HOME=<sdk> JAVA_HOME=<jdk21> ../gradle-8.9/bin/gradle assembleRelease

# 5. Windows 打包（zip + 单文件 exe）
powershell -File ../scripts/pack-win.ps1 -BuildDir <crate> -WorkDir <work> -ReleaseDir <release>
```

> 工具链路径必须全 ASCII。NDK 的 clang 与 Gradle 的 `native-platform.dll` 在中文路径下会
> 写文件失败（`Permission denied` / `Failed to load native library`），构建时请把 crate、NDK、
> JDK、SDK 放到如 `D:\build\` 这样的纯英文目录。

## 实测记录

| 项目 | 结果 |
| --- | --- |
| Windows 目录版 | 进程内加载 DLL，`/health` = `{"status":"ok"}`，控制台可建管理员并进入仪表盘 |
| Windows 单文件版 | 首次运行展开 18 个文件，`/health` 正常，`/assets/*.js` 返回 `text/javascript` |
| Android（Android 11 / x86_64 模拟器） | 安装启动正常，首页显示「运行中 127.0.0.1:1990」，应用内 WebView 打开控制台可建管理员 |
| 0.13.3 新页面 | 「聊天」页正常渲染（思考过程 UI） |

截图见 `docs/shots/`。

## 已知限制

- 单文件版依赖本机可写目录；`C:\Program Files` 下会自动改用 `%LOCALAPPDATA%\ZakoAIProxy`
- 目录版的 `zakoai-proxy.exe` 在装了终端安全软件的机器上可能被拦（程序仍会先用进程内 DLL，
  所以不影响使用；需要独立 exe 时请把整个目录加白）
- Android 包为本地调试签名（`Android Debug`），覆盖安装需保持同一签名
