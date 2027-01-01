using System;
using System.IO;
using System.Windows.Forms;
using System.Diagnostics;
using System.Drawing;
using System.Threading;

internal static class Apply {
 const string Url = "http://127.0.0.1:43721/";
 static void Open() { Process.Start(new ProcessStartInfo(Url) { UseShellExecute=true }); }
 [STAThread] static void Main() {
  bool first;
  using (var mutex = new Mutex(true, @"Local\ApplyDesktop43721", out first)) {
   if (!first) { Open(); return; }
   var root = AppDomain.CurrentDomain.BaseDirectory;
   var start = new ProcessStartInfo(Path.Combine(root,"node.exe"),"dist/server.mjs") {
    WorkingDirectory=root, UseShellExecute=false, CreateNoWindow=true, RedirectStandardOutput=true
   };
   start.EnvironmentVariables["APPLY_PORT"]="43721";
   start.EnvironmentVariables.Remove("NODE_OPTIONS");
   using (var server = new Process { StartInfo = start })
   using (var tray = new NotifyIcon()) {
    try {
     server.Start();
     var ready = server.StandardOutput.ReadLineAsync();
     if(!ready.Wait(20000) || ready.Result == null || ready.Result != "Apply is running on "+Url.TrimEnd('/'))
      throw new IOException("Close the previous copy of Apply and try again. Check that the local archive is accessible.");
     server.StandardOutput.ReadToEndAsync();
     tray.Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
     tray.Text = "Apply";
     var menu = new ContextMenuStrip();
     menu.Items.Add("Open Apply",null,delegate { Open(); });
     menu.Items.Add("Quit Apply",null,delegate { Application.Exit(); });
     tray.ContextMenuStrip = menu;
     tray.DoubleClick += delegate { Open(); };
     tray.Visible = true;
     using (var timer = new System.Windows.Forms.Timer {Interval=1000}) {
      timer.Tick += delegate { if (server.HasExited) Application.Exit(); };
      timer.Start();
      Open();
      Application.Run();
     }
    } catch (Exception e) {
     MessageBox.Show(e.Message, "Apply", MessageBoxButtons.OK, MessageBoxIcon.Error);
    } finally {
     tray.Visible=false;
     try { if (!server.HasExited) server.Kill(); } catch(InvalidOperationException) {}
    }
   }
  }
 }
}
