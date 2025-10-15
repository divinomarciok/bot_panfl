# 🤖 Bot WhatsApp - Processador Automático de Panfletos

Bot WhatsApp que recebe imagens de panfletos e processa automaticamente usando LLMs (Gemini/OpenAI/Anthropic) para extrair produtos e preços.

## 📋 Visão Geral

Este serviço é **desacoplado** do processador principal (`app_precos_claude`) e funciona como um consumidor que:

1. **Recebe** imagens via WhatsApp
2. **Salva** na fila de processamento
3. **Processa** automaticamente com LLM
4. **Armazena** produtos no PostgreSQL
5. **Notifica** o usuário quando termina

## 🏗️ Arquitetura

```
WhatsApp (Usuário)
      ↓
whatsapp_bot.js (Node.js)
      ↓
   queue/ (pasta de fila)
      ↓
queue_monitor.py (Python)
      ↓
app_precos_claude (processador)
      ↓
PostgreSQL (banco de dados)
```

## 📁 Estrutura de Pastas

```
bot-whatsapp-panfletos/
├── bot/
│   ├── whatsapp_bot.js      # Bot Node.js (recebe imagens)
│   ├── queue_monitor.py     # Monitor Python (processa imagens)
│   └── config.py            # Configurações Python
├── queue/                   # Fila de imagens (aguardando)
├── processed/               # Imagens já processadas
├── logs/                    # Logs do sistema
├── .wwebjs_auth/            # Sessão WhatsApp (gerado automaticamente)
├── .env                     # Variáveis de ambiente
├── .env.example             # Template de configuração
├── requirements.txt         # Dependências Python
├── package.json             # Dependências Node.js
└── README.md                # Esta documentação
```

## 🚀 Instalação

### 1. Pré-requisitos

- **Node.js** 18+ (para o bot WhatsApp)
- **Python** 3.12+ (para o processador)
- **PostgreSQL** (banco de dados)
- **app_precos_claude** instalado e configurado

### 2. Instalar Dependências Node.js

```bash
cd bot-whatsapp-panfletos
npm install
```

### 3. Instalar Dependências Python

```bash
# Cria ambiente virtual
python3 -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate

# Instala dependências (incluindo app_precos_claude)
pip install -r requirements.txt
```

### 4. Configurar Variáveis de Ambiente

```bash
# Copia o template
cp .env.example .env

# Edita o .env com suas configurações
nano .env
```

**Importante:** As configurações de banco de dados e LLM são herdadas do `app_precos_claude/.env`. Certifique-se de que ele está configurado corretamente.

## ⚙️ Configuração

### Arquivo `.env`

```bash
# Configurações do Bot
BOT_NAME=Bot Panfletos
BOT_PHONE=+5511999999999

# Caminhos
QUEUE_FOLDER=./queue
PROCESSED_FOLDER=./processed
LOG_FOLDER=./logs

# Processamento
MAX_CONCURRENT=3      # Máximo de imagens simultâneas
CHECK_INTERVAL=5      # Intervalo de verificação (segundos)
```

## 🎯 Como Usar

### Iniciar o Sistema (2 processos)

Você precisa rodar **2 processos simultaneamente**:

#### Terminal 1 - Bot WhatsApp (recebe imagens)

```bash
cd bot-whatsapp-panfletos
npm start
```

**Primeira vez:** Aparecerá um QR Code. Escaneie com seu WhatsApp para autenticar.

#### Terminal 2 - Monitor de Fila (processa imagens)

```bash
cd bot-whatsapp-panfletos
source venv/bin/activate
python bot/queue_monitor.py
```

### Usar via WhatsApp

1. Abra o WhatsApp no seu celular
2. Envie uma imagem de panfleto para o número conectado
3. Aguarde a confirmação
4. O sistema processa automaticamente
5. Os produtos são salvos no banco de dados

## 📊 Monitoramento

### Logs

Logs são salvos automaticamente em `logs/`:

```bash
# Ver logs do bot WhatsApp
tail -f logs/whatsapp_bot.log

# Ver logs do processador
tail -f logs/queue_monitor.log
```

### Estatísticas

O bot exibe estatísticas a cada 5 minutos:

```
📊 ESTATÍSTICAS (uptime: 120 minutos)
   📥 Imagens recebidas: 45
   ✅ Imagens salvas: 45
   ❌ Erros: 2
```

### Fila de Processamento

```bash
# Ver quantas imagens estão na fila
ls -la queue/

# Ver imagens já processadas
ls -la processed/
```

## 🔧 Modo de Desenvolvimento

### Desenvolvimento com Hot Reload

```bash
# Bot WhatsApp com nodemon
npm run dev

# Monitor Python (reinicie manualmente quando fizer mudanças)
python bot/queue_monitor.py
```

### Testar Localmente (sem WhatsApp)

Você pode testar colocando imagens manualmente na pasta `queue/`:

```bash
# Copia uma imagem de teste para a fila
cp ../app_precos_claude/panfletos/teste.jpg queue/

# O monitor processará automaticamente
```

## 🐛 Troubleshooting

### Bot WhatsApp não conecta

**Problema:** QR Code não aparece ou erro de autenticação.

**Solução:**
```bash
# Remove sessão antiga
rm -rf .wwebjs_auth/

# Reinicia o bot
npm start
```

### Monitor não processa imagens

**Problema:** Imagens ficam na pasta `queue/` sem processar.

**Solução:**
1. Verifique se o monitor está rodando: `python bot/queue_monitor.py`
2. Verifique conexão com banco de dados
3. Verifique logs: `tail -f logs/queue_monitor.log`

### Erro de importação do app_precos_claude

**Problema:** `ImportError: No module named 'src'`

**Solução:**
```bash
# Reinstala as dependências
pip install -r requirements.txt

# Verifica instalação
pip list | grep app-precos-claude
```

### Erro de API do LLM

**Problema:** Timeout ou erro 401 nas requisições.

**Solução:**
1. Verifique se o `.env` do `app_precos_claude` está configurado
2. Verifique se a API key é válida
3. Verifique quota/limite da API

## 🔐 Segurança

### Arquivos Sensíveis (NÃO commitar)

```
.env                  # Configurações sensíveis
.wwebjs_auth/         # Sessão WhatsApp
queue/                # Imagens temporárias
processed/            # Imagens processadas
logs/                 # Logs do sistema
node_modules/         # Dependências Node
venv/                 # Ambiente virtual Python
```

### .gitignore Recomendado

Já incluído no projeto:

```
.env
.wwebjs_auth/
queue/
processed/
logs/
node_modules/
venv/
__pycache__/
*.pyc
```

## 📈 Performance

### Capacidade

- **Processamento:** ~3 imagens simultâneas (configurável)
- **Tempo médio:** 10-30 segundos por imagem
- **Limitação:** Rate limit das APIs LLM (Gemini, OpenAI, Anthropic)

### Otimizações

Para processar mais rápido:

1. Aumente `MAX_CONCURRENT` no `.env`
2. Use múltiplos workers do monitor (não implementado ainda)
3. Use API com rate limits maiores

## 🛠️ Manutenção

### Limpeza de Arquivos Antigos

```bash
# Remove imagens processadas há mais de 30 dias
find processed/ -type f -mtime +30 -delete

# Remove logs antigos
find logs/ -type f -mtime +7 -delete
```

### Backup do Banco de Dados

```bash
# Dump do PostgreSQL
pg_dump -U user databasev1 > backup_$(date +%Y%m%d).sql
```

## 🔄 Atualização

### Atualizar o Bot

```bash
cd bot-whatsapp-panfletos

# Atualiza dependências Node.js
npm update

# Atualiza dependências Python
pip install --upgrade -r requirements.txt
```

### Atualizar o Processador

```bash
cd ../app_precos_claude
git pull
pip install --upgrade -e .
```

## 📞 Comandos WhatsApp (Futuro)

Comandos planejados para implementar:

- `/status` - Ver status do bot
- `/stats` - Ver estatísticas
- `/ultimo` - Ver último panfleto processado
- `/ajuda` - Mostrar ajuda

## 🚧 Roadmap

- [ ] Notificação de conclusão via WhatsApp
- [ ] Comandos interativos
- [ ] Suporte a múltiplas imagens por mensagem
- [ ] Interface web para monitoramento
- [ ] Processamento em batch
- [ ] Retry automático em caso de falha

## 📝 Notas Importantes

1. **Serviço Desacoplado:** Este bot é independente do `app_precos_claude`, apenas o usa como dependência.

2. **Dois Processos:** O sistema precisa de 2 processos rodando simultaneamente (bot + monitor).

3. **WhatsApp Web:** O bot usa WhatsApp Web, então mantenha o navegador fechado durante o uso.

4. **Rate Limits:** Respeite os limites das APIs LLM para evitar bloqueios.

5. **Persistência:** A sessão WhatsApp fica salva em `.wwebjs_auth/`. Não delete sem necessidade.

## 🤝 Contribuindo

Este é um projeto auxiliar do `app_precos_claude`. Para contribuir:

1. Teste localmente
2. Documente mudanças
3. Mantenha compatibilidade com o processador principal

## 📄 Licença

MIT

---

**Desenvolvido para automatizar o processamento de panfletos via WhatsApp** 🤖📱
