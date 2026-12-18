using System;
using System.Drawing;
using System.IO;
using System.IO.Pipes;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace BroadcastDiagramStudio;

internal static class Program
{
    // Istanza singola: un secondo avvio passa il file all'istanza gia aperta
    private const string SingleInstanceMutex = "BroadcastDiagramStudio.SingleInstance.v1";
    private const string OpenFilePipe = "BroadcastDiagramStudio.OpenFile.v1";

    [STAThread]
    private static void Main(string[] args)
    {
        ApplicationConfiguration.Initialize();

        string? startupFile = GetStartupFileFromArgs(args);

        using var mutex = new Mutex(true, SingleInstanceMutex, out bool isFirstInstance);
        if (!isFirstInstance)
        {
            // L'app e gia aperta: le giriamo il file (doppio clic su un .json) e usciamo
            if (!string.IsNullOrEmpty(startupFile))
            {
                ForwardFileToRunningInstance(startupFile);
            }
            GC.KeepAlive(mutex);
            return;
        }

        Application.Run(new MainForm(startupFile, OpenFilePipe));
        GC.KeepAlive(mutex);
    }

    /// <summary>Primo argomento che punta a un file .json esistente (associazione file / "Apri con").</summary>
    private static string? GetStartupFileFromArgs(string[] args)
    {
        foreach (var rawArg in args)
        {
            if (string.IsNullOrWhiteSpace(rawArg)) continue;

            string candidate = rawArg.Trim().Trim('"');
            if (candidate.StartsWith("-", StringComparison.Ordinal)) continue;

            try
            {
                if (File.Exists(candidate) &&
                    Path.GetExtension(candidate).Equals(".json", StringComparison.OrdinalIgnoreCase))
                {
                    return Path.GetFullPath(candidate);
                }
            }
            catch
            {
                // argomento non valido: lo ignoriamo
            }
        }
        return null;
    }

    private static void ForwardFileToRunningInstance(string path)
    {
        try
        {
            using var client = new NamedPipeClientStream(".", OpenFilePipe, PipeDirection.Out);
            client.Connect(1500);
            using var writer = new StreamWriter(client, new UTF8Encoding(false));
            writer.WriteLine(path);
            writer.Flush();
        }
        catch
        {
            MessageBox.Show(
                "Broadcast Diagram Studio e gia in esecuzione: chiudilo e riprova ad aprire il file.",
                "Broadcast Diagram Studio",
                MessageBoxButtons.OK,
                MessageBoxIcon.Information);
        }
    }
}

public class MainForm : Form
{
    private readonly WebView2 _webView;
    private readonly string _pipeName;
    private readonly string? _startupFile;

    private string? _currentPath;
    private bool _dirty;
    private bool _closeConfirmed;
    private bool _pageReady;
    private bool _startupFileOpened;

    public MainForm(string? startupFile = null, string pipeName = "")
    {
        _startupFile = startupFile;
        _pipeName = pipeName;

        Text = "Senza titolo — Broadcast Diagram Studio";
        Width = 1440;
        Height = 900;
        MinimumSize = new Size(900, 560);
        StartPosition = FormStartPosition.CenterScreen;
        WindowState = FormWindowState.Maximized;
        BackColor = Color.FromArgb(12, 15, 20); // evita il lampeggio bianco in avvio

        string iconPath = Path.Combine(AppContext.BaseDirectory, "app.ico");
        if (File.Exists(iconPath))
        {
            Icon = new Icon(iconPath);
        }
        else
        {
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        }

        _webView = new WebView2
        {
            Dock = DockStyle.Fill,
            DefaultBackgroundColor = Color.FromArgb(12, 15, 20)
        };
        Controls.Add(_webView);

        Load += MainForm_Load;
        FormClosing += MainForm_FormClosing;
    }

    /* ------------------------------------------------------------------ */
    /* Avvio                                                               */
    /* ------------------------------------------------------------------ */

    private async void MainForm_Load(object? sender, EventArgs e)
    {
        await InitializeAsync();
    }

    private async Task InitializeAsync()
    {
        string userDataFolder = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "BroadcastDiagramStudio",
            "WebView2Data"
        );
        Directory.CreateDirectory(userDataFolder);

        CoreWebView2Environment environment;
        try
        {
            environment = await CoreWebView2Environment.CreateAsync(
                browserExecutableFolder: null,
                userDataFolder: userDataFolder,
                options: null
            );
        }
        catch (WebView2RuntimeNotFoundException)
        {
            MessageBox.Show(
                "Manca il runtime di Microsoft Edge WebView2, necessario per disegnare l'interfaccia.\n\n" +
                "Installalo (una volta sola, il PC puo restare offline) da:\n" +
                "https://developer.microsoft.com/microsoft-edge/webview2/\n\n" +
                "Scegli \"Evergreen Standalone Installer\" per Windows 10/11.",
                "Runtime WebView2 mancante",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error);
            Close();
            return;
        }
        catch (Exception ex)
        {
            MessageBox.Show(
                "Impossibile avviare l'interfaccia dell'applicazione:\n\n" + ex.Message,
                "Broadcast Diagram Studio",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error);
            Close();
            return;
        }

        await _webView.EnsureCoreWebView2Async(environment);

        var core = _webView.CoreWebView2;

        // Cartella www servita come origine locale (nessun server, tutto offline)
        string wwwPath = Path.Combine(AppContext.BaseDirectory, "www");
        core.SetVirtualHostNameToFolderMapping(
            "app.broadcast.local",
            wwwPath,
            CoreWebView2HostResourceAccessKind.Allow
        );

        var settings = core.Settings;
        settings.AreDevToolsEnabled = false;
        settings.IsStatusBarEnabled = false;
        // Le scorciatoie "da browser" (Ctrl+S = salva pagina, Ctrl+P, Ctrl+F) sono
        // disattivate: Ctrl+S qui salva il progetto sul file, gestito dalla pagina.
        settings.AreBrowserAcceleratorKeysEnabled = false;
        settings.AreDefaultContextMenusEnabled = true;   // copia/incolla nei campi di testo
        settings.IsZoomControlEnabled = false;           // l'app ha gia lo zoom dello schema
        settings.IsPinchZoomEnabled = false;
        settings.IsSwipeNavigationEnabled = false;
        settings.IsGeneralAutofillEnabled = false;
        settings.IsPasswordAutosaveEnabled = false;

        core.WebMessageReceived += OnWebMessageReceived;
        core.DownloadStarting += OnDownloadStarting;
        core.NewWindowRequested += OnNewWindowRequested;
        core.NavigationStarting += OnNavigationStarting;
        core.ProcessFailed += OnProcessFailed;

        StartOpenFilePipeServer();

        core.Navigate("https://app.broadcast.local/index.html");
    }

    /* ------------------------------------------------------------------ */
    /* Comunicazione con la pagina                                         */
    /* ------------------------------------------------------------------ */

    private void OnWebMessageReceived(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        JsonDocument document;
        try
        {
            document = JsonDocument.Parse(e.WebMessageAsJson);
        }
        catch
        {
            return;
        }

        using (document)
        {
            JsonElement root = document.RootElement;
            if (root.ValueKind != JsonValueKind.Object) return;

            switch (GetString(root, "cmd"))
            {
                case "ready":
                    _pageReady = true;
                    if (!_startupFileOpened && !string.IsNullOrEmpty(_startupFile))
                    {
                        _startupFileOpened = true;
                        OpenFile(_startupFile!);
                    }
                    break;

                case "open":
                    // la finestra di dialogo va aperta fuori dall'handler WebView2,
                    // altrimenti si blocca il processo del browser mentre e in attesa
                    BeginInvoke(new Action(ShowOpenDialog));
                    break;

                case "save":
                    {
                        string text = GetString(root, "text");
                        string suggested = GetString(root, "suggestedName");
                        bool saveAs = IsTrue(root, "saveAs");
                        BeginInvoke(new Action(() => SaveText(text, suggested, saveAs)));
                    }
                    break;

                case "dirty":
                    _dirty = IsTrue(root, "dirty");
                    UpdateWindowTitle();
                    break;

                case "aiStatus":
                    BeginInvoke(new Action(PostAiStatus));
                    break;

                case "aiConfigure":
                    BeginInvoke(new Action(ShowAiSettings));
                    break;

                case "aiChat":
                    {
                        string chatId = GetString(root, "id");
                        string messages = GetString(root, "messages");
                        BeginInvoke(new Action(() => _ = RunAiChatAsync(chatId, messages)));
                    }
                    break;
            }
        }
    }

    private void PostToWeb(object message)
    {
        try
        {
            _webView.CoreWebView2?.PostWebMessageAsJson(JsonSerializer.Serialize(message));
        }
        catch
        {
            // pagina gia chiusa: niente da fare
        }
    }

    /* ------------------------------------------------------------------ */
    /* Apri                                                                */
    /* ------------------------------------------------------------------ */

    private void ShowOpenDialog()
    {
        using var dialog = new OpenFileDialog
        {
            Title = "Apri progetto Broadcast",
            Filter = "Progetto Broadcast (*.json)|*.json|Tutti i file (*.*)|*.*",
            DefaultExt = "json",
            CheckFileExists = true,
            Multiselect = false,
            InitialDirectory = ExistingFolder(AppSettings.LastFolder)
        };

        if (dialog.ShowDialog(this) == DialogResult.OK)
        {
            OpenFile(dialog.FileName);
        }
    }

    private void OpenFile(string path)
    {
        try
        {
            string text = File.ReadAllText(path, Encoding.UTF8);

            _currentPath = path;
            _dirty = false;
            AppSettings.LastFolder = Path.GetDirectoryName(path) ?? "";
            UpdateWindowTitle();

            PostToWeb(new
            {
                cmd = "openFile",
                text,
                name = Path.GetFileName(path),
                path
            });
        }
        catch (Exception ex)
        {
            MessageBox.Show(
                this,
                "Impossibile aprire il file:\n\n" + ex.Message,
                "Apertura non riuscita",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error);
        }
    }

    /* ------------------------------------------------------------------ */
    /* Salva                                                               */
    /* ------------------------------------------------------------------ */

    private void SaveText(string text, string suggestedName, bool saveAs)
    {
        if (string.IsNullOrEmpty(text))
        {
            PostToWeb(new { cmd = "saved", ok = false, canceled = false, error = "Contenuto del progetto vuoto" });
            return;
        }

        if (string.IsNullOrWhiteSpace(suggestedName)) suggestedName = "progetto.json";
        if (!suggestedName.EndsWith(".json", StringComparison.OrdinalIgnoreCase)) suggestedName += ".json";

        string? target = saveAs ? null : _currentPath;

        if (string.IsNullOrEmpty(target) || !File.Exists(target))
        {
            using var dialog = new SaveFileDialog
            {
                Title = saveAs ? "Salva progetto con nome" : "Salva progetto Broadcast",
                Filter = "Progetto Broadcast (*.json)|*.json|Tutti i file (*.*)|*.*",
                DefaultExt = "json",
                AddExtension = true,
                OverwritePrompt = true,
                FileName = string.IsNullOrEmpty(_currentPath) ? suggestedName : Path.GetFileName(_currentPath),
                InitialDirectory = ExistingFolder(AppSettings.LastFolder)
            };

            if (dialog.ShowDialog(this) != DialogResult.OK)
            {
                PostToWeb(new { cmd = "saved", ok = false, canceled = true });
                return;
            }
            target = dialog.FileName;
        }

        try
        {
            File.WriteAllText(target, text, new UTF8Encoding(false));

            _currentPath = target;
            _dirty = false;
            AppSettings.LastFolder = Path.GetDirectoryName(target) ?? "";
            UpdateWindowTitle();

            PostToWeb(new
            {
                cmd = "saved",
                ok = true,
                canceled = false,
                name = Path.GetFileName(target),
                path = target
            });
        }
        catch (Exception ex)
        {
            PostToWeb(new { cmd = "saved", ok = false, canceled = false, error = ex.Message });
            MessageBox.Show(
                this,
                "Impossibile salvare il file:\n\n" + ex.Message,
                "Salvataggio non riuscito",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error);
        }
    }

    /// <summary>Salvataggio richiesto dalla chiusura della finestra (modifiche pendenti).</summary>
    private async Task<bool> SaveFromPageAsync()
    {
        string text = "";
        try
        {
            string raw = await _webView.CoreWebView2.ExecuteScriptAsync(
                "window.bdsExportProjectJson ? window.bdsExportProjectJson() : ''");
            text = JsonSerializer.Deserialize<string>(raw) ?? "";
        }
        catch
        {
            return false;
        }

        if (string.IsNullOrEmpty(text)) return false;

        SaveText(text, "progetto.json", false);

        // SaveText azzera _dirty solo se il file e stato scritto davvero:
        // se l'utente ha annullato la finestra restiamo con modifiche pendenti.
        return !_dirty;
    }

    /* ------------------------------------------------------------------ */
    /* Chiusura: avvisa se ci sono modifiche non salvate                   */
    /* ------------------------------------------------------------------ */

    private async void MainForm_FormClosing(object? sender, FormClosingEventArgs e)
    {
        if (_closeConfirmed) return;
        if (_webView.CoreWebView2 is null) return;

        e.Cancel = true;

        bool hasChanges = _dirty;
        if (_pageReady)
        {
            try
            {
                string result = await _webView.CoreWebView2.ExecuteScriptAsync(
                    "!!(window.bdsHasUnsavedChanges && window.bdsHasUnsavedChanges())");
                hasChanges = string.Equals(result, "true", StringComparison.OrdinalIgnoreCase);
            }
            catch
            {
                // in caso dubbio ci fidiamo del flag ricevuto dalla pagina
            }
        }

        if (hasChanges)
        {
            DialogResult answer = MessageBox.Show(
                this,
                "Il progetto contiene modifiche non salvate.\n\nVuoi salvarlo prima di chiudere?",
                "Broadcast Diagram Studio",
                MessageBoxButtons.YesNoCancel,
                MessageBoxIcon.Question,
                MessageBoxDefaultButton.Button1);

            if (answer == DialogResult.Cancel) return;

            if (answer == DialogResult.Yes)
            {
                bool saved = false;
                try { saved = await SaveFromPageAsync(); } catch { saved = false; }
                if (!saved) return; // salvataggio annullato o fallito: la finestra resta aperta
            }
        }

        _closeConfirmed = true;
        BeginInvoke(new Action(Close));
    }

    /* ------------------------------------------------------------------ */
    /* PDF e altri download: finestra di Windows "Salva con nome"          */
    /* ------------------------------------------------------------------ */

    private void OnDownloadStarting(object? sender, CoreWebView2DownloadStartingEventArgs e)
    {
        string suggested = "schema.pdf";
        try
        {
            string? name = Path.GetFileName(e.ResultFilePath);
            if (!string.IsNullOrWhiteSpace(name)) suggested = name;
        }
        catch
        {
            // percorso di default non leggibile: si usa il nome suggerito
        }

        using var dialog = new SaveFileDialog
        {
            Title = "Salva PDF",
            Filter = "Documento PDF (*.pdf)|*.pdf|Tutti i file (*.*)|*.*",
            DefaultExt = "pdf",
            AddExtension = true,
            OverwritePrompt = true,
            FileName = suggested,
            InitialDirectory = ExistingFolder(AppSettings.LastFolder)
        };

        e.Handled = true; // niente barra dei download del browser

        if (dialog.ShowDialog(this) == DialogResult.OK)
        {
            e.ResultFilePath = dialog.FileName;
            AppSettings.LastFolder = Path.GetDirectoryName(dialog.FileName) ?? "";
        }
        else
        {
            e.Cancel = true;
        }
    }

    /* ------------------------------------------------------------------ */
    /* Navigazione: l'app funziona solo su file locali                     */
    /* ------------------------------------------------------------------ */

    private void OnNavigationStarting(object? sender, CoreWebView2NavigationStartingEventArgs e)
    {
        string uri = e.Uri ?? "";
        bool allowed =
            uri.StartsWith("https://app.broadcast.local/", StringComparison.OrdinalIgnoreCase) ||
            uri.StartsWith("about:", StringComparison.OrdinalIgnoreCase) ||
            uri.StartsWith("data:", StringComparison.OrdinalIgnoreCase) ||
            uri.StartsWith("blob:", StringComparison.OrdinalIgnoreCase);

        if (!allowed) e.Cancel = true;
    }

    private void OnNewWindowRequested(object? sender, CoreWebView2NewWindowRequestedEventArgs e)
    {
        e.Handled = true; // nessuna finestra del browser
    }

    private void OnProcessFailed(object? sender, CoreWebView2ProcessFailedEventArgs e)
    {
        if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited && !_closeConfirmed)
        {
            _closeConfirmed = true;
            BeginInvoke(new Action(Close));
        }
    }

    /* ------------------------------------------------------------------ */
    /* Doppio clic su un file .json mentre l'app e aperta                  */
    /* ------------------------------------------------------------------ */

    private void StartOpenFilePipeServer()
    {
        if (string.IsNullOrEmpty(_pipeName)) return;

        var thread = new Thread(() =>
        {
            while (true)
            {
                try
                {
                    using var server = new NamedPipeServerStream(
                        _pipeName,
                        PipeDirection.In,
                        1,
                        PipeTransmissionMode.Byte,
                        PipeOptions.Asynchronous);

                    server.WaitForConnection();

                    using var reader = new StreamReader(server, Encoding.UTF8);
                    string? path = reader.ReadLine();

                    if (!string.IsNullOrWhiteSpace(path) && File.Exists(path))
                    {
                        string filePath = path!;
                        try
                        {
                            BeginInvoke(new Action(() =>
                            {
                                if (_pageReady) OpenFile(filePath);
                            }));
                        }
                        catch (InvalidOperationException)
                        {
                            // finestra in chiusura
                        }
                    }
                }
                catch
                {
                    Thread.Sleep(500);
                }
            }
        })
        {
            IsBackground = true,
            Name = "BDS-ApriFile"
        };

        thread.Start();
    }

    /* ------------------------------------------------------------------ */
    /* Assistente IA                                                       */
    /* ------------------------------------------------------------------ */

    private void PostAiStatus()
    {
        AiConfig config = AiConfig.Load();
        PostToWeb(new
        {
            cmd = "aiStatus",
            configured = config.IsConfigured,
            model = config.Model,
            baseUrl = config.BaseUrl,
            local = config.IsLocal,
            hasKey = config.HasKey
        });
    }

    private void ShowAiSettings()
    {
        using var form = new AiSettingsForm(AiConfig.Load());
        form.ShowDialog(this);
        PostAiStatus(); // anche in caso di Annulla: la pagina si riallinea allo stato reale
    }

    private async Task RunAiChatAsync(string id, string messagesJson)
    {
        AiConfig config = AiConfig.Load();

        if (!config.IsConfigured)
        {
            PostToWeb(new
            {
                cmd = "aiReply",
                id,
                ok = false,
                error = "Assistente IA non configurato: imposta provider, modello e chiave API (o un modello locale Ollama)."
            });
            return;
        }

        var (ok, text, error) = await AiClient.ChatAsync(config, messagesJson);

        PostToWeb(new
        {
            cmd = "aiReply",
            id,
            ok,
            text,
            error,
            model = config.Model
        });
    }

    /* ------------------------------------------------------------------ */
    /* Helper                                                             */
    /* ------------------------------------------------------------------ */

    private void UpdateWindowTitle()
    {
        string name = string.IsNullOrEmpty(_currentPath)
            ? "Senza titolo"
            : Path.GetFileName(_currentPath);

        Text = (_dirty ? "\u2022 " : "") + name + " \u2014 Broadcast Diagram Studio";
    }

    private static string ExistingFolder(string? folder)
    {
        return !string.IsNullOrWhiteSpace(folder) && Directory.Exists(folder) ? folder! : "";
    }

    private static string GetString(JsonElement root, string name)
    {
        return root.TryGetProperty(name, out JsonElement value) && value.ValueKind == JsonValueKind.String
            ? value.GetString() ?? ""
            : "";
    }

    private static bool IsTrue(JsonElement root, string name)
    {
        return root.TryGetProperty(name, out JsonElement value) && value.ValueKind == JsonValueKind.True;
    }
}

/// <summary>Impostazioni minime persistenti in %LOCALAPPDATA% (ultima cartella usata).</summary>
internal static class AppSettings
{
    private sealed class Data
    {
        public string LastFolder { get; set; } = "";
    }

    private static readonly string SettingsPath = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "BroadcastDiagramStudio",
        "settings.json");

    private static Data? _data;

    public static string LastFolder
    {
        get => Load().LastFolder;
        set
        {
            string folder = value ?? "";
            if (folder.Length == 0) return;
            if (Load().LastFolder == folder) return;
            Load().LastFolder = folder;
            Save();
        }
    }

    private static Data Load()
    {
        if (_data != null) return _data;

        try
        {
            if (File.Exists(SettingsPath))
            {
                _data = JsonSerializer.Deserialize<Data>(File.ReadAllText(SettingsPath)) ?? new Data();
                return _data;
            }
        }
        catch
        {
            // impostazioni illeggibili: si riparte dai valori di default
        }

        _data = new Data();
        return _data;
    }

    private static void Save()
    {
        try
        {
            Directory.CreateDirectory(Path.GetDirectoryName(SettingsPath)!);
            File.WriteAllText(SettingsPath, JsonSerializer.Serialize(_data, new JsonSerializerOptions { WriteIndented = true }));
        }
        catch
        {
            // non e critico: al prossimo avvio si riparte dalla cartella predefinita
        }
    }
}
