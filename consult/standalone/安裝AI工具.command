#!/bin/bash
cd "$(dirname "$0")"
if ! command -v node >/dev/null; then echo "請先到 https://nodejs.org/ 安裝 Node.js（18 版以上）"; open https://nodejs.org/; read -p "按 Enter 結束"; exit; fi
node launcher/ai-tools.mjs install
read -p "按 Enter 結束"
