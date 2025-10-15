"""
Configurações do Bot WhatsApp para Processamento de Panfletos.
"""

import os
from pathlib import Path
from dotenv import load_dotenv

# Carrega variáveis de ambiente
load_dotenv()

# Diretórios
BASE_DIR = Path(__file__).parent.parent
QUEUE_FOLDER = BASE_DIR / os.getenv("QUEUE_FOLDER", "queue")
WAITING_FOLDER = BASE_DIR / os.getenv("WAITING_FOLDER", "waiting")
PROCESSED_FOLDER = BASE_DIR / os.getenv("PROCESSED_FOLDER", "processed")
LOG_FOLDER = BASE_DIR / os.getenv("LOG_FOLDER", "logs")

# Cria diretórios se não existirem
QUEUE_FOLDER.mkdir(exist_ok=True)
WAITING_FOLDER.mkdir(exist_ok=True)
PROCESSED_FOLDER.mkdir(exist_ok=True)
LOG_FOLDER.mkdir(exist_ok=True)

# Configurações do Bot
BOT_NAME = os.getenv("BOT_NAME", "Bot Panfletos")
BOT_PHONE = os.getenv("BOT_PHONE", "")

# Configurações de Processamento
MAX_CONCURRENT = int(os.getenv("MAX_CONCURRENT", "3"))
CHECK_INTERVAL = int(os.getenv("CHECK_INTERVAL", "5"))

# Formatos de imagem aceitos
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}
