param([string]$SdkRoot=$env:ANDROID_HOME,[string]$BuildTools='35.0.0',[string]$Output='FlowQA-Orders.apk')
$ErrorActionPreference = 'Stop'
$bt=Join-Path $SdkRoot "build-tools\$BuildTools"
$android=Join-Path $SdkRoot 'platforms\android-35\android.jar'
$work=Join-Path ([IO.Path]::GetTempPath()) ('orders-build-'+[guid]::NewGuid())
New-Item -ItemType Directory -Path "$work\classes" -Force | Out-Null
function Assert-BuildStep {
  if ($LASTEXITCODE -ne 0) { throw "Build failed. Exit $LASTEXITCODE" }
}
$java=Join-Path $env:JAVA_HOME 'bin'
& "$java\javac.exe" -encoding UTF-8 -source 8 -target 8 -bootclasspath "$android;$bt\core-lambda-stubs.jar" -d "$work\classes" "$PSScriptRoot\MainActivity.java"
Assert-BuildStep
& "$java\jar.exe" cf "$work\app.jar" -C "$work\classes" .
Assert-BuildStep
& "$bt\d8.bat" --min-api 26 --lib $android --output $work "$work\app.jar"
Assert-BuildStep
& "$bt\aapt2.exe" link -I $android --manifest "$PSScriptRoot\AndroidManifest.xml" -o "$work\app.apk"
Assert-BuildStep
& "$java\jar.exe" uf "$work\app.apk" -C $work classes.dex
Assert-BuildStep
& "$bt\zipalign.exe" -f 4 "$work\app.apk" "$work\aligned.apk"
Assert-BuildStep
& "$java\keytool.exe" -genkeypair -keystore "$work\demo.jks" -alias demo -keyalg RSA -keysize 2048 -validity 3650 -storepass android -keypass android -dname "CN=FlowQA Orders sample" -noprompt
Assert-BuildStep
& "$bt\apksigner.bat" sign --v4-signing-enabled false --ks "$work\demo.jks" --ks-pass pass:android --out $Output "$work\aligned.apk"
Assert-BuildStep
& "$bt\apksigner.bat" verify --verbose $Output
Assert-BuildStep
Write-Output "APK built at $Output"
