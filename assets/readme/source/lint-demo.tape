Output assets/readme/lint-demo.gif
Set Shell "powershell"
Set FontSize 18
Set Width 1040
Set Height 440
Set Framerate 15
Set Theme "TokyoNight"
Set Padding 22
Set WindowBar Colorful
Set BorderRadius 12

Hide
Type "function prompt { 'PS camo> ' }; cls"
Enter
Sleep 2s
Show

Type 'npm run lint; Write-Host "TYPECHECK_EXIT=$LASTEXITCODE" -ForegroundColor Green'
Sleep 300ms
Enter
Wait+Screen@45s /TYPECHECK_EXIT=0/

Type 'npx vite build'
Sleep 300ms
Enter
Wait+Screen@45s /built in/
Sleep 2.5s
