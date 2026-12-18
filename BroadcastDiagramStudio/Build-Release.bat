@echo off
echo Ripristino pacchetti NuGet e compilazione Release...
dotnet restore
dotnet build -c Release
echo.
echo Eseguibile pronto in: bin\Release\net8.0-windows\BroadcastDiagramStudio.exe
pause
