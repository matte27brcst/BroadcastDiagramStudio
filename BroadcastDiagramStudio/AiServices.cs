using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace BroadcastDiagramStudio;

/* =========================================================================
   Integrazione IA: configurazione (chiave cifrata con DPAPI), client HTTP
   OpenAI-compatibile e finestra di impostazioni.
   L'archivio dei progetti resta completamente locale: solo la chat IA esce
   verso il provider scelto (o verso un modello locale come Ollama).
   ========================================================================= */

/// <summary>Impostazioni IA salvate in %LOCALAPPDATA%\BroadcastDiagramStudio\ai.json.</summary>
internal sealed class AiConfig
{
    public string BaseUrl { get; set; } = "https://generativelanguage.googleapis.com/v1beta/openai";
    public string Model { get; set; } = "gemini-3.8-flash";

    /// <summary>Chiave API cifrata con DPAPI (decifrabile solo dall'utente Windows corrente).</summary>
    public string KeyProtected { get; set; } = "";

    private static readonly string ConfigPath = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "BroadcastDiagramStudio",
        "ai.json");

    public bool HasKey => !string.IsNullOrEmpty(KeyProtected);

    public string ApiKey
    {
        get
        {
            if (string.IsNullOrEmpty(KeyProtected)) return "";
            try { return Dpapi.Unprotect(KeyProtected); }
            catch { return ""; }
        }
    }

    /// <summary>Un endpoint su localhost (Ollama, LM Studio) non richiede chiave.</summary>
    public bool IsLocal =>
        BaseUrl.Contains("localhost", StringComparison.OrdinalIgnoreCase) ||
        BaseUrl.Contains("127.0.0.1", StringComparison.OrdinalIgnoreCase);

    public bool IsConfigured =>
        !string.IsNullOrWhiteSpace(BaseUrl) &&
        !string.IsNullOrWhiteSpace(Model) &&
        (HasKey || IsLocal);

    public static AiConfig Load()
    {
        try
        {
            if (File.Exists(ConfigPath))
            {
                return JsonSerializer.Deserialize<AiConfig>(File.ReadAllText(ConfigPath)) ?? new AiConfig();
            }
        }
        catch
        {
            // file illeggibile: si riparte dai valori predefiniti
        }
        return new AiConfig();
    }

    public void Save()
    {
        try
        {
            Directory.CreateDirectory(Path.GetDirectoryName(ConfigPath)!);
            File.WriteAllText(ConfigPath, JsonSerializer.Serialize(this, new JsonSerializerOptions { WriteIndented = true }));
        }
        catch
        {
            // non critico
        }
    }
}

/// <summary>Cifratura della chiave API con l'API Windows DPAPI (nessuna dipendenza esterna).</summary>
internal static class Dpapi
{
    private const int CryptProtectUiForbidden = 0x1;

    [StructLayout(LayoutKind.Sequential)]
    private struct DataBlob
    {
        public int cbData;
        public IntPtr pbData;
    }

    [DllImport("crypt32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    private static extern bool CryptProtectData(
        ref DataBlob pDataIn, string? szDataDescr, IntPtr pOptionalEntropy,
        IntPtr pvReserved, IntPtr pPromptStruct, int dwFlags, ref DataBlob pDataOut);

    [DllImport("crypt32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    private static extern bool CryptUnprotectData(
        ref DataBlob pDataIn, IntPtr ppszDataDescr, IntPtr pOptionalEntropy,
        IntPtr pvReserved, IntPtr pPromptStruct, int dwFlags, ref DataBlob pDataOut);

    [DllImport("kernel32.dll")]
    private static extern IntPtr LocalFree(IntPtr hMem);

    public static string Protect(string plainText)
    {
        if (string.IsNullOrEmpty(plainText)) return "";

        byte[] input = Encoding.UTF8.GetBytes(plainText);
        var inBlob = new DataBlob { cbData = input.Length, pbData = Marshal.AllocHGlobal(input.Length) };
        var outBlob = new DataBlob();

        try
        {
            Marshal.Copy(input, 0, inBlob.pbData, input.Length);

            if (!CryptProtectData(ref inBlob, null, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero,
                                  CryptProtectUiForbidden, ref outBlob))
            {
                throw new InvalidOperationException("Cifratura DPAPI non riuscita (codice " + Marshal.GetLastWin32Error() + ")");
            }

            var encrypted = new byte[outBlob.cbData];
            Marshal.Copy(outBlob.pbData, encrypted, 0, outBlob.cbData);
            return Convert.ToBase64String(encrypted);
        }
        finally
        {
            if (inBlob.pbData != IntPtr.Zero) Marshal.FreeHGlobal(inBlob.pbData);
            if (outBlob.pbData != IntPtr.Zero) LocalFree(outBlob.pbData);
        }
    }

    public static string Unprotect(string protectedBase64)
    {
        if (string.IsNullOrEmpty(protectedBase64)) return "";

        byte[] input = Convert.FromBase64String(protectedBase64);
        var inBlob = new DataBlob { cbData = input.Length, pbData = Marshal.AllocHGlobal(input.Length) };
        var outBlob = new DataBlob();

        try
        {
            Marshal.Copy(input, 0, inBlob.pbData, input.Length);

            if (!CryptUnprotectData(ref inBlob, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero,
                                    0, ref outBlob))
            {
                throw new InvalidOperationException("Decifratura DPAPI non riuscita");
            }

            var plain = new byte[outBlob.cbData];
            Marshal.Copy(outBlob.pbData, plain, 0, outBlob.cbData);
            return Encoding.UTF8.GetString(plain);
        }
        finally
        {
            if (inBlob.pbData != IntPtr.Zero) Marshal.FreeHGlobal(inBlob.pbData);
            if (outBlob.pbData != IntPtr.Zero) LocalFree(outBlob.pbData);
        }
    }
}

/// <summary>Client minimo per endpoint OpenAI-compatibili (Gemini, Z.ai, OpenAI, Groq, Freebuff, Ollama...).</summary>
internal static class AiClient
{
    private static readonly HttpClient Http = new HttpClient { Timeout = TimeSpan.FromSeconds(180) };

    public static async Task<(bool Ok, string Text, string Error)> ChatAsync(AiConfig config, string messagesJson)
    {
        if (string.IsNullOrWhiteSpace(messagesJson)) return (false, "", "Nessun messaggio da inviare");

        // I messaggi arrivano già serializzati dalla pagina: si validano prima di inoltrarli
        try
        {
            using var check = JsonDocument.Parse(messagesJson);
            if (check.RootElement.ValueKind != JsonValueKind.Array)
                return (false, "", "Formato messaggi non valido");
        }
        catch (Exception)
        {
            return (false, "", "Formato messaggi non valido");
        }

        string endpoint = config.BaseUrl.TrimEnd('/') + "/chat/completions";

        using var request = new HttpRequestMessage(HttpMethod.Post, endpoint);
        string key = config.ApiKey;
        if (!string.IsNullOrWhiteSpace(key))
        {
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", key);
        }

        string body = "{\"model\":" + JsonSerializer.Serialize(config.Model) +
                      ",\"messages\":" + messagesJson +
                      ",\"temperature\":0.2,\"stream\":false}";
        request.Content = new StringContent(body, Encoding.UTF8, "application/json");

        try
        {
            using HttpResponseMessage response = await Http.SendAsync(request);
            string payload = await response.Content.ReadAsStringAsync();

            if (!response.IsSuccessStatusCode)
            {
                return (false, "", "HTTP " + (int)response.StatusCode + ": " + Shorten(payload));
            }

            using var document = JsonDocument.Parse(payload);
            JsonElement choices = document.RootElement.GetProperty("choices");
            if (choices.GetArrayLength() == 0) return (false, "", "Risposta vuota dal modello");

            string text = choices[0].GetProperty("message").GetProperty("content").GetString() ?? "";
            return (true, text, "");
        }
        catch (TaskCanceledException)
        {
            return (false, "", "Timeout: il servizio AI non ha risposto in tempo utile.");
        }
        catch (HttpRequestException ex)
        {
            return (false, "", "Connessione non riuscita: " + ex.Message);
        }
        catch (Exception ex)
        {
            return (false, "", ex.Message);
        }
    }

    public static async Task<(bool Ok, string Text, string Error)> PingAsync(AiConfig config)
    {
        string messages = "[{\"role\":\"user\",\"content\":\"Rispondi solo con la parola OK\"}]";
        return await ChatAsync(config, messages);
    }

    private static string Shorten(string value)
    {
        const int max = 300;
        if (string.IsNullOrEmpty(value)) return "";
        return value.Length <= max ? value : value.Substring(0, max) + "...";
    }
}

/// <summary>Finestra "Impostazioni IA": provider, modello e chiave API.</summary>
internal sealed class AiSettingsForm : Form
{
    private static readonly string[] PresetNames =
    {
        "Google Gemini — piano gratuito (consigliato)",
        "Z.ai — GLM (flash gratuiti)",
        "OpenAI — GPT",
        "Groq (molto veloce)",
        "Ollama locale — 100% offline",
        "Freebuff — modelli free DeepSeek",
        "Personalizzato"
    };

    private static readonly string[] PresetUrls =
    {
        "https://generativelanguage.googleapis.com/v1beta/openai",
        "https://api.z.ai/api/paas/v4",
        "https://api.openai.com/v1",
        "https://api.groq.com/openai/v1",
        "http://localhost:11434/v1",
        "https://freebuff.com/api/v1/paid",
        ""
    };

    /* Un elenco di modelli per provider: il primo è quello proposto di default.
       Nel campo si può comunque scrivere qualsiasi altro ID modello. */
    private static readonly string[][] PresetModelLists =
    {
        new[] { "gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemma-4-31b-it" },
        new[] { "glm-4.5-flash", "glm-4.7-flash", "glm-4.6", "glm-4.7", "glm-5.3-flash", "glm-5.3" },
        new[] { "gpt-4o-mini", "gpt-4.1-mini", "gpt-4.1", "gpt-4o" },
        new[] { "openai/gpt-oss-120b", "openai/gpt-oss-20b", "qwen/qwen3.8-27b", "moonshotai/kimi-k2-instruct-0905" },
        new[] { "llama3.1", "llama3.2", "qwen2.5:7b", "gemma3:4b", "mistral", "deepseek-r1:7b" },
        new[] { "deepseek-v4.1-flash", "deepseek-v4.1-flash-fast", "deepseek-v4-flash", "deepseek-v4-pro", "deepseek-v3.2" },
        Array.Empty<string>()
    };

    private static readonly string[] PresetNotes =
    {
        "Chiave gratuita su Google AI Studio. Tutti i modelli dell'elenco hanno una riga gratuita.",
        "glm-4.5-flash e glm-4.7-flash hanno un piano gratuito; GLM-4.6/4.7/5.x si pagano a consumo.",
        "OpenAI: solo a consumo (nessun piano gratuito). Elenco citato a novembre 2026.",
        "I vecchi llama-3.x non sono più disponibili nei piani gratuiti: usa openai/gpt-oss-*.",
        "Ollama in locale: nessuna chiave, funziona senza internet. Avvia il server prima di provare.",
        "Si usa il credito giornaliero gratuito Freebucks, nessun pagamento.",
        "Indica l'indirizzo API e l'ID del modello del servizio che vuoi usare."
    };

    private readonly ComboBox _preset = new();
    private readonly TextBox _baseUrl = new();
    private readonly ComboBox _model = new();
    private bool _loading = true;
    private readonly TextBox _apiKey = new();
    private readonly Label _hint = new();
    private readonly Label _result = new();
    private readonly Button _testButton = new();
    private readonly CheckBox _showKey = new();
    private readonly AiConfig _config;

    public AiSettingsForm(AiConfig config)
    {
        _config = config;

        Text = "Impostazioni Assistente IA";
        FormBorderStyle = FormBorderStyle.FixedDialog;
        StartPosition = FormStartPosition.CenterParent;
        MaximizeBox = false;
        MinimizeBox = false;
        ShowInTaskbar = false;
        ClientSize = new Size(620, 400);
        Font = new Font("Segoe UI", 9f);
        BackColor = Color.FromArgb(245, 246, 248);

        int left = 18;
        int width = ClientSize.Width - 2 * left;

        AddLabel("Provider", left, 16);
        _preset.SetBounds(left, 36, width, 26);
        _preset.DropDownStyle = ComboBoxStyle.DropDownList;
        _preset.Items.AddRange(PresetNames);
        _preset.SelectedIndexChanged += (_, _) => ApplyPreset();
        Controls.Add(_preset);

        AddLabel("Indirizzo API (base URL)", left, 72);
        _baseUrl.SetBounds(left, 92, width, 26);
        Controls.Add(_baseUrl);

        AddLabel("Modello", left, 128);
        _model.SetBounds(left, 148, 300, 26);
        // menu a tendina con i modelli del provider scelto, ma resta modificabile
        _model.DropDownStyle = ComboBoxStyle.DropDown;
        _model.AutoCompleteMode = AutoCompleteMode.SuggestAppend;
        _model.AutoCompleteSource = AutoCompleteSource.ListItems;
        Controls.Add(_model);

        AddLabel("Chiave API", left, 184);
        _apiKey.SetBounds(left, 204, width - 90, 26);
        _apiKey.UseSystemPasswordChar = true;
        _apiKey.Font = new Font("Consolas", 9.5f);
        Controls.Add(_apiKey);

        _showKey.SetBounds(left + width - 80, 206, 90, 22);
        _showKey.Text = "Mostra";
        _showKey.CheckedChanged += (_, _) => _apiKey.UseSystemPasswordChar = !_showKey.Checked;
        Controls.Add(_showKey);

        _hint.SetBounds(left, 236, width, 46);
        _hint.ForeColor = Color.FromArgb(90, 98, 112);
        _hint.Text = "La chiave viene cifrata con DPAPI e resta solo su questo PC (utente Windows corrente).\n" +
                     "Per l'uso offline installa Ollama e scegli \"Ollama locale\": nessuna chiave necessaria.";
        _hint.AutoSize = false;
        Controls.Add(_hint);

        _result.SetBounds(left, 286, width, 40);
        _result.ForeColor = Color.FromArgb(60, 70, 85);
        Controls.Add(_result);

        _testButton.SetBounds(left, 330, 190, 32);
        _testButton.Text = "Verifica collegamento";
        _testButton.Click += async (_, _) => await TestConnectionAsync();
        Controls.Add(_testButton);

        var save = new Button
        {
            Text = "Salva",
            Bounds = new Rectangle(left + width - 200, 330, 95, 32),
            DialogResult = DialogResult.None
        };
        save.Click += (_, _) => SaveAndClose();
        Controls.Add(save);

        var cancel = new Button
        {
            Text = "Annulla",
            Bounds = new Rectangle(left + width - 95, 330, 95, 32),
            DialogResult = DialogResult.Cancel
        };
        Controls.Add(cancel);

        AcceptButton = save;
        CancelButton = cancel;

        _baseUrl.Text = config.BaseUrl;
        _model.Text = config.Model;
        try { _apiKey.Text = config.ApiKey; } catch { _apiKey.Text = ""; }

        int presetIndex = Array.IndexOf(PresetUrls, config.BaseUrl);
        _preset.SelectedIndex = presetIndex >= 0 ? presetIndex : PresetNames.Length - 1;
        FillModelList(_preset.SelectedIndex, config.Model);
        _loading = false;
    }

    private void AddLabel(string text, int x, int y)
    {
        Controls.Add(new Label
        {
            Text = text,
            Bounds = new Rectangle(x, y, ClientSize.Width - 2 * x, 18),
            ForeColor = Color.FromArgb(40, 46, 58),
            Font = new Font("Segoe UI", 8.5f, FontStyle.Bold)
        });
    }

    private void ApplyPreset()
    {
        if (_loading) return;

        int index = _preset.SelectedIndex;
        if (index < 0 || index >= PresetUrls.Length) return;

        if (PresetUrls[index].Length > 0)
        {
            _baseUrl.Text = PresetUrls[index];
        }

        FillModelList(index, null);
    }

    /// <summary>Riempe il menu dei modelli; se "selected" non è nell'elenco lo aggiunge in cima.</summary>
    private void FillModelList(int presetIndex, string? selected)
    {
        _model.Items.Clear();

        string[] list = presetIndex >= 0 && presetIndex < PresetModelLists.Length
            ? PresetModelLists[presetIndex]
            : Array.Empty<string>();

        foreach (string id in list) _model.Items.Add(id);

        if (!string.IsNullOrWhiteSpace(selected) && !list.Contains(selected!))
        {
            _model.Items.Insert(0, selected!);
            _model.Text = selected!;
        }
        else
        {
            _model.Text = list.Length > 0 ? list[0] : "";
        }

        if (presetIndex >= 0 && presetIndex < PresetNotes.Length)
        {
            _hint.Text = PresetNotes[presetIndex] + "\r\n" +
                         "La chiave viene cifrata con DPAPI e resta solo su questo PC (utente Windows corrente).";
        }
    }

    private AiConfig BuildFromFields()
    {
        var config = new AiConfig
        {
            BaseUrl = _baseUrl.Text.Trim(),
            Model = _model.Text.Trim()
        };

        string key = _apiKey.Text.Trim();
        if (key.Length > 0)
        {
            config.KeyProtected = Dpapi.Protect(key);
        }

        return config;
    }

    private async Task TestConnectionAsync()
    {
        _testButton.Enabled = false;
        _result.ForeColor = Color.FromArgb(60, 70, 85);
        _result.Text = "Verifica in corso...";

        var config = BuildFromFields();
        var (ok, text, error) = await AiClient.PingAsync(config);

        if (ok)
        {
            _result.ForeColor = Color.FromArgb(0, 120, 70);
            _result.Text = "Collegamento riuscito. Risposta: " + (text.Length > 80 ? text.Substring(0, 80) : text);
        }
        else
        {
            _result.ForeColor = Color.FromArgb(180, 30, 40);
            _result.Text = "Errore: " + error;
        }

        _testButton.Enabled = true;
    }

    private void SaveAndClose()
    {
        if (string.IsNullOrWhiteSpace(_baseUrl.Text) || string.IsNullOrWhiteSpace(_model.Text))
        {
            MessageBox.Show(this, "Indirizzo API e modello sono obbligatori.", "Impostazioni IA",
                MessageBoxButtons.OK, MessageBoxIcon.Warning);
            return;
        }

        var config = BuildFromFields();
        _config.BaseUrl = config.BaseUrl;
        _config.Model = config.Model;
        // se il campo chiave è vuoto si conserva quella già salvata
        if (config.KeyProtected.Length > 0) _config.KeyProtected = config.KeyProtected;

        _config.Save();
        DialogResult = DialogResult.OK;
        Close();
    }
}
