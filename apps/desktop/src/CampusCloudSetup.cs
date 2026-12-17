using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Windows.Forms;

namespace CampusCloud.Setup
{
    internal static class Installer
    {
        [STAThread]
        private static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            try
            {
                string installDir = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "CampusCloud",
                    "Desktop"
                );
                Directory.CreateDirectory(installDir);

                string launcherPath = Path.Combine(installDir, "CampusCloudDesktop.exe");
                using (Stream resource = Assembly.GetExecutingAssembly().GetManifestResourceStream("CampusCloudDesktop.exe"))
                {
                    if (resource == null)
                    {
                        MessageBox.Show("Embedded desktop payload is missing.", "CAMPUS CLOUD Setup", MessageBoxButtons.OK, MessageBoxIcon.Error);
                        return;
                    }
                    using (var fs = new FileStream(launcherPath, FileMode.Create, FileAccess.Write))
                    {
                        resource.CopyTo(fs);
                    }
                }

                CreateShortcut(
                    Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "CAMPUS CLOUD.lnk"),
                    launcherPath,
                    installDir
                );

                string startMenuDir = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.StartMenu),
                    "Programs",
                    "CAMPUS CLOUD"
                );
                Directory.CreateDirectory(startMenuDir);
                CreateShortcut(
                    Path.Combine(startMenuDir, "CAMPUS CLOUD.lnk"),
                    launcherPath,
                    installDir
                );

                // Register in Windows Settings -> Installed Apps (HKCU, no admin required)
                try
                {
                    using (var key = Microsoft.Win32.Registry.CurrentUser.CreateSubKey(
                        @"Software\Microsoft\Windows\CurrentVersion\Uninstall\CampusCloudDesktop"))
                    {
                        if (key != null)
                        {
                            key.SetValue("DisplayName", "CAMPUS CLOUD Desktop");
                            key.SetValue("Publisher", "CAMPUS CLOUD");
                            key.SetValue("DisplayVersion", "0.1.0");
                            key.SetValue("InstallLocation", installDir);
                            key.SetValue("DisplayIcon", launcherPath);
                            key.SetValue("NoModify", 1, Microsoft.Win32.RegistryValueKind.DWord);
                            key.SetValue("NoRepair", 1, Microsoft.Win32.RegistryValueKind.DWord);
                        }
                    }
                }
                catch { }

                var launchNow = MessageBox.Show(
                    "CAMPUS CLOUD Desktop has been installed to:\n" + installDir + "\n\nDesktop and Start Menu shortcuts were created.\n\nLaunch CAMPUS CLOUD Desktop now?",
                    "CAMPUS CLOUD Setup Complete",
                    MessageBoxButtons.YesNo,
                    MessageBoxIcon.Information
                );

                if (launchNow == DialogResult.Yes)
                {
                    Process.Start(new ProcessStartInfo
                    {
                        FileName = launcherPath,
                        UseShellExecute = true
                    });
                }
            }
            catch (Exception ex)
            {
                MessageBox.Show("Installation failed:\n" + ex.Message, "CAMPUS CLOUD Setup", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }

        private static void CreateShortcut(string shortcutPath, string targetPath, string workingDir)
        {
            string psScript = string.Format(
                "$s=(New-Object -ComObject WScript.Shell).CreateShortcut('{0}');" +
                "$s.TargetPath='{1}';" +
                "$s.WorkingDirectory='{2}';" +
                "$s.Description='CAMPUS CLOUD Desktop';$s.Save()",
                shortcutPath.Replace("'", "''"),
                targetPath.Replace("'", "''"),
                workingDir.Replace("'", "''")
            );
            var psi = new ProcessStartInfo
            {
                FileName = "powershell.exe",
                Arguments = "-NoProfile -ExecutionPolicy Bypass -Command \"" + psScript + "\"",
                UseShellExecute = false,
                CreateNoWindow = true,
                WindowStyle = ProcessWindowStyle.Hidden
            };
            using (var proc = Process.Start(psi))
            {
                if (proc != null) proc.WaitForExit(5000);
            }
        }
    }
}

