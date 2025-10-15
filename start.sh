#!/bin/bash

###############################################################################
# Script de Inicialização do Bot WhatsApp para Panfletos
###############################################################################

echo "=================================================="
echo "🤖 BOT WHATSAPP - PROCESSADOR DE PANFLETOS"
echo "=================================================="
echo ""

# Cores
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Verifica se .env existe
if [ ! -f .env ]; then
    echo -e "${RED}❌ Arquivo .env não encontrado!${NC}"
    echo ""
    echo "Copie o arquivo .env.example para .env e configure:"
    echo "  cp .env.example .env"
    echo "  nano .env"
    echo ""
    exit 1
fi

# Verifica se Node.js está instalado
if ! command -v node &> /dev/null; then
    echo -e "${RED}❌ Node.js não encontrado!${NC}"
    echo "Instale Node.js 18+ e tente novamente."
    exit 1
fi

# Verifica se Python está instalado
if ! command -v python3 &> /dev/null; then
    echo -e "${RED}❌ Python3 não encontrado!${NC}"
    echo "Instale Python 3.12+ e tente novamente."
    exit 1
fi

# Verifica se node_modules existe
if [ ! -d "node_modules" ]; then
    echo -e "${YELLOW}⚠️  Dependências Node.js não encontradas. Instalando...${NC}"
    npm install
    if [ $? -ne 0 ]; then
        echo -e "${RED}❌ Erro ao instalar dependências Node.js${NC}"
        exit 1
    fi
    echo -e "${GREEN}✅ Dependências Node.js instaladas${NC}"
    echo ""
fi

# Verifica se venv existe
if [ ! -d "venv" ]; then
    echo -e "${YELLOW}⚠️  Ambiente virtual Python não encontrado. Criando...${NC}"
    python3 -m venv venv
    source venv/bin/activate
    pip install --upgrade pip
    pip install -r requirements.txt
    if [ $? -ne 0 ]; then
        echo -e "${RED}❌ Erro ao instalar dependências Python${NC}"
        exit 1
    fi
    echo -e "${GREEN}✅ Ambiente virtual Python criado${NC}"
    echo ""
fi

echo ""
echo "=================================================="
echo "🚀 INICIANDO SERVIÇOS"
echo "=================================================="
echo ""
echo "Este script iniciará 2 processos em terminais separados:"
echo ""
echo "  1️⃣  Bot WhatsApp (Node.js) - Recebe imagens"
echo "  2️⃣  Monitor de Fila (Python) - Processa imagens"
echo ""
echo -e "${YELLOW}📝 IMPORTANTE:${NC}"
echo "  • Na primeira execução, um QR Code aparecerá"
echo "  • Escaneie o QR Code com seu WhatsApp"
echo "  • Mantenha ambos os processos rodando"
echo "  • Use Ctrl+C para encerrar"
echo ""
echo "=================================================="
echo ""

read -p "Pressione ENTER para continuar..."

# Função para encerrar processos
cleanup() {
    echo ""
    echo "🛑 Encerrando serviços..."
    kill $PID_BOT 2>/dev/null
    kill $PID_MONITOR 2>/dev/null
    exit 0
}

trap cleanup SIGINT SIGTERM

# Inicia o bot WhatsApp em background
echo ""
echo "1️⃣  Iniciando Bot WhatsApp..."
echo "---------------------------------------------------"
node bot/whatsapp_bot.js &
PID_BOT=$!
sleep 3

# Inicia o monitor de fila em background
echo ""
echo "2️⃣  Iniciando Monitor de Fila..."
echo "---------------------------------------------------"
source venv/bin/activate
PYTHONPATH=/home/divinopc/repos/softwareclaude/app_precos_claude:$PYTHONPATH python bot/queue_monitor.py &
PID_MONITOR=$!

echo ""
echo "=================================================="
echo "✅ SERVIÇOS INICIADOS"
echo "=================================================="
echo ""
echo "  Bot WhatsApp:    PID $PID_BOT"
echo "  Monitor de Fila: PID $PID_MONITOR"
echo ""
echo "📋 Logs:"
echo "  • WhatsApp: logs/whatsapp_bot.log"
echo "  • Monitor:  logs/queue_monitor.log"
echo ""
echo "🛑 Para encerrar: Pressione Ctrl+C"
echo "=================================================="
echo ""

# Aguarda os processos
wait
