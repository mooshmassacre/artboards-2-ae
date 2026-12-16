// Artboards 2 AE — Windows installer. Copyright (c) 2026 @mooshmassacre. See LICENSE.
// Installs the embedded .ccx with Adobe's own plugin agent. Built by tools/build-windows.py
// with the compiler that ships with Windows, so keep the syntax at C# 5.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Windows.Forms;

[assembly: AssemblyTitle("Instalar Artboards 2 AE")]
[assembly: AssemblyProduct("Artboards 2 AE")]
[assembly: AssemblyCompany("@mooshmassacre")]
[assembly: AssemblyCopyright("© 2026 @mooshmassacre")]

static class Adobe
{
    public const string Plugin = "Artboards 2 AE";
    public const int MinimumMajor = 27;
    const int Tries = 3;
    static readonly string Programs = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
    static readonly string Agent = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.CommonProgramFiles),
        @"Adobe\Adobe Desktop Common\RemoteComponents\UPI\UnifiedPluginInstallerAgent\UnifiedPluginInstallerAgent.exe");
    static readonly string CreativeCloud = Path.Combine(Programs, @"Adobe\Adobe Creative Cloud\ACC\Creative Cloud.exe");
    static volatile Process current;
    static volatile bool cancelled;

    public static bool HasAgent { get { return File.Exists(Agent); } }
    public static bool PhotoshopRunning { get { return IsRunning("Photoshop"); } }

    static bool IsRunning(string name)
    {
        Process[] found = Process.GetProcessesByName(name);
        foreach (Process p in found) p.Dispose();
        return found.Length > 0;
    }

    /// <summary>Names of the compatible Photoshop versions in the default folder.</summary>
    public static List<string> Photoshops()
    {
        List<string> names = new List<string>();
        string root = Path.Combine(Programs, "Adobe");
        if (!Directory.Exists(root)) return names;
        foreach (string folder in Directory.GetDirectories(root, "Adobe Photoshop*"))
        {
            string exe = Path.Combine(folder, "Photoshop.exe");
            if (File.Exists(exe) && FileVersionInfo.GetVersionInfo(exe).FileMajorPart >= MinimumMajor)
                names.Add(Path.GetFileName(folder).Replace("Adobe ", ""));
        }
        return names;
    }

    public static void Install(Action<string> status)
    {
        string folder = Path.Combine(Path.GetTempPath(), "a2ae-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(folder);
        try
        {
            string ccx = Path.Combine(folder, "Artboards-2-AE.ccx");
            using (Stream source = Assembly.GetExecutingAssembly().GetManifestResourceStream("plugin.ccx"))
            using (FileStream file = File.Create(ccx)) source.CopyTo(file);
            Run("/install", ccx, "Installation Successful", "Instalando", status);
        }
        finally { try { Directory.Delete(folder, true); } catch (IOException) { } catch (UnauthorizedAccessException) { } }
    }

    public static void Remove(Action<string> status)
    {
        Run("/remove", Plugin, "Removal Successful", "Removendo", status);
    }

    public static void Cancel()
    {
        cancelled = true;
        Process p = current;
        try { if (p != null) p.Kill(); } catch (InvalidOperationException) { } catch (System.ComponentModel.Win32Exception) { }
    }

    /// <summary>The agent hands the request to Creative Cloud and gives up after some minutes without
    /// an answer (status -642). Trying again usually works. It exits with 0 even when it fails, so
    /// only its message tells the result.</summary>
    static void Run(string verb, string target, string success, string label, Action<string> status)
    {
        if (!IsRunning("Creative Cloud") && File.Exists(CreativeCloud))
        {
            status("Abrindo o Creative Cloud…");
            using (Process.Start(new ProcessStartInfo(CreativeCloud) { UseShellExecute = true })) { }
            for (int i = 0; i < 40 && !cancelled; i++) Thread.Sleep(500);
        }
        string output = "";
        for (int attempt = 1; attempt <= Tries && !cancelled; attempt++)
        {
            status(attempt == 1 ? label + "…" : label + "… tentativa " + attempt + " de " + Tries);
            output = Call(verb + " \"" + target + "\"");
            if (output.IndexOf(success, StringComparison.OrdinalIgnoreCase) >= 0) return;
            if (output.Contains("status = -406")) throw new InvalidOperationException("O plugin não está instalado.");
        }
        string[] lines = output.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries);
        throw new InvalidOperationException("Feche e abra o Creative Cloud, confira se sua conta está conectada e tente de novo."
            + (lines.Length > 0 ? "\n\n" + lines[lines.Length - 1].Trim() : ""));
    }

    static string Call(string arguments)
    {
        StringBuilder text = new StringBuilder();
        DataReceivedEventHandler read = delegate(object s, DataReceivedEventArgs e) { if (e.Data != null) lock (text) text.AppendLine(e.Data); };
        using (Process p = new Process())
        {
            p.StartInfo = new ProcessStartInfo(Agent, arguments)
                { UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true, RedirectStandardError = true };
            p.OutputDataReceived += read; p.ErrorDataReceived += read;
            p.Start(); current = p;
            p.BeginOutputReadLine(); p.BeginErrorReadLine();
            // Creative Cloud may inherit the pipes and keep them open, so wait for the agent, not for the end of the output.
            while (!p.WaitForExit(500)) { }
            Thread.Sleep(300);
            current = null;
        }
        lock (text) return text.ToString();
    }
}

sealed class PillButton : Button
{
    readonly Color fill, ink;
    readonly int radius;
    bool hover;
    public PillButton(string text, Color fill, Color ink, int radius)
    {
        Text = text; this.fill = fill; this.ink = ink; this.radius = radius;
        Cursor = Cursors.Hand; FlatStyle = FlatStyle.Flat; FlatAppearance.BorderSize = 0;
        SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer, true);
    }
    protected override void OnMouseEnter(EventArgs e) { hover = true; Invalidate(); base.OnMouseEnter(e); }
    protected override void OnMouseLeave(EventArgs e) { hover = false; Invalidate(); base.OnMouseLeave(e); }
    protected override void OnPaint(PaintEventArgs e)
    {
        Graphics g = e.Graphics;
        g.Clear(Parent.BackColor); g.SmoothingMode = SmoothingMode.AntiAlias;
        Color back = !Enabled ? Mix(fill, Parent.BackColor, 0.6f) : hover ? Mix(fill, Color.White, 0.12f) : fill;
        Rectangle r = new Rectangle(1, 1, Width - 3, Height - 3);
        using (GraphicsPath path = Round(r, radius))
        using (SolidBrush brush = new SolidBrush(back))
        {
            g.FillPath(brush, path);
            if (Focused && ShowFocusCues) using (Pen pen = new Pen(Color.White, 2)) g.DrawPath(pen, path);
        }
        TextRenderer.DrawText(g, Text, Font, ClientRectangle, Enabled ? ink : Mix(ink, back, 0.5f),
            TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter);
    }
    static Color Mix(Color a, Color b, float t)
    {
        return Color.FromArgb((int)(a.R + (b.R - a.R) * t), (int)(a.G + (b.G - a.G) * t), (int)(a.B + (b.B - a.B) * t));
    }
    static GraphicsPath Round(Rectangle r, int radius)
    {
        int d = radius * 2; GraphicsPath p = new GraphicsPath();
        p.AddArc(r.X, r.Y, d, d, 180, 90); p.AddArc(r.Right - d, r.Y, d, d, 270, 90);
        p.AddArc(r.Right - d, r.Bottom - d, d, d, 0, 90); p.AddArc(r.X, r.Bottom - d, d, d, 90, 90);
        p.CloseFigure(); return p;
    }
}

sealed class Window : Form
{
    static readonly Color Back = Color.FromArgb(29, 29, 31), Accent = Color.FromArgb(255, 122, 69), OnAccent = Color.FromArgb(31, 14, 6);
    readonly float scale;
    readonly Label title, text;
    readonly PillButton install, remove;
    readonly ProgressBar progress;
    bool working, finished;

    int Px(float v) { return (int)Math.Round(v * scale); }

    public Window()
    {
        using (Graphics g = CreateGraphics()) scale = g.DpiX / 96f;
        AutoScaleMode = AutoScaleMode.None;
        Text = "Instalar Artboards 2 AE"; BackColor = Back; ForeColor = Color.White;
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        FormBorderStyle = FormBorderStyle.FixedSingle; MaximizeBox = false; StartPosition = FormStartPosition.CenterScreen;
        ClientSize = new Size(Px(400), Px(360)); Font = new Font("Segoe UI", 10);

        PictureBox mark = new PictureBox { Bounds = new Rectangle(Px(28), Px(34), Px(52), Px(52)), SizeMode = PictureBoxSizeMode.Zoom };
        using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream("icon.png")) using (Bitmap full = new Bitmap(s))
            mark.Image = full.Clone(new Rectangle(289, 289, 447, 447), full.PixelFormat); // only the symbol, without its tile
        title = new Label { Bounds = new Rectangle(Px(25), Px(106), Px(350), Px(38)), Font = new Font("Segoe UI Semibold", 17), UseMnemonic = false };
        text = new Label { Bounds = new Rectangle(Px(27), Px(146), Px(346), Px(90)), ForeColor = Color.FromArgb(174, 174, 178), UseMnemonic = false,
            UseCompatibleTextRendering = true }; // the default renderer breaks lines before accented letters
        progress = new ProgressBar { Bounds = new Rectangle(Px(28), Px(238), Px(344), Px(4)), Style = ProgressBarStyle.Marquee, Visible = false };
        install = new PillButton("Instalar", Accent, OnAccent, Px(10)) { Bounds = new Rectangle(Px(28), Px(254), Px(344), Px(42)), Font = new Font("Segoe UI Semibold", 10.5f) };
        remove = new PillButton("Remover", Color.FromArgb(50, 50, 53), Color.White, Px(10)) { Bounds = new Rectangle(Px(28), Px(302), Px(344), Px(36)) };
        Controls.AddRange(new Control[] { install, remove, title, text, progress, mark });
        AcceptButton = install;
        install.Click += delegate { if (finished) Close(); else Start(true); };
        remove.Click += delegate { Start(false); };
        FormClosing += delegate { if (working) Adobe.Cancel(); };
        Choose();
    }

    void Show(string heading, string body) { title.Text = heading; text.Text = body; }

    void Choose()
    {
        List<string> found = Adobe.Photoshops();
        bool ready = Adobe.HasAgent && found.Count > 0;
        install.Enabled = ready; remove.Enabled = Adobe.HasAgent;
        if (!Adobe.HasAgent) Show("Falta o Creative Cloud", "Instale o app Creative Cloud da Adobe e abra este instalador de novo.");
        else if (!ready) Show("Nenhum Photoshop compatível", "Instale o Photoshop " + Adobe.MinimumMajor + " (2026) ou mais novo e abra este instalador de novo.");
        else Show(Adobe.Plugin, "Encontrado: " + string.Join(", ", found.ToArray()) + ".\nFeche o Photoshop antes de continuar.");
    }

    void Start(bool installing)
    {
        if (Adobe.PhotoshopRunning) { Show("Feche o Photoshop", "Salve seu trabalho, feche o Photoshop e clique de novo."); return; }
        working = true; install.Enabled = remove.Enabled = false; progress.Visible = true;
        Show("Aguarde…", "");
        Thread worker = new Thread(delegate()
        {
            string error = null;
            Action<string> status = delegate(string s) { Post(delegate { Show(s, "Pode levar alguns minutos se o Creative Cloud demorar a responder."); }); };
            try { if (installing) Adobe.Install(status); else Adobe.Remove(status); }
            catch (Exception e) { error = e.Message; }
            Post(delegate { Finish(installing, error); });
        });
        worker.IsBackground = true; worker.Start();
    }

    void Post(MethodInvoker action)
    {
        try { if (IsHandleCreated) BeginInvoke(action); } catch (InvalidOperationException) { /* window already closed */ }
    }

    void Finish(bool installing, string error)
    {
        working = false; progress.Visible = false; install.Enabled = remove.Enabled = true;
        if (error != null) { Show(installing ? "Não deu para instalar" : "Não deu para remover", error); return; }
        finished = true; install.Text = "Concluir"; remove.Visible = false; install.Focus();
        if (installing) Show("Plugin instalado", "Abra o Photoshop e vá em Plugins › Artboards 2 AE.");
        else Show("Plugin removido", "Nada mais a fazer.");
    }
}

static class Program
{
    [STAThread]
    static void Main()
    {
        Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new Window());
    }
}
