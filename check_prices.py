#!/usr/bin/env python3
"""Script para verificar os preços salvos no banco de dados."""

import os
import sys
import psycopg2
from dotenv import load_dotenv

# Carrega variáveis de ambiente do .env
load_dotenv()

try:
    # Conecta ao banco usando psycopg2 direto
    conn = psycopg2.connect(
        host=os.getenv('DB_HOST'),
        database=os.getenv('DB_NAME'),
        user=os.getenv('DB_USER'),
        password=os.getenv('DB_PASS'),
        port=os.getenv('DB_PORT', 5432)
    )
    cursor = conn.cursor()

    # Primeiro, listar tabelas
    cursor.execute("""
        SELECT table_name
        FROM information_schema.tables
        WHERE table_schema = 'public'
        ORDER BY table_name
    """)

    tabelas = [row[0] for row in cursor.fetchall()]
    print(f"\n📋 Tabelas no banco: {', '.join(tabelas)}\n")

    # Ver estrutura da tabela precos_panfleto
    cursor.execute("""
        SELECT column_name, data_type
        FROM information_schema.columns
        WHERE table_name = 'precos_panfleto'
        ORDER BY ordinal_position
    """)
    print("Colunas da tabela precos_panfleto:")
    for col in cursor.fetchall():
        print(f"  - {col[0]} ({col[1]})")
    print()

    # Buscar últimos produtos com preços
    cursor.execute('''
        SELECT pt.id, pt.nome, pt.marca, pp.preco, pp.created_at::date
        FROM produtos_tabela pt
        JOIN precos_panfleto pp ON pt.id = pp.produto_id
        ORDER BY pp.created_at DESC
        LIMIT 15
    ''')

    print('\n📊 ÚLTIMOS 15 PRODUTOS COM PREÇOS:\n')
    print(f"{'ID':<5} {'Produto':<40} {'Marca':<20} {'Preço':<12} {'Data'}")
    print('-' * 100)

    total = 0
    for row in cursor.fetchall():
        pid, nome, marca, preco, data = row
        marca = marca or 'N/A'
        print(f"{pid:<5} {nome[:40]:<40} {marca[:20]:<20} R$ {preco:>8.2f}  {data}")
        total += 1

    print('-' * 100)
    print(f"Total: {total} produtos\n")

    # Estatísticas gerais
    cursor.execute('SELECT COUNT(*) FROM produtos_tabela')
    total_produtos = cursor.fetchone()[0]

    cursor.execute('SELECT COUNT(*) FROM precos_panfleto')
    total_precos = cursor.fetchone()[0]

    cursor.execute('SELECT COUNT(DISTINCT produto_id) FROM precos_panfleto')
    produtos_com_preco = cursor.fetchone()[0]

    print(f"📈 ESTATÍSTICAS DO BANCO:")
    print(f"   • Total de produtos cadastrados: {total_produtos}")
    print(f"   • Total de registros de preço: {total_precos}")
    print(f"   • Produtos com pelo menos 1 preço: {produtos_com_preco}\n")

    cursor.close()
    conn.close()

except Exception as e:
    print(f"❌ Erro ao consultar banco: {e}")
    sys.exit(1)
