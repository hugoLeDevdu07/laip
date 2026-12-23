; L'installateur Windows. Une seule question de Windows (droits administrateur) : elle sert à ouvrir le pare-feu au Wi-Fi.
; Fabriqué par construire.js, qui donne Version et Scene.
[Setup]
AppId={{6B0F7C52-52D1-4C0E-9C57-1A1F1C0A7E11}
AppName=LAIP
AppVersion={#Version}
AppPublisher=LAIP
AppPublisherURL=https://github.com/hugoLeDevdu07/laip
DefaultDirName={autopf}\LAIP
DisableProgramGroupPage=yes
PrivilegesRequired=admin
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
OutputBaseFilename=LAIP-Windows
SetupIconFile=laip.ico
UninstallDisplayIcon={app}\laip.ico
WizardStyle=modern
Compression=lzma2
SolidCompression=yes

[Languages]
Name: "fr"; MessagesFile: "compiler:Languages\French.isl"
Name: "en"; MessagesFile: "compiler:Default.isl"

[CustomMessages]
fr.PareFeu=Ouverture du pare-feu aux téléphones du Wi-Fi…
en.PareFeu=Allowing phones on your Wi-Fi through the firewall…

[Tasks]
Name: "bureau"; Description: "{cm:CreateDesktopIcon}"

[InstallDelete]
Type: filesandordirs; Name: "{app}\app"

[Files]
Source: "{#Scene}\*"; DestDir: "{app}"; Flags: recursesubdirs ignoreversion

[Icons]
Name: "{autoprograms}\LAIP"; Filename: "{app}\runtime\node.exe"; Parameters: "--disable-warning=ExperimentalWarning ""{app}\app\lanceur.js"""; WorkingDir: "{app}"; IconFilename: "{app}\laip.ico"
Name: "{autodesktop}\LAIP"; Filename: "{app}\runtime\node.exe"; Parameters: "--disable-warning=ExperimentalWarning ""{app}\app\lanceur.js"""; WorkingDir: "{app}"; IconFilename: "{app}\laip.ico"; Tasks: bureau

[Run]
; Un nom à part : la règle « LAIP » d'une copie lancée depuis les sources n'est pas touchée.
Filename: "{sys}\WindowsPowerShell\v1.0\powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\app\outils\pare-feu.ps1"" -Nom ""LAIP (application)"" -Silencieux"; StatusMsg: "{cm:PareFeu}"; Flags: runhidden waituntilterminated
Filename: "{app}\runtime\node.exe"; Parameters: "--disable-warning=ExperimentalWarning ""{app}\app\lanceur.js"""; WorkingDir: "{app}"; Description: "{cm:LaunchProgram,LAIP}"; Flags: postinstall nowait skipifsilent

[UninstallRun]
Filename: "{sys}\WindowsPowerShell\v1.0\powershell.exe"; Parameters: "-NoProfile -Command ""Get-Process node -ErrorAction SilentlyContinue | Where-Object {{ $_.Path -eq '{app}\runtime\node.exe' } | Stop-Process -Force; Remove-NetFirewallRule -DisplayName 'LAIP (application)'"""; Flags: runhidden waituntilterminated; RunOnceId: "LAIP"
