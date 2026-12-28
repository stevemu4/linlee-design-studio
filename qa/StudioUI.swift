#if STUDIO_TEST
import AppKit
import WebKit

extension Studio {
  func runStudioUI() {
    Task { @MainActor in
      let out = URL(fileURLWithPath: CommandLine.arguments.last!, isDirectory: true)
      var failures = 0
      @MainActor func pause(_ ms: UInt64 = 300) async {
        try? await Task.sleep(nanoseconds: ms * 1_000_000)
      }
      @MainActor func check(_ ok: Bool, _ label: String) {
        print(ok ? "OK" : "FAIL", label)
        if !ok { failures += 1 }
      }
      @MainActor func js(_ script: String) async -> String {
        do {
          return try await web.evaluateJavaScript(script) as? String ?? ""
        } catch { check(false, error.localizedDescription); return "" }
      }
      @MainActor func shot(_ name: String) async {
        await pause()
        guard let img = try? await web.takeSnapshot(configuration: nil),
          let tiff = img.tiffRepresentation, let rep = NSBitmapImageRep(data:tiff),
          let png = rep.representation(using: .png, properties: [:])
        else { check(false, "snapshot"); return }
        try? png.write(to:out.appendingPathComponent(name + ".png"))
      }
      @MainActor func press(_ code: UInt16, _ chars: String, _ flags: NSEvent.ModifierFlags = []) async {
        for type in [NSEvent.EventType.keyDown, NSEvent.EventType.keyUp] {
          if let e = NSEvent.keyEvent(with: type, location: .zero, modifierFlags: flags,
            timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: window.windowNumber,
            context: nil, characters: flags.contains(.shift) ? chars.uppercased() : chars, charactersIgnoringModifiers: flags.contains(.shift) ? chars.uppercased() : chars, isARepeat: false, keyCode: code) {
            if flags.contains(.command) && type == .keyDown {
              check(NSApp.mainMenu!.performKeyEquivalent(with: e), "menu shortcut " + chars)
            } else { window.sendEvent(e) }
          }
          await pause(120)
        }
      }
      await pause(1250)
      window.setFrame(NSRect(origin:.zero, size:window.minSize),display:true)
      window.makeFirstResponder(web)
      await pause()
      print("window",window.frame.size,"WebKit",web.bounds.size)
      let menus = NSApp.mainMenu!.items.compactMap{$0.submenu}
      let actions = menus.flatMap{$0.items}.filter{$0.representedObject != nil}
      @MainActor func allows(_ op: String) -> Bool {
        actions.contains{($0.representedObject as? String)==op && self.validateMenuItem($0)}
      }
      for menu in menus { print(menu.title,menu.items.map{$0.title+" "+$0.keyEquivalent}) }
      check(!allows("export") && !allows("undo"), "hub disables canvas actions")
      _ = await js("window.q=s=>document.querySelector(s);void 0")
      await press(48,"\t")
      check(await js("String(!!document.activeElement.closest('.hub'))")=="true","Tab stays in hub")
      _ = await js("document.querySelectorAll('.dirTile')[1].focus();void 0")
      await press(49," ")
      check(await js("q('.dirTile.sel b').textContent.trim().slice(0,1)")=="B","Space selects B")
      check(await js("String(q('.addCurrent').getBoundingClientRect().bottom<=innerHeight)")=="true","actions visible at minimum")
      await shot("mac-minimum")
      _ = await js("q('.proceed').click()")
      await pause()
      check(await js("String(!!document.activeElement.closest('dialog'))")=="true","focus is in dialog")
      await press(53,"\u{1B}")
      await pause()
      check(await js("String(!!q('.dirTile.sel'))")=="true","back from setup")
      _ = await js("q('.back')?.click()")
      await pause()
      check(allows("save") && allows("open") && allows("export") && allows("settings"),"file menu available")
      await press(14,"e",.command)
      await pause()
      check(await js("String(!!q('dialog[open]'))")=="true" && !allows("export"),"export opens once")
      await press(53,"\u{1B}")
      await pause()
      check(await js("String(document.activeElement.matches('.export,.hubOpen,.project'))")=="true","focus returned to canvas")
      _ = await js("q('.paper').focus()")
      await press(49," ")
      check(allows("duplicate"),"board selection")
      await press(2,"d",.command)
      await pause()
      check(await js("String(document.querySelectorAll('.paper').length)")=="4","single duplicate")
      await press(6,"z",.command)
      await pause()
      check(await js("String(document.querySelectorAll('.paper').length)")=="3" && allows("redo"),"undo and enable redo")

      await press(6,"z",[.command,.shift])
      await pause()
      check(await js("String(document.querySelectorAll('.paper').length)")=="4","redo")
      let beforeEdit = await js("q('.composer textarea').value")

      _ = await js("q('.composer textarea').focus();document.execCommand('insertText',false,'test');void 0")
      await pause()
      check(allows("undo") && !allows("duplicate"),"typing disables board commands")
      await press(6,"z",.command)
      await pause()
      check(await js("q('.composer textarea').value")==beforeEdit,"text undo stays in editor")
      check(await js("String(document.querySelectorAll('.paper').length)")=="4","text undo preserves art")
      _ = await js("q('.paper').focus()")
      await press(11,"b")
      await pause()
      _ = await js("document.activeElement.blur()")
      await pause()
      check(await js("String(!!q('.maskzone'))")=="true","mask is active")
      check(!allows("export") && allows("fit") && !allows("undo") && !allows("open"),"mask mode commands")
      await press(53,"\u{1B}")
      await pause()
      check(allows("compare") && allows("tastes"),"review and memory enabled after masking")
      await press(19,"2",.command)
      await pause()
      check(await js("String(q('.proofFrame canvas')?.width>50 && !!q('.wipeBar'))")=="true","compare renders real boards")
      check(!allows("save") && !allows("duplicate"),"review protects workspace")
      await shot("mac-review")
      await press(53,"\u{1B}")
      await pause()
      check(allows("tastes"),"memory menu enabled after review")
      await press(20,"3",.command)
      await pause()
      check(await js("String(document.querySelectorAll('.axisGrid button').length)")=="8","eight taste axes")
      _ = await js("q('.training summary').click();q('.trainGrid button').click()")
      await pause()
      check(await js("String(!!q('.candidate') && !q('.tasteRow'))")=="true","blind choice stays a candidate")
      await shot("mac-calibration")
      await press(53,"\u{1B}")
      await pause()
      window.appearance = NSAppearance(named:.darkAqua)
      await pause(500)
      await shot("mac-dark")
      print(await js("JSON.stringify([getComputedStyle(document.body).color,document.documentElement.dataset])"))
      check(await js("String(matchMedia('(prefers-color-scheme: dark)').matches)")=="true","system dark appearance")
      check(await js("getComputedStyle(q('.hubOpen')).backgroundColor")=="rgb(25, 61, 43)","dark controls update in WebKit")
      if failures > 0 { exit(1) }
      print("macOS smoke tests passed")
      NSApp.terminate(nil)
    }
  }
}
#endif
