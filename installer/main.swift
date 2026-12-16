// Artboards 2 AE — installer. Copyright (c) 2026 @mooshmassacre. See LICENSE.
// One copy of the plugin per selected Photoshop version, installed by Adobe's own agent.
import SwiftUI
import AppKit

let agent = "/Library/Application Support/Adobe/Adobe Desktop Common/RemoteComponents/UPI/UnifiedPluginInstallerAgent/UnifiedPluginInstallerAgent.app/Contents/MacOS/UnifiedPluginInstallerAgent"
let accent = Color(red: 1, green: 122 / 255, blue: 69 / 255)
let onAccent = Color(red: 31 / 255, green: 14 / 255, blue: 6 / 255)
let minimumMajor = 27

struct Photoshop: Identifiable, Equatable {
    let major: Int, version: String, name: String, url: URL
    var id: Int { major }
    var supported: Bool { major >= minimumMajor }
    var pluginName: String { "Artboards 2 AE (Photoshop \(major))" }
}

struct Failure: LocalizedError { let text: String; var errorDescription: String? { text } }

enum System {
    static func run(_ tool: String, _ arguments: [String]) -> (status: Int32, output: String) {
        let p = Process(), pipe = Pipe()
        p.executableURL = URL(fileURLWithPath: tool); p.arguments = arguments
        p.standardOutput = pipe; p.standardError = pipe
        do { try p.run() } catch { return (-1, error.localizedDescription) }
        let data = pipe.fileHandleForReading.readDataToEndOfFile(); p.waitUntilExit()
        return (p.terminationStatus, String(decoding: data, as: UTF8.self))
    }

    /// Finds every Photoshop by folder and by Launch Services, newest first, one per major version.
    static func photoshops() -> [Photoshop] {
        let fm = FileManager.default
        var urls = NSWorkspace.shared.urlsForApplications(withBundleIdentifier: "com.adobe.Photoshop")
        for folder in (try? fm.contentsOfDirectory(atPath: "/Applications")) ?? [] where folder.hasPrefix("Adobe Photoshop") {
            let base = URL(fileURLWithPath: "/Applications/\(folder)")
            if folder.hasSuffix(".app") { urls.append(base); continue }
            for app in (try? fm.contentsOfDirectory(atPath: base.path)) ?? [] where app.hasPrefix("Adobe Photoshop") && app.hasSuffix(".app") {
                urls.append(base.appendingPathComponent(app))
            }
        }
        var found: [Int: Photoshop] = [:]
        for url in urls where !url.path.contains("/.Trash/") {
            guard let info = NSDictionary(contentsOf: url.appendingPathComponent("Contents/Info.plist")),
                  info["CFBundleIdentifier"] as? String == "com.adobe.Photoshop",
                  let version = info["CFBundleShortVersionString"] as? String,
                  let major = Int(version.split(separator: ".").first ?? ""), found[major] == nil else { continue }
            found[major] = Photoshop(major: major, version: version, name: url.deletingPathExtension().lastPathComponent, url: url)
        }
        return found.values.sorted { $0.major > $1.major }
    }

    static func installedNames() -> Set<String> {
        let output = run(agent, ["--list", "all"]).output
        return Set(output.split(separator: "\n").compactMap { line in
            guard let r = line.range(of: "Artboards 2 AE") else { return nil }
            let rest = line[r.lowerBound...]
            return (rest.range(of: "  ").map { rest[..<$0.lowerBound] } ?? rest).trimmingCharacters(in: .whitespaces)
        })
    }

    /// Writes a .ccx whose manifest only accepts one major version.
    static func package(for app: Photoshop, in folder: URL) throws -> URL {
        guard let source = Bundle.main.resourceURL?.appendingPathComponent("plugin") else { throw Failure(text: "Instalador incompleto. Baixe-o de novo.") }
        let fm = FileManager.default, work = folder.appendingPathComponent("v\(app.major)")
        try fm.copyItem(at: source, to: work)
        let manifest = work.appendingPathComponent("manifest.json")
        guard var json = try JSONSerialization.jsonObject(with: Data(contentsOf: manifest)) as? [String: Any],
              var host = json["host"] as? [String: Any], let id = json["id"] as? String else { throw Failure(text: "Instalador incompleto. Baixe-o de novo.") }
        host["minVersion"] = "\(app.major).0.0"; host["maxVersion"] = "\(app.major).99.99"
        json["host"] = host; json["id"] = "\(id).v\(app.major)"; json["name"] = app.pluginName
        try JSONSerialization.data(withJSONObject: json, options: [.prettyPrinted, .withoutEscapingSlashes]).write(to: manifest)
        let ccx = folder.appendingPathComponent("Artboards-2-AE-v\(app.major).ccx")
        let zip = run("/usr/bin/ditto", ["-c", "-k", "--norsrc", work.path, ccx.path])
        guard zip.status == 0 else { throw Failure(text: "Não foi possível preparar o plugin.") }
        return ccx
    }

    static func remove(_ name: String) throws {
        guard run(agent, ["--remove", name]).output.contains("Successful") else { throw Failure(text: "Não foi possível remover “\(name)”.") }
    }
}

final class Model: ObservableObject {
    enum Phase: Equatable { case choose, working, done(String), failed(String) }
    @Published var apps: [Photoshop] = []
    @Published var selected: Set<Int> = []
    @Published var installed: Set<Int> = []
    @Published var phase: Phase = .choose
    @Published var running = false
    let hasAgent = FileManager.default.isExecutableFile(atPath: agent)
    private var legacy = false

    func load() {
        let apps = System.photoshops(), names = hasAgent ? System.installedNames() : []
        self.apps = apps
        legacy = names.contains("Artboards 2 AE") // single package that serves every version
        installed = Set(apps.filter { names.contains($0.pluginName) || (legacy && $0.supported) }.map(\.major))
        // Everything compatible starts checked; people uncheck what they do not want.
        selected = Set(apps.filter(\.supported).map(\.major))
        running = !NSRunningApplication.runningApplications(withBundleIdentifier: "com.adobe.Photoshop").isEmpty
        phase = .choose
    }

    var removing: [Photoshop] { apps.filter { installed.contains($0.major) && !selected.contains($0.major) } }
    var action: String {
        if selected.isEmpty { return installed.isEmpty ? "Instalar" : "Remover" }
        return selected.isSubset(of: installed) && removing.isEmpty ? "Reinstalar" : "Instalar"
    }
    var canAct: Bool { hasAgent && !(selected.isEmpty && installed.isEmpty) }

    func apply() {
        let targets = apps.filter { selected.contains($0.major) }
        phase = .working
        DispatchQueue.global(qos: .userInitiated).async {
            let folder = FileManager.default.temporaryDirectory.appendingPathComponent("a2ae-\(UUID().uuidString)")
            defer { try? FileManager.default.removeItem(at: folder) }
            let result: Phase
            do {
                try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                // Build everything first, so a packaging error never leaves the plugin removed.
                let packages = try targets.map { ($0, try System.package(for: $0, in: folder)) }
                for name in System.installedNames().sorted() { try System.remove(name) }
                for (app, ccx) in packages {
                    let r = System.run(agent, ["--install", ccx.path])
                    guard r.output.contains("Successful") else {
                        throw Failure(text: "A Adobe recusou a instalação no \(app.name).\n\(r.output.split(separator: "\n").last ?? "")")
                    }
                }
                result = .done(targets.isEmpty ? "Plugin removido" : "Plugin instalado")
            } catch { result = .failed(error.localizedDescription) }
            DispatchQueue.main.async {
                self.running = !NSRunningApplication.runningApplications(withBundleIdentifier: "com.adobe.Photoshop").isEmpty
                self.phase = result
            }
        }
    }
}

/// The mark: frames of different sizes sharing one corner. The front one hides the lines behind it.
struct Mark: View {
    let u: CGFloat = 3
    var body: some View {
        ZStack(alignment: .topLeading) {
            frame(9, 17, .secondary.opacity(0.7)); frame(17, 10, .secondary.opacity(0.7)); frame(12.4, 13, accent)
        }
        .compositingGroup().frame(width: 17 * u, height: 17 * u, alignment: .topLeading).accessibilityHidden(true)
    }
    func frame(_ w: CGFloat, _ h: CGFloat, _ color: Color) -> some View {
        ZStack {
            RoundedRectangle(cornerRadius: 2 * u).fill(Color.black).blendMode(.destinationOut)
            RoundedRectangle(cornerRadius: 2 * u).strokeBorder(color, lineWidth: 1.5 * u)
        }.frame(width: w * u, height: h * u)
    }
}

struct Primary: ButtonStyle {
    @Environment(\.isEnabled) var enabled
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.font(.system(size: 14, weight: .semibold)).foregroundColor(onAccent)
            .frame(maxWidth: .infinity).padding(.vertical, 11)
            .background(RoundedRectangle(cornerRadius: 11).fill(accent))
            .opacity(enabled ? (configuration.isPressed ? 0.8 : 1) : 0.35)
            .scaleEffect(configuration.isPressed ? 0.98 : 1)
    }
}

struct Row: View {
    let app: Photoshop, installed: Bool
    @Binding var on: Bool
    var body: some View {
        Button { on.toggle() } label: {
            HStack(spacing: 12) {
                Image(nsImage: NSWorkspace.shared.icon(forFile: app.url.path)).resizable().frame(width: 32, height: 32)
                VStack(alignment: .leading, spacing: 1) {
                    Text(app.name).font(.system(size: 13, weight: .medium))
                    Text(app.supported ? "Versão \(app.version)\(installed ? " · já instalado" : "")" : "Versão \(app.version) · requer a \(minimumMajor) ou mais nova")
                        .font(.system(size: 11)).foregroundColor(.secondary)
                }
                Spacer()
                Image(systemName: on ? "checkmark.circle.fill" : "circle").font(.system(size: 20))
                    .foregroundColor(on ? accent : .secondary.opacity(0.6))
            }.padding(.horizontal, 12).padding(.vertical, 9).contentShape(Rectangle())
        }
        .buttonStyle(.plain).disabled(!app.supported).opacity(app.supported ? 1 : 0.5)
        .accessibilityLabel(app.name).accessibilityValue(on ? "Marcado" : "Desmarcado")
    }
}

struct Content: View {
    @ObservedObject var model: Model
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Mark().padding(.bottom, 18)
            switch model.phase {
            case .choose, .working: chooser
            case .done(let title): finished(title)
            case .failed(let text): failed(text)
            }
        }.padding(EdgeInsets(top: 60, leading: 28, bottom: 28, trailing: 28)).frame(width: 400).fixedSize().ignoresSafeArea()
    }
    func header(_ title: String, _ text: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title).font(.system(size: 22, weight: .semibold)).tracking(-0.3)
            Text(text).font(.system(size: 13)).foregroundColor(.secondary).fixedSize(horizontal: false, vertical: true)
        }
    }
    @ViewBuilder var chooser: some View {
        if !model.hasAgent {
            header("Falta o Creative Cloud", "Instale o app Creative Cloud da Adobe e abra este instalador de novo.")
        } else if model.apps.isEmpty {
            header("Nenhum Photoshop encontrado", "Instale o Photoshop \(minimumMajor) ou mais novo e procure de novo.")
            Button("Procurar de novo") { model.load() }.buttonStyle(Primary()).padding(.top, 20)
        } else {
            header("Artboards 2 AE", "Escolha em quais versões do Photoshop instalar.")
            VStack(spacing: 0) {
                ForEach(model.apps) { app in
                    if app != model.apps.first { Divider().padding(.leading, 56) }
                    Row(app: app, installed: model.installed.contains(app.major), on: Binding(
                        get: { model.selected.contains(app.major) },
                        set: { if $0 { model.selected.insert(app.major) } else { model.selected.remove(app.major) } }))
                }
            }
            .background(RoundedRectangle(cornerRadius: 12).fill(Color.primary.opacity(0.05))).padding(.vertical, 18)
            if !model.removing.isEmpty {
                Text("O plugin será removido do \(model.removing.map(\.name).joined(separator: " e do ")).")
                    .font(.system(size: 11)).foregroundColor(.secondary).padding(.bottom, 10)
            }
            Button(model.phase == .working ? "Aguarde…" : model.action) { model.apply() }
                .buttonStyle(Primary()).keyboardShortcut(.defaultAction).disabled(!model.canAct)
        }
    }
    @ViewBuilder func finished(_ title: String) -> some View {
        header(title, model.running ? "Reinicie o Photoshop para concluir." : (model.selected.isEmpty ? "Nada mais a fazer." : "Abra o Photoshop e vá em Plugins → Artboards 2 AE."))
        Button("Concluir") { NSApp.terminate(nil) }.buttonStyle(Primary()).keyboardShortcut(.defaultAction).padding(.top, 20)
    }
    @ViewBuilder func failed(_ text: String) -> some View {
        header("Não deu para instalar", text)
        Button("Tentar de novo") { model.load() }.buttonStyle(Primary()).keyboardShortcut(.defaultAction).padding(.top, 20)
    }
}

final class Delegate: NSObject, NSApplicationDelegate {
    let model = Model()
    var window: NSWindow!
    func applicationDidFinishLaunching(_ notification: Notification) {
        model.load()
        window = NSWindow(contentViewController: NSHostingController(rootView: Content(model: model)))
        window.styleMask = [.titled, .closable, .miniaturizable, .fullSizeContentView]
        window.title = "Instalar Artboards 2 AE"; window.titleVisibility = .hidden; window.titlebarAppearsTransparent = true
        window.isMovableByWindowBackground = true
        window.center(); window.makeKeyAndOrderFront(nil); NSApp.activate(ignoringOtherApps: true)
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
}

let app = NSApplication.shared, delegate = Delegate()
let menu = NSMenu(), item = NSMenuItem(); item.submenu = NSMenu()
item.submenu!.addItem(withTitle: "Encerrar", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
menu.addItem(item); app.mainMenu = menu
app.delegate = delegate; app.setActivationPolicy(.regular); app.run()
