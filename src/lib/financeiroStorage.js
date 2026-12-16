/* Camada de dados do módulo Financeiro (demonstração).
   As cobranças ficam no localStorage deste navegador. */

const CHAVE_COBRANCAS = 'financeiroCobrancas';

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

function ler() {
    try {
        const valor = JSON.parse(localStorage.getItem(CHAVE_COBRANCAS));
        return Array.isArray(valor) ? valor : null;
    } catch {
        return null;
    }
}

function gravar(valor) {
    try {
        localStorage.setItem(CHAVE_COBRANCAS, JSON.stringify(valor));
    } catch {
        /* sem espaço ou bloqueado: a demonstração segue só em memória */
    }
}

export function carregarCobrancas() {
    const salvas = ler();
    if (!salvas) return [];

    const cobrancasReais = salvas.filter(
        (cobranca) => !String(cobranca?.id ?? '').startsWith('exemplo-'),
    );

    if (cobrancasReais.length !== salvas.length) {
        gravar(cobrancasReais);
    }

    return cobrancasReais;
}

export const salvarCobrancas = (lista) => gravar(lista);
