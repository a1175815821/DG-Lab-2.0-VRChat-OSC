# 更新日志 Changelog

所有版本的逐项更新记录。当前版本见仓库 [README](README.md#-更新日志) 与 [Releases](https://github.com/a1175815821/DG-Lab-2.0-VRChat-OSC/releases)。

## v3.5.0 (当前)

修复本轮实测确认的 7 项问题：

- **OSC 归零消息立即生效**：低于启动阈值时清空旧窗口并下发零功率，窗口内和窗口末尾的归零消息都不会被旧高值覆盖；A/B 通道均修复。
- **窗口末尾信号自动结算**：当前消息先入队，窗口到期由定时器完成结算，不再依赖下一条 OSC 消息触发；停止或重新连接时取消待处理窗口。
- **零强度上限恢复不再产生额外输出**：旧上限为 0 时保持当前零功率，调高上限不再凭空按 50% 输出。
- **设备连接状态修复**：Coyote 页按聚合接口的 device_connected 字段显示状态、电量及「断开并停止」按钮。
- **波形顺序修复**：限速时等待当前状态，不再跳过尚未发送的波形数据。
- **VRChat 主机输入报错修复**：空主机显示可读提示；后端 422 校验错误数组转换为文本，避免 React 错误导致整个界面不可用。
- **设备 UID 回填修复**：未连接时也从 /settings 读取保存的 UID，保留用户手动修改和清空后自动扫描的操作。
- **侧栏回车保存修复**：A/B 数值输入按回车会让实际输入框失焦并保存。
- 新增 **9 项后端回归测试**，共 **105 项**通过；发布工作流改为发现并执行全部测试文件。

## v3.4.0

第五轮全项目审查，重点从「修 Bug」转向「性能与发布质量」：轮询收敛、升级后旧界面修复、依赖卫生。

- **聚合状态接口的重复轮询收敛**：`/api/coyote/aggregate_status` 此前被 3 个组件各自 `setInterval` 轮询（侧边栏 2s + 总览 OSC 卡 2s + 总览 Coyote 卡 3s，概览页约 2.2 请求/秒），Coyote 页还有第 4 个 `/status` 轮询（3s，每次都读一次 BLE 电量）。现在收敛为全局 `StatusProvider` 单点轮询（2 秒、in-flight 防堆积、后台标签页暂停），四个组件消费同一份数据，Coyote 页的 `/status`、`/uid`、`/safe_mode` 请求全部取消（实测每页仅剩 1 个轮询器）。顺带修复总览 Coyote 卡片请求失败静默无提示的问题（现在共享连续失败告警）
- **升级 exe 后界面不更新的修复**：静态 HTML 响应此前不带 `Cache-Control`，浏览器按启发式缓存复用且不回源校验 —— 升级程序后 webview 可能一直展示旧版界面、加载旧 JS chunk（本地浏览器实测复现）。现在 HTML 响应统一加 `Cache-Control: no-cache`（每次使用前先条件请求校验，文件没变仍是 304，开销可忽略）；`_next/assets` 等 hash 命名的不可变资源维持默认缓存
- **深色模式白闪修复**：主题模式此前在 React 挂载后才从 localStorage 读取，深色用户每次加载都先白一帧。现在 `_document` 里预注入一段阻塞脚本，hydration 前就把 `<html>` 底色画成深色；主题确定后由 `_app` 清理或保持该行内样式
- **启动画面时长不可控修复**：`SplashScreen` 的计时器 effect 依赖 `onComplete` 回调，而父组件传的是内联箭头函数 —— onboarding context 的 `/settings` 一返回（通常就在 splash 的 3.2s 内）回调引用就变，三个计时器被清掉重来，启动画面被无谓拉长。现在 `_app` 用 `useCallback` 固定引用，`SplashScreen` 内部改走 ref，计时器只在挂载时启动一次
- **GitHub stars 限流后空白的修复**：侧边栏随页面重挂载，此前每次切页都重新请求未认证的 GitHub API（60 次/小时/IP），localStorage 缓存只在请求失败时兜底。现在缓存优先（6 小时 TTL），切页不再触发请求；顺带删除了一个无子元素的空 `<SvgIcon>`
- **停止接口改用 POST**：`/api/coyote/stop` 是有副作用的操作，新增 POST 路由，前端 4 处调用全部改 POST；GET 仅为兼容保留（`main.py` 退出时的优雅停机仍走 GET）
- **引导页波形请求无错误处理修复**：`StepWaveform` 的两个 `axios.get` 没有 `.catch`，后端没起时表现为 unhandled rejection + 空下拉框，用户毫无线索。现已补齐
- **OnboardingContext value 未 memo**：每次 state 变化都生成新的 context 对象，所有消费者（AppContent、SideNav、各引导步骤）跟着全量重渲染。已 `useMemo`
- **重复代码收敛为公共模块**：23 个波形中文名映射与变体形状判断（`coyote-pattern` / `StepWaveform` 各抄一份）→ `utils/pattern-names.js`；A/B 通道信号状态色硬编码（两个组件各一份）→ `utils/status-colors.js`；电量七档图标梯度（两个组件各一份）→ `components/battery-indicator.js`
- **死依赖清理 + 隐藏依赖修复**：移除全项目零引用的 `formik`、`yup`、`apexcharts`、`react-apexcharts`、4 个 `@fortawesome/*`、`@mui/x-date-pickers` + `date-fns`（只包了一个空 `LocalizationProvider`）与 5 个纯 JS 项目用不到的 `@types/*`，以及 CRA 遗留的死 `proxy` 字段。**删除后构建立刻失败**，暴露出一个被死依赖掩盖的真实问题：`simplebar-core` 的 CJS 产物引用 `lodash` 却只声明了 `lodash-es`，此前全靠被删的包提升提供 —— 已显式声明 `lodash`。`axios` 从 ^1.4.0 升到 ^1.20.0（越过 1.6.x 之前的已知安全修复）
- **`on_event` 迁移到 lifespan**：FastAPI 已弃用 `@app.on_event`，迁移到 `lifespan` 异步上下文，启动/关停行为不变，测试的 DeprecationWarning 从 7 条降到 3 条
- **代理旁路测试不再随机器漂移**：`test_bogus_proxy_does_not_break_local_request` 在装了 Clash 类代理工具（bypass 名单含本机地址）的机器上必挂 —— urllib 的 `ProxyHandler.proxy_open()` 走代理前会先查 `proxy_bypass()`，显式代理字典也不例外。现打桩 `proxy_bypass` 返回 False，真正固定「代理未旁路本机」的失败模式
- **README 重构**：按「从简单到复杂」重排（30 秒项目一览 → 3 步快速上手 → 特性/配置/架构），新增英文快速上手与截图展示；200 行版本历史拆分到本文件；WebUI 截图从上游旧版英文界面更新为当前版本实际界面
- 单元测试维持 **96 例**全通过

## v3.3.0

第四轮全项目审查修复（B65–B75），重点解决「设备状态机漏洞 / 边界值崩溃 / 失败路径不留痕」：

- **NaN OSC 参数导致强度输出永久冻结修复**：`_coerce_signal` 现在用 `math.isfinite` 拦掉 NaN/Inf。此前一个 NaN 包进入滑动窗口后，`int(max_power × nan)` 抛 `ValueError`，且抛点在清空队列**之前** —— 队列被永久污染，之后所有正常信号都算不出功率，只能重启程序（实测复现）；Inf 则会被 `map_signal` 当成满档信号，设备瞬间拉满强度上限
- **Inf/NaN 不再破坏实时监控**：非有限值此前会进入消息历史，`json.dumps` 产出 `NaN`/`Infinity` 字面量，浏览器 `JSON.parse` 抛 `SyntaxError` 被 catch 吞掉 —— SSE 实时监控静默停更且无任何提示。与上一条同根修复
- **BLE 写入/读取失败后设备收尾**：`signal()`/`is_running()` 判定设备断开时，此前只把 `is_connected` 置 False 就返回 —— 不归零功率、不断开蓝牙。链路若还活着，设备会按最后一次的功率/波形继续输出，而用户点「断开并停止」只会收到 `not started`（空操作），BleakClient 也会变成孤儿连接。现在失败路径会尽最大努力 `set_pwm(0,0)` + `disconnect()`，`stop()`/`disconnect()` 增加 `ble_link_alive()` 第二判据（标志位残留 False 但链路活着时也真正执行）
- **强度下发异常不再静默**：OSC handler 用 `ensure_future(ci.set_pwm(...))` 异步下发强度，此前无人 await 也无回调 —— BLE 写失败时只会在 GC 时留下一行 'Task exception was never retrieved'，表现为「界面显示已连接、强度却不变」。现在统一走 `_schedule_set_pwm()`，异常必然记入日志
- **自动扫描到的设备 UID 现在会写回 settings**：uid 留空自动连接成功后，此前 `settings.coyote_uid` 仍是空串 —— `/status`、`/aggregate_status` 显示空 uid，且下次连接还要重新扫描（≥10 秒）
- **OSC 监听地址热改失败不再落盘**：`/api/osc_server/address` 此前先 `dump()` 再 `serve_osc()`，绑定失败时新地址已写进 settings.yaml 而监听还是旧的 —— 重启后 OSC 启动即失败（彻底收不到信号），且本次会话内保存 A/B 通道 OSC 地址也会因反复重绑失败地址全部 500（实测级联）。现在先绑成功再落盘，失败仅内存回滚
- **波形数据丢失时回退默认波形**：`data/estim` 被清理/误删后，此前 `signal()` 直接返回且 `is_connected` 保持 True —— 表现为「连接成功、界面正常，设备毫无反应」，除控制台一行日志外无任何提示。现在按文档承诺的行为回退到内置 `default` 波形并持久化
- **监听主机校验**：`/api/osc_server/address` 拒绝 `0.0.0.0`/`::`（所有网卡）—— OSC 是电刺激设备的控制面，监听所有网卡意味着局域网内任意主机都能驱动设备；手改 settings.yaml 也有启动兜底（强制改回 127.0.0.1）
- **两个 OSC 地址同时为空时主页面拦截**：此前引导页有检查而 Coyote 页没有，清空两个地址保存会返回成功，但 dispatcher 没有任何映射，设备永远收不到信号
- **avatar「当前模型」标记修复**：多个 avatar 配置文件修改时间落在同一秒时，此前会被全部标记为当前模型，前端 `find(is_current)` 命中哪个全看扫描顺序
- **文档更正**：FAQ 此前的回答暗示「手改 settings.yaml 会生效」，实际文件只在启动时读取一次，现明确说明必须重启
- 单元测试 73 → **96 例**（新增 23 条回归：NaN/Inf 拦阻与队列防污染、BLE 失败归零+断开、`/stop` 假断开态、强度下发异常日志、UID 回写、OSC 地址回滚与级联恢复、host 校验、波形回退、is_current 并列、危险 host 启动纠正）

## v3.2.0

第三轮全项目审查修复，重点解决「功能实际不可用 / 假功能 / 界面崩溃」：

- **非数值 OSC 参数导致整页崩溃修复**：OSC handler 现在会把参数值规整为浮点数，字符串等非法类型只忽略并告警一次，不再污染实时监控值。此前向绑定地址发一个字符串（例如误绑到 Bool/字符串参数）会让概览页 `value.toFixed()` 抛 `TypeError`，整个界面被错误边界接管
- **未知/损坏波形导致后端假死修复**：`signal()` 的循环变量此前只在波形状态循环体内推进，波形为空（`settings.yaml` 写错波形名、`data/estim` 缺失）时会变成无 `await` 的死循环，独占 asyncio 事件循环、后端彻底卡死。现在空波形会记录原因并安全退出
- **保存 OSC 地址不再有 50% 概率失败**：原先每次都先 `close()` 旧 UDP socket 再 `bind()` 同一端口，Windows 上端口尚未释放必然 `WinError 10048`，接口返回 500 且 OSC 监听被打死（实测连续保存 4 次，第 1、3 次失败）。现在监听地址未变时只原地替换分发映射、完全不碰 socket；地址变了则先绑新、成功后再关旧，失败保留原监听继续工作
- **非法端口不再打死 OSC**：`/api/osc_server/address` 在入参层校验 1–65535，越界返回 422（此前会走到 `bind()` 才 500，并顺带停掉监听）
- **OSC 地址格式校验**：非空地址必须以 `/` 开头，否则返回 400。此前漏写前导 `/` 也会提示「保存成功」，实际永远匹配不到信号
- **未知波形不再假成功**：`POST /api/coyote/pattern` 对不存在的波形名返回 400，而不是静默忽略后回 `success`
- **连接超时预算对齐后端**：新增 `coyote_scan_timeout` / `coyote_connect_retries`，`/settings` 暴露 `coyote_connect_budget`（默认 130 秒）。此前前端硬编码 40s/90s，远小于后端最坏 130s，倒计时一到就 abort 并调 `/stop`，慢一点的蓝牙永远连不上
- **非法 MUI 变体修复**：`variant="h7"` 不是合法变体，Typography 会退化成无样式 `<span>`，Coyote 页「电量 / 连接状态」两行排版与页面其余部分不一致
- **品牌名统一**：启动页与页面标题此前用上游项目名「OSC Toys」，与窗口标题/侧边栏「DG-Lab 2.0 — VRChat OSC」不一致
- **主题一致性**：OSC 消息历史面板不再硬编码 `grey.900`（浅色主题下是一块突兀黑底）；深色模式下输入框描边不再使用浅色 `neutral[200]`
- **波形预览支持尺寸变化**：Canvas 增加 `ResizeObserver`，窗口缩放/侧边栏开合后不再被拉伸
- **自动获取参数兜底**：当前模型解析不到 Float 参数时，列出本机所有 Avatar 的 Float 参数合集，而不是直接显示「未找到」
- **减少冗余蓝牙读取**：概览页 Coyote 卡片改用聚合接口，不再额外轮询 `/status`（该接口每次都读一次 BLE 电量）
- **首帧闪烁修复**：`localStorage` 读取完成前不渲染主界面，避免首帧先画出主界面再被启动页盖住
- **未命中的 `/api/*` 返回 JSON 404**，而不是 HTML 404 页面（后者让前端所有接口错误都退化成「status code 404」）
- **桌面窗口改用 `127.0.0.1`**，与健康检查一致，避免 `localhost` 优先解析到 `::1` 时白屏
- **依赖声明与实际运行环境脱节**：仓库里提交的 `requirements.txt` 停在 fastapi 0.95.1 / pydantic 1.10.7 /
  starlette 0.26.1 / uvicorn 0.22.0 / pywebview 4.0.2，而代码与实际验证过的环境是 fastapi 0.136.3 /
  pydantic 2.12.5 / uvicorn 0.47.0 / pywebview 6.2.1。照旧文件执行「方式二：从源码运行」装出来的是另一套运行时。
  更麻烦的是工作区里还躺着一份未提交的改动（把部分版本升上去了，却留着 `typing_extensions==4.5.0`），
  它与 `pydantic==2.12.5`（要求 `>=4.14.1`）直接冲突，`pip install -r requirements.txt` 会 `ResolutionImpossible`。
  现在把**完整运行时闭包**（32 个包）全部锁到实测版本，`bleak-winrt` / `winrt-*` 按 Python 版本加环境标记，
  测试依赖独立到 `requirements-dev.txt`，打包工具独立到 `requirements-build.txt`。
  只锁直接依赖是不够的：CI 上 pip 把 starlette 解析成了需要 `httpx2` 的新版本，单元测试直接跑不起来
- **补上测试依赖声明**：`fastapi` 的 `TestClient` 依赖 `httpx`，而它不在运行时闭包里。
  此前没有任何文件声明它，导致 CI 的「跑单元测试」步骤 `RuntimeError: The starlette.testclient
  module requires the httpx2 package` —— 65 个用例在 CI 里一次都没跑起来过
- **配置读写的错误处理不再自己崩掉**：`settings.py` 的 6 处错误提示用的是 `print()`，且全在
  兜底分支里。Windows 控制台编码由代码页决定，非中文系统上可能是 cp1252/cp437 —— 表示不了中文，
  `print` 会再抛 `UnicodeEncodeError`：`dump()` 里崩会让「持久化失败返回 False」变成异常、
  接口重新变 500；`load()` 里崩则会让异常从 `except` 块冒出去，`Settings.load()` 失败 →
  模块级构造失败 → **整个后端起不来**，恰好把「回落默认配置」的兜底完全废掉。
  现已全部改用 `logging`（内部会吞掉编码异常），并在 `main.py` 里把控制台 `errors` 放宽为
  `replace` 作为兜底。这个问题是**新 CI 第一次跑单元测试时暴露的**（runner 的 stdout 正是 cp1252）
- **单元测试不再隐式依赖构建产物**：SPA 回退用例直接断言 `GET /coyote` 返回 200，这要求
  `frontend/out/coyote.html` 存在 —— 而它是 `.gitignore` 的构建输出。CI 里测试排在构建之前，
  该用例必然 404（本地因为目录一直在，永远发现不了）。现在用例自己造一份临时 `frontend/out`，
  另加一条「真实产物存在时才执行」的用例；CI 顺序也调整为「构建前端 → 跑测试 → 打包」
- **打包配置纳入版本控制**：`build_local.spec` 此前被 `.gitignore` 的 `*.spec` 一起忽略，仓库里根本没有这个文件，克隆下来无法复现发布包。现已显式例外并加入索引
- **CI 对齐本地产物并补上质量门禁**：原工作流用 Nuitka（onefile）打包，与本地 `build_local.spec`（PyInstaller）
  是两套产物；且不跑单元测试、不校验产物。现改为：跑单元测试 → 构建前端 → 用仓库自己的 spec 打包 →
  校验体积与内嵌前端 chunk → **真的启动 exe 冒烟测试** `/health`、`/coyote`、`/settings` →
  打 zip（与本地同布局）→ 仅 tag 时发 Release；Python/Node 版本也对齐到本地已验证的 3.13 / 22
- **波形数据缺失不再导致程序起不来**：`load_patterns` 以前是裸 `open()`，`data/estim` 缺失/损坏会让 `Estim.__init__` 抛异常，而 `CoyoteInterface` 是模块级构造的 —— 表现为「双击 exe 没有任何窗口、38080 无监听」。现在缺失的波形文件会被跳过并告警，且 `default` 波形内置在代码里，程序始终能启动
- **本机请求绕过系统代理**：`urllib` 默认读取系统代理，健康检查与**退出时的优雅停机**（把设备功率归零并断开蓝牙）都可能被代理打断。现在这两处都使用显式禁用代理的 opener
- **退出时设备功率归零更可靠**：见上一条，这一步关系到「关窗后设备是否还在输出」
- **侧边栏强度不再误清另一通道**：两个滑块初值都是 0，而保存接口是「同时提交 A 和 B」。首次同步完成前若只改一个通道，会把另一个通道写成 0。现在会等配置同步完成再允许保存
- **日志不再刷屏**：每个窗口周期的 `set_pwm` 与逐条 avatar 扫描日志降到 debug（打包版带控制台窗口，Windows 控制台 I/O 会明显拖慢主循环）。需要时用 `OSC_TOYS_LOG_LEVEL=DEBUG` 打开
- **打包 spec 清理**：移除 3 个指向不存在模块的 `hiddenimports`（`uvicorn.workers` 依赖未安装的 gunicorn、`pythonosc.handler`、`common.util`），避免噪音警告掩盖真正的缺模块
- **打包 spec 排除项补全，本地构建不再比 CI 多 8MB**：开发机上装了项目用不到的
  `cryptography` / `bcrypt` / `werkzeug` / `itsdangerous` / `rich` / `pygments` / `tzdata` 时，
  PyInstaller 会顺着 hook 与元数据把它们收进包（实测 `cryptography` + `libcrypto-3.dll` +
  `libssl-3.dll` + `bcrypt` 合计约 15MB）。另外标准库 `logging.handlers.NTEventLogHandler`
  里的 `import win32evtlogutil, win32evtlog` 会把装了 pywin32 的开发机上的 pywin32 一起拖进来。
  结果本地产物 27.4MB、CI 干净环境 19.7MB。现已全部排除，两边体积一致（约 19–20MB），
  体积这个健康指标才重新有意义
- **侧边栏「服务器错误提示」由假功能变真功能**：`serverError` 状态一直在统计连续失败次数，却从未被渲染 —— 后端挂了用户在侧边栏看不到任何线索。现在会显示「无法连接到后端服务，强度设置可能未生效」
- **死代码清理**：移除未使用的 import / 变量（前端 18 处、后端 2 处）、
  `dg_encoding.test_function_validity()`（依赖仓库里并不存在的 `fuzzy_*_data.json`，永远跑不起来）、
  `toys/base.py` 中从未被调用的 `check_in/action/get_toys` 桩方法与 3 个未使用常量；
  并把 `no-unused-vars` 加进 ESLint 规则，防止再次堆积
- **清理无用文件**：`frontend/pnpm-lock.yaml`（项目用 npm，`package-lock.json` 才是当前的）、
  `frontend/CHANGELOG.md`（上游 Devias 模板的更新日志，与本项目版本历史无关且版本号会误导）、
  以及 `.workbuddy/backup/`（约 1GB 的历史构建备份）与各类构建缓存
- 单元测试 39 → **73 例**，新增 34 条针对上述问题的回归

## v3.1.1

- **连接即输出修复**：连接设备后收到首个 OSC 信号前保持 0 强度，避免无信号持续输出
- **蓝牙重连超时修复**：`connect()` 重试不再翻倍超时，移除对 bleak 私有 `_backend._timeout` 的依赖
- **断线 fail-safe**：BLE 断开即停止输出并标记未连接，绝不自动恢复输出
- **刷新 404 修复**：静态前端新增路由回退，`/coyote` 等路径刷新不再 404
- **打包路径修复**：BASE_DIR 解析到 exe 同级目录，正确加载 `frontend/out` 与 `data`
- **信号映射重构**：拆分为 `get_raw_avg`/`map_signal`，修正 SSE 滑动平均，处理 `min_limit >= max_limit` 除零与 `window_size <= 0` 边界
- **强度接口加固**：`/api/coyote/max_power` 非负钳制；前端倒计时读取后端 `coyote_connect_timeout`
- **Avatar 判定修复**：`newest_time` 在重复 avatar 分支同步更新，修正当前穿戴模型误判
- **单元测试**：新增 `tests/`，覆盖信号映射、强度钳制与断线处理（11 个用例）

## v2.0

- **引导式新手引导 (Onboarding Wizard)**：粒子动画欢迎页 → 连接设备 → OSC 地址 → 波形选择 → 强度调节，逐步骤引导新用户
- **实时 OSC 监控 (SSE)**：`/api/coyote/osc_stream` 推送原始值/均值/映射值 + 消息历史，首页进度条实时显示
- **OSC 状态区分**：yellow"等待 VRChat" / green"VRChat 已连接" / grey"未启动"
- **Avatar 运行时追踪**：监听 `/avatar/change` 实时记录当前 avatar ID，不再仅依赖文件修改时间
- **`power_multiplier` 失效修复**：multiplier 对 `set_pwm` 路径生效；默认改为 **1.0**，避免滑块失真
- **波形预览静态化**：去除了实时动画指针，减少视觉干扰
- **引导页 Select 原生化**：使用 `native={true}` 消除下拉菜单卡顿
- **安全模式后端强制**：`POST /api/coyote/max_power` 安全模式下自动限制上限 100
- **Avatar ID 显示**：自动获取弹窗改为显示 avatar ID 而非模型名称
- **OGB/Orf 参数提示**：未在列表中时提示用户手动填写
- **进程优雅退出**：`os._exit(0)` → `kill(terminate)` 超时等待，不再暴力终止
- **float 参数过滤限制**：仅显示 Float 类型参数

## v1.5

- 修复 VRC OSC 模型读取：BOM 编码（`utf-8` → `utf-8-sig`）+ 参数地址优先读取 `output.address`
- 完整汉化波形文件：扩展 Pattern 中文名映射至 23 个（武器冲击类、场景专用类）

## v1.3

- OSC 监听独立于设备连接，无需 Coyote 在手即可测试 VRChat 信号
- OSC 地址热更新，无需断开设备
- 首页新增 OSC 链接状态卡片
- 启动设备二次确认（安全模式关闭时）
- 蓝牙扫描进度指示 + 40 秒倒计时
- Pattern 中文名映射
- GitHub 统计 localStorage 缓存 + 降级显示
- 聚合状态接口减少前端轮询
- can_update_power 超时兜底
- API 错误可见反馈

## v1.2

- 修复 Nuitka 打包后 settings.yaml 找不到的问题（区分 BASE_DIR / USER_DATA_DIR）
- 新增安全模式开关（首页卡片）
- 修复 OSC 地址修改不持久化
- 修复停止设备后电量残留

## v1.1

- 全面汉化 UI 文案
- 强度调整迁移至侧边栏
- 新增 OSC 链接状态判定

## v1.0

- 修复 `get_avg` 信号映射逻辑
- 强度范围对齐官方 0–200
- OSC 地址自动获取
- Patterns 波形可视化预览
- 深浅色主题切换
- 窗口默认尺寸 1280×820
