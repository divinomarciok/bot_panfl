# 🚀 Guia Rápido - Bot WhatsApp Panfletos

## Instalação em 5 Passos

### 1. Clone e Entre na Pasta

```bash
cd /home/divinopc/repos/softwareclaude/bot-whatsapp-panfletos
```

### 2. Configure o Ambiente

```bash
# Copie o template de configuração
cp .env.example .env

# Edite com suas preferências (opcional)
nano .env
```

**Nota:** As configurações de banco e LLM são herdadas do `app_precos_claude/.env`

### 3. Instale Dependências Node.js

```bash
npm install
```

### 4. Instale Dependências Python

```bash
# Cria ambiente virtual
python3 -m venv venv
source venv/bin/activate

# Instala dependências (incluindo app_precos_claude)
pip install -r requirements.txt
```

### 5. Inicie o Bot

**Opção A - Script Automático (Recomendado):**

```bash
./start.sh
```

**Opção B - Manual (2 terminais):**

Terminal 1 - Bot WhatsApp:
```bash
npm start
```

Terminal 2 - Monitor de Fila:
```bash
source venv/bin/activate
PYTHONPATH=/home/divinopc/repos/softwareclaude/app_precos_claude:$PYTHONPATH python bot/queue_monitor.py
```

## ✅ Primeira Vez

1. Um **QR Code** aparecerá no terminal
2. Abra WhatsApp no celular
3. Vá em **Dispositivos Conectados** → **Conectar Dispositivo**
4. Escaneie o QR Code
5. Pronto! Bot conectado 🎉

## 📱 Como Usar

1. Envie uma **imagem de panfleto** para o número conectado
2. Aguarde a confirmação
3. O sistema processa automaticamente
4. Produtos são salvos no banco de dados

## 📊 Monitorar

```bash
# Ver logs ao vivo
tail -f logs/whatsapp_bot.log
tail -f logs/queue_monitor.log

# Ver fila de processamento
ls -la queue/

# Ver imagens processadas
ls -la processed/
```

## 🛑 Parar o Bot

Pressione **Ctrl+C** em ambos os terminais (ou no terminal do script automático)

## 🐛 Problemas Comuns

### Bot não conecta?

```bash
# Remove sessão antiga
rm -rf .wwebjs_auth/
# Reinicia
npm start
```

### Erro de importação Python?

```bash
# Reinstala dependências
pip install -r requirements.txt
```

### Imagens não processam?

1. Verifique se ambos os processos estão rodando
2. Verifique conexão com banco de dados
3. Veja os logs: `tail -f logs/queue_monitor.log`

## 📖 Documentação Completa

Leia o [README.md](README.md) para informações detalhadas.

---

**Pronto para processar panfletos automaticamente!** 🤖📱
