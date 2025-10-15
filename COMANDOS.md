# 🛠️ Comandos Úteis - Bot WhatsApp Panfletos

Referência rápida de comandos para gerenciar o bot.

## 🚀 Inicialização

```bash
# Script automático (recomendado)
./start.sh

# Manual - Bot WhatsApp
npm start

# Manual - Monitor de Fila
source venv/bin/activate
python bot/queue_monitor.py
```

## 📊 Monitoramento

```bash
# Ver logs em tempo real - Bot WhatsApp
tail -f logs/whatsapp_bot.log

# Ver logs em tempo real - Monitor
tail -f logs/queue_monitor.log

# Ver ambos os logs simultaneamente
tail -f logs/*.log

# Ver últimas 50 linhas dos logs
tail -n 50 logs/whatsapp_bot.log
tail -n 50 logs/queue_monitor.log

# Buscar erros nos logs
grep -i error logs/*.log
grep -i "❌" logs/*.log
```

## 📂 Gerenciamento de Arquivos

```bash
# Ver fila de processamento
ls -lh queue/

# Contar imagens na fila
ls -1 queue/ | wc -l

# Ver imagens processadas
ls -lh processed/

# Contar imagens processadas
ls -1 processed/ | wc -l

# Ver tamanho total da fila
du -sh queue/

# Ver tamanho total de processadas
du -sh processed/

# Acompanhar fila em tempo real
watch -n 2 'ls -lh queue/ | tail -10'
```

## 🧹 Limpeza

```bash
# Limpar fila (cuidado!)
rm -f queue/*

# Mover processadas para backup
mkdir -p backup/$(date +%Y%m%d)
mv processed/* backup/$(date +%Y%m%d)/

# Deletar processadas antigas (30+ dias)
find processed/ -type f -mtime +30 -delete

# Deletar logs antigos (7+ dias)
find logs/ -type f -mtime +7 -delete

# Limpar cache do WhatsApp Web
rm -rf .wwebjs_cache/

# Resetar sessão WhatsApp (força novo QR Code)
rm -rf .wwebjs_auth/
```

## 🔄 Reinstalação e Atualização

```bash
# Reinstalar dependências Node.js
rm -rf node_modules/
npm install

# Reinstalar dependências Python
source venv/bin/activate
pip install --upgrade -r requirements.txt

# Atualizar app_precos_claude
cd ../app_precos_claude
git pull
pip install --upgrade -e .
cd ../bot-whatsapp-panfletos

# Recriar ambiente virtual Python do zero
rm -rf venv/
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

## 🗄️ Banco de Dados

```bash
# Conectar ao PostgreSQL
psql -U user -d databasev1

# Dentro do psql - Ver últimas imagens processadas
SELECT * FROM imagens_processadas ORDER BY data_processamento DESC LIMIT 10;

# Ver total de produtos
SELECT COUNT(*) FROM produtos_tabela;

# Ver produtos por categoria
SELECT c.nome_categoria, COUNT(*) as total
FROM produtos_tabela p
JOIN categorias c ON p.categoria_id = c.id
GROUP BY c.nome_categoria
ORDER BY total DESC;

# Ver últimos produtos processados
SELECT p.nome, p.preco_original, c.nome_categoria, i.data_processamento
FROM produtos_tabela p
JOIN categorias c ON p.categoria_id = c.id
JOIN precos_panfleto pp ON p.id = pp.produto_id
JOIN imagens_processadas i ON pp.imagem_id = i.id
ORDER BY i.data_processamento DESC
LIMIT 20;

# Backup do banco
pg_dump -U user databasev1 > backup_$(date +%Y%m%d_%H%M%S).sql

# Restaurar backup
psql -U user -d databasev1 < backup_20251014_120000.sql
```

## 🧪 Testes

```bash
# Testar processamento local (sem WhatsApp)
cp ../app_precos_claude/panfletos/teste.jpg queue/

# Processar múltiplas imagens de teste
cp ../app_precos_claude/panfletos/*.jpg queue/

# Testar conexão com banco de dados
cd ../app_precos_claude
python scripts/test_connection.py

# Testar processador de panfletos
cd ../app_precos_claude
python scripts/test_panfletos.py
```

## 📝 Configuração

```bash
# Editar configurações
nano .env

# Ver configurações atuais
cat .env

# Copiar template de configuração
cp .env.example .env

# Editar configurações do monitor Python
nano bot/config.py

# Ver configurações do package.json
cat package.json
```

## 🔍 Debugging

```bash
# Verificar processos rodando
ps aux | grep node
ps aux | grep python

# Ver processos do bot
pgrep -f whatsapp_bot
pgrep -f queue_monitor

# Matar processos (se travarem)
pkill -f whatsapp_bot.js
pkill -f queue_monitor.py

# Ver portas em uso
netstat -tuln | grep LISTEN

# Verificar uso de memória
free -h
df -h

# Ver espaço em disco usado pelo bot
du -sh .
du -sh queue/
du -sh processed/
du -sh logs/
```

## 🔧 Manutenção

```bash
# Rotação de logs (criar script)
# manutenção_logs.sh
#!/bin/bash
DATA=$(date +%Y%m%d)
mkdir -p logs/archive/$DATA
mv logs/*.log logs/archive/$DATA/
touch logs/whatsapp_bot.log
touch logs/queue_monitor.log

# Executar manutenção
chmod +x manutenção_logs.sh
./manutenção_logs.sh

# Verificar integridade dos arquivos
find queue/ -type f -size 0  # Arquivos vazios
find queue/ -name "*.jpg" -o -name "*.png" | wc -l  # Total de imagens válidas
```

## 📦 Backup Completo

```bash
# Criar backup completo do projeto
cd ..
tar -czf bot-whatsapp-backup-$(date +%Y%m%d).tar.gz \
  bot-whatsapp-panfletos/ \
  --exclude='node_modules' \
  --exclude='venv' \
  --exclude='.wwebjs_auth' \
  --exclude='.wwebjs_cache' \
  --exclude='queue/*' \
  --exclude='logs/*'

# Backup apenas de imagens processadas
tar -czf processed-backup-$(date +%Y%m%d).tar.gz processed/

# Backup de configurações
tar -czf config-backup-$(date +%Y%m%d).tar.gz .env bot/config.py
```

## 🎯 Comandos Rápidos Favoritos

```bash
# Ver status geral
echo "=== FILA ==="
ls -1 queue/ | wc -l
echo "=== PROCESSADAS ==="
ls -1 processed/ | wc -l
echo "=== ERROS NOS LOGS ==="
grep -c "ERROR\|❌" logs/*.log

# Último produto processado
tail -1 logs/queue_monitor.log

# Monitorar tudo ao mesmo tempo (tmux)
tmux new-session -d -s bot
tmux split-window -h
tmux send-keys -t 0 'npm start' C-m
tmux send-keys -t 1 'source venv/bin/activate && python bot/queue_monitor.py' C-m
tmux attach -t bot

# Estatísticas do dia
echo "Processadas hoje:"
find processed/ -type f -mtime -1 | wc -l
```

## 🚨 Emergência

```bash
# Parar tudo
pkill -f whatsapp_bot.js
pkill -f queue_monitor.py

# Reiniciar do zero
rm -rf .wwebjs_auth/ .wwebjs_cache/
rm -f queue/* logs/*.log
./start.sh

# Verificar se há processos órfãos
ps aux | grep -E "whatsapp_bot|queue_monitor"

# Limpar tudo e recomeçar
rm -rf node_modules/ venv/ .wwebjs_auth/ .wwebjs_cache/
rm -f queue/* processed/* logs/*
npm install
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
./start.sh
```

## 📚 Referência de Scripts

```bash
# Scripts disponíveis
./start.sh              # Inicia bot + monitor
npm start               # Inicia apenas bot WhatsApp
npm run dev             # Inicia bot em modo desenvolvimento

# Scripts customizados (criar conforme necessário)
./backup.sh             # Backup automático
./cleanup.sh            # Limpeza automática
./stats.sh              # Exibe estatísticas
./restart.sh            # Reinicia serviços
```

---

## 💡 Dica: Criar Aliases

Adicione no seu `~/.bashrc` ou `~/.zshrc`:

```bash
# Bot WhatsApp Panfletos - Aliases
alias bot-start='cd /home/divinopc/repos/softwareclaude/bot-whatsapp-panfletos && ./start.sh'
alias bot-logs='tail -f /home/divinopc/repos/softwareclaude/bot-whatsapp-panfletos/logs/*.log'
alias bot-fila='ls -lh /home/divinopc/repos/softwareclaude/bot-whatsapp-panfletos/queue/'
alias bot-status='cd /home/divinopc/repos/softwareclaude/bot-whatsapp-panfletos && echo "Fila: $(ls -1 queue/ | wc -l) | Processadas: $(ls -1 processed/ | wc -l)"'
```

Depois de adicionar, recarregue:
```bash
source ~/.bashrc  # ou source ~/.zshrc
```

Agora você pode usar:
```bash
bot-start    # Inicia o bot de qualquer lugar
bot-logs     # Ver logs
bot-fila     # Ver fila
bot-status   # Ver status
```

---

**Comandos sempre à mão!** 🚀
