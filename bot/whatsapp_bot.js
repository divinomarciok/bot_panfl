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

// Configurações
const QUEUE_FOLDER = path.join(__dirname, '..', 'queue');
const LOG_FOLDER = path.join(__dirname, '..', 'logs');

// Garante que as pastas existem
if (!fs.existsSync(QUEUE_FOLDER)) {
    fs.mkdirSync(QUEUE_FOLDER, { recursive: true });
}
if (!fs.existsSync(LOG_FOLDER)) {
    fs.mkdirSync(LOG_FOLDER, { recursive: true });
}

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
 * Salva imagem na fila de processamento
 */
async function salvarImagemNaFila(media, nomeOriginal) {
    try {
        const timestamp = Date.now();
        const extensao = media.mimetype.split('/')[1] || 'jpg';
        const nomeArquivo = `${timestamp}_${nomeOriginal || 'panfleto'}.${extensao}`;
        const caminhoCompleto = path.join(QUEUE_FOLDER, nomeArquivo);

        // Salva a imagem
        const buffer = Buffer.from(media.data, 'base64');
        fs.writeFileSync(caminhoCompleto, buffer);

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
 * Processa mensagens recebidas
 */
client.on('message', async (message) => {
    try {
        // Verifica se a mensagem tem mídia
        if (!message.hasMedia) {
            return;
        }

        // Baixa a mídia
        log(`📥 Recebendo mídia de ${message.from}...`);
        const media = await message.downloadMedia();

        // Verifica se é imagem
        if (!media.mimetype.startsWith('image/')) {
            await message.reply('⚠️ Por favor, envie apenas imagens de panfletos.');
            return;
        }

        stats.imagens_recebidas++;

        // Envia mensagem de confirmação
        await message.reply('📸 Imagem recebida! Processando...');

        // Salva na fila
        const nomeArquivo = await salvarImagemNaFila(media, message.id);

        // Confirma que foi adicionada à fila
        await message.reply(
            `✅ Imagem adicionada à fila de processamento!\n\n` +
            `📂 Arquivo: ${nomeArquivo}\n` +
            `⏱️ Aguarde alguns segundos para o processamento.\n\n` +
            `Você receberá uma notificação quando terminar.`
        );

    } catch (error) {
        log(`❌ Erro ao processar mensagem: ${error.message}`);
        stats.erros++;

        try {
            await message.reply('❌ Erro ao processar imagem. Tente novamente.');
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
