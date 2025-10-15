"""
Monitor de Fila para Processamento Automático de Panfletos.

Este serviço monitora a pasta queue/ e processa automaticamente
imagens de panfletos usando o app_precos_claude.
"""

import os
import sys
import time
import logging
import shutil
import json
from pathlib import Path
from datetime import datetime
from typing import Optional

# Importa o processador de panfletos (dependência externa)
try:
    from src.panfleto_processor import processar_panfleto
    from src.database import criar_conexao_do_env, PanfletoDatabase
except ImportError as e:
    print("ERRO: Não foi possível importar o processador de panfletos.")
    print("Certifique-se de que o app_precos_claude está instalado:")
    print("  cd bot-whatsapp-panfletos")
    print("  pip install -r requirements.txt")
    sys.exit(1)

from config import (
    QUEUE_FOLDER,
    PROCESSED_FOLDER,
    LOG_FOLDER,
    ALLOWED_EXTENSIONS,
    CHECK_INTERVAL,
)

# Configuração de logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
    handlers=[
        logging.FileHandler(LOG_FOLDER / "queue_monitor.log"),
        logging.StreamHandler(),
    ],
)

logger = logging.getLogger(__name__)


class QueueMonitor:
    """
    Monitor de fila que processa imagens automaticamente.
    """

    def __init__(self):
        """Inicializa o monitor."""
        self.db: Optional[PanfletoDatabase] = None
        self.processando = set()  # Imagens sendo processadas no momento

        # Cria pasta para logs JSON se não existir
        self.json_log_folder = LOG_FOLDER / "json"
        self.json_log_folder.mkdir(parents=True, exist_ok=True)

        logger.info("Monitor de fila inicializado")

    def conectar_banco(self) -> bool:
        """
        Conecta ao banco de dados.

        Returns:
            True se conectou com sucesso, False caso contrário
        """
        try:
            conn = criar_conexao_do_env()
            self.db = PanfletoDatabase(conn)
            logger.info("Conectado ao banco de dados com sucesso")
            return True
        except Exception as e:
            logger.error(f"Erro ao conectar ao banco: {e}")
            return False

    def processar_imagem(self, caminho: Path) -> bool:
        """
        Processa uma imagem de panfleto.

        Args:
            caminho: Caminho completo da imagem

        Returns:
            True se processou com sucesso, False caso contrário
        """
        nome_arquivo = caminho.name
        logger.info(f"Iniciando processamento: {nome_arquivo}")

        try:
            # Marca como processando
            self.processando.add(nome_arquivo)

            # 0. Verificar se existe metadata.json
            supermercado_manual = None
            metadata_path = caminho.with_suffix('.json')

            if metadata_path.exists():
                try:
                    with open(metadata_path, 'r', encoding='utf-8') as f:
                        metadata = json.load(f)
                        supermercado_manual = metadata.get('supermercado')

                        if supermercado_manual:
                            logger.info(f"🏪 Supermercado do metadata: {supermercado_manual}")
                except Exception as e:
                    logger.warning(f"Erro ao ler metadata: {e}")

            # 1. Processa a imagem com LLM
            logger.info(f"Chamando processador LLM para {nome_arquivo}...")
            resultado = processar_panfleto(str(caminho))

            if not resultado or "error" in resultado:
                logger.error(f"Erro no processamento LLM: {resultado.get('error', 'Desconhecido')}")
                return False

            # 1.5. Sobrescrever supermercado se fornecido no metadata
            if supermercado_manual:
                resultado['supermercado'] = supermercado_manual
                logger.info(f"✅ Supermercado aplicado: {supermercado_manual}")

            # 2. Salva JSON em arquivo de log
            timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
            json_log_file = self.json_log_folder / f"{timestamp}_{nome_arquivo}.json"
            try:
                with open(json_log_file, "w", encoding="utf-8") as f:
                    json.dump(resultado, f, ensure_ascii=False, indent=2)
                logger.info(f"📄 JSON salvo em: {json_log_file.name}")
            except Exception as e:
                logger.warning(f"Não foi possível salvar JSON em arquivo: {e}")

            # 3. Salva no banco de dados
            logger.info(f"Salvando no banco de dados: {nome_arquivo}")
            self.db.salvar_panfleto_completo(nome_arquivo, str(caminho), resultado)

            # 4. Move para pasta de processados
            timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
            novo_nome = f"{timestamp}_{nome_arquivo}"
            destino = PROCESSED_FOLDER / novo_nome

            shutil.move(str(caminho), str(destino))

            # 4.5. Move metadata.json se existir
            if metadata_path.exists():
                metadata_destino = PROCESSED_FOLDER / f"{timestamp}_{metadata_path.name}"
                shutil.move(str(metadata_path), str(metadata_destino))
                logger.info(f"📋 Metadata movido: {metadata_path.name} → {metadata_destino.name}")

            logger.info(f"✅ Processado com sucesso: {nome_arquivo} → {novo_nome}")

            # Resumo
            total_produtos = len(resultado.get("produtos", []))
            logger.info(f"   📦 Produtos encontrados: {total_produtos}")

            return True

        except Exception as e:
            logger.error(f"❌ Erro ao processar {nome_arquivo}: {e}", exc_info=True)
            return False

        finally:
            # Remove da lista de processamento
            self.processando.discard(nome_arquivo)

    def verificar_fila(self):
        """Verifica a fila e processa novas imagens."""
        try:
            # Lista arquivos na fila
            arquivos = [
                f
                for f in QUEUE_FOLDER.iterdir()
                if f.is_file()
                and f.suffix.lower() in ALLOWED_EXTENSIONS
                and f.name not in self.processando
            ]

            if not arquivos:
                return

            logger.info(f"📥 {len(arquivos)} imagem(ns) na fila")

            for arquivo in arquivos:
                self.processar_imagem(arquivo)

        except Exception as e:
            logger.error(f"Erro ao verificar fila: {e}", exc_info=True)

    def iniciar(self):
        """Inicia o monitoramento contínuo da fila."""
        logger.info("=" * 60)
        logger.info("🤖 BOT WHATSAPP - PROCESSADOR DE PANFLETOS")
        logger.info("=" * 60)
        logger.info(f"📂 Monitorando: {QUEUE_FOLDER}")
        logger.info(f"✅ Processados: {PROCESSED_FOLDER}")
        logger.info(f"⏱️  Intervalo: {CHECK_INTERVAL}s")
        logger.info("=" * 60)

        # Conecta ao banco
        if not self.conectar_banco():
            logger.error("Não foi possível conectar ao banco. Encerrando...")
            sys.exit(1)

        logger.info("🟢 Monitor ativo! Aguardando imagens...")

        try:
            while True:
                self.verificar_fila()
                time.sleep(CHECK_INTERVAL)

        except KeyboardInterrupt:
            logger.info("\n🛑 Monitor interrompido pelo usuário")
        except Exception as e:
            logger.error(f"Erro crítico no monitor: {e}", exc_info=True)
        finally:
            if self.db:
                self.db.fechar()
            logger.info("Monitor encerrado")


def main():
    """Função principal."""
    monitor = QueueMonitor()
    monitor.iniciar()


if __name__ == "__main__":
    main()
