#!/bin/bash
# server/setup_venv.sh
if [ ! -d "venv" ]; then
    python -m venv venv
    echo "Venv created."
fi
source venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt
echo "Deps installed. Run 'source venv/bin/activate' to activate."