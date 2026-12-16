/* Camada de dados do módulo Financeiro (DEMONSTRAÇÃO).
   Tudo fica no localStorage deste navegador; quando existir backend, só este arquivo muda. */

const CHAVE_COBRANCAS = 'financeiroCobrancas';
const CHAVE_TAXAS = 'financeiroTaxas';

/* Valores e tipos de exemplo: a lista real vem da lei municipal / Secretaria de Finanças. */
export const TAXAS_PADRAO = [
    { id: 'sepultamento', nome: 'Sepultamento', periodicidade: 'Única', valor: 120, ativa: true },
    { id: 'concessao', nome: 'Concessão de uso (temporária, 3 anos)', periodicidade: 'A cada 3 anos', valor: 350, ativa: true },
    { id: 'renovacao', nome: 'Renovação da concessão', periodicidade: 'A cada 3 anos', valor: 250, ativa: true },
    { id: 'exumacao', nome: 'Exumação / translado de restos', periodicidade: 'Única', valor: 180, ativa: true },
    { id: 'conservacao', nome: 'Conservação e limpeza', periodicidade: 'Anual', valor: 60, ativa: true },
    { id: 'transferencia', nome: 'Transferência de titularidade', periodicidade: 'Única', valor: 90, ativa: true },
    { id: 'obra', nome: 'Licença para obra ou lápide', periodicidade: 'Única', valor: 140, ativa: true },
];

export const hojeISO = () => {
    const agora = new Date();
    return new Date(agora.getTime() - agora.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

export const somarDias = (iso, dias) => {
    const [ano, mes, dia] = iso.split('-').map(Number);
    const data = new Date(ano, mes - 1, dia + dias);
    return new Date(data.getTime() - data.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

export const novoId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

function gerarCobrancasExemplo() {
    const hoje = hojeISO();
    const nomeDaTaxa = (id) => TAXAS_PADRAO.find((taxa) => taxa.id === id);
    const base = [
        ['Ana Paula Ferreira', '123.456.789-00', 'Quadra A · Lote 12', 'Francisco Andrade', 'sepultamento', -45, 'paga', -44, 'Pix'],
        ['Carlos Eduardo Lima', '234.567.890-11', 'Quadra A · Lote 48', 'Maria Lima', 'concessao', -40, 'vencida'],
        ['Josefa Maria Andrade', '345.678.901-22', 'Quadra B · Lote 5', 'José Andrade', 'conservacao', -12, 'vencida'],
        ['Roberto Nunes', '456.789.012-33', 'Quadra A · Lote 200', 'Antônia Nunes', 'renovacao', 6, 'pendente'],
        ['Luciana Barros', '567.890.123-44', 'Quadra C · Lote 31', 'Pedro Barros', 'sepultamento', 14, 'pendente'],
        ['Antônio Carlos Dias', '678.901.234-55', 'Quadra A · Lote 77', 'Raimunda Dias', 'conservacao', -20, 'paga', -18, 'Guia bancária (DAM/boleto)'],
        ['Marlene Souza', '789.012.345-66', 'Quadra B · Lote 19', 'João Souza', 'transferencia', 21, 'pendente'],
        ['Paulo Henrique Gomes', '890.123.456-77', 'Quadra A · Lote 150', 'Severina Gomes', 'obra', -8, 'paga', -8, 'Dinheiro'],
        ['Francisca Oliveira', '901.234.567-88', 'Quadra D · Lote 3', 'Manoel Oliveira', 'sepultamento', -30, 'isenta'],
        ['Edivaldo Ramos', '012.345.678-99', 'Quadra A · Lote 96', 'Terezinha Ramos', 'exumacao', 30, 'pendente'],
        ['Cláudia Pereira', '111.222.333-44', 'Quadra C · Lote 8', 'Joaquim Pereira', 'conservacao', -3, 'paga', -2, 'Pix'],
        ['Valdemar Costa', '222.333.444-55', 'Quadra B · Lote 44', 'Ivone Costa', 'concessao', 9, 'pendente'],
        ['Sandra Medeiros', '333.444.555-66', 'Quadra A · Lote 61', 'Geraldo Medeiros', 'obra', -25, 'cancelada'],
        ['Jorge Luiz Araújo', '444.555.666-77', 'Quadra D · Lote 17', 'Lourdes Araújo', 'conservacao', -60, 'vencida'],
    ];

    return base.map(([titular, cpf, localizacao, falecido, tipoId, diasVenc, situacao, diasPag, forma], indice) => {
        const taxa = nomeDaTaxa(tipoId);
        const status = situacao === 'vencida' ? 'pendente' : situacao;
        return {
            id: `exemplo-${indice + 1}`,
            numero: indice + 1,
            titular,
            cpf,
            localizacao,
            falecido,
            tipoId,
            tipoNome: taxa.nome,
            valor: taxa.valor,
            emissao: somarDias(hoje, diasVenc - 30),
            vencimento: somarDias(hoje, diasVenc),
            status,
            pagamento: status === 'paga' ? { data: somarDias(hoje, diasPag), forma, comprovante: '' } : null,
            motivoIsencao: status === 'isenta' ? 'Família de baixa renda (comprovada)' : '',
            obs: '',
        };
    });
}

function ler(chave) {
    try {
        const valor = JSON.parse(localStorage.getItem(chave));
        return Array.isArray(valor) ? valor : null;
    } catch {
        return null;
    }
}

function gravar(chave, valor) {
    try {
        localStorage.setItem(chave, JSON.stringify(valor));
    } catch {
        /* sem espaço ou bloqueado: a demonstração segue só em memória */
    }
}

export function carregarTaxas() {
    return ler(CHAVE_TAXAS) || TAXAS_PADRAO.map((taxa) => ({ ...taxa }));
}

export function carregarCobrancas() {
    const salvas = ler(CHAVE_COBRANCAS);
    if (salvas) return salvas;
    const exemplo = gerarCobrancasExemplo();
    gravar(CHAVE_COBRANCAS, exemplo);
    return exemplo;
}

export const salvarTaxas = (lista) => gravar(CHAVE_TAXAS, lista);
export const salvarCobrancas = (lista) => gravar(CHAVE_COBRANCAS, lista);

export function restaurarExemplos() {
    const taxas = TAXAS_PADRAO.map((taxa) => ({ ...taxa }));
    const cobrancas = gerarCobrancasExemplo();
    gravar(CHAVE_TAXAS, taxas);
    gravar(CHAVE_COBRANCAS, cobrancas);
    return { taxas, cobrancas };
}