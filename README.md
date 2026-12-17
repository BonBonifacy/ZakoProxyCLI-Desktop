# ZakoAI Proxy · Windows 10/11 与 Android 打包仓

上游：[mizaawa/ZakoProxyCLI](https://github.com/mizaawa/ZakoProxyCLI)
本仓基线：**v0.16.0**（同步上游 v0.14.8–v0.16.0 旗舰模型策略、官方域名 `zakoapi.ai` 迁移、服务商协议与网关路由、以及按密钥自定义提示词草稿与预设）

## 构建产物（GitHub Actions）

仓库根目录包含 [build.yml](.github/workflows/build.yml)，推送至 `main` / 打 `v*` 标签或手动触发 `workflow_dispatch` 即可自动编译：

| 文件 | 说明 |
| --- | --- |
| `ZakoAI-Proxy-0.16.0-Windows-x64.exe` | Windows 单文件版，双击即用（自动展开 DLL 与控制台资源） |
| `ZakoAI-Proxy-0.16.0-Windows-x64.zip` | Windows 目录版，解压后跑 `start.bat` |
| `ZakoAIProxy-0.16.0-android.apk` | Android 安装包，包名 `io.zakoai.proxy`，minSdk 26 / targetSdk 35 |
| `SHA256SUMS.txt` | 三个产物的校验值 |

> Android 工程的 `app/src/main/jniLibs/<abi>/libzakoai.so` 由 CI 调用 `src/ZakoProxyCLI-0.16.0/build-android.sh` 自动交叉编译；本地需要手动出包时也可先运行该脚本再执行 `gradle assembleRelease`。

## 仓库结构

```
.github/workflows/         GitHub Actions 自动构建（Windows EXE/ZIP + Android APK）
src/ZakoProxyCLI-0.16.0/   上游 0.16.0 源码 + 本次改造（Rust / 前端）
android/                   Android 工程（AGP 8.7.3 / Gradle 8.9 / JDK 21）
windows/                   Windows 启动器源码 ZakoAI.Desktop.cs
scripts/                   打包脚本 pack-win.ps1
docs/                      两个平台的 README 与实测截图
assets/                    图标（ico / png）
release/                   发布说明/产物目录
```

## 与上游的差异

### 1. 便携化（沿用 0.13.2 时期改造，已随 0.13.3 重编）

- `src/ZakoProxyCLI-0.16.0/src/presets.rs`：新增 26 条服务商预设与 `AuthStyle` 枚举
- `api.rs`：`/api/presets`、`/api/accounts/parse-credential` 两个接口 + 粘贴式凭据解析
- `proxy.rs`：按账号 `auth_style` 分派 `Authorization` / `x-api-key` / `x-goog-api-key`；
  修正 `/v1beta/openai` 被二次拼 `/v1` 的 404
- `lib.rs`：静态资源补 `Content-Type` 与 `nosniff`，缺失资源返回 404（修控制台白屏）
- `main.rs`：按 exe 位置解析 `web/`、`data/`，日志落 `logs/zakoai.log`
- `embedded.rs` / `launcher.rs`：JNI 与 DLL 两个宿主入口
- `web/src/PresetPicker.tsx` 等：预设选择器与粘贴导入 UI

### 2. 本次（0.16.0）同步与改动

- 同步上游 `v0.14.8`–`v0.16.0`：
  - 冷咖啡策略同步（December & v4.0.0-preview.1）：新增 `gpt-6.3-astra`、`kimi-k3.1-pro`、`minimax-m4`、`qwen4-max` 等模型匹配，固定条目由 51 个增至 55 个、16 个冷咖啡模板全面刷新
  - 官方服务商域名由 `zayuapi.com` 迁移至 `zakoapi.ai`（加载旧库时自动迁移，保持 `official-zayuai` ID 与凭据兼容）
  - 服务商协议与账号导入增强：新增 Sub2API 独立模型网关（`gateway_url` / `endpoint`）、New API 兼容路径与分页、RSA/PKCS#8 依赖、账号列表显示绑定的服务商与分组信息
  - 按密钥自定义提示词与命名预设库（`/api/keys/{id}/prompts`、`/api/profiles/{id}`、`PromptEditor` 与 `PromptPatch` 乐观锁及每密钥最多 50 份 / 10 万字符草稿预设）
- 保留本仓定制：`presets.rs` 26 条预设与粘贴式凭据解析、`zako-break` 策略向后兼容解析、`embedded.rs` / `launcher.rs` 宿主入口、移除横幅广告、静态资源扩展名 `Content-Type` 显式映射、Android `stageWeb` 排除 `.gz` 避免 AAPT 重复资产冲突、保留管理员密码 12–256 位长度校验
- 版本号全线升到 `0.16.0`：`Cargo.toml`、`Cargo.android.toml`、`Cargo.lock`、`SOURCE.json`、`web/package.json`、`web/package-lock.json`、`Dockerfile`、`android/app/build.gradle.kts`（versionCode 1600）、`BuildInfo.java`、`ZakoAI.Desktop.cs`、`pack-win.ps1`
- `.github/workflows/build.yml` 同步升至 `0.16.0`，继续覆盖 `strategy_models`（含新增 `prompts` 子模块测试）与 `console_security_entry` 集成测试

## 从源码重建

```bash
# 1. Rust（Windows）
cd src/ZakoProxyCLI-0.16.0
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
