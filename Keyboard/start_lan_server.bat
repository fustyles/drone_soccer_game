@echo off
chcp 65001 >nul
rem 作者：法蘭斯 (台灣高雄)
rem 網站：https://github.com/fustyles
rem 啟動無人機足球區網連線伺服器（在主機電腦執行；需要已安裝 Python 3）
set PYTHONIOENCODING=utf-8
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (
    py -3 lan_server.py %*
) else (
    python lan_server.py %*
)
pause
