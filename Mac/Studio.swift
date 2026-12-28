import AppKit
import UniformTypeIdentifiers
import WebKit

@MainActor
final class Studio: NSObject, NSApplicationDelegate, WKScriptMessageHandlerWithReply, WKUIDelegate,
  WKNavigationDelegate, NSWindowDelegate, NSMenuItemValidation
{
  private var enabledCommands = Set<String>()
  private var displayPreferences: String {
    let ws = NSWorkspace.shared
    return """
    Object.assign(document.documentElement.dataset, {
      transparency: '\(ws.accessibilityDisplayShouldReduceTransparency ? "reduce" : "normal")',
      contrast: '\(ws.accessibilityDisplayShouldIncreaseContrast ? "more" : "normal")',
      motion: '\(ws.accessibilityDisplayShouldReduceMotion ? "reduce" : "normal")'
    }); void 0
    """
  }
  @objc private func displayChanged(_ note: Notification) {
    web.evaluateJavaScript(displayPreferences)
  }
  var window: NSWindow!
  var web: WKWebView!
  var job: Task<Void, Never>?
  private let api = Models()
  private let appName = Bundle.main.object(forInfoDictionaryKey: "CFBundleDisplayName") as? String
    ?? "LINLEE Design Studio"
  private var home: URL!
  func applicationDidFinishLaunching(_ notification: Notification) {
    let cfg = WKWebViewConfiguration()
    cfg.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "studio")
    cfg.preferences.javaScriptCanOpenWindowsAutomatically = false
    cfg.preferences.tabFocusesLinks = true
    cfg.userContentController.addUserScript(WKUserScript(
      source: "window.LINLEE_DESKTOP = true;", injectionTime: .atDocumentStart, forMainFrameOnly: true))
    cfg.userContentController.addUserScript(WKUserScript(
      source: displayPreferences, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
    NSWorkspace.shared.notificationCenter.addObserver(self, selector: #selector(displayChanged(_:)),
      name: NSWorkspace.accessibilityDisplayOptionsDidChangeNotification, object: nil)
    #if STUDIO_TEST
      cfg.websiteDataStore = .nonPersistent()
    #endif
    web = WKWebView(frame: .zero, configuration: cfg)
    web.uiDelegate = self
    web.navigationDelegate = self
    web.allowsBackForwardNavigationGestures = false
    let rect = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
    window = NSWindow(
      contentRect: NSRect(
        x: 0, y: 0, width: min(1540, rect.width - 34), height: min(940, rect.height - 80)),
      styleMask: [.titled, .resizable, .closable, .miniaturizable], backing: .buffered, defer: false
    )
    window.minSize = NSSize(width: 930, height: 650)
    window.contentView = web
    window.delegate = self
    window.title = appName
    window.isReleasedWhenClosed = false
    window.center()
    #if !STUDIO_TEST
      window.setFrameAutosaveName("LINLEEStudioMain2")
    #endif
    buildMenu()
    home = Bundle.main.url(forResource: "index", withExtension: "html")!
    web.loadFileURL(home, allowingReadAccessTo: home)
    #if !STUDIO_TEST
      window.makeKeyAndOrderFront(nil)
      NSApp.activate(ignoringOtherApps: true)
    #endif
  }
  func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
  func applicationWillTerminate(_ note: Notification) {
    job?.cancel()
    api.clear()
  }
  func validateMenuItem(_ item: NSMenuItem) -> Bool {
    guard let command = item.representedObject as? String else { return true }
    return window.attachedSheet == nil && enabledCommands.contains(command)
  }
  @objc private func performCommand(_ sender: NSMenuItem) {
    guard validateMenuItem(sender), let command = sender.representedObject as? String else { return }
    web.callAsyncJavaScript("window.studioCommand?.(name)", arguments: ["name": command],
      in: nil, in: .page, completionHandler: nil)
  }
  func buildMenu() {
    let bar = NSMenu()
    func menu(_ title: String) -> NSMenu {
      let m = NSMenu(title: title)
      let item = bar.addItem(withTitle: title, action: nil, keyEquivalent: "")
      item.submenu = m
      return m
    }
    func add(_ menu: NSMenu, _ title: String, _ key: String, _ name: String,
             _ modifiers: NSEvent.ModifierFlags = .command) {
      let item = menu.addItem(withTitle: title, action: #selector(performCommand(_:)), keyEquivalent: key)
      item.target = self
      item.representedObject = name
      item.keyEquivalentModifierMask = modifiers
    }
    let app = menu(appName)
    app.addItem(
      withTitle: "关于 \(appName)",
      action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
    app.addItem(.separator())
    add(app, "设置…", ",", "settings")
    app.addItem(.separator())
    app.addItem(
      withTitle: "隐藏 \(appName)", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
    app.addItem(
      withTitle: "退出 \(appName)", action: #selector(NSApplication.terminate(_:)),
      keyEquivalent: "q")
    let file = menu("文件")
    add(file, "新建空白项目", "n", "newProject")
    add(file, "我的项目…", "O", "projects", [.command, .shift])
    add(file, "打开工程…", "o", "open")
    file.addItem(.separator())
    add(file, "保存工程副本…", "s", "save")
    add(file, "导出设计…", "e", "export")
    let edit = menu("编辑")
    add(edit, "撤销", "z", "undo")
    add(edit, "重做", "Z", "redo", [.command, .shift])
    add(edit, "复制画板或图层", "d", "duplicate")
    edit.addItem(.separator())
    for (t, a, k) in [
      ("剪切", "cut:", "x"), ("拷贝", "copy:", "c"), ("粘贴", "paste:", "v"), ("全选", "selectAll:", "a"),
    ] {
      edit.addItem(withTitle: t, action: Selector(a), keyEquivalent: k)
    }
    let view = menu("显示")
    add(view, "创意中心", "1", "hub")
    add(view, "对比审稿", "2", "compare")
    add(view, "审美档案", "3", "tastes")
    add(view, "切换侧栏", "s", "side", [.command, .control])
    view.addItem(.separator())
    add(view, "放大", "=", "zoomIn")
    add(view, "缩小", "-", "zoomOut")
    add(view, "适合窗口", "0", "fit")
    let wn = menu("窗口")
    wn.addItem(
      withTitle: "最小化", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
    wn.addItem(withTitle: "关闭", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
    NSApp.windowsMenu = wn
    NSApp.mainMenu = bar
  }
  func webView(
    _ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
    decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
  ) {
    let allowed =
      action.request.url?.standardizedFileURL == home?.standardizedFileURL
      && action.targetFrame?.isMainFrame == true
    decisionHandler(allowed ? .allow : .cancel)
  }
  func webView(
    _ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters,
    initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void
  ) {
    let panel = NSOpenPanel()
    panel.canChooseDirectories = false
    panel.canChooseFiles = true
    panel.allowsMultipleSelection = parameters.allowsMultipleSelection
    panel.beginSheetModal(for: window) { answer in
      completionHandler(answer == .OK ? panel.urls : nil)
    }
  }
  func askKey() -> String? {
    let a = NSAlert()
    a.messageText = "连接 OpenAI"
    a.informativeText = "在此输入项目 API 密钥。只在本次运行中使用，退出或断开后清除。连接时会检查模型列表，提交创作请求会使用 API 额度。"
    let field = NSSecureTextField(frame: NSRect(x: 0, y: 0, width: 352, height: 28))
    field.placeholderString = "OpenAI 项目密钥"
    a.accessoryView = field
    a.addButton(withTitle: "连接")
    a.addButton(withTitle: "取消")
    a.window.initialFirstResponder = field
    defer { field.stringValue = "" }
    return a.runModal() == .alertFirstButtonReturn ? field.stringValue : nil
  }
  func askHook(_ message:String) -> String? {
    let prompt=NSAlert()
    prompt.messageText="确认将下列文字发送到飞书群"
    prompt.informativeText=message+"\n\n检查群聊和分享权限后，输入机器人 Webhook。本次使用，不保存。"
    let field=NSSecureTextField(frame:NSRect(x:0,y:0,width:400,height:28))
    field.placeholderString="https://open.feishu.cn/open-apis/bot/v2/hook/…"
    prompt.accessoryView=field
    prompt.addButton(withTitle:"取消")
    prompt.addButton(withTitle:"确认发送")
    prompt.window.initialFirstResponder=field
    defer {field.stringValue=""}
    return prompt.runModal() == .alertSecondButtonReturn ? field.stringValue.trimmingCharacters(in:.whitespacesAndNewlines) : nil
  }
  func save(_ params: Object, reply: @escaping (Any?, String?) -> Void) {
    guard let name = params["name"] as? String, !name.contains("/"), !name.hasPrefix("."),
      ["jpg", "jpeg", "webp", "png", "zip", "linlee", "svg", "psd", "html", "json", "pdf", "ttf", "otf", "ai"].contains((name as NSString).pathExtension),
      let data = params["data"] as? String, let bytes = Data(base64Encoded: data)
    else {
      reply(nil, "无法导出，请减少画板数量后重试。")
      return
    }
    let p = NSSavePanel()
    p.nameFieldStringValue = name
    p.canCreateDirectories = true
    p.isExtensionHidden = false
    if let tp = UTType(filenameExtension: (name as NSString).pathExtension) {
      p.allowedContentTypes = [tp]
    }
    p.beginSheetModal(for: window) { resp in
      guard resp == .OK, let url = p.url else {
        reply(["saved": false], nil)
        return
      }
      do {
        try bytes.write(to: url, options: .atomic)
        reply(["saved": true], nil)
      } catch { reply(nil, "写入失败，请选择其他位置或检查磁盘空间。") }
    }
  }
  func userContentController(
    _ controller: WKUserContentController, didReceive message: WKScriptMessage,
    replyHandler reply: @escaping (Any?, String?) -> Void
  ) {
    guard message.frameInfo.isMainFrame, message.webView === web,
      web.url?.standardizedFileURL == home.standardizedFileURL,
      let params = message.body as? Object, let op = params["op"] as? String
    else {
      reply(nil, "无效来源。")
      return
    }
    switch op {
    case "commands":
      enabledCommands = Set(params["keys"] as? [String] ?? [])
      reply([:], nil)
      return
    case "save":
      save(params, reply: reply)
      return
    case "source":
      guard let str=params["url"] as? String, let url=URL(string:str),url.scheme=="https",url.host != nil,url.user==nil,url.password==nil else {reply(nil,"无效来源链接");return}
      if let chrome=NSWorkspace.shared.urlForApplication(withBundleIdentifier:"com.google.Chrome") {
        NSWorkspace.shared.open([url],withApplicationAt:chrome,configuration:NSWorkspace.OpenConfiguration())
      } else { NSWorkspace.shared.open(url) }
      reply([:],nil)
      return
    case "copy":
      if let text = params["text"] as? String, text.hasPrefix("#"), text.count == 7 {
        NSPasteboard.general.clearContents()
        NSPasteboard.general.setString(text, forType: .string)
      }
      reply([:], nil)
      return
    case "cancel":
      job?.cancel()
      reply([:], nil)
      return
    case "status":
      reply(["connected": api.connected], nil)
      return
    case "disconnect":
      job?.cancel()
      api.clear()
      reply(["connected": false], nil)
      return
    default: break
    }
    guard job == nil else {
      reply(nil, "还有任务进行中。")
      return
    }
    job = Task { @MainActor in
      defer { self.job = nil }
      do {
        let result: Object
        switch op {
        case "connect":
          guard let key = self.askKey() else {
            reply(["cancelled": true], nil)
            return
          }
          result = try await self.api.connect(key)
        case "direction", "critique": result = try await self.api.direct(params, review: op == "critique")
        case "consult": result = try await self.api.consult(params)
        case "feishu":
          guard let text=params["text"] as? String, text.count<=1000, let hook=self.askHook(text) else {reply(["cancelled":true],nil);return}
          result=try await self.api.notifyTeam(hook,message:text)
        case "plan": result = try await self.api.plan(params)
        case "image": result = try await self.api.image(params)
        default: throw StudioError("未知操作。")
        }
        try Task.checkCancellation()
        reply(result, nil)
      } catch let e as StudioError { reply(nil, e.message) } catch {
        reply(nil, Task.isCancelled ? "请求已取消。" : "网络连接失败，请稍后重试。")
      }
    }
  }
  #if STUDIO_TEST
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
      if CommandLine.arguments.dropFirst().first == "upgrade" {
        runStudioUI()
        return
      }
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.75) {
        if CommandLine.arguments.dropFirst().first == "creation" {
          webView.evaluateJavaScript("document.querySelector('.newBrief .cta')?.click()")
          return
        }
        let tab = CommandLine.arguments.count>2 && CommandLine.arguments[1]=="pack" ? "pack" : "director"
        webView.evaluateJavaScript("if(!document.querySelector('.hub'))document.querySelector('.hubOpen')?.click();setTimeout(()=>document.querySelector('[data-page=\\\""+tab+"\\\"]')?.click(),150)")
      }
      DispatchQueue.main.asyncAfter(deadline: .now() + 3.2) {
        webView.evaluateJavaScript(
          "JSON.stringify([document.querySelectorAll('.paper canvas').length,document.querySelector('.saveStatus')?.innerText,Array.from(document.querySelectorAll('.hub canvas[data-asset]')).slice(0,6).map(i=>i.width),document.querySelector('.hub .htitle')?.innerText,typeof window.webkit.messageHandlers.studio.postMessage, document.querySelector('.status')?.innerText,document.querySelector('.modal')?.getAttribute('aria-label'),document.querySelector('.crSteps')?.innerText, document.querySelector('.crBudget')?.innerText])"
        ) { val, e in
          print(val as? String ?? "Failed")
          webView.takeSnapshot(with: nil) { image, err in
            if let image = image, let tiff = image.tiffRepresentation,
              let out = NSBitmapImageRep(data: tiff)?.representation(using: .png, properties: [:])
            {
              try? out.write(to: URL(fileURLWithPath: CommandLine.arguments.last!))
            }
            NSApp.terminate(nil)
          }
        }
      }
    }
  #endif
}
@main struct Main {
  @MainActor static func main() {
    let app = NSApplication.shared
    let host = Studio()
    #if STUDIO_TEST
      app.setActivationPolicy(.accessory)
    #else
      app.setActivationPolicy(.regular)
    #endif
    app.delegate = host
    withExtendedLifetime(host) { app.run() }
  }
}
