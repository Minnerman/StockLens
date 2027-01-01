; Build from StockLens-GitHub using python packaging/build.py
[Setup]
AppId={{69D1D87C-A96D-4901-9D94-D20C88B92B62}
AppName=StockLens
AppVersion={#AppVersion}
AppPublisher=StockLens contributors
VersionInfoVersion={#AppVersion}.0
VersionInfoDescription=StockLens desktop installer
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0.17763
PrivilegesRequired=lowest
DefaultDirName={localappdata}\Programs\StockLens
DisableProgramGroupPage=yes
UninstallDisplayIcon={app}\StockLens.exe
SetupIconFile=..\build\stocklens.ico
WizardStyle=modern
OutputDir=..\release
OutputBaseFilename=StockLens-{#AppVersion}-windows-x64
Compression=lzma2/normal
SolidCompression=yes
CloseApplications=yes

[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; Flags: unchecked

[Files]
Source: "..\dist\StockLens\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{userprograms}\StockLens"; Filename: "{app}\StockLens.exe"; WorkingDir: "{app}"
Name: "{userdesktop}\StockLens"; Filename: "{app}\StockLens.exe"; WorkingDir: "{app}"; Tasks: desktopicon

[Run]
Filename: "{app}\StockLens.exe"; Description: "Open StockLens"; Flags: nowait postinstall skipifsilent
Filename: "{app}\StockLens.exe"; Parameters: "--after-update"; Flags: nowait skipifnotsilent; Check: IsStockLensUpdate

[Code]
function IsStockLensUpdate: Boolean;
begin
  Result := ExpandConstant('{param:STOCKLENSUPDATE|0}') = '1';
end;
