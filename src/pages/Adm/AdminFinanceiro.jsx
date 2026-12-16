import { useEffect, useMemo, useRef, useState } from 'react';
import {
    Ban, Check, Copy, Download, Edit, FileText, Info, MoreVertical, Plus, RotateCcw, Search, Trash2, X,
} from 'lucide-react';
import AdminSidebar from './AdminSidebar';
import {
    carregarCobrancas, carregarTaxas, hojeISO, novoId, restaurarExemplos, salvarCobrancas, salvarTaxas, somarDias,
} from '../../lib/financeiroStorage';
import styles from './AdminFinanceiro.module.css';

/* ---------- utilidades ---------- */
const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const dataBR = (iso) => (iso ? iso.split('-').reverse().join('/') : '—');

const mascararCpf = (valor) => {
    const d = valor.replace(/\D/g, '').slice(0, 11);
    if (d.length <= 3) return d;
    if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
    if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
    return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
};

const ROTULO = { pendente: 'Pendente', vencida: 'Vencida', paga: 'Paga', isenta: 'Isenta', cancelada: 'Cancelada' };
const ORDEM = { vencida: 0, pendente: 1, paga: 2, isenta: 3, cancelada: 4 };
const FORMAS = ['Pix', 'Dinheiro', 'Guia bancária (DAM/boleto)', 'Transferência'];
const MOTIVOS_ISENCAO = [
    'Família de baixa renda (comprovada)',
    'Figura histórica / interesse público',
    'Determinação legal',
    'Outro motivo',
];
const FILTROS = [
    ['todas', 'Todas'], ['pendente', 'Pendentes'], ['vencida', 'Vencidas'],
    ['paga', 'Pagas'], ['isenta', 'Isentas'], ['cancelada', 'Canceladas'],
];

const situacaoDe = (cobranca, hoje) => (
    cobranca.status === 'pendente' && cobranca.vencimento < hoje ? 'vencida' : cobranca.status
);

const baixarArquivo = (conteudo, nome, tipo) => {
    const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
    const link = document.createElement('a');
    link.href = url;
    link.download = nome;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/* ---------- janela genérica ---------- */
function Modal({ titulo, onClose, children, largura = 520 }) {
    useEffect(() => {
        const aoTeclar = (evento) => { if (evento.key === 'Escape') onClose(); };
        document.addEventListener('keydown', aoTeclar);
        return () => document.removeEventListener('keydown', aoTeclar);
    }, [onClose]);

    useEffect(() => {
        const bodyOverflow = document.body.style.overflow;
        const bodyPaddingRight = document.body.style.paddingRight;
        const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;

        document.body.style.overflow = 'hidden';
        if (scrollbarWidth > 0) {
            document.body.style.paddingRight = `${scrollbarWidth}px`;
        }

        return () => {
            document.body.style.overflow = bodyOverflow;
            document.body.style.paddingRight = bodyPaddingRight;
        };
    }, []);

    return (
        <div className={styles.overlay} onMouseDown={onClose}>
            <div
                className={styles.modal}
                style={{ maxWidth: largura }}
                role="dialog"
                aria-modal="true"
                aria-label={titulo}
                onMouseDown={(evento) => evento.stopPropagation()}
            >
                <header className={styles.modalHeader}>
                    <h2>{titulo}</h2>
                    <button type="button" className={styles.iconBtn} onClick={onClose} aria-label="Fechar"><X size={20} /></button>
                </header>
                {children}
            </div>
        </div>
    );
}

/* ---------- formulário de cobrança ---------- */
function FormCobranca({ taxas, inicial, hoje, onSalvar, onCancelar }) {
    const taxasAtivas = taxas.filter((taxa) => taxa.ativa || taxa.id === inicial?.tipoId);
    const primeira = taxasAtivas[0];
    const [campos, setCampos] = useState(() => ({
        titular: inicial?.titular || '',
        cpf: inicial?.cpf || '',
        localizacao: inicial?.localizacao || '',
        falecido: inicial?.falecido || '',
        tipoId: inicial?.tipoId || primeira?.id || '',
        valor: String(inicial?.valor ?? primeira?.valor ?? ''),
        vencimento: inicial?.vencimento || somarDias(hoje, 30),
        status: inicial?.status || 'pendente',
        obs: inicial?.obs || '',
    }));
    const [erro, setErro] = useState('');

    const alterar = (nome) => (evento) => setCampos((atual) => ({ ...atual, [nome]: evento.target.value }));

    const trocarTipo = (evento) => {
        const taxa = taxas.find((item) => item.id === evento.target.value);
        setCampos((atual) => ({ ...atual, tipoId: evento.target.value, valor: String(taxa?.valor ?? '') }));
    };

    const enviar = (evento) => {
        evento.preventDefault();
        const valor = Number(campos.valor);
        if (!campos.titular.trim()) return setErro('Informe o nome do titular ou responsável.');
        if (!campos.tipoId) return setErro('Escolha o tipo de taxa.');
        if (!(valor > 0)) return setErro('Informe um valor maior que zero.');
        if (!campos.vencimento) return setErro('Informe a data de vencimento.');
        const taxa = taxas.find((item) => item.id === campos.tipoId);
        return onSalvar({
            titular: campos.titular.trim(),
            cpf: campos.cpf,
            localizacao: campos.localizacao.trim(),
            falecido: campos.falecido.trim(),
            tipoId: campos.tipoId,
            tipoNome: taxa?.nome || inicial?.tipoNome || '',
            valor,
            vencimento: campos.vencimento,
            status: campos.status,
            obs: campos.obs.trim(),
        });
    };

    return (
        <form onSubmit={enviar} className={styles.form}>
            <h3 className={styles.sectionTitle}><span>1.</span> Titular e localização</h3>
            <div className={styles.formGrid}>
                <label className={styles.full}>Titular / responsável *
                    <input value={campos.titular} onChange={alterar('titular')} placeholder="Nome completo" autoFocus />
                </label>
                <label>CPF
                    <input value={campos.cpf} onChange={(e) => setCampos((a) => ({ ...a, cpf: mascararCpf(e.target.value) }))} placeholder="000.000.000-00" inputMode="numeric" />
                </label>
                <label>Quadra e lote
                    <input value={campos.localizacao} onChange={alterar('localizacao')} placeholder="Quadra A · Lote 12" />
                </label>
                <label className={styles.full}>Falecido(a) relacionado(a)
                    <input value={campos.falecido} onChange={alterar('falecido')} placeholder="Opcional" />
                </label>
            </div>
            <h3 className={styles.sectionTitle}><span>2.</span> Taxa e vencimento</h3>
            <div className={styles.formGrid}>
                <label className={styles.full}>Tipo de taxa *
                    <select value={campos.tipoId} onChange={trocarTipo}>
                        {taxasAtivas.map((taxa) => <option key={taxa.id} value={taxa.id}>{taxa.nome}</option>)}
                    </select>
                </label>
                <label>Valor (R$) *
                    <input type="number" min="0" step="0.01" value={campos.valor} onChange={alterar('valor')} />
                </label>
                <label>Vencimento *
                    <input type="date" value={campos.vencimento} onChange={alterar('vencimento')} />
                </label>
                {!inicial && (
                    <label>Situação
                        <select value={campos.status} onChange={alterar('status')}>
                            <option value="pendente">Pendente</option>
                            <option value="paga">Paga</option>
                            <option value="isenta">Isenta</option>
                            <option value="cancelada">Cancelada</option>
                        </select>
                    </label>
                )}
                <label className={styles.full}>Observações
                    <textarea rows="2" value={campos.obs} onChange={alterar('obs')} />
                </label>
            </div>
            {erro && <p className={styles.erro} role="alert">{erro}</p>}
            <footer className={styles.modalFooter}>
                <button type="button" className={styles.btnGhost} onClick={onCancelar}>Cancelar</button>
                <button type="submit" className={styles.btnPrimary}>{inicial ? 'Salvar alterações' : 'Criar cobrança'}</button>
            </footer>
        </form>
    );
}

function FormPagamento({ cobranca, hoje, onConfirmar, onCancelar }) {
    const [data, setData] = useState(hoje);
    const [forma, setForma] = useState(FORMAS[0]);
    const [comprovante, setComprovante] = useState('');

    return (
        <form
            className={styles.form}
            onSubmit={(evento) => { evento.preventDefault(); onConfirmar({ data, forma, comprovante: comprovante.trim() }); }}
        >
            <p className={styles.resumoModal}>{cobranca.tipoNome} · <strong>{moeda.format(cobranca.valor)}</strong><br />{cobranca.titular}</p>
            <h3 className={styles.sectionTitle}><span>1.</span> Dados do pagamento</h3>
            <div className={styles.formGrid}>
                <label>Data do pagamento
                    <input type="date" value={data} max={hoje} onChange={(e) => setData(e.target.value)} required />
                </label>
                <label>Forma de pagamento
                    <select value={forma} onChange={(e) => setForma(e.target.value)}>
                        {FORMAS.map((item) => <option key={item}>{item}</option>)}
                    </select>
                </label>
                <label className={styles.full}>Nº do comprovante (opcional)
                    <input value={comprovante} onChange={(e) => setComprovante(e.target.value)} />
                </label>
            </div>
            <footer className={styles.modalFooter}>
                <button type="button" className={styles.btnGhost} onClick={onCancelar}>Cancelar</button>
                <button type="submit" className={styles.btnPrimary}><Check size={17} /> Confirmar pagamento</button>
            </footer>
        </form>
    );
}

function FormIsencao({ cobranca, onConfirmar, onCancelar }) {
    const [motivo, setMotivo] = useState(MOTIVOS_ISENCAO[0]);
    const [detalhe, setDetalhe] = useState('');

    return (
        <form
            className={styles.form}
            onSubmit={(evento) => {
                evento.preventDefault();
                onConfirmar(detalhe.trim() ? `${motivo}: ${detalhe.trim()}` : motivo);
            }}
        >
            <p className={styles.resumoModal}>{cobranca.tipoNome} · <strong>{moeda.format(cobranca.valor)}</strong><br />{cobranca.titular}</p>
            <h3 className={styles.sectionTitle}><span>1.</span> Motivo</h3>
            <div className={styles.formGrid}>
                <label className={styles.full}>Motivo da isenção
                    <select value={motivo} onChange={(e) => setMotivo(e.target.value)}>
                        {MOTIVOS_ISENCAO.map((item) => <option key={item}>{item}</option>)}
                    </select>
                </label>
                <label className={styles.full}>Detalhes (nº do processo, laudo...)
                    <textarea rows="2" value={detalhe} onChange={(e) => setDetalhe(e.target.value)} />
                </label>
            </div>
            <footer className={styles.modalFooter}>
                <button type="button" className={styles.btnGhost} onClick={onCancelar}>Cancelar</button>
                <button type="submit" className={styles.btnPrimary}>Registrar isenção</button>
            </footer>
        </form>
    );
}

/* ---------- dados completos da cobrança ---------- */
function DetalhesCobranca({ cobranca, situacao, onEditar, onReceber, onFechar }) {
    const aberta = situacao === 'pendente' || situacao === 'vencida';
    const linhas = [
        ['Titular / responsável', cobranca.titular],
        ['CPF', cobranca.cpf || '—'],
        ['Quadra e lote', cobranca.localizacao || '—'],
        ['Falecido(a)', cobranca.falecido || '—'],
    ];
    const cobrancaLinhas = [
        ['Nº da cobrança', String(cobranca.numero).padStart(4, '0')],
        ['Tipo de taxa', cobranca.tipoNome],
        ['Valor', moeda.format(cobranca.valor)],
        ['Emissão', dataBR(cobranca.emissao)],
        ['Vencimento', dataBR(cobranca.vencimento)],
        ['Situação', ROTULO[situacao]],
    ];
    const Bloco = ({ itens }) => (
        <dl className={styles.dadosGrid}>
            {itens.map(([rotulo, valor]) => (
                <div key={rotulo}><dt>{rotulo}</dt><dd>{valor}</dd></div>
            ))}
        </dl>
    );

    return (
        <>
            <div className={styles.form}>
                <h3 className={styles.sectionTitle}><span>1.</span> Titular e localização</h3>
                <Bloco itens={linhas} />
                <h3 className={styles.sectionTitle}><span>2.</span> Cobrança</h3>
                <Bloco itens={cobrancaLinhas} />
                {cobranca.pagamento && (
                    <>
                        <h3 className={styles.sectionTitle}><span>3.</span> Pagamento</h3>
                        <Bloco itens={[
                            ['Pago em', dataBR(cobranca.pagamento.data)],
                            ['Forma de pagamento', cobranca.pagamento.forma],
                            ['Nº do comprovante', cobranca.pagamento.comprovante || '—'],
                        ]} />
                    </>
                )}
                {situacao === 'isenta' && (
                    <>
                        <h3 className={styles.sectionTitle}><span>3.</span> Isenção</h3>
                        <Bloco itens={[['Motivo', cobranca.motivoIsencao || '—']]} />
                    </>
                )}
                {cobranca.obs && (
                    <>
                        <h3 className={styles.sectionTitle}><span>{cobranca.pagamento || situacao === 'isenta' ? '4.' : '3.'}</span> Observações</h3>
                        <p className={styles.obsTexto}>{cobranca.obs}</p>
                    </>
                )}
                <footer className={styles.modalFooter}>
                    <button type="button" className={styles.btnGhost} onClick={onFechar}>Fechar</button>
                    {aberta && <button type="button" className={styles.btnGhost} onClick={onEditar}><Edit size={17} /> Editar</button>}
                    {aberta && <button type="button" className={styles.btnReceber} onClick={onReceber}><Check size={17} /> Registrar pagamento</button>}
                </footer>
            </div>
        </>
    );
}

/* ---------- guia de pagamento (apenas demonstração) ---------- */
function GuiaDemo({ cobranca }) {
    const [copiado, setCopiado] = useState(false);
    const base = `${String(cobranca.numero).padStart(6, '0')}${cobranca.vencimento.replaceAll('-', '')}${String(Math.round(cobranca.valor * 100)).padStart(10, '0')}`;
    const digitos = (base + '0'.repeat(47)).slice(0, 47);
    const linha = `${digitos.slice(0, 5)}.${digitos.slice(5, 10)} ${digitos.slice(10, 15)}.${digitos.slice(15, 21)} ${digitos.slice(21, 26)}.${digitos.slice(26, 32)} ${digitos.slice(32, 33)} ${digitos.slice(33)}`;
    const barras = useMemo(
        () => digitos.split('').map((d, i) => (Number(d) + i) % 4 + 1),
        [digitos],
    );

    const copiar = async () => {
        try {
            await navigator.clipboard.writeText(linha);
            setCopiado(true);
        } catch {
            setCopiado(false);
        }
    };

    return (
        <div className={styles.guia}>
            <div className={styles.marcaDagua} aria-hidden="true">DEMONSTRAÇÃO</div>
            <div className={styles.guiaTopo}>
                <strong>Prefeitura Municipal de Pirpirituba</strong>
                <span>Guia de pagamento · Taxas do Cemitério São Miguel</span>
            </div>
            <dl className={styles.guiaDados}>
                <div><dt>Documento nº</dt><dd>{`GD-${cobranca.vencimento.slice(0, 4)}-${String(cobranca.numero).padStart(4, '0')}`}</dd></div>
                <div><dt>Vencimento</dt><dd>{dataBR(cobranca.vencimento)}</dd></div>
                <div className={styles.span2}><dt>Pagador</dt><dd>{cobranca.titular}{cobranca.cpf ? ` · CPF ${cobranca.cpf}` : ''}</dd></div>
                <div className={styles.span2}><dt>Referente a</dt><dd>{cobranca.tipoNome}{cobranca.localizacao ? ` · ${cobranca.localizacao}` : ''}</dd></div>
                <div><dt>Valor do documento</dt><dd className={styles.guiaValor}>{moeda.format(cobranca.valor)}</dd></div>
            </dl>
            <div className={styles.codigoBarras} aria-hidden="true">
                {barras.map((largura, indice) => <span key={indice} style={{ width: `${largura * 1.5}px`, opacity: indice % 2 ? 1 : 0.85 }} />)}
            </div>
            <p className={styles.linhaDigitavel}>{linha}</p>
            <p className={styles.guiaAviso}>
                Documento ilustrativo, sem valor de cobrança. Na versão real, a guia oficial é emitida pelo sistema de
                arrecadação da prefeitura (Secretaria de Finanças).
            </p>
            <button type="button" className={styles.btnGhost} onClick={copiar}>
                {copiado ? <><Check size={16} /> Copiado</> : <><Copy size={16} /> Copiar linha digitável</>}
            </button>
        </div>
    );
}

/* ---------- página ---------- */
export default function AdminFinanceiro({ onLogout }) {
    const [hoje] = useState(hojeISO);
    const [taxas, setTaxas] = useState(carregarTaxas);
    const [cobrancas, setCobrancas] = useState(carregarCobrancas);
    const [aba, setAba] = useState('cobrancas');
    const [filtroSituacao, setFiltroSituacao] = useState('todas');
    const [filtroTipo, setFiltroTipo] = useState('');
    const [busca, setBusca] = useState('');
    const [modal, setModal] = useState(null);
    const [menuId, setMenuId] = useState(null);
    const [aviso, setAviso] = useState('');
    const temporizadorAviso = useRef(null);

    useEffect(() => {
        if (menuId == null) return undefined;
        const fechar = () => setMenuId(null);
        document.addEventListener('click', fechar);
        return () => document.removeEventListener('click', fechar);
    }, [menuId]);

    const mostrarAviso = (texto) => {
        setAviso(texto);
        window.clearTimeout(temporizadorAviso.current);
        temporizadorAviso.current = window.setTimeout(() => setAviso(''), 2800);
    };

    const gravarCobrancas = (lista) => {
        setCobrancas(lista);
        salvarCobrancas(lista);
    };

    const alterarCobranca = (id, mudancas) => {
        gravarCobrancas(cobrancas.map((item) => (item.id === id ? { ...item, ...mudancas } : item)));
    };

    /* ---------- dados derivados ---------- */
    const lista = useMemo(
        () => cobrancas.map((item) => ({ ...item, situacao: situacaoDe(item, hoje) })),
        [cobrancas, hoje],
    );

    const contagens = useMemo(() => {
        const total = { todas: lista.length, pendente: 0, vencida: 0, paga: 0, isenta: 0, cancelada: 0 };
        lista.forEach((item) => { total[item.situacao] += 1; });
        return total;
    }, [lista]);

    const filtradas = useMemo(() => {
        const termo = busca.trim().toLowerCase();
        return lista
            .filter((item) => filtroSituacao === 'todas' || item.situacao === filtroSituacao)
            .filter((item) => !filtroTipo || item.tipoId === filtroTipo)
            .filter((item) => !termo || [item.titular, item.falecido, item.localizacao, item.cpf, String(item.numero)]
                .some((campo) => String(campo || '').toLowerCase().includes(termo)))
            .sort((a, b) => ORDEM[a.situacao] - ORDEM[b.situacao] || a.vencimento.localeCompare(b.vencimento));
    }, [lista, filtroSituacao, filtroTipo, busca]);

    const resumo = useMemo(() => {
        const soma = (itens) => itens.reduce((total, item) => total + item.valor, 0);
        const emAberto = lista.filter((item) => item.situacao === 'pendente' || item.situacao === 'vencida');
        const vencidas = lista.filter((item) => item.situacao === 'vencida');
        const recebidasNoMes = lista.filter((item) => item.situacao === 'paga' && item.pagamento?.data?.startsWith(hoje.slice(0, 7)));
        const isentas = lista.filter((item) => item.situacao === 'isenta');
        const porTipo = new Map();
        lista.filter((item) => ['pendente', 'vencida', 'paga'].includes(item.situacao)).forEach((item) => {
            porTipo.set(item.tipoNome, (porTipo.get(item.tipoNome) || 0) + item.valor);
        });
        const barras = [...porTipo.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
        return {
            aReceber: soma(emAberto), qtdAberto: emAberto.length,
            vencido: soma(vencidas), qtdVencidas: vencidas.length,
            recebidoMes: soma(recebidasNoMes), qtdRecebidas: recebidasNoMes.length,
            isento: soma(isentas), qtdIsentas: isentas.length,
            barras, maiorBarra: barras[0]?.[1] || 1,
        };
    }, [lista, hoje]);

    const cobrancaDoModal = modal?.id ? cobrancas.find((item) => item.id === modal.id) : null;
    const temFiltro = filtroSituacao !== 'todas' || filtroTipo || busca;

    /* ---------- ações ---------- */
    const salvarCobranca = (dados) => {
        if (cobrancaDoModal) {
            alterarCobranca(cobrancaDoModal.id, dados);
            mostrarAviso('Cobrança atualizada.');
        } else {
            const numero = cobrancas.reduce((maior, item) => Math.max(maior, item.numero || 0), 0) + 1;
            gravarCobrancas([...cobrancas, {
                id: novoId(), numero, emissao: hoje, status: 'pendente', pagamento: null, motivoIsencao: '', ...dados,
            }]);
            mostrarAviso('Cobrança criada.');
        }
        setModal(null);
    };

    const registrarPagamento = (pagamento) => {
        alterarCobranca(cobrancaDoModal.id, { status: 'paga', pagamento });
        setModal(null);
        mostrarAviso('Pagamento registrado.');
    };

    const registrarIsencao = (motivo) => {
        alterarCobranca(cobrancaDoModal.id, { status: 'isenta', motivoIsencao: motivo });
        setModal(null);
        mostrarAviso('Isenção registrada.');
    };

    const reabrir = (item) => {
        alterarCobranca(item.id, { status: 'pendente', pagamento: null, motivoIsencao: '' });
        mostrarAviso('Cobrança reaberta.');
    };

    const excluir = () => {
        gravarCobrancas(cobrancas.filter((item) => item.id !== cobrancaDoModal.id));
        setModal(null);
        mostrarAviso('Cobrança excluída.');
    };

    const alterarTaxa = (id, mudancas) => {
        const proxima = taxas.map((taxa) => (taxa.id === id ? { ...taxa, ...mudancas } : taxa));
        setTaxas(proxima);
        salvarTaxas(proxima);
    };

    const restaurar = () => {
        const dados = restaurarExemplos();
        setTaxas(dados.taxas);
        setCobrancas(dados.cobrancas);
        setFiltroSituacao('todas');
        setFiltroTipo('');
        setBusca('');
        setModal(null);
        mostrarAviso('Dados de exemplo restaurados.');
    };

    const exportarCsv = () => {
        const cabecalho = ['Nº', 'Titular', 'CPF', 'Localização', 'Falecido', 'Taxa', 'Valor', 'Vencimento', 'Situação', 'Pago em', 'Forma'];
        const linhas = filtradas.map((item) => [
            item.numero, item.titular, item.cpf, item.localizacao, item.falecido, item.tipoNome,
            item.valor.toFixed(2).replace('.', ','), dataBR(item.vencimento), ROTULO[item.situacao],
            item.pagamento ? dataBR(item.pagamento.data) : '', item.pagamento?.forma || '',
        ]);
        const texto = [cabecalho, ...linhas]
            .map((linha) => linha.map((campo) => `"${String(campo ?? '').replaceAll('"', '""')}"`).join(';'))
            .join('\r\n');
        baixarArquivo(`\ufeff${texto}`, `cobrancas-${hoje}.csv`, 'text/csv;charset=utf-8');
        mostrarAviso(`${filtradas.length} cobranças exportadas.`);
    };

    const acoesDoMenu = (item) => {
        const itens = [
        ];
        if (item.situacao === 'pendente' || item.situacao === 'vencida') {
            itens.push(
                { rotulo: 'Gerar guia (demonstração)', icone: <FileText size={16} />, acao: () => setModal({ tipo: 'guia', id: item.id }) },
                { rotulo: 'Editar', icone: <Edit size={16} />, acao: () => setModal({ tipo: 'form', id: item.id }) },
                { rotulo: 'Isentar', icone: <Check size={16} />, acao: () => setModal({ tipo: 'isentar', id: item.id }) },
                { rotulo: 'Cancelar cobrança', icone: <Ban size={16} />, acao: () => alterarCobranca(item.id, { status: 'cancelada' }) },
            );
        }
        if (item.situacao === 'paga') {
            itens.push({ rotulo: 'Estornar pagamento', icone: <RotateCcw size={16} />, acao: () => reabrir(item) });
        }
        if (item.situacao === 'isenta' || item.situacao === 'cancelada') {
            itens.push({ rotulo: 'Reabrir cobrança', icone: <RotateCcw size={16} />, acao: () => reabrir(item) });
        }
        itens.push({ rotulo: 'Excluir', icone: <Trash2 size={16} />, perigo: true, acao: () => setModal({ tipo: 'excluir', id: item.id }) });
        return itens;
    };

    /* ============================ RENDER ============================ */
    return (
        <div className={styles.layout}>
            <AdminSidebar onLogout={onLogout} />
            <main className={styles.main}>
                <header className={styles.pageHeader}>
                    <div className={styles.pageHeaderInner}>
                        <div>
                            <h1>Financeiro</h1>
                            <p className={styles.subtitulo}>Lançamento de cobranças, pagamentos e isenções.</p>
                        </div>
                        <div className={styles.headerActions}>
                            <button type="button" className={styles.btnGhost} onClick={exportarCsv} disabled={!filtradas.length}>
                                <Download size={17} /> Exportar CSV
                            </button>
                            <button type="button" className={`${styles.btnPrimary} ${styles.btnAdicionar}`} onClick={() => setModal({ tipo: 'form' })}>
                                <Plus size={18} /> Nova cobrança
                            </button>
                        </div>
                    </div>
                </header>

                <div className={styles.content}>
                    <div className={styles.demoBanner} role="note">
                        <Info size={18} aria-hidden="true" />
                        <p>
                            <strong>Modo demonstração.</strong> Os dados ficam só neste navegador e os valores das taxas são
                            exemplos. Ainda não há integração com banco nem com o sistema de arrecadação da prefeitura.
                        </p>
                        <button type="button" onClick={() => setModal({ tipo: 'restaurar' })}>Restaurar exemplos</button>
                    </div>

                    <section className={styles.cards} aria-label="Resumo financeiro">
                        <article className={styles.card}>
                            <span>A receber</span>
                            <strong>{moeda.format(resumo.aReceber)}</strong>
                            <small>{resumo.qtdAberto} {resumo.qtdAberto === 1 ? 'cobrança em aberto' : 'cobranças em aberto'}</small>
                        </article>
                        <article className={`${styles.card} ${styles.cardAlerta}`}>
                            <span>Vencidas</span>
                            <strong>{moeda.format(resumo.vencido)}</strong>
                            <small>{resumo.qtdVencidas} {resumo.qtdVencidas === 1 ? 'cobrança vencida' : 'cobranças vencidas'}</small>
                        </article>
                        <article className={`${styles.card} ${styles.cardOk}`}>
                            <span>Recebido neste mês</span>
                            <strong>{moeda.format(resumo.recebidoMes)}</strong>
                            <small>{resumo.qtdRecebidas} {resumo.qtdRecebidas === 1 ? 'pagamento' : 'pagamentos'}</small>
                        </article>
                        <article className={styles.card}>
                            <span>Isenções</span>
                            <strong>{resumo.qtdIsentas}</strong>
                            <small>{moeda.format(resumo.isento)} não cobrados</small>
                        </article>
                    </section>

                    {resumo.barras.length > 0 && (
                        <section className={styles.painel} aria-label="Previsto por tipo de taxa">
                            <h2>Previsto por tipo de taxa</h2>
                            <ul className={styles.barras}>
                                {resumo.barras.map(([nome, total]) => (
                                    <li key={nome}>
                                        <span className={styles.barraNome}>{nome}</span>
                                        <span className={styles.barraTrilho}><i style={{ width: `${Math.max(4, (total / resumo.maiorBarra) * 100)}%` }} /></span>
                                        <span className={styles.barraValor}>{moeda.format(total)}</span>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}

                    <div className={styles.abas} role="tablist">
                        <button type="button" role="tab" aria-selected={aba === 'cobrancas'} className={aba === 'cobrancas' ? styles.abaAtiva : ''} onClick={() => setAba('cobrancas')}>Cobranças</button>
                        <button type="button" role="tab" aria-selected={aba === 'taxas'} className={aba === 'taxas' ? styles.abaAtiva : ''} onClick={() => setAba('taxas')}>Tabela de taxas</button>
                    </div>

                    {aba === 'cobrancas' && (
                        <section className={styles.painel}>
                            <div className={styles.filtros}>
                                <div className={styles.busca}>
                                    <Search size={17} aria-hidden="true" />
                                    <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por titular, falecido, lote ou nº..." aria-label="Buscar cobranças" />
                                </div>
                                <select value={filtroTipo} onChange={(e) => setFiltroTipo(e.target.value)} aria-label="Filtrar por tipo de taxa">
                                    <option value="">Todas as taxas</option>
                                    {taxas.map((taxa) => <option key={taxa.id} value={taxa.id}>{taxa.nome}</option>)}
                                </select>
                            </div>
                            <div className={styles.chips} role="group" aria-label="Filtrar por situação">
                                {FILTROS.map(([valor, rotulo]) => (
                                    <button
                                        key={valor}
                                        type="button"
                                        aria-pressed={filtroSituacao === valor}
                                        className={`${styles.chip} ${filtroSituacao === valor ? styles.chipAtivo : ''}`}
                                        onClick={() => setFiltroSituacao(valor)}
                                    >
                                        {rotulo} <strong>{contagens[valor]}</strong>
                                    </button>
                                ))}
                            </div>

                            {filtradas.length === 0 ? (
                                <div className={styles.vazio}>
                                    <p>Nenhuma cobrança encontrada.</p>
                                    {temFiltro && (
                                        <button type="button" className={styles.btnGhost} onClick={() => { setFiltroSituacao('todas'); setFiltroTipo(''); setBusca(''); }}>Limpar filtros</button>
                                    )}
                                </div>
                            ) : (
                                <div className={styles.tabelaWrap}>
                                    <table className={`${styles.tabela} ${styles.tabelaLarga}`}>
                                        <thead>
                                            <tr>
                                                <th className={styles.colNum}>Nº</th><th>Titular</th><th>Quadra e lote</th><th className={styles.colFalecido}>Falecido(a)</th><th>Taxa</th><th>Vencimento</th><th>Valor</th><th>Situação</th><th aria-label="Ações" />
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {filtradas.map((item) => {
                                                return (
                                                    <tr key={item.id} className={styles.linhaClicavel} tabIndex={0} aria-label={`Abrir detalhes da cobrança ${item.numero}`} aria-haspopup="dialog" onClick={() => { setMenuId(null); setModal({ tipo: "detalhes", id: item.id }); }} onKeyDown={(evento) => { if (evento.target !== evento.currentTarget) return; if (evento.key === "Enter" || evento.key === " ") { evento.preventDefault(); setMenuId(null); setModal({ tipo: "detalhes", id: item.id }); } }}>
                                                        <td data-label="Nº" className={`${styles.numero} ${styles.colNum}`}>{String(item.numero).padStart(4, '0')}</td>
                                                        <td data-label="Titular"><span className={`${styles.corta} ${styles.cortaNome}`} title={item.titular}><strong>{item.titular}</strong></span></td>
                                                        <td data-label="Quadra e lote"><span className={styles.corta} title={item.localizacao}>{item.localizacao || '—'}</span></td>
                                                        <td data-label="Falecido(a)" className={styles.colFalecido}><span className={`${styles.corta} ${styles.cortaNome}`} title={item.falecido}>{item.falecido || '—'}</span></td>
                                                        <td data-label="Taxa"><span className={`${styles.corta} ${styles.cortaTaxa}`} title={item.tipoNome}>{item.tipoNome}</span></td>
                                                        <td data-label="Vencimento" className={styles.semQuebra}>{dataBR(item.vencimento)}</td>
                                                        <td data-label="Valor" className={styles.valor}>{moeda.format(item.valor)}</td>
                                                        <td data-label="Situação"><span className={`${styles.selo} ${styles[`selo_${item.situacao}`]}`}>{ROTULO[item.situacao]}</span></td>
                                                        <td className={styles.acoes}>
                                                        <div className={styles.acoesInner}>
                                                            <div className={styles.menuWrap}>
                                                                <button
                                                                    type="button"
                                                                    className={styles.iconBtn}
                                                                    aria-label={`Mais ações da cobrança ${item.numero}`}
                                                                    aria-expanded={menuId === item.id}
                                                                    onClick={(evento) => { evento.stopPropagation(); setMenuId(menuId === item.id ? null : item.id); }}
                                                                >
                                                                    <MoreVertical size={19} />
                                                                </button>
                                                                {menuId === item.id && (
                                                                    <div className={styles.menu} role="menu">
                                                                        {acoesDoMenu(item).map((acao) => (
                                                                            <button
                                                                                key={acao.rotulo}
                                                                                type="button"
                                                                                role="menuitem"
                                                                                className={acao.perigo ? styles.menuPerigo : ''}
                                                                                onClick={(evento) => { evento.stopPropagation(); setMenuId(null); acao.acao(); }}
                                                                            >
                                                                                {acao.icone}{acao.rotulo}
                                                                            </button>
                                                                        ))}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </section>
                    )}

                    {aba === 'taxas' && (
                        <section className={styles.painel}>
                            <p className={styles.notaTaxas}>
                                Valores de exemplo. Os tipos e valores reais dependem da lei municipal e da Secretaria de Finanças.
                                Alterar um valor aqui afeta só as próximas cobranças.
                            </p>
                            <div className={styles.tabelaWrap}>
                                <table className={styles.tabela}>
                                    <thead><tr><th>Taxa</th><th>Periodicidade</th><th>Valor (R$)</th><th>Ativa</th></tr></thead>
                                    <tbody>
                                        {taxas.map((taxa) => (
                                            <tr key={taxa.id}>
                                                <td data-label="Taxa"><strong>{taxa.nome}</strong></td>
                                                <td data-label="Periodicidade">{taxa.periodicidade}</td>
                                                <td data-label="Valor (R$)">
                                                    <input
                                                        className={styles.campoValor}
                                                        type="number"
                                                        min="0"
                                                        step="0.01"
                                                        value={taxa.valor}
                                                        aria-label={`Valor de ${taxa.nome}`}
                                                        onChange={(e) => alterarTaxa(taxa.id, { valor: Number(e.target.value) })}
                                                    />
                                                </td>
                                                <td data-label="Ativa">
                                                    <label className={styles.interruptor}>
                                                        <input type="checkbox" checked={taxa.ativa} onChange={(e) => alterarTaxa(taxa.id, { ativa: e.target.checked })} />
                                                        <span>{taxa.ativa ? 'Sim' : 'Não'}</span>
                                                    </label>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </section>
                    )}
                </div>
            </main>

            {aviso && <div className={styles.aviso} role="status">{aviso}</div>}

            {modal?.tipo === 'form' && (
                <Modal titulo={cobrancaDoModal ? 'Editar cobrança' : 'Nova cobrança'} onClose={() => setModal(null)} largura={600}>
                    <FormCobranca taxas={taxas} inicial={cobrancaDoModal} hoje={hoje} onSalvar={salvarCobranca} onCancelar={() => setModal(null)} />
                </Modal>
            )}
            {modal?.tipo === 'detalhes' && cobrancaDoModal && (
                <Modal titulo={`Cobrança ${String(cobrancaDoModal.numero).padStart(4, '0')}`} onClose={() => setModal(null)} largura={640}>
                    <DetalhesCobranca
                        cobranca={cobrancaDoModal}
                        situacao={situacaoDe(cobrancaDoModal, hoje)}
                        onEditar={() => setModal({ tipo: 'form', id: cobrancaDoModal.id })}
                        onReceber={() => setModal({ tipo: 'pagar', id: cobrancaDoModal.id })}
                        onFechar={() => setModal(null)}
                    />
                </Modal>
            )}
            {modal?.tipo === 'pagar' && cobrancaDoModal && (
                <Modal titulo="Registrar pagamento" onClose={() => setModal(null)}>
                    <FormPagamento cobranca={cobrancaDoModal} hoje={hoje} onConfirmar={registrarPagamento} onCancelar={() => setModal(null)} />
                </Modal>
            )}
            {modal?.tipo === 'isentar' && cobrancaDoModal && (
                <Modal titulo="Isentar cobrança" onClose={() => setModal(null)}>
                    <FormIsencao cobranca={cobrancaDoModal} onConfirmar={registrarIsencao} onCancelar={() => setModal(null)} />
                </Modal>
            )}
            {modal?.tipo === 'guia' && cobrancaDoModal && (
                <Modal titulo="Guia de pagamento" onClose={() => setModal(null)} largura={560}>
                    <div className={styles.form}><GuiaDemo cobranca={cobrancaDoModal} /></div>
                </Modal>
            )}
            {modal?.tipo === 'excluir' && cobrancaDoModal && (
                <Modal titulo="Excluir cobrança" onClose={() => setModal(null)} largura={440}>
                    <div className={styles.form}>
                        <p>Excluir a cobrança de <strong>{cobrancaDoModal.titular}</strong> ({cobrancaDoModal.tipoNome})? Esta ação não pode ser desfeita.</p>
                        <footer className={styles.modalFooter}>
                            <button type="button" className={styles.btnGhost} onClick={() => setModal(null)}>Cancelar</button>
                            <button type="button" className={styles.btnPerigo} onClick={excluir}>Excluir</button>
                        </footer>
                    </div>
                </Modal>
            )}
            {modal?.tipo === 'restaurar' && (
                <Modal titulo="Restaurar dados de exemplo" onClose={() => setModal(null)} largura={440}>
                    <div className={styles.form}>
                        <p>Isso apaga as cobranças e os valores de taxa deste navegador e volta aos dados de demonstração.</p>
                        <footer className={styles.modalFooter}>
                            <button type="button" className={styles.btnGhost} onClick={() => setModal(null)}>Cancelar</button>
                            <button type="button" className={styles.btnPrimary} onClick={restaurar}>Restaurar</button>
                        </footer>
                    </div>
                </Modal>
            )}
        </div>
    );
}