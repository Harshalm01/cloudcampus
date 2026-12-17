using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Threading;
using System.Windows.Forms;

namespace CampusCloud.Desktop
{
    internal static class Launcher
    {
        private const string HealthUrl = "http://127.0.0.1:4310/api/v1/health";
        private const string AppUrl = "http://127.0.0.1:4310/desktop/app";

        [STAThread]
        private static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            if (!IsAgentHealthy())
            {
                string repoRoot = ResolveRepoRoot();
                if (string.IsNullOrEmpty(repoRoot))
                {
                    MessageBox.Show(
                        "Could not locate the CAMPUS CLOUD repository folder.\n\nPlease select your campuscloud folder in the next dialog.",
                        "CAMPUS CLOUD Desktop",
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Information
                    );
                    using (var dlg = new FolderBrowserDialog())
                    {
                        dlg.Description = "Select your CAMPUS CLOUD repository folder (containing core\\main.py)";
                        if (dlg.ShowDialog() == DialogResult.OK && IsValidRepo(dlg.SelectedPath))
                        {
                            repoRoot = dlg.SelectedPath;
                            SaveRepoRoot(repoRoot);
                        }
                        else
                        {
                            return;
                        }
                    }
                }

                if (!StartCoreAgent(repoRoot))
                {
                    MessageBox.Show(
                        "Failed to start the CAMPUS CLOUD Core Agent.\nEnsure Python (.venv) is available in:\n" + repoRoot,
                        "CAMPUS CLOUD Desktop",
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Error
                    );
                    return;
                }

                bool ready = false;
                for (int i = 0; i < 30; i++)
                {
                    Thread.Sleep(500);
                    if (IsAgentHealthy())
                    {
                        ready = true;
                        break;
                    }
                }

                if (!ready)
                {
                    MessageBox.Show(
                        "CAMPUS CLOUD Core Agent is taking longer than expected to respond on http://127.0.0.1:4310.\nCheck your terminal or logs and try again.",
                        "CAMPUS CLOUD Desktop",
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Warning
                    );
                    return;
                }
            }

            OpenDesktopWindow(ResolveRepoRoot());
        }

        private static bool IsAgentHealthy()
        {
            try
            {
                var req = (HttpWebRequest)WebRequest.Create(HealthUrl);
                req.Timeout = 1200;
                using (var resp = (HttpWebResponse)req.GetResponse())
                {
                    return resp.StatusCode == HttpStatusCode.OK;
                }
            }
            catch
            {
                return false;
            }
        }

        private static string ConfigFilePath()
        {
            string dir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "CampusCloud"
            );
            Directory.CreateDirectory(dir);
            return Path.Combine(dir, "desktop-repo.txt");
        }

        private static void SaveRepoRoot(string path)
        {
            try { File.WriteAllText(ConfigFilePath(), path); } catch { }
        }

        private static bool IsValidRepo(string dir)
        {
            return !string.IsNullOrEmpty(dir) &&
                   File.Exists(Path.Combine(dir, "core", "main.py"));
        }

        private static string ResolveRepoRoot()
        {
            string cfg = ConfigFilePath();
            if (File.Exists(cfg))
            {
                string saved = File.ReadAllText(cfg).Trim();
                if (IsValidRepo(saved)) return saved;
            }

            string current = AppDomain.CurrentDomain.BaseDirectory;
            for (int i = 0; i < 5 && !string.IsNullOrEmpty(current); i++)
            {
                if (IsValidRepo(current))
                {
                    SaveRepoRoot(current);
                    return current;
                }
                current = Path.GetDirectoryName(current);
            }

            return string.Empty;
        }

        private static bool StartCoreAgent(string repoRoot)
        {
            try
            {
                string venvPython = Path.Combine(repoRoot, ".venv", "Scripts", "pythonw.exe");
                if (!File.Exists(venvPython))
                {
                    venvPython = Path.Combine(repoRoot, ".venv", "Scripts", "python.exe");
                }
                if (!File.Exists(venvPython))
                {
                    venvPython = "python";
                }

                var psi = new ProcessStartInfo
                {
                    FileName = venvPython,
                    Arguments = "-m core.main",
                    WorkingDirectory = repoRoot,
                    UseShellExecute = false,
                    CreateNoWindow = true,
                    WindowStyle = ProcessWindowStyle.Hidden
                };
                Process.Start(psi);
                return true;
            }
            catch
            {
                return false;
            }
        }

        private static void OpenDesktopWindow(string repoRoot)
        {
            if (!string.IsNullOrEmpty(repoRoot))
            {
                string desktopScript = Path.Combine(repoRoot, "apps", "desktop", "desktop_app.py");
                string venvPythonW = Path.Combine(repoRoot, ".venv", "Scripts", "pythonw.exe");
                if (!File.Exists(venvPythonW))
                {
                    venvPythonW = Path.Combine(repoRoot, ".venv", "Scripts", "python.exe");
                }
                if (File.Exists(desktopScript) && File.Exists(venvPythonW))
                {
                    try
                    {
                        Process.Start(new ProcessStartInfo
                        {
                            FileName = venvPythonW,
                            Arguments = "\"" + desktopScript + "\"",
                            WorkingDirectory = repoRoot,
                            UseShellExecute = false,
                            CreateNoWindow = true,
                            WindowStyle = ProcessWindowStyle.Hidden
                        });
                        return;
                    }
                    catch
                    {
                        // Fall back to Edge/Chrome app mode if WebView2 host fails
                    }
                }
            }

            string[] candidates = new[]
            {
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "Microsoft", "Edge", "Application", "msedge.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Microsoft", "Edge", "Application", "msedge.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Google", "Chrome", "Application", "chrome.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Google", "Chrome", "Application", "chrome.exe")
            };

            foreach (string browser in candidates)
            {
                if (File.Exists(browser))
                {
                    Process.Start(new ProcessStartInfo
                    {
                        FileName = browser,
                        Arguments = "--start-maximized --app=" + AppUrl,
                        UseShellExecute = false
                    });
                    return;
                }
            }

            Process.Start(new ProcessStartInfo
            {
                FileName = AppUrl,
                UseShellExecute = true
            });
        }
    }
}

