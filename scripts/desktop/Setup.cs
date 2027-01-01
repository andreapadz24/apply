using System;
using System.IO;
using System.IO.Compression;
using System.Diagnostics;
using System.Windows.Forms;
using System.Runtime.InteropServices;

// Per-user installer. Each update gets a fresh directory, separate from the archive.
internal static class Setup {
 [STAThread] static int Main(string[] args) {
  try {
   bool extract = args.Length == 2 && args[0] == "--extract";
   if (!extract && args.Length != 0) return 2;
   var target = extract ? Path.GetFullPath(args[1]) : Path.Combine(
    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
    "Programs", "Apply", Guid.NewGuid().ToString("N"));
   if (!extract && MessageBox.Show("Install Apply for this Windows account?\n\nClose any previous version first. Your archive stays on this computer.",
    "Apply", MessageBoxButtons.OKCancel, MessageBoxIcon.Information) != DialogResult.OK) return 0;
   if (Directory.Exists(target) || File.Exists(target)) throw new IOException("Destination already exists.");
   Directory.CreateDirectory(target);
   using (var stream = typeof(Setup).Assembly.GetManifestResourceStream("Payload"))
   using (var zip = new ZipArchive(stream, ZipArchiveMode.Read)) zip.ExtractToDirectory(target);
   if (extract) return 0;
   var exe = Path.Combine(target,"Apply.exe");
   var programs = Environment.GetFolderPath(Environment.SpecialFolder.Programs);
   dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
   dynamic shortcut = shell.CreateShortcut(Path.Combine(programs,"Apply.lnk"));
   shortcut.TargetPath = exe;
   shortcut.WorkingDirectory = target;
   shortcut.Save();
   Marshal.FinalReleaseComObject(shortcut);
   Marshal.FinalReleaseComObject(shell);
   Process.Start(exe);
   return 0;
  } catch(Exception e) {
   if (args.Length == 0) MessageBox.Show(e.Message,"Apply",MessageBoxButtons.OK,MessageBoxIcon.Error);
   return 1;
  }
 }
}
