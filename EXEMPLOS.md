# 📚 Exemplos de Uso - Bot WhatsApp Panfletos

## 🎯 Cenários de Uso

### 1. Uso Básico - Processar um Panfleto

**WhatsApp:**
```
Usuário: [Envia foto de panfleto]
Bot: 📸 Imagem recebida! Processando...
Bot: ✅ Imagem adicionada à fila de processamento!
     📂 Arquivo: 1710344521_panfleto.jpg
     ⏱️ Aguarde alguns segundos para o processamento.
```

**Terminal - Monitor:**
```
2025-10-14 14:30:21 - bot.queue_monitor - INFO - 📥 1 imagem(ns) na fila
2025-10-14 14:30:21 - bot.queue_monitor - INFO - Iniciando processamento: 1710344521_panfleto.jpg
2025-10-14 14:30:21 - bot.queue_monitor - INFO - Chamando processador LLM...
2025-10-14 14:30:35 - src.panfleto_processor - INFO - ✅ Processamento concluído
2025-10-14 14:30:35 - bot.queue_monitor - INFO - Salvando no banco de dados...
2025-10-14 14:30:36 - bot.queue_monitor - INFO - ✅ Processado com sucesso
2025-10-14 14:30:36 - bot.queue_monitor - INFO -    📦 Produtos encontrados: 23
```

---

### 2. Múltiplas Imagens Sequenciais

**WhatsApp:**
```
Usuário: [Envia 3 fotos seguidas]

Bot: 📸 Imagem recebida! Processando...
Bot: ✅ Imagem adicionada à fila!

Bot: 📸 Imagem recebida! Processando...
Bot: ✅ Imagem adicionada à fila!

Bot: 📸 Imagem recebida! Processando...
Bot: ✅ Imagem adicionada à fila!
```

**Terminal - Monitor:**
```
2025-10-14 14:35:10 - INFO - 📥 3 imagem(ns) na fila
2025-10-14 14:35:10 - INFO - Iniciando processamento: 1710344710_panfleto1.jpg
2025-10-14 14:35:25 - INFO - ✅ Processado com sucesso (18 produtos)
2025-10-14 14:35:25 - INFO - Iniciando processamento: 1710344712_panfleto2.jpg
2025-10-14 14:35:40 - INFO - ✅ Processado com sucesso (25 produtos)
2025-10-14 14:35:40 - INFO - Iniciando processamento: 1710344715_panfleto3.jpg
2025-10-14 14:35:52 - INFO - ✅ Processado com sucesso (12 produtos)
```

---

### 3. Erro - Arquivo Não é Imagem

**WhatsApp:**
```
Usuário: [Envia PDF ou documento]

Bot: ⚠️ Por favor, envie apenas imagens de panfletos.
```

---

### 4. Testando Localmente (Sem WhatsApp)

Você pode testar o processador colocando imagens diretamente na pasta `queue/`:

```bash
# Terminal 1 - Inicia apenas o monitor
cd bot-whatsapp-panfletos
source venv/bin/activate
python bot/queue_monitor.py
```

```bash
# Terminal 2 - Adiciona imagem de teste
cd bot-whatsapp-panfletos
cp ../app_precos_claude/panfletos/teste.jpg queue/

# O monitor detectará automaticamente e processará
```

**Saída esperada:**
```
2025-10-14 14:40:05 - INFO - 📥 1 imagem(ns) na fila
2025-10-14 14:40:05 - INFO - Iniciando processamento: teste.jpg
2025-10-14 14:40:05 - INFO - Chamando processador LLM para teste.jpg...
2025-10-14 14:40:20 - INFO - Salvando no banco de dados: teste.jpg
2025-10-14 14:40:21 - INFO - ✅ Processado com sucesso: teste.jpg → 20251014_144021_teste.jpg
2025-10-14 14:40:21 - INFO -    📦 Produtos encontrados: 15
```

---

### 5. Monitorando Logs em Tempo Real

**Terminal 1 - Logs do Bot WhatsApp:**
```bash
tail -f logs/whatsapp_bot.log
```

**Terminal 2 - Logs do Monitor:**
```bash
tail -f logs/queue_monitor.log
```

**Terminal 3 - Ver Fila:**
```bash
watch -n 2 'ls -lh queue/ | tail -10'
```

---

### 6. Verificando Produtos no Banco

```bash
# Conecta ao PostgreSQL
psql -U user -d databasev1

# Lista últimos produtos processados
SELECT
    p.nome,
    p.preco_original,
    c.nome_categoria,
    i.caminho_imagem,
    i.data_processamento
FROM produtos_tabela p
JOIN categorias c ON p.categoria_id = c.id
JOIN precos_panfleto pp ON p.id = pp.produto_id
JOIN imagens_processadas i ON pp.imagem_id = i.id
ORDER BY i.data_processamento DESC
LIMIT 10;
```

---

### 7. Processamento em Batch (Múltiplas Imagens)

```bash
# Copia várias imagens para a fila
cd bot-whatsapp-panfletos
cp ../app_precos_claude/panfletos/*.jpg queue/

# O monitor processa todas automaticamente (até MAX_CONCURRENT simultâneas)
```

---

### 8. Estatísticas do Bot

O bot exibe estatísticas automaticamente a cada 5 minutos:

```
[2025-10-14 15:00:00]
📊 ESTATÍSTICAS (uptime: 120 minutos)
   📥 Imagens recebidas: 45
   ✅ Imagens salvas: 45
   ❌ Erros: 2
```

---

### 9. Limpeza de Arquivos Processados

```bash
# Ver quantas imagens foram processadas
ls -1 processed/ | wc -l

# Mover processadas para backup
mkdir -p backup/$(date +%Y%m%d)
mv processed/* backup/$(date +%Y%m%d)/

# Ou deletar antigas (mais de 30 dias)
find processed/ -type f -mtime +30 -delete
```

---

### 10. Reiniciar Bot do Zero

```bash
# Para os processos
# (Ctrl+C em ambos os terminais)

# Remove sessão WhatsApp (força novo QR Code)
rm -rf .wwebjs_auth/

# Limpa fila
rm -f queue/*

# Reinicia
./start.sh
```

---

## 🔧 Configurações Avançadas

### Alterar Intervalo de Verificação

**Arquivo:** `.env`

```bash
# Verifica a fila a cada 3 segundos (padrão: 5)
CHECK_INTERVAL=3
```

### Processar Mais Imagens Simultâneas

**Arquivo:** `.env`

```bash
# Processa até 5 imagens ao mesmo tempo (padrão: 3)
MAX_CONCURRENT=5
```

**Atenção:** Mais processamentos simultâneos = mais uso de API LLM

---

## 📊 Integração com Dashboard (Futuro)

Exemplo de como criar um dashboard simples:

```python
# dashboard.py (exemplo futuro)
from src.database import criar_conexao_do_env

db = criar_conexao_do_env()

# Total de produtos
total = db.cursor.execute("SELECT COUNT(*) FROM produtos_tabela").fetchone()[0]
print(f"Total de produtos: {total}")

# Produtos por categoria
cursor = db.cursor.execute("""
    SELECT c.nome_categoria, COUNT(*) as total
    FROM produtos_tabela p
    JOIN categorias c ON p.categoria_id = c.id
    GROUP BY c.nome_categoria
    ORDER BY total DESC
""")

print("\nProdutos por categoria:")
for row in cursor:
    print(f"  {row[0]}: {row[1]}")
```

---

## 🎓 Boas Práticas

1. **Mantenha ambos os processos rodando** (bot + monitor)
2. **Monitore os logs** regularmente para detectar problemas
3. **Faça backup do banco** periodicamente
4. **Limpe arquivos antigos** em processed/
5. **Respeite rate limits** das APIs LLM
6. **Teste localmente** antes de usar em produção

---

## 🚨 Troubleshooting por Cenário

### Bot conecta mas não recebe mensagens
- Verifique se o WhatsApp no celular está online
- Reconecte escaneando novo QR Code

### Imagens ficam paradas na fila
- Verifique se o monitor está rodando
- Verifique conexão com banco de dados
- Veja logs: `tail -f logs/queue_monitor.log`

### Erro 429 (Rate Limit) da API
- Reduza MAX_CONCURRENT no .env
- Aumente CHECK_INTERVAL no .env
- Aguarde alguns minutos antes de processar mais

### Banco de dados não conecta
- Verifique .env do app_precos_claude
- Teste conexão: `cd ../app_precos_claude && python scripts/test_connection.py`

---

**Pronto para automatizar seu processamento de panfletos!** 🚀
