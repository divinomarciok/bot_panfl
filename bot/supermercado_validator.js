/**
 * Validador de Supermercados
 *
 * Valida e normaliza nomes de supermercados usando:
 * - Busca exata por nome ou alias
 * - Fuzzy matching para detectar erros de digitação
 * - Auto-cadastro de novos supermercados
 */

const fs = require('fs');
const path = require('path');
const stringSimilarity = require('string-similarity');

class SupermercadoValidator {
    constructor() {
        this.listaPath = path.join(__dirname, 'supermercados_conhecidos.json');
        this.supermercados = this.carregarLista();
    }

    /**
     * Carrega lista de supermercados do arquivo JSON
     */
    carregarLista() {
        try {
            const data = fs.readFileSync(this.listaPath, 'utf8');
            const parsed = JSON.parse(data);
            return parsed.supermercados.filter(s => s.ativo);
        } catch (error) {
            console.error('Erro ao carregar lista de supermercados:', error);
            return [];
        }
    }

    /**
     * Normaliza string para comparação
     */
    normalizar(texto) {
        return texto
            .toLowerCase()
            .trim()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, ''); // Remove acentos
    }

    /**
     * Valida e normaliza nome do supermercado
     *
     * @param {string} input - Nome digitado pelo usuário
     * @returns {Object} - { valido, nome, sugestao, novo, confianca }
     */
    validar(input) {
        if (!input || input.trim() === '') {
            return {
                valido: false,
                nome: null,
                sugestao: null,
                novo: false,
                erro: 'Nome vazio'
            };
        }

        const inputNormalizado = this.normalizar(input);

        // 1. Busca EXATA por nome principal
        for (const super_ of this.supermercados) {
            if (this.normalizar(super_.nome) === inputNormalizado) {
                return {
                    valido: true,
                    nome: super_.nome,
                    sugestao: null,
                    novo: false,
                    confianca: 1.0
                };
            }
        }

        // 2. Busca EXATA por aliases
        for (const super_ of this.supermercados) {
            for (const alias of super_.aliases) {
                if (this.normalizar(alias) === inputNormalizado) {
                    return {
                        valido: true,
                        nome: super_.nome,
                        sugestao: null,
                        novo: false,
                        confianca: 1.0,
                        matched_alias: alias
                    };
                }
            }
        }

        // 3. Busca por SIMILARIDADE (fuzzy match)
        const nomes = this.supermercados.map(s => s.nome);
        const matches = stringSimilarity.findBestMatch(input, nomes);

        // Similaridade alta (>0.7) = provável erro de digitação
        if (matches.bestMatch.rating > 0.7) {
            return {
                valido: false,
                nome: input,
                sugestao: matches.bestMatch.target,
                novo: false,
                confianca: matches.bestMatch.rating
            };
        }

        // 4. Busca por ALIASES com similaridade
        let melhorMatchAlias = null;
        let melhorRating = 0;

        for (const super_ of this.supermercados) {
            for (const alias of super_.aliases) {
                const rating = stringSimilarity.compareTwoStrings(
                    inputNormalizado,
                    this.normalizar(alias)
                );

                if (rating > melhorRating) {
                    melhorRating = rating;
                    melhorMatchAlias = super_.nome;
                }
            }
        }

        // Similaridade média com alias (>0.6)
        if (melhorRating > 0.6) {
            return {
                valido: false,
                nome: input,
                sugestao: melhorMatchAlias,
                novo: false,
                confianca: melhorRating
            };
        }

        // 5. Não encontrado = SUPERMERCADO NOVO
        return {
            valido: false,
            nome: input.trim(),
            sugestao: null,
            novo: true,
            confianca: 0
        };
    }

    /**
     * Adiciona novo supermercado à lista
     *
     * @param {string} nome - Nome do supermercado
     * @returns {boolean} - true se adicionou com sucesso
     */
    adicionar(nome) {
        try {
            // Verifica se já existe
            const validacao = this.validar(nome);
            if (validacao.valido) {
                console.log(`Supermercado "${nome}" já existe como "${validacao.nome}"`);
                return false;
            }

            // Adiciona à lista em memória
            const novoSupermercado = {
                nome: nome.trim(),
                aliases: [this.normalizar(nome)],
                ativo: true,
                adicionado_em: new Date().toISOString(),
                adicionado_automaticamente: true
            };

            this.supermercados.push(novoSupermercado);

            // Salva no arquivo
            const data = fs.readFileSync(this.listaPath, 'utf8');
            const json = JSON.parse(data);
            json.supermercados.push(novoSupermercado);
            json.ultima_atualizacao = new Date().toISOString();

            fs.writeFileSync(
                this.listaPath,
                JSON.stringify(json, null, 2),
                'utf8'
            );

            console.log(`✅ Supermercado "${nome}" adicionado à lista`);
            return true;
        } catch (error) {
            console.error('Erro ao adicionar supermercado:', error);
            return false;
        }
    }

    /**
     * Remove supermercado da lista (marca como inativo)
     *
     * @param {string} nome - Nome do supermercado
     * @returns {boolean} - true se removeu com sucesso
     */
    remover(nome) {
        try {
            const data = fs.readFileSync(this.listaPath, 'utf8');
            const json = JSON.parse(data);

            const index = json.supermercados.findIndex(s =>
                this.normalizar(s.nome) === this.normalizar(nome)
            );

            if (index === -1) {
                console.log(`Supermercado "${nome}" não encontrado`);
                return false;
            }

            // Marca como inativo ao invés de remover
            json.supermercados[index].ativo = false;
            json.supermercados[index].removido_em = new Date().toISOString();
            json.ultima_atualizacao = new Date().toISOString();

            fs.writeFileSync(
                this.listaPath,
                JSON.stringify(json, null, 2),
                'utf8'
            );

            // Recarrega lista
            this.supermercados = this.carregarLista();

            console.log(`✅ Supermercado "${nome}" marcado como inativo`);
            return true;
        } catch (error) {
            console.error('Erro ao remover supermercado:', error);
            return false;
        }
    }

    /**
     * Lista todos os supermercados ativos
     */
    listar() {
        return this.supermercados.map(s => s.nome).sort();
    }

    /**
     * Estatísticas
     */
    estatisticas() {
        return {
            total: this.supermercados.length,
            com_aliases: this.supermercados.filter(s => s.aliases.length > 1).length,
            adicionados_auto: this.supermercados.filter(s => s.adicionado_automaticamente).length
        };
    }
}

module.exports = SupermercadoValidator;
