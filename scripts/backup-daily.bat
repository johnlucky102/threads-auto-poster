@echo off
rem Backup hàng ngày cho Threads Control — chạy bởi Task Scheduler (03:00 & 15:00)
rem Lưu vào OneDrive (đồng bộ cloud), retention 30 ngày.
set THREADS_DATA_DIR=C:\AI\demo\threads\threads-auto-poster\data
set BACKUP_DIR=C:\Users\Nhung\OneDrive\Backups\threads-control
if not exist "%BACKUP_DIR%" mkdir "%BACKUP_DIR%"
"C:\Program Files\Git\bin\bash.exe" -lc "cd /c/AI/demo/threads/threads-auto-poster && bash scripts/backup.sh"
rem Retention: xóa file backup cũ hơn 30 ngày
forfiles /p "%BACKUP_DIR%" /m app-*.db /d -30 /c "cmd /c del @file" 2>nul
exit /b 0
