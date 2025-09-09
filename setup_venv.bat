@echo off
if not exist venv (
    python -m venv venv
    echo Venv created.
)
call venv\Scripts\activate.bat
pip install --upgrade pip
pip install -r requirements.txt
echo Deps installed. Run 'call venv\Scripts\activate.bat' to activate.
pause