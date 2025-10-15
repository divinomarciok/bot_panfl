/**
 * Bot WhatsApp para Processamento de Panfletos
 *
 * Este bot recebe imagens via WhatsApp e as salva na fila
 * para processamento automático pelo queue_monitor.py
 */

const { Client, LocalAuth, MessageMedia } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const SupermercadoValidator = require('./supermercado_validator');

// Configurações
const QUEUE_FOLDER = path.join(__dirname, '..', 'queue');
const WAITING_FOLDER = path.join(__dirname, '..', 'waiting');
const LOG_FOLDER = path.join(__dirname, '..', 'logs');

// Garante que as pastas existem
if (!fs.existsSync(QUEUE_FOLDER)) {
    fs.mkdirSync(QUEUE_FOLDER, { recursive: true });
}
if (!fs.existsSync(WAITING_FOLDER)) {
    fs.mkdirSync(WAITING_FOLDER, { recursive: true });
}
if (!fs.existsSync(LOG_FOLDER)) {
    fs.mkdirSync(LOG_FOLDER, { recursive: true });
}

// Inicializa validador de supermercados
const validator = new SupermercadoValidator();

// Inicializa o cliente WhatsApp
const client = new Client({
    authStrategy: new LocalAuth({
        dataPath: path.join(__dirname, '..', '.wwebjs_auth')
    }),
    puppeteer: {
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    }
});

// Estatísticas
let stats = {
    imagens_recebidas: 0,
    imagens_salvas: 0,
    erros: 0,
    inicio: new Date()
};

// Contexto de usuários (rastreamento de mensagens recentes)
const userContext = new Map();

// Configurações de contexto
const CONTEXT_TIMEOUT = 60 * 1000; // 60 segundos
const WAITING_TIMEOUT = 2 * 60 * 1000; // 2 minutos

/**
 * Estrutura de contexto do usuário:
 * {
 *   lastMessage: Date,
 *   lastText: string,
 *   waitingForSupermercado: boolean,
 *   pendingImages: Array<{filename, media}>
 * }
 */

/**
 * Loga mensagem no console e arquivo
 */
function log(message) {
    const timestamp = new Date().toISOString();
    const logMessage = `[${timestamp}] ${message}`;

    console.log(logMessage);

    // Salva no arquivo de log
    const logFile = path.join(LOG_FOLDER, 'whatsapp_bot.log');
    fs.appendFileSync(logFile, logMessage + '\n');
}

/**
 * Obtém ou cria contexto do usuário
 */
function getUserContext(userId) {
    if (!userContext.has(userId)) {
        userContext.set(userId, {
            lastMessage: new Date(),
            lastText: null,
            waitingForSupermercado: false,
            pendingImages: []
        });
    }
    return userContext.get(userId);
}

/**
 * Verifica se mensagem de texto está dentro do contexto temporal
 */
function isWithinContext(context) {
    const now = new Date();
    const elapsed = now - context.lastMessage;
    return elapsed < CONTEXT_TIMEOUT;
}

/**
 * Salva imagem na fila de processamento com metadata
 */
async function salvarImagemNaFila(media, nomeOriginal, supermercado = null) {
    try {
        const timestamp = Date.now();
        const extensao = media.mimetype.split('/')[1] || 'jpg';
        const nomeArquivo = `${timestamp}_${nomeOriginal || 'panfleto'}.${extensao}`;
        const caminhoCompleto = path.join(QUEUE_FOLDER, nomeArquivo);

        // Salva a imagem
        const buffer = Buffer.from(media.data, 'base64');
        fs.writeFileSync(caminhoCompleto, buffer);

        // Salva metadata se supermercado foi fornecido
        if (supermercado) {
            const metadataPath = path.join(QUEUE_FOLDER, `${timestamp}_${nomeOriginal || 'panfleto'}.json`);
            const metadata = {
                supermercado: supermercado,
                timestamp: new Date().toISOString(),
                origem: 'whatsapp_bot'
            };
            fs.writeFileSync(metadataPath, JSON.stringify(metadata, null, 2));
            log(`📋 Metadata salvo: ${path.basename(metadataPath)}`);
        }

        log(`✅ Imagem salva na fila: ${nomeArquivo}`);
        stats.imagens_salvas++;

        return nomeArquivo;
    } catch (error) {
        log(`❌ Erro ao salvar imagem: ${error.message}`);
        stats.erros++;
        throw error;
    }
}

/**
 * Salva imagem na pasta waiting (aguardando resposta do usuário)
 */
async function salvarImagemWaiting(media, nomeOriginal, userId) {
    try {
        const timestamp = Date.now();
        const extensao = media.mimetype.split('/')[1] || 'jpg';
        const nomeArquivo = `${userId}_${timestamp}_${nomeOriginal || 'panfleto'}.${extensao}`;
        const caminhoCompleto = path.join(WAITING_FOLDER, nomeArquivo);

        // Salva a imagem
        const buffer = Buffer.from(media.data, 'base64');
        fs.writeFileSync(caminhoCompleto, buffer);

        log(`⏳ Imagem salva em waiting: ${nomeArquivo}`);

        return { filename: nomeArquivo, path: caminhoCompleto };
    } catch (error) {
        log(`❌ Erro ao salvar imagem em waiting: ${error.message}`);
        stats.erros++;
        throw error;
    }
}

/**
 * Move imagens de waiting para queue com metadata
 */
function moverImagensParaFila(context, supermercado) {
    const imagens_processadas = [];

    for (const img of context.pendingImages) {
        try {
            const caminhoWaiting = img.path;
            const nomeArquivo = path.basename(caminhoWaiting);

            // Remove prefixo do userId
            const nomeNovo = nomeArquivo.replace(/^[^_]+_/, '');
            const caminhoQueue = path.join(QUEUE_FOLDER, nomeNovo);

            // Move imagem
            fs.renameSync(caminhoWaiting, caminhoQueue);

            // Cria metadata
            const metadataPath = path.join(QUEUE_FOLDER, nomeNovo.replace(/\.[^.]+$/, '.json'));
            const metadata = {
                supermercado: supermercado,
                timestamp: new Date().toISOString(),
                origem: 'whatsapp_bot'
            };
            fs.writeFileSync(metadataPath, JSON.stringify(metadata, null, 2));

            log(`✅ Movido para fila: ${nomeNovo} (${supermercado})`);
            imagens_processadas.push(nomeNovo);
            stats.imagens_salvas++;
        } catch (error) {
            log(`❌ Erro ao mover imagem ${img.filename}: ${error.message}`);
            stats.erros++;
        }
    }

    return imagens_processadas;
}

/**
 * Processa mensagens recebidas
 */
client.on('message', async (message) => {
    try {
        const userId = message.from;
        const context = getUserContext(userId);

        // === MODO B: USUÁRIO ENVIOU TEXTO (possível supermercado) ===
        if (!message.hasMedia && message.body && message.body.trim() !== '') {
            const textoUsuario = message.body.trim();

            // Atualiza contexto
            context.lastMessage = new Date();
            context.lastText = textoUsuario;

            // Se está aguardando resposta de supermercado (Modo A)
            if (context.waitingForSupermercado && context.pendingImages.length > 0) {
                // Verifica se é confirmação SIM/NÃO
                const textoUpper = textoUsuario.toUpperCase();
                if (textoUpper === 'SIM' || textoUpper === 'S' || textoUpper === 'YES' || textoUpper === 'Y') {
                    // Usuário confirmou a sugestão
                    if (context.lastText) {
                        await message.reply(`🔄 Processando ${context.pendingImages.length} imagem(ns)...`);

                        const processadas = moverImagensParaFila(context, context.lastText);

                        await message.reply(
                            `✅ ${processadas.length} imagem(ns) adicionada(s) à fila!\n` +
                            `🏪 Supermercado: ${context.lastText}\n` +
                            `⏱️ Aguarde o processamento.`
                        );

                        // Limpa contexto
                        context.waitingForSupermercado = false;
                        context.pendingImages = [];
                        context.lastText = null;
                        return;
                    }
                } else if (textoUpper === 'NÃO' || textoUpper === 'NAO' || textoUpper === 'N' || textoUpper === 'NO') {
                    // Usuário rejeitou a sugestão - pede para digitar novamente
                    await message.reply(
                        `Ok! Digite o nome do supermercado como você prefere:`
                    );
                    context.lastText = null; // Limpa sugestão
                    return;
                }

                // Valida o supermercado informado
                const validacao = validator.validar(textoUsuario);

                if (validacao.novo) {
                    // Supermercado novo - adiciona automaticamente
                    validator.adicionar(validacao.nome);
                    await message.reply(
                        `🆕 Supermercado novo detectado!\n\n` +
                        `📝 "${validacao.nome}" foi adicionado à lista.\n\n` +
                        `🔄 Processando ${context.pendingImages.length} imagem(ns)...`
                    );

                    // Move imagens para fila
                    const processadas = moverImagensParaFila(context, validacao.nome);

                    await message.reply(
                        `✅ ${processadas.length} imagem(ns) adicionada(s) à fila!\n` +
                        `🏪 Supermercado: ${validacao.nome}\n` +
                        `⏱️ Aguarde o processamento.`
                    );

                } else if (validacao.sugestao) {
                    // Possível erro de digitação
                    await message.reply(
                        `❓ Você quis dizer "${validacao.sugestao}"?\n\n` +
                        `Você escreveu: "${textoUsuario}"\n` +
                        `Confiança: ${(validacao.confianca * 100).toFixed(0)}%\n\n` +
                        `Envie:\n` +
                        `✅ SIM - para confirmar "${validacao.sugestao}"\n` +
                        `❌ NÃO - para usar "${validacao.nome}" mesmo assim`
                    );

                    // Mantém contexto esperando confirmação
                    context.lastText = validacao.sugestao; // Armazena sugestão
                    return;

                } else if (validacao.valido) {
                    // Supermercado válido
                    await message.reply(`🔄 Processando ${context.pendingImages.length} imagem(ns)...`);

                    const processadas = moverImagensParaFila(context, validacao.nome);

                    await message.reply(
                        `✅ ${processadas.length} imagem(ns) adicionada(s) à fila!\n` +
                        `🏪 Supermercado: ${validacao.nome}\n` +
                        `⏱️ Aguarde o processamento.`
                    );
                }

                // Limpa contexto
                context.waitingForSupermercado = false;
                context.pendingImages = [];
                context.lastText = null;

            } else {
                // Texto enviado antes de foto (pré-contexto Modo B)
                log(`💬 Contexto recebido de ${userId}: "${textoUsuario}"`);
            }

            return;
        }

        // === PROCESSAMENTO DE IMAGENS ===
        if (!message.hasMedia) {
            return;
        }

        log(`📥 Recebendo mídia de ${userId}...`);
        const media = await message.downloadMedia();

        if (!media.mimetype.startsWith('image/')) {
            await message.reply('⚠️ Por favor, envie apenas imagens de panfletos.');
            return;
        }

        stats.imagens_recebidas++;

        // Verifica se há contexto recente (Modo B - texto antes da foto)
        if (context.lastText && isWithinContext(context)) {
            const textoContexto = context.lastText;

            // Valida supermercado do contexto
            const validacao = validator.validar(textoContexto);

            if (validacao.novo) {
                // Adiciona supermercado novo
                validator.adicionar(validacao.nome);

                await message.reply(
                    `📸 Imagem recebida!\n` +
                    `🆕 Novo supermercado: ${validacao.nome}\n` +
                    `🔄 Processando...`
                );

                await salvarImagemNaFila(media, message.id, validacao.nome);

                await message.reply(
                    `✅ Imagem adicionada à fila!\n` +
                    `🏪 Supermercado: ${validacao.nome}\n` +
                    `⏱️ Aguarde o processamento.`
                );

            } else if (validacao.sugestao) {
                // Possível erro de digitação - pergunta confirmação
                await message.reply(
                    `📸 Imagem recebida!\n\n` +
                    `❓ Você quis dizer "${validacao.sugestao}"?\n` +
                    `Você escreveu: "${textoContexto}"\n` +
                    `Confiança: ${(validacao.confianca * 100).toFixed(0)}%\n\n` +
                    `Envie:\n` +
                    `✅ SIM - para confirmar "${validacao.sugestao}"\n` +
                    `❌ NÃO - para usar "${validacao.nome}"`
                );

                // Salva em waiting
                const imgWaiting = await salvarImagemWaiting(media, message.id, userId);
                context.pendingImages = [imgWaiting];
                context.waitingForSupermercado = true;
                context.lastText = validacao.sugestao; // Armazena sugestão

            } else if (validacao.valido) {
                // Supermercado válido
                await message.reply(
                    `📸 Imagem recebida!\n` +
                    `🏪 Supermercado: ${validacao.nome}\n` +
                    `🔄 Processando...`
                );

                await salvarImagemNaFila(media, message.id, validacao.nome);

                await message.reply(
                    `✅ Imagem adicionada à fila!\n` +
                    `⏱️ Aguarde o processamento.`
                );
            }

            // Limpa contexto de texto (foto já foi processada)
            context.lastText = null;

        } else {
            // === MODO A: SEM CONTEXTO - PERGUNTA AO USUÁRIO ===
            await message.reply('📸 Imagem recebida!');

            // Salva em waiting
            const imgWaiting = await salvarImagemWaiting(media, message.id, userId);
            context.pendingImages.push(imgWaiting);
            context.waitingForSupermercado = true;

            await message.reply(
                `🏪 Qual é o supermercado desta(s) imagem(ns)?\n\n` +
                `Exemplos: Assaí, Campeão, Store, Tremendão...\n\n` +
                `💡 Dica: Você pode enviar o nome do supermercado ANTES de enviar as fotos!`
            );

            // Timeout para limpar contexto se usuário não responder
            setTimeout(() => {
                if (context.waitingForSupermercado && context.pendingImages.length > 0) {
                    log(`⏰ Timeout: Limpando contexto de ${userId}`);

                    // Remove imagens de waiting
                    for (const img of context.pendingImages) {
                        try {
                            fs.unlinkSync(img.path);
                            log(`🗑️ Removida imagem em timeout: ${img.filename}`);
                        } catch (e) {
                            log(`❌ Erro ao remover imagem: ${e.message}`);
                        }
                    }

                    // Limpa contexto
                    context.waitingForSupermercado = false;
                    context.pendingImages = [];
                    context.lastText = null;
                }
            }, WAITING_TIMEOUT);
        }

    } catch (error) {
        log(`❌ Erro ao processar mensagem: ${error.message}`);
        stats.erros++;

        try {
            await message.reply('❌ Erro ao processar. Tente novamente.');
        } catch (e) {
            log(`❌ Erro ao enviar mensagem de erro: ${e.message}`);
        }
    }
});

/**
 * Gera QR Code para autenticação
 */
client.on('qr', (qr) => {
    console.log('\n' + '='.repeat(60));
    console.log('📱 ESCANEIE O QR CODE ABAIXO COM SEU WHATSAPP:');
    console.log('='.repeat(60) + '\n');
    qrcode.generate(qr, { small: true });
    console.log('\n' + '='.repeat(60));
    console.log('Aguardando escaneamento...');
    console.log('='.repeat(60) + '\n');
});

/**
 * Cliente pronto
 */
client.on('ready', () => {
    log('='.repeat(60));
    log('🤖 BOT WHATSAPP - RECEPTOR DE PANFLETOS');
    log('='.repeat(60));
    log('🟢 Bot conectado e pronto!');
    log(`📂 Salvando imagens em: ${QUEUE_FOLDER}`);
    log(`📋 Logs salvos em: ${LOG_FOLDER}`);
    log('='.repeat(60));
    log('💡 Envie imagens de panfletos e elas serão processadas automaticamente!');
    log('='.repeat(60));
});

/**
 * Autenticação bem-sucedida
 */
client.on('authenticated', () => {
    log('✅ Autenticação bem-sucedida!');
});

/**
 * Falha na autenticação
 */
client.on('auth_failure', (msg) => {
    log(`❌ Falha na autenticação: ${msg}`);
});

/**
 * Cliente desconectado
 */
client.on('disconnected', (reason) => {
    log(`🔴 Bot desconectado: ${reason}`);
});

/**
 * Exibe estatísticas a cada 5 minutos
 */
setInterval(() => {
    const uptime = Math.floor((new Date() - stats.inicio) / 1000 / 60);
    log(`\n📊 ESTATÍSTICAS (uptime: ${uptime} minutos)`);
    log(`   📥 Imagens recebidas: ${stats.imagens_recebidas}`);
    log(`   ✅ Imagens salvas: ${stats.imagens_salvas}`);
    log(`   ❌ Erros: ${stats.erros}\n`);
}, 5 * 60 * 1000);

/**
 * Tratamento de encerramento gracioso
 */
process.on('SIGINT', async () => {
    log('\n🛑 Encerrando bot...');
    await client.destroy();
    process.exit(0);
});

// Inicializa o bot
log('🚀 Iniciando bot WhatsApp...');
client.initialize();
